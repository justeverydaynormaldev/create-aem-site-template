import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join,resolve} from 'node:path';

const root=resolve(fileURLToPath(new URL('../../',import.meta.url)));
const initializer=join(root,'initializer');
const reference=join(root,'reference-project');
const licensePaths=[
  'LICENSE',
  'initializer/LICENSE',
  'reference-project/LICENSE',
  'reference-project/theme/LICENSE',
  'reference-project/theme/public/resources/LICENSE'
];

test('project manifests and lock roots declare only the approved MIT license',async()=>{
  for(const [manifestPath,lockPath,version] of [
    ['initializer/package.json','initializer/package-lock.json','0.1.0-beta.1'],
    ['reference-project/package.json','reference-project/package-lock.json','0.1.0'],
    ['reference-project/theme/package.json','reference-project/theme/package-lock.json','0.1.0']
  ]){
    const manifest=JSON.parse(await readFile(join(root,manifestPath),'utf8'));
    const lock=JSON.parse(await readFile(join(root,lockPath),'utf8'));
    assert.equal(manifest.license,'MIT',manifestPath);
    assert.equal(lock.packages[''].license,manifest.license,lockPath);
    assert.equal(manifest.private,true,manifestPath);
    assert.equal(manifest.version,version,manifestPath);
    assert.equal(lock.name,manifest.name,lockPath);
    assert.equal(lock.version,version,lockPath);
    assert.equal(lock.packages[''].name,manifest.name,lockPath);
    assert.equal(lock.packages[''].version,version,lockPath);
  }
});

test('original project license bytes are identical at each distribution surface',async()=>{
  const canonical=await readFile(join(root,'LICENSE'));
  for(const path of licensePaths){
    assert.deepEqual(await readFile(join(root,path)),canonical,path);
  }
});

test('initializer bundled package licenses and preserved notice files match lock',async()=>{
  const lock=JSON.parse(await readFile(join(initializer,'package-lock.json'),'utf8'));
  const dependencies={
    ajv:['8.20.0','MIT','LICENSE'],
    'fast-deep-equal':['3.1.3','MIT','LICENSE'],
    'fast-uri':['3.1.9','BSD-3-Clause','LICENSE'],
    'json-schema-traverse':['1.0.0','MIT','LICENSE'],
    'require-from-string':['2.0.2','MIT','license'],
    saxes:['6.0.0','ISC',null],
    xmlchars:['2.2.0','MIT','LICENSE']
  };
  for(const [name,[version,license,notice]] of Object.entries(dependencies)){
    const path=join(initializer,'node_modules',name);
    const manifest=JSON.parse(await readFile(join(path,'package.json'),'utf8'));
    assert.equal(manifest.version,version,name);
    assert.equal(manifest.license,license,name);
    assert.equal(lock.packages[`node_modules/${name}`].version,version,name);
    assert.equal(lock.packages[`node_modules/${name}`].license,license,name);
    if(notice)assert.ok((await readFile(join(path,notice))).length>0,`${name}/${notice}`);
  }
  const notices=await readFile(join(initializer,'THIRD-PARTY-NOTICES.md'),'utf8');
  for(const text of ['Copyright (c) Contributors','Copyright (c) Isaac Z. Schlueter','Mathias Bynens']){
    assert.ok(notices.includes(text),text);
  }
  assert.ok(notices.includes('https://github.com/lddubeau/saxes/blob/v6.0.0/LICENSE'));
});

test('source and theme selections include their license files',async()=>{
  const selection=await import(new URL('../../reference-project/scripts/source-selection.mjs',import.meta.url));
  assert.ok(selection.projectRootEntries.includes('LICENSE'));
  assert.ok(selection.themePaths.includes('LICENSE'));
  assert.ok(selection.themePaths.includes('public/resources/LICENSE'));
  const projectDocs=await readFile(join(reference,'docs/licences-et-actifs.md'),'utf8');
  assert.ok(projectDocs.includes('licenseNotice'));
  assert.doesNotMatch(projectDocs,/legal\/LICENSE\.txt/);
  assert.ok(projectDocs.includes('THIRD-PARTY-NOTICES.md'));
});
