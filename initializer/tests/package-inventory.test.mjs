import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstat, mkdir, mkdtemp, rm, symlink, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {test} from 'node:test';
import {
  assertRegularTransport,
  resolveReferenceMode,
  validateInventory,
  validateInventoryStructure
} from '../src/reference-runtime.mjs';

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

function treeDigest(rootMode, entries, content) {
  const hash = createHash('sha256');
  const header = Buffer.alloc(17);
  for (const entry of [{path: '', type: 'directory', mode: rootMode}, ...entries]) {
    const path = Buffer.from(entry.path, 'utf8');
    const bytes = entry.type === 'file' ? content.get(entry.path) : Buffer.alloc(0);
    header.writeUInt8(entry.type === 'file' ? 1 : 0, 0);
    header.writeUInt32BE(path.length, 1);
    header.writeUInt32BE(entry.mode, 5);
    header.writeBigUInt64BE(BigInt(bytes.length), 9);
    hash.update(header);
    hash.update(path);
    hash.update(bytes);
  }
  return hash.digest('hex');
}

function validInventory() {
  const content = new Map([
    ['.env.example', Buffer.from('TOKEN=replace-me\n')],
    ['docs/guide.txt', Buffer.from('standalone\n')],
    ['scripts/build.mjs', Buffer.from('process.exit(0);\n')]
  ]);
  const entries = [
    {path: '.env.example', type: 'file', mode: 0o644, size: content.get('.env.example').length,
      sha256: sha256(content.get('.env.example')), transport: 'transport/00000000'},
    {path: 'docs', type: 'directory', mode: 0o755, size: 0, sha256: null, transport: null},
    {path: 'docs/guide.txt', type: 'file', mode: 0o640, size: content.get('docs/guide.txt').length,
      sha256: sha256(content.get('docs/guide.txt')), transport: 'transport/00000001'},
    {path: 'scripts', type: 'directory', mode: 0o755, size: 0, sha256: null, transport: null},
    {path: 'scripts/build.mjs', type: 'file', mode: 0o644, size: content.get('scripts/build.mjs').length,
      sha256: sha256(content.get('scripts/build.mjs')), transport: 'transport/00000002'}
  ];
  return {
    inventory: {
      version: 1,
      algorithm: 'sha256-tree-v1',
      rootMode: 0o755,
      snapshotDigest: treeDigest(0o755, entries, content),
      entries
    },
    content
  };
}

test('accepts the exact sorted inventory and verifies snapshot/file bytes and modes', () => {
  const {inventory, content} = validInventory();
  const result = validateInventory(inventory, content);
  assert.deepEqual([...result.directories], ['docs', 'scripts']);
  assert.deepEqual([...result.files.keys()], ['.env.example', 'docs/guide.txt', 'scripts/build.mjs']);
});

test('rejects corrupted bytes, path traversal, missing parents, and unsorted inventory', () => {
  const {inventory, content} = validInventory();
  const corruptedBytes = new Map(content);
  corruptedBytes.set('.env.example', Buffer.from('changed\n'));
  assert.throws(() => validateInventory(inventory, corruptedBytes), /integrity mismatch/);

  const traversal = structuredClone(inventory);
  traversal.entries[0].path = '../outside';
  assert.throws(() => validateInventory(traversal, content), /Invalid payload path/);

  const missingParent = structuredClone(inventory);
  missingParent.entries = [missingParent.entries[0], missingParent.entries[2]];
  assert.throws(() => validateInventory(missingParent, content), /strictly sorted|Missing inventory directory/);

  const unsorted = structuredClone(inventory);
  unsorted.entries = [unsorted.entries[1], unsorted.entries[0], unsorted.entries[2]];
  assert.throws(() => validateInventory(unsorted, content), /strictly sorted/);
});

test('rejects non-canonical or incomplete inventory records', () => {
  const {inventory, content} = validInventory();
  const extraField = structuredClone(inventory);
  extraField.unreviewed = true;
  assert.throws(() => validateInventory(extraField, content), /Invalid embedded Reference Project inventory/);

  const missingFile = new Map(content);
  missingFile.delete('.env.example');
  assert.throws(() => validateInventory(inventory, missingFile), /do not match the payload inventory/);

  const wrongDigest = structuredClone(inventory);
  wrongDigest.snapshotDigest = '0'.repeat(64);
  assert.throws(() => validateInventory(wrongDigest, content), /snapshot digest mismatch/);
});

test('rejects malformed transport mappings before any payload file access', () => {
  const {inventory} = validInventory();
  const traversal = structuredClone(inventory);
  traversal.entries[0].transport = 'transport/../../outside';
  assert.throws(() => validateInventoryStructure(traversal), /Invalid file inventory record/);

  const mismatched = structuredClone(inventory);
  mismatched.entries.at(-1).transport = 'src/engine/reference-project/scripts/build.mjs';
  assert.throws(() => validateInventoryStructure(mismatched), /Invalid file inventory record/);

  const invalidMode = structuredClone(inventory);
  invalidMode.entries[0].mode = 0o1000;
  assert.throws(() => validateInventoryStructure(invalidMode), /Invalid embedded Reference Project inventory entry/);
});

test('rejects symlinked or non-directory transport ancestors before reading payload bytes', async t => {
  const root = await mkdtemp(join(tmpdir(), 'g6d-transport-'));
  t.after(() => rm(root, {recursive: true, force: true}));
  const allowedRoot = join(root, 'payload');
  const realDirectory = join(allowedRoot, 'real');
  await mkdir(realDirectory, {recursive: true});
  const file = join(realDirectory, 'item.bin');
  await writeFile(file, 'payload');

  await assert.doesNotReject(() => assertRegularTransport(file, allowedRoot, 7));
  await assert.rejects(() => assertRegularTransport(file, allowedRoot, 8), /size mismatch/);

  const link = join(allowedRoot, 'linked');
  await symlink(realDirectory, link);
  await assert.rejects(
    () => assertRegularTransport(join(link, 'item.bin'), allowedRoot, 7),
    /Invalid embedded transport path/
  );

  const regularFile = join(allowedRoot, 'not-a-directory');
  await writeFile(regularFile, 'x');
  await assert.rejects(
    () => assertRegularTransport(join(regularFile, 'item.bin'), allowedRoot, 7),
    /Invalid embedded transport path/
  );
  assert.equal((await lstat(file)).isFile(), true);
});

test('packaged mode never falls back to a checkout when payload inventory is missing', () => {
  assert.throws(() => resolveReferenceMode({
    packaged: true,
    payloadDirectoryExists: true,
    inventoryExists: false,
    checkoutExists: true
  }), /checkout fallback is disabled/);
  assert.throws(() => resolveReferenceMode({
    packaged: true,
    payloadDirectoryExists: false,
    inventoryExists: false,
    checkoutExists: true
  }), /checkout fallback is disabled/);
  assert.equal(resolveReferenceMode({
    packaged: false,
    payloadDirectoryExists: false,
    inventoryExists: false,
    checkoutExists: true
  }), 'checkout');
});
