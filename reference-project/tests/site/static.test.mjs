import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, writeFile, readFile, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate, parseXml, parseProperty, decodeSegment } from '../../scripts/validation/static.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const filter = 'site/src/main/content/META-INF/vault/filter.xml';
async function fixture(t, change) {
  const path = await mkdtemp(join(tmpdir(),'site-skeleton-'));
  t.after(()=>rm(path,{recursive:true,force:true}));
  for(const dir of ['manifests','site']) await cp(join(root,dir),join(path,dir),{recursive:true});
  await change(path);
  return validate(path);
}
test('actual skeleton passes L1 subset',async()=>assert.deepEqual(await validate(),[]));
test('schema rejects invalid component',async t=>{
  const issues = await fixture(t,async p=>{
    const path=join(p,'manifests/component-catalog.json');
    const data=JSON.parse(await readFile(path,'utf8')); data.items[0].native.componentVersion=3;
    await writeFile(path,JSON.stringify(data));
  });
  assert.ok(issues.some(i=>i.ruleId==='SF-L1-SCHEMA-001'));
});
test('invalid JSON fails',async t=>{
  const issues=await fixture(t,p=>writeFile(join(p,'manifests/asset-catalog.json'),'{'));
  assert.ok(issues.some(i=>i.ruleId==='SF-L1-SCHEMA-001'));
});
test('global filter rejected',async t=>{
  const issues=await fixture(t,p=>writeFile(join(p,filter),'<workspaceFilter version="1.0"><filter root="/conf"/></workspaceFilter>'));
  assert.ok(issues.some(i=>i.ruleId==='SF-L1-SCOPE-002'));
});
test('prefix collision rejected',async t=>{
  const issues=await fixture(t,async p=>{
    const d=join(p,'site/src/main/content/jcr_root/conf/reference-site-legacy');
    await mkdir(d,{recursive:true});
    await writeFile(join(d,'.content.xml'),'<jcr:root xmlns:jcr="http://www.jcp.org/jcr/1.0" jcr:primaryType="nt:unstructured"/>');
  });
  assert.ok(issues.some(i=>i.ruleId==='SF-L1-DOCVIEW-001'));
});
test('malformed DocView rejected',async t=>{
  const issues=await fixture(t,p=>writeFile(join(p,'site/src/main/content/jcr_root/conf/reference-site/.content.xml'),'<bad>'));
  assert.ok(issues.some(i=>i.ruleId==='SF-L1-DOCVIEW-001'));
});
test('ACDL must be typed Boolean',async t=>{
  const issues=await fixture(t,async p=>{
    const path=join(p,'site/src/main/content/jcr_root/conf/reference-site/_sling_configs/.content.xml');
    await writeFile(path,(await readFile(path,'utf8')).replace('{Boolean}true','true'));
  });
  assert.ok(issues.some(i=>i.ruleId==='SF-L1-CONFIG-001'));
});
test('DOCTYPE forbidden',()=>assert.throws(()=>parseXml('<!DOCTYPE root><root/>')));
test('DocView property subset preserves types',()=>{
  assert.deepEqual(parseProperty('{Boolean}false'),{type:'Boolean',multi:false,explicit:true,value:false});
  assert.deepEqual(parseProperty('{Long}82'),{type:'Long',multi:false,explicit:true,value:82});
  assert.deepEqual(parseProperty('82'),{type:'Undefined',multi:false,explicit:false,value:'82'});
  assert.throws(()=>parseProperty('{Boolean}yes'));
  assert.deepEqual(parseProperty('[a,b]').value,['a','b']);
  assert.equal(decodeSegment('_sling_configs'),'sling:configs');
});

test('non-payload code rejected',async t=>{
  const issues=await fixture(t,async p=>{
    const d=join(p,'site/src/main/java'); await mkdir(d,{recursive:true});
    await writeFile(join(d,'Unexpected.java'),'class Unexpected {}');
  });
  assert.ok(issues.some(i=>i.ruleId==='SF-L1-PAYLOAD-001'));
});
test('duplicate locale rejected',async t=>{
  const issues=await fixture(t,async p=>{
    const path=join(p,'manifests/site-foundation.json');
    const data=JSON.parse(await readFile(path,'utf8'));
    data.localization.languages[1].locale=data.localization.languages[0].locale;
    await writeFile(path,JSON.stringify(data));
  });
  assert.ok(issues.some(i=>i.ruleId==='SF-L1-IDENTITY-002'));
});
test('unexpected filter text rejected',async t=>{
  const issues=await fixture(t,p=>writeFile(join(p,filter),'<workspaceFilter version="1.0">invalid<filter root="/conf/reference-site"/></workspaceFilter>'));
  assert.ok(issues.some(i=>i.ruleId==='SF-L1-SCOPE-002'));
});
test('empty filtered root rejected',async t=>{
  const issues=await fixture(t,async p=>{
    const path=join(p,'manifests/site-foundation.json');
    const data=JSON.parse(await readFile(path,'utf8'));
    await rm(join(p,'site/src/main/content/jcr_root/content/dam/reference-site'),{recursive:true});
    await writeFile(path,JSON.stringify(data));
    await writeFile(join(p,filter),'<workspaceFilter version="1.0"><filter root="/conf/reference-site"/><filter root="/content/reference-site"/><filter root="/content/experience-fragments/reference-site"/><filter root="/content/dam/reference-site"/></workspaceFilter>');
  });
  assert.ok(issues.some(i=>i.ruleId==='SF-L1-SCOPE-003'));
});
