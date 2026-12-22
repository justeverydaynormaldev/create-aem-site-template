import assert from 'node:assert/strict';
import {appendFile} from 'node:fs/promises';
import {mkdtemp, mkdir, readFile, readdir, rename, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {collectTree, digestTree} from '../src/tree.mjs';
import {verifyProvenance} from '../src/generate.mjs';
import {packLocalInitializer} from './pack-local.mjs';
import {validateMaterializedProfile} from '../../reference-project/scripts/profile-materialization.mjs';
import {loadReferenceSource} from '../../reference-project/scripts/validation/reference-inventory.mjs';
import {graphDigest} from '../../reference-project/scripts/validation/provisioning-simulation.mjs';
import {buildProfileFixture} from '../../reference-project/tests/fixtures/profile-graph.mjs';

const outputRoot = resolve(process.env.G6D_OUTPUT_DIR || await mkdtemp(join(tmpdir(), 'g6d-local-package-')));
const temporary = await mkdtemp(join(tmpdir(), 'g6d-external-acceptance-'));
const cache = join(temporary, 'isolated npm cache');
const oracleSourceRoot = resolve(new URL('../../reference-project/', import.meta.url).pathname);
const oracleSource = await loadReferenceSource(oracleSourceRoot);
assert.deepEqual(oracleSource.issues, [], 'Independent profile oracle requires the accepted source inventory');
const scenarios = [];
for (const language of ['en', 'fr', 'en-fr']) {
  for (const profile of ['essential', 'starter']) {
    for (const showcase of profile === 'starter' ? [false, true] : [false]) {
      scenarios.push({language, profile, showcase});
    }
  }
}

function npmCommand(args, cwd) {
  const npmPath = process.env.npm_execpath;
  const executable = npmPath ? process.execPath : 'npm';
  const commandArgs = npmPath ? [npmPath, ...args] : args;
  process.stdout.write(`[${cwd}] $ npm ${args.join(' ')}\n`);
  const result = spawnSync(executable, commandArgs, {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      npm_config_offline: 'true',
      npm_config_audit: 'false',
      npm_config_fund: 'false'
    },
    maxBuffer: 8 * 1024 * 1024,
    shell: false
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`npm ${args.join(' ')} failed (${result.status}): ${result.stderr || result.stdout}`);
  }
  return result.stdout;
}

function makeConfiguration(selection) {
  return {
    template: {id: 'reference-site'},
    tenant: {id: 'reference-site'},
    content: {
      language: selection.language,
      profile: selection.profile,
      showcase: selection.showcase
    }
  };
}

async function invokeTarball(tarball, configuration, output, work, configPath) {
  await writeFile(configPath, `${JSON.stringify(configuration, null, 2)}\n`, {flag: 'wx', mode: 0o600});
  const git = spawnSync('git', ['rev-parse', '--show-toplevel'], {cwd: work, encoding: 'utf8', shell: false});
  assert.notEqual(git.status, 0, 'External execution directory must not be inside a Git checkout');
  const command = [
    'exec', '--offline', '--yes', '--ignore-scripts', '--cache', cache,
    `--package=${tarball}`, '--',
    'create-aem-site-template', 'generate',
    '--config', configPath, '--output', output
  ];
  npmCommand(command, work);
}

async function sameTree(left, right) {
  assert.equal(await digestTree(left), await digestTree(right));
  assert.deepEqual(await collectTree(left), await collectTree(right));
}

async function payloadScratchEntries() {
  return (await readdir(tmpdir()))
    .filter(name => name.startsWith('create-aem-site-template-payload-'))
    .sort();
}

async function verifySideEffectFreeCommands(tarball, directory) {
  await mkdir(directory);
  const configuration = join(directory, 'valid.json');
  await writeFile(configuration, JSON.stringify({template: {id: 'g6d-validate'}}), {flag: 'wx'});
  const initialEntries = await readdir(directory);
  const before = await payloadScratchEntries();
  const common = ['exec', '--offline', '--yes', '--ignore-scripts', '--cache', cache,
    `--package=${tarball}`, '--', 'create-aem-site-template'];
  const help = npmCommand([...common, '--help'], directory);
  assert.match(help, /generate --config/);
  const version = npmCommand([...common, '--version'], directory);
  assert.equal(version.trim(), '0.1.0');
  const validation = npmCommand([...common, 'validate', '--config', configuration], directory);
  assert.equal(validation.trim(), 'Configuration valide.');
  assert.deepEqual(await readdir(directory), initialEntries);
  assert.deepEqual(await payloadScratchEntries(), before,
    'help, version, and validate must not restore the payload or create generation staging');
}

