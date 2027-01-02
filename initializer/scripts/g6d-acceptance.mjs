import assert from 'node:assert/strict';
import {appendFile} from 'node:fs/promises';
import {lstat, mkdtemp, mkdir, readFile, readdir, rename, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {spawn, spawnSync} from 'node:child_process';
import {collectTree, digestTree} from '../src/tree.mjs';
import {verifyProvenance} from '../src/generate.mjs';
import {parseConfiguration} from '../src/config.mjs';
import {packLocalInitializer, stagedManifest} from './pack-local.mjs';
import {parsePackageSelection} from '../../reference-project/scripts/package-selection.mjs';
import {themePaths} from '../../reference-project/scripts/source-selection.mjs';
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
    '--no-audit', '--no-fund',
    `--package=${tarball}`, '--',
    'create-aem-site-template', 'generate',
    '--config', configPath, '--output', output
  ];
  npmCommand(command, work);
}

function invokeTarballResult(tarball, configPath, output, work) {
  const npmPath = process.env.npm_execpath;
  const executable = npmPath ? process.execPath : 'npm';
  const args = npmPath ? [npmPath] : [];
  args.push(
    'exec', '--offline', '--yes', '--ignore-scripts', '--cache', cache,
    '--no-audit', '--no-fund',
    `--package=${tarball}`, '--', 'create-aem-site-template', 'generate',
    '--config', configPath, '--output', output
  );
  return spawnSync(executable, args, {
    cwd: work,
    encoding: 'utf8',
    env: {...process.env, npm_config_offline: 'true', npm_config_audit: 'false'},
    shell: false
  });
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
    '--no-audit', '--no-fund',
    `--package=${tarball}`, '--', 'create-aem-site-template'];
  const help = npmCommand([...common, '--help'], directory);
  assert.match(help, /generate --config/);
  const version = npmCommand([...common, '--version'], directory);
  assert.equal(version.trim(), '0.1.0-beta.1');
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

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
}

async function runPromptDriven(command, cwd, answers, {timeoutMs = 60_000} = {}) {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn('script', ['-q', '-e', '-c', command, '/dev/null'], {
      cwd,
      env: {...process.env, npm_config_offline: 'true'},
      stdio: ['pipe', 'pipe', 'pipe'],
      shell: false
    });
    let output = '';
    let errors = '';
    let answerIndex = 0;
    let settled = false;
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      const killTimer = setTimeout(() => child.kill('SIGKILL'), 1_000);
      killTimer.unref();
      finish(new Error(`Interactive tarball CLI timed out after ${timeoutMs} ms`));
    }, timeoutMs);
    timer.unref();
    const finish = error => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) rejectPromise(error);
      else resolvePromise({output, errors});
    };
    const handleOutput = chunk => {
      output += chunk.toString();
      while (answerIndex < answers.length && new RegExp(
        `${escapeRegExp(answers[answerIndex].prompt)}(?: \\[[^\\]\\r\\n]*\\])?:`,
        'u'
      ).test(output)) {
        child.stdin.write(`${answers[answerIndex].answer}\n`);
        answerIndex++;
        if (answerIndex === answers.length) child.stdin.end();
      }
    };
    child.stdout.on('data', handleOutput);
    child.stderr.on('data', chunk => {
      errors += chunk.toString();
    });
    child.on('error', finish);
    child.on('close', code => {
      if (code !== 0) finish(new Error(`Interactive tarball CLI exited ${code}: ${errors}\n${output}`));
      else if (answerIndex !== answers.length) {
        finish(new Error(`Interactive tarball CLI stopped at prompt ${answerIndex + 1}: ${output}`));
      } else finish();
    });
  });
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
    '--no-audit', '--no-fund',
    `--package=${tarball}`, '--', 'create-aem-site-template', 'init',
    '--output', interactiveOutput
  );
  const scriptCommand = commandParts.map(shellQuote).join(' ');
  const answers = [
    ['Identifiant du template', 'g6d-interactive'],
    ['Langues (en, fr, en-fr)', 'en-fr'],
    ['Profil (essential, starter)', 'starter'],
    ['Inclure Showcase (oui/non)', 'non'],
    ['Langue par défaut (en, fr)', 'fr'],
    ['Slug Home anglais', 'start-here'],
    ['Slug Home français', 'bienvenue'],
    ['Version du template', '1.2.3'],
    ['Titre', 'G6-D interactive'],
    ['Description', 'local tarball'],
    ['Créé par', 'Maintainer proof'],
    ['Identifiant du tenant', 'tenant-g6d-interactive'],
    ['Group ID Maven', 'org.example.g6d.interactive'],
    ['Nom du thème', 'g6d-interactive-theme'],
    ['Version du thème', '2.3.4']
  ].map(([prompt, answer]) => ({prompt, answer}));
  const interactive = await runPromptDriven(scriptCommand, directory, answers);
  assert.match(interactive.output, /Projet créé/);
  await sameTree(declarativeOutput, interactiveOutput);
}

