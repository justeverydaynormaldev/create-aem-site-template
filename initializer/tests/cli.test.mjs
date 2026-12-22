import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import {normalizeConfiguration} from '../src/config.mjs';

const initializerRoot = fileURLToPath(new URL('..', import.meta.url));
const executable = join(initializerRoot, 'bin/create-aem-site-template.mjs');

function run(args, cwd) {
  return spawnSync(process.execPath, [executable, ...args], {
    cwd,
    encoding: 'utf8',
    env: {...process.env, CI: '1'}
  });
}

test('help and version are side-effect free', () => {
  const version = run(['--version'], initializerRoot);
  assert.equal(version.status, 0);
  assert.match(version.stdout, /^\d+\.\d+\.\d+\n$/u);
  const help = run(['--help'], initializerRoot);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /validate --config/);
});

test('rejects non-TTY init, duplicate, unknown and missing arguments', () => {
  for (const args of [
    ['init'],
    ['validate'],
    ['validate', '--config', 'a.json', '--config', 'b.json'],
    ['generate', '--config', 'a.json'],
    ['generate', '--config', 'a.json', '--output', 'target', '--force'],
    ['generate', '--force', '--help'],
    ['--version', '--version'],
    ['validate', '--config=a.json', '--config=b.json'],
    ['unknown']
  ]) {
    const result = run(args, initializerRoot);
    assert.notEqual(result.status, 0, args.join(' '));
    assert.match(result.stderr, /Erreur :/);
  }
});

test('validate and generate reject reserved identifiers and malformed SemVer before writes', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'initializer-preflight-'));
  try {
    const invalidConfigurations = [
      {template: {id: 'northstar'}, tenant: {id: 'con'}},
      {template: {id: 'northstar'}, content: {homeSlug: {en: 'nul'}}},
      {template: {id: 'northstar', version: '1.0.0-01'}},
      {template: {id: 'northstar', version: '1.0.0-a..b'}}
    ];
    for (const [index, invalid] of invalidConfigurations.entries()) {
      await assert.rejects(normalizeConfiguration(invalid));
      const config = join(directory, `invalid-${index}.json`);
      const output = join(directory, `output-${index}`);
      await writeFile(config, JSON.stringify(invalid));
      const result = run(['generate', '--config', config, '--output', output], directory);
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /Erreur :/);
      await assert.rejects(readFile(output), {code: 'ENOENT'});
    }
    await assert.doesNotReject(normalizeConfiguration({
      template: {id: 'northstar', version: '1.0.0-alpha.1+build.01'}
    }));
  } finally {
    await rm(directory, {recursive: true, force: true});
  }
});

test('validate reads strict JSON without creating output', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'initializer-cli-'));
  try {
    const config = join(directory, 'config.json');
    const output = join(directory, 'not-created');
    await writeFile(config, JSON.stringify({template: {id: 'northstar'}}));
    const result = run(['validate', '--config', config], directory);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, 'Configuration valide.\n');
    await assert.rejects(readFile(output), {code: 'ENOENT'});
    await writeFile(config, '{"template":{"id":"northstar","id":"duplicate"}}');
    const invalid = run(['validate', '--config', config], directory);
    assert.notEqual(invalid.status, 0);
    assert.match(invalid.stderr, /Duplicate configuration key/);
  } finally {
    await rm(directory, {recursive: true, force: true});
  }
});
