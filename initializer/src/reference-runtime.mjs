import {createHash} from 'node:crypto';
import {chmod, lstat, mkdir, mkdtemp, readFile, readdir, realpath, rmdir, unlink, writeFile} from 'node:fs/promises';
import {chmodSync, lstatSync, readdirSync, rmdirSync, unlinkSync} from 'node:fs';
import {existsSync} from 'node:fs';
import {isAbsolute, join, relative, resolve, sep} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {loadReferenceContracts, packagedRuntime} from './reference-contracts.mjs';

const initializerRoot = resolve(fileURLToPath(new URL('../', import.meta.url)));
const sourceRoot = resolve(initializerRoot, '../reference-project');
const embeddedPayload = join(initializerRoot, 'payload');
const embeddedInventory = join(embeddedPayload, 'inventory.json');
const portableInvalid = /[<>:"\\|?*\u0000-\u001f]/u;
const reservedName = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/iu;
const comparePath = (left, right) => Buffer.compare(Buffer.from(left), Buffer.from(right));

function assertSafeRelativePath(path) {
  if (typeof path !== 'string' || !path || path.startsWith('/') || path.includes('\\')) {
    throw new Error(`Invalid payload path: ${path}`);
  }
  const segments = path.split('/');
  if (segments.some(segment => !segment || segment === '.' || segment === '..' ||
      portableInvalid.test(segment) || /[. ]$/u.test(segment) || reservedName.test(segment))) {
    throw new Error(`Invalid payload path: ${path}`);
  }
}

function canonicalDigest(rootMode, entries, fileBytes) {
  const hash = createHash('sha256');
  const header = Buffer.alloc(17);
  const records = [{path: '', type: 'directory', mode: rootMode}, ...entries];
  for (const entry of records) {
    const path = Buffer.from(entry.path, 'utf8');
    const bytes = entry.type === 'file' ? fileBytes.get(entry.path) : Buffer.alloc(0);
    header.writeUInt8(entry.type === 'file' ? 1 : 0, 0);
    header.writeUInt32BE(path.length, 1);
    header.writeUInt32BE(entry.mode, 5);
    header.writeBigUInt64BE(BigInt(bytes.length), 9);
    hash.update(header);
    hash.update(path);
    hash.update(bytes);
  }
  return hash.digest('hex');
}

export function validateInventoryStructure(inventory) {
  if (!inventory || Object.keys(inventory).sort().join(',') !==
      'algorithm,entries,rootMode,snapshotDigest,version' ||
      inventory.version !== 1 || inventory.algorithm !== 'sha256-tree-v1' ||
      !Number.isInteger(inventory.rootMode) || inventory.rootMode < 0 || inventory.rootMode > 0o777 ||
      !/^[0-9a-f]{64}$/u.test(inventory.snapshotDigest) || !Array.isArray(inventory.entries)) {
    throw new Error('Invalid embedded Reference Project inventory');
  }

  const seen = new Map();
  const directories = new Set();
  const files = new Map();
  let previous;
  let fileIndex = 0;
  for (const entry of inventory.entries) {
    if (!entry || Object.keys(entry).sort().join(',') !==
        'mode,path,sha256,size,transport,type' ||
        !['file', 'directory'].includes(entry.type) ||
        !Number.isInteger(entry.mode) || entry.mode < 0 || entry.mode > 0o777 ||
        !Number.isSafeInteger(entry.size) || entry.size < 0) {
      throw new Error('Invalid embedded Reference Project inventory entry');
    }
    assertSafeRelativePath(entry.path);
    if (previous !== undefined && comparePath(previous, entry.path) >= 0) {
      throw new Error('Embedded Reference Project inventory is not strictly sorted');
    }
    previous = entry.path;
    for (const segment of entry.path.split('/').reduce((all, part) => {
      const next = all.length ? `${all.at(-1)}/${part}` : part;
      all.push(next);
      return all;
    }, [])) {
      const folded = segment.normalize('NFC').toLocaleLowerCase('en-US');
      const prior = seen.get(folded);
      if (prior && prior !== segment) throw new Error(`Embedded path collision: ${prior} and ${segment}`);
      seen.set(folded, segment);
    }
    const requiredParents = entry.path.split('/').slice(0, -1);
    let parent = '';
    for (const segment of requiredParents) {
      parent = parent ? `${parent}/${segment}` : segment;
      if (!directories.has(parent)) throw new Error(`Missing inventory directory: ${parent}`);
    }
    if (entry.type === 'directory') {
      if (entry.size !== 0 || entry.sha256 !== null || entry.transport !== null) {
        throw new Error(`Invalid directory inventory record: ${entry.path}`);
      }
      directories.add(entry.path);
    } else {
      const expectedTransport = `transport/${String(fileIndex).padStart(8, '0')}`;
      if (!/^[0-9a-f]{64}$/u.test(entry.sha256 ?? '') || entry.transport !== expectedTransport) {
        throw new Error(`Invalid file inventory record: ${entry.path}`);
      }
      files.set(entry.path, entry);
      fileIndex++;
    }
  }
  return {directories, files};
}

export function verifyInventoryBytes(inventory, fileBytes, validated = validateInventoryStructure(inventory)) {
  const {files} = validated;
  if (files.size !== fileBytes.size) throw new Error('Transport files do not match the payload inventory');
  for (const [path, entry] of files) {
    const bytes = fileBytes.get(path);
    if (!bytes || bytes.length !== entry.size || createHash('sha256').update(bytes).digest('hex') !== entry.sha256) {
      throw new Error(`Embedded payload integrity mismatch: ${path}`);
    }
  }
  if (canonicalDigest(inventory.rootMode, inventory.entries, fileBytes) !== inventory.snapshotDigest) {
    throw new Error('Embedded Reference Project snapshot digest mismatch');
  }
  return validated;
}

export function validateInventory(inventory, fileBytes) {
  return verifyInventoryBytes(inventory, fileBytes);
}

export async function assertRegularTransport(path, allowedRoot, expectedSize) {
  const rootStat = await lstat(allowedRoot);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink() ||
      await realpath(allowedRoot) !== resolve(allowedRoot)) {
    throw new Error(`Invalid embedded transport root: ${allowedRoot}`);
  }
  const relativePath = relative(allowedRoot, path);
  if (!relativePath || relativePath === '..' || relativePath.startsWith(`..${sep}`) ||
      isAbsolute(relativePath) || relativePath.includes('\\')) {
    throw new Error(`Invalid embedded transport path: ${path}`);
  }
  const segments = relativePath.split('/');
  let current = allowedRoot;
  for (const [index, segment] of segments.entries()) {
    current = join(current, segment);
    const stat = await lstat(current);
    if (stat.isSymbolicLink() ||
        (index < segments.length - 1 ? !stat.isDirectory() : !stat.isFile())) {
      throw new Error(`Invalid embedded transport path: ${current}`);
    }
    if (index === segments.length - 1 && expectedSize !== undefined && stat.size !== expectedSize) {
      throw new Error(`Embedded transport size mismatch: ${current}`);
    }
    if (index === segments.length - 1) return stat;
  }
  throw new Error(`Invalid embedded transport path: ${path}`);
}

