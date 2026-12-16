import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateContracts } from '../../scripts/validation/contracts.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const catalog='manifests/component-catalog.json';
const jcr='site/src/main/content/jcr_root/';
const policy=jcr+'conf/reference-site/settings/wcm/policies/.content.xml';
const mappings=jcr+'conf/reference-site/settings/wcm/templates/article-page/policies/.content.xml';
const home=jcr+'content/reference-site/en/home/.content.xml';
const header=jcr+'content/experience-fragments/reference-site/en/header/master/.content.xml';
const footer=jcr+'content/experience-fragments/reference-site/en/footer/master/.content.xml';
const config=jcr+'conf/reference-site/_sling_configs/.content.xml';
async function fixture(t,change){
 const dir=await mkdtemp(join(tmpdir(),'navigation-contract-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 for(const part of ['manifests','site'])await cp(join(root,part),join(dir,part),{recursive:true});
 await change(dir);return validateContracts(dir);
}
async function edit(p,file,fn){const path=join(p,file),before=await readFile(path,'utf8'),after=fn(before);assert.notEqual(after,before);await writeFile(path,after)}
const change=(id,fn)=>s=>{const j=JSON.parse(s);fn(j.items.find(c=>c.identity.id===id));return JSON.stringify(j)};
const fails=issues=>issues.some(i=>i.ruleId==='SF-L2-COMPONENT-010');
const inject=(p,markup)=>edit(p,home,s=>s.replace('</section>',markup+'</section>'));
const comp=(name,rt,attrs='')=>'<'+name+' jcr:primaryType="nt:unstructured" sling:resourceType="core/wcm/components/'+rt+'" '+attrs+'/>';
test('navigation source baseline and policies pass',async()=>assert.deepEqual(await validateContracts(),[]));
test('detailed conditional TOC contract required',async t=>{
 const issues=await fixture(t,p=>edit(p,catalog,change('table-of-contents',c=>delete c.theme)));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-COMPONENT-001'));
});
const policyMutations=[
 ['navigation shared root prohibited','jcr:title="navigation default"','jcr:title="navigation default" navigationRoot="/content/reference-site/en"'],
 ['navigation root excluded by default','structureStart="{Long}1"','structureStart="{Long}0"'],
 ['navigation finite depth 2','structureDepth="{Long}2"','structureDepth="{Long}3"'],
 ['navigation collect all off','collectAllPages="{Boolean}false"','collectAllPages="{Boolean}true"'],
 ['language navigation tenant-root policy','navigationRoot="/content/reference-site"','navigationRoot="/content/reference-site/en"'],
 ['breadcrumb start level 2','startLevel="{Long}2"','startLevel="{Long}0"'],
 ['breadcrumb hide current false','hideCurrent="{Boolean}false"','hideCurrent="{Boolean}true"'],
 ['breadcrumb show hidden false','showHidden="{Boolean}false"','showHidden="{Boolean}true"'],
 ['TOC start configurable','restrictStartLevel="norestriction"','restrictStartLevel="h2"'],
 ['TOC stop configurable','restrictStopLevel="norestriction"','restrictStopLevel="h3"'],
 ['TOC native chrome exclusions','ignoreClasses="{String}[cmp-experiencefragment--header,cmp-experiencefragment--footer]"','ignoreClasses="{String}[cmp-experiencefragment--header]"'],
 ['TOC fake design default prohibited','restrictListType="norestriction"','restrictListType="norestriction" startLevel="h2"'],
 ['Breadcrumb v2 CSS required',',core.wcm.components.breadcrumb.v2',''],
 ['Breadcrumb must not invent v3 category','core.wcm.components.breadcrumb.v2]','core.wcm.components.breadcrumb.v3]']
];
for(const [label,before,after] of policyMutations)test(label,async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace(before,after))))));
test('missing TOC contextual mapping rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,mappings,s=>s.replace('cq:policy="core/wcm/components/tableofcontents/v1/tableofcontents/default"','')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-MAPPING-001'));
});
test('role labels in existing shell are distinct',async t=>assert.ok(fails(await fixture(t,p=>edit(p,footer,s=>s.replace('accessibilityLabel="Footer navigation"','accessibilityLabel="Main navigation"'))))));
test('shell navigation localized root required',async t=>assert.ok(fails(await fixture(t,p=>edit(p,header,s=>s.replace('navigationRoot="/content/reference-site/en"','navigationRoot="/content/reference-site/fr"'))))));
test('native navigation and breadcrumb authored source valid',async t=>assert.deepEqual(await fixture(t,p=>inject(p,comp('nav-test','navigation/v2/navigation','navigationRoot="/content/reference-site/en" structureDepth="{Long}3" structureStart="{Long}1" collectAllPages="{Boolean}false" accessibilityLabel="Local sections"')+comp('lang-test','languagenavigation/v2/languagenavigation','navigationRoot="/content/reference-site" structureDepth="{Long}1" accessibilityLabel="Languages"')+comp('bc-test','breadcrumb/v3/breadcrumb','startLevel="{Long}2" showHidden="{Boolean}false" hideCurrent="{Boolean}false"'))),[]));
for(const [label,rt,attrs] of [
 ['navigation root cannot be tenant itself','navigation/v2/navigation','navigationRoot="/content/reference-site"'],
 ['navigation cannot use deprecated skip root','navigation/v2/navigation','navigationRoot="/content/reference-site/en" skipNavigationRoot="{Boolean}true"'],
 ['navigation root must be scalar local','navigation/v2/navigation','navigationRoot="/content/other/en"'],
 ['navigation depth must be typed Long','navigation/v2/navigation','navigationRoot="/content/reference-site/en" structureDepth="2"'],
 ['language switcher depth 2 not supported for simple profile','languagenavigation/v2/languagenavigation','navigationRoot="/content/reference-site" structureDepth="{Long}2"'],
 ['breadcrumb global level prohibited','breadcrumb/v3/breadcrumb','startLevel="{Long}0"'],
 ['breadcrumb does not use navigationRoot','breadcrumb/v3/breadcrumb','navigationRoot="/content/reference-site/en"']
])test(label,async t=>assert.ok(fails(await fixture(t,p=>inject(p,comp('nav-test',rt,attrs))))));
test('TOC activation remains platform-deferred F01',async t=>assert.ok(fails(await fixture(t,p=>edit(p,catalog,change('table-of-contents',c=>{c.configuration.find(x=>x.id==='table-of-contents.filter-enabled').state='implemented'}))))));
test('TOC cannot certify runtime from source',async t=>assert.ok(fails(await fixture(t,p=>edit(p,catalog,change('table-of-contents',c=>{c.validation.state='implemented'}))))));
test('TOC OSGi configuration not provisioned',async t=>assert.ok(fails(await fixture(t,p=>edit(p,config,s=>s.replace('</jcr:root>','<com.adobe.cq.wcm.core.components.internal.servlets.TableOfContentsFilter jcr:primaryType="nt:unstructured" enabled="{Boolean}true"/></jcr:root>'))))));
test('operational TOC instance forbidden in baseline',async t=>assert.ok(fails(await fixture(t,p=>inject(p,comp('toc-test','tableofcontents/v1/tableofcontents','startLevel="h2" stopLevel="h3" listType="bulleted"'))))));
