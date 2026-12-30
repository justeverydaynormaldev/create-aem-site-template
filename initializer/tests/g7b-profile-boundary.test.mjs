import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {validateG7BEvidenceAggregate} from '../scripts/g7b-evidence.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const repo=join(root,'..');

test('G7-B maintainer harness stays outside the distributed initializer and reference project',async()=>{
 const initializer=JSON.parse(await readFile(join(root,'package.json'),'utf8'));
 const reference=JSON.parse(await readFile(join(repo,'reference-project/package.json'),'utf8'));
 const workflow=await readFile(join(repo,'.github/workflows/ci.yml'),'utf8');
 assert.equal(initializer.scripts['test:profile-proof'],'node ./scripts/profile-build.mjs');
 assert.equal(reference.scripts['test:profile-proof'],undefined);
 assert.match(workflow,/working-directory: initializer/);
 assert.match(workflow,/npm run test:profile-proof/);
 assert.doesNotMatch(workflow,/working-directory: reference-project\s*\n\s*env:[\s\S]*G6D_TARBALL[\s\S]*test:profile-proof/);
 await assert.rejects(readFile(join(repo,'reference-project/tests/profile-build.mjs')), {code:'ENOENT'});
});

test('G7-B evidence aggregate rejects missing, duplicate and incoherent rows',()=>{
 const sha='a'.repeat(64);
 const rows=[];
 for(const [language,profile,showcase] of [
  ['en','essential',false],['fr','essential',false],['en-fr','essential',false],
  ['en','starter',false],['fr','starter',false],['en-fr','starter',false],
  ['en','starter',true],['fr','starter',true],['en-fr','starter',true]
 ]){
  rows.push({kind:'matrix',scenario:`${language}-${profile}-${showcase}`,language,profile,showcase,
    status:'passed',report:'report.json',artifact:'site.zip',artifactSha256:sha});
 }
 rows.push({kind:'complement',scenario:'historical',status:'passed',report:'a.json',artifact:'a.zip',artifactSha256:sha});
 rows.push({kind:'complement',scenario:'bravo',status:'passed',report:'b.json',artifact:'b.zip',artifactSha256:sha});
 const valid={result:'PASS',matrix:{required:9,passed:9},
  rejectedEssentialShowcase:{required:3,passed:3},
  complements:{required:2,passed:2},tarballSha256:sha,rows};
 assert.doesNotThrow(()=>validateG7BEvidenceAggregate(valid));
 const missing=structuredClone(valid);missing.rows=missing.rows.slice(0,-1);
 assert.throws(()=>validateG7BEvidenceAggregate(missing),/complements|passing complementary|two/);
 const duplicate=structuredClone(valid);duplicate.rows.push(duplicate.rows[0]);
 assert.throws(()=>validateG7BEvidenceAggregate(duplicate),/matrix|missing or duplicate|duplicate profile/);
 const failed=structuredClone(valid);failed.rows[0].status='failed';
 assert.throws(()=>validateG7BEvidenceAggregate(failed),/fail closed/);
});
