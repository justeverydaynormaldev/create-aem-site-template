import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {cp,mkdtemp,mkdir,readFile,rm,symlink,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {materializeIdentity,normalizeIdentity,remapTenantPath,setXmlReference} from '../../scripts/identity-remapping.mjs';
import {loadReferenceSource,buildReferenceInventory} from '../../scripts/validation/reference-inventory.mjs';
import {parseProperty} from '../../scripts/validation/repository-model.mjs';
import {simulateProvisioning,graphDigest} from '../../scripts/validation/provisioning-simulation.mjs';
import {materializeProfile} from '../../scripts/profile-materialization.mjs';
import {parsePackageSelection,portableArtifactName} from '../../scripts/package-selection.mjs';
import {validateDistributionProject} from '../distribution/profile-contracts.mjs';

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
  const referenceBefore=await loadReferenceSource(temporary);
  const referenceManifest=await readFile(join(temporary,'manifests/site-foundation.json'));
  await assert.rejects(materializeIdentity(temporary,identity),/selected distribution/);
  assert.equal(graphDigest(await loadReferenceSource(temporary)),graphDigest(referenceBefore));
  assert.deepEqual(await readFile(join(temporary,'manifests/site-foundation.json')),referenceManifest);
  await materializeProfile(temporary,parsePackageSelection(['--language','en-fr','--profile','starter']));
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
  const distribution=await validateDistributionProject(temporary);
  assert.deepEqual(distribution.l3.issues,[]);
  assert.equal(distribution.tenant,'client-b');
 }finally{
  await rm(temporary,{recursive:true,force:true});
 }
});

test('FR-only Essential and bilingual FR Starter distributions remap with coherent defaults',async t=>{
 const sourceRoot=fileURLToPath(new URL('../..',import.meta.url));
 for(const [selection,tenant] of [
  [{language:'fr',profile:'essential',includeShowcase:false},'alpha'],
  [{language:'en-fr',profile:'starter',includeShowcase:false},'bravo']
 ]){
  const temporary=await mkdtemp(join(tmpdir(),'aem-g6-b fr '));
  try{
   await cp(sourceRoot,temporary,{recursive:true,filter:path=>!path.includes('/node_modules/')&&!path.includes('/dist/')&&!path.includes('/.git/')});
   await materializeProfile(temporary,selection);
   const rootLockBefore=JSON.parse(await readFile(join(temporary,'package-lock.json'),'utf8'));
   const themeLockBefore=JSON.parse(await readFile(join(temporary,'theme/package-lock.json'),'utf8'));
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
   const pkg=JSON.parse(await readFile(join(temporary,'package.json'),'utf8'));
   const rootLock=JSON.parse(await readFile(join(temporary,'package-lock.json'),'utf8'));
   const themePkg=JSON.parse(await readFile(join(temporary,'theme/package.json'),'utf8'));
   const themeLock=JSON.parse(await readFile(join(temporary,'theme/package-lock.json'),'utf8'));
   assert.equal(rootLock.name,pkg.name);
   assert.equal(rootLock.version,pkg.version);
   assert.equal(rootLock.packages[''].name,pkg.name);
   assert.equal(rootLock.packages[''].version,pkg.version);
   assert.equal(themeLock.name,themePkg.name);
   assert.equal(themeLock.version,themePkg.version);
   assert.deepEqual(Object.fromEntries(Object.entries(rootLock.packages).filter(([key])=>key!=='')),
    Object.fromEntries(Object.entries(rootLockBefore.packages).filter(([key])=>key!=='')));
   assert.deepEqual(Object.fromEntries(Object.entries(themeLock.packages).filter(([key])=>key!=='')),
    Object.fromEntries(Object.entries(themeLockBefore.packages).filter(([key])=>key!=='')));
   await rm(join(temporary,'node_modules'),{recursive:true,force:true});
   await symlink(join(sourceRoot,'node_modules'),join(temporary,'node_modules'),'dir');
   const tests=spawnSync(process.execPath,['scripts/run-project-tests.mjs'],{
    cwd:temporary,encoding:'utf8',timeout:120000
   });
   assert.equal(tests.status,0,(tests.stdout||'')+(tests.stderr||''));
   assert.match(tests.stdout,/Running common \+ distribution test suite/);
   t.diagnostic(`${tenant} standalone common + distribution test command passed`);
   const checked=await validateDistributionProject(temporary);
   assert.deepEqual(checked.l3.issues,[]);
   assert.equal(checked.tenant,tenant);
   const invalid=simulateProvisioning(identity.source,[tenant,'external-tenant']);
   assert.ok(invalid.issues.some(issue=>issue.ruleId==='INV-02'));
   assert.equal(invalid.tenants.size,0);
  }finally{await rm(temporary,{recursive:true,force:true});}
 }
});

