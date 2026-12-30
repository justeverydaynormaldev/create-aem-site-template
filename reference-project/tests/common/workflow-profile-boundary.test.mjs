import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

const root=fileURLToPath(new URL('../..',import.meta.url));

test('maintainer CI runs external profile proof while distributed CI excludes it',async()=>{
 const workflow=await readFile(join(root,'.github/workflows/ci.yml'),'utf8');
 const manifest=JSON.parse(await readFile(join(root,'manifests/site-foundation.json'),'utf8'));
 assert.match(workflow,/npm run validate:site/);
 assert.match(workflow,/npm test/);
 assert.match(workflow,/npm run test:lab/);
 assert.match(workflow,/npm run build/);
 assert.doesNotMatch(workflow,/test:profile-proof|test:profile-build|profile-build\.mjs/);
 if(manifest.showcase.contentMode==='reference-source'){
  const maintainerWorkflow=await readFile(join(root,'../.github/workflows/ci.yml'),'utf8');
  assert.equal((maintainerWorkflow.match(/npm run test:profile-proof/g)||[]).length,1);
  assert.match(maintainerWorkflow,/working-directory: initializer/);
  assert.ok(maintainerWorkflow.indexOf('Native Adobe Starter package and standalone theme')<
   maintainerWorkflow.indexOf('Maintainer G6-A/G6-B external profile proof'));
 }
});
