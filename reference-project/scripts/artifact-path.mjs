import {realpath} from 'node:fs/promises';
import {isAbsolute,relative,sep} from 'node:path';

export async function artifactPathInWorkspace(artifact, workspace) {
  if (!workspace || !isAbsolute(workspace)) throw new Error('GITHUB_WORKSPACE must be an absolute path');
  const [resolvedWorkspace, resolvedArtifact] = await Promise.all([realpath(workspace), realpath(artifact)]);
  const path = relative(resolvedWorkspace, resolvedArtifact);
  if (!path || isAbsolute(path) || path === '..' || path.startsWith('..'+sep) || /[\r\n]/.test(path)) {
    throw new Error('Artifact must be inside GITHUB_WORKSPACE');
  }
  return path.split(sep).join('/');
}
