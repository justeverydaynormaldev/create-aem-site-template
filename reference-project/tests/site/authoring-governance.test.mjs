import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateContracts } from '../../scripts/validation/contracts.mjs';
import { authoringContexts } from '../../scripts/validation/authoring-governance.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const wcm='site/src/main/content/jcr_root/conf/reference-site/settings/wcm/';
const policies=wcm+'policies/.content.xml';
const home=wcm+'templates/home-page/policies/.content.xml';
async function fixture(t,change){
 const dir=await mkdtemp(join(tmpdir(),'authoring-contract-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 for(const part of ['manifests','site'])await cp(join(root,part),join(dir,part),{recursive:true});
 await change(dir);return validateContracts(dir);
}
async function edit(p,file,fn){const full=join(p,file),before=await readFile(full,'utf8'),after=fn(before);assert.notEqual(after,before,'Fixture must change source');await writeFile(full,after)}
function changeAllowlist(s,title,fn){
 const marker='jcr:title="'+title+'"',start=s.indexOf(marker);
 assert.ok(start>=0);
 const end=s.indexOf('>',start),tag=s.slice(start,end);
 return s.slice(0,start)+tag.replace(/components="\[([^"]*)\]"/,(_,list)=>'components="['+fn(list.split(',')).join(',')+']"')+s.slice(end);
}
const native=id=>'/libs/core/wcm/components/'+id;
test('nine contexts match SF2.2 cardinality',()=>{
 assert.deepEqual(Object.fromEntries(Object.entries(authoringContexts).map(([key,ids])=>[key,ids.length])),{root:2,main:22,header:10,footer:10,article:20,error:6,container:22,panel:14,form:4});
 assert.ok(!authoringContexts.panel.includes('breadcrumb')&&!authoringContexts.panel.includes('table-of-contents'));
});
test('complete authoring source contract passes',async()=>assert.deepEqual(await validateContracts(),[]));
test('error context rejects Container',async t=>{
 const issues=await fixture(t,p=>edit(p,policies,s=>changeAllowlist(s,'container error',a=>[...a,native('container/v1/container')])));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-ALLOWLIST-001'));
});
test('panel rejects direct nested Tabs',async t=>{
 const issues=await fixture(t,p=>edit(p,policies,s=>changeAllowlist(s,'accordion default',a=>[...a,native('tabs/v1/tabs')])));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-ALLOWLIST-001'));
});
test('form rejects non-form component',async t=>{
 const issues=await fixture(t,p=>edit(p,policies,s=>changeAllowlist(s,'form-container default',a=>[...a,native('text/v2/text')])));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-ALLOWLIST-001'));
});
test('main cannot directly expose form field',async t=>{
 const issues=await fixture(t,p=>edit(p,policies,s=>changeAllowlist(s,'container main',a=>[...a,native('form/text/v2/text')])));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-ALLOWLIST-001'));
});
test('duplicate allowed component fails',async t=>{
 const issues=await fixture(t,p=>edit(p,policies,s=>changeAllowlist(s,'container header',a=>[...a,a[0]])));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-ALLOWLIST-001'));
});
test('valid but wrong component mapping rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,home,s=>s.replace('cq:policy="core/wcm/components/accordion/v1/accordion/default"','cq:policy="core/wcm/components/tabs/v1/tabs/default"')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-MAPPING-001'));
});
test('missing resource type mapping rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,home,s=>s.replace('cq:policy="core/wcm/components/form/container/v2/container/default"','')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-MAPPING-001'));
});
test('carousel autoplay default rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,policies,s=>s.replace('autoplay="{Boolean}false"','autoplay="{Boolean}true"')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-AUTHORING-001'));
});
