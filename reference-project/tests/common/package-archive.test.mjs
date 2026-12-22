import test from 'node:test';
import assert from 'node:assert/strict';
import AdmZip from 'adm-zip';
import {assertArchiveParity,readArchiveEntries} from '../../scripts/package-archive.mjs';

test('package archive validation rejects traversal, duplicates, and symlinks',()=>{
 const entry=(entryName,attr=0,size=7)=>({entryName,attr,isDirectory:false,header:{size},getData:()=>Buffer.from('fixture')});
 const archive=entries=>({getEntries:()=>entries});
 assert.throws(()=>readArchiveEntries(archive([entry('jcr_root/../outside')])),/Unsafe archive path/);
 assert.throws(()=>readArchiveEntries(archive([entry('jcr_root/item'),entry('jcr_root/item')])),/Duplicate archive path/);
 assert.throws(()=>readArchiveEntries(archive([entry('jcr_root/link',(0o120777<<16))])),/Symlink/);
 assert.throws(()=>readArchiveEntries(archive([entry('jcr_root\\item')])),/Unsafe archive path/);
 assert.throws(()=>readArchiveEntries(archive([entry('jcr_root//item')])),/Unsafe archive path/);
 assert.throws(()=>readArchiveEntries(archive([entry('jcr_root/large',0,128*1024*1024+1)])),/size limit/);
 assert.throws(()=>readArchiveEntries(archive(Array.from({length:10001},(_,index)=>entry(`item-${index}`)))),/too many entries/);
 assert.deepEqual([...readArchiveEntries(archive([entry('jcr_root/item')])).keys()],['jcr_root/item']);
});

test('package archive validation rejects tampered content against the staging oracle',()=>{
 const zip=new AdmZip();
 zip.addFile('jcr_root/item',Buffer.from('tampered'));
 const actual=readArchiveEntries(zip);
 const expected=new Map([['jcr_root/item',Buffer.from('expected')]]);
 assert.throws(()=>assertArchiveParity(actual,expected,'FileVault payload parity'),assert.AssertionError);
});
