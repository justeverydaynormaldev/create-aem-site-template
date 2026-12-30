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
     status:'passed',report:`matrix-${language}-${profile}-${showcase}.json`,artifact:'site.zip',artifactSha256:sha,
     configurationNormalized:{template:{id:'reference-site'},tenant:{id:'reference-site'},theme:{name:'reference-site-theme'},content:{defaultLanguage:language==='fr'?'fr':'en'}},
     generation:{origin:'tarball',tarballSha256:sha,generationProvenance:{snapshot:{digest:sha},result:{digest:sha},baseline:{acceptedCommit:'8413d22ae6ad81d2317df308ea5284baa66e5b14'}}},
     gates:{rootInstall:'passed',themeInstall:'passed',validateSite:'passed',tests:'passed',themeTypecheck:'passed',themeBuild:'passed',lab:'passed',adobeBuild:'passed',packageReport:'passed',mismatchPreflight:'passed'},
     locks:{rootBeforeIdentity:sha,rootAfterIdentity:sha,rootAfterBuild:sha,themeBeforeIdentity:sha,themeAfterIdentity:sha,themeAfterBuild:sha},
     packageReport:{themeSourceFiles:21,standaloneTheme:'passed',tokenCustomization:'passed',fileVaultValidators:12}});
 }
 rows.push({kind:'complement',scenario:'historical',status:'passed',report:'a.json',artifact:'a.zip',artifactSha256:sha,
  configurationNormalized:null,generation:{origin:'historical-copy',tarballSha256:null,generationProvenance:null},
  gates:{rootInstall:'passed',themeInstall:'passed',validateSite:'passed',tests:'passed',themeTypecheck:'passed',themeBuild:'passed',lab:'passed',adobeBuild:'passed',packageReport:'passed',mismatchPreflight:'passed'},
  locks:{},packageReport:{themeSourceFiles:21,standaloneTheme:'passed',tokenCustomization:'passed',fileVaultValidators:12}});
 rows.push({kind:'complement',scenario:'bravo',status:'passed',report:'b.json',artifact:'b.zip',artifactSha256:sha,
  configurationNormalized:{template:{id:'bravo-starter-template'},tenant:{id:'bravo'},theme:{name:'bravo-starter-theme'},content:{defaultLanguage:'fr'}},
  generation:{origin:'tarball',tarballSha256:sha,generationProvenance:{snapshot:{digest:sha},result:{digest:sha}}},
  gates:{rootInstall:'passed',themeInstall:'passed',validateSite:'passed',tests:'passed',themeTypecheck:'passed',themeBuild:'passed',lab:'passed',adobeBuild:'passed',packageReport:'passed',mismatchPreflight:'passed'},
  locks:{},packageReport:{themeSourceFiles:21,standaloneTheme:'passed',tokenCustomization:'passed',fileVaultValidators:12}});
 const valid={result:'PASS',matrix:{required:9,passed:9},
  rejectedEssentialShowcase:{required:3,passed:3},
  rejections:[
   {kind:'rejection',status:'passed',language:'en',profile:'essential',showcase:true,expectedError:'Essential + Showcase',destinationCreated:false},
   {kind:'rejection',status:'passed',language:'fr',profile:'essential',showcase:true,expectedError:'Essential + Showcase',destinationCreated:false},
   {kind:'rejection',status:'passed',language:'en-fr',profile:'essential',showcase:true,expectedError:'Essential + Showcase',destinationCreated:false}
  ],
  complements:{required:2,passed:2},tarballSha256:sha,rows};
 assert.doesNotThrow(()=>validateG7BEvidenceAggregate(valid));
 const missing=structuredClone(valid);missing.rows=missing.rows.slice(0,-1);
 assert.throws(()=>validateG7BEvidenceAggregate(missing),/complements|passing complementary|two/);
 const duplicate=structuredClone(valid);duplicate.rows.push(duplicate.rows[0]);
 assert.throws(()=>validateG7BEvidenceAggregate(duplicate),/matrix|missing or duplicate|duplicate profile/);
 const failed=structuredClone(valid);failed.rows[0].status='failed';
 assert.throws(()=>validateG7BEvidenceAggregate(failed),/fail closed/);
 const badProvenance=structuredClone(valid);badProvenance.rows[0].generation.generationProvenance.snapshot.digest='';
 assert.throws(()=>validateG7BEvidenceAggregate(badProvenance),/snapshot digest/);
 const badReject=structuredClone(valid);badReject.rejections.pop();
 assert.throws(()=>validateG7BEvidenceAggregate(badReject),/three individual reject/);
 const duplicateReject=structuredClone(valid);duplicateReject.rejections[1].language='en';
 assert.throws(()=>validateG7BEvidenceAggregate(duplicateReject),/reject languages|unique/);
});
