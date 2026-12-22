import {chmod, lstat, mkdir, open, readFile, readdir, rmdir, unlink} from 'node:fs/promises';
import {dirname, join, relative, sep} from 'node:path';
import {
  assertDirectoryChain,
  assertPortablePath,
  collectTree,
  digestEntries,
  digestTree,
  nativePath,
  selectProjectSource,
  validateDirectoryChain
} from './tree.mjs';

async function assertSameEntry(path, expected) {
  const stat = await lstat(path);
  const expectedType = expected.type === 'directory' ? stat.isDirectory() : stat.isFile();
  if (stat.isSymbolicLink() || stat.dev !== expected.dev || stat.ino !== expected.ino || !expectedType) {
    throw new Error(`Output entry changed during generation: ${path}`);
  }
  return stat;
}

async function pathStat(path) {
  try {
    return await lstat(path);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

async function assertParent(parent, expected) {
  await assertDirectoryChain(expected);
  const actual = await validateDirectoryChain(parent);
  if (actual.dev !== expected.dev || actual.ino !== expected.ino || actual.resolved !== expected.resolved) {
    throw new Error(`Output parent changed during generation: ${parent}`);
  }
}

async function copyFilesAndDirectories(source, destination, entries, onCreated) {
  const rootStat = await lstat(source);
  await mkdir(destination, {mode: rootStat.mode & 0o777});
  const rootCreated = await lstat(destination);
  const rootEntry = {path: destination, type: 'directory', dev: rootCreated.dev, ino: rootCreated.ino};
  onCreated(rootEntry);
  await assertSameEntry(destination, rootEntry);
  await chmod(destination, rootStat.mode & 0o777);
  await assertSameEntry(destination, rootEntry);

  const directories = entries
    .filter(entry => entry.type === 'directory')
    .sort((a, b) => a.path.split('/').length - b.path.split('/').length ||
      Buffer.compare(Buffer.from(a.path), Buffer.from(b.path)));
  for (const entry of directories) {
    const path = nativePath(destination, entry.path);
    await mkdir(path, {mode: entry.mode});
    const stat = await lstat(path);
    const created = {path, type: 'directory', dev: stat.dev, ino: stat.ino};
    onCreated(created);
    await assertSameEntry(path, created);
    await chmod(path, entry.mode);
    await assertSameEntry(path, created);
  }
  for (const entry of entries.filter(item => item.type === 'file')) {
    const sourcePath = nativePath(source, entry.path);
    const destinationPath = nativePath(destination, entry.path);
    const bytes = await readFile(sourcePath);
    let handle;
    try {
      handle = await open(destinationPath, 'wx', entry.mode);
      const stat = await handle.stat();
      const created = {
        path: destinationPath,
        type: 'file',
        dev: stat.dev,
        ino: stat.ino,
        bytes,
        complete: false
      };
      onCreated(created);
      await handle.writeFile(bytes);
      await handle.chmod(entry.mode);
      await handle.sync();
      created.complete = true;
    } finally {
      await handle?.close();
    }
  }
}

export async function copyProjectSource(source, destination) {
  const entries = await selectProjectSource(source);
  const expectedDigest = await digestEntries(source, entries);
  const created = [];
  const parent = dirname(destination);
  const parentIdentity = await validateDirectoryChain(parent);
  try {
    await copyFilesAndDirectories(source, destination, entries, item => created.push(item));
    const actualDigest = await digestTree(destination);
    if (actualDigest !== expectedDigest) throw new Error('Staged project differs from its source snapshot');
    return {entries, snapshotDigest: expectedDigest, created};
  } catch (error) {
    const leftovers = await rollbackCreated(created, {
      parent,
      parentIdentity,
      target: destination
    });
    if (leftovers.length) error.message += `; staging rollback left paths in place: ${leftovers.join(', ')}`;
    throw error;
  }
}

async function assertOwnedAncestors(path, parent, parentIdentity, target, created) {
  await assertParent(parent, parentIdentity);
  const directory = path;
  const pathFromParent = relative(parent, directory);
  if (pathFromParent === '..' || pathFromParent.startsWith(`..${sep}`)) {
    throw new Error(`Output path escaped its reserved destination: ${path}`);
  }
  let current = parent;
  for (const segment of pathFromParent.split(sep).filter(Boolean)) {
    current = join(current, segment);
    const expected = created.find(item => item.path === current);
    if (!expected || expected.type !== 'directory') {
      throw new Error(`Untracked output ancestor: ${current}`);
    }
    await assertSameEntry(current, expected);
  }
  if (directory !== target && pathFromParent === '.') {
    throw new Error(`Invalid output ancestor path: ${path}`);
  }
}

export async function assertCaseDistinctTarget(target, ownedRoot) {
  const parent = dirname(target);
  assertPortablePath(target.split(sep).at(-1));
  const requested = target.split(sep).at(-1).normalize('NFC').toLocaleLowerCase('en-US');
  for (const name of await readdir(parent)) {
    if (name.normalize('NFC').toLocaleLowerCase('en-US') === requested) {
      if (ownedRoot && join(parent, name) === target) {
        await assertSameEntry(target, ownedRoot);
        continue;
      }
      throw new Error(`Output destination already exists or collides by case: ${target}`);
    }
  }
}

async function rollbackCreated(created, {parent, parentIdentity, target}) {
  const leftovers = [];
  for (const item of [...created].reverse()) {
    try {
      const itemParent = item.type === 'directory' ? item.path : dirname(item.path);
      await assertOwnedAncestors(itemParent, parent, parentIdentity, target, created);
      const stat = await pathStat(item.path);
      if (!stat) {
        leftovers.push(item.path);
        continue;
      }
      if (stat.isSymbolicLink() ||
          stat.dev !== item.dev || stat.ino !== item.ino ||
          (item.type === 'directory' ? !stat.isDirectory() : !stat.isFile())) {
        if (stat) leftovers.push(item.path);
        continue;
      }
      if (item.type === 'file') {
        if (!item.complete) {
          leftovers.push(item.path);
          continue;
        }
        const current = await readFile(item.path);
        if (!current.equals(item.bytes)) {
          leftovers.push(item.path);
          continue;
        }
        await assertSameEntry(item.path, item);
        await unlink(item.path);
      } else {
        const children = await readdir(item.path);
        if (children.length) {
          leftovers.push(item.path);
          continue;
        }
        await assertSameEntry(item.path, item);
        await rmdir(item.path);
      }
    } catch {
      leftovers.push(item.path);
    }
  }
  return [...new Set(leftovers)];
}

export async function reserveAndCopyTree(source, target, {afterEntry} = {}) {
  const parent = dirname(target);
  const parentIdentity = await validateDirectoryChain(parent);
  if (await pathStat(target)) throw new Error(`Output destination already exists: ${target}`);
  await assertCaseDistinctTarget(target);
  const entries = await collectTree(source);
  const expectedDigest = await digestTree(source);
  const created = [];
  try {
    await assertParent(parent, parentIdentity);
    await assertCaseDistinctTarget(target);
    const rootStat = await lstat(source);
    await mkdir(target, {mode: rootStat.mode & 0o777});
    const reserved = await lstat(target);
    const rootEntry = {path: target, type: 'directory', dev: reserved.dev, ino: reserved.ino};
    created.push(rootEntry);
    await assertSameEntry(target, rootEntry);
    await chmod(target, rootStat.mode & 0o777);
    await assertSameEntry(target, rootEntry);
    if (afterEntry) await afterEntry({path: target, type: 'directory'});

    const directories = entries
      .filter(entry => entry.type === 'directory')
      .sort((a, b) => a.path.split('/').length - b.path.split('/').length ||
        Buffer.compare(Buffer.from(a.path), Buffer.from(b.path)));
    for (const entry of directories) {
      await assertParent(parent, parentIdentity);
      await assertCaseDistinctTarget(target, created.find(item => item.path === target));
      const path = nativePath(target, entry.path);
      const parentPath = dirname(path);
      await assertOwnedAncestors(parentPath, parent, parentIdentity, target, created);
      await mkdir(path, {mode: entry.mode});
      const stat = await lstat(path);
      const createdEntry = {path, type: 'directory', dev: stat.dev, ino: stat.ino};
      created.push(createdEntry);
      await assertSameEntry(path, createdEntry);
      await chmod(path, entry.mode);
      await assertSameEntry(path, createdEntry);
      if (afterEntry) await afterEntry({path, type: 'directory'});
    }
    for (const entry of entries.filter(item => item.type === 'file')) {
      await assertParent(parent, parentIdentity);
      await assertCaseDistinctTarget(target, created.find(item => item.path === target));
      const path = nativePath(target, entry.path);
      const parentPath = dirname(path);
      await assertOwnedAncestors(parentPath, parent, parentIdentity, target, created);
      const bytes = await readFile(nativePath(source, entry.path));
      let handle;
      try {
        handle = await open(path, 'wx', entry.mode);
        const stat = await handle.stat();
        const createdEntry = {path, type: 'file', dev: stat.dev, ino: stat.ino, bytes, complete: false};
        created.push(createdEntry);
        await handle.writeFile(bytes);
        await handle.chmod(entry.mode);
        await handle.sync();
        createdEntry.complete = true;
        if (afterEntry) await afterEntry({path, type: 'file'});
      } finally {
        await handle?.close();
      }
    }
    await assertParent(parent, parentIdentity);
    await assertSameEntry(target, rootEntry);
    const actualDigest = await digestTree(target);
    if (actualDigest !== expectedDigest) throw new Error('Reserved output differs from its validated staging tree');
    await assertSameEntry(target, rootEntry);
  } catch (error) {
    const leftovers = await rollbackCreated(created, {parent, parentIdentity, target});
    if (leftovers.length) {
      error.message += `; rollback left unowned or changed paths in place: ${leftovers.join(', ')}`;
    }
    throw error;
  }
}
