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
 const dir=await mkdtemp(join(tmpdir(),'editorial-contract-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 for(const part of ['manifests','site'])await cp(join(root,part),join(dir,part),{recursive:true});
 await change(dir);return validateContracts(dir);
}
async function edit(p,file,fn){const path=join(p,file),before=await readFile(path,'utf8'),after=fn(before);assert.notEqual(after,before);await writeFile(path,after)}
const change=(id,fn)=>s=>{const j=JSON.parse(s);fn(j.items.find(c=>c.identity.id===id));return JSON.stringify(j)};
const fails=issues=>issues.some(i=>i.ruleId==='SF-L2-COMPONENT-005');
test('editorial component contracts pass',async()=>assert.deepEqual(await validateContracts(),[]));
test('delivered Text contract required',async t=>{
 const issues=await fixture(t,p=>edit(p,catalog,change('text',c=>delete c.theme)));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-COMPONENT-001'));
});
test('Title default heading drift rejected',async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace('type="h2" allowedTypes=','type="h3" allowedTypes='))))));
test('RTE rejects H1 paragraph format',async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace('tag="h2" description="h2"','tag="h1" description="h1"'))))));
test('RTE rejects arbitrary formatting',async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace('features="bold,italic"','features="bold,italic,underline"'))))));
test('RTE table plugin cannot disappear',async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace('<table jcr:primaryType="nt:unstructured" features="*"/>','<table jcr:primaryType="nt:unstructured" features="-"/>'))))));
test('RTE source editing is not enabled',async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace('features="specialchars"','features="specialchars,sourceedit"'))))));
test('RTE features must be scalar native strings',async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace('features="bold,italic"','features="[bold,italic]"'))))));
test('Separator default cannot become decorative',async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace(/(jcr:title="separator default"[^>]*isDecorative=")\{Boolean\}false"/,'$1{Boolean}true"'))))));
test('Button Primary fallback cannot be claimed implemented',async t=>assert.ok(fails(await fixture(t,p=>edit(p,catalog,change('button',c=>{c.configuration.find(x=>x.id==='button.primary').state='implemented'}))))));
