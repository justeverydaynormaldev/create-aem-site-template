import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,cp,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readRepositoryModel} from '../../scripts/validation/repository-model.mjs';
import {buildReferenceInventory,summarizeInventory,loadReferenceInventory} from '../../scripts/validation/reference-inventory.mjs';
import {isTenantId,tenantRoots,scopeKey,validateTenantIdentity} from '../../scripts/validation/tenant-identity.mjs';
import {validateContracts} from '../../scripts/validation/contracts.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const names=['site-foundation','component-catalog','policy-catalog','style-registry','asset-catalog','content-model-catalog'];
const manifests=Object.fromEntries(await Promise.all(names.map(async n=>[n,JSON.parse(await readFile(join(root,'manifests',n+'.json'),'utf8'))])));
const site=manifests['site-foundation'];
const {nodes,binaries}=await readRepositoryModel(root,site.allowedScopes,site.implementedScopes);
const actual=buildReferenceInventory(site,manifests,nodes,binaries);
const home='/content/reference-site/en/home',content=home+'/jcr:content';
const cf='/content/dam/reference-site/fragments/en/examples/compose/jcr:content/data/master';
const config='/conf/reference-site/settings/dam/cfm/models/content-item/jcr:content/model';
const property=(value,type='Undefined',multi=Array.isArray(value))=>({value,type,multi,explicit:type!=='Undefined'});
function mutate(path,key,value){
 const map=new Map(nodes),original=map.get(path);
 assert.ok(original,path);
 map.set(path,{...original,properties:{...original.properties,[key]:value}});
 return buildReferenceInventory(site,manifests,map,binaries);
}
function issue(result,rule,propertyName){
 assert.ok(result.issues.some(x=>x.ruleId===rule&&(!propertyName||x.location?.property===propertyName)),JSON.stringify(result.issues));
}
const records=(key,path)=>actual.references.filter(r=>r.location.property===key&&(!path||r.location.path===path));
test('reference payload inventory counts, including native dependencies and relative policy mappings',async()=>{
 assert.deepEqual(actual.issues,[]);
 const counts=summarizeInventory(actual);
 assert.equal(counts.nodes,3850);assert.equal(counts.binaries,5);
 assert.equal(counts.references,3014);
 assert.deepEqual(counts.byAction,{preserve:2709,remap:305});
 assert.equal(records('cq:policy').length,890);assert.equal(records('cq:template').length,65);
 assert.equal(records('cq:templateType').length,10);
 assert.equal(new Set(actual.references.map(r=>JSON.stringify(r.location))).size,counts.references);
 assert.deepEqual((await loadReferenceInventory()).references,actual.references);
});
test('exact four tenant roots independent of template identity',()=>{
 assert.deepEqual(tenantRoots('alpha'),{configRoot:'/conf/alpha',contentRoot:'/content/alpha',damRoot:'/content/dam/alpha',xfRoot:'/content/experience-fragments/alpha'});
 assert.deepEqual(validateTenantIdentity({...site,identity:{...site.identity,templateId:'corporate-starter'}}),[]);
 for(const id of ['dam','experience-fragments','global','cq:tags','Alpha','-alpha','alpha--beta','alpha/other',''])assert.equal(isTenantId(id),false,id);
 assert.equal(isTenantId('alpha-2'),true);
 assert.equal(scopeKey('/content/alpha/en/home',tenantRoots('alpha')),'contentRoot');
 assert.equal(scopeKey('/content/alpha-legacy',tenantRoots('alpha')),undefined);
 assert.equal(scopeKey('/content/dam/alpha/image.png',tenantRoots('alpha')),'damRoot');
});
test('reject invalid/reserved source tenant, contradictory roots, unsafe remapping and duplicate scopes',()=>{
 for(const bad of [
  {...site,tenant:{...site.tenant,id:'global'}},
  {...site,tenant:{...site.tenant,contentRoot:'/content/bravo'}},
  {...site,configuration:{...site.configuration,inheritance:'custom'}},
  {...site,remapping:{...site.remapping,crossTenantReferences:true}},
  {...site,allowedScopes:[...site.allowedScopes,site.allowedScopes[0]]},
 ])assert.ok(validateTenantIdentity(bad).length);
});
test('complete L1/L2 accepts different template and tenant IDs without changing payload',async t=>{
 const p=await mkdtemp(join(tmpdir(),'tenant-id-'));t.after(()=>rm(p,{recursive:true,force:true}));
 for(const name of ['site','manifests'])await cp(join(root,name),join(p,name),{recursive:true});
 await writeFile(join(p,'manifests/site-foundation.json'),JSON.stringify({...site,identity:{...site.identity,templateId:'corporate-starter'}}));
 assert.deepEqual(await validateContracts(p),[]);
 const r=await loadReferenceInventory(p);assert.deepEqual(r.issues,[]);
 assert.equal(r.references.find(x=>x.kind==='template-identity').value,'corporate-starter');
 assert.equal(r.references.find(x=>x.kind==='tenant-identity').value,'reference-site');
});
test('relative policy value preserved with a resolved local policy target',()=>{
 const p=records('cq:policy').find(x=>x.value==='cq/experience-fragments/components/xfpage/default');
 assert.ok(p);assert.equal(p.action,'preserve');assert.equal(p.target,'/conf/reference-site/settings/wcm/policies/cq/experience-fragments/components/xfpage/default');
 assert.equal(p.type,'Undefined');assert.equal(p.multi,false);
});
test('explicit semantic paths include internal link, CF image and both CAConfig bindings',()=>{
 const l=records('link',cf)[0],i=records('image',cf)[0];
 assert.equal(l.value,home);assert.equal(l.action,'remap');
 assert.equal(i.target,'/content/dam/reference-site/images/shared/editorial.jpg');
 for(const k of ['cq:conf','sling:configRef'])for(const r of records(k)){assert.equal(r.target,'/conf/reference-site');assert.equal(r.action,'remap');}
 const multi=records('cq:allowedTemplates','/content/experience-fragments/reference-site');
 assert.ok(multi.length>1);assert.ok(multi.every(r=>r.multi&&Number.isInteger(r.location.index)));
});
test('native technical exceptions are exact and contextual',()=>{
 for(const key of ['cq:targetPath','allowedPaths','dataTypesConfig']){
 const rs=records(key);assert.equal(rs.length,1);assert.equal(rs[0].action,'preserve');
 issue(mutate(content,key,property(rs[0].value,'Undefined',false)),key==='allowedPaths'?'SF-L2-SEMREF-003':'SF-L2-SEMREF-001',key);
 }
 issue(mutate(config,'dataTypesConfig',property('/mnt/overlay/other')),'SF-L2-SEMREF-001','dataTypesConfig');
});
test('cross-tenant, prefix collision, traversal and encoded paths rejected',()=>{
 for(const path of ['/content/bravo/en/home','/content/reference-site-legacy/en/home','/content/reference-site/en/../en/home','/content/reference-site/en/%68ome'])
 issue(mutate(cf,'link',property(path)),'SF-L2-SEMREF-001','link');
});
test('missing local targets and wrong required target type rejected',()=>{
 issue(mutate(cf,'link',property('/content/reference-site/en/missing')),'SF-L2-SEMREF-002','link');
 issue(mutate(cf,'image',property('/content/dam/reference-site')),'SF-L2-SEMREF-002','image');
});
test('typed path/cardinality preserved and invalid cardinality rejected',()=>{
 const valid=mutate(cf,'link',property(home,'Path'));
 assert.deepEqual(valid.issues,[]);
 const r=valid.references.find(x=>x.location.path===cf&&x.location.property==='link');
 assert.equal(r.type,'Path');assert.equal(r.explicit,true);assert.equal(r.multi,false);
 issue(mutate(cf,'link',property([home])),'SF-L2-SEMREF-003','link');
 issue(mutate(cf,'link',property(home,'URI')),'SF-L2-SEMREF-003','link');
});
test('external URL with tenant text is preserved, editorial path is not transformed',()=>{
 const url='https://example.org/content/reference-site/en/home';
 const external=mutate(cf,'link',property(url,'URI'));
 assert.deepEqual(external.issues,[]);
 const r=external.references.find(x=>x.location.path===cf&&x.location.property==='link');
 assert.equal(r.action,'preserve');assert.equal(r.value,url);assert.equal(r.kind,'external-url');
 const prose=mutate(cf,'summary',property(home));assert.deepEqual(prose.issues,[]);
 assert.ok(!prose.references.some(r=>r.location.path===cf&&r.location.property==='summary'));
});
test('fail closed on unclassified paths, typed UUID references and embedded HTML links',()=>{
 for(const [key,p] of [['extraPath',property(home)],['extraPath',property('/var/shared')],['extraPath',property('relative','Path')],['summary',property('00000000-0000-0000-0000-000000000000','Reference')],['summary',property('<a href="'+home+'">internal</a>')],['image',property('/content/dam/reference-site/brand/logo.png')]]){
 const target=key==='image'?content:cf;issue(mutate(target,key,p),'SF-L2-SEMREF-004',key);
 }
});
test('unknown manifest path classified as blocking, provenance literal unchanged',()=>{
 const cat=structuredClone(manifests['component-catalog']);cat.items[0].unexpected=home;
 const r=buildReferenceInventory(site,{...manifests,'component-catalog':cat},nodes,binaries);
 assert.ok(r.issues.some(i=>i.ruleId==='SF-L2-SEMREF-004'&&i.location.name==='component-catalog'));
 delete cat.items[0].unexpected;cat.items[0].provenance=home;
 assert.deepEqual(buildReferenceInventory(site,{...manifests,'component-catalog':cat},nodes,binaries).issues,[]);
});
test('stable order and immutable source model on repeated and reordered calls',()=>{
 const before=JSON.stringify([...nodes]),mb=JSON.stringify(manifests);
 const replay=buildReferenceInventory(site,manifests,new Map([...nodes].reverse()),new Map([...binaries].reverse()));
 assert.deepEqual(replay,actual);assert.equal(JSON.stringify([...nodes]),before);assert.equal(JSON.stringify(manifests),mb);
});
