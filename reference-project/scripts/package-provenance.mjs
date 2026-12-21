import {spawnSync} from 'node:child_process';

const shaPattern=/^[0-9a-f]{40}$/i;

export function resolvePackageProvenance(root, env=process.env) {
 const git=spawnSync('git',['-C',root,'rev-parse','--verify','HEAD'],{encoding:'utf8',shell:false});
 if(git.status===0){
  const commit=git.stdout.trim();
  if(!shaPattern.test(commit))throw new Error('Invalid verified Git revision');
  if(env.GITHUB_SHA&&env.GITHUB_SHA!==commit){
   throw new Error('GITHUB_SHA must match the source checkout');
  }
  return {commit,source:'git-verified',declaredCommit:env.GITHUB_SHA||null};
 }
 const declared=env.GITHUB_SHA&&shaPattern.test(env.GITHUB_SHA)?env.GITHUB_SHA:null;
 return {commit:null,source:declared?'declared-not-verified':'none',declaredCommit:declared};
}
