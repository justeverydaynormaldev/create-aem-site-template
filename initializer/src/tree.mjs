import {createHash} from 'node:crypto';
import {lstat, open, readdir, readFile, realpath} from 'node:fs/promises';
import {join, sep} from 'node:path';

const ignoredNames = new Set([
  '.git', 'node_modules', 'dist', 'target', '.cache', 'cache', '.npm',
  'playwright-report', 'test-results', 'coverage'
]);
const reservedName = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/iu;
const portableInvalid = /[<>:"\\|?*\u0000-\u001f]/u;

export function assertPortablePath(path) {
  const segments = path.split('/');
  if (!segments.length || segments.some(segment =>
    !segment || segment === '.' || segment === '..' ||
    portableInvalid.test(segment) || /[. ]$/u.test(segment) || reservedName.test(segment)
  )) {
    throw new Error(`Non-portable or reserved project path: ${path}`);
  }
}

export async function collectTree(root, {excludeProvenance = false, excludeIgnored = false} = {}) {
  const entries = [];
  const names = new Map();
  const visit = async (directory, prefix = '') => {
    const children = await readdir(directory, {withFileTypes: true});
    children.sort((a, b) => Buffer.compare(Buffer.from(a.name), Buffer.from(b.name)));
    for (const child of children) {
      if (excludeIgnored && ignoredNames.has(child.name)) continue;
      const path = prefix ? `${prefix}/${child.name}` : child.name;
      if (excludeProvenance && path === 'generation-provenance.json') continue;
      assertPortablePath(path);
      let prefixPath = '';
      for (const segment of path.split('/')) {
        prefixPath = prefixPath ? `${prefixPath}/${segment}` : segment;
        const folded = prefixPath.normalize('NFC').toLocaleLowerCase('en-US');
        const previous = names.get(folded);
        if (previous && previous !== prefixPath) {
          throw new Error(`Case-insensitive path collision: ${previous} and ${prefixPath}`);
        }
        names.set(folded, prefixPath);
      }
      const absolute = join(directory, child.name);
      const stat = await lstat(absolute);
      if (stat.isSymbolicLink()) throw new Error(`Symbolic links are not allowed in the project source: ${path}`);
      if (stat.isDirectory()) {
        entries.push({path, type: 'directory', mode: stat.mode & 0o777});
        await visit(absolute, path);
      } else if (stat.isFile()) {
        entries.push({path, type: 'file', mode: stat.mode & 0o777});
      } else {
        throw new Error(`Unsupported project entry type: ${path}`);
      }
    }
  };
  const rootStat = await lstat(root);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) {
    throw new Error('Project source must be a real directory');
  }
  await visit(root);
  entries.sort((a, b) => Buffer.compare(Buffer.from(a.path), Buffer.from(b.path)));
  return entries;
}

export async function digestTree(root, {excludeProvenance = false, excludeIgnored = false} = {}) {
  const entries = await collectTree(root, {excludeProvenance, excludeIgnored});
  const hash = createHash('sha256');
  const header = Buffer.alloc(17);
  const rootStat = await lstat(root);
  const records = [
    {path: '', type: 'directory', mode: rootStat.mode & 0o777, root: true},
    ...entries
  ];
  for (const entry of records) {
    const path = Buffer.from(entry.path, 'utf8');
    const bytes = entry.type === 'file' ? await readFile(join(root, ...entry.path.split('/'))) : Buffer.alloc(0);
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

export async function assertRealDirectory(path, label) {
  const stat = await lstat(path);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error(`${label} must be a real directory: ${path}`);
  const resolved = await realpath(path);
  return {dev: stat.dev, ino: stat.ino, resolved};
}

export async function validateDirectoryChain(path) {
  const absolute = path;
  const parts = absolute.split(sep).filter(Boolean);
  let current = absolute.startsWith(sep) ? sep : '';
  for (const part of parts) {
    current = current === sep ? join(current, part) : current ? join(current, part) : part;
    const stat = await lstat(current);
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      throw new Error(`Output ancestor must be a real directory, not a symlink: ${current}`);
    }
  }
  return assertRealDirectory(path, 'Output parent');
}

export async function verifyTreeDigest(root, expected) {
  const actual = await digestTree(root, {excludeProvenance: true});
  if (actual !== expected) throw new Error(`Generated tree integrity check failed: expected ${expected}, got ${actual}`);
  return actual;
}

export async function openExclusive(path, mode) {
  return open(path, 'wx', mode);
}

export function nativePath(root, relativePath) {
  return join(root, ...relativePath.split('/'));
}
