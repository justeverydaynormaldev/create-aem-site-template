import {createHash} from 'node:crypto';
import {lstat, open, readdir, readFile, realpath} from 'node:fs/promises';
import {join, resolve, sep} from 'node:path';
import {loadReferenceRuntime} from './reference-runtime.mjs';

const ignoredNames = new Set([
  '.git', 'node_modules', 'dist', 'target', '.cache', 'cache', '.npm',
  'playwright-report', 'test-results', 'coverage'
]);
const reservedName = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/iu;
const portableInvalid = /[<>:"\\|?*\u0000-\u001f]/u;
const sourceExcludedSegments = new Set([
  '.git', 'node_modules', 'dist', 'target', '.cache', 'cache', '.npm', 'reports',
  'logs', 'tmp', 'temp', 'playwright-report', 'test-results', 'coverage'
]);

export function isExcludedSourcePath(path, excludedProjectPaths = ['.github/agents/initializer-maintainer.agent.md']) {
  const segments = path.split('/');
  const name = segments.at(-1);
  return excludedProjectPaths.includes(path) ||
    segments.some(segment => sourceExcludedSegments.has(segment)) ||
    (/^\.env(?:\..*)?$/u.test(name) && name !== '.env.example') ||
    /\.log$/iu.test(name) ||
    /^(?:id_rsa|id_ed25519|credentials?|secrets?)$/iu.test(name) ||
    /\.(?:pem|key|p12|pfx|keystore)$/iu.test(name);
}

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

function addPathEntry(entries, seen, path, type, mode) {
  let parent = '';
  for (const segment of path.split('/')) {
    parent = parent ? `${parent}/${segment}` : segment;
    const folded = parent.normalize('NFC').toLocaleLowerCase('en-US');
    const previous = seen.get(folded);
    if (previous && previous !== parent) {
      throw new Error(`Case-insensitive path collision: ${previous} and ${parent}`);
    }
    seen.set(folded, parent);
  }
  entries.push({path, type, mode});
}

export async function selectProjectSource(root, options = {}) {
  const runtime = await loadReferenceRuntime();
  root ??= runtime.referenceRoot;
  const rootEntries = options.rootEntries ?? runtime.projectRootEntries;
  const approvedThemePaths = options.approvedThemePaths ?? runtime.themePaths;
  const excludedPaths = options.excludedProjectPaths ?? runtime.excludedProjectPaths;
  const source = await realpath(root);
  const rootStat = await lstat(root);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) {
    throw new Error('Project source must be a real directory');
  }
  const entries = [];
  const seen = new Map();
  const visit = async (directory, prefix) => {
    const children = await readdir(directory, {withFileTypes: true});
    children.sort((a, b) => Buffer.compare(Buffer.from(a.name), Buffer.from(b.name)));
    for (const child of children) {
      const path = prefix ? `${prefix}/${child.name}` : child.name;
      if (isExcludedSourcePath(path, excludedPaths)) continue;
      assertPortablePath(path);
      const absolute = join(directory, child.name);
      const stat = await lstat(absolute);
      if (stat.isSymbolicLink()) throw new Error(`Symbolic links are not allowed in the project source: ${path}`);
      if (stat.isDirectory()) {
        addPathEntry(entries, seen, path, 'directory', stat.mode & 0o777);
        await visit(absolute, path);
      } else if (stat.isFile()) {
        addPathEntry(entries, seen, path, 'file', stat.mode & 0o777);
      } else {
        throw new Error(`Unsupported project entry type: ${path}`);
      }
    }
  };
  const topEntries = await readdir(source);
  const allowedRootEntries = new Set(rootEntries);
  for (const name of topEntries) {
    if (isExcludedSourcePath(name, excludedPaths)) continue;
    if (!allowedRootEntries.has(name)) throw new Error(`Unapproved Reference Project root entry: ${name}`);
  }
  for (const name of rootEntries) {
    const path = join(source, name);
    const stat = await lstat(path).catch(error => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    if (!stat) continue;
    if (stat.isSymbolicLink()) throw new Error(`Symbolic links are not allowed in the project source: ${name}`);
    if (stat.isDirectory()) {
      if (name === 'theme') {
        const themeEntries = new Set(approvedThemePaths);
        const requiredDirectories = new Set();
        addPathEntry(entries, seen, 'theme', 'directory', stat.mode & 0o777);
        for (const file of approvedThemePaths) {
          let parent = file.includes('/') ? file.slice(0, file.lastIndexOf('/')) : '';
          while (parent) {
            requiredDirectories.add(parent);
            parent = parent.includes('/') ? parent.slice(0, parent.lastIndexOf('/')) : '';
          }
        }
        for (const directory of [...requiredDirectories].sort((a, b) =>
          a.split('/').length - b.split('/').length || Buffer.compare(Buffer.from(a), Buffer.from(b)))) {
          const absolute = join(path, ...directory.split('/'));
          const directoryStat = await lstat(absolute);
          if (!directoryStat.isDirectory() || directoryStat.isSymbolicLink()) {
            throw new Error(`Missing approved Theme source directory: ${directory}`);
          }
          addPathEntry(entries, seen, `theme/${directory}`, 'directory', directoryStat.mode & 0o777);
        }
        for (const file of themeEntries) {
          if (isExcludedSourcePath(`theme/${file}`)) continue;
          const absolute = join(path, ...file.split('/'));
          const fileStat = await lstat(absolute);
          if (!fileStat.isFile() || fileStat.isSymbolicLink()) {
            throw new Error(`Missing approved Theme source file: ${file}`);
          }
          addPathEntry(entries, seen, `theme/${file}`, 'file', fileStat.mode & 0o777);
        }
      } else {
        addPathEntry(entries, seen, name, 'directory', stat.mode & 0o777);
        await visit(path, name);
      }
    } else if (stat.isFile()) {
      addPathEntry(entries, seen, name, 'file', stat.mode & 0o777);
    } else {
      throw new Error(`Unsupported Reference Project root entry: ${name}`);
    }
  }
  entries.sort((a, b) => Buffer.compare(Buffer.from(a.path), Buffer.from(b.path)));
  return entries;
}

export async function digestEntries(root, entries, {excludeProvenance = false} = {}) {
  const selected = entries.filter(entry => !excludeProvenance || entry.path !== 'generation-provenance.json');
  const hash = createHash('sha256');
  const header = Buffer.alloc(17);
  const rootStat = await lstat(root);
  const records = [
    {path: '', type: 'directory', mode: rootStat.mode & 0o777, root: true},
    ...selected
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

export async function digestTree(root, {excludeProvenance = false, excludeIgnored = false} = {}) {
  const entries = await collectTree(root, {excludeProvenance, excludeIgnored});
  return digestEntries(root, entries, {excludeProvenance});
}

export async function assertRealDirectory(path, label) {
  const stat = await lstat(path);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error(`${label} must be a real directory: ${path}`);
  const resolved = await realpath(path);
  return {dev: stat.dev, ino: stat.ino, resolved};
}

export async function validateDirectoryChain(path) {
  const absolute = resolve(path);
  const parts = absolute.split(sep).filter(Boolean);
  let current = absolute.startsWith(sep) ? sep : '';
  const chain = [];
  for (const part of parts) {
    current = current === sep ? join(current, part) : current ? join(current, part) : part;
    const stat = await lstat(current);
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      throw new Error(`Output ancestor must be a real directory, not a symlink: ${current}`);
    }
    chain.push({path: current, dev: stat.dev, ino: stat.ino});
  }
  const result = await assertRealDirectory(path, 'Output parent');
  return {...result, chain};
}

export async function assertDirectoryChain(expected) {
  for (const entry of expected.chain) {
    const stat = await lstat(entry.path);
    if (!stat.isDirectory() || stat.isSymbolicLink() ||
        stat.dev !== entry.dev || stat.ino !== entry.ino) {
      throw new Error(`Output ancestor changed during generation: ${entry.path}`);
    }
  }
  const resolved = await realpath(expected.chain.at(-1)?.path ?? sep);
  if (resolved !== expected.resolved) throw new Error('Output ancestor chain changed during generation');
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