export function resolveReferenceMode({packaged, payloadDirectoryExists, inventoryExists, checkoutExists}) {
  if (packaged || payloadDirectoryExists) {
    if (!payloadDirectoryExists || !inventoryExists) {
      throw new Error('Packaged Reference Project inventory is unavailable; checkout fallback is disabled');
    }
    return 'packaged';
  }
  if (checkoutExists) return 'checkout';
  throw new Error('Reference Project payload is unavailable; checkout fallback is disabled');
}

function cleanupOwnedPayload(root, rootIdentity, owned) {
  const expected = new Map(owned.map(entry => [entry.path, entry]));
  const matches = (path, entry, directory) => {
    const stat = lstatSync(path);
    if (stat.isSymbolicLink() || stat.dev !== entry.dev || stat.ino !== entry.ino ||
        (directory ? !stat.isDirectory() : !stat.isFile()) || (!directory && stat.nlink !== 1)) {
      throw new Error(`Payload entry changed during cleanup: ${path}`);
    }
    return stat;
  };
  matches(root, rootIdentity, true);
  chmodSync(root, 0o700);
  const directories = owned.filter(entry => entry.type === 'directory')
    .sort((left, right) => left.path.split('/').length - right.path.split('/').length);
  for (const entry of directories) {
    const path = join(root, ...entry.path.split('/'));
    matches(path, entry, true);
    chmodSync(path, 0o700);
  }
  const actual = new Set();
  const visit = (directory, prefix = '') => {
    for (const name of readdirSync(directory)) {
      const relativePath = prefix ? `${prefix}/${name}` : name;
      const path = join(directory, name);
      const expectedEntry = expected.get(relativePath);
      if (!expectedEntry) throw new Error(`Unowned payload entry preserved: ${path}`);
      const stat = lstatSync(path);
      const isDirectory = stat.isDirectory() && !stat.isSymbolicLink();
      matches(path, expectedEntry, isDirectory);
      actual.add(relativePath);
      if (isDirectory) visit(path, relativePath);
    }
  };
  visit(root);
  if (actual.size !== expected.size) throw new Error(`Payload entries missing during cleanup: ${root}`);

  for (const entry of [...owned].reverse()) {
    const path = join(root, ...entry.path.split('/'));
    matches(path, entry, entry.type === 'directory');
    if (entry.type === 'directory') rmdirSync(path);
    else unlinkSync(path);
  }
  matches(root, rootIdentity, true);
  rmdirSync(root);
}

