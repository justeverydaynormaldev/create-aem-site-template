import {spawnSync} from 'node:child_process';

const shaPattern=/^[0-9a-f]{40}$/i;

export function resolvePackageProvenance(root, env=process.env) {
 const options={encoding:'utf8',shell:false};
 const git=spawnSync('git',['-C',root,'rev-parse','--verify','HEAD'],options);
 const prefix=spawnSync('git',['-C',root,'rev-parse','--show-prefix'],options);
 const tracked=prefix.status===0&&['package.json','manifests/site-foundation.json'].every(path=>
  spawnSync('git',['-C',root,'cat-file','-e',`HEAD:${prefix.stdout.replace(/\r?\n$/,'')}${path}`],options).status===0
 );
 if(git.status===0&&tracked){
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
