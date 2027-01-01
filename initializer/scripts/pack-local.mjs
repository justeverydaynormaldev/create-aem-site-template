#!/usr/bin/env node
import {createHash} from 'node:crypto';
import {chmod, copyFile, cp, lstat, mkdir, mkdtemp, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {execFileSync, spawnSync} from 'node:child_process';
import {dirname, join, resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {acceptedBaseline} from '../src/generate.mjs';
import {digestEntries, selectProjectSource} from '../src/tree.mjs';
import {loadReferenceRuntime} from '../src/reference-runtime.mjs';
import {isSemVer} from '../../reference-project/scripts/identity-remapping.mjs';

const initializerRoot = resolve(fileURLToPath(new URL('../', import.meta.url)));
const repositoryRoot = resolve(initializerRoot, '..');
const approvedCandidateVersion = '0.1.0-beta.1';
// Empreinte du lock approuvé, hors versions de l'initializer uniquement.
const approvedLockDigest = 'a75d192000c1f4832a08c1e9590e2599b663620b30ebd8ff59e85e2b1f4e07bf';
const lockPackages = new Map([
  ['ajv', '8.20.0'],
  ['fast-deep-equal', '3.1.3'],
  ['fast-uri', '3.1.9'],
  ['json-schema-traverse', '1.0.0'],
  ['require-from-string', '2.0.2'],
  ['saxes', '6.0.0'],
  ['xmlchars', '2.2.0']
]);
const bundledLicenseEvidence = new Map([
  ['ajv', {license: 'MIT', notice: 'LICENSE'}],
  ['fast-deep-equal', {license: 'MIT', notice: 'LICENSE'}],
  ['fast-uri', {license: 'BSD-3-Clause', notice: 'LICENSE'}],
  ['json-schema-traverse', {license: 'MIT', notice: 'LICENSE'}],
  ['require-from-string', {license: 'MIT', notice: 'license'}],
  ['saxes', {license: 'ISC', notice: null}],
  ['xmlchars', {license: 'MIT', notice: 'LICENSE'}]
]);
const comparePath = (left, right) => Buffer.compare(Buffer.from(left), Buffer.from(right));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const npmPackMode = mode => mode & 0o111 ? 0o755 : 0o644;
const invalidArchiveSegment = /[<>:"\\|?*\u0000-\u001f\u007f]/u;
const reservedArchiveSegment = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/iu;

function assertSafeArchivePath(path) {
  if (typeof path !== 'string' || !path || path.startsWith('/') ||
      path.split('/').some(segment => !segment || segment === '.' || segment === '..' ||
        invalidArchiveSegment.test(segment) || /[. ]$/u.test(segment) || reservedArchiveSegment.test(segment))) {
    throw new Error(`Unsafe npm pack path: ${path}`);
  }
}

function parseOutput(argv) {
  if (argv.length !== 2 || argv[0] !== '--output' || !argv[1]) {
    throw new Error('Usage: node scripts/pack-local.mjs --output <existing-or-new-directory>');
  }
  return resolve(argv[1]);
}

export function assertLockedRuntime(packageJson, lock) {
  if (packageJson.private !== true || packageJson.name !== 'create-aem-site-template' ||
      !isSemVer(packageJson.version) ||
      packageJson.license !== 'MIT' ||
      packageJson.type !== 'module' ||
      packageJson.description !== 'Offline initializer for standalone native AEM Site Templates and Themes.' ||
      JSON.stringify(packageJson.repository) !== JSON.stringify({
        type: 'git', url: 'https://github.com/justeverydaynormaldev/create-aem-site-template.git'
      }) ||
      JSON.stringify(packageJson.bugs) !== JSON.stringify({
        url: 'https://github.com/justeverydaynormaldev/create-aem-site-template/issues'
      }) ||
      packageJson.homepage !== 'https://github.com/justeverydaynormaldev/create-aem-site-template#readme' ||
      JSON.stringify(packageJson.bin) !== JSON.stringify({'create-aem-site-template': './bin/create-aem-site-template.mjs'}) ||
      JSON.stringify(packageJson.files) !== JSON.stringify([
        'LICENSE', 'README.md', 'THIRD-PARTY-NOTICES.md', 'bin/**', 'src/**', 'payload/**', 'locks/**'
      ]) ||
      Object.keys(packageJson).some(key => ![
        'name', 'version', 'private', 'description', 'repository', 'bugs', 'homepage', 'license',
        'type', 'engines', 'packageManager', 'bin', 'files', 'scripts', 'dependencies', 'bundleDependencies'
      ].includes(key)) ||
      packageJson.engines?.node !== '>=22.12.0' || packageJson.engines?.npm !== '10.x' ||
      packageJson.packageManager !== 'npm@10.9.4' ||
      JSON.stringify(packageJson.dependencies) !== JSON.stringify({ajv: '8.20.0', saxes: '6.0.0'}) ||
      JSON.stringify(packageJson.bundleDependencies) !== JSON.stringify(['ajv', 'saxes'])) {
    throw new Error('Initializer package identity, engines, or exact bundled dependencies changed');
  }
  if (lock.lockfileVersion !== 3 || lock.name !== packageJson.name || lock.version !== packageJson.version ||
      lock.packages?.['']?.name !== packageJson.name || lock.packages?.['']?.version !== packageJson.version) {
    throw new Error('Initializer lock identity or version does not match package.json');
  }
  const rootDependencies = lock.packages?.['']?.dependencies ?? {};
  if (JSON.stringify(rootDependencies) !== JSON.stringify(packageJson.dependencies)) {
    throw new Error('Initializer lock root dependencies do not match package.json');
  }
  if (lock.packages?.['']?.license !== packageJson.license) {
    throw new Error('Initializer lock root license does not match package.json');
  }
  if (JSON.stringify(lock.packages[''].bundleDependencies) !== JSON.stringify(packageJson.bundleDependencies) ||
      JSON.stringify(lock.packages[''].engines) !== JSON.stringify(packageJson.engines) ||
      JSON.stringify(lock.packages[''].bin) !== JSON.stringify({'create-aem-site-template': 'bin/create-aem-site-template.mjs'})) {
    throw new Error('Initializer lock root bundle, engines, or bin do not match the approved contract');
  }
  const actual = new Map(Object.entries(lock.packages ?? {})
    .filter(([path]) => path.startsWith('node_modules/'))
    .map(([path, entry]) => [path.slice('node_modules/'.length), entry.version]));
  if (actual.size !== lockPackages.size ||
      [...lockPackages].some(([name, version]) => actual.get(name) !== version)) {
    throw new Error('Initializer lock dependency closure differs from the approved Ajv/Saxes set');
  }
  const approvedShape = structuredClone(lock);
  delete approvedShape.version;
  delete approvedShape.packages[''].version;
  if (sha256(Buffer.from(JSON.stringify(approvedShape))) !== approvedLockDigest) {
    throw new Error('Initializer lock metadata, dependency graph, or integrity differs from the approved lock');
  }
}

export function stagedManifest(packageJson, lock) {
  assertLockedRuntime(packageJson, lock);
  const staged = structuredClone(packageJson);
  delete staged.scripts;
  if (staged.version === approvedCandidateVersion) delete staged.private;
  staged.g6dPayloadVersion = 1;
  return staged;
}

function gitOutput(args) {
  return execFileSync('git', args, {cwd: repositoryRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});
}

function assertCleanTrackedPaths(paths) {
  const diff = spawnSync('git', ['diff', '--quiet', 'HEAD', '--', ...paths], {
    cwd: repositoryRoot,
    stdio: 'ignore'
  });
  if (diff.error) throw diff.error;
  if (diff.status !== 0) throw new Error(`Refusing to pack modified tracked paths: ${paths.join(', ')}`);
}

function trackedPaths(prefix) {
  const rootPrefix = `${prefix}/`;
  return gitOutput(['ls-files', '-z', '--', prefix]).split('\0')
    .filter(path => path.startsWith(rootPrefix));
}

function trackedReferenceEnginePaths() {
  const roots = [
    'reference-project/scripts/source-selection.mjs',
    'reference-project/scripts/package-selection.mjs',
    'reference-project/scripts/profile-materialization.mjs',
    'reference-project/scripts/identity-remapping.mjs'
  ];
  const validation = trackedPaths('reference-project/scripts/validation')
    .filter(path => path.endsWith('.mjs'));
  const paths = [...new Set([...roots, ...validation])].sort(comparePath);
  const tracked = new Set(trackedPaths('reference-project/scripts'));
  const missing = paths.filter(path => !tracked.has(path));
  if (missing.length) throw new Error(`Reference engine sources are not tracked: ${missing.join(', ')}`);
  assertCleanTrackedPaths(paths);
  return paths;
}

async function trackedSourceEntries() {
  const {referenceRoot} = await loadReferenceRuntime();
  if (resolve(referenceRoot) !== resolve(repositoryRoot, 'reference-project')) {
    throw new Error('Local package staging requires the tracked Reference Project checkout');
  }

  const prefix = 'reference-project/';
  const tracked = new Set(gitOutput(['ls-files', '-z', '--', 'reference-project'])
    .split('\0').filter(Boolean).map(path => path.startsWith(prefix) ? path.slice(prefix.length) : path));
  const selected = await selectProjectSource(referenceRoot);
  assertCleanTrackedPaths(selected.map(entry => `${prefix}${entry.path}`));
  const selectedFiles = selected.filter(entry => entry.type === 'file');
  const untracked = selectedFiles.filter(entry => !tracked.has(entry.path)).map(entry => entry.path);
  if (untracked.length) {
    throw new Error(`Refusing to pack untracked Reference Project sources: ${untracked.join(', ')}`);
  }
  const files = new Set(selectedFiles.map(entry => entry.path));
  const neededDirectories = new Set();
  for (const path of files) {
    let parent = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
    while (parent) {
      neededDirectories.add(parent);
      parent = parent.includes('/') ? parent.slice(0, parent.lastIndexOf('/')) : '';
    }
  }
  const entries = selected.filter(entry => entry.type === 'file'
    ? files.has(entry.path)
    : neededDirectories.has(entry.path));
  return entries.sort((a, b) => comparePath(a.path, b.path));
}

async function copyTrackedInitializerRuntime(stage, prefix) {
  const paths = trackedPaths(prefix);
  if (!paths.length) throw new Error(`No tracked initializer sources found under ${prefix}`);
  for (const path of paths) {
    const source = join(repositoryRoot, ...path.split('/'));
    const destination = join(stage, path.slice('initializer/'.length));
    const stat = await lstat(source);
    if (!stat.isFile() || stat.isSymbolicLink()) throw new Error(`Invalid tracked initializer runtime entry: ${path}`);
    await mkdir(dirname(destination), {recursive: true, mode: 0o755});
    await copyFile(source, destination);
    const mode = path === 'initializer/bin/create-aem-site-template.mjs' ? 0o755 : stat.mode & 0o777;
    await chmod(destination, mode);
  }
}

async function copyInitializerRuntime(stage, packageJson, packageLock) {
  assertCleanTrackedPaths([
    'initializer/bin',
    'initializer/src',
    'initializer/LICENSE',
    'initializer/README.md',
    'initializer/THIRD-PARTY-NOTICES.md',
    'initializer/package.json',
    'initializer/package-lock.json'
  ]);
  await copyTrackedInitializerRuntime(stage, 'initializer/bin');
  await copyTrackedInitializerRuntime(stage, 'initializer/src');
  for (const path of ['initializer/LICENSE', 'initializer/THIRD-PARTY-NOTICES.md', 'initializer/README.md']) {
    if (!gitOutput(['ls-files', '--', path]).trim()) throw new Error(`Initializer package file is not tracked: ${path}`);
    const source = join(repositoryRoot, path);
    const stat = await lstat(source);
    if (!stat.isFile() || stat.isSymbolicLink()) throw new Error(`Invalid initializer legal notice: ${path}`);
    const destination = join(stage, path.slice('initializer/'.length));
    await copyFile(source, destination);
    await chmod(destination, 0o644);
  }
  const stagedPackage = stagedManifest(packageJson, packageLock);
  await writeFile(join(stage, 'package.json'), `${JSON.stringify(stagedPackage, null, 2)}\n`, {flag: 'wx', mode: 0o644});
  await mkdir(join(stage, 'locks'), {mode: 0o755});
  await writeFile(join(stage, 'locks/initializer-package-lock'), `${JSON.stringify(packageLock, null, 2)}\n`, {
    flag: 'wx',
    mode: 0o644
  });

  const {referenceRoot} = await loadReferenceRuntime();
  const engineRoot = join(stage, 'src/engine/reference-project');
  await mkdir(engineRoot, {recursive: true, mode: 0o755});
  const engineInventory = [];
  for (const trackedPath of trackedReferenceEnginePaths()) {
    const relativePath = trackedPath.slice('reference-project/'.length);
    const source = join(repositoryRoot, ...trackedPath.split('/'));
    const destination = join(engineRoot, ...relativePath.split('/'));
    const stat = await lstat(source);
    if (!stat.isFile() || stat.isSymbolicLink()) {
      throw new Error(`Invalid tracked Reference Project engine source: ${trackedPath}`);
    }
    const bytes = await readFile(source);
    await mkdir(dirname(destination), {recursive: true, mode: 0o755});
    await writeFile(destination, bytes, {flag: 'wx', mode: stat.mode & 0o777});
    await chmod(destination, stat.mode & 0o777);
    engineInventory.push({
      path: relativePath,
      size: bytes.length,
      mode: stat.mode & 0o777,
      sha256: sha256(bytes)
    });
  }

  const nodeModules = join(initializerRoot, 'node_modules');
  await mkdir(join(stage, 'node_modules'), {mode: 0o755});
  for (const name of lockPackages.keys()) {
    const source = join(nodeModules, name);
    const stat = await lstat(source).catch(error => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    if (!stat?.isDirectory() || stat.isSymbolicLink()) {
      throw new Error(`Run npm ci --prefix initializer before packing; missing locked dependency ${name}`);
    }
    await cp(source, join(stage, 'node_modules', name), {
      recursive: true,
      dereference: false,
      preserveTimestamps: true,
      filter: async path => {
        const entry = await lstat(path);
        if (entry.isSymbolicLink()) throw new Error(`Symbolic link in locked dependency ${name}: ${path}`);
        return entry.isFile() || entry.isDirectory();
      }
    });
  }
  return engineInventory;
}

async function stagePayload(stage, entries) {
  const {referenceRoot} = await loadReferenceRuntime();
  const sourceStat = await lstat(referenceRoot);
  const rootMode = sourceStat.mode & 0o777;
  const fileEntries = entries.filter(entry => entry.type === 'file');
  const fileBytes = new Map();
  const inventoryEntries = entries.map(entry => {
    if (entry.type === 'directory') {
      return {path: entry.path, type: 'directory', mode: entry.mode, size: 0, sha256: null, transport: null};
    }
    return null;
  });
  let fileIndex = 0;
  for (const entry of fileEntries) {
    const bytes = await readFile(join(referenceRoot, ...entry.path.split('/')));
    fileBytes.set(entry.path, bytes);
    const transport = `transport/${String(fileIndex++).padStart(8, '0')}`;
    inventoryEntries[entries.indexOf(entry)] = {
      path: entry.path,
      type: 'file',
      mode: entry.mode,
      size: bytes.length,
      sha256: sha256(bytes),
      transport
    };
  }
  const snapshotDigest = await digestEntries(referenceRoot, entries);
  const payloadRoot = join(stage, 'payload');
  await mkdir(join(payloadRoot, 'transport'), {recursive: true, mode: 0o755});
  for (const entry of fileEntries) {
    const record = inventoryEntries[entries.indexOf(entry)];
    const transport = join(payloadRoot, record.transport);
    const bytes = fileBytes.get(entry.path);
    await writeFile(transport, bytes, {flag: 'wx', mode: entry.mode});
    await chmod(transport, entry.mode);
  }
  const inventory = {
    version: 1,
    algorithm: 'sha256-tree-v1',
    rootMode,
    snapshotDigest,
    entries: inventoryEntries
  };
  await writeFile(join(payloadRoot, 'inventory.json'), `${JSON.stringify(inventory, null, 2)}\n`, {
    flag: 'wx',
    mode: 0o644
  });
  return {inventory, fileBytes};
}

async function listFiles(root, prefix = '') {
  const result = [];
  for (const child of await readdir(root, {withFileTypes: true})) {
    const path = prefix ? `${prefix}/${child.name}` : child.name;
    const absolute = join(root, child.name);
    const stat = await lstat(absolute);
    if (stat.isSymbolicLink()) throw new Error(`Unexpected symbolic link in pack staging: ${path}`);
    if (stat.isDirectory()) result.push(...await listFiles(absolute, path));
    else if (stat.isFile()) result.push({path, size: stat.size, mode: stat.mode & 0o777});
    else throw new Error(`Unsupported pack staging entry: ${path}`);
  }
  return result.sort((a, b) => comparePath(a.path, b.path));
}

function assertArchiveList(packFiles, stagedFiles) {
  const paths = packFiles.map(entry => entry.path);
  const packedByPath = new Map(packFiles.map(entry => [entry.path, entry]));
  const folded = new Map();
  for (const path of paths) {
    assertSafeArchivePath(path);
    const key = path.normalize('NFC').toLocaleLowerCase('en-US');
    if (folded.has(key)) throw new Error(`Duplicate or case-colliding npm pack path: ${path}`);
    folded.set(key, path);
  }
  const expectedCore = stagedFiles
    .filter(entry => !entry.path.startsWith('node_modules/'))
    .map(entry => entry.path)
    .sort(comparePath);
  const actualCore = paths.filter(path => !path.startsWith('node_modules/')).sort(comparePath);
  if (JSON.stringify(actualCore) !== JSON.stringify(expectedCore)) {
    throw new Error('npm pack omitted or added package, runtime, lock, or payload files');
  }
  const stagedDependencies = new Set(stagedFiles
    .filter(entry => entry.path.startsWith('node_modules/'))
    .map(entry => entry.path));
  const packedDependencies = new Set(paths.filter(path => path.startsWith('node_modules/')));
  for (const path of stagedDependencies) {
    if (!packedDependencies.has(path)) throw new Error(`npm pack omitted bundled dependency file: ${path}`);
  }
  for (const path of packedDependencies) {
    if (!stagedDependencies.has(path)) {
      throw new Error(`npm pack added an unexpected bundled dependency file: ${path}`);
    }
  }
  for (const entry of stagedFiles.filter(file => !file.path.startsWith('node_modules/'))) {
    const packed = packedByPath.get(entry.path);
    if (!packed || packed.size !== entry.size || packed.mode !== npmPackMode(entry.mode)) {
      throw new Error(`npm pack changed core file size or mode: ${entry.path}`);
    }
  }
  const executable = packedByPath.get('bin/create-aem-site-template.mjs');
  if (!executable || (executable.mode & 0o111) === 0) {
    throw new Error('npm pack did not preserve the executable initializer bin mode');
  }
  for (const path of paths) {
    if (path.startsWith('node_modules/')) {
      const name = path.slice('node_modules/'.length).split('/')[0];
      if (!lockPackages.has(name) && name !== '.package-lock.json') {
        throw new Error(`Unexpected bundled runtime dependency: ${name}`);
      }
    } else if (!['package.json', 'LICENSE', 'README.md', 'THIRD-PARTY-NOTICES.md', 'bin', 'src', 'payload', 'locks'].some(root =>
      path === root || path.startsWith(`${root}/`))) {
      throw new Error(`Unexpected npm tarball content: ${path}`);
    }
  }
}

async function inspectTarball(tarball, stage, npmFiles) {
  const names = execFileSync('tar', ['-tzf', tarball], {encoding: 'utf8'}).trimEnd().split('\n');
  const verboseLines = execFileSync('tar', ['-tvzf', tarball], {encoding: 'utf8'}).trimEnd().split('\n');
  if (names.length !== verboseLines.length) throw new Error('Tar metadata listings disagree');
  const normalized = [];
  const actualDirectories = new Set();
  const archiveNames = new Set();
  for (const [index, name] of names.entries()) {
    if (!name) continue;
    const type = verboseLines[index]?.[0];
    if (type !== '-' && type !== 'd') throw new Error(`Unsupported npm tarball entry type ${type ?? '?'}: ${name}`);
    const directory = name.endsWith('/');
    if (directory !== (type === 'd')) throw new Error(`Tarball type/name mismatch: ${name}`);
    const withoutSlash = directory ? name.slice(0, -1) : name;
    if (withoutSlash === 'package' && directory) {
      if (actualDirectories.has('')) throw new Error(`Duplicate npm tarball entry: ${name}`);
      actualDirectories.add('');
      continue;
    }
    if (!withoutSlash.startsWith('package/')) throw new Error(`Unsafe npm tarball entry: ${name}`);
    const path = withoutSlash.slice('package/'.length);
    assertSafeArchivePath(path);
    const key = path;
    if (archiveNames.has(key)) throw new Error(`Duplicate npm tarball entry: ${name}`);
    archiveNames.add(key);
    if (directory) actualDirectories.add(path);
    else normalized.push(path);
  }
  if (normalized.length !== npmFiles.length || new Set(normalized).size !== normalized.length ||
      normalized.some(name => !npmFiles.some(file => file.path === name))) {
    throw new Error('Actual npm tarball entries differ from npm pack --json inventory');
  }
  const expectedDirectories = new Set(['']);
  for (const file of normalized) {
    let parent = dirname(file);
    while (parent !== '.') {
      expectedDirectories.add(parent);
      parent = dirname(parent);
    }
  }
  if ([...actualDirectories].some(path => !expectedDirectories.has(path))) {
    throw new Error('Actual npm tarball contains an unexpected directory');
  }
  const extracted = await mkdtemp(join(tmpdir(), 'aem-site-template-pack-inspect-'));
  try {
    execFileSync('tar', ['-xzf', tarball, '-C', extracted], {stdio: 'ignore'});
    const unpackedRoot = join(extracted, 'package');
    const unpackedFiles = await listFiles(unpackedRoot);
    const expected = npmFiles.map(file => ({path: file.path, size: file.size, mode: file.mode}))
      .sort((a, b) => comparePath(a.path, b.path));
    if (JSON.stringify(unpackedFiles) !== JSON.stringify(expected)) {
      throw new Error('Extracted tarball file types, sizes, or modes differ from npm pack inventory');
    }
    const packedManifest = JSON.parse(await readFile(join(unpackedRoot, 'package.json'), 'utf8'));
    if (packedManifest.scripts !== undefined) {
      throw new Error('Packaged initializer must not contain lifecycle or implicit scripts');
    }
    for (const [name, version] of lockPackages) {
      const dependency = JSON.parse(await readFile(join(unpackedRoot, 'node_modules', name, 'package.json'), 'utf8'));
      if (dependency.version !== version) throw new Error(`Tarball bundled ${name}@${dependency.version}, expected ${version}`);
      const evidence = bundledLicenseEvidence.get(name);
      if (dependency.license !== evidence.license) {
        throw new Error(`Tarball bundled an unexpected ${name} license: ${dependency.license}`);
      }
      if (evidence.notice) {
        const noticePath = join('node_modules', name, evidence.notice);
        const notice = await readFile(join(unpackedRoot, noticePath)).catch(error => {
          throw new Error(`npm tarball omitted required dependency notice: ${noticePath} (${error.message})`);
        });
        const sourceNotice = await readFile(join(stage, noticePath));
        if (!notice.length || !notice.equals(sourceNotice)) {
          throw new Error(`Bundled dependency notice changed: ${noticePath}`);
        }
      }
    }
    const saxesNotice = await readFile(join(stage, 'THIRD-PARTY-NOTICES.md'), 'utf8');
    for (const text of ['The ISC License', 'Copyright (c) Contributors',
      'Copyright (c) Isaac Z. Schlueter and Contributors', 'Mathias Bynens']) {
      if (!saxesNotice.includes(text)) throw new Error(`Third-party notice is incomplete: ${text}`);
    }
    const packedByPath = new Map(npmFiles.map(file => [file.path, file]));
    for (const file of await listFiles(stage)) {
      const source = await readFile(join(stage, ...file.path.split('/')));
      const packedMetadata = packedByPath.get(file.path);
      if (!packedMetadata || packedMetadata.size !== file.size || packedMetadata.mode !== npmPackMode(file.mode)) {
        throw new Error(`npm tarball changed staged size or mode: ${file.path}`);
      }
      const packed = await readFile(join(unpackedRoot, ...file.path.split('/')));
      if (!packed) continue;
      if (!source.equals(packed)) throw new Error(`Tarball bytes differ from staged package: ${file.path}`);
    }
    for (const [name] of lockPackages) {
      const stagedDependency = join(stage, 'node_modules', name);
      const packedDependency = join(unpackedRoot, 'node_modules', name);
      const packedFiles = new Set((await listFiles(packedDependency)).map(file => file.path));
      const notices = (await listFiles(stagedDependency))
        .filter(file => /^(?:LICENSE|NOTICE)(?:\..*)?$/iu.test(file.path.split('/').at(-1)));
      for (const notice of notices) {
        if (!packedFiles.has(notice.path)) throw new Error(`npm pack omitted dependency notice: ${name}/${notice.path}`);
        const before = await readFile(join(stagedDependency, ...notice.path.split('/')));
        const after = await readFile(join(packedDependency, ...notice.path.split('/')));
        if (!before.equals(after)) throw new Error(`Bundled dependency notice changed: ${name}/${notice.path}`);
      }
    }
  } finally {
    await rm(extracted, {recursive: true, force: true});
  }
}

export async function packLocalInitializer(outputDirectory) {
  const output = resolve(outputDirectory);
  await mkdir(output, {recursive: true});
  if ((await readdir(output)).length) throw new Error('Tarball output directory must be empty');
  const packageJson = JSON.parse(await readFile(join(initializerRoot, 'package.json'), 'utf8'));
  const packageLock = JSON.parse(await readFile(join(initializerRoot, 'package-lock.json'), 'utf8'));
  assertLockedRuntime(packageJson, packageLock);
  const hiddenLock = JSON.parse(await readFile(join(initializerRoot, 'node_modules/.package-lock.json'), 'utf8')
    .catch(error => {
      throw new Error(`Run npm ci --prefix initializer before packing; npm lock metadata is missing: ${error.message}`);
    }));
  for (const name of lockPackages.keys()) {
    const packagePath = `node_modules/${name}`;
    const locked = packageLock.packages[packagePath];
    const installed = hiddenLock.packages?.[packagePath];
    const installedManifest = JSON.parse(await readFile(join(initializerRoot, packagePath, 'package.json'), 'utf8'));
    if (!installed || installed.version !== locked.version || installed.integrity !== locked.integrity ||
        installed.resolved !== locked.resolved || installedManifest.version !== locked.version) {
      throw new Error(`Installed ${name} metadata does not match the npm-ci lockfile`);
    }
  }
  const entries = await trackedSourceEntries();
  const stage = await mkdtemp(join(tmpdir(), 'create-aem-site-template-pack-'));
  try {
    const engineInventory = await copyInitializerRuntime(stage, packageJson, packageLock);
    const {inventory} = await stagePayload(stage, entries);
    const stageFiles = await listFiles(stage);
    const npmPath = process.env.npm_execpath;
    const npmExecutable = npmPath ? process.execPath : 'npm';
    const npmArguments = npmPath
      ? [npmPath, 'pack', '--json', '--ignore-scripts', '--pack-destination', output]
      : ['pack', '--json', '--ignore-scripts', '--pack-destination', output];
    const packed = spawnSync(npmExecutable, npmArguments, {
      cwd: stage,
      encoding: 'utf8',
      env: {...process.env, npm_config_offline: 'true'},
      maxBuffer: 16 * 1024 * 1024,
      shell: false
    });
    if (packed.error) throw packed.error;
    if (packed.status !== 0) throw new Error(`npm pack failed: ${packed.stderr || packed.stdout}`);
    const result = JSON.parse(packed.stdout);
    if (!Array.isArray(result) || result.length !== 1 || !Array.isArray(result[0].files)) {
      throw new Error('npm pack did not return its JSON file inventory');
    }
    const {files: npmFiles, filename} = result[0];
    if (filename !== `${packageJson.name}-${packageJson.version}.tgz` ||
        result[0].name !== packageJson.name || result[0].version !== packageJson.version) {
      throw new Error('npm pack returned an unexpected package identity or filename');
    }
    assertArchiveList(npmFiles, stageFiles);
    const tarball = join(output, filename);
    await inspectTarball(tarball, stage, npmFiles);

    const actualCommit = gitOutput(['rev-parse', 'HEAD']).trim();
    const report = {
      schemaVersion: 1,
      package: {name: packageJson.name, version: packageJson.version, filename},
      source: {
        acceptedBaseline,
        packagedCommit: actualCommit,
        snapshotAlgorithm: inventory.algorithm,
        snapshotDigest: inventory.snapshotDigest,
        fileCount: inventory.entries.filter(entry => entry.type === 'file').length,
        directoryCount: inventory.entries.filter(entry => entry.type === 'directory').length
      },
      bundle: Object.fromEntries(lockPackages),
      licenseAudit: Object.fromEntries([...bundledLicenseEvidence].map(([name, evidence]) => [
        name,
        {version: lockPackages.get(name), spdx: evidence.license,
          notice: evidence.notice ? `node_modules/${name}/${evidence.notice}` : 'THIRD-PARTY-NOTICES.md'}
      ])),
      engine: {
        source: 'tracked Reference Project scripts',
        inventory: engineInventory
      },
      lifecycleScripts: {packageManifest: 'absent', npmPack: '--ignore-scripts'},
      dependencyTrust: {
        preparation: 'npm ci --prefix initializer using the checked-in package-lock.json',
        integrity: 'npm ci verifies package-lock SRI; packer checks npm hidden-lock metadata, installed versions, packed bytes, package license identifiers, and retained notices',
        limitation: 'installed node_modules bytes are not independently re-derived from the registry tarball SRI'
      },
      tarball: {sha256: sha256(await readFile(tarball)), size: (await lstat(tarball)).size},
      archiveFileCount: npmFiles.length
    };
    await writeFile(join(output, 'g6d-pack-report.json'), `${JSON.stringify(report, null, 2)}\n`, {flag: 'wx', mode: 0o644});
    return {tarball, report};
  } finally {
    await rm(stage, {recursive: true, force: true});
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const output = parseOutput(process.argv.slice(2));
    const result = await packLocalInitializer(output);
    process.stdout.write(`${JSON.stringify(result.report, null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`Erreur : ${error.message}\n`);
    process.exitCode = 1;
  }
}
