import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstat, mkdtemp, readFile, readdir, rm, stat, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {PassThrough, Writable} from 'node:stream';
import {test} from 'node:test';
import {generateProject, referenceRoot, verifyProvenance} from '../src/generate.mjs';
import {collectTree, digestEntries, digestTree, selectProjectSource} from '../src/tree.mjs';
import {promptConfiguration} from '../src/cli.mjs';
import {initializerName, initializerVersion} from '../src/package-metadata.mjs';

const initializerRoot = fileURLToPath(new URL('..', import.meta.url));
const executable = join(initializerRoot, 'bin/create-aem-site-template.mjs');

async function independentSourceDigest(root, entries) {
  const records = [
    {path: '', type: 'directory', mode: (await stat(root)).mode & 0o777},
    ...entries
  ].sort((left, right) => Buffer.compare(Buffer.from(left.path), Buffer.from(right.path)));
  const digest = createHash('sha256');
  const header = Buffer.alloc(17);
  for (const entry of records) {
    const path = Buffer.from(entry.path, 'utf8');
    const bytes = entry.type === 'file' ? await readFile(join(root, ...entry.path.split('/'))) : Buffer.alloc(0);
    header.writeUInt8(entry.type === 'file' ? 1 : 0, 0);
    header.writeUInt32BE(path.length, 1);
    header.writeUInt32BE(entry.mode, 5);
    header.writeBigUInt64BE(BigInt(bytes.length), 9);
    digest.update(header);
    digest.update(path);
    digest.update(bytes);
  }
  return digest.digest('hex');
}

async function promptedConfiguration() {
  const answers = [
    'g6-c-proof-template', 'en-fr', 'starter', 'non', 'en', 'home', 'accueil',
    '1.2.3', 'g6-c-proof-template', 'AEM Site Template', 'Everyday Normal Dev',
    'g6-c-proof-template', 'local.g6-c-proof-template', 'g6-c-proof-template-theme', '2.3.4'
  ];
  const input = new PassThrough();
  const output = new Writable({
    write(_chunk, _encoding, callback) {
      const answer = answers.shift();
      if (answer === undefined) {
        callback(new Error('Interactive prompt requested more answers than expected'));
        return;
      }
      input.write(`${answer}\n`);
      callback();
    }
  });
  const configuration = await promptConfiguration({input, output});
  input.end();
  return configuration;
}

