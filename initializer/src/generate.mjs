import {lstat, mkdtemp, readFile, readdir, realpath, rmdir, unlink, writeFile} from 'node:fs/promises';
import {basename, dirname, isAbsolute, join, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {normalizeConfiguration} from './config.mjs';
import {assertCaseDistinctTarget, copyProjectSource, reserveAndCopyTree} from './filesystem.mjs';
import {initializerName, initializerVersion} from './package-metadata.mjs';
import {loadReferenceRuntime} from './reference-runtime.mjs';
import {
  assertPortablePath,
  assertDirectoryChain,
  assertRealDirectory,
  collectTree,
  digestTree,
  validateDirectoryChain,
  verifyTreeDigest
} from './tree.mjs';

export const acceptedBaseline = '8413d22ae6ad81d2317df308ea5284baa66e5b14';
const initializerRoot = resolve(fileURLToPath(new URL('../', import.meta.url)));
export const referenceRoot = resolve(initializerRoot, '../reference-project');

function assertSafeOutputArgument(value, protectedRoots = []) {
  if (typeof value !== 'string' || !value || value.includes('\0')) {
    throw new Error('Output path is required and must not contain a NUL character');
  }
  const rawSegments = value.split(/[\\/]/u);
  if (rawSegments.includes('..')) throw new Error('Output path traversal is not allowed');
  const target = resolve(value);
  if (target === dirname(target)) throw new Error('Filesystem root is not a valid output destination');
  assertPortablePath(basename(target));
  for (const protectedRoot of protectedRoots) {
    const fromProtectedRoot = relative(protectedRoot, target);
    if (fromProtectedRoot === '' ||
        (!fromProtectedRoot.startsWith(`..${sep}`) && fromProtectedRoot !== '..' && !isAbsolute(fromProtectedRoot))) {
      throw new Error('Output destination cannot be inside the initializer or Reference Project');
    }
  }
  return target;
}

async function ensureDestinationAbsent(target) {
  try {
    await lstat(target);
    throw new Error(`Output destination already exists: ${target}`);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

function inodeKey(entry) {
  return `${entry.type}:${entry.dev}:${entry.ino}`;
}

async function assertStageAncestors(path, stage, stageIdentity, parentIdentity, entries) {
  await assertDirectoryChain(parentIdentity);
  const currentStage = await lstat(stage);
  if (!currentStage.isDirectory() || currentStage.isSymbolicLink() ||
      currentStage.dev !== stageIdentity.dev || currentStage.ino !== stageIdentity.ino) {
    throw new Error(`Staging directory changed during cleanup: ${stage}`);
  }
  const relativePath = relative(stage, path);
  const parts = relativePath.split(sep).filter(Boolean);
  let current = stage;
  for (const part of parts) {
    current = join(current, part);
    const expected = entries.get(current);
    if (!expected) throw new Error(`Unowned staging entry: ${current}`);
    const stat = await lstat(current);
    if (stat.isSymbolicLink() || stat.dev !== expected.dev || stat.ino !== expected.ino ||
        (expected.type === 'directory' ? !stat.isDirectory() : !stat.isFile())) {
      throw new Error(`Staging entry changed during cleanup: ${current}`);
    }
  }
}

export async function removeOwnedStage(stage, identity, parentIdentity, owned) {
  const parent = dirname(stage);
  await assertDirectoryChain(parentIdentity);
  const current = await lstat(stage);
  if (!current.isDirectory() || current.isSymbolicLink() ||
      current.dev !== identity.dev || current.ino !== identity.ino) {
    throw new Error(`Staging directory changed during cleanup: ${stage}`);
  }
  const entries = await collectTree(stage);
  const byPath = new Map();
  const ownership = new Set(owned.map(inodeKey));
  for (const entry of entries) {
    const path = join(stage, ...entry.path.split('/'));
    const stat = await lstat(path);
    const actual = {type: entry.type, dev: stat.dev, ino: stat.ino};
    if (!ownership.has(inodeKey(actual)) || (stat.isFile() && stat.nlink !== 1)) {
      throw new Error(`Unowned or linked staging entry; preserved at ${path}`);
    }
    byPath.set(path, actual);
  }
  const stageEntry = {path: stage, ...identity, type: 'directory'};
  if (!ownership.has(inodeKey(stageEntry))) {
    throw new Error(`Staging directory ownership is ambiguous; preserved at ${stage}`);
  }
  for (const entry of [...entries].reverse()) {
    const path = join(stage, ...entry.path.split('/'));
    const parentPath = dirname(path);
    await assertStageAncestors(parentPath, stage, identity, parentIdentity, byPath);
    const stat = await lstat(path);
    const expected = byPath.get(path);
    if (stat.isSymbolicLink() || stat.dev !== expected.dev || stat.ino !== expected.ino) {
      throw new Error(`Staging entry changed during cleanup; preserved at ${path}`);
    }
    if (entry.type === 'file') {
      if (stat.nlink !== 1) throw new Error(`Linked staging file preserved at ${path}`);
      await unlink(path);
    } else {
      if ((await readdir(path)).length) throw new Error(`Non-empty staging directory preserved at ${path}`);
      await rmdir(path);
    }
  }
  await assertDirectoryChain(parentIdentity);
  const finalStage = await lstat(stage);
  if (finalStage.isSymbolicLink() || finalStage.dev !== identity.dev || finalStage.ino !== identity.ino) {
    throw new Error(`Staging directory changed during cleanup; preserved at ${stage}`);
  }
  await rmdir(stage);
}

export async function generateProject(rawConfiguration, outputPath, {afterEntry} = {}) {
  const configuration = rawConfiguration?.identity
    ? rawConfiguration
    : await normalizeConfiguration(rawConfiguration);
  const target = assertSafeOutputArgument(outputPath, [initializerRoot, referenceRoot]);
  const runtime = await loadReferenceRuntime();
  const {referenceRoot: referenceSourceRoot, materializeProfile, materializeIdentity} = runtime;
  assertSafeOutputArgument(outputPath, [initializerRoot, referenceRoot, referenceSourceRoot]);
  const parent = dirname(target);
  const parentIdentity = await validateDirectoryChain(parent);
  await ensureDestinationAbsent(target);
  await assertCaseDistinctTarget(target);
  const source = await assertRealDirectory(referenceSourceRoot, 'Reference Project');
  const stage = await mkdtemp(join(parent, '.create-aem-site-template-stage-'));
  let stageIdentity;
  let stageParentIdentity;
  const owned = [];
  const project = join(stage, 'project');
  let primaryError;
  try {
    stageIdentity = await lstat(stage);
    owned.push({...stageIdentity, path: stage, type: 'directory'});
    stageParentIdentity = await validateDirectoryChain(parent);
    if (stageParentIdentity.dev !== parentIdentity.dev || stageParentIdentity.ino !== parentIdentity.ino ||
        stageParentIdentity.resolved !== parentIdentity.resolved) {
      throw new Error('Output parent changed while reserving staging');
    }
    if ((await realpath(referenceSourceRoot)) !== source.resolved) {
      throw new Error('Reference Project source changed during preflight');
    }
    const sourceSnapshot = await copyProjectSource(referenceSourceRoot, project);
    owned.push(...sourceSnapshot.created);
    const profile = await materializeProfile(project, configuration.selection);
    const identity = await materializeIdentity(project, configuration.identity);

    const siteManifest = JSON.parse(await readFile(join(project, 'manifests/site-foundation.json'), 'utf8'));
    const themeManifest = JSON.parse(await readFile(join(project, 'theme/package.json'), 'utf8'));
    const outputDigest = await digestTree(project);
    const builderVersion = themeManifest.devDependencies?.['@adobe/aem-site-theme-builder'];
    if (!builderVersion) throw new Error('The approved Theme Builder contract version is missing');
    const provenance = {
      initializer: {name: initializerName, version: initializerVersion},
      schemaVersion: configuration.schemaVersion,
      baseline: {acceptedCommit: acceptedBaseline},
      snapshot: {algorithm: 'sha256-tree-v1', digest: sourceSnapshot.snapshotDigest},
      result: {algorithm: 'sha256-tree-v1', digest: outputDigest},
      initialContracts: {
        site: siteManifest.identity.contractVersion,
        themeBuilder: builderVersion
      },
      configuration: configuration.identity && {
        template: configuration.template,
        tenant: configuration.tenant,
        theme: configuration.theme,
        content: configuration.content
      }
    };
    await writeFile(join(project, 'generation-provenance.json'), `${JSON.stringify(provenance, null, 2)}\n`, {flag: 'wx', mode: 0o644});
    const provenanceStat = await lstat(join(project, 'generation-provenance.json'));
    owned.push({
      path: join(project, 'generation-provenance.json'),
      type: 'file',
      dev: provenanceStat.dev,
      ino: provenanceStat.ino
    });
    await verifyTreeDigest(project, outputDigest);
    await assertRealDirectory(parent, 'Output parent');
    const currentParent = await validateDirectoryChain(parent);
    if (currentParent.dev !== parentIdentity.dev || currentParent.ino !== parentIdentity.ino ||
        currentParent.resolved !== parentIdentity.resolved) {
      throw new Error('Output parent changed while preparing the project');
    }
    await reserveAndCopyTree(project, target, {afterEntry});
    return {target, configuration, profile, identity, snapshotDigest: sourceSnapshot.snapshotDigest, outputDigest};
  } catch (error) {
    primaryError = error;
    throw error;
  } finally {
    try {
      if (!stageIdentity || !stageParentIdentity) {
        throw new Error(`Staging directory preserved because its ownership could not be verified: ${stage}`);
      }
      await removeOwnedStage(stage, stageIdentity, stageParentIdentity, owned);
    } catch (cleanupError) {
      if (primaryError) {
        primaryError.message += `; ${cleanupError.message}`;
      } else {
        throw cleanupError;
      }
    }
  }
}

export async function verifyProvenance(projectRoot) {
  const project = resolve(projectRoot);
  const provenance = JSON.parse(await readFile(join(project, 'generation-provenance.json'), 'utf8'));
  if (provenance.result?.algorithm !== 'sha256-tree-v1' ||
      !/^[0-9a-f]{64}$/u.test(provenance.result.digest)) {
    throw new Error('Unsupported or invalid generation provenance digest');
  }
  await verifyTreeDigest(project, provenance.result.digest);
  return provenance;
}
