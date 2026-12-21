import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

const root=fileURLToPath(new URL('../..',import.meta.url));

test('distributed CI keeps G5 native validation and excludes maintainer profile proof',async()=>{
 const workflow=await readFile(join(root,'.github/workflows/ci.yml'),'utf8');
 assert.match(workflow,/npm run validate:site/);
 assert.match(workflow,/npm test/);
 assert.match(workflow,/npm run test:lab/);
 assert.match(workflow,/npm run build/);
 assert.doesNotMatch(workflow,/test:profile-proof|test:profile-build|profile-build\.mjs/);
});
