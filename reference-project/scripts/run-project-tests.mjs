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
const files=(await readdir(directory,{withFileTypes:true}))
  .filter(entry=>entry.isFile()&&entry.name.endsWith('.test.mjs'))
  .map(entry=>join(directory,entry.name))
  .sort();
if(!files.length)throw new Error('No applicable '+suite+' tests found; refusing a silent test skip');
console.log(`Running ${suite} test suite (${files.length} test files; contentMode=${mode})`);
if(suite==='distribution'){
  console.log('N/A: tests/site/*.test.mjs validate discarded Reference Project source trees; the complete suite remains active for reference-source.');
}else{
  console.log('N/A: tests/distribution/*.test.mjs target already-selected generated trees; not applicable to the complete reference-source.');
}
const result=spawnSync(process.execPath,['--test',...files],{cwd:root,stdio:'inherit',shell:false});
if(result.error)throw result.error;
process.exitCode=result.status??1;
