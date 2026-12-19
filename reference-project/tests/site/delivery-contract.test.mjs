import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import Ajv from 'ajv';
import {loadReferenceSource,buildReferenceInventory} from '../../scripts/validation/reference-inventory.mjs';
import {simulateProvisioning,graphDigest} from '../../scripts/validation/provisioning-simulation.mjs';
import {buildProfileFixture} from '../fixtures/profile-graph.mjs';
import {compileBindings,evaluateRequest,mapOutbound,checkVanityClaims,expectedCacheKeys,checkCacheIsolation,expectedError} from '../fixtures/delivery-contract.mjs';

const source=await loadReferenceSource();
assert.deepEqual(source.issues,[]);
const sourceDigest=graphDigest(source);
function selectedTenant(language,tenant){
 const fixture=buildProfileFixture(source,language,'starter',false);
 const digest=graphDigest(fixture),simulation=simulateProvisioning(fixture);
 assert.deepEqual(simulation.issues,[]);
 assert.equal(graphDigest(fixture),digest);
 return simulation.tenants.get(tenant);
}
const alpha=selectedTenant('en-fr','alpha'),bravo=selectedTenant('fr','bravo');
const graphs=new Map([['alpha',alpha],['bravo',bravo]]);
const alphaBefore=graphDigest(alpha),bravoBefore=graphDigest(bravo);
// Domain Registry illustratif, extérieur au produit : données explicites pour
// challenger les manifestes remappés, jamais dérivées à partir du Host.
const bindings=[
 {canonicalHost:'alpha.example',aliases:['www.alpha.example'],tenantId:'alpha',publicRoot:'/content/alpha',defaultLanguage:'en',
  languages:[{id:'en',locale:'en-CA',homeSlug:'home'},{id:'fr',locale:'fr-CA',homeSlug:'accueil'}],technicalRoutes:[
   {path:'/etc.clientlibs/example/site.css'},
   {path:'/content/alpha/fr/accueil/jcr:content/root/main/section/image.coreimg.jpeg/1700000000000/editorial.jpeg',
    source:'/content/alpha/fr/accueil/jcr:content/root/main/section/image'}
  ]},
 {canonicalHost:'bravo.example',aliases:[],tenantId:'bravo',publicRoot:'/content/bravo',defaultLanguage:'fr',
  languages:[{id:'fr',locale:'fr-CA',homeSlug:'accueil'}],technicalRoutes:[{path:'/etc.clientlibs/example/site.css'}]}
];
const registry=compileBindings(bindings,graphs);
const input=(host,path,query='',method='GET')=>({host,path,query,method});
const a='alpha.example',b='bravo.example',alias='www.alpha.example';
const route=(host,path,query='',method='GET')=>evaluateRequest(registry,input(host,path,query,method));
const rejected=(host,path,reason='not-allowlisted')=>assert.deepEqual(route(host,path),{kind:'refused',reason});
const altered=fn=>{const x=structuredClone(bindings);fn(x);return x};

