import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateContracts } from '../../scripts/validation/contracts.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const jcr='site/src/main/content/jcr_root/';
const page=(lang,path)=>jcr+'content/reference-site/'+lang+'/'+(path?path+'/':'')+'.content.xml';
const frag=(lang,path)=>jcr+'content/experience-fragments/reference-site/'+lang+'/'+path+'/.content.xml';
const enHome=page('en','home'),enAbout=page('en','about'),frAbout=page('fr','a-propos'),frHeader=frag('fr','header/master'),enShared=frag('en','shared/example/master'),frShared=frag('fr','shared/example/master');
async function fixture(t,change){
 const dir=await mkdtemp(join(tmpdir(),'starter-content-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 for(const part of ['manifests','site'])await cp(join(root,part),join(dir,part),{recursive:true});
 await change(dir);return validateContracts(dir);
}
async function edit(p,file,fn){const path=join(p,file),before=await readFile(path,'utf8'),after=fn(before);assert.notEqual(after,before);await writeFile(path,after)}
const fails=(issues,num)=>issues.some(i=>i.ruleId==='SF-L2-CONTENT-'+num);
const injectXf=target=>s=>s.replace('</root>','<nested-xf jcr:primaryType="nt:unstructured" sling:resourceType="core/wcm/components/experiencefragment/v2/experiencefragment" fragmentVariationPath="'+target+'"/></root>');
test('localized Starter pages and 6 XF source contracts pass',async()=>assert.deepEqual(await validateContracts(),[]));
const cases=[
 ['language root must redirect to local distinct Home','001',page('en',''),'cq:redirectTarget="/content/reference-site/en/home"','cq:redirectTarget="/content/reference-site/fr/accueil"'],
 ['language root must retain configured locale','001',page('fr',''),'jcr:language="fr-CA"','jcr:language="en-CA"'],
 ['Hero CTA cannot point to other language even if target exists','001',enHome,'link="/content/reference-site/en/about"','link="/content/reference-site/fr/a-propos"'],
 ['FR header identity must not duplicate EN copy','001',frHeader,'jcr:title="Site de référence" type="h2"','jcr:title="Reference Site" type="h2"'],
 ['page metadata cannot be absent','002',enAbout,'jcr:description="Learn how editable pages, reusable content and a shared visual foundation work together."',''],
 ['About uses native content template','002',enAbout,'cq:template="/conf/reference-site/settings/wcm/templates/content-page"','cq:template="/conf/reference-site/settings/wcm/templates/article-page"'],
 ['About heading must be H1','002',enAbout,'type="h1"','type="h2"'],
 ['About breadcrumb remains at language level','002',enAbout,'startLevel="{Long}2"','startLevel="{Long}1"'],
 ['explicit Shared XF must be language-local','001',frAbout,'fragmentVariationPath="/content/experience-fragments/reference-site/fr/shared/example/master"','fragmentVariationPath="/content/experience-fragments/reference-site/en/shared/example/master"'],
 ['Shared XF master requires generic XF template','003',frShared,'cq:template="/conf/reference-site/settings/wcm/templates/experience-fragments-content"','cq:template="/conf/reference-site/settings/wcm/templates/experience-fragments-header"'],
 ['Shared XF master must remain web variation','003',enShared,'cq:xfMasterVariation="{Boolean}true"','cq:xfMasterVariation="{Boolean}false"']
];
for(const [label,rule,path,before,after] of cases)test(label,async t=>assert.ok(fails(await fixture(t,p=>edit(p,path,s=>s.replace(before,after))),rule)));
test('missing localized About is detected',async t=>assert.ok(fails(await fixture(t,p=>rm(join(p,frAbout))), '002')));
test('missing localized Shared XF master is detected',async t=>assert.ok(fails(await fixture(t,p=>rm(join(p,frShared))), '003')));
test('nested structural Header XF rejected',async t=>assert.ok(fails(await fixture(t,p=>edit(p,enShared,injectXf('/content/experience-fragments/reference-site/en/header/master'))),'004')));
test('explicit self-referencing Shared XF detected',async t=>assert.ok(fails(await fixture(t,p=>edit(p,enShared,injectXf('/content/experience-fragments/reference-site/en/shared/example/master'))),'004')));
test('cross-language nesting and multi-variation cycle rejected',async t=>{
 const issues=await fixture(t,async p=>{
  await edit(p,enShared,injectXf('/content/experience-fragments/reference-site/fr/shared/example/master'));
  await edit(p,frShared,injectXf('/content/experience-fragments/reference-site/en/shared/example/master'));
 });
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-CONTENT-004'&&i.message.includes('Circular')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-CONTENT-004'&&i.message.includes('same language')));
});