function cleanupPrivatePayload(container, containerIdentity, root, rootIdentity, owned) {
  cleanupOwnedPayload(root, rootIdentity, owned);
  const current = lstatSync(container);
  if (current.isSymbolicLink() || !current.isDirectory() ||
      current.dev !== containerIdentity.dev || current.ino !== containerIdentity.ino ||
      readdirSync(container).length !== 0) {
    throw new Error(`Private payload container changed during cleanup: ${container}`);
  }
  rmdirSync(container);
}

async function assertRegularTransportDirectory(path, allowedRoot) {
  const relativePath = relative(allowedRoot, path);
  if (!relativePath || relativePath.includes(sep) || relativePath.includes('\\')) {
    throw new Error(`Invalid embedded transport directory: ${path}`);
  }
  const rootStat = await lstat(allowedRoot);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink() ||
      await realpath(allowedRoot) !== resolve(allowedRoot)) {
    throw new Error(`Invalid embedded transport root: ${allowedRoot}`);
  }
  const stat = await lstat(path);
  if (!stat.isDirectory() || stat.isSymbolicLink()) {
    throw new Error(`Invalid embedded transport directory: ${path}`);
  }
}

async function restoreEmbeddedPayload() {
  await assertRegularTransportDirectory(embeddedPayload, initializerRoot);
  const inventoryStat = await assertRegularTransport(embeddedInventory, embeddedPayload);
  if (inventoryStat.size > 16 * 1024 * 1024) throw new Error('Embedded Reference Project inventory is too large');
  let inventory;
  try {
    inventory = JSON.parse(await readFile(embeddedInventory, 'utf8'));
  } catch (error) {
    throw new Error(`Embedded Reference Project inventory is unavailable or invalid: ${error.message}`);
  }
  const validated = validateInventoryStructure(inventory);
  const transportRoot = join(embeddedPayload, 'transport');
  await assertRegularTransportDirectory(transportRoot, embeddedPayload);
  const transportNames = await readdir(transportRoot);
  const expectedNames = [...validated.files.values()]
    .map(entry => entry.transport.slice('transport/'.length)).sort(comparePath);
  if (transportNames.length !== expectedNames.length ||
      [...transportNames].sort(comparePath).some((name, index) => name !== expectedNames[index])) {
    throw new Error('Embedded transport files do not match the inventory');
  }

  const fileBytes = new Map();
  for (const entry of validated.files.values()) {
    const transportPath = join(embeddedPayload, entry.transport);
    await assertRegularTransport(transportPath, embeddedPayload, entry.size);
    const bytes = await readFile(transportPath);
    fileBytes.set(entry.path, bytes);
  }
  const {files} = verifyInventoryBytes(inventory, fileBytes, validated);

  const container = await mkdtemp(join(tmpdir(), 'create-aem-site-template-payload-'));
  const containerStat = await lstat(container);
  const containerIdentity = {dev: containerStat.dev, ino: containerStat.ino};
  const root = join(container, 'source');
  let rootIdentity;
  const owned = [];
  try {
    await mkdir(root, {mode: 0o700});
    const rootStat = await lstat(root);
    rootIdentity = {dev: rootStat.dev, ino: rootStat.ino};
    for (const entry of inventory.entries.filter(item => item.type === 'directory')) {
      const destination = join(root, ...entry.path.split('/'));
      await mkdir(destination, {mode: 0o700});
      const stat = await lstat(destination);
      owned.push({...entry, dev: stat.dev, ino: stat.ino});
    }
    for (const entry of inventory.entries.filter(item => item.type === 'file')) {
      const destination = join(root, ...entry.path.split('/'));
      await writeFile(destination, fileBytes.get(entry.path), {flag: 'wx', mode: 0o600});
      const stat = await lstat(destination);
      owned.push({...entry, dev: stat.dev, ino: stat.ino});
      await chmod(destination, entry.mode);
    }
    for (const entry of inventory.entries.filter(item => item.type === 'directory').reverse()) {
      await chmod(join(root, ...entry.path.split('/')), entry.mode);
    }
    await chmod(root, inventory.rootMode);
    if (!(await lstat(root)).isDirectory()) throw new Error('Invalid restored payload root');
    process.once('exit', () => {
      try {
        cleanupPrivatePayload(container, containerIdentity, root, rootIdentity, owned);
      } catch {
        // Preserve ambiguous temporary entries rather than deleting them.
      }
    });
    return root;
  } catch (error) {
    try {
      if (rootIdentity) cleanupPrivatePayload(container, containerIdentity, root, rootIdentity, owned);
      else {
        const current = await lstat(container);
        if (current.isSymbolicLink() || current.dev !== containerIdentity.dev || current.ino !== containerIdentity.ino ||
            (await readdir(container)).length !== 0) {
          throw new Error(`Private payload container changed during cleanup: ${container}`);
        }
        await rmdir(container);
      }
    } catch {
      error.message += `; payload cleanup preserved ambiguous entries at ${root}`;
    }
    throw error;
  }
}

let runtimePromise;

export function loadReferenceRuntime() {
  if (!runtimePromise) {
    runtimePromise = (async () => {
      const mode = resolveReferenceMode({
        packaged: packagedRuntime,
        payloadDirectoryExists: existsSync(embeddedPayload),
        inventoryExists: existsSync(embeddedInventory),
        checkoutExists: existsSync(sourceRoot)
      });
      const referenceRoot = mode === 'packaged' ? await restoreEmbeddedPayload() : sourceRoot;
      const referenceContracts = await loadReferenceContracts();
      return {
        referenceRoot,
        excludedProjectPaths: referenceContracts.excludedProjectPaths,
        projectRootEntries: referenceContracts.projectRootEntries,
        themePaths: referenceContracts.themePaths,
        materializeProfile: referenceContracts.materializeProfile,
        materializeIdentity: referenceContracts.materializeIdentity
      };
    })();
  }
  return runtimePromise;
}