test('identity remapping refuses the tracked source and symlink aliases before mutation',async()=>{
 const sourceRoot=fileURLToPath(new URL('../..',import.meta.url));
 const before=await loadReferenceSource(sourceRoot);
 const manifest=await readFile(join(sourceRoot,'manifests/site-foundation.json'));
 const temporary=await mkdtemp(join(tmpdir(),'aem-g6-b source-alias '));
 try{
  await assert.rejects(materializeIdentity(sourceRoot,{templateId:'new-template',tenantId:'new-tenant'}),/tracked Reference Project/);
  const alias=join(temporary,'reference-alias');
  await symlink(sourceRoot,alias,'dir');
  await assert.rejects(materializeIdentity(alias,{templateId:'new-template',tenantId:'new-tenant'}),/tracked Reference Project/);
  assert.equal(graphDigest(await loadReferenceSource(sourceRoot)),graphDigest(before));
  assert.deepEqual(await readFile(join(sourceRoot,'manifests/site-foundation.json')),manifest);
 }finally{await rm(temporary,{recursive:true,force:true});}
});

test('XML locator ordinal selects the right duplicate property across mixed quote styles',async()=>{
 const temporary=await mkdtemp(join(tmpdir(),'aem-g6-b xml-ordinal '));
 try{
  const source='fixture.xml';
  const first='/content/reference-site/first',second='/content/reference-site/second';
  const original=`<jcr:root xmlns:jcr="http://www.jcp.org/jcr/1.0" xmlns:cq="http://www.day.com/jcr/cq/1.0" jcr:primaryType="nt:unstructured"><first jcr:primaryType="nt:unstructured" cq:link='/content/reference-site/en/home'/><second jcr:primaryType="nt:unstructured" cq:link="/content/reference-site/en/home"/></jcr:root>`;
  await writeFile(join(temporary,source),original);
  const graph={nodes:new Map([
   ['/content/reference-site',{source}],
   [first,{source}],
   [second,{source}]
  ])};
  await setXmlReference(temporary,graph,{kind:'node',path:first,property:'cq:link',index:null},
   '/content/reference-site/en/home','/content/client-b/fr/welcome',
   parseProperty('/content/reference-site/en/home','cq:link'));
  const updated=await readFile(join(temporary,source),'utf8');
  assert.match(updated,/cq:link='\/content\/client-b\/fr\/welcome'/);
  assert.match(updated,/cq:link="\/content\/reference-site\/en\/home"/);
 }finally{await rm(temporary,{recursive:true,force:true});}
});

test('identity remapping preflights physical root and home-slug collisions before mutation',async()=>{
 const sourceRoot=fileURLToPath(new URL('../..',import.meta.url));
 for(const collision of ['root','slug']){
  const temporary=await mkdtemp(join(tmpdir(),'aem-g6-b collision '));
  try{
   await cp(sourceRoot,temporary,{recursive:true,filter:path=>!path.includes('/node_modules/')&&!path.includes('/dist/')&&!path.includes('/.git/')});
   await materializeProfile(temporary,parsePackageSelection(['--language','en-fr','--profile','starter']));
   const identity=collision==='root'
    ? {templateId:'collision-template',tenantId:'client-b'}
    : {templateId:'slug-template',tenantId:'reference-site',homeSlugs:{en:'home',fr:'bienvenue'}};
   const target=collision==='root'
    ? join(temporary,'site/src/main/content/jcr_root/conf/client-b')
    : join(temporary,'site/src/main/content/jcr_root/content/reference-site/fr/bienvenue');
   await mkdir(target,{recursive:true});
   const before=await loadReferenceSource(temporary);
   const manifest=await readFile(join(temporary,'manifests/site-foundation.json'));
   const pkg=await readFile(join(temporary,'package.json'));
   await assert.rejects(materializeIdentity(temporary,identity),collision==='root'?/Tenant target collision/:/Home slug collision/);
   assert.equal(graphDigest(await loadReferenceSource(temporary)),graphDigest(before));
   assert.deepEqual(await readFile(join(temporary,'manifests/site-foundation.json')),manifest);
   assert.deepEqual(await readFile(join(temporary,'package.json')),pkg);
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
 assert.deepEqual(normalizeIdentity({templateId:'alpha',tenantId:'bravo',homeSlugs:{en:'accueil',fr:'accueil'}}).homeSlugs,{en:'accueil',fr:'accueil'});
 assert.throws(()=>normalizeIdentity({templateId:'alpha',tenantId:'bravo',defaultLanguage:'fr',homeSlugs:{en:'about',fr:'bienvenue'}}),/reserved|collides/);
 assert.equal(normalizeIdentity({templateId:'alpha',tenantId:'bravo',groupId:'com.example.alpha'},'reference-site').groupId,'com.example.alpha');
 assert.throws(()=>normalizeIdentity({templateId:'alpha',tenantId:'bravo',defaultLanguage:'en'},'reference-site',{localization:{languages:[{id:'fr'}],defaultLanguage:'fr'}}),/absent/);
});
