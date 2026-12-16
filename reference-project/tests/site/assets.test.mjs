import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate } from '../../scripts/validation/static.mjs';
import { validateContracts } from '../../scripts/validation/contracts.mjs';
import { jpegDimensions } from '../../scripts/validation/assets.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const asset='site/src/main/content/jcr_root/content/dam/reference-site/images/shared/hero.jpg';
const original=asset+'/_jcr_content/renditions/original';
const page='site/src/main/content/jcr_root/content/reference-site/en/home/.content.xml';
async function fixture(t,change,check=validate){
  const path=await mkdtemp(join(tmpdir(),'slice-assets-'));
  t.after(()=>rm(path,{recursive:true,force:true}));
  for(const dir of ['manifests','site'])await cp(join(root,dir),join(path,dir),{recursive:true});
  await change(path);return check(path);
}
const edit=async(p,file,fn)=>{const full=join(p,file);await writeFile(full,fn(await readFile(full,'utf8')))};
test('original JPEG dimensions match hero target',async()=>assert.deepEqual(jpegDimensions(await readFile(join(root,original))),{width:2560,height:1440}));
test('DAM original missing fails',async t=>{
 const issues=await fixture(t,p=>rm(join(p,original)));
 assert.ok(issues.some(i=>i.ruleId==='SF-L1-ASSET-001'));
});
test('DAM checksum mutation fails',async t=>{
 const issues=await fixture(t,async p=>{const file=join(p,original),bytes=await readFile(file);bytes[bytes.length-4]^=1;await writeFile(file,bytes)});
 assert.ok(issues.some(i=>i.ruleId==='SF-L1-ASSET-001'&&i.message.includes('checksum')));
});
test('DAM dimensions drift fails',async t=>{
 const issues=await fixture(t,p=>edit(p,'manifests/asset-catalog.json',s=>s.replace('"width": 2560','"width": 2559')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L1-ASSET-001'&&i.message.includes('Dimensions')));
});
test('DAM MIME metadata mismatch fails',async t=>{
 const issues=await fixture(t,p=>edit(p,asset+'/.content.xml',s=>s.replace('dc:format="image/jpeg"','dc:format="image/png"')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L1-ASSET-001'&&i.message.includes('MIME')));
});
test('missing DAM rights metadata fails',async t=>{
 const issues=await fixture(t,p=>edit(p,asset+'/.content.xml',s=>s.replace(/ dc:rights="[^"]*"/,'')));
 assert.ok(issues.some(i=>i.ruleId==='SF-L1-ASSET-001'&&i.message.includes('provenance')));
});
test('uncatalogued asset rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,'manifests/asset-catalog.json',s=>{const j=JSON.parse(s);j.items.shift();return JSON.stringify(j)}));
 assert.ok(issues.some(i=>i.ruleId==='SF-L1-ASSET-001'&&i.message.includes('Uncatalogued')));
});
test('missing image reference rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,page,s=>s.replace('/images/shared/hero.jpg','/images/shared/missing.jpg')),validateContracts);
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-REF-001'));
});
test('missing image alt rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,page,s=>s.replace(/ alt="[^"]*"/,'')),validateContracts);
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-ASSET-002'));
});
test('broken CTA target rejected',async t=>{
 const issues=await fixture(t,p=>edit(p,page,s=>s.replace('link="/content/reference-site/fr/accueil"','link="/content/reference-site/fr/missing"')),validateContracts);
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-REF-001'));
});
test('native Data Layer duplicate clientlib flagged',async t=>{
 const issues=await fixture(t,p=>edit(p,'site/src/main/content/jcr_root/conf/reference-site/settings/wcm/policies/.content.xml',s=>s.replace('clientlibs="[core.wcm.components.image.v3,core.wcm.components.pdfviewer.v1,core.wcm.components.accordion.v1,core.wcm.components.tabs.v1,core.wcm.components.carousel.v1,core.wcm.components.breadcrumb.v2]"','clientlibs="[core.wcm.components.image.v3,core.wcm.components.pdfviewer.v1,core.wcm.components.accordion.v1,core.wcm.components.tabs.v1,core.wcm.components.carousel.v1,core.wcm.components.breadcrumb.v2,core.wcm.components.commons.datalayer.v1]"')),validateContracts);
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-CONFIG-001'));
});
