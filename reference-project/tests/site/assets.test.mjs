import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate } from '../../scripts/validation/static.mjs';
import { validateContracts } from '../../scripts/validation/contracts.mjs';
import { jpegDimensions, pngDimensions, validateSamplePdf } from '../../scripts/validation/assets.mjs';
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
 const issues=await fixture(t,p=>edit(p,page,s=>s.replace('link="/content/reference-site/en/about"','link="/content/reference-site/en/missing"')),validateContracts);
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-REF-001'));
});
test('native Data Layer duplicate clientlib flagged',async t=>{
 const issues=await fixture(t,p=>edit(p,'site/src/main/content/jcr_root/conf/reference-site/settings/wcm/policies/.content.xml',s=>s.replace('clientlibs="[core.wcm.components.image.v3,core.wcm.components.pdfviewer.v1,core.wcm.components.accordion.v1,core.wcm.components.tabs.v1,core.wcm.components.carousel.v1,core.wcm.components.breadcrumb.v2]"','clientlibs="[core.wcm.components.image.v3,core.wcm.components.pdfviewer.v1,core.wcm.components.accordion.v1,core.wcm.components.tabs.v1,core.wcm.components.carousel.v1,core.wcm.components.breadcrumb.v2,core.wcm.components.commons.datalayer.v1]"')),validateContracts);
 assert.ok(issues.some(i=>i.ruleId==='SF-L2-CONFIG-001'));
});

const dam='site/src/main/content/jcr_root/content/dam/reference-site/';
const logo=dam+'brand/logo.png', pdfEn=dam+'documents/en/sample.pdf', pdfFr=dam+'documents/fr/sample.pdf';
const license=dam+'legal/LICENSE.txt';
const rendition=p=>p+'/_jcr_content/renditions/original';
const fail=(issues,keyword)=>issues.some(i=>i.ruleId==='SF-L1-ASSET-001'&&i.message.includes(keyword));
test('logo has PNG RGBA format and exact dimensions',async()=>assert.deepEqual(pngDimensions(await readFile(join(root,rendition(logo)))),{width:512,height:512}));
test('both PDF fixtures have one page and localized tag/text markers',async()=>{
 for(const [asset,locale] of [[pdfEn,'en-CA'],[pdfFr,'fr-CA']])validateSamplePdf(await readFile(join(root,rendition(asset))),locale);
});
test('canonical MIT license is present byte-for-byte as a shared DAM asset',async()=>{
 assert.deepEqual(await readFile(join(root,rendition(license))),await readFile(join(root,'LICENSE')));
 const catalog=JSON.parse(await readFile(join(root,'manifests/asset-catalog.json'),'utf8'));
 assert.deepEqual(catalog.items.find(item=>item.id==='document.license').profiles,['essential','starter']);
 assert.deepEqual(await validate(root),[]);
});
test('license DAM checksum mutation fails',async t=>{
 const issues=await fixture(t,async p=>{
  const file=join(p,rendition(license)),bytes=await readFile(file);
  bytes[bytes.length-4]^=1;
  await writeFile(file,bytes);
 });
 assert.ok(fail(issues,'checksum'));
});
test('PNG rejects non-alpha color type',async()=>{
 const bytes=await readFile(join(root,rendition(logo)));bytes[25]=2;
 assert.throws(()=>pngDimensions(bytes),/RGBA/);
});
test('PNG rejects truncated IEND',async()=>{
 const bytes=await readFile(join(root,rendition(logo)));
 assert.throws(()=>pngDimensions(bytes.subarray(0,-6)),/PNG/);
});
test('PDF rejects wrong locale even with valid structure',async()=>{
 const bytes=await readFile(join(root,rendition(pdfEn)));
 assert.throws(()=>validateSamplePdf(bytes,'fr-CA'),/locale mismatch/);
});
test('PDF rejects missing structure marker',async()=>{
 const bytes=await readFile(join(root,rendition(pdfFr)));
 const broken=Buffer.from(bytes.toString('latin1').replace('/Marked true','/Marked false'),'latin1');
 assert.throws(()=>validateSamplePdf(broken,'fr-CA'),/Missing PDF tag/);
});
test('PDF rejects two-page declaration',async()=>{
 const bytes=await readFile(join(root,rendition(pdfEn)));
 const broken=Buffer.from(bytes.toString('latin1').replace('/Count 1','/Count 2'),'latin1');
 assert.throws(()=>validateSamplePdf(broken,'en-CA'),/one-page/);
});
test('PDF DAM language mismatch fails',async t=>{
 const issues=await fixture(t,p=>edit(p,pdfFr+'/.content.xml',s=>s.replace('dc:language="{String}[fr-CA]"','dc:language="{String}[en-CA]"')));
 assert.ok(fail(issues,'DAM language'));
});
test('missing required asset cannot be hidden by deleting its declaration',async t=>{
 const issues=await fixture(t,async p=>{
  await rm(join(p,pdfEn),{recursive:true});
  await edit(p,'manifests/asset-catalog.json',s=>{const j=JSON.parse(s);j.items=j.items.filter(i=>i.id!=='document.sample-en');return JSON.stringify(j)});
 });
 assert.ok(fail(issues,'Required profile asset missing'));
});
test('logo must be available in both profiles',async t=>{
 const issues=await fixture(t,p=>edit(p,'manifests/asset-catalog.json',s=>{const j=JSON.parse(s);j.items.find(i=>i.id==='brand.logo').profiles=['starter'];return JSON.stringify(j)}));
 assert.ok(fail(issues,'invalid asset declaration'));
});
test('PDF companion MIME must match original',async t=>{
 const issues=await fixture(t,p=>edit(p,pdfEn+'/_jcr_content/renditions/original.dir/.content.xml',s=>s.replace('application/pdf','image/png')));
 assert.ok(fail(issues,'MIME'));
});
test('media budget remains a blocking gate',async t=>{
 const issues=await fixture(t,p=>writeFile(join(p,rendition(logo)),Buffer.alloc(2000001)));
 assert.ok(fail(issues,'exceeds 2 MB'));
});
