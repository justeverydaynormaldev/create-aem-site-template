import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readdir,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,sep} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import AdmZip from 'adm-zip';
import Ajv from 'ajv';
import {under} from '../../scripts/validation/repository-model.mjs';
import {loadReferenceSource,buildReferenceInventory} from '../../scripts/validation/reference-inventory.mjs';
import {validateContractGraph} from '../../scripts/validation/contracts.mjs';
import {validateAssets} from '../../scripts/validation/assets.mjs';
import {assertArchiveParity,readArchiveEntries} from '../../scripts/package-archive.mjs';
import {packageOutputDirectory,parsePackageSelection} from '../../scripts/package-selection.mjs';
import {buildProfileFixture} from '../fixtures/profile-graph.mjs';
import {graphDigest,simulateProvisioning} from '../../scripts/validation/provisioning-simulation.mjs';
import {countPackageCensus} from '../../scripts/package-census.mjs';
import {resolvePackageProvenance} from '../../scripts/package-provenance.mjs';

const source=await loadReferenceSource();
assert.deepEqual(source.issues,[]);
const before=graphDigest(source);
const id='reference-site',content='/content/'+id,xf='/content/experience-fragments/'+id,dam='/content/dam/'+id,conf='/conf/'+id;
const localePaths={en:{home:'home',about:'about'},fr:{home:'accueil',about:'a-propos'}};
const siteOf=g=>g.manifests['site-foundation'];
const value=(g,p,k)=>g.nodes.get(p)?.properties[k]?.value;
const ajv=new Ajv({allErrors:true,strict:true});
const schemas=Object.fromEntries(await Promise.all(Object.keys(source.manifests).map(async name=>[name,ajv.compile(JSON.parse(await readFile(new URL('../../manifests/schemas/'+name+'.schema.json',import.meta.url),'utf8')))])));

// Oracles finis du contrat SF4.1–6/SF6.3 : nombres attendus explicites,
// indépendants des opérations de fixture. Pas de générateur de profil.
// [langues, profil, Showcase, pages éditoriales, 404, XF master, médias, CF, modèles, pages Showcase]
const cases=[
 ['en','essential',false,1,1,2,1,0,0,0],
 ['fr','essential',false,1,1,2,1,0,0,0],
 ['en-fr','essential',false,2,2,4,1,0,0,0],
 ['en','starter',false,2,1,3,4,2,1,0],
 ['fr','starter',false,2,1,3,4,2,1,0],
 ['en-fr','starter',false,4,2,6,5,4,1,0],
 ['en','starter',true,2,1,3,4,2,1,12],
 ['fr','starter',true,2,1,3,4,2,1,12],
 ['en-fr','starter',true,4,2,6,5,4,1,24]
];

const fixture=(language,profile,includeShowcase)=>buildProfileFixture(source,language,profile,includeShowcase);

test('package CLI accepts exactly the supported profile selections and isolates non-default output',()=>{
 const outputRoot=join(tmpdir(),'reference-project');
 const selections=[];
 for(const language of ['en','fr','en-fr'])for(const profile of ['essential','starter']){
  const selection=parsePackageSelection(['--language',language,'--profile',profile]);
  assert.equal(selection.language,language);
  assert.equal(selection.profile,profile);
  assert.equal(selection.includeShowcase,false);
  selections.push(selection);
  if(profile==='starter'){
   const withShowcase=parsePackageSelection(['--language',language,'--profile',profile,'--showcase']);
   assert.equal(withShowcase.includeShowcase,true);
   selections.push(withShowcase);
  }
 }
 assert.equal(selections.length,9);
 const outputs=selections.map(selection=>packageOutputDirectory(outputRoot,selection));
 assert.equal(new Set(outputs).size,9);
 for(const [index,selection] of selections.entries()){
  if(selection.key==='starter-en-fr')assert.equal(outputs[index],join(outputRoot,'dist'));
  else assert.ok(outputs[index].startsWith(join(outputRoot,'dist','profiles')+sep));
 }
});

test('package archive validation rejects traversal, duplicates, and symlinks',()=>{
 const entry=(entryName,attr=0,size=7)=>({entryName,attr,isDirectory:false,header:{size},getData:()=>Buffer.from('fixture')});
 const archive=entries=>({getEntries:()=>entries});
 assert.throws(()=>readArchiveEntries(archive([entry('jcr_root/../outside')])),/Unsafe archive path/);
 assert.throws(()=>readArchiveEntries(archive([entry('jcr_root/item'),entry('jcr_root/item')])),/Duplicate archive path/);
 assert.throws(()=>readArchiveEntries(archive([entry('jcr_root/link',(0o120777<<16))])),/Symlink/);
 assert.throws(()=>readArchiveEntries(archive([entry('jcr_root\\item')])),/Unsafe archive path/);
 assert.throws(()=>readArchiveEntries(archive([entry('jcr_root//item')])),/Unsafe archive path/);
 assert.throws(()=>readArchiveEntries(archive([entry('jcr_root/large',0,128*1024*1024+1)])),/size limit/);
 assert.throws(()=>readArchiveEntries(archive(Array.from({length:10001},(_,index)=>entry(`item-${index}`)))),/too many entries/);
 assert.deepEqual([...readArchiveEntries(archive([entry('jcr_root/item')])).keys()],['jcr_root/item']);
});

