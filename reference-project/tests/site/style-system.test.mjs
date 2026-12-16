import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateContracts } from '../../scripts/validation/contracts.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const jcr='site/src/main/content/jcr_root/';
const policies=jcr+'conf/reference-site/settings/wcm/policies/.content.xml';
const page=jcr+'content/reference-site/en/home/.content.xml';
const registry='manifests/style-registry.json';
async function fixture(t,change){
 const dir=await mkdtemp(join(tmpdir(),'style-contract-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 for(const part of ['manifests','site'])await cp(join(root,part),join(dir,part),{recursive:true});
 await change(dir);return validateContracts(dir);
}
async function edit(p,file,fn){const full=join(p,file),before=await readFile(full,'utf8'),after=fn(before);assert.notEqual(after,before,'Fixture must change source');await writeFile(full,after)}
const mutate=(s,fn)=>{const j=JSON.parse(s);fn(j);return JSON.stringify(j)};
test('complete SF2.3 style contract passes',async()=>assert.deepEqual(await validateContracts(),[]));
test('previous Teaser Featured ID retained',async()=>{
 const j=JSON.parse(await readFile(join(root,registry),'utf8'));
 assert.equal(j.items.length,17);
 assert.equal(j.items.find(s=>s.id==='teaser.featured').styleId,'100070001');
});
test('numeric style ID schema rejects nonnumeric ID',async t=>{
 const issues=await fixture(t,p=>edit(p,registry,s=>mutate(s,j=>{j.items[0].styleId='random'})));
 assert.ok(issues.some(i=>i.ruleId==='SF-L1-SCHEMA-001'));
});
test('stable ID cannot be reassigned',async t=>{
 const issues=await fixture(t,p=>edit(p,registry,s=>mutate(s,j=>{j.items.find(s=>s.id==='teaser.featured').styleId='100070099'})));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-STYLE-003'));
});
test('public class cannot drift',async t=>{
 const issues=await fixture(t,p=>edit(p,registry,s=>mutate(s,j=>{j.items.find(s=>s.id==='button.primary').classes=['blue-button']})));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-STYLE-003'));
});
test('style group must remain exclusive',async t=>{
 const issues=await fixture(t,p=>edit(p,policies,s=>s.replace('cq:styleGroupMultiple="{Boolean}false"','cq:styleGroupMultiple="{Boolean}true"')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-STYLE-004'));
});
test('style selection must belong to component',async t=>{
 const issues=await fixture(t,p=>edit(p,page,s=>s.replace('cq:styleIds="[100070001]"','cq:styleIds="[100060001]"')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-STYLE-005'));
});
test('two selections in same group rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,page,s=>s.replace('cq:styleIds="[100070001]"','cq:styleIds="[100070001,100070002]"')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-STYLE-005'));
});
test('duplicate style selection rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,page,s=>s.replace('cq:styleIds="[100070001]"','cq:styleIds="[100070001,100070001]"')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-STYLE-005'));
});
test('Container Context and Width combine without conflict',async t=>{
 const issues=await fixture(t,p=>edit(p,page,s=>s.replace('<section jcr:primaryType=','<section cq:styleIds="[100010001,100010003]" jcr:primaryType=')));
 assert.deepEqual(issues,[]);
});
test('locked root has no selectable styles',async()=>{
 const j=JSON.parse(await readFile(join(root,'manifests/policy-catalog.json'),'utf8'));
 assert.deepEqual(j.items.find(s=>s.id==='container.root').styleRefs,[]);
});
