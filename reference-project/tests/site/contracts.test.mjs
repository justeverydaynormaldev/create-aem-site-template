import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateContracts } from '../../scripts/validation/contracts.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const jcr='site/src/main/content/jcr_root/';
async function fixture(t,change){
 const path=await mkdtemp(join(tmpdir(),'slice-contract-')); t.after(()=>rm(path,{recursive:true,force:true}));
 for(const dir of ['manifests','site'])await cp(join(root,dir),join(path,dir),{recursive:true});
 await change(path);return validateContracts(path);
}
const edit=async(p,file,transform)=>{const full=join(p,file);await writeFile(full,transform(await readFile(full,'utf8')))};
test('vertical slice source contracts pass',async()=>assert.deepEqual(await validateContracts(),[]));
test('missing mapped policy rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,jcr+'conf/reference-site/settings/wcm/templates/home-page/policies/.content.xml',s=>s.replace('core/wcm/components/page/v3/page/promotional','core/wcm/components/page/v3/page/absent')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-POLICY-001'));
});
test('policy mutation invalidates fingerprint',async t=>{
 const issues=await fixture(t,p=>edit(p,jcr+'conf/reference-site/settings/wcm/policies/.content.xml',s=>s.replace('mainContentSelector="main-content"','mainContentSelector="changed"')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-POLICY-002'));
});
test('unknown style selected rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,jcr+'conf/reference-site/settings/wcm/templates/home-page/initial/.content.xml',s=>s.replace('cq:styleIds="[100070001]"','cq:styleIds="[999999999]"')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-STYLE-002'));
});
test('missing localized XF detected even when configured EN exists',async t=>{
 const issues=await fixture(t,p=>rm(join(p,jcr+'content/experience-fragments/reference-site/fr/header/master'),{recursive:true}));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-XF-002'));
});
test('missing template rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,jcr+'content/reference-site/en/home/.content.xml',s=>s.replace('cq:template="/conf/reference-site/settings/wcm/templates/home-page"','cq:template="/conf/reference-site/settings/wcm/templates/absent"')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-TEMPLATE-002'));
});
test('missing local navigation target rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,jcr+'content/experience-fragments/reference-site/fr/header/master/.content.xml',s=>s.replace('navigationRoot="/content/reference-site/fr"','navigationRoot="/content/other/fr"')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-REF-001'));
});