test('package archive validation rejects tampered content against the staging oracle',()=>{
 const zip=new AdmZip();
 zip.addFile('jcr_root/item',Buffer.from('tampered'));
 const actual=readArchiveEntries(zip);
 const expected=new Map([['jcr_root/item',Buffer.from('expected')]]);
 assert.throws(()=>assertArchiveParity(actual,expected,'FileVault payload parity'),assert.AssertionError);
});

test('package CLI rejects invalid arguments and Essential + Showcase before staging',async()=>{
 const temporary=await mkdtemp(join(tmpdir(),'package-selection-preflight-'));
 try{
  for(const [args,message] of [
   [['--language','xx'],'Unsupported language selection'],
   [['--profile','unknown'],'Unsupported content profile'],
   [['--language','en','--profile','essential','--showcase'],'Essential + Showcase is unsupported'],
   [['--language','fr','--profile','essential','--showcase'],'Essential + Showcase is unsupported'],
   [['--language','en-fr','--profile','essential','--showcase'],'Essential + Showcase is unsupported'],
   [['--language','en','--language','fr'],'Duplicate argument'],
   [['--showcase','--showcase'],'Duplicate argument'],
   [['--language'],'Missing value for --language'],
   [['--unknown'],'Unknown argument']
  ]){
   const result=spawnSync(process.execPath,['scripts/build-package.mjs',...args],{
    cwd:fileURLToPath(new URL('../..',import.meta.url)),
    env:{...process.env,TMPDIR:temporary,NODE_DISABLE_COMPILE_CACHE:'1'},
    encoding:'utf8',
    timeout:10000
   });
   assert.notEqual(result.status,0,args.join(' '));
   assert.ok(result.stderr.includes(message),`Expected ${message} for ${args.join(' ')}; got ${result.stderr}`);
   assert.deepEqual(await readdir(temporary),[],args.join(' ')+' must fail before staging');
  }
 }finally{
  await rm(temporary,{recursive:true,force:true});
 }
});

test('package CLI rejects a mismatched source revision before staging',async(t)=>{
  const root=fileURLToPath(new URL('../..',import.meta.url));
  if(resolvePackageProvenance(root,{GITHUB_SHA:undefined}).source!=='git-verified'){
   t.skip('No verified Git checkout');
   return;
  }
  const temporary=await mkdtemp(join(tmpdir(),'package-revision-preflight-'));
  try{
   const result=spawnSync(process.execPath,['scripts/build-package.mjs'],{
    cwd:fileURLToPath(new URL('../..',import.meta.url)),
    env:{...process.env,TMPDIR:temporary,GITHUB_SHA:'not-the-checkout-revision'},
    encoding:'utf8',
    timeout:10000
   });
   assert.notEqual(result.status,0);
   assert.ok(result.stderr.includes('GITHUB_SHA must match the source checkout'));
   assert.deepEqual(await readdir(temporary),[]);
  }finally{
   await rm(temporary,{recursive:true,force:true});
  }
});

test('package provenance distinguishes verified Git, declared external and absent SHA',()=>{
 const root=fileURLToPath(new URL('../..',import.meta.url));
 const git=resolvePackageProvenance(root,{GITHUB_SHA:undefined});
 if(git.source==='git-verified'){
  assert.match(git.commit,/^[0-9a-f]{40}$/);
  assert.throws(()=>resolvePackageProvenance(root,{GITHUB_SHA:'not-a-real-sha'}),/GITHUB_SHA must match the source checkout/);
 }else{
  assert.equal(git.source,'none');
  assert.equal(git.commit,null);
 }
});

test('package provenance in a copy without Git is deterministic and never inferred',async()=>{
 const temporary=await mkdtemp(join(tmpdir(),'package-provenance-no-git-'));
 try{
  const provenance=resolvePackageProvenance(temporary,{GITHUB_SHA:'0123456789abcdef0123456789abcdef01234567'});
  assert.deepEqual(provenance,{commit:null,source:'declared-not-verified',declaredCommit:'0123456789abcdef0123456789abcdef01234567'});
  assert.deepEqual(resolvePackageProvenance(temporary,{GITHUB_SHA:'arbitrary'}),{commit:null,source:'none',declaredCommit:null});
 }finally{
  await rm(temporary,{recursive:true,force:true});
 }
});

