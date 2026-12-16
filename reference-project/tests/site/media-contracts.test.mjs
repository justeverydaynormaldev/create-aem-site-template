import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateContracts } from '../../scripts/validation/contracts.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const catalog='manifests/component-catalog.json';
const policy='site/src/main/content/jcr_root/conf/reference-site/settings/wcm/policies/.content.xml';
async function fixture(t,change){
 const dir=await mkdtemp(join(tmpdir(),'media-contract-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 for(const part of ['manifests','site'])await cp(join(root,part),join(dir,part),{recursive:true});
 await change(dir);return validateContracts(dir);
}
async function edit(p,file,fn){const path=join(p,file),before=await readFile(path,'utf8'),after=fn(before);assert.notEqual(after,before);await writeFile(path,after)}
const change=(id,fn)=>s=>{const j=JSON.parse(s);fn(j.items.find(c=>c.identity.id===id));return JSON.stringify(j)};
const home='site/src/main/content/jcr_root/content/reference-site/en/home/.content.xml';
const fails=issues=>issues.some(i=>i.ruleId==='SF-L2-COMPONENT-006');
test('media component contracts pass',async()=>assert.deepEqual(await validateContracts(),[]));
test('delivered Image contract required',async t=>{
 const issues=await fixture(t,p=>edit(p,catalog,change('image',c=>delete c.theme)));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-COMPONENT-001'));
});
test("Image responsive width drift rejected",async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace("allowedRenditionWidths=\"[320,480,640,960,1280,1600,1920,2560]\"","allowedRenditionWidths=\"[320,640]\""))))));
test("JPEG quality must remain typed Long",async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace("jpegQuality=\"{Long}82\"","jpegQuality=\"82\""))))));
test("Native Asset Delivery preference remains enabled",async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace("enableAssetDelivery=\"{Boolean}true\"","enableAssetDelivery=\"{Boolean}false\""))))));
test("Dynamic Media classic is opt-in outside baseline",async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace("enableDmFeatures=\"{Boolean}false\"","enableDmFeatures=\"{Boolean}true\""))))));
test("Lazy loading cannot be globally disabled",async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace("disableLazyLoading=\"{Boolean}false\"","disableLazyLoading=\"{Boolean}true\""))))));
test("Localized alt is policy default",async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace("altValueFromDAM=\"{Boolean}false\"","altValueFromDAM=\"{Boolean}true\""))))));
test("Teaser heading override requires showTitleType",async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace("showTitleType=\"{Boolean}true\"","showTitleType=\"{Boolean}false\""))))));
test("Teaser H1 Hero cannot drift",async t=>assert.ok(fails(await fixture(t,p=>edit(p,home,s=>s.replace("titleType=\"h1\"","titleType=\"h2\""))))));
test("Targeted Hero override must be typed",async t=>assert.ok(fails(await fixture(t,p=>edit(p,home,s=>s.replace("disableLazyLoading=\"{Boolean}true\"","disableLazyLoading=\"true\""))))));
test("Teaser CTA cannot lose its accessible text",async t=>assert.ok(fails(await fixture(t,p=>edit(p,home,s=>s.replace("text=\"Découvrir en français\"","text=\"\""))))));
test("Teaser Image delegate cannot become synthetic policy",async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace("showTitleType=\"{Boolean}true\"","showTitleType=\"{Boolean}true\" imageDelegate=\"core/wcm/components/image/v3/image\""))))));
test("Media clientlib cannot be dropped from Page policy",async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace("clientlibs=\"[core.wcm.components.image.v3,core.wcm.components.pdfviewer.v1,core.wcm.components.accordion.v1,core.wcm.components.tabs.v1,core.wcm.components.carousel.v1,core.wcm.components.breadcrumb.v2]\"","clientlibs=\"[core.wcm.components.pdfviewer.v1,core.wcm.components.accordion.v1,core.wcm.components.tabs.v1,core.wcm.components.carousel.v1,core.wcm.components.breadcrumb.v2]\""))))));
test('Image v3 remote assets cannot be claimed enabled by template',async t=>assert.ok(fails(await fixture(t,p=>edit(p,catalog,change('image',c=>{c.configuration.find(x=>x.id==='image.remote').state='implemented'}))))));
