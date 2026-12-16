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
 const dir=await mkdtemp(join(tmpdir(),'document-contract-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 for(const part of ['manifests','site'])await cp(join(root,part),join(dir,part),{recursive:true});
 await change(dir);return validateContracts(dir);
}
async function edit(p,file,fn){const path=join(p,file),before=await readFile(path,'utf8'),after=fn(before);assert.notEqual(after,before);await writeFile(path,after)}
const change=(id,fn)=>s=>{const j=JSON.parse(s);fn(j.items.find(c=>c.identity.id===id));return JSON.stringify(j)};
const home='site/src/main/content/jcr_root/content/reference-site/en/home/.content.xml';
const mapping='site/src/main/content/jcr_root/conf/reference-site/settings/wcm/templates/home-page/policies/.content.xml';
const config='site/src/main/content/jcr_root/conf/reference-site/_sling_configs/.content.xml';
const fails=issues=>issues.some(i=>i.ruleId==='SF-L2-COMPONENT-007');
test('document and integration contracts pass',async()=>assert.deepEqual(await validateContracts(),[]));
test('delivered PDF Viewer contract required despite conditional readiness',async t=>{
 const issues=await fixture(t,p=>edit(p,catalog,change('pdf-viewer',c=>delete c.theme)));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-COMPONENT-001'));
});
test("Download direct upload cannot be enabled",async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace("allowUpload=\"{Boolean}false\"","allowUpload=\"{Boolean}true\""))))));
test("Download metadata must include name",async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace("displayFilename=\"{Boolean}true\"","displayFilename=\"{Boolean}false\""))))));
test("Download metadata must include format",async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace("displayFormat=\"{Boolean}true\"","displayFormat=\"{Boolean}false\""))))));
test("Download metadata must include size",async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace("displaySize=\"{Boolean}true\"","displaySize=\"{Boolean}false\""))))));
test("Embed HTML stays disabled",async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace("htmlDisabled=\"{Boolean}true\"","htmlDisabled=\"{Boolean}false\""))))));
test("Embed URL stays disabled",async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace("urlDisabled=\"{Boolean}true\"","urlDisabled=\"{Boolean}false\""))))));
test("Embed predefined widget stays disabled",async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace("embeddablesDisabled=\"{Boolean}true\"","embeddablesDisabled=\"{Boolean}false\""))))));
test("Embed has no allowed embeddables",async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace("allowedEmbeddables=\"{String}[]\"","allowedEmbeddables=\"{String}[/libs/test/embeddable]\""))))));
test("PDF local clientlib cannot be dropped",async t=>assert.ok(fails(await fixture(t,p=>edit(p,policy,s=>s.replace("clientlibs=\"[core.wcm.components.image.v3,core.wcm.components.pdfviewer.v1,core.wcm.components.accordion.v1,core.wcm.components.tabs.v1,core.wcm.components.carousel.v1,core.wcm.components.breadcrumb.v2]\"","clientlibs=\"[core.wcm.components.image.v3,core.wcm.components.accordion.v1,core.wcm.components.tabs.v1,core.wcm.components.carousel.v1,core.wcm.components.breadcrumb.v2]\""))))));
test("PDF Viewer CAConfig must not be provisioned",async t=>assert.ok(fails(await fixture(t,p=>edit(p,config,s=>s.replace("</jcr:root>","    <com.adobe.cq.wcm.core.components.internal.services.pdfviewer.PdfViewerCaConfig jcr:primaryType=\"nt:unstructured\" clientId=\"synthetic-test-only\"/>\n</jcr:root>"))))));
test("Embed instance not provisioned",async t=>assert.ok(fails(await fixture(t,p=>edit(p,home,s=>s.replace("</section>","<embed-test jcr:primaryType=\"nt:unstructured\" sling:resourceType=\"core/wcm/components/embed/v2/embed\" type=\"html\" html=\"synthetic-test\"/>\n                </section>"))))));
test("PDF Viewer instance not provisioned",async t=>assert.ok(fails(await fixture(t,p=>edit(p,home,s=>s.replace("</section>","<pdf-test jcr:primaryType=\"nt:unstructured\" sling:resourceType=\"core/wcm/components/pdfviewer/v1/pdfviewer\" documentPath=\"/content/dam/reference-site/synthetic.pdf\"/>\n                </section>"))))));
test("Download direct file child not allowed",async t=>assert.ok(fails(await fixture(t,p=>edit(p,home,s=>s.replace("</section>","<download-test jcr:primaryType=\"nt:unstructured\" sling:resourceType=\"core/wcm/components/download/v2/download\"><file jcr:primaryType=\"nt:unstructured\"/></download-test>\n                </section>"))))));
test('Missing Embed mapping is rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,mapping,s=>s.replace('cq:policy="core/wcm/components/embed/v2/embed/default"','')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-MAPPING-001'));
});
test('Download can reference existing DAM asset without adding a fixture asset',async t=>{
 const issues=await fixture(t,p=>edit(p,home,s=>s.replace('</section>','<download-test jcr:primaryType="nt:unstructured" sling:resourceType="core/wcm/components/download/v2/download" fileReference="/content/dam/reference-site/images/shared/editorial.jpg" jcr:title="Study" actionText="Download" inline="{Boolean}false"/>\n                </section>')));
 assert.deepEqual(issues,[]);
});
test('PDF service activation remains deferred',async t=>assert.ok(fails(await fixture(t,p=>edit(p,catalog,change('pdf-viewer',c=>{c.configuration.find(x=>x.id==='pdf-viewer.client-id').state='implemented'}))))));