for(const [language,profile,showcase,...expected] of cases){
 test('package census matches literal oracle: '+language+' '+profile+' showcase='+showcase,()=>{
  const g=fixture(language,profile,showcase);
  const site=siteOf(g),ids=language==='en-fr'?['en','fr']:[language];
  assert.deepEqual(countPackageCensus(g,site,ids),{
   editorialPages:expected[0],
   notFoundPages:expected[1],
   experienceFragmentMasters:expected[2],
   originalBinaries:expected[3],
   contentFragments:expected[4],
   contentFragmentModels:expected[5],
   showcasePages:expected[6]
  });
 });
}

function dependencyIssues(g){
 const site=siteOf(g),m=g.manifests;
 const schemaIssues=Object.entries(m).flatMap(([name,data])=>schemas[name](data)?[]:[{ruleId:'SF-L1-SCHEMA-001',source:name,message:ajv.errorsText(schemas[name].errors)}]);
 if(schemaIssues.length)return schemaIssues;
 return [
  ...validateAssets(site,m['asset-catalog'],g.nodes,g.binaries),
  ...validateContractGraph(site,g.nodes,m['component-catalog'],m['policy-catalog'],m['style-registry'],m['asset-catalog'],m['content-model-catalog']),
  ...buildReferenceInventory(site,m,g.nodes,g.binaries).issues
 ];
}
function census(g){
 const site=siteOf(g),t=site.tenant;
 const pages=[...g.nodes].filter(([p,n])=>under(p,t.contentRoot)&&n.primaryType==='cq:Page').map(([p])=>p);
 const ordinary=pages.filter(p=>p!==t.contentRoot&&!site.localization.languages.some(l=>p===t.contentRoot+'/'+l.id)&&!p.endsWith('/errors')&&!p.endsWith('/errors/404')&&!p.includes('/showcase'));
 const variations=[...g.nodes].filter(([p,n])=>under(p,t.xfRoot)&&n.primaryType==='cq:Page'&&value(g,p+'/jcr:content','cq:xfMasterVariation')===true);
 const fragments=[...g.nodes].filter(([p,n])=>under(p,t.damRoot)&&n.primaryType==='dam:Asset'&&value(g,p+'/jcr:content','contentFragment')===true);
 const models=[...g.nodes].filter(([p,n])=>under(p,t.configRoot+'/settings/dam/cfm/models')&&n.primaryType==='cq:Template');
 return [ordinary.length,pages.filter(p=>p.endsWith('/errors/404')).length,variations.length,g.binaries.size,fragments.length,models.length,pages.filter(p=>p.includes('/showcase')).length];
}
function checkDependencies(g,expected,language,profile,showcase){
 const site=siteOf(g),t=site.tenant,m=g.manifests;
 const ids=language==='en-fr'?['en','fr']:[language];
 assert.deepEqual(site.localization.languages.map(l=>l.id),ids);
 assert.equal(site.localization.defaultLanguage,ids[0]);
 assert.equal(site.localization.profile,ids.length===1?'unilingual':'multilingual');
 assert.equal(site.localization.msmEnabled,false);
 assert.deepEqual(site.localization.languages.map(l=>[l.locale,l.homeSlug]),ids.map(l=>[l+'-CA',localePaths[l].home]));
 assert.equal(site.contentProfile,profile);assert.equal(site.includeShowcase,showcase);
 assert.equal(site.showcase.contentMode,'distribution');
 assert.deepEqual(dependencyIssues(g),[]);
 assert.deepEqual(census(g),expected);
 // Capacités techniques préservées même sans contenu d'exemple.
 assert.equal(site.templateTypes.length,3);assert.equal(site.templates.length,9);
 assert.deepEqual([m['component-catalog'].items.length,m['policy-catalog'].items.length,m['style-registry'].items.length],[27,29,17]);
 for(const name of ['component-catalog','policy-catalog','style-registry']){
  assert.deepEqual(m[name].items.map(x=>x.identity?.id??x.id),source.manifests[name].items.map(x=>x.identity?.id??x.id));
 }
 for(const l of ['en','fr'].filter(l=>!ids.includes(l)))for(const path of [t.contentRoot+'/'+l,t.xfRoot+'/'+l,t.damRoot+'/documents/'+l,t.damRoot+'/fragments/'+l]){
  assert.ok([...g.nodes.keys(),...g.binaries.keys()].every(p=>!under(p,path)),path);
 }
 for(const l of ids){
  const home=t.contentRoot+'/'+l+'/'+localePaths[l].home;
  assert.equal(value(g,home+'/jcr:content','cq:template'),t.configRoot+'/settings/wcm/templates/home-page');
  if(profile==='essential'){
   assert.ok(!g.nodes.has(t.contentRoot+'/'+l+'/'+localePaths[l].about));
   assert.ok(!g.nodes.has(t.xfRoot+'/'+l+'/shared'));
   assert.ok([...g.nodes.keys()].every(p=>!under(p,t.damRoot+'/documents')&&!under(p,t.damRoot+'/images')));
   const hero=home+'/jcr:content/root/main/hero';
   assert.equal(value(g,hero,'fileReference'),undefined);
   assert.equal(value(g,hero,'actionsEnabled'),false);
   assert.ok(!g.nodes.has(hero+'/actions'));
  }
 }
 assert.equal(graphDigest(source),before);
}
for(const [language,profile,showcase,...expected] of cases){
 test('INV-08 supported dependency fixture: '+language+' '+profile+' showcase='+showcase,()=>{
  checkDependencies(fixture(language,profile,showcase),expected,language,profile,showcase);
 });
}
for(const language of ['en','fr','en-fr']){
 test('INV-08 fail-fast: '+language+' Essential + Showcase',()=>{
  assert.throws(()=>fixture(language,'essential',true),/Essential \+ Showcase is unsupported/);
 });
}
// Couverture ciblée du remapping avec sélection différente de Batch B.
// L'intégralité de la matrice générée et packagée reste #8/#9.
for(const [language,profile,showcase] of [['fr','essential',false],['en','starter',true]]){
 test('INV-08 Alpha/Bravo: '+language+' '+profile,()=>{
  const g=fixture(language,profile,showcase),digest=graphDigest(g);
  const result=simulateProvisioning(g);
  assert.deepEqual(result.issues,[]);
  const expected=cases.find(c=>c[0]===language&&c[1]===profile&&c[2]===showcase).slice(3);
  for(const [tenant,target] of result.tenants){
   assert.equal(siteOf(target).tenant.id,tenant);
   checkDependencies(target,expected,language,profile,showcase);
  }
  assert.equal(result.tenants.size,2);assert.equal(graphDigest(g),digest);
 });
}

