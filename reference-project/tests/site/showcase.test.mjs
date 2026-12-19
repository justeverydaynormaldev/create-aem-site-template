import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateContracts } from '../../scripts/validation/contracts.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const jcr='site/src/main/content/jcr_root/content/reference-site/';
const siteFile='manifests/site-foundation.json',catalog='manifests/component-catalog.json';
const page=(l,p='')=>jcr+l+'/showcase/'+(p?p+'/':'')+'.content.xml';
const has=(issues,rule)=>issues.some(i=>i.ruleId===rule);
async function fixture(t,change){
 const dir=await mkdtemp(join(tmpdir(),'showcase-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 for(const part of ['manifests','site'])await cp(join(root,part),join(dir,part),{recursive:true});
 await change(dir);return validateContracts(dir);
}
async function edit(p,file,from,to){
 const path=join(p,file),before=await readFile(path,'utf8'),after=typeof from==='function'?from(before):before.replace(from,to);
 assert.notEqual(after,before);await writeFile(path,after);
}
async function json(p,file,fn){await edit(p,file,s=>{const d=JSON.parse(s);fn(d);return JSON.stringify(d)})}
const load=async name=>JSON.parse(await readFile(join(root,'manifests',name+'.json'),'utf8'));
test('real source graph: bilingual Showcase, 27 catalog components, 9 templates, 54 scenarios and 24 pages',async()=>{
 const [site,components]=await Promise.all(['site-foundation','component-catalog'].map(load));
 assert.equal(site.includeShowcase,false);assert.equal(site.showcase.contentMode,'reference-source');
 assert.equal(site.showcase.pages.length*site.localization.languages.length,24);
 assert.equal(components.items.length,27);
 assert.equal(components.items.flatMap(c=>c.showcaseScenarios).length,54);
 assert.equal(components.items.filter(c=>c.showcaseScenarios.every(s=>s.mode==='conditional')).length,8);
 assert.equal(site.showcase.templateExamples.length,9);
 assert.deepEqual(await validateContracts(),[]);
});
test('Essential + Showcase is rejected before reading payload',async t=>{
 const issues=await fixture(t,async p=>{
  await json(p,siteFile,d=>{d.contentProfile='essential';d.includeShowcase=true;d.showcase.contentMode='distribution'});
  await rm(join(p,'site'),{recursive:true});
 });
 assert.equal(issues.length,1);assert.equal(issues[0].ruleId,'SF-L1-SHOWCASE-001');
 assert.match(issues[0].message,/Essential \+ Showcase is unsupported/);
});
test('Starter distribution excluded means no Showcase subtree',async t=>assert.deepEqual(await fixture(t,async p=>{
 await json(p,siteFile,d=>d.showcase.contentMode='distribution');
 for(const l of ['en','fr'])await rm(join(p,jcr+l+'/showcase'),{recursive:true});
}),[]));
test('Starter distribution explicitly included retains source examples',async t=>assert.deepEqual(await fixture(t,p=>json(p,siteFile,d=>{d.showcase.contentMode='distribution';d.includeShowcase=true})),[]));
test('excluded distribution rejects leaked source subtree',async t=>assert.ok(has(await fixture(t,p=>json(p,siteFile,d=>d.showcase.contentMode='distribution')),'SF-L2-SHOWCASE-001')));
test('reference source cannot masquerade as selected distribution',async t=>assert.ok(has(await fixture(t,p=>json(p,siteFile,d=>d.includeShowcase=true)),'SF-L1-SHOWCASE-001')));
const cases=[
 ['hidden subtree parent','SF-L2-SHOWCASE-001',page('en'),'hideInNav="{Boolean}true"','hideInNav="{Boolean}false"'],
 ['hidden child','SF-L2-SHOWCASE-001',page('fr','foundations'),'hideInNav="{Boolean}true"','hideInNav="{Boolean}false"'],
 ['noindex child','SF-L2-SHOWCASE-001',page('en','interactive'),'cq:robotsTags="[noindex]"','cq:robotsTags="[index]"'],
 ['no replication state','SF-L2-SHOWCASE-001',page('fr','forms'),'hideInNav="{Boolean}true"','cq:lastReplicationAction="Activate" hideInNav="{Boolean}true"'],
 ['expected template','SF-L2-SHOWCASE-001',page('en','templates/article'),'/templates/article-page','/templates/content-page'],
 ['no copy of shell','SF-L2-SHOWCASE-001',page('fr','foundations'),'</root>','<header jcr:primaryType="nt:unstructured" sling:resourceType="core/wcm/components/experiencefragment/v2/experiencefragment"/></root>'],
 ['single H1','SF-L2-SHOWCASE-001',page('en','foundations'),'jcr:title="A default heading" type="h2"','jcr:title="A default heading" type="h1"'],
 ['native scenario exists','SF-L2-SHOWCASE-002',page('en','content-media'),'<teaser-long ','<renamed-long '],
 ['cross-language Button','SF-L2-SHOWCASE-003',page('en','foundations'),'link="/content/reference-site/en/home"','link="/content/reference-site/fr/accueil"'],
 ['same-language PDF','SF-L2-SHOWCASE-003',page('en','content-media'),'documents/en/sample.pdf','documents/fr/sample.pdf'],
 ['ordinary content independent','SF-L2-SHOWCASE-003',jcr+'en/home/.content.xml','link="/content/reference-site/en/about"','link="/content/reference-site/en/showcase"'],
 ['localized XF example','SF-L2-SHOWCASE-003',page('fr','reusable-content'),'/fr/shared/example/master','/en/shared/example/master'],
 ['index links to family','SF-L2-SHOWCASE-003',page('en'),'linkURL="/content/reference-site/en/showcase/forms"','linkURL="/content/reference-site/en/showcase/navigation"'],
 ['native style intent','SF-L2-SHOWCASE-004',page('en','foundations'),'cq:styleIds="[100020001]"','cq:styleIds="[100020002]"'],
 ['decorative alt','SF-L2-SHOWCASE-004',page('fr','content-media'),'alt="" altValueFromDAM="{Boolean}false" isDecorative="{Boolean}true"','alt="Illustration" altValueFromDAM="{Boolean}false" isDecorative="{Boolean}true"'],
 ['explicit CF target','SF-L2-SHOWCASE-003',page('en','reusable-content'),'/examples/create','/examples/compose'],
 ['no autoplay','SF-L2-SHOWCASE-004',page('fr','interactive'),'autoplay="{Boolean}false"','autoplay="{Boolean}true"']
];
for(const [label,rule,file,from,to] of cases)test(label,async t=>{
 // Renaming paired XML tag must keep document well formed.
 const change=label==='native scenario exists'?s=>s.replace('<teaser-long ','<renamed-long ').replace('</teaser-long>','</renamed-long>'):from;
 assert.ok(has(await fixture(t,p=>edit(p,file,change,to)),rule),rule);
});
test('no missing page including hidden leaf',async t=>assert.ok(has(await fixture(t,p=>rm(join(p,page('fr','templates/blank')))),'SF-L2-SHOWCASE-001')));
test('conditional prerequisite references must be complete',async t=>assert.ok(has(await fixture(t,p=>json(p,catalog,d=>d.items.find(c=>c.identity.id==='embed').showcaseScenarios[0].prerequisiteRefs.pop())),'SF-L2-SHOWCASE-002')));
test('conditional scenario cannot claim native rendering',async t=>assert.ok(has(await fixture(t,p=>json(p,catalog,d=>d.items.find(c=>c.identity.id==='form-button').showcaseScenarios[0].mode='native')),'SF-L2-SHOWCASE-002')));
test('composition references resolve',async t=>assert.ok(has(await fixture(t,p=>json(p,siteFile,d=>d.showcase.transversalScenarios[0].scenarioRefs=['teaser.nonexistent'])),'SF-L2-SHOWCASE-002')));
test('all nine actual template examples resolve',async t=>assert.ok(has(await fixture(t,p=>json(p,siteFile,d=>d.showcase.templateExamples.find(x=>x.templateId==='article-page').path='showcase/templates/blank')),'SF-L2-SHOWCASE-002')));
test('conditional examples cannot provision unsafe live forms or Embed',async t=>{
 const issues=await fixture(t,async p=>{
  await edit(p,page('en','forms'),'</main>','<native-form jcr:primaryType="nt:unstructured" sling:resourceType="core/wcm/components/form/container/v2/container"/></main>');
  await edit(p,page('en','content-media'),'</main>','<native-embed jcr:primaryType="nt:unstructured" sling:resourceType="core/wcm/components/embed/v2/embed"/></main>');
 });
 assert.ok(has(issues,'SF-L2-COMPONENT-011'));assert.ok(has(issues,'SF-L2-COMPONENT-007'));
});
