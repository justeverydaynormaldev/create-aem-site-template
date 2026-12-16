import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateContracts } from '../../scripts/validation/contracts.mjs';
import { validateOfflineFormFixture } from '../../scripts/validation/forms-contracts.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const catalog='manifests/component-catalog.json';
const policy='site/src/main/content/jcr_root/conf/reference-site/settings/wcm/policies/.content.xml';
const jcr='site/src/main/content/jcr_root/';
const home=jcr+'content/reference-site/en/home/.content.xml';
async function fixture(t,change){
 const dir=await mkdtemp(join(tmpdir(),'forms-contract-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 for(const part of ['manifests','site'])await cp(join(root,part),join(dir,part),{recursive:true});
 await change(dir);return validateContracts(dir);
}
async function edit(p,file,fn){const path=join(p,file),before=await readFile(path,'utf8'),after=fn(before);assert.notEqual(after,before);await writeFile(path,after)}
const change=(id,fn)=>s=>{const j=JSON.parse(s);fn(j.items.find(c=>c.identity.id===id));return JSON.stringify(j)};
const fails=(issues,rule='011')=>issues.some(i=>i.ruleId==='SF-L2-COMPONENT-'+rule);
const rt=id=>'core/wcm/components/form/'+id+'/v2/'+id;
test('all 27 detailed source contracts pass',async()=>assert.deepEqual(await validateContracts(),[]));
test('phase 05 rejects incomplete Form Text contract',async t=>assert.ok(fails(await fixture(t,p=>edit(p,catalog,change('form-text',c=>delete c.theme))),'001')));
test('phase 05 rejects readiness promotion of conditional forms',async t=>assert.ok(fails(await fixture(t,p=>edit(p,catalog,change('form-button',c=>c.readiness='out-of-the-box-candidate'))),'012')));
test('form actions are not provisioned in policy',async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace('jcr:title="form-container default"','jcr:title="form-container default" actionType="store"'))))));
test('form policy must retain exactly four native children',async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace(',/libs/core/wcm/components/form/button/v2/button]',' ]'.trim()))))));
test('native text design default is not falsely enabled',async t=>assert.ok(fails(await fixture(t,p=>edit(p,catalog,change('form-text',c=>c.configuration.find(x=>x.id==='form-text.display-validation').expected=true))))));
test('form button native submit default not hidden',async t=>assert.ok(fails(await fixture(t,p=>edit(p,catalog,change('form-button',c=>c.configuration.find(x=>x.id==='form-button.native-type').expected='button'))))));
test('direct form clientlib activation forbidden',async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace('core.wcm.components.breadcrumb.v2]','core.wcm.components.breadcrumb.v2,core.wcm.components.form.container.v2]'))))));
test('direct CSRF clientlib activation forbidden',async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace('core.wcm.components.breadcrumb.v2]','core.wcm.components.breadcrumb.v2,granite.csrf.standalone]'))))));
test('form container with no action still prohibited in source content',async t=>assert.ok(fails(await fixture(t,p=>edit(p,home,s=>s.replace('</section>','<form jcr:primaryType="nt:unstructured" sling:resourceType="'+rt('container')+'"/></section>'))))));
test('form child cannot be provisioned standalone',async t=>assert.ok(fails(await fixture(t,p=>edit(p,home,s=>s.replace('</section>','<formbutton jcr:primaryType="nt:unstructured" sling:resourceType="'+rt('button')+'" type="button"/></section>'))))));
const field=(type,properties)=>({resourceType:rt(type),properties});
const scenario=()=>({resourceType:rt('container'),mode:'offline-no-collection',children:[
 field('text',{name:'demoText',type:'textarea','jcr:title':'Demo field',rows:2,required:true,readOnly:false,helpMessage:'Synthetic only',requiredMessage:'Required'}),
 field('options',{name:'demoOption',type:'radio','jcr:title':'Demo option',source:'local',items:[{text:'Example',value:'example',selected:true,disabled:false}]}),
 field('hidden',{name:'fixtureMarker',value:'offline-example'}),
 field('button',{name:'preview',type:'button','jcr:title':'Preview only'})
]});
test('isolated native fixture without collected data or POST',()=>assert.deepEqual(validateOfflineFormFixture(scenario()),[]));
for(const [label,mutate] of [
 ['action or workflow',s=>s.actionType='store'],
 ['submit button',s=>s.children[3].properties.type='submit'],
 ['missing button type',s=>delete s.children[3].properties.type],
 ['non-fixture hidden value',s=>s.children[2].properties.value='other'],
 ['credential field',s=>s.children[0].properties.type='password'],
 ['missing label',s=>delete s.children[0].properties['jcr:title']],
 ['duplicate name',s=>s.children[1].properties.name='demoText'],
 ['unverified external datasource',s=>s.children[1].properties.source='datasource'],
 ['incorrect boolean type',s=>s.children[1].properties.items[0].selected='true'],
 ['non-native child',s=>s.children.push({resourceType:'core/wcm/components/title/v3/title',properties:{}})]
])test('inert fixture rejects '+label,()=>{const s=scenario();mutate(s);assert.ok(validateOfflineFormFixture(s).length)});
