import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateContracts } from '../../scripts/validation/contracts.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const catalog='manifests/component-catalog.json';
const policy='site/src/main/content/jcr_root/conf/reference-site/settings/wcm/policies/.content.xml';
async function fixture(t,change){
 const dir=await mkdtemp(join(tmpdir(),'component-contract-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 for(const part of ['manifests','site'])await cp(join(root,part),join(dir,part),{recursive:true});
 await change(dir);return validateContracts(dir);
}
async function edit(p,file,fn){const path=join(p,file),before=await readFile(path,'utf8'),after=fn(before);assert.notEqual(after,before);await writeFile(path,after)}
const change=(id,fn)=>s=>{const j=JSON.parse(s);fn(j.items.find(c=>c.identity.id===id));return JSON.stringify(j)};
test('foundation detailed contract passes',async()=>assert.deepEqual(await validateContracts(),[]));
test('missing detailed foundation contract rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,catalog,change('page',c=>delete c.theme)));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-COMPONENT-001'));
});
test('policy reference drift rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,catalog,change('container',c=>c.policyRefs.pop())));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-COMPONENT-002'));
});
test('authoring context drift rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,catalog,change('container',c=>c.authoringContexts.push('form'))));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-COMPONENT-002'));
});
test('theme style reference drift rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,catalog,change('container',c=>c.theme.styleRefs.pop())));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-COMPONENT-002'));
});
test('unresolved configuration evidence rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,catalog,change('page',c=>c.configuration[0].evidenceIds=['unverified'])));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-COMPONENT-003'));
});
test('native Page alternate language policy drift rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,policy,s=>s.replace('renderAlternateLanguageLinks="{Boolean}true"','renderAlternateLanguageLinks="{Boolean}false"')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-COMPONENT-004'));
});
test('background option drift rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,policy,s=>s.replace('backgroundImageEnabled="{Boolean}false"','backgroundImageEnabled="{Boolean}true"')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-COMPONENT-004'));
});
test('invented Page root selector rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,catalog,change('page',c=>c.theme.rootSelector='.cmp-page')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-COMPONENT-004'));
});
test('12 column grid not falsely certified',async t=>{
 const issues=await fixture(t,p=>edit(p,catalog,change('container',c=>c.configuration.find(x=>x.id==='container.columns').state='implemented')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-COMPONENT-004'));
});
