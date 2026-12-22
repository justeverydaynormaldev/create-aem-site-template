import test from 'node:test';
import assert from 'node:assert/strict';
import {loadReferenceSource} from '../../scripts/validation/reference-inventory.mjs';
import {simulateProvisioning,verifySimulation,summarizeSimulation,graphDigest,deriveProvisioningTenantIds} from '../../scripts/validation/provisioning-simulation.mjs';
import {policyFingerprint} from '../../scripts/validation/contracts.mjs';
import {contentModelFingerprint} from '../../scripts/validation/structured-content.mjs';

const source=await loadReferenceSource();
assert.deepEqual(source.issues,[]);
const before=graphDigest(source),result=simulateProvisioning(source),summary=summarizeSimulation(result);
const a=result.tenants.get('alpha'),b=result.tenants.get('bravo');
const get=(g,path,key)=>g.nodes.get(path)?.properties[key]?.value;
const home='/content/alpha/en/home';
const master='/content/dam/alpha/fragments/en/examples/compose/jcr:content/data/master';
const nav='/conf/alpha/settings/wcm/policies/core/wcm/components/languagenavigation/v2/languagenavigation/default';
const nativeXF='/content/experience-fragments/alpha/en/footer/jcr:content';
const xfA='/content/experience-fragments/alpha/en/header/master',xfB='/content/experience-fragments/alpha/en/footer/master';
const prop=value=>({type:'Undefined',multi:false,explicit:false,value});
const findIssue=(issues,id)=>assert.ok(issues.some(i=>i.ruleId===id),JSON.stringify(issues.slice(0,5)));
function changedNode(graph,path,key,value){
 const nodes=new Map(graph.nodes),n=nodes.get(path);assert.ok(n,path);
 const next={...n,properties:{...n.properties,[key]:value}};nodes.set(path,next);return {...graph,nodes};
}
// Corruption des fixtures : copie sur écriture, aucun alias vers la base
// partagée de la suite, maintien du modèle combiné hors test de collision.
function corrupt(path,key,value){
 const target=changedNode(a,path,key,value),tenants=new Map(result.tenants).set('alpha',target);
 const combined={...result.combined,nodes:new Map(result.combined.nodes).set(path,target.nodes.get(path))};
 return {...result,tenants,combined};
}
test('real bilingual Starter payload, independent fixed oracle for combined resources and identities',()=>{
 assert.deepEqual(result.issues,[]);
 assert.deepEqual(summary.combined,{nodes:7700,binaries:10});
 assert.deepEqual(summary.tenants.map(x=>[x.id,x.nodes,x.binaries,x.references]),[['alpha',3850,5,3014],['bravo',3850,5,3014]]);
 assert.deepEqual(a.manifests['site-foundation'].tenant,{
  id:'alpha',idStrategy:'explicit-tenant-id',configRoot:'/conf/alpha',contentRoot:'/content/alpha',damRoot:'/content/dam/alpha',xfRoot:'/content/experience-fragments/alpha'});
 assert.equal(a.manifests['site-foundation'].identity.templateId,'reference-site');
 assert.deepEqual(a.manifests['site-foundation'].localization,source.manifests['site-foundation'].localization);
 for(const key of Object.keys(summary.invariants))assert.equal(summary.invariants[key],key==='INV-08'?'partial-reference-profile':'passed');
 assert.equal(graphDigest(source),before);
});
test('exact independently expected native references, relative mappings and type/cardinality',()=>{
 assert.equal(get(a,'/content/alpha/jcr:content','cq:conf'),'/conf/alpha');
 assert.equal(get(b,'/content/bravo/jcr:content','sling:configRef'),'/conf/bravo');
 assert.equal(get(a,home+'/jcr:content','cq:template'),'/conf/alpha/settings/wcm/templates/home-page');
 assert.equal(get(a,master,'image'),'/content/dam/alpha/images/shared/editorial.jpg');
 assert.equal(get(a,master,'link'),home);
 assert.equal(get(a,'/content/alpha/en/about/jcr:content/root/main/shared','fragmentVariationPath'),'/content/experience-fragments/alpha/en/shared/example/master');
 assert.equal(get(a,nativeXF,'cq:template'),'/libs/cq/experience-fragments/components/experiencefragment/template');
 assert.equal(get(a,'/conf/alpha/settings/wcm/template-types/experience-fragments-base/policies/jcr:content','cq:policy'),'cq/experience-fragments/components/xfpage/default');
 const x=a.nodes.get('/content/experience-fragments/alpha').properties['cq:allowedTemplates'];
 assert.deepEqual(x.value,['/conf/alpha/settings/wcm/templates/experience-fragments-header','/conf/alpha/settings/wcm/templates/experience-fragments-footer','/conf/alpha/settings/wcm/templates/experience-fragments-content']);
 assert.equal(x.multi,true);assert.equal(x.type,'Undefined');
 assert.equal(get(a,'/content/alpha/en/errors/404/jcr:content/root/main','cq:styleIds')[0],'100010003');
});
test('catalog locators remapped, baselines and relative assets preserved',()=>{
 const model=a.manifests['content-model-catalog'].items[0];
 assert.equal(model.path,'/conf/alpha/settings/dam/cfm/models/content-item');
 assert.ok(model.references.fragments.includes('/content/dam/alpha/fragments/fr/examples/create'));
 assert.equal(contentModelFingerprint(a.nodes,model.path,'alpha'),model.fingerprint);
 const p=a.manifests['policy-catalog'].items.find(x=>x.id==='language-navigation.default');
 assert.equal(p.path,nav);assert.equal(get(a,nav,'navigationRoot'),'/content/alpha');
 assert.equal(policyFingerprint(a.nodes,nav,'alpha'),p.fingerprint);
 assert.equal(policyFingerprint(b.nodes,nav.replace('/conf/alpha/','/conf/bravo/'),'bravo'),p.fingerprint);
 assert.deepEqual(a.manifests['asset-catalog'],source.manifests['asset-catalog']);
 assert.deepEqual(a.manifests['style-registry'],source.manifests['style-registry']);
});
test('changing navigation semantics is not hidden by normalized fingerprint',()=>{
 const target=changedNode(a,nav,'navigationRoot',prop('/content/alpha/en'));
 assert.notEqual(policyFingerprint(target.nodes,nav,'alpha'),policyFingerprint(a.nodes,nav,'alpha'));
 const external=changedNode(a,nav,'jcr:title',prop('Alpha local override'));
 assert.notEqual(policyFingerprint(external.nodes,nav,'alpha'),policyFingerprint(a.nodes,nav,'alpha'));
});
test('implicit tenant IDs derive disjoint aliases for alpha/bravo source tenants',()=>{
 for(const sourceId of ['reference-site','alpha','bravo']){
  const cloned={...source,manifests:structuredClone(source.manifests)};
  const site=cloned.manifests['site-foundation'];
  site.tenant.id=sourceId;
  site.identity.templateId='reference-site';
  const ids=deriveProvisioningTenantIds(cloned);
  assert.equal(ids.length,2);
  assert.equal(new Set(ids).size,2);
  assert.ok(ids.every(id=>id!==sourceId));
 }
});
test('duplicate, reserved, invalid, source and registered tenant IDs fail before cloning',()=>{
 for(const ids of [['alpha','alpha'],['dam','bravo'],['Alpha','bravo'],['reference-site','bravo']]){
  const r=simulateProvisioning(source,ids);findIssue(r.issues,'INV-02');assert.equal(r.tenants.size,0);
 }
 const r=simulateProvisioning(source,['alpha','bravo'],{nodes:new Map(),binaries:new Map(),tenantIds:['alpha']});
 findIssue(r.issues,'INV-02');
});
test('existing scope collisions fail, adjacent prefixes and shared organizational roots allowed',()=>{
 for(const p of ['/conf/alpha','/content/dam/alpha/old.png','/content/experience-fragments/bravo/en']){
  const r=simulateProvisioning(source,['alpha','bravo'],{nodes:new Map([[p,{path:p}]]),binaries:new Map()});findIssue(r.issues,'INV-03');assert.equal(r.tenants.size,0);
 }
 const bin=simulateProvisioning(source,['alpha','bravo'],{nodes:new Map(),binaries:new Map([['/content/dam/alpha/old.png',{path:'/content/dam/alpha/old.png'}]])});
 findIssue(bin.issues,'INV-03');
 const existing={nodes:new Map(['/conf','/content','/content/dam','/content/experience-fragments','/content/alpha-legacy','/conf/bravo-legacy'].map(p=>[p,{path:p,properties:{}}])),binaries:new Map()};
 const r=simulateProvisioning(source,['alpha','bravo'],existing);assert.deepEqual(r.issues,[]);
 assert.equal(r.combined.nodes.size,7706);assert.deepEqual(r.combined.nodes.get('/content/alpha-legacy'),existing.nodes.get('/content/alpha-legacy'));
});
test('missing source asset original fails profile dependency gate',()=>{
 const binaries=new Map(source.binaries);binaries.delete('/content/dam/reference-site/brand/logo.png/jcr:content/renditions/original');
 const r=simulateProvisioning({...source,binaries});findIssue(r.issues,'INV-08');assert.equal(r.tenants.size,0);
});
test('reference to missing target, cross-tenant and residual source fail independent verifier',()=>{
 const cases=[['/content/alpha/en/missing','INV-04'],['/content/bravo/en/home','INV-05'],['/content/charlie/en/home','INV-05'],['/content/reference-site/en/home','INV-07']];
 for(const [path,id] of cases)findIssue(verifySimulation(source,corrupt(master,'link',prop(path))),id);
});
test('wrong type or cardinality fails JCR invariant',()=>{
 const target=corrupt(master,'link',{type:'String',multi:true,explicit:true,value:[home]});
 findIssue(verifySimulation(source,target),'INV-09');
});
test('unexpected native dependency or editorial rewrite fails independent verifier',()=>{
 const target=corrupt(nativeXF,'cq:template',prop('/libs/other/template'));
 findIssue(verifySimulation(source,target),'INV-06');
 const editorial=corrupt(master,'summary',prop('Rewritten editorial'));
 findIssue(verifySimulation(source,editorial),'INV-06');
});
test('external URL containing source identity and literal editorial path are preserved',()=>{
 const p='/content/dam/reference-site/fragments/en/examples/compose/jcr:content/data/master';
 let fixture=changedNode(source,p,'link',prop('https://example.org/content/reference-site/en/home'));
 fixture=changedNode(fixture,p,'summary',prop('/content/reference-site/en/home'));
 const r=simulateProvisioning(fixture);assert.deepEqual(r.issues,[]);
 const x=r.tenants.get('alpha');assert.equal(get(x,master,'link'),'https://example.org/content/reference-site/en/home');
 assert.equal(get(x,master,'summary'),'/content/reference-site/en/home');
});
test('cyclic XF references fail even when every target is local and exists',()=>{
 const path1='/content/experience-fragments/reference-site/en/header/master',path2='/content/experience-fragments/reference-site/en/footer/master';
 let fixture=changedNode(source,path1+'/jcr:content','fragmentVariationPath',prop(path2));
 fixture=changedNode(fixture,path2+'/jcr:content','fragmentVariationPath',prop(path1));
 const r=simulateProvisioning(fixture);
 assert.ok(r.issues.some(i=>i.ruleId==='INV-04'&&i.message.includes('Cyclic provisioned XF references')&&i.message.includes(xfA)&&i.message.includes(xfB)));
});
test('source and sibling remain unchanged after local policy, manifest and binary mutations',()=>{
 const aa=graphDigest(a),bb=graphDigest(b),policy=a.nodes.get(nav).properties['jcr:title'],v=policy.value,bin=a.binaries.values().next().value,byte=bin.bytes[0],identity=a.manifests['site-foundation'].identity;
 try{
  policy.value='Local policy';bin.bytes[0]^=255;identity.templateId='local-template';
  assert.notEqual(graphDigest(a),aa);assert.equal(graphDigest(b),bb);assert.equal(graphDigest(source),before);
 }finally{policy.value=v;bin.bytes[0]=byte;identity.templateId='reference-site';}
 assert.equal(graphDigest(a),aa);
});
test('independent verifier detects source mutation and corrupted binary',()=>{
 const changed=changedNode(source,'/content/reference-site/en/home/jcr:content','jcr:title',prop('Mutated source'));
 findIssue(verifySimulation(changed,result),'INV-01');
 const [p,bin]=a.binaries.entries().next().value;
 const replacement={...bin,bytes:Buffer.from(bin.bytes)};replacement.bytes[0]^=255;
 const target={...a,binaries:new Map(a.binaries).set(p,replacement)};
 const fixture={...result,tenants:new Map(result.tenants).set('alpha',target),combined:{...result.combined,binaries:new Map(result.combined.binaries).set(p,replacement)}};
 findIssue(verifySimulation(source,fixture),'INV-08');
});
test('deterministic order-independent replay and resource counts, source unchanged',()=>{
 const reversed={...source,nodes:new Map([...source.nodes].reverse()),binaries:new Map([...source.binaries].reverse()),manifests:Object.fromEntries(Object.entries(source.manifests).reverse())};
 const replay=simulateProvisioning(reversed,['bravo','alpha']);
 assert.deepEqual(replay.issues,[]);assert.deepEqual(summarizeSimulation(replay),summary);assert.equal(graphDigest(source),before);
});
