import {readdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const root=fileURLToPath(new URL('../',import.meta.url));
const site=JSON.parse(await readFile(join(root,'manifests/site-foundation.json'),'utf8'));
const mode=site.showcase?.contentMode;
const suite=mode==='reference-source'?'site':mode==='distribution'?'distribution':null;
if(!suite)throw new Error('Cannot select project tests: unsupported Showcase contentMode '+String(mode));
const directory=join(root,'tests',suite);
const suiteFiles=(await readdir(directory,{withFileTypes:true}))
  .filter(entry=>entry.isFile()&&entry.name.endsWith('.test.mjs'))
  .map(entry=>join(directory,entry.name))
  .sort();
const commonDirectory=join(root,'tests','common');
const commonFiles=(await readdir(commonDirectory,{withFileTypes:true}))
  .filter(entry=>entry.isFile()&&entry.name.endsWith('.test.mjs'))
  .map(entry=>join(commonDirectory,entry.name))
  .sort();
const files=[...commonFiles,...suiteFiles];
if(!suiteFiles.length)throw new Error('No applicable '+suite+' tests found; refusing a silent test skip');
console.log(`Running common + ${suite} test suite (${files.length} test files; contentMode=${mode})`);
if(suite==='distribution'){
  console.log('N/A explicitly: source-only tests/site/*.test.mjs validate discarded Reference Project trees; applicable common tests are run in this distribution.');
}else{
  console.log('N/A explicitly: tests/distribution/*.test.mjs targets already-selected generated trees; not applicable to the complete reference-source.');
}
const result=spawnSync(process.execPath,['--test',...files],{cwd:root,stdio:'inherit',shell:false});
if(result.error)throw result.error;
process.exitCode=result.status??1;
