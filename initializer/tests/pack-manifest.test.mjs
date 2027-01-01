import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {assertLockedRuntime, stagedManifest} from '../scripts/pack-local.mjs';

const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const lock = JSON.parse(await readFile(new URL('../package-lock.json', import.meta.url), 'utf8'));

test('only the approved candidate is publishable in staging, without modifying source metadata', () => {
  const before = structuredClone(manifest);
  const staged = stagedManifest(manifest, lock);
  const expected = structuredClone(manifest);
  delete expected.private;
  delete expected.scripts;
  expected.g6dPayloadVersion = 1;
  assert.deepEqual(staged, expected);
  assert.deepEqual(manifest, before);
  assert.equal(manifest.private, true);

  for (const version of ['0.1.0', '0.1.0-beta.2', '0.1.0-beta.1+local']) {
    const other = structuredClone(manifest);
    const otherLock = structuredClone(lock);
    other.version = otherLock.version = otherLock.packages[''].version = version;
    assert.equal(stagedManifest(other, otherLock).private, true, version);
  }
});

test('invalid source identity, private flag, versions and locks fail closed', () => {
  const cases = [
    (pkg, lck) => { pkg.private = false; },
    (pkg, lck) => { delete pkg.private; },
    (pkg, lck) => { pkg.name = 'other'; },
    (pkg, lck) => { pkg.bin['create-aem-site-template'] = 'other'; },
    (pkg, lck) => { pkg.files.push('secrets/**'); },
    (pkg, lck) => { pkg.publishConfig = {registry: 'https://example.invalid'}; },
    (pkg, lck) => { pkg.repository.url = 'https://example.invalid'; },
    (pkg, lck) => { pkg.version = lck.version = lck.packages[''].version = '0.1.0-beta.01'; },
    (pkg, lck) => { delete pkg.version; },
    (pkg, lck) => { lck.version = '0.1.0'; },
    (pkg, lck) => { lck.packages[''].version = '0.1.0'; },
    (pkg, lck) => { lck.name = 'other'; },
    (pkg, lck) => { lck.packages[''].name = 'other'; },
    (pkg, lck) => { lck.lockfileVersion = 2; },
    (pkg, lck) => { lck.packages[''].license = 'ISC'; },
    (pkg, lck) => { lck.packages[''].bundleDependencies = []; },
    (pkg, lck) => { lck.packages[''].bin['create-aem-site-template'] = 'other'; },
    (pkg, lck) => { lck.packages[''].engines.node = '>=1'; },
    (pkg, lck) => { lck.packages[''].dependencies.ajv = '0.0.0'; },
    (pkg, lck) => { lck.packages['node_modules/ajv'].version = '0.0.0'; },
    (pkg, lck) => { lck.packages['node_modules/ajv'].integrity = 'sha512-altered'; },
    (pkg, lck) => { delete lck.packages['node_modules/saxes'].integrity; },
    (pkg, lck) => { lck.packages['node_modules/ajv'].dependencies['fast-uri'] = '^4.0.0'; },
    (pkg, lck) => { delete lck.packages['node_modules/ajv'].dependencies['fast-uri']; },
    (pkg, lck) => { lck.packages['node_modules/fast-uri'].resolved = 'https://example.invalid/fast-uri.tgz'; },
    (pkg, lck) => { lck.packages['node_modules/extra'] = {version: '1.0.0'}; }
  ];
  for (const mutate of cases) {
    const pkg = structuredClone(manifest);
    const lck = structuredClone(lock);
    mutate(pkg, lck);
    assert.throws(() => assertLockedRuntime(pkg, lck));
    assert.throws(() => stagedManifest(pkg, lck));
  }
});
