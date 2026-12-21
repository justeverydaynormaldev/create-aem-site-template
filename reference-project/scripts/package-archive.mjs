import assert from 'node:assert/strict';

export function readArchiveEntries(zip) {
  const maxEntries=10000,maxUncompressedBytes=128*1024*1024;
  const seen=new Set(),entries=new Map();
  let totalBytes=0;
  const archiveEntries=zip.getEntries();
  assert.ok(archiveEntries.length<=maxEntries,'Archive contains too many entries');
  for(const entry of archiveEntries){
    const name=entry.entryName;
    const segments=name.split('/');
    assert.ok(name&&!name.startsWith('/')&&!name.includes('\\')&&!name.includes('\0')&&!/^[a-z]:/i.test(name)&&!segments.includes('..')&&!segments.includes('.')&&!segments.slice(0,-1).includes('')&&(!segments.includes('')||entry.isDirectory),'Unsafe archive path '+name);
    const normalized=entry.isDirectory?name.replace(/\/$/,''):name;
    assert.ok(!seen.has(normalized),'Duplicate archive path '+name);
    seen.add(normalized);
    assert.notEqual((entry.attr>>>16)&0o170000,0o120000,'Symlink '+name);
    const size=entry.header?.size??0;
    assert.ok(Number.isSafeInteger(size)&&size>=0,'Invalid archive entry size '+name);
    totalBytes+=size;
    assert.ok(totalBytes<=maxUncompressedBytes,'Archive expands beyond the size limit');
    if(!entry.isDirectory){
      const data=entry.getData();
      assert.equal(data.length,size,'Archive entry size mismatch '+name);
      entries.set(name,data);
    }
  }
  return entries;
}

export function assertArchiveParity(actual,expected,label) {
  assert.deepEqual([...actual].sort(),[...expected].sort(),label);
}
