import {lstat, mkdtemp, readFile, realpath, rm, writeFile} from 'node:fs/promises';
import {basename, dirname, isAbsolute, join, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {materializeIdentity} from '../../reference-project/scripts/identity-remapping.mjs';
import {materializeProfile} from '../../reference-project/scripts/profile-materialization.mjs';
import {normalizeConfiguration} from './config.mjs';
import {copyProjectSource, reserveAndCopyTree} from './filesystem.mjs';
import {
  assertPortablePath,
  assertRealDirectory,
  digestTree,
  validateDirectoryChain,
  verifyTreeDigest
} from './tree.mjs';

const initializerRoot = resolve(fileURLToPath(new URL('../', import.meta.url)));
const referenceRoot = resolve(initializerRoot, '../reference-project');
const acceptedBaseline = '8413d22ae6ad81d2317df308ea5284baa66e5b14';

function assertSafeOutputArgument(value) {
  if (typeof value !== 'string' || !value || value.includes('\0')) {
    throw new Error('Output path is required and must not contain a NUL character');
  }
  const rawSegments = value.split(/[\\/]/u);
  if (rawSegments.includes('..')) throw new Error('Output path traversal is not allowed');
  const target = resolve(value);
  if (target === dirname(target)) throw new Error('Filesystem root is not a valid output destination');
  assertPortablePath(basename(target));
  const fromReference = relative(referenceRoot, target);
  if (fromReference === '' || (!fromReference.startsWith(`..${sep}`) && fromReference !== '..' && !isAbsolute(fromReference))) {
    throw new Error('Output destination cannot be inside the Reference Project');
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

async function removeOwnedStage(stage, identity) {
  try {
    const current = await lstat(stage);
    if (!current.isDirectory() || current.isSymbolicLink() ||
        current.dev !== identity.dev || current.ino !== identity.ino) return;
    await rm(stage, {recursive: true});
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

export async function generateProject(rawConfiguration, outputPath, {afterEntry} = {}) {
  const configuration = rawConfiguration?.identity
    ? rawConfiguration
    : await normalizeConfiguration(rawConfiguration);
  const target = assertSafeOutputArgument(outputPath);
  const parent = dirname(target);
  const parentIdentity = await validateDirectoryChain(parent);
  await ensureDestinationAbsent(target);
  const source = await assertRealDirectory(referenceRoot, 'Reference Project');
  const stage = await mkdtemp(join(parent, '.create-aem-site-template-stage-'));
  const stageIdentity = await lstat(stage);
  const project = join(stage, 'project');
  try {
    if ((await realpath(referenceRoot)) !== source.resolved) {
      throw new Error('Reference Project source changed during preflight');
    }
    await copyProjectSource(referenceRoot, project);
    const profile = await materializeProfile(project, configuration.selection);
    const identity = await materializeIdentity(project, configuration.identity);

    const siteManifest = JSON.parse(await readFile(join(project, 'manifests/site-foundation.json'), 'utf8'));
    const themeManifest = JSON.parse(await readFile(join(project, 'theme/package.json'), 'utf8'));
    const snapshotDigest = await digestTree(project, {excludeProvenance: true});
    const provenance = {
      initializer: {name: 'create-aem-site-template', version: '0.1.0'},
      schemaVersion: configuration.schemaVersion,
      baseline: {acceptedCommit: acceptedBaseline},
      snapshot: {algorithm: 'sha256-tree-v1', digest: snapshotDigest},
      initialContracts: {
        site: siteManifest.contractVersion,
        theme: themeManifest.version
      },
      configuration: configuration.identity && {
        template: configuration.template,
        tenant: configuration.tenant,
        theme: configuration.theme,
        content: configuration.content
      }
    };
    await writeFile(join(project, 'generation-provenance.json'), `${JSON.stringify(provenance, null, 2)}\n`, {flag: 'wx', mode: 0o644});
    await verifyTreeDigest(project, snapshotDigest);
    await assertRealDirectory(parent, 'Output parent');
    const currentParent = await validateDirectoryChain(parent);
    if (currentParent.dev !== parentIdentity.dev || currentParent.ino !== parentIdentity.ino ||
        currentParent.resolved !== parentIdentity.resolved) {
      throw new Error('Output parent changed while preparing the project');
    }
    await reserveAndCopyTree(project, target, {afterEntry});
    return {target, configuration, profile, identity, snapshotDigest};
  } finally {
    await removeOwnedStage(stage, stageIdentity);
  }
}

export async function verifyProvenance(projectRoot) {
  const project = resolve(projectRoot);
  const provenance = JSON.parse(await readFile(join(project, 'generation-provenance.json'), 'utf8'));
  if (provenance.snapshot?.algorithm !== 'sha256-tree-v1' ||
      !/^[0-9a-f]{64}$/u.test(provenance.snapshot.digest)) {
    throw new Error('Unsupported or invalid generation provenance digest');
  }
  await verifyTreeDigest(project, provenance.snapshot.digest);
  return provenance;
}

export {referenceRoot};