async function verifyNoCheckoutFallback(tarball, directory) {
  await mkdir(directory);
  const modules = join(directory, 'node_modules');
  await mkdir(modules);
  const extraction = spawnSync('tar', ['-xzf', tarball, '-C', modules], {
    encoding: 'utf8',
    shell: false
  });
  if (extraction.error) throw extraction.error;
  assert.equal(extraction.status, 0, extraction.stderr);
  const packageRoot = join(modules, 'create-aem-site-template');
  await rename(join(modules, 'package'), packageRoot);
  const checkoutCandidate = join(modules, 'reference-project');
  await mkdir(checkoutCandidate);
  const sentinel = join(checkoutCandidate, 'fallback-sentinel');
  await writeFile(sentinel, 'checkout candidate deliberately present\n', {flag: 'wx'});

  const configuration = join(directory, 'configuration.json');
  await writeFile(configuration, JSON.stringify(makeConfiguration({
    language: 'en', profile: 'starter', showcase: false
  })), {flag: 'wx'});
  const inventory = join(packageRoot, 'payload/inventory.json');
  const executable = join(packageRoot, 'bin/create-aem-site-template.mjs');
  for (const probe of ['missing', 'corrupt']) {
    if (probe === 'missing') await rm(inventory);
    else await writeFile(inventory, '{ invalid inventory\n');
    const output = join(directory, `must-not-be-generated-${probe}`);
    const result = spawnSync(process.execPath, [
      executable, 'generate', '--config', configuration, '--output', output
    ], {
      cwd: directory,
      encoding: 'utf8',
      env: {...process.env, npm_config_offline: 'true'},
      maxBuffer: 8 * 1024 * 1024,
      shell: false
    });
    if (result.error) throw result.error;
    assert.notEqual(result.status, 0, `Packaged runtime must reject a ${probe} inventory`);
    assert.match(result.stderr, probe === 'missing'
      ? /checkout fallback is disabled/
      : /Embedded Reference Project inventory is unavailable or invalid/);
    await assert.rejects(readFile(output), {code: 'ENOENT'});
    assert.equal(await readFile(sentinel, 'utf8'), 'checkout candidate deliberately present\n');
  }
}

function shellQuote(value) {
  return `'${String(value).replaceAll("'", "'\\''")}'`;
}

async function verifyInteractiveGeneration(tarball, directory) {
  await mkdir(directory);
  const declarativeConfig = {
    template: {
      id: 'g6d-interactive',
      title: 'G6-D interactive',
      description: 'local tarball',
      createdBy: 'Maintainer proof',
      version: '1.2.3'
    },
    tenant: {id: 'tenant-g6d-interactive', groupId: 'org.example.g6d.interactive'},
    theme: {name: 'g6d-interactive-theme', version: '2.3.4'},
    content: {
      language: 'en-fr',
      profile: 'starter',
      showcase: false,
      defaultLanguage: 'fr',
      homeSlug: {en: 'start-here', fr: 'bienvenue'}
    }
  };
  const declarativeConfigPath = join(directory, 'declarative.json');
  const declarativeOutput = join(directory, 'declarative output');
  await invokeTarball(tarball, declarativeConfig, declarativeOutput, directory, declarativeConfigPath);

  const interactiveOutput = join(directory, 'interactive output');
  const npmPath = process.env.npm_execpath;
  const commandParts = npmPath
    ? [process.execPath, npmPath, 'exec']
    : ['npm', 'exec'];
  commandParts.push(
    '--offline', '--yes', '--ignore-scripts', '--cache', cache,
    `--package=${tarball}`, '--', 'create-aem-site-template', 'init',
    '--output', interactiveOutput
  );
  const scriptCommand = commandParts.map(shellQuote).join(' ');
  const interactiveAnswers = [
    'g6d-interactive', 'en-fr', 'starter', 'non', 'fr', 'start-here', 'bienvenue',
    '1.2.3', 'G6-D interactive', 'local tarball', 'Maintainer proof',
    'tenant-g6d-interactive', 'org.example.g6d.interactive', 'g6d-interactive-theme', '2.3.4'
  ].join('\n') + '\n';
  const interactive = spawnSync('script', ['-q', '-e', '-c', scriptCommand, '/dev/null'], {
    cwd: directory,
    input: interactiveAnswers,
    encoding: 'utf8',
    env: {...process.env, npm_config_offline: 'true'},
    maxBuffer: 8 * 1024 * 1024,
    shell: false
  });
  if (interactive.error) throw interactive.error;
  assert.equal(interactive.status, 0, interactive.stderr || interactive.stdout);
  await sameTree(declarativeOutput, interactiveOutput);
}