test('G1.14 bindings anchor actual simulated profiles and preserve delivery conventions',()=>{
 assert.deepEqual([...registry.keys()],['alpha.example','www.alpha.example','bravo.example']);
 assert.deepEqual(alpha.manifests['site-foundation'].localization.languages.map(l=>l.id),['en','fr']);
 assert.deepEqual(bravo.manifests['site-foundation'].localization.languages.map(l=>l.id),['fr']);
 assert.equal(bravo.manifests['site-foundation'].localization.defaultLanguage,'fr');
 assert.equal(bravo.nodes.has('/content/bravo/en/home'),false);
 const expected={scheme:'https',languagePrefix:'required',homepage:'language-root',pageExtension:'.html',rootRedirectStatus:302,canonicalRedirectStatus:301};
 for(const graph of [source,alpha,bravo]){
  const site=graph.manifests['site-foundation'];
  assert.deepEqual(site.delivery,expected);
  assert.deepEqual(buildReferenceInventory(site,graph.manifests,graph.nodes,graph.binaries).issues,[]);
 }
});
test('G1.14 manifest schema declares conventions without operational domain registry',async()=>{
 const schema=JSON.parse(await readFile(new URL('../../manifests/schemas/site-foundation.schema.json',import.meta.url),'utf8'));
 const validate=new Ajv({strict:true}).compile(schema),site=source.manifests['site-foundation'];
 assert.equal(validate(site),true);
 for(const [key,value] of [['scheme','http'],['languagePrefix','optional'],['homepage','page-slug'],['pageExtension',''],['rootRedirectStatus',301],['canonicalRedirectStatus',302],['hostname','alpha.example']]){
  const changed=structuredClone(site);changed.delivery[key]=value;
  assert.equal(validate(changed),false,key);
 }
 const absent=structuredClone(site);delete absent.delivery;assert.equal(validate(absent),false);
});
test('G1.14 invalid identity, public root, languages, default and home fail closed',()=>{
 for(const mutate of [
  x=>x[0].tenantId='dam',x=>x[0].tenantId='unknown',x=>x[0].publicRoot='/content/bravo',
  x=>x[0].publicRoot='/content/alpha-legacy',x=>x[0].defaultLanguage='es',
  x=>x[1].languages.push({id:'en',locale:'en-CA',homeSlug:'home'}),
  x=>x[0].languages[1].homeSlug='missing',x=>x[0].languages[1].locale='fr-FR',
  x=>x[0].languages.push(x[0].languages[0]),x=>x[0].canonicalHost='alpha.example:443'
 ])assert.throws(()=>compileBindings(altered(mutate),graphs),/SF-L3-DELIVERY-001/);
});
test('G1.14 canonical and alias collision checks are domain scoped',()=>{
 for(const mutate of [
  x=>x[1].canonicalHost='alpha.example',x=>x[1].aliases=['www.alpha.example'],
  x=>x[0].aliases.push('alpha.example'),x=>x[1].aliases=['bravo.example']
 ])assert.throws(()=>compileBindings(altered(mutate),graphs),/SF-L3-DELIVERY-002/);
});
test('G1.14 unrecognized hostname never chooses tenant from URL or forwarding hint',()=>{
 for(const host of ['unknown.example','alpha.example.evil.example','alpha.example:443','']){
  assert.deepEqual(evaluateRequest(registry,{host,path:'/fr/',forwardedHost:a}),{kind:'refused',reason:'unknown-host'});
 }
 rejected('unknown.example','/content/alpha/fr/accueil.html','unknown-host');
});
test('G1.14 canonical redirects, locale roots, homepage aliases and authorized query',()=>{
 const cases=[
  [a,'/','',302,'https://alpha.example/en/'],
  [b,'/','',302,'https://bravo.example/fr/'],
  [a,'/en','',301,'https://alpha.example/en/'],
  [a,'/fr','?ref=example',301,'https://alpha.example/fr/?ref=example'],
  [a,'/en/home.html','',301,'https://alpha.example/en/'],
  [a,'/fr/accueil.html','?ref=example',301,'https://alpha.example/fr/?ref=example'],
  [b,'/fr/accueil.html','',301,'https://bravo.example/fr/'],
  [alias,'/fr/a-propos.html','?ref=example',301,'https://alpha.example/fr/a-propos.html?ref=example'],
  [alias,'/','',301,'https://alpha.example/'],
  [alias,'/fr/accueil.html','',301,'https://alpha.example/fr/accueil.html']
 ];
 for(const [host,path,query,status,location] of cases)assert.deepEqual(route(host,path,query),{kind:'redirect',status,location},host+path);
});
test('G1.14 incoming page mapping, literal expected targets from real graphs',()=>{
 const cases=[
  [a,'/en/','/content/alpha/en/home.html','alpha'],
  [a,'/fr/','/content/alpha/fr/accueil.html','alpha'],
  [a,'/en/about.html','/content/alpha/en/about.html','alpha'],
  [a,'/fr/a-propos.html','/content/alpha/fr/a-propos.html','alpha'],
  [b,'/fr/','/content/bravo/fr/accueil.html','bravo'],
  [b,'/fr/a-propos.html','/content/bravo/fr/a-propos.html','bravo'],
  [a,'/fr/errors/404.html','/content/alpha/fr/errors/404.html','alpha']
 ];
 for(const [host,path,target,tenantId] of cases)assert.deepEqual(route(host,path),{kind:'page',target,exists:true,tenantId,query:''},host+path);
 assert.deepEqual(route(a,'/fr/','?ref=example','HEAD'),{kind:'page',target:'/content/alpha/fr/accueil.html',exists:true,tenantId:'alpha',query:'?ref=example'});
});
test('G1.14 candidate URL mapping does not impersonate published content or follow its internal rewrite',()=>{
 assert.deepEqual(route(a,'/fr/services.html'),{kind:'page',target:'/content/alpha/fr/services.html',exists:false,tenantId:'alpha',query:''});
 // La home JCR interne n'est pas une URL publique à renormaliser.
 rejected(a,'/content/alpha/fr/accueil.html');
 assert.deepEqual(route(alias,'/content/alpha/fr/accueil.html'),{kind:'refused',reason:'not-allowlisted'});
});
test('G1.14 unsupported language and direct cross-tenant/config/native/internal paths refused',()=>{
 for(const [host,path] of [
  [b,'/en/'],[b,'/en/about.html'],[a,'/es/'],[a,'/fr/accueil'],[a,'/fr/UPPER.html'],
  [a,'/content/bravo/fr/accueil.html'],[a,'/content/alpha-legacy/fr/accueil.html'],
  [b,'/content/alpha/fr/accueil.html'],[a,'/conf/alpha/settings/wcm/templates/home-page'],
  [a,'/apps/example.html'],[a,'/libs/core.html'],[a,'/content/experience-fragments/alpha/fr/header/master.html'],
  [a,'/content/alpha/fr/accueil.model.json'],[a,'/etc.clientlibs/unknown/site.css'],
  [a,'/content/dam/alpha/fragments/fr/examples/compose'],[a,'/fr/a-propos.html/suffix'],[a,'/fr/404.html'],[a,'/fr/errors/500.html']
 ])rejected(host,path);
});
test('G1.14 malformed paths and unsupported method are refused by bounded fixture model',()=>{
 for(const path of ['/fr/../en/about.html','/fr/%2e%2e/en/about.html','/fr//accueil.html','//bravo.example/fr/','/fr/accueil.html?host=bravo.example','/fr/accueil.html#fragment','/fr/\\accueil.html'])
  rejected(a,path,'ambiguous-input');
 assert.deepEqual(route(a,'/fr/','','POST'),{kind:'refused',reason:'method-outside-fixture'});
});
test('G1.14 outbound canonical public pages and cross-tenant negatives',()=>{
 assert.deepEqual(mapOutbound(registry,a,'/content/alpha/fr/errors/404'),{kind:'public-page',url:'https://alpha.example/fr/errors/404.html'});
 const cases=[
  [a,'/content/alpha/en/home','https://alpha.example/en/'],
  [alias,'/content/alpha/fr/accueil','https://alpha.example/fr/'],
  [a,'/content/alpha/en/about','https://alpha.example/en/about.html'],
  [a,'/content/alpha/fr/a-propos','https://alpha.example/fr/a-propos.html'],
  [b,'/content/bravo/fr/accueil','https://bravo.example/fr/'],
  [b,'/content/bravo/fr/a-propos','https://bravo.example/fr/a-propos.html']
 ];
 for(const [host,path,url] of cases)assert.deepEqual(mapOutbound(registry,host,path),{kind:'public-page',url});
 for(const [host,path] of [[a,'/content/bravo/fr/accueil'],[a,'/content/alpha-legacy/fr/accueil'],[a,'/content/alpha/fr/services'],[a,'/content/alpha/fr'],[b,'/content/bravo/en/home'],[a,'/content/dam/alpha/brand/logo.png'],[a,'/conf/alpha']])
  assert.deepEqual(mapOutbound(registry,host,path),{kind:'refused',reason:'not-public-page'});
 assert.deepEqual(mapOutbound(registry,'unknown.example','/content/alpha/fr/accueil'),{kind:'refused',reason:'unknown-host'});
});
test('G1.14 actual remapped author references resolve to canonical URLs in each domain',()=>{
 for(const [host,graph,id] of [[a,alpha,'alpha'],[b,bravo,'bravo']]){
  const action=graph.nodes.get('/content/'+id+'/fr/accueil/jcr:content/root/main/hero/actions/item0').properties.link.value;
  const cf=graph.nodes.get('/content/dam/'+id+'/fragments/fr/examples/compose/jcr:content/data/master').properties.link.value;
  const expected=host===a?['https://alpha.example/fr/a-propos.html','https://alpha.example/fr/']:['https://bravo.example/fr/a-propos.html','https://bravo.example/fr/'];
  assert.deepEqual([mapOutbound(registry,host,action).url,mapOutbound(registry,host,cf).url],expected);
 }
});
test('G1.14 DAM assets exist and are explicitly tenant local, no arbitrary DAM listing',()=>{
 assert.deepEqual(route(a,'/content/dam/alpha/brand/logo.png'),{kind:'asset',target:'/content/dam/alpha/brand/logo.png',tenantId:'alpha',query:''});
 assert.deepEqual(route(b,'/content/dam/bravo/documents/fr/sample.pdf'),{kind:'asset',target:'/content/dam/bravo/documents/fr/sample.pdf',tenantId:'bravo',query:''});
 for(const [host,path] of [[a,'/content/dam/bravo/brand/logo.png'],[a,'/content/dam/alpha-legacy/logo.png'],[b,'/content/dam/bravo/documents/en/sample.pdf'],[a,'/content/dam/alpha/brand'],[a,'/content/dam/alpha/unknown.pdf']])rejected(host,path);
});
test('G1.14 exact domain sitemap, platform robots, clientlib and image technique routes',()=>{
 assert.deepEqual(route(a,'/sitemap.xml'),{kind:'technical',route:'domain-sitemap',tenantId:'alpha',query:''});
 assert.deepEqual(route(b,'/sitemap.xml'),{kind:'technical',route:'domain-sitemap',tenantId:'bravo',query:''});
 assert.deepEqual(route(b,'/robots.txt'),{kind:'technical',route:'platform-robots',tenantId:'bravo',query:''});
 assert.deepEqual(route(a,'/etc.clientlibs/example/site.css'),{kind:'technical',route:'native-clientlib',tenantId:'alpha',query:''});
 const image='/content/alpha/fr/accueil/jcr:content/root/main/section/image.coreimg.jpeg/1700000000000/editorial.jpeg';
 assert.deepEqual(route(a,image),{kind:'technical',route:'native-image',tenantId:'alpha',query:''});
 rejected(a,image.replace('1700000000000','1700000000001'));rejected(b,image);
});
test('G1.14 malformed technical claims are rejected before requests',()=>{
 for(const mutate of [
  x=>x[0].technicalRoutes.push({path:'/conf/alpha/private'}),
  x=>x[0].technicalRoutes.push({path:'/sitemap.xml'}),
  x=>x[0].technicalRoutes.push(x[0].technicalRoutes[0]),
  x=>x[0].technicalRoutes.push({source:'/content/bravo/fr/accueil',path:'/content/bravo/fr/accueil.coreimg.jpeg'}),
  x=>x[0].technicalRoutes.push({source:'/content/alpha/fr/missing',path:'/content/alpha/fr/missing.coreimg.jpeg'})
 ])assert.throws(()=>compileBindings(altered(mutate),graphs),/SF-L3-DELIVERY-002/);
});
test('G1.14 logical vanity collisions with public/technical routes, aliases and duplicate claims',()=>{
 for(const path of ['/','/fr/','/fr/a-propos.html','/en/home.html','/sitemap.xml','/robots.txt','/conf/alpha','/content/dam/alpha/brand/logo.png','/etc.clientlibs/example/site.css'])
  assert.throws(()=>checkVanityClaims(registry,[{host:a,path}]),/SF-L3-DELIVERY-002/,path);
 assert.throws(()=>checkVanityClaims(registry,[{host:a,path:'/promo'},{host:alias,path:'/promo'}]),/SF-L3-DELIVERY-002/);
 assert.doesNotThrow(()=>checkVanityClaims(registry,[{host:a,path:'/promo'},{host:b,path:'/promo'}]));
 // Réservation logique seulement, aucune résolution vanity native revendiquée.
 rejected(a,'/promo');rejected(b,'/promo');
});
test('G1.14 independent literal CDN and Dispatcher cache-key expectations',()=>{
 const aa=expectedCacheKeys(registry,input(a,'/fr/a-propos.html')),bb=expectedCacheKeys(registry,input(b,'/fr/a-propos.html'));
 assert.deepEqual(aa,{tenantId:'alpha',canonicalHost:a,representation:'/content/alpha/fr/a-propos.html',cdn:'https://alpha.example/fr/a-propos.html',dispatcher:['/content/alpha/fr/a-propos.html']});
 assert.deepEqual(bb,{tenantId:'bravo',canonicalHost:b,representation:'/content/bravo/fr/a-propos.html',cdn:'https://bravo.example/fr/a-propos.html',dispatcher:['/content/bravo/fr/a-propos.html']});
 assert.doesNotThrow(()=>checkCacheIsolation([aa,bb]));
 assert.throws(()=>checkCacheIsolation([aa,{...bb,cdn:aa.cdn}]),/SF-L3-DELIVERY-003/);
 assert.throws(()=>checkCacheIsolation([aa,{...bb,dispatcher:aa.dispatcher}]),/SF-L3-DELIVERY-003/);
});
test('G1.14 same tenant with distinct domain requires separate representation or bypass',()=>{
 const mirror={...structuredClone(bindings[0]),canonicalHost:'alpha-alt.example',aliases:[]};
 const multi=compileBindings([...bindings,mirror],graphs);
 const aa=expectedCacheKeys(multi,input(a,'/fr/')),other=expectedCacheKeys(multi,input('alpha-alt.example','/fr/'));
 assert.notEqual(aa.cdn,other.cdn);assert.deepEqual(aa.dispatcher,other.dispatcher);
 assert.throws(()=>checkCacheIsolation([aa,other]),/SF-L3-DELIVERY-003/);
 assert.doesNotThrow(()=>checkCacheIsolation([aa,expectedCacheKeys(multi,input('alpha-alt.example','/fr/'),{partition:'alpha-alt.example'})]));
 assert.doesNotThrow(()=>checkCacheIsolation([aa,null]));
});
test('G1.14 cache evidence excludes personalized, query-dependent and missing/redirect/error cases',()=>{
 assert.equal(expectedCacheKeys(registry,input(a,'/fr/'),{personalized:true}),null);
 assert.equal(expectedCacheKeys(registry,input(a,'/fr/','?ref=example')),null);
 assert.equal(expectedCacheKeys(registry,input(a,'/fr/services.html')),null);
 assert.equal(expectedCacheKeys(registry,input(a,'/')),null);
 assert.equal(expectedCacheKeys(registry,input(a,'/robots.txt')),null);
});
test('G1.14 localized 404 keeps request path and status; direct editorial page remains distinct',()=>{
 for(const [host,path,target] of [[a,'/fr/missing.html','/content/alpha/fr/errors/404.html'],[a,'/es/missing.html','/content/alpha/en/errors/404.html'],[b,'/en/missing.html','/content/bravo/fr/errors/404.html']])
  assert.deepEqual(expectedError(registry,{host,path,status:404}),{kind:'localized-404',status:404,path,target});
 assert.deepEqual(route(a,'/fr/errors/404.html'),{kind:'page',target:'/content/alpha/fr/errors/404.html',exists:true,tenantId:'alpha',query:''});
});
test('G1.14 errors outside localized 404 or absent error resource preserve status and fallback',()=>{
 for(const status of [400,403,429,500,502,503,504])assert.deepEqual(expectedError(registry,{host:a,path:'/fr/',status}),{kind:'platform-error',status,path:'/fr/'});
 assert.deepEqual(expectedError(registry,{host:'unknown.example',path:'/fr/',status:404}),{kind:'platform-error',status:404,path:'/fr/'});
 assert.deepEqual(expectedError(registry,{host:a,path:'/fr/',status:404,originAvailable:false}),{kind:'platform-error',status:404,path:'/fr/'});
 const missing={...alpha,nodes:new Map(alpha.nodes)};missing.nodes.delete('/content/alpha/fr/errors/404');
 const mutated=compileBindings(bindings,new Map(graphs).set('alpha',missing));
 assert.deepEqual(expectedError(mutated,{host:a,path:'/fr/',status:404}),{kind:'platform-error',status:404,path:'/fr/'});
});
test('G1.14 repeated logical evaluation leaves source and both profiles untouched',()=>{
 assert.deepEqual(route(a,'/en/'),route(a,'/en/'));
 assert.equal(graphDigest(alpha),alphaBefore);assert.equal(graphDigest(bravo),bravoBefore);assert.equal(graphDigest(source),sourceDigest);
});
