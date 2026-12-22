import {createHash} from 'node:crypto';
import {chmod, lstat, mkdir, mkdtemp, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {chmodSync, lstatSync, readdirSync, rmSync} from 'node:fs';
import {existsSync} from 'node:fs';
import {join, resolve} from 'node:path';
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

function makeDirectoriesWritable(root) {
  try {
    chmodSync(root, 0o700);
    for (const child of readdirSync(root, {withFileTypes: true})) {
      const path = join(root, child.name);
      if (child.isDirectory() && !lstatSync(path).isSymbolicLink()) makeDirectoriesWritable(path);
    }
  } catch {
    // Best effort only during process exit.
  }
}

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

export function validateInventory(inventory, fileBytes) {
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
      const expectedTransport = entry.path.startsWith('scripts/')
        ? `src/engine/reference-project/${entry.path}`
        : `transport/${String(fileIndex).padStart(8, '0')}`;
      if (!/^[0-9a-f]{64}$/u.test(entry.sha256 ?? '') || entry.transport !== expectedTransport) {
        throw new Error(`Invalid file inventory record: ${entry.path}`);
      }
      files.set(entry.path, entry);
      if (!entry.path.startsWith('scripts/')) fileIndex++;
    }
  }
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
  return {directories, files};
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

async function restoreEmbeddedPayload() {
  let inventory;
  try {
    inventory = JSON.parse(await readFile(embeddedInventory, 'utf8'));
  } catch (error) {
    throw new Error(`Embedded Reference Project inventory is unavailable or invalid: ${error.message}`);
  }
  const transportRoot = join(embeddedPayload, 'transport');
  const transportNames = await readdir(transportRoot);
  const expectedNames = inventory.entries.filter(entry => entry.type === 'file')
    .filter(entry => entry.transport.startsWith('transport/'))
    .map(entry => entry.transport.slice('transport/'.length)).sort(comparePath);
  if (transportNames.length !== expectedNames.length ||
      [...transportNames].sort(comparePath).some((name, index) => name !== expectedNames[index])) {
    throw new Error('Embedded transport files do not match the inventory');
  }

  const fileBytes = new Map();
  for (const entry of inventory.entries.filter(item => item.type === 'file')) {
    const transportPath = entry.transport.startsWith('transport/')
      ? join(embeddedPayload, entry.transport)
      : join(initializerRoot, entry.transport);
    const stat = await lstat(transportPath);
    if (!stat.isFile() || stat.isSymbolicLink()) throw new Error(`Invalid transport file: ${entry.transport}`);
    const bytes = await readFile(transportPath);
    fileBytes.set(entry.path, bytes);
  }
  const {files} = validateInventory(inventory, fileBytes);

  const root = await mkdtemp(join(tmpdir(), 'create-aem-site-template-payload-'));
  try {
    for (const entry of inventory.entries.filter(item => item.type === 'directory')) {
      const destination = join(root, ...entry.path.split('/'));
      await mkdir(destination, {mode: 0o755});
    }
    for (const entry of inventory.entries.filter(item => item.type === 'file')) {
      const destination = join(root, ...entry.path.split('/'));
      await writeFile(destination, fileBytes.get(entry.path), {flag: 'wx', mode: entry.mode});
      await chmod(destination, entry.mode);
    }
    for (const entry of inventory.entries.filter(item => item.type === 'directory').reverse()) {
      await chmod(join(root, ...entry.path.split('/')), entry.mode);
    }
    await chmod(root, inventory.rootMode);
    const rootStat = await lstat(root);
    if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) throw new Error('Invalid restored payload root');
    process.once('exit', () => {
      try {
        makeDirectoriesWritable(root);
        rmSync(root, {recursive: true, force: true});
      } catch {
        // Best effort only: the payload is an isolated temporary read-only source.
      }
    });
    return root;
  } catch (error) {
    await rm(root, {recursive: true, force: true});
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