try {
  assert.ok(process.env.npm_execpath, 'G6-D acceptance requires npm from the Foundation CI setup');
  await mkdir(outputRoot, {recursive: true});
  assert.deepEqual(await readdir(outputRoot), [], 'Tarball output directory must be fresh');
  await mkdir(cache);
  assert.deepEqual(await readdir(cache), [], 'npm exec cache must be fresh before local tarball consumption');
  const sourceManifestBytes = await readFile(new URL('../package.json', import.meta.url));
  const sourceManifest = JSON.parse(sourceManifestBytes);
  const sourceLock = JSON.parse(await readFile(new URL('../package-lock.json', import.meta.url)));
  const {tarball, report} = await packLocalInitializer(outputRoot);
  const extract = path => {
    const result = spawnSync('tar', ['-xOzf', tarball, `package/${path}`], {encoding: 'utf8'});
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  assert.equal(sourceManifest.private, true);
  assert.equal(report.package.version, '0.1.0-beta.1');
  assert.equal(report.package.filename, 'create-aem-site-template-0.1.0-beta.1.tgz');
  const packedManifest = JSON.parse(extract('package.json'));
  assert.deepEqual(packedManifest, stagedManifest(sourceManifest, sourceLock));
  assert.equal(packedManifest.name, 'create-aem-site-template');
  assert.equal(packedManifest.version, '0.1.0-beta.1');
  assert.equal(packedManifest.private, undefined);
  assert.equal(packedManifest.scripts, undefined);
  assert.equal(packedManifest.license, 'MIT');
  assert.deepEqual(JSON.parse(extract('locks/initializer-package-lock')), sourceLock);
  assert.equal(extract('README.md'), await readFile(new URL('../README.md', import.meta.url), 'utf8'));
  assert.equal(extract('LICENSE'), await readFile(new URL('../LICENSE', import.meta.url), 'utf8'));
  assert.equal(extract('THIRD-PARTY-NOTICES.md'),
    await readFile(new URL('../THIRD-PARTY-NOTICES.md', import.meta.url), 'utf8'));
  assert.deepEqual(await readFile(new URL('../package.json', import.meta.url)), sourceManifestBytes);
  assert.equal(report.source.acceptedBaseline, '8413d22ae6ad81d2317df308ea5284baa66e5b14');
  assert.equal(report.package.name, 'create-aem-site-template');
  const enginePaths = new Set(report.engine.inventory.map(entry => entry.path));
  for (const required of [
    'scripts/profile-materialization.mjs',
    'scripts/identity-remapping.mjs',
    'scripts/validation/static.mjs',
    'scripts/validation/contracts.mjs',
    'scripts/validation/provisioning-simulation.mjs'
  ]) {
    assert.ok(enginePaths.has(required), `Packaged generator engine is missing ${required}`);
  }
  assert.equal(report.dependencyTrust.preparation, 'npm ci --prefix initializer using the checked-in package-lock.json');
  assert.equal(report.lifecycleScripts.packageManifest, 'absent');
  assert.equal(report.lifecycleScripts.npmPack, '--ignore-scripts');
  await verifySideEffectFreeCommands(tarball, join(temporary, 'side-effect-free commands'));
  await verifyNoCheckoutFallback(tarball, join(temporary, 'checkout fallback probe'));

  let firstReplay;
  let firstReplayConfig;
  const resultDigests = new Set();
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
    assert.equal(provenance.initializer.name, 'create-aem-site-template');
    assert.equal(provenance.initializer.version, '0.1.0-beta.1');
    assert.equal(provenance.initialContracts.site, '0.1.0');
    assert.equal(provenance.snapshot.digest, report.source.snapshotDigest);
    assert.equal(provenance.result.digest, await digestTree(generated, {excludeProvenance: true}));
    assert.ok(!resultDigests.has(provenance.result.digest),
      'Each supported selection must produce a distinct normalized result digest');
    resultDigests.add(provenance.result.digest);
    const validation = await validateMaterializedProfile(generated, parsePackageSelection([
      '--language', selection.language,
      '--profile', selection.profile,
      ...(selection.showcase ? ['--showcase'] : [])
    ]));
    assert.deepEqual(validation.source.issues, []);
    assert.deepEqual(validation.l3.issues, []);
    assert.equal(validation.site.contentProfile, selection.profile);
    assert.equal(validation.site.includeShowcase, selection.showcase);
    assert.equal(validation.l3.tenants.size, 2);
    if (index === 0) {
      assert.equal(themePaths.length, 23, 'The approved standalone Theme source set contains 23 files');
      for (const path of themePaths) {
        const sourcePath = join(oracleSourceRoot, 'theme', ...path.split('/'));
        const generatedPath = join(generated, 'theme', ...path.split('/'));
        const [sourceStat, generatedStat] = await Promise.all([lstat(sourcePath), lstat(generatedPath)]);
        assert.ok(sourceStat.isFile() && !sourceStat.isSymbolicLink(), `Theme source must be a regular file: ${path}`);
        assert.ok(generatedStat.isFile() && !generatedStat.isSymbolicLink(), `Generated Theme source must be a regular file: ${path}`);
        assert.equal(generatedStat.mode & 0o777, sourceStat.mode & 0o777, `Theme source mode changed: ${path}`);
        assert.deepEqual(await readFile(generatedPath), await readFile(sourcePath), `Theme source bytes changed: ${path}`);
      }
    }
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

  const overwriteConfig = join(replayDirectory, 'overwrite.json');
  await writeFile(overwriteConfig, JSON.stringify(firstReplayConfig), {flag: 'wx'});
  const beforeOverwrite = await digestTree(firstReplay);
  const overwrite = invokeTarballResult(tarball, overwriteConfig, firstReplay, replayDirectory);
  if (overwrite.error) throw overwrite.error;
  assert.notEqual(overwrite.status, 0, 'Existing output destinations must be refused');
  assert.match(overwrite.stderr, /Output destination already exists/);
  assert.equal(await digestTree(firstReplay), beforeOverwrite, 'Refused overwrite must preserve the destination');

  const traversalConfig = join(replayDirectory, 'traversal.json');
  await writeFile(traversalConfig, JSON.stringify(firstReplayConfig), {flag: 'wx'});
  const traversalOutput = `${replayDirectory}/../traversal-output`;
  const traversal = invokeTarballResult(tarball, traversalConfig, traversalOutput, replayDirectory);
  if (traversal.error) throw traversal.error;
  assert.notEqual(traversal.status, 0, 'Output traversal must be refused');
  assert.match(traversal.stderr, /Output path traversal is not allowed/);
  await assert.rejects(lstat(join(replayDirectory, '..', 'traversal-output')), {code: 'ENOENT'});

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
        '--no-audit', '--no-fund',
          `--package=${tarball}`, '--', 'create-aem-site-template', 'generate',
          '--config', configPath, '--output', output]
      : ['exec', '--offline', '--yes', '--ignore-scripts', '--cache', cache,
        '--no-audit', '--no-fund', `--package=${tarball}`, '--',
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
