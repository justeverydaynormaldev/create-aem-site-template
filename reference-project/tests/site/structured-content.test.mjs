import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readRepositoryModel } from '../../scripts/validation/repository-model.mjs';
import { validateContracts } from '../../scripts/validation/contracts.mjs';
import { contentModelFingerprint, validateStructuredContent } from '../../scripts/validation/structured-content.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const jcr='site/src/main/content/jcr_root/';
const modelPath='/conf/reference-site/settings/dam/cfm/models/content-item';
const modelFile=jcr+modelPath.slice(1)+'/.content.xml';
const dam=jcr+'content/dam/reference-site/';
const cf=(l,n)=>dam+'fragments/'+l+'/examples/'+n+'/.content.xml';
const policy=dam+'fragments/en/examples/.content.xml';
const en=cf('en','create'),fr=cf('fr','create');
const modelCatalog='manifests/content-model-catalog.json';
const about=l=>jcr+'content/reference-site/'+l+'/'+(l==='en'?'about':'a-propos')+'/.content.xml';
const fail=(issues,...rules)=>issues.some(i=>rules.includes(i.ruleId));
async function fixture(t,change){
 const dir=await mkdtemp(join(tmpdir(),'structured-content-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 for(const part of ['manifests','site'])await cp(join(root,part),join(dir,part),{recursive:true});
 await change(dir);return validateContracts(dir);
}
async function edit(p,file,from,to){
 const path=join(p,file),before=await readFile(path,'utf8'),after=typeof from==='function'?from(before):before.replace(from,to);
 assert.notEqual(after,before);await writeFile(path,after);
}
test('real native model, folder policy and localized fragments pass',async()=>assert.deepEqual(await validateContracts(),[]));
const cases=[
 ['model must be enabled','SF-L2-CF-001',modelFile,'status="enabled"','status="disabled"'],
 ['scaffolding reference stays tenant-local','SF-L2-CF-001',modelFile,'/conf/reference-site/settings/dam/cfm/models/content-item/jcr:content/model','/conf/other/settings/dam/cfm/models/content-item/jcr:content/model'],
 ['model label change changes fingerprint','SF-L2-CF-001',modelFile,'jcr:title="Content Item"','jcr:title="Editorial Item"'],
 ['native editor type scoped to model','SF-L2-NATIVE-001',about('en'),'core/wcm/components/title/v3/title','granite/ui/components/coral/foundation/form/textfield'],
 ['stable title name','SF-L2-CF-002',modelFile,'name="title"','name="headline"'],
 ['title remains required','SF-L2-CF-002',modelFile,'required="on"','required="false"'],
 ['localized title translatable','SF-L2-CF-002',modelFile,'translatable="true"','translatable="false"'],
 ['plain text default MIME remains plain','SF-L2-CF-002',modelFile,'default-mime-type="text/plain"','default-mime-type="text/html"'],
 ['image picker stays tenant-local','SF-L2-CF-002',modelFile,'rootPath="/content/dam/reference-site"','rootPath="/content/dam"'],
 ['image data type must be reference','SF-L2-CF-002',modelFile,'valueType="string/reference"','valueType="string"'],
 ['Allowed Model points to exact model','SF-L2-CF-003',policy,'policy-cfm-allowedModelsByPaths="['+modelPath+']"','policy-cfm-allowedModelsByPaths="[/conf/other/settings/dam/cfm/models/content-item]"'],
 ['DAM root config binding required','SF-L2-CF-003',dam+'.content.xml','cq:conf="/conf/reference-site"',''],
 ['fragment model must be local','SF-L2-CF-004',en,'cq:model="'+modelPath+'"','cq:model="/conf/other/settings/dam/cfm/models/content-item"'],
 ['fragment parent is explicit','SF-L2-CF-004',en,'cq:parentPath="/content/dam/reference-site/fragments/en/examples"','cq:parentPath="/content/dam/reference-site/fragments/fr/examples"'],
 ['fragment has required title','SF-L2-CF-004',en,' title="Create"',''],
 ['summary content type stays plain','SF-L2-CF-004',en,'summary_x0040_ContentType="text/plain"','summary_x0040_ContentType="text/html"'],
 ['body content type stays rich','SF-L2-CF-004',en,'body_x0040_ContentType="text/html"','body_x0040_ContentType="text/plain"'],
 ['metadata language is localized','SF-L2-CF-004',fr,'dc:language="{String}[fr-CA]"','dc:language="{String}[en-CA]"'],
 ['no fixed UUID in fragment','SF-L2-CF-004',en,'jcr:primaryType="dam:Asset"','jcr:primaryType="dam:Asset" jcr:uuid="12345678-1234-1234-1234-123456789abc"'],
 ['single-value optional image','SF-L2-CF-004',en,'image="/content/dam/reference-site/images/shared/hero.jpg"','image="[/content/dam/reference-site/images/shared/hero.jpg]"'],
 ['image target cannot be PDF','SF-L2-CF-005',en,'images/shared/hero.jpg','documents/en/sample.pdf'],
 ['image target cannot cross tenant','SF-L2-CF-005',en,'/content/dam/reference-site/images/shared/hero.jpg','/content/dam/other/images/shared/hero.jpg'],
 ['link cannot cross language','SF-L2-CF-005',en,'link="/content/reference-site/en/about"','link="/content/reference-site/fr/a-propos"'],
 ['link must resolve','SF-L2-CF-005',fr,'link="/content/reference-site/fr/a-propos"','link="/content/reference-site/fr/nonexistent"'],
 ['link cannot use javascript','SF-L2-CF-005',fr,'link="/content/reference-site/fr/a-propos"','link="javascript:alert(1)"']
];
for(const [label,rule,file,from,to] of cases)test(label,async t=>assert.ok(fail(await fixture(t,p=>edit(p,file,from,to)),rule),rule));
test('missing fragment flagged even without binary dependency',async t=>assert.ok(fail(await fixture(t,p=>rm(join(p,fr))),'SF-L2-CF-004')));
test('false contentFragment does not evade media inventory',async t=>assert.ok(fail(await fixture(t,p=>edit(p,en,'contentFragment="{Boolean}true"','contentFragment="{Boolean}false"')),'SF-L1-ASSET-001')));
test('manifest references must enumerate actual fragment inventory',async t=>assert.ok(fail(await fixture(t,p=>edit(p,modelCatalog,s=>{let j=JSON.parse(s);j.items[0].references.fragments.pop();return JSON.stringify(j)})),'SF-L2-CF-001')));
test('model fields cannot drift from the actual approved field contract',async t=>assert.ok(fail(await fixture(t,p=>edit(p,modelCatalog,s=>{let j=JSON.parse(s);j.items[0].fields[0].required=false;return JSON.stringify(j)})),'SF-L2-CF-002')));
test('optional reference field may be omitted from individual fragment',async t=>assert.deepEqual(await fixture(t,p=>edit(p,en,' link="/content/reference-site/en/about"','')),[]));
const showcase=(lang,fragmentLang=lang,listLang=lang)=>'<cf-example jcr:primaryType="nt:unstructured" sling:resourceType="core/wcm/components/contentfragment/v1/contentfragment" fragmentPath="/content/dam/reference-site/fragments/'+fragmentLang+'/examples/create" variationName="master" displayMode="multi" elementNames="[title,summary,body]"/><cf-list-example jcr:primaryType="nt:unstructured" sling:resourceType="core/wcm/components/contentfragmentlist/v2/contentfragmentlist" modelPath="'+modelPath+'" parentPath="/content/dam/reference-site/fragments/'+listLang+'/examples" elementNames="[title,summary]" maxItems="{Long}12" orderBy="jcr:content/data/master/title" sortOrder="asc"/>';
const inject=(p,lang,markup)=>edit(p,about(lang),'</main>',markup+'</main>');
test('native CF and CF List examples resolve on actual localized model and assets',async t=>assert.deepEqual(await fixture(t,async p=>{await inject(p,'en',showcase('en'));await inject(p,'fr',showcase('fr'))}),[]));
test('CF reference scenario cannot query another locale',async t=>assert.ok(fail(await fixture(t,p=>inject(p,'en',showcase('en','fr','en'))),'SF-L2-CF-005')));
test('CF List reference scenario cannot query another locale',async t=>assert.ok(fail(await fixture(t,p=>inject(p,'fr',showcase('fr','fr','en'))),'SF-L2-CF-005')));
test('other native authored instances may select Compose, different fields and limit',async t=>assert.deepEqual(await fixture(t,p=>inject(p,'en',showcase('en').replace('cf-example','cf-other').replace('examples/create','examples/compose').replace('elementNames="[title,summary,body]"','elementNames="[title,body]"').replace('cf-list-example','cf-list-other').replace('maxItems="{Long}12"','maxItems="{Long}7"'))),[]));
test('CF List title sort and limit verified against actual model',async t=>assert.ok(fail(await fixture(t,p=>inject(p,'en',showcase('en').replace('maxItems="{Long}12"','maxItems="{Long}10"'))),'SF-L2-CF-005')));
async function graph(){
 const load=async name=>JSON.parse(await readFile(join(root,'manifests',name+'.json'),'utf8'));
 const [site,models,assets,components]=await Promise.all(['site-foundation','content-model-catalog','asset-catalog','component-catalog'].map(load));
 const {nodes,issues}=await readRepositoryModel(root,site.allowedScopes,site.implementedScopes);
 assert.deepEqual(issues,[]);
 return {site,models,assets,nodes,types:new Map(components.items.map(c=>[c.identity.id,c.native.resourceType]))};
}
test('fingerprint stable for property ordering but changes for field order',async()=>{
 const {nodes,models}=await graph(),expected=models.items[0].fingerprint;
 const m=nodes.get(modelPath);
 m.properties=Object.fromEntries(Object.entries(m.properties).reverse());
 assert.equal(contentModelFingerprint(nodes,modelPath,'reference-site'),expected);
 nodes.get(modelPath+'/jcr:content/model/cq:dialog/content/items').inlineChildren.reverse();
 assert.notEqual(contentModelFingerprint(nodes,modelPath,'reference-site'),expected);
});
test('fingerprint survives exact tenant identity substitution',async()=>{
 const {nodes,models}=await graph(),mapped=new Map();
 for(const [p,n] of nodes){
  if(p!==modelPath&&!p.startsWith(modelPath+'/'))continue;
  const newPath=p.replace('/conf/reference-site/','/conf/alpha/');
  const copy=structuredClone(n);copy.path=newPath;
  for(const k of ['cq:scaffolding','rootPath'])if(copy.properties[k])copy.properties[k].value=copy.properties[k].value.replace('/reference-site','/alpha');
  mapped.set(newPath,copy);
 }
 assert.equal(contentModelFingerprint(mapped,modelPath.replace('/reference-site/','/alpha/'),'alpha'),models.items[0].fingerprint);
});
test('isolated Essential selection preserves CF capability without model or allowed path references',async()=>{
 const {site,models,assets,nodes,types}=await graph();
 site.contentProfile='essential';models.items=[];
 for(const p of [...nodes.keys()])if(p===modelPath||p.startsWith(modelPath+'/')||p.startsWith('/content/dam/reference-site/fragments/en')||p.startsWith('/content/dam/reference-site/fragments/fr'))nodes.delete(p);
 const issues=[];
 validateStructuredContent(site,models,assets,nodes,types,(ruleId,source,message)=>issues.push({ruleId,source,message}));
 assert.deepEqual(issues,[]);
});
