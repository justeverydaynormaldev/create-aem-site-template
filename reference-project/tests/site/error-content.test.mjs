import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateContracts } from '../../scripts/validation/contracts.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const prefix='site/src/main/content/jcr_root/content/reference-site/';
const en=prefix+'en/errors/404/.content.xml', fr=prefix+'fr/errors/404/.content.xml',parent=prefix+'en/errors/.content.xml';
async function fixture(t,change){
 const dir=await mkdtemp(join(tmpdir(),'error-content-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 for(const part of ['manifests','site'])await cp(join(root,part),join(dir,part),{recursive:true});
 await change(dir);return validateContracts(dir);
}
const fails=issues=>issues.some(i=>i.ruleId==='SF-L2-CONTENT-005');
async function edit(p,file,from,to){
 const path=join(p,file),before=await readFile(path,'utf8'),after=before.replace(from,to);
 assert.notEqual(after,before);await writeFile(path,after);
}
test('localized error content source contracts pass',async()=>assert.deepEqual(await validateContracts(),[]));
const cases=[
 ['parent is hidden',parent,'hideInNav="{Boolean}true"','hideInNav="{Boolean}false"'],
 ['parent redirect local',parent,'/en/errors/404','/fr/errors/404'],
 ['404 is hidden',en,'hideInNav="{Boolean}true"','hideInNav="{Boolean}false"'],
 ['404 has noindex',en,'cq:robotsTags="[noindex]"','cq:robotsTags="[index]"'],
 ['404 is not shadowed by redirect',en,'jcr:title="Page not found"','cq:redirectTarget="/content/reference-site/en/home" jcr:title="Page not found"'],
 ['404 uses error template',en,'/templates/error-page','/templates/blank-page'],
 ['404 main constrained',en,'cq:styleIds="[100010003]"','cq:styleIds="[100010004]"'],
 ['logo uses local brand asset',en,'/brand/logo.png','/images/shared/hero.jpg'],
 ['logo alternative text localized',fr,'alt="Site de référence"','alt="Reference Site"'],
 ['404 code style supporting',en,'cq:styleIds="[100030002]"','cq:styleIds="[100030001]"'],
 ['H1 retained',en,'type="h1"','type="h2"'],
 ['CTA native same-language Home',fr,'link="/content/reference-site/fr/accueil"','link="/content/reference-site/en/home"'],
 ['CTA native property',en,'link="/content/reference-site/en/home"','linkURL="/content/reference-site/en/home"'],
 ['CTA Primary selected',en,'cq:styleIds="[100060001]"','cq:styleIds="[100060002]"']
];
for(const [label,path,before,after] of cases)test(label,async t=>assert.ok(fails(await fixture(t,p=>edit(p,path,before,after)))));
test('missing localized error page rejected',async t=>assert.ok(fails(await fixture(t,p=>rm(join(p,fr))))));
