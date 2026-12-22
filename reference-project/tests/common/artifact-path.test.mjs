import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, symlink, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {artifactPathInWorkspace} from '../../scripts/artifact-path.mjs';

test('artifact path is relative to the parent or standalone workspace', async t => {
  const workspace = await mkdtemp(join(tmpdir(), 'site workspace '));
  t.after(() => rm(workspace, {recursive:true, force:true}));
  const root = join(workspace, 'reference-project');
  await mkdir(join(root, 'dist'), {recursive:true});
  const artifact = join(root, 'dist', 'site package.zip');
  await writeFile(artifact, '');
  assert.equal(await artifactPathInWorkspace(artifact, workspace), 'reference-project/dist/site package.zip');
  assert.equal(await artifactPathInWorkspace(artifact, root), 'dist/site package.zip');
});

test('artifact path rejects escapes, symlinks outside and invalid workspaces', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'site-path-'));
  t.after(() => rm(directory, {recursive:true, force:true}));
  const workspace = join(directory, 'workspace');
  const outside = join(directory, 'outside.zip');
  await mkdir(workspace);
  await writeFile(outside, '');
  await symlink(outside, join(workspace, 'link.zip'));
  await assert.rejects(artifactPathInWorkspace(join(workspace, '..', 'outside.zip'), workspace), /inside GITHUB_WORKSPACE/);
  await assert.rejects(artifactPathInWorkspace(join(workspace, 'link.zip'), workspace), /inside GITHUB_WORKSPACE/);
  await assert.rejects(artifactPathInWorkspace(outside, ''), /absolute path/);
  await assert.rejects(artifactPathInWorkspace(outside, 'relative'), /absolute path/);
  const newline = join(workspace, 'bad\nname.zip');
  await writeFile(newline, '');
  await assert.rejects(artifactPathInWorkspace(newline, workspace), /inside GITHUB_WORKSPACE/);
});
