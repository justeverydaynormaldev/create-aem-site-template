import assert from 'node:assert/strict';
import {chmod, lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {reserveAndCopyTree} from '../src/filesystem.mjs';
import {collectTree, digestEntries, digestTree, isExcludedSourcePath, selectProjectSource, verifyTreeDigest} from '../src/tree.mjs';

async function withTemporaryDirectory(callback) {
  const root = await mkdtemp(join(tmpdir(), 'initializer-filesystem-'));
  try {
    await callback(root);
  } finally {
    await rm(root, {recursive: true, force: true});
  }
}

test('copies a prevalidated tree with byte and mode integrity', async () => {
  await withTemporaryDirectory(async root => {
    const source = join(root, 'source');
    const target = join(root, 'target');
    await mkdir(join(source, 'nested'), {recursive: true});
    await writeFile(join(source, 'nested', 'data.txt'), 'payload');
    await chmod(join(source, 'nested', 'data.txt'), 0o640);
    const expected = await digestTree(source);
    await reserveAndCopyTree(source, target);
    assert.equal(await readFile(join(target, 'nested', 'data.txt'), 'utf8'), 'payload');
    assert.equal((await lstat(join(target, 'nested', 'data.txt'))).mode & 0o777, 0o640);
    await verifyTreeDigest(target, expected);
  });
});

test('rejects existing empty destinations and symlink output ancestors', async () => {
  await withTemporaryDirectory(async root => {
    const source = join(root, 'source');
    const existing = join(root, 'existing');
    const realParent = join(root, 'real');
    const linkParent = join(root, 'linked');
    const caseParent = join(root, 'case-parent');
    await mkdir(source);
    await writeFile(join(source, 'file'), 'x');
    await mkdir(existing);
    await mkdir(caseParent);
    await mkdir(join(caseParent, 'Output'));
    await assert.rejects(reserveAndCopyTree(source, existing), /already exists/);
    await assert.rejects(reserveAndCopyTree(source, join(caseParent, 'output')), /collides by case/);
    assert.deepEqual(await readdir(join(caseParent, 'Output')), []);
    await mkdir(realParent);
    await symlink(realParent, linkParent);
    await assert.rejects(reserveAndCopyTree(source, join(linkParent, 'target')), /symlink/);
    assert.deepEqual(await readdir(realParent), []);
  });
});

test('exclusive reservation allows only one concurrent writer for a destination', async () => {
  await withTemporaryDirectory(async root => {
    const source = join(root, 'source');
    const target = join(root, 'target');
    await mkdir(source);
    await writeFile(join(source, 'payload'), 'x'.repeat(1024 * 1024));
    const results = await Promise.allSettled([
      reserveAndCopyTree(source, target),
      reserveAndCopyTree(source, target)
    ]);
    assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(results.filter(result => result.status === 'rejected').length, 1);
    assert.equal(await readFile(join(target, 'payload'), 'utf8'), 'x'.repeat(1024 * 1024));
  });
});

test('rolls back only its own files and preserves concurrent content on failure', async () => {
  await withTemporaryDirectory(async root => {
    const source = join(root, 'source');
    const target = join(root, 'target');
    await mkdir(source);
    await writeFile(join(source, 'payload'), 'ours');
    let entries = 0;
    await assert.rejects(reserveAndCopyTree(source, target, {
      afterEntry: async ({path, type}) => {
        entries++;
        if (type === 'file') throw new Error('injected failure');
      }
    }), /injected failure/);
    assert.equal(entries, 2);
    await assert.rejects(lstat(target), {code: 'ENOENT'});

    await assert.rejects(reserveAndCopyTree(source, target, {
      afterEntry: async ({path, type}) => {
        if (type === 'file') {
          await writeFile(path, 'truncated');
          throw new Error('injected truncated-file failure');
        }
      }
    }), /rollback left unowned or changed paths/);
    assert.equal(await readFile(join(target, 'payload'), 'utf8'), 'truncated');
    await rm(target, {recursive: true});

    await assert.rejects(reserveAndCopyTree(source, target, {
      afterEntry: async ({path, type}) => {
        if (type === 'directory') await writeFile(join(path, 'concurrent'), 'keep');
        throw new Error('injected concurrent failure');
      }
    }), /rollback left unowned or changed paths/);
    assert.equal(await readFile(join(target, 'concurrent'), 'utf8'), 'keep');
  });
});

test('detects a destination replaced by a symlink and never writes through it', async () => {
  await withTemporaryDirectory(async root => {
    const source = join(root, 'source');
    const target = join(root, 'target');
    const moved = join(root, 'moved');
    const outside = join(root, 'outside');
    await mkdir(source);
    await mkdir(outside);
    await writeFile(join(source, 'payload'), 'must not escape');
    await assert.rejects(reserveAndCopyTree(source, target, {
      afterEntry: async ({type}) => {
        if (type !== 'directory') return;
        await rename(target, moved);
        await symlink(outside, target);
      }
    }), /Output entry changed during generation/);
    assert.deepEqual(await readdir(outside), []);
    assert.ok((await lstat(target)).isSymbolicLink());
  });
});

test('detects a replaced destination ancestor and preserves moved content', async () => {
  await withTemporaryDirectory(async root => {
    const source = join(root, 'source');
    const base = join(root, 'base');
    const moved = join(root, 'base-moved');
    const target = join(base, 'output');
    await mkdir(join(source, 'nested'), {recursive: true});
    await writeFile(join(source, 'nested', 'payload'), 'never written');
    await mkdir(base);
    await assert.rejects(reserveAndCopyTree(source, target, {
      afterEntry: async ({path, type}) => {
        if (type === 'directory' && path.endsWith('/nested')) {
          await rename(base, moved);
          await symlink(moved, base);
        }
      }
    }), /Output ancestor changed during generation/);
    assert.ok((await lstat(base)).isSymbolicLink());
    assert.deepEqual(await readdir(join(moved, 'output', 'nested')), []);
  });
});

test('rejects non-portable, reserved and case-colliding paths before writing', async () => {
  await withTemporaryDirectory(async root => {
    const source = join(root, 'source');
    await mkdir(source);
    await writeFile(join(source, 'CON.txt'), 'reserved');
    await assert.rejects(collectTree(source), /Non-portable or reserved/);
    await rm(join(source, 'CON.txt'));
    await writeFile(join(source, 'back\\slash'), 'invalid');
    await assert.rejects(collectTree(source), /Non-portable or reserved/);
    await rm(join(source, 'back\\slash'));
    await writeFile(join(source, 'Readme'), 'one');
    await writeFile(join(source, 'README'), 'two');
    await assert.rejects(collectTree(source), /Case-insensitive path collision/);
  });
});

test('selects explicit approved Theme sources and excludes local reports, secrets and logs', async () => {
  await withTemporaryDirectory(async root => {
    const source = join(root, 'source');
    await mkdir(join(source, 'theme', '.github', 'agents'), {recursive: true});
    await mkdir(join(source, '.github', 'agents'), {recursive: true});
    await mkdir(join(source, 'theme', 'src'), {recursive: true});
    await mkdir(join(source, 'reports'), {recursive: true});
    await writeFile(join(source, 'README.md'), 'approved');
    await writeFile(join(source, '.env.local'), 'synthetic secret fixture');
    await writeFile(join(source, 'reports', 'local-report.json'), 'local report fixture');
    await writeFile(join(source, 'theme', '.env.example'), 'EXAMPLE=value\n');
    await writeFile(join(source, 'theme', '.env.local'), 'synthetic secret fixture');
    await writeFile(join(source, 'theme', '.github', 'agents', 'theme.agent.md'), 'approved tooling');
    await writeFile(join(source, '.github', 'agents', 'initializer-maintainer.agent.md'), 'synthetic maintainer fixture');
    await writeFile(join(source, 'theme', 'src', 'theme.scss'), '.theme {}');
    await writeFile(join(source, 'theme', 'src', 'debug.log'), 'local log fixture');

    const entries = await selectProjectSource(source, {
      rootEntries: ['.github', 'README.md', 'theme'],
      approvedThemePaths: ['.env.example', '.github/agents/theme.agent.md', 'src/theme.scss']
    });
    const paths = entries.map(entry => entry.path);
    assert.ok(paths.includes('theme/.env.example'));
    assert.ok(paths.includes('theme/.github/agents/theme.agent.md'));
    assert.ok(paths.includes('theme/src/theme.scss'));
    assert.ok(!paths.includes('theme/.env.local'));
    assert.ok(!paths.includes('theme/src/debug.log'));
    assert.ok(!paths.includes('.env.local'));
    assert.ok(!paths.includes('.github/agents/initializer-maintainer.agent.md'));
    assert.ok(!paths.some(path => path.startsWith('reports/')));
    assert.equal(isExcludedSourcePath('theme/.env'), true);
    assert.equal(isExcludedSourcePath('theme/.env.development'), true);
    assert.equal(isExcludedSourcePath('theme/.env.example'), false);
    assert.equal(isExcludedSourcePath('reports/qa.json'), true);
    const sourceDigest = await digestEntries(source, entries);
    await writeFile(join(source, 'theme', 'src', 'theme.scss'), '.theme { color: red; }\n');
    assert.notEqual(await digestEntries(source, entries), sourceDigest);

    await writeFile(join(source, 'unapproved-root-entry.json'), '{}');
    await assert.rejects(selectProjectSource(source, {
      rootEntries: ['.github', 'README.md', 'theme'],
      approvedThemePaths: ['.env.example', '.github/agents/theme.agent.md', 'src/theme.scss']
    }), /Unapproved Reference Project root entry/);
  });
});