try {
  await mkdir(outputRoot, {recursive: true});
  assert.deepEqual(await readdir(outputRoot), [], 'Tarball output directory must be fresh');
  await mkdir(cache);
  assert.deepEqual(await readdir(cache), [], 'npm exec cache must be fresh before local tarball consumption');
  const {tarball, report} = await packLocalInitializer(outputRoot);
  assert.equal(report.source.acceptedBaseline, '8413d22ae6ad81d2317df308ea5284baa66e5b14');
  assert.equal(report.package.name, 'create-aem-site-template');
  assert.equal(report.dependencyTrust.preparation, 'npm ci --prefix initializer using the checked-in package-lock.json');
  assert.equal(report.lifecycleScripts.packageManifest, 'absent');
  assert.equal(report.lifecycleScripts.npmPack, '--ignore-scripts');
  await verifySideEffectFreeCommands(tarball, join(temporary, 'side-effect-free commands'));
  await verifyNoCheckoutFallback(tarball, join(temporary, 'checkout fallback probe'));

  let firstReplay;
  let firstReplayConfig;
  for (const [index, selection] of scenarios.entries()) {
    const directory = join(temporary, `scenario ${index + 1}`);
    await mkdir(directory);
    const configuration = makeConfiguration(selection);
    const generated = join(directory, `generated ${index + 1}`);
    const configPath = join(directory, 'configuration.json');
    await invokeTarball(tarball, configuration, generated, directory, configPath);
    const normalized = await parseConfiguration(JSON.stringify(configuration));
    assert.equal(normalized.identity.npmName, normalized.template.id,
      'CLI npmName is derived from template.id, not independently configurable');
    assert.equal(normalized.identity.templateId, 'reference-site');
    assert.equal(normalized.identity.tenantId, 'reference-site');
    const provenance = await verifyProvenance(generated);
    assert.equal(provenance.snapshot.digest, report.source.snapshotDigest);
    assert.equal(provenance.result.digest, await digestTree(generated));
    const validation = await validateMaterializedProfile(generated);
    assert.deepEqual(validation.source.issues, []);
    assert.deepEqual(validation.l3.issues, []);
    assert.equal(validation.site.contentProfile, selection.profile);
    assert.equal(validation.site.includeShowcase, selection.showcase);
    assert.equal(validation.l3.tenants.size, 2);
    const expected = buildProfileFixture(
      oracleSource, selection.language, selection.profile, selection.showcase
    );
    const actual = await loadReferenceSource(generated);
    assert.deepEqual(actual.issues, []);
    assert.equal(graphDigest(actual), graphDigest(expected),
      'Physical paths and content must match the independent profile-graph fixture');
    if (index === 0) {
      firstReplay = generated;
      firstReplayConfig = configuration;
    }
    process.stdout.write(`G6-D matrix PASS ${index + 1}/9: ${selection.language}/${selection.profile}/showcase=${selection.showcase}\n`);
  }

  const replayDirectory = join(temporary, 'replay with different path');
  await mkdir(replayDirectory);
  const replay = join(replayDirectory, 'second result');
  await invokeTarball(tarball, firstReplayConfig, replay, replayDirectory, join(replayDirectory, 'config.json'));
  await sameTree(firstReplay, replay);

  for (const language of ['en', 'fr', 'en-fr']) {
    const directory = join(temporary, `rejection ${language}`);
    await mkdir(directory);
    const configuration = makeConfiguration({language, profile: 'essential', showcase: true});
    const configPath = join(directory, 'invalid.json');
    const output = join(directory, 'must-not-exist');
    await writeFile(configPath, JSON.stringify(configuration), {flag: 'wx'});
    const result = spawnSync(
      process.env.npm_execpath ? process.execPath : 'npm',
      process.env.npm_execpath
        ? [process.env.npm_execpath, 'exec', '--offline', '--yes', '--ignore-scripts', '--cache', cache,
          `--package=${tarball}`, '--', 'create-aem-site-template', 'generate',
          '--config', configPath, '--output', output]
        : ['exec', '--offline', '--yes', '--ignore-scripts', '--cache', cache, `--package=${tarball}`, '--',
          'create-aem-site-template', 'generate', '--config', configPath, '--output', output],
      {cwd: directory, encoding: 'utf8', env: {...process.env, npm_config_offline: 'true'}, shell: false}
    );
    assert.notEqual(result.status, 0, `Essential + Showcase must be rejected (${language})`);
    assert.match(result.stderr, /Essential \+ Showcase/);
    await assert.rejects(readFile(output), {code: 'ENOENT'});
  }

  await verifyInteractiveGeneration(tarball, join(temporary, 'interactive parity'));
  if (process.env.GITHUB_OUTPUT) {
    await appendFile(process.env.GITHUB_OUTPUT, `tarball=${tarball}\n`);
  }
  process.stdout.write(`${JSON.stringify({
    result: 'PASS',
    tarball,
    tarballSha256: report.tarball.sha256,
    packagedSnapshotDigest: report.source.snapshotDigest,
    generatedConfigurations: scenarios.length,
    rejectedEssentialShowcase: 3,
    externalExecution: 'generated from a non-Git working directory; this alone is not the no-fallback proof',
    fallbackProbe: 'missing and corrupt inventories fail while an adjacent checkout candidate is present',
    replay: 'same paths/bytes/modes',
    interactiveParity: 'generated trees are byte/mode identical',
    lifecycleScripts: 'npm pack and npm exec both use --ignore-scripts; installed package has no scripts',
    cache: 'isolated and npm offline'
  }, null, 2)}\n`);
} finally {
  await rm(temporary, {recursive: true, force: true});
}
