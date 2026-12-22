import assert from 'node:assert/strict';
import {lstat, mkdtemp, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import {referenceRoot, verifyProvenance} from '../src/generate.mjs';
import {collectTree, digestTree} from '../src/tree.mjs';

const initializerRoot = fileURLToPath(new URL('..', import.meta.url));
const executable = join(initializerRoot, 'bin/create-aem-site-template.mjs');

test('generates reproducible standalone trees from an external working directory', async () => {
  const temporary = await mkdtemp(join(tmpdir(), 'initializer-external-generation-'));
  try {
    const configuration = join(temporary, 'configuration.json');
    const first = join(temporary, 'generated project one');
    const second = join(temporary, 'generated project two');
    await writeFile(configuration, JSON.stringify({
      template: {
        id: 'g6-c-proof-template',
        title: 'G6-C & Proof',
        description: 'Deterministic CLI integration proof.',
        createdBy: 'G6-C test',
        version: '1.2.3'
      },
      tenant: {id: 'g6-c-proof', groupId: 'org.example.g6c'},
      theme: {name: 'g6-c-proof-theme', version: '2.3.4'},
      content: {
        language: 'en-fr',
        profile: 'starter',
        showcase: false,
        defaultLanguage: 'fr',
        homeSlug: {en: 'start-here', fr: 'bienvenue'}
      }
    }));
    const originalEntries = await collectTree(referenceRoot, {excludeIgnored: true});
    const githubPaths = originalEntries
      .filter(entry => entry.path.startsWith('.github/'))
      .map(entry => entry.path);
    const beforeValidate = await readdir(temporary);
    const validate = spawnSync(process.execPath, [executable, 'validate', '--config', configuration], {
      cwd: temporary,
      encoding: 'utf8'
    });
    assert.equal(validate.status, 0, validate.stderr);
    assert.deepEqual(await readdir(temporary), beforeValidate);

    for (const output of [first, second]) {
      const generated = spawnSync(process.execPath, [
        executable, 'generate', '--config', configuration, '--output', output
      ], {cwd: temporary, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024});
      assert.equal(generated.status, 0, generated.stderr);
      assert.equal((await verifyProvenance(output)).snapshot.algorithm, 'sha256-tree-v1');
      const site = JSON.parse(await readFile(join(output, 'manifests/site-foundation.json'), 'utf8'));
      assert.equal(site.identity.templateId, 'g6-c-proof-template');
      assert.equal(site.tenant.id, 'g6-c-proof');
      assert.equal(site.localization.defaultLanguage, 'fr');
      assert.equal(site.contentProfile, 'starter');
      for (const path of githubPaths) {
        await lstat(join(output, path));
      }
      for (const excluded of ['.git', 'node_modules', 'dist', 'target']) {
        await assert.rejects(lstat(join(output, excluded)), {code: 'ENOENT'});
      }
    }
    assert.equal(await digestTree(first), await digestTree(second));
    const firstEntries = await collectTree(first);
    const secondEntries = await collectTree(second);
    assert.deepEqual(firstEntries, secondEntries);
    for (const entry of firstEntries.filter(item =>
      item.type === 'file' && item.path.startsWith('.github/'))) {
      assert.deepEqual(
        await readFile(join(first, entry.path)),
        await readFile(join(second, entry.path)),
        `autonomous GitHub tooling differs between generations: ${entry.path}`
      );
    }

    await writeFile(join(second, 'README.md'), 'tampered\n');
    await assert.rejects(verifyProvenance(second), /integrity check failed/);
  } finally {
    await rm(temporary, {recursive: true, force: true});
  }
});