test('generates reproducible standalone trees from an external working directory', async () => {
  const temporary = await mkdtemp(join(tmpdir(), 'initializer-external-generation-'));
  try {
    const configuration = join(temporary, 'configuration.json');
    const first = join(temporary, 'generated project one');
    const second = join(temporary, 'generated project two');
    await writeFile(configuration, JSON.stringify({
      template: {id: 'g6-c-proof-template', version: '1.2.3'},
      theme: {version: '2.3.4'}
    }));
    const originalEntries = await selectProjectSource(referenceRoot);
    const githubPaths = originalEntries
      .filter(entry => entry.type === 'file' &&
        (entry.path.startsWith('.github/') || entry.path.startsWith('theme/.github/') ||
          entry.path === 'theme/.env.example'))
      .map(entry => entry.path);
    const oracleSourceDigest = await independentSourceDigest(referenceRoot, originalEntries);
    const interactive = await promptedConfiguration();
    const declarative = JSON.parse(await readFile(configuration, 'utf8'));
    const {normalizeConfiguration} = await import('../src/config.mjs');
    assert.deepEqual(interactive, await normalizeConfiguration(declarative));
    const alternate = await normalizeConfiguration({
      template: {id: 'g6-c-proof-template', version: '1.3.0'},
      theme: {version: '2.4.0'}
    });
    assert.notDeepEqual(alternate, interactive);
    assert.equal(await digestEntries(referenceRoot, originalEntries), oracleSourceDigest);
    const beforeValidate = await readdir(temporary);
    const validate = spawnSync(process.execPath, [executable, 'validate', '--config', configuration], {
      cwd: temporary,
      encoding: 'utf8'
    });
    assert.equal(validate.status, 0, validate.stderr);
    assert.deepEqual(await readdir(temporary), beforeValidate);

    const firstGenerated = await generateProject(interactive, first);
    assert.equal(firstGenerated.snapshotDigest, oracleSourceDigest);
    {
      const output = first;
      const provenance = await verifyProvenance(output);
      assert.equal(provenance.snapshot.algorithm, 'sha256-tree-v1');
      assert.equal(provenance.snapshot.digest, oracleSourceDigest);
      assert.equal(provenance.result.algorithm, 'sha256-tree-v1');
      assert.equal(provenance.result.digest, firstGenerated.outputDigest);
      assert.equal(provenance.initializer.name, initializerName);
      assert.equal(provenance.initializer.version, initializerVersion);
      assert.equal(provenance.initialContracts.site, '0.1.0');
      assert.equal(provenance.initialContracts.themeBuilder, '6.0.1');
      assert.notEqual(provenance.snapshot.digest, provenance.result.digest);
      const site = JSON.parse(await readFile(join(output, 'manifests/site-foundation.json'), 'utf8'));
      assert.equal(site.identity.templateId, 'g6-c-proof-template');
      assert.equal(site.tenant.id, 'g6-c-proof-template');
      assert.equal(site.localization.defaultLanguage, 'en');
      assert.equal(site.contentProfile, 'starter');
      assert.equal(site.identity.contractVersion, '0.1.0');
      const generatedPackage = JSON.parse(await readFile(join(output, 'package.json'), 'utf8'));
      const generatedTheme = JSON.parse(await readFile(join(output, 'theme/package.json'), 'utf8'));
      const projectLicense = await readFile(join(referenceRoot, 'LICENSE'));
      assert.equal(generatedPackage.license, 'MIT');
      assert.equal(generatedTheme.license, 'MIT');
      assert.deepEqual(await readFile(join(output, 'LICENSE')), projectLicense);
      assert.deepEqual(await readFile(join(output, 'theme/LICENSE')), projectLicense);
      assert.deepEqual(await readFile(join(output, 'theme/public/resources/LICENSE')), projectLicense);
      assert.deepEqual(await readFile(join(output,
        'site/src/main/content/jcr_root/content/dam/g6-c-proof-template/legal/LICENSE.txt/_jcr_content/renditions/original')),
      projectLicense);
      assert.equal(generatedPackage.version, '1.2.3');
      assert.equal(generatedTheme.version, '2.3.4');
      for (const path of githubPaths) {
        await lstat(join(output, path));
      }
      for (const excluded of ['.git', 'node_modules', 'dist', 'target']) {
        await assert.rejects(lstat(join(output, excluded)), {code: 'ENOENT'});
      }
    }
    const secondGenerated = spawnSync(process.execPath, [
      executable, 'generate', '--config', configuration, '--output', second
    ], {cwd: temporary, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024});
    assert.equal(secondGenerated.status, 0, secondGenerated.stderr);
    const firstProvenance = JSON.parse(await readFile(join(first, 'generation-provenance.json'), 'utf8'));
    const secondProvenance = JSON.parse(await readFile(join(second, 'generation-provenance.json'), 'utf8'));
    assert.equal(secondProvenance.snapshot.digest, oracleSourceDigest);
    assert.equal(firstProvenance.snapshot.digest, secondProvenance.snapshot.digest);
    assert.equal(firstProvenance.result.digest, secondProvenance.result.digest);
    assert.equal(await digestTree(first), await digestTree(second));
    const firstEntries = await collectTree(first);
    const secondEntries = await collectTree(second);
    assert.deepEqual(firstEntries, secondEntries);
    for (const path of githubPaths) {
      const [sourceBytes, firstBytes, secondBytes] = await Promise.all([
        readFile(join(referenceRoot, path)),
        readFile(join(first, path)),
        readFile(join(second, path))
      ]);
      assert.deepEqual(firstBytes, sourceBytes, `autonomous source differs from approved source: ${path}`);
      assert.deepEqual(secondBytes, sourceBytes, `autonomous source differs from approved source: ${path}`);
      const [sourceStat, firstStat, secondStat] = await Promise.all([
        stat(join(referenceRoot, path)), stat(join(first, path)), stat(join(second, path))
      ]);
      assert.equal(firstStat.mode & 0o777, sourceStat.mode & 0o777, `source mode differs: ${path}`);
      assert.equal(secondStat.mode & 0o777, sourceStat.mode & 0o777, `source mode differs: ${path}`);
    }
    await assert.rejects(lstat(join(first, 'initializer')), {code: 'ENOENT'});
    await assert.rejects(lstat(join(first, '.github/agents/initializer-maintainer.agent.md')), {code: 'ENOENT'});

    await writeFile(join(second, 'README.md'), 'tampered\n');
    await assert.rejects(verifyProvenance(second), /integrity check failed/);
  } finally {
    await rm(temporary, {recursive: true, force: true});
  }
});
