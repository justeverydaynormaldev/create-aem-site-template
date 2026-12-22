import assert from 'node:assert/strict';
import {lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {removeOwnedStage} from '../src/generate.mjs';
import {collectTree, validateDirectoryChain} from '../src/tree.mjs';

async function withTemporaryDirectory(callback) {
  const root = await mkdtemp(join(tmpdir(), 'initializer-staging-'));
  try {
    await callback(root);
  } finally {
    await rm(root, {recursive: true, force: true});
  }
}

async function ownerList(stage) {
  const stat = await lstat(stage);
  return [
    {path: stage, type: 'directory', dev: stat.dev, ino: stat.ino},
    ...await Promise.all((await collectTree(stage)).map(async entry => {
      const current = await lstat(join(stage, ...entry.path.split('/')));
      return {path: join(stage, ...entry.path.split('/')), type: entry.type, dev: current.dev, ino: current.ino};
    }))
  ];
}

test('removes an owned staging tree and preserves its neighbor', async () => {
  await withTemporaryDirectory(async root => {
    const parent = join(root, 'parent');
    const stage = join(parent, 'stage');
    const neighbor = join(parent, 'neighbor');
    await mkdir(join(stage, 'project'), {recursive: true});
    await writeFile(join(stage, 'project', 'payload'), 'owned stage content');
    await writeFile(neighbor, 'preserve');
    const stageIdentity = await lstat(stage);
    const parentIdentity = await validateDirectoryChain(parent);
    const owned = await ownerList(stage);

    await removeOwnedStage(stage, stageIdentity, parentIdentity, owned);
    await assert.rejects(lstat(stage), {code: 'ENOENT'});
    assert.equal(await readFile(neighbor, 'utf8'), 'preserve');
  });
});

test('removes only owned staging entries without following a replaced external ancestor', async () => {
  await withTemporaryDirectory(async root => {
    const parent = join(root, 'parent');
    const movedParent = join(root, 'parent-moved');
    const stage = join(parent, 'stage');
    await mkdir(join(stage, 'project'), {recursive: true});
    const payload = join(stage, 'project', 'payload');
    await writeFile(payload, 'owned stage content');
    const stageIdentity = await lstat(stage);
    const parentIdentity = await validateDirectoryChain(parent);
    const owned = await ownerList(stage);

    await rename(parent, movedParent);
    await symlink(movedParent, parent);
    await assert.rejects(
      removeOwnedStage(stage, stageIdentity, parentIdentity, owned),
      /Output ancestor changed during generation/
    );
    assert.equal(await readFile(join(movedParent, 'stage', 'project', 'payload'), 'utf8'), 'owned stage content');
    assert.ok((await lstat(parent)).isSymbolicLink());
  });
});

test('preserves staging trees containing entries without operation ownership', async () => {
  await withTemporaryDirectory(async root => {
    const parent = join(root, 'parent');
    const stage = join(parent, 'stage');
    await mkdir(join(stage, 'project'), {recursive: true});
    const payload = join(stage, 'project', 'payload');
    await writeFile(payload, 'owned stage content');
    const stageIdentity = await lstat(stage);
    const parentIdentity = await validateDirectoryChain(parent);
    const owned = await ownerList(stage);
    await writeFile(join(stage, 'unowned'), 'preserve');

    await assert.rejects(
      removeOwnedStage(stage, stageIdentity, parentIdentity, owned),
      /Unowned or linked staging entry/
    );
    assert.equal(await readFile(join(stage, 'unowned'), 'utf8'), 'preserve');
    assert.deepEqual(await readdir(stage), ['project', 'unowned']);
  });
});
