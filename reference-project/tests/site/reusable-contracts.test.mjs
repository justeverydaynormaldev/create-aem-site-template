import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateContracts } from '../../scripts/validation/contracts.mjs';
import { validateReusableContracts } from '../../scripts/validation/reusable-contracts.mjs';
import { readRepositoryModel } from '../../scripts/validation/repository-model.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const catalog='manifests/component-catalog.json';
const policy='site/src/main/content/jcr_root/conf/reference-site/settings/wcm/policies/.content.xml';
const home='site/src/main/content/jcr_root/content/reference-site/en/home/.content.xml';
async function fixture(t,change){
 const dir=await mkdtemp(join(tmpdir(),'reusable-contract-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 for(const part of ['manifests','site'])await cp(join(root,part),join(dir,part),{recursive:true});
 await change(dir);return validateContracts(dir);
}
async function edit(p,file,fn){const path=join(p,file),before=await readFile(path,'utf8'),after=fn(before);assert.notEqual(after,before);await writeFile(path,after)}
const change=(id,fn)=>s=>{const j=JSON.parse(s);fn(j.items.find(c=>c.identity.id===id));return JSON.stringify(j)};
const fails=issues=>issues.some(i=>i.ruleId==='SF-L2-COMPONENT-009');
const inject=(p,markup)=>edit(p,home,s=>s.replace('</section>',markup+'</section>'));
const list=(attrs='',children='')=>'<list-test jcr:primaryType="nt:unstructured" sling:resourceType="core/wcm/components/list/v4/list" '+attrs+'>'+children+'</list-test>';
const xf=path=>'<xf-test jcr:primaryType="nt:unstructured" sling:resourceType="core/wcm/components/experiencefragment/v2/experiencefragment" fragmentVariationPath="'+path+'"/>';
const cf=(attrs)=>'<cf-test jcr:primaryType="nt:unstructured" sling:resourceType="core/wcm/components/contentfragment/v1/contentfragment" '+attrs+'/>';
const cfl=(attrs)=>'<cfl-test jcr:primaryType="nt:unstructured" sling:resourceType="core/wcm/components/contentfragmentlist/v2/contentfragmentlist" '+attrs+'/>';
test('reusable contracts and native policies pass',async()=>assert.deepEqual(await validateContracts(),[]));
test('complete CF contract required',async t=>{
 const issues=await fixture(t,p=>edit(p,catalog,change('content-fragment',c=>delete c.theme)));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-COMPONENT-001'));
});
for(const prop of ['disableChildren','disableStatic','disableSearch','disableTags'])test(prop+' stays false',async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace(prop+'="{Boolean}false"',prop+'="{Boolean}true"'))))));
test('List links enabled by default',async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace('linkItems="{Boolean}true"','linkItems="{Boolean}false"'))))));
test('List maxItems cannot be invented in policy',async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace('linkItems="{Boolean}true"','linkItems="{Boolean}true" maxItems="{Long}10"'))))));
test('CF VCF site lib cannot be globally enabled',async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace('core.wcm.components.carousel.v1,core.wcm.components.breadcrumb.v2]','core.wcm.components.carousel.v1,core.wcm.components.breadcrumb.v2,core.wcm.components.contentfragment.v1]'))))));
test('valid native XF web variation reference passes',async t=>assert.deepEqual(await fixture(t,p=>inject(p,xf('/content/experience-fragments/reference-site/en/header/master'))),[]));
test('XF must not reference folder or another tenant',async t=>assert.ok(fails(await fixture(t,p=>inject(p,xf('/content/experience-fragments/reference-site/en/header'))))));
test('standard CF rejects VCF mode',async t=>assert.ok(fails(await fixture(t,p=>inject(p,cf('displayMode="vcf" vcfTemplate="synthetic"'))))));
test('standard CF rejects ordinary DAM image as fragment',async t=>assert.ok(fails(await fixture(t,p=>inject(p,cf('fragmentPath="/content/dam/reference-site/images/shared/editorial.jpg" displayMode="multi"'))))));
test('CF List rejects unscoped global query parent',async t=>assert.ok(fails(await fixture(t,p=>inject(p,cfl('modelPath="/conf/reference-site/settings/dam/cfm/models/content-item" parentPath="/content/dam"'))))));
test('CF List rejects bare field name as orderBy',async t=>assert.ok(fails(await fixture(t,p=>inject(p,cfl('orderBy="title"'))))));
test('List native dynamic root, limits, sorting pass',async t=>assert.deepEqual(await fixture(t,p=>inject(p,list('listFrom="children" parentPage="/content/reference-site/en" childDepth="{Long}1" maxItems="{Long}10" orderBy="title" sortOrder="asc"'))),[]));
test('List v4 native composite static links pass',async t=>assert.deepEqual(await fixture(t,p=>inject(p,list('listFrom="static"','<static jcr:primaryType="nt:unstructured"><item0 jcr:primaryType="nt:unstructured" linkURL="/content/reference-site/en/home" linkText="Home" linkTarget="_self"/><item1 jcr:primaryType="nt:unstructured" linkURL="https://example.com" linkText="Example" linkTarget="_blank"/></static>'))),[]));
for(const [label,attrs] of [
 ['invalid list mode','listFrom="fixed"'],
 ['cross-tenant dynamic page root','listFrom="search" searchIn="/content/other"'],
 ['invalid List depth','childDepth="{Long}101"'],
 ['wrong List maxItems type','maxItems="10"'],
 ['legacy pages array','listFrom="static" pages="[/content/reference-site/en/home]"'],
 ['invalid native List order','orderBy="unknown"']
])test(label,async t=>assert.ok(fails(await fixture(t,p=>inject(p,list(attrs))))));
test('List static link cannot target non-page local asset',async t=>assert.ok(fails(await fixture(t,p=>inject(p,list('listFrom="static"','<static jcr:primaryType="nt:unstructured"><item0 jcr:primaryType="nt:unstructured" linkURL="/content/dam/reference-site/images/shared/editorial.jpg"/></static>'))))));
// Graphe synthétique pour isoler le contrat référence CF/CF List, sans
// prétendre que des modèles ou fragments FileVault sont provisionnés en Phase 05.
async function modelFixture(change){
 const load=async name=>JSON.parse(await readFile(join(root,'manifests',name+'.json'),'utf8'));
 const [site,components,policies,models]=await Promise.all(['site-foundation','component-catalog','policy-catalog','content-model-catalog'].map(load));
 const {nodes}=await readRepositoryModel(root,site.allowedScopes,site.implementedScopes);
 const model='/conf/reference-site/settings/dam/cfm/models/content-item';
 const folder='/content/dam/reference-site/fragments/en/examples';
 const fragment=folder+'/create', single='/content/reference-site/en/home/jcr:content/root/main/cf-fixture', multi=single+'-list';
 const prop=(value,type='Undefined',isMulti=false)=>({value,type,multi:isMulti,explicit:type!=='Undefined'});
 const node=(path,primaryType,properties={})=>nodes.set(path,{path,primaryType,properties,source:'synthetic-cf-graph',inlineChildren:[]});
 models.items.push({path:model,fields:[{id:'title'},{id:'summary'},{id:'body'}]});
 node(model,'cq:Template');
 node(folder,'sling:OrderedFolder');
 node(fragment,'dam:Asset');
 node(fragment+'/jcr:content/data','nt:unstructured',{'cq:model':prop(model)});
 node(fragment+'/jcr:content/data/master','nt:unstructured');
 node(single,'nt:unstructured',{'sling:resourceType':prop('core/wcm/components/contentfragment/v1/contentfragment'),fragmentPath:prop(fragment),displayMode:prop('multi'),variationName:prop('master'),elementNames:prop(['title','summary','body'],'String',true)});
 node(multi,'nt:unstructured',{'sling:resourceType':prop('core/wcm/components/contentfragmentlist/v2/contentfragmentlist'),modelPath:prop(model),parentPath:prop(folder),elementNames:prop(['title','summary'],'String',true),maxItems:prop(12,'Long'),orderBy:prop('jcr:content/data/master/title'),sortOrder:prop('asc')});
 change?.({nodes,model,folder,fragment,single,multi,prop});
 const issues=[];validateReusableContracts(site,nodes,components,policies,models,(ruleId,source,message)=>issues.push({ruleId,source,message}));return issues;
}
test('valid tenant-local CF and list reference graph passes isolated contract',async()=>assert.deepEqual(await modelFixture(),[]));
test('reference to nonexistent variation fails',async()=>assert.ok(fails(await modelFixture(({nodes,single,prop})=>{nodes.get(single).properties.variationName=prop('missing')}))));
test('reference to nonexistent model field fails',async()=>assert.ok(fails(await modelFixture(({nodes,multi,prop})=>{nodes.get(multi).properties.elementNames=prop(['title','missing'],'String',true)}))));
test('configured CF list missing parent fails',async()=>assert.ok(fails(await modelFixture(({nodes,multi})=>{delete nodes.get(multi).properties.parentPath}))));
test('CF list rejects sorting by nonexistent model field',async()=>assert.ok(fails(await modelFixture(({nodes,multi,prop})=>{nodes.get(multi).properties.orderBy=prop('jcr:content/data/master/missing')}))));
test('CF reference model not catalogued fails',async()=>assert.ok(fails(await modelFixture(({nodes,fragment,prop})=>{nodes.get(fragment+'/jcr:content/data').properties['cq:model']=prop('/conf/other/settings/dam/cfm/models/content-item')}))));
