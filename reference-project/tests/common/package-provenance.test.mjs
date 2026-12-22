import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,mkdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {resolvePackageProvenance} from '../../scripts/package-provenance.mjs';

test('provenance excludes an unrelated parent checkout but verifies tracked projects',async()=>{
 const root=await mkdtemp(join(tmpdir(),'provenance parent '));
 const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 try{
  git('init');
  git('config','user.name','Test');
  git('config','user.email','test@example.invalid');
  await mkdir(join(root,'reference','manifests'),{recursive:true});
  await writeFile(join(root,'reference','package.json'),'{}');
  await writeFile(join(root,'reference','manifests','site-foundation.json'),'{}');
  git('add','reference');
  git('commit','-m','test');
  const head=git('rev-parse','HEAD');
  assert.deepEqual(resolvePackageProvenance(join(root,'reference'),{GITHUB_SHA:head}),{
   commit:head,source:'git-verified',declaredCommit:head
  });
  assert.throws(()=>resolvePackageProvenance(join(root,'reference'),{GITHUB_SHA:'wrong'}),/GITHUB_SHA must match the source checkout/);
  const copy=join(root,'external project');
  await mkdir(join(copy,'manifests'),{recursive:true});
  await writeFile(join(copy,'package.json'),'{}');
  await writeFile(join(copy,'manifests','site-foundation.json'),'{}');
  assert.deepEqual(resolvePackageProvenance(copy,{GITHUB_SHA:head}),{
   commit:null,source:'declared-not-verified',declaredCommit:head
  });
  assert.deepEqual(resolvePackageProvenance(copy,{}),{commit:null,source:'none',declaredCommit:null});
  git('add','external project');
  assert.deepEqual(resolvePackageProvenance(copy,{GITHUB_SHA:head}),{
   commit:null,source:'declared-not-verified',declaredCommit:head
  });
 }finally{
  await rm(root,{recursive:true,force:true});
 }
});
