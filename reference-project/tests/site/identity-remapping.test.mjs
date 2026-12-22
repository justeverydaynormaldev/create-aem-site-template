import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {cp,mkdtemp,readFile,rm,lstat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {materializeIdentity,normalizeIdentity,remapTenantPath} from '../../scripts/identity-remapping.mjs';
import {loadReferenceSource,buildReferenceInventory} from '../../scripts/validation/reference-inventory.mjs';
import {simulateProvisioning,graphDigest} from '../../scripts/validation/provisioning-simulation.mjs';
import {materializeProfile} from '../../scripts/profile-materialization.mjs';
import {portableArtifactName} from '../../scripts/package-selection.mjs';

test('identity remapping is locator-bounded and keeps template and tenant independent',async()=>{
 const sourceRoot=fileURLToPath(new URL('../..',import.meta.url));
 const temporary=await mkdtemp(join(tmpdir(),'aem-g6-b identity '));
 try{
  await cp(sourceRoot,temporary,{recursive:true,filter:path=>!path.includes('/node_modules/')&&!path.includes('/dist/')&&!path.includes('/.git/')});
  const identity={
   templateId:'corporate-starter',
   tenantId:'client-b',
   npmName:'@example/corporate-starter',
   title:'Corporate & "Premier" Site',
   description:'A <tenant> test project',
   createdBy:'Identity Test',
   version:'2.3.4',
   groupId:'local.corporate-starter',
   themeName:'corporate-starter-theme',
   themeVersion:'2.3.4',
   defaultLanguage:'fr',
   homeSlugs:{en:'depart',fr:'bienvenue'}
  };
  const before=await loadReferenceSource(temporary);
  assert.deepEqual(before.issues,[]);
  const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
  const beforeBinaries=new Map([...before.binaries].map(([path,binary])=>[path,sha(binary.bytes)]));
  const sourceRootLock=JSON.parse(await readFile(join(temporary,'package-lock.json'),'utf8'));
  const sourceThemeLock=JSON.parse(await readFile(join(temporary,'theme/package-lock.json'),'utf8'));
  const result=await materializeIdentity(temporary,identity);
  assert.deepEqual(result.source.issues,[]);
  assert.deepEqual(result.inventory.issues,[]);
  const site=result.source.manifests['site-foundation'];
  assert.equal(site.identity.templateId,'corporate-starter');
  assert.equal(site.tenant.id,'client-b');
  assert.deepEqual(site.tenant,{id:'client-b',idStrategy:'explicit-tenant-id',configRoot:'/conf/client-b',contentRoot:'/content/client-b',damRoot:'/content/dam/client-b',xfRoot:'/content/experience-fragments/client-b'});
  assert.equal(site.localization.defaultLanguage,'fr');
  assert.deepEqual(site.localization.languages.map(x=>[x.id,x.homeSlug]),[['en','depart'],['fr','bienvenue']]);
  const tenantRootXml=await readFile(join(temporary,'site/src/main/content/jcr_root/content/client-b/.content.xml'),'utf8');
  assert.match(tenantRootXml,/cq:redirectTarget="\/content\/client-b\/fr"/);
  const filterXml=await readFile(join(temporary,'site/src/main/content/META-INF/vault/filter.xml'),'utf8');
  assert.match(filterXml,/root="\/conf\/client-b"/);
  assert.match(filterXml,/root="\/content\/client-b"/);
  assert.match(filterXml,/root="\/content\/dam\/client-b"/);
  assert.match(filterXml,/root="\/content\/experience-fragments\/client-b"/);
  const pkg=JSON.parse(await readFile(join(temporary,'package.json'),'utf8'));
  assert.equal(pkg.name,'@example/corporate-starter');
  assert.equal(pkg.title,identity.title);
  assert.equal(pkg.description,identity.description);
  assert.equal(pkg.createdBy,identity.createdBy);
  assert.equal(pkg.version,'2.3.4');
  assert.equal(pkg.siteTemplate.openItem,'{Path}/fr/bienvenue');
  assert.equal(portableArtifactName(pkg,site),'corporate-starter-2.3.4.zip');
  const theme=JSON.parse(await readFile(join(temporary,'theme/package.json'),'utf8'));
  assert.equal(theme.name,'corporate-starter-theme');
  assert.equal(theme.version,'2.3.4');
  const pom=await readFile(join(temporary,'site/pom.xml'),'utf8');
  assert.match(pom,/local\.corporate-starter/);
  assert.match(pom,/corporate-starter/);
  assert.match(pom,/ <artifactId>corporate-starter\.site<\/artifactId>/);
  assert.match(pom,/<name>Corporate &amp; &quot;Premier&quot; Site<\/name>/);
  for(const lockPath of ['package-lock.json','theme/package-lock.json']){
   const lock=JSON.parse(await readFile(join(temporary,lockPath),'utf8'));
   assert.equal(lock.packages[''].name,lockPath==='package-lock.json'?'@example/corporate-starter':'corporate-starter-theme');
   assert.equal(lock.packages[''].version,'2.3.4');
  }
  const rootLock=JSON.parse(await readFile(join(temporary,'package-lock.json'),'utf8'));
  const themeLock=JSON.parse(await readFile(join(temporary,'theme/package-lock.json'),'utf8'));
  assert.deepEqual(Object.fromEntries(Object.entries(rootLock.packages).filter(([key])=>key!=='')),Object.fromEntries(Object.entries(sourceRootLock.packages).filter(([key])=>key!=='')));
  assert.deepEqual(Object.fromEntries(Object.entries(themeLock.packages).filter(([key])=>key!=='')),Object.fromEntries(Object.entries(sourceThemeLock.packages).filter(([key])=>key!=='')));
  const l3=simulateProvisioning(result.source,['alpha','bravo']);
  assert.deepEqual(l3.issues,[]);
  assert.equal(l3.tenants.get('alpha').manifests['site-foundation'].identity.templateId,'corporate-starter');
  assert.equal(result.source.issues.length,0);
  const graph=await loadReferenceSource(temporary);
  assert.deepEqual(buildReferenceInventory(graph.manifests['site-foundation'],graph.manifests,graph.nodes,graph.binaries).issues,[]);
  assert.equal(graph.binaries.size,beforeBinaries.size);
  for(const [path,binary] of graph.binaries){
   const oldPath=[...beforeBinaries.keys()].find(key=>key.replace('/reference-site/','/client-b/')===path);
   assert.ok(oldPath,'Unexpected or missing remapped binary path: '+path);
   assert.equal(sha(binary.bytes),beforeBinaries.get(oldPath),'Binary digest changed: '+path);
  }
 }finally{
  await rm(temporary,{recursive:true,force:true});
 }
});

test('FR-only Essential and bilingual FR Starter distributions remap with coherent defaults',async()=>{
 const sourceRoot=fileURLToPath(new URL('../..',import.meta.url));
 for(const [selection,tenant] of [
  [{language:'fr',profile:'essential',includeShowcase:false},'essential-client'],
  [{language:'en-fr',profile:'starter',includeShowcase:false},'bilingual-client']
 ]){
  const temporary=await mkdtemp(join(tmpdir(),'aem-g6-b fr '));
  try{
   await cp(sourceRoot,temporary,{recursive:true,filter:path=>!path.includes('/node_modules/')&&!path.includes('/dist/')&&!path.includes('/.git/')});
   await materializeProfile(temporary,selection);
   const identity=await materializeIdentity(temporary,{
    templateId:'fr-'+tenant,tenantId:tenant,npmName:'fr-'+tenant,title:'FR '+tenant,
    description:'Distribution FR',createdBy:'G6-B Test',version:'1.2.3',
    groupId:'com.example.'+tenant,themeName:tenant+'-theme',themeVersion:'1.2.3',
    defaultLanguage:'fr',homeSlugs:{en:'depart',fr:'bienvenue'}
   });
   const site=identity.source.manifests['site-foundation'];
   assert.equal(site.localization.defaultLanguage,'fr');
   assert.ok(site.localization.languages.every(language=>language.id==='fr'||language.id==='en'));
   assert.equal(site.localization.languages.find(language=>language.id==='fr').homeSlug,'bienvenue');
   assert.equal(identity.source.issues.length,0);
  }finally{await rm(temporary,{recursive:true,force:true});}
 }
});

test('identity normalization and tenant path remapping reject unsafe identities and prefixes',()=>{
 const identity=normalizeIdentity({templateId:'alpha-site',tenantId:'bravo-client',defaultLanguage:'fr',homeSlugs:{en:'depart',fr:'bienvenue'}});
 assert.equal(identity.templateId,'alpha-site');
 assert.equal(identity.tenantId,'bravo-client');
 assert.equal(identity.defaultLanguage,'fr');
 assert.equal(remapTenantPath('/content/reference-site/en/home','reference-site','bravo-client'),'/content/bravo-client/en/home');
 assert.equal(remapTenantPath('/content/reference-site-legacy/en/home','reference-site','bravo-client'),'/content/reference-site-legacy/en/home');
 assert.equal(remapTenantPath('/content/dam/reference-site-legacy/brand/logo.png','reference-site','bravo-client'),'/content/dam/reference-site-legacy/brand/logo.png');
 assert.throws(()=>normalizeIdentity({templateId:'dam',tenantId:'bravo'}),/Invalid templateId/);
 assert.throws(()=>normalizeIdentity({templateId:'alpha',tenantId:'dam'}),/Invalid tenantId/);
 assert.throws(()=>normalizeIdentity({templateId:'alpha',tenantId:'bravo',homeSlugs:{en:'accueil',fr:'accueil'}}),/distinct/);
 assert.throws(()=>normalizeIdentity({templateId:'alpha',tenantId:'bravo',defaultLanguage:'fr',homeSlugs:{en:'about',fr:'bienvenue'}}),/reserved|collides/);
 assert.equal(normalizeIdentity({templateId:'alpha',tenantId:'bravo',groupId:'com.example.alpha'},'reference-site').groupId,'com.example.alpha');
 assert.throws(()=>normalizeIdentity({templateId:'alpha',tenantId:'bravo',defaultLanguage:'en'},'reference-site',{localization:{languages:[{id:'fr'}],defaultLanguage:'fr'}}),/absent/);
});
