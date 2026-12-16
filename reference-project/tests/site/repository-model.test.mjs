import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseProperty, decodeSegment, decodeXmlLocalName, readRepositoryModel } from '../../scripts/validation/repository-model.mjs';

test('multivalues preserve order, duplicates and cardinality',()=>{
  assert.deepEqual(parseProperty('[b,a,b]'),{type:'Undefined',multi:true,explicit:false,value:['b','a','b']});
  assert.deepEqual(parseProperty('[]').value,[]);
  assert.deepEqual(parseProperty('[\\0]').value,['']);
  assert.deepEqual(parseProperty('[,]').value,['','']);
  assert.deepEqual(parseProperty('{String}[only]').value,['only']);
  assert.deepEqual(parseProperty('{Long}[2,1]').value,[2,1]);
  assert.deepEqual(parseProperty('{Boolean}[true,false]').value,[true,false]);
});
test('DocView escaping is not ordinary comma splitting',()=>{
  assert.deepEqual(parseProperty('[a\\,b,c\\\\d,\\u00e9]').value,['a,b','c\\d','é']);
  assert.equal(parseProperty('\\[literal]').value,'[literal]');
  assert.equal(parseProperty('\\{literal}').value,'{literal}');
});
test('malformed and unsupported values fail closed',()=>{
  for(const raw of ['[a,b','{Boolean}maybe','{Long}9223372036854775808','{Binary}x','{MadeUp}x','[a,\\uZZZZ]','a\\']) assert.throws(()=>parseProperty(raw),undefined,raw);
});
test('64-bit Long preserved without rounding',()=>{
  assert.equal(parseProperty('{Long}9223372036854775807').value,'9223372036854775807');
  assert.equal(parseProperty('{Long}-9223372036854775808').value,'-9223372036854775808');
});
test('explicit lexical types retained',()=>{
  assert.equal(parseProperty('{Path}/content/reference-site').type,'Path');
  assert.equal(parseProperty('{Reference}id').value,'id');
  assert.equal(parseProperty('{Decimal}1.234567890123456789').value,'1.234567890123456789');
  assert.equal(parseProperty('true').type,'Undefined');
});
test('platform names and ISO9075 decode in one pass',()=>{
  assert.equal(decodeSegment('_cq_dialog'),'cq:dialog');
  assert.equal(decodeSegment('_sling_configs'),'sling:configs');
  assert.equal(decodeSegment('__cq_dialog'),'_cq_dialog');
  assert.equal(decodeSegment('image%20name'),'image name');
  assert.equal(decodeSegment('a%252e'),'a%2e');
  assert.equal(decodeXmlLocalName('my_x0020_node'),'my node');
  assert.equal(decodeXmlLocalName('_x005f_x0020_'),'_x0020_');
});
test('invalid path escapes cannot change scope',()=>{
  for(const name of ['%2e%2e','a%2fb','a%5cb','bad%xy','a.dir','a.binary','_unknown_node']) assert.throws(()=>decodeSegment(name),undefined,name);
});
async function repositoryFixture(t,entries) {
  const dir=await mkdtemp(join(tmpdir(),'repository-model-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const root=join(dir,'site/src/main/content/jcr_root');
  for(const [path,xml] of Object.entries(entries)){
    const full=join(root,path); await mkdir(join(full,'..'),{recursive:true}); await writeFile(full,xml);
  }
  return readRepositoryModel(dir,['/conf/reference-site'],['/conf/reference-site']);
}
const header='<jcr:root xmlns:jcr="http://www.jcp.org/jcr/1.0" xmlns:cq="http://www.day.com/jcr/cq/1.0" xmlns:nt="http://www.jcp.org/jcr/nt/1.0" jcr:primaryType="nt:unstructured">';
test('model canonicalizes namespaced aliases, preserves inline order and provenance',async t=>{
  const xml='<x:root xmlns:x="http://www.jcp.org/jcr/1.0" xmlns:y="http://www.day.com/jcr/cq/1.0" xmlns:z="http://www.jcp.org/jcr/nt/1.0" x:primaryType="z:unstructured"><y:responsive x:primaryType="z:unstructured"><second x:primaryType="z:unstructured"/><first x:primaryType="z:unstructured" y:styleIds="[b,a]"/></y:responsive></x:root>';
  const result=await repositoryFixture(t,{'conf/reference-site/.content.xml':xml});
  assert.deepEqual(result.issues,[]);
  const node=result.nodes.get('/conf/reference-site/cq:responsive');
  assert.deepEqual(node.inlineChildren,['second','first']);
  assert.equal(node.primaryType,'nt:unstructured');
  assert.deepEqual(result.nodes.get(node.path+'/first').properties['cq:styleIds'].value,['b','a']);
  assert.equal(node.source,'site/src/main/content/jcr_root/conf/reference-site/.content.xml');
});
test('duplicate definitions across inline and separate files rejected',async t=>{
  const result=await repositoryFixture(t,{
    'conf/reference-site/.content.xml':header+'<child jcr:primaryType="nt:unstructured"/></jcr:root>',
    'conf/reference-site/child/.content.xml':header+'</jcr:root>'
  });
  assert.ok(result.issues.some(i=>i.message.includes('Duplicate resource')));
});
test('duplicate decoded file paths rejected',async t=>{
  const result=await repositoryFixture(t,{
    'conf/reference-site/child/.content.xml':header+'</jcr:root>',
    'conf/reference-site/%63hild/.content.xml':header+'</jcr:root>'
  });
  assert.ok(result.issues.some(i=>i.message.includes('Duplicate resource')));
});
test('decoded scope escape rejected',async t=>{
  const result=await repositoryFixture(t,{'conf/reference-site%2f../.content.xml':header+'</jcr:root>'});
  assert.equal(result.nodes.size,0);
  assert.equal(result.issues.length,1);
});
test('namespace spoofing rejected',async t=>{
  const result=await repositoryFixture(t,{'conf/reference-site/.content.xml':'<jcr:root xmlns:jcr="http://www.jcp.org/jcr/1.0" xmlns:fake="urn:untrusted" fake:primaryType="nt:unstructured"/>'});
  assert.equal(result.issues.length,1);
  assert.equal(result.nodes.size,0);
});
test('incomplete or mixed content is not silently accepted',async t=>{
  const result=await repositoryFixture(t,{'conf/reference-site/.content.xml':header+'<child>text</child></jcr:root>'});
  assert.equal(result.nodes.size,0);
  assert.equal(result.issues.length,1);
});

test('duplicate decoded property names rejected',async t=>{
  const result=await repositoryFixture(t,{'conf/reference-site/.content.xml':header+'<child jcr:primaryType="nt:unstructured" title="a" _x0074_itle="b"/></jcr:root>'});
  assert.equal(result.nodes.size,0);
  assert.ok(result.issues.some(i=>i.message.includes('Duplicate decoded property name')));
});
