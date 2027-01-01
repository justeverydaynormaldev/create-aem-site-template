import assert from 'node:assert/strict';
import {parseConfiguration} from '../src/config.mjs';

export async function buildMaintainerConfiguration(scenario) {
  const selection=scenario.selection;
  const identity=scenario.identity;
  const languages=selection.language==='en-fr'?['en','fr']:[selection.language];
  const raw={
    template:{
      id:identity?.templateId||'reference-site',
      title:identity?.title,
      description:identity?.description,
      createdBy:identity?.createdBy,
      version:identity?.version
    },
    tenant:{id:identity?.tenantId||'reference-site',groupId:identity?.groupId},
    theme:identity?{name:identity.themeName,version:identity.themeVersion}:undefined,
    content:{
      language:selection.language,
      profile:selection.profile,
      showcase:selection.includeShowcase,
      defaultLanguage:identity?.defaultLanguage||
        (selection.language==='fr'?'fr':'en'),
      homeSlug:Object.fromEntries(languages.map(language=>[
        language,
        identity?.homeSlugs?.[language]||(language==='fr'?'accueil':'home')
      ]))
    }
  };
  return {raw,normalized:await parseConfiguration(JSON.stringify(raw))};
}

export function validateG7BEvidenceAggregate(aggregate) {
  assert.equal(aggregate?.result,'PASS','G7-B aggregate must be explicitly passing');
  assert.equal(aggregate?.matrix?.required,9,'G7-B matrix requires nine rows');
  assert.equal(aggregate?.matrix?.passed,9,'G7-B matrix must contain nine passing rows');
  assert.equal(aggregate?.rejectedEssentialShowcase?.required,3,'G7-B requires three rejects');
  assert.equal(aggregate?.rejectedEssentialShowcase?.passed,3,'G7-B requires three passing rejects');
  assert.equal(aggregate?.complements?.required,2,'G7-B requires two complementary rows');
  assert.equal(aggregate?.complements?.passed,2,'G7-B requires two passing complementary rows');
  assert.match(aggregate?.tarballSha256||'',/^([0-9a-f]{64})$/,'G7-B tarball SHA-256 is required');
  assert.match(aggregate?.g6dPackReport?.packagedCommit||'',/^[0-9a-f]{40,64}$/,'G7-B packed commit is required');
  assert.equal(aggregate?.g6dPackReport?.snapshotAlgorithm,'sha256-tree-v1','G7-B snapshot algorithm is required');
  assert.match(aggregate?.g6dPackReport?.snapshotDigest||'',/^([0-9a-f]{64})$/,'G7-B snapshot digest is required');
  assert.equal(aggregate?.g6dPackReport?.tarballSha256,aggregate.tarballSha256,'G7-B tarball digest must match G6-D report');
  assert.ok(Array.isArray(aggregate?.rows),'G7-B evidence rows are required');
  assert.equal(aggregate?.rejections?.length,3,'G7-B requires three individual reject records');
  const matrix=aggregate.rows.filter(row=>row.kind==='matrix');
  const complements=aggregate.rows.filter(row=>row.kind==='complement');
  assert.equal(matrix.length,9,'G7-B matrix must not contain missing or duplicate lines');
  assert.equal(complements.length,2,'G7-B complements must not contain missing or duplicate lines');
  assert.equal(new Set(complements.map(row=>row.scenario)).size,2,'G7-B complements must be distinct');
  for(const row of matrix){
    assert.equal(row.generation.origin,'tarball','G7-B nine matrix rows must originate from tarball');
    assert.equal(row.generation.tarballSha256,aggregate.tarballSha256,'G7-B matrix tarball hashes must match');
    assert.equal(row.generation.generationProvenance.snapshot.digest,aggregate.g6dPackReport.snapshotDigest,
      'G7-B matrix snapshot must match G6-D report');
  }
  for(const row of aggregate.rows){
    assert.ok(['matrix','complement'].includes(row.kind),'G7-B unknown row kind is rejected');
    assert.equal(row.status,'passed','G7-B evidence rows must fail closed');
    assert.ok(row.scenario,'G7-B evidence row scenario is required');
    assert.ok(row.report,'G7-B evidence row report is required');
    assert.ok(row.artifact,'G7-B evidence artifact is required');
    assert.match(row.artifactSha256||'',/^([0-9a-f]{64})$/,'G7-B artifact SHA-256 is required');
    assert.ok(row.configurationNormalized||row.generation?.origin==='historical-copy',
      'G7-B evidence row normalized configuration is required');
    assert.ok(row.generation,'G7-B evidence generation provenance is required');
    assert.ok(row.gates,'G7-B evidence gate results are required');
    assert.equal(row.gates.rootInstall,'passed','G7-B root install must pass');
    assert.equal(row.gates.themeInstall,'passed','G7-B Theme install must pass');
    assert.equal(row.gates.validateSite,'passed','G7-B site validation must pass');
    assert.equal(row.gates.tests,'passed','G7-B tests must pass');
    assert.equal(row.gates.themeTypecheck,'passed','G7-B Theme typecheck must pass');
    assert.equal(row.gates.themeBuild,'passed','G7-B Theme build must pass');
    assert.equal(row.gates.lab,'passed','G7-B Lab must pass');
    assert.equal(row.gates.adobeBuild,'passed','G7-B Adobe build must pass');
    assert.equal(row.gates.packageReport,'passed','G7-B package report must pass');
    assert.equal(row.gates.mismatchPreflight,'passed','G7-B mismatch preflight must pass');
    assert.ok(row.locks,'G7-B evidence lock hashes are required');
    assert.equal(row.locks.rootAfterIdentity,row.locks.rootAfterBuild,'G7-B root lock must remain unchanged after build');
    assert.equal(row.locks.themeAfterIdentity,row.locks.themeAfterBuild,'G7-B Theme lock must remain unchanged after build');
    for(const lockName of ['rootBeforeIdentity','rootAfterIdentity','rootAfterBuild','themeBeforeIdentity','themeAfterIdentity','themeAfterBuild']){
      if(row.generation.origin==='tarball'||row.generation.origin==='historical-copy'){
        if(row.locks[lockName]!=null)assert.match(row.locks[lockName],/^([0-9a-f]{64})$/,'G7-B lock SHA-256 is required');
      }
    }
    assert.ok(row.packageReport,'G7-B native package evidence is required');
    assert.equal(row.packageReport.fileVaultValidators,12,'G7-B requires 12 FileVault validators');
    assert.equal(row.packageReport.themeSourceFiles,23,'G7-B requires 23 Theme sources');
    assert.equal(row.packageReport.standaloneTheme,'passed','G7-B requires standalone Theme rebuild');
    assert.equal(row.packageReport.tokenCustomization,'passed','G7-B requires token customization');
    if(row.generation.origin==='tarball'){
      assert.match(row.generation.tarballSha256||'',/^([0-9a-f]{64})$/,'G7-B tarball provenance is required');
      assert.match(row.generation.packagedCommit||'',/^[0-9a-f]{40,64}$/,'G7-B packaged commit is required');
      assert.ok(row.generation.generationProvenance?.snapshot?.digest,'G7-B snapshot digest is required');
      assert.ok(row.generation.generationProvenance?.result?.digest,'G7-B result digest is required');
    }else{
      assert.equal(row.generation.origin,'historical-copy','G7-B copy provenance must be explicit');
      assert.equal(row.generation.tarballSha256,null,'Historical copy must not claim tarball provenance');
      assert.equal(row.generation.generationProvenance,null,'Historical copy has no tarball generation provenance');
    }
  }
  const reports=new Set();
  const artifacts=new Set();
  for(const row of aggregate.rows){
    assert.ok(!reports.has(row.report),'G7-B evidence report paths must be unique');
    assert.ok(!artifacts.has(row.report+':'+row.artifact),'G7-B evidence artifact IDs must be unique');
    reports.add(row.report);
    artifacts.add(row.report+':'+row.artifact);
  }
  const rejectLanguages=new Set();
  for(const rejection of aggregate.rejections){
    assert.equal(rejection.status,'passed','G7-B reject evidence must pass');
    assert.equal(rejection.profile,'essential');
    assert.equal(rejection.showcase,true);
    assert.equal(rejection.expectedError,'Essential + Showcase');
    assert.equal(rejection.destinationCreated,false);
    assert.ok(rejection.language);
    assert.ok(!rejectLanguages.has(rejection.language),'G7-B reject languages must be unique');
    rejectLanguages.add(rejection.language);
  }
  assert.deepEqual([...rejectLanguages].sort(),['en','en-fr','fr']);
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
