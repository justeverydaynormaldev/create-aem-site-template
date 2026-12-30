import assert from 'node:assert/strict';

export function validateG7BEvidenceAggregate(aggregate) {
  assert.equal(aggregate?.result,'PASS','G7-B aggregate must be explicitly passing');
  assert.equal(aggregate?.matrix?.required,9,'G7-B matrix requires nine rows');
  assert.equal(aggregate?.matrix?.passed,9,'G7-B matrix must contain nine passing rows');
  assert.equal(aggregate?.rejectedEssentialShowcase?.required,3,'G7-B requires three rejects');
  assert.equal(aggregate?.rejectedEssentialShowcase?.passed,3,'G7-B requires three passing rejects');
  assert.equal(aggregate?.complements?.required,2,'G7-B requires two complementary rows');
  assert.equal(aggregate?.complements?.passed,2,'G7-B requires two passing complementary rows');
  assert.match(aggregate?.tarballSha256||'',/^([0-9a-f]{64})$/,'G7-B tarball SHA-256 is required');
  assert.ok(Array.isArray(aggregate?.rows),'G7-B evidence rows are required');
  const matrix=aggregate.rows.filter(row=>row.kind==='matrix');
  const complements=aggregate.rows.filter(row=>row.kind==='complement');
  assert.equal(matrix.length,9,'G7-B matrix must not contain missing or duplicate lines');
  assert.equal(complements.length,2,'G7-B complements must not contain missing or duplicate lines');
  for(const row of aggregate.rows){
    assert.equal(row.status,'passed','G7-B evidence rows must fail closed');
    assert.ok(row.scenario,'G7-B evidence row scenario is required');
    assert.ok(row.report,'G7-B evidence row report is required');
    assert.ok(row.artifact,'G7-B evidence artifact is required');
    assert.match(row.artifactSha256||'',/^([0-9a-f]{64})$/,'G7-B artifact SHA-256 is required');
  }
  const keys=new Set(matrix.map(row=>`${row.language}/${row.profile}/${row.showcase}`));
  assert.equal(keys.size,9,'G7-B matrix contains duplicate profile lines');
  assert.ok(keys.has('en/essential/false'));
  assert.ok(keys.has('fr/essential/false'));
  assert.ok(keys.has('en-fr/essential/false'));
  assert.ok(keys.has('en/starter/false'));
  assert.ok(keys.has('fr/starter/false'));
  assert.ok(keys.has('en-fr/starter/false'));
  assert.ok(keys.has('en/starter/true'));
  assert.ok(keys.has('fr/starter/true'));
  assert.ok(keys.has('en-fr/starter/true'));
  return aggregate;
}