const detects=(g,id)=>{const issues=dependencyIssues(g);assert.ok(issues.some(i=>i.ruleId===id),JSON.stringify(issues.slice(0,4)));};
test('INV-08 rejects missing default shell binding after FR selection',()=>{
 const g=fixture('fr','starter',false);
 g.nodes.get(conf+'/settings/wcm/templates/home-page/structure/jcr:content/root/header').properties.fragmentVariationPath.value=xf+'/en/header/master';
 detects(g,'SF-L2-ANATOMY-001');detects(g,'SF-L2-SEMREF-002');
});
test('INV-08 rejects removed About reference in Essential',()=>{
 const g=fixture('en','essential',false),hero=g.nodes.get(content+'/en/home/jcr:content/root/main/hero');
 hero.properties.linkURL={type:'Undefined',multi:false,explicit:false,value:content+'/en/about'};
 detects(g,'SF-L2-SEMREF-002');
});
test('INV-08 rejects a retained language switcher in unilingual header',()=>{
 const g=fixture('fr','starter',false),p=xf+'/fr/header/master/jcr:content/root/languages';
 g.nodes.set(p,structuredClone(source.nodes.get(p)));
 detects(g,'SF-L2-COMPONENT-010');
});
test('INV-08 rejects missing selected PDF original even with its catalog entry',()=>{
 const g=fixture('fr','starter',true);
 g.binaries.delete(dam+'/documents/fr/sample.pdf/jcr:content/renditions/original');
 detects(g,'SF-L1-ASSET-001');
});
test('INV-08 rejects a stale Allowed Models binding in Essential',()=>{
 const g=fixture('en','essential',false),p=dam+'/fragments';
 g.nodes.get(p).properties['policy-cfm-allowedModelsByPaths']={type:'Undefined',multi:true,explicit:false,value:[conf+'/settings/dam/cfm/models/content-item']};
 detects(g,'SF-L2-CF-003');detects(g,'SF-L2-SEMREF-002');
});
test('INV-08 rejects leaked Showcase subtree in excluded distribution',()=>{
 const g=fixture('en-fr','starter',false),p=content+'/en/showcase';
 g.nodes.set(p,structuredClone(source.nodes.get(p)));
 detects(g,'SF-L2-SHOWCASE-001');
});
test('INV-08 rejects missing selected CF despite retained model and Showcase references',()=>{
 const g=fixture('en','starter',true),p=dam+'/fragments/en/examples/create';
 for(const path of g.nodes.keys())if(under(path,p))g.nodes.delete(path);
 detects(g,'SF-L2-CF-004');detects(g,'SF-L2-SEMREF-002');
});
