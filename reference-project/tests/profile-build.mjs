import assert from 'node:assert/strict';
import {cp,mkdtemp,readdir,rm,mkdir,readFile} from 'node:fs/promises';
import {basename,join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {materializeProfile} from '../scripts/profile-materialization.mjs';
import {parsePackageSelection} from '../scripts/package-selection.mjs';

const sourceRoot=fileURLToPath(new URL('../',import.meta.url));
const sourceManifest=JSON.parse(await readFile(join(sourceRoot,'manifests/site-foundation.json'),'utf8'));
assert.equal(sourceManifest.showcase.contentMode,'reference-source','Maintainer profile proof requires the complete reference-source');
const temporary=await mkdtemp(join(tmpdir(),'reference-site-essential-en-'));
const projectRoot=join(temporary,'project');
const ignored=new Set(['.git','node_modules','dist','target']);
const run=(command,args,cwd,env=process.env)=>{
  const executable=command==='npm'&&env.npm_execpath?process.execPath:command;
  const commandArgs=command==='npm'&&env.npm_execpath?[env.npm_execpath,...args]:args;
  const result=spawnSync(executable,commandArgs,{cwd,env,stdio:'inherit',shell:false});
  if(result.error)throw result.error;
  if(result.status!==0)throw new Error(`${command} ${args.join(' ')} failed with status ${result.status}`);
};

try{
  await cp(sourceRoot,projectRoot,{
    recursive:true,
    filter:path=>!ignored.has(basename(path))
  });
  const selection=parsePackageSelection(['--language','en','--profile','essential']);
  await materializeProfile(projectRoot,selection);
  run('npm',['ci'],projectRoot);

  // Refuse an attempted expansion before the build creates even its temp staging.
  const preflight=join(temporary,'preflight');
  await mkdir(preflight);
  const npmExecutable=process.env.npm_execpath?process.execPath:'npm';
  const npmArguments=process.env.npm_execpath
    ? [process.env.npm_execpath,'run','build','--','--language','en-fr','--profile','starter']
    : ['run','build','--','--language','en-fr','--profile','starter'];
  const rejected=spawnSync(npmExecutable,npmArguments,{
    cwd:projectRoot,env:{...process.env,TMPDIR:preflight,NODE_DISABLE_COMPILE_CACHE:'1'},encoding:'utf8',shell:false
  });
  assert.notEqual(rejected.status,0,'A distribution build must refuse a larger profile');
  assert.match(rejected.stderr,/exactly match the distribution manifest/);
  assert.deepEqual(await readdir(preflight),[],'Expansion must fail before creating staging');

  run('npm',['ci','--prefix','theme'],projectRoot);
  run('npm',['run','validate:site'],projectRoot);
  run('npm',['test'],projectRoot);
  run('npm',['--prefix','theme','run','typecheck'],projectRoot);
  run('npm',['run','build:theme'],projectRoot);
  run('npm',['run','test:lab'],projectRoot);
  run('npm',['run','build'],projectRoot);
  const verificationEnv={...process.env,GITHUB_WORKSPACE:projectRoot};
  delete verificationEnv.GITHUB_OUTPUT;
  run(process.execPath,['scripts/verify-package-report.mjs'],projectRoot,verificationEnv);
  console.log('External Essential EN distribution: validation, tests, Lab, native Adobe package and report verification passed.');
}finally{
  await rm(temporary,{recursive:true,force:true});
}
