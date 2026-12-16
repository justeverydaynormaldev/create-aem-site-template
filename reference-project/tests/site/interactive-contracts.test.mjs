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
const home='site/src/main/content/jcr_root/content/reference-site/en/home/.content.xml';
async function fixture(t,change){
 const dir=await mkdtemp(join(tmpdir(),'interactive-contract-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 for(const part of ['manifests','site'])await cp(join(root,part),join(dir,part),{recursive:true});
 await change(dir);return validateContracts(dir);
}
async function edit(p,file,fn){const path=join(p,file),before=await readFile(path,'utf8'),after=fn(before);assert.notEqual(after,before);await writeFile(path,after)}
const change=(id,fn)=>s=>{const j=JSON.parse(s);fn(j.items.find(c=>c.identity.id===id));return JSON.stringify(j)};
const fails=issues=>issues.some(i=>i.ruleId==='SF-L2-COMPONENT-008');
const panel=(name,rt='text/v2/text')=>'<'+name+' jcr:primaryType="nt:unstructured" sling:resourceType="core/wcm/components/'+rt+'" cq:panelTitle="'+name+'"/>';
const component=(id,attrs='',children=panel('one')+panel('two'))=>'<'+id+'-test jcr:primaryType="nt:unstructured" sling:resourceType="core/wcm/components/'+id+'/v1/'+id+'" '+attrs+'>'+children+'</'+id+'-test>';
const inject=(p,markup)=>edit(p,home,s=>s.replace('</section>',markup+'</section>'));
test('interactive contracts and native configuration pass',async()=>assert.deepEqual(await validateContracts(),[]));
test('detailed interactive contract required',async t=>{
 const issues=await fixture(t,p=>edit(p,catalog,change('tabs',c=>delete c.theme)));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-COMPONENT-001'));
});
test('native component instances with valid selection and carousel opt-in pass',async t=>{
 const issues=await fixture(t,p=>inject(p,component('accordion','singleExpansion="{Boolean}false" expandedItems="{String}[one,two]" headingElement="h4"')+component('tabs','activeItem="two" accessibilityLabel="Sections"')+component('carousel','autoplay="{Boolean}true" delay="{Long}5000" autopauseDisabled="{Boolean}false" accessibilityLabel="Gallery"')));
 assert.deepEqual(issues,[]);
});
test('native empty selection and empty panel container pass source checks',async t=>assert.deepEqual(await fixture(t,p=>inject(p,component('accordion','expandedItems="{String}[]"','')+component('tabs','activeItem=""','')+component('carousel','',''))),[]));
for(const [label,id,attrs] of [
 ['missing expanded target','accordion','expandedItems="{String}[missing]"'],
 ['duplicate expanded target','accordion','expandedItems="{String}[one,one]"'],
 ['single expansion with multiple expanded panels','accordion','singleExpansion="{Boolean}true" expandedItems="{String}[one,two]"'],
 ['wrong expansion type','accordion','expandedItems="one"'],
 ['unsupported accordion heading','accordion','headingElement="h1"'],
 ['invalid tab selection','tabs','activeItem="missing"'],
 ['invalid carousel selection','carousel','activeItem="missing"'],
 ['nonboolean carousel autoplay','carousel','autoplay="true"'],
 ['carousel delay exceeds native range','carousel','delay="{Long}600001"'],
 ['policy-only control placement as instance','carousel','controlsPrepended="{Boolean}true"']
])test(label,async t=>assert.ok(fails(await fixture(t,p=>inject(p,component(id,attrs))))));
test('direct nesting of interactive panels rejected',async t=>assert.ok(fails(await fixture(t,p=>inject(p,component('tabs','',panel('nested','accordion/v1/accordion')))))));
test('carousel policy autoplay must remain off',async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace('autoplay="{Boolean}false"','autoplay="{Boolean}true"'))))));
test('carousel autopause must remain enabled by default',async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace('autopauseDisabled="{Boolean}false"','autopauseDisabled="{Boolean}true"'))))));
test('accordion policy heading must remain h3',async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace('headingElement="h3"','headingElement="h4"'))))));
test('accordion instance-only expansion cannot be added to policy',async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace('headingElement="h3"','headingElement="h3" singleExpansion="{Boolean}true"'))))));
for(const id of ['accordion','tabs','carousel'])test(id+' site category cannot be dropped',async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace(',core.wcm.components.'+id+'.v1',''))))));
test('common transitive category cannot be included directly',async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace('core.wcm.components.carousel.v1,core.wcm.components.breadcrumb.v2]','core.wcm.components.carousel.v1,core.wcm.components.breadcrumb.v2,core.wcm.components.commons.site.container]'))))));
test('carousel cannot claim common transitive category',async t=>assert.ok(fails(await fixture(t,p=>edit(p,catalog,change('carousel',c=>{c.configuration.find(x=>x.id==='carousel.transitive-site-clientlibs').expected=['core.wcm.components.commons.site.container']}))))));
