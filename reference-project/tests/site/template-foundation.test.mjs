import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateContracts } from '../../scripts/validation/contracts.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const jcr='site/src/main/content/jcr_root/';
const wcm=jcr+'conf/reference-site/settings/wcm/';
async function fixture(t,change){
 const path=await mkdtemp(join(tmpdir(),'template-contract-'));
 t.after(()=>rm(path,{recursive:true,force:true}));
 for(const dir of ['manifests','site'])await cp(join(root,dir),join(path,dir),{recursive:true});
 await change(path);return validateContracts(path);
}
async function edit(p,file,transform){const full=join(p,file),before=await readFile(full,'utf8'),after=transform(before);assert.notEqual(after,before,'Fixture must change source');await writeFile(full,after)}
test('full template foundation source contract passes',async()=>assert.deepEqual(await validateContracts(),[]));
test('missing declared template rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,'manifests/site-foundation.json',s=>{const j=JSON.parse(s);j.templates=j.templates.filter(x=>x.id!=='article-page');return JSON.stringify(j)}));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-TEMPLATE-003'));
});
test('freeform shell cannot include structural header',async t=>{
 const issues=await fixture(t,p=>edit(p,wcm+'templates/landing-page/structure/.content.xml',s=>s.replace('            <main ','            <header jcr:primaryType="nt:unstructured" sling:resourceType="core/wcm/components/experiencefragment/v2/experiencefragment"/>\n            <main ')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-ANATOMY-001'));
});
test('standard main must be unlocked',async t=>{
 const issues=await fixture(t,p=>edit(p,wcm+'templates/article-page/structure/.content.xml',s=>s.replace('editable="{Boolean}true"','editable="{Boolean}false"')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-ANATOMY-001'));
});
test('initial content cannot contain hardcoded editorial text',async t=>{
 const issues=await fixture(t,p=>edit(p,wcm+'templates/error-page/initial/.content.xml',s=>s.replace('type="h1"','type="h1" jcr:title="Wrong language"')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-INITIAL-001'));
});
test('incorrect valid policy mapping still fails',async t=>{
 const issues=await fixture(t,p=>edit(p,wcm+'templates/article-page/policies/.content.xml',s=>s.replace('core/wcm/components/container/v1/container/article','core/wcm/components/container/v1/container/main')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-CONTEXT-001'));
});
test('page and XF template allowlists must be separate',async t=>{
 const issues=await fixture(t,p=>edit(p,jcr+'content/reference-site/.content.xml',s=>s.replace('/templates/home-page,','/templates/experience-fragments-header,')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-TEMPLATE-004'));
});
test('missing initial CTA detected',async t=>{
 const issues=await fixture(t,p=>edit(p,wcm+'templates/landing-page/initial/.content.xml',s=>s.replace(/ +<cta [^>]+\/>\n/,'')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-INITIAL-001'));
});
