import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {
  canonicalFingerprint,
  validatePolicy,
  validateDiagnosticEnvelope,
  extractAdvisoryFindings,
  paginate,
  collectIssuePages,
  renderMachineSection,
  planIssueActions,
  authoritativeRun,
  loadDiagnosticReports,
  dryRunTransport
} from '../scripts/quality-feedback.mjs';

const repo=fileURLToPath(new URL('../',import.meta.url));
const fixtureRoot=join(repo,'tests','fixtures','quality-feedback');
const emptyPolicy={schemaVersion:'g7c-policy-v1',rules:[]};
const sha='a'.repeat(40);
const bot={login:'github-actions[bot]',id:42,type:'Bot'};
const plan = args => planIssueActions({...args,trustedAuthor:bot});

function envelope(stage,level,status,issues=[]){
  return {schemaVersion:'g7c-diagnostic-v1',stage,level,status,issues,limitations:[],
    ...(level==='L3'?{summary:{invariants:{'INV-08':'partial-reference-profile'}}}:{}),
    provenance:{schemaVersion:'g7c-provenance-v1',sha,runId:'1',runAttempt:'1',ref:'refs/heads/main'}};
}

test('synthetic advisory fixtures only match an explicit allowlist',async()=>{
  const advisory=JSON.parse(await readFile(join(fixtureRoot,'advisory-synthetic.json'),'utf8'));
  for(const name of ['blocking.json','deferred.json','not-applicable.json','unknown.json']){
    const fixture=JSON.parse(await readFile(join(fixtureRoot,name),'utf8'));
    assert.equal(fixture.status==='failed'||fixture.status==='deferred'||fixture.status==='not-applicable'||fixture.status==='unknown',true);
  }
  const reports=[advisory];
  assert.deepEqual(extractAdvisoryFindings(reports,emptyPolicy),[]);
  const policy={schemaVersion:'g7c-policy-v1',rules:[{
    ruleId:'SF-SYNTHETIC-001',severity:'warning',blocking:false,tracking:'issue',
    canonicalResource:'/conf/synthetic',findingKind:'compatibility-advisory'
  }]};
  validatePolicy(policy);
  for(const name of ['blocking.json','deferred.json','not-applicable.json','unknown.json']){
    const fixture=JSON.parse(await readFile(join(fixtureRoot,name),'utf8'));
    const report=structuredClone(advisory);
    report.issues=[{...report.issues[0],...fixture}];
    assert.deepEqual(extractAdvisoryFindings([report],policy),[],name);
  }
  const findings=extractAdvisoryFindings(reports,policy);
  assert.equal(findings.length,1);
  assert.match(renderMachineSection(findings[0]),/g7c-machine-v1/);
  for (const [field, values] of Object.entries({
    status:['deferred','not-applicable','info','unknown','failed'],
    severity:['info','error','unknown'], level:['L2','unknown'],
    blocking:[true,undefined], tracking:['deferred','none',undefined]
  })) for (const value of values) {
    const report=structuredClone(advisory);
    report.issues[0][field]=value;
    assert.deepEqual(extractAdvisoryFindings([report],policy),[],`${field}=${value}`);
  }
  assert.throws(()=>validatePolicy({...policy,rules:[{...policy.rules[0],severity:'info'}]}),/rule/);
});

test('fingerprint is deterministic and canonical tuple components are unambiguous',()=>{
  const first=canonicalFingerprint('SF-SYNTHETIC-001','/conf/synthetic','compatibility-advisory');
  assert.equal(first,canonicalFingerprint('SF-SYNTHETIC-001','/conf/synthetic','compatibility-advisory'));
  assert.notEqual(first,canonicalFingerprint('SF-SYNTHETIC-001','/conf/synthetic','other-advisory'));
  assert.equal(first.length,64);
  assert.throws(()=>canonicalFingerprint('','/conf/synthetic','compatibility-advisory'),/fingerprint component/);
});

test('malformed, stale and incomplete report sets fail closed',async()=>{
  const malformed=JSON.parse(await readFile(join(fixtureRoot,'malformed.json'),'utf8'));
  assert.throws(()=>validateDiagnosticEnvelope(malformed,['malformed.json','unknown','L0']),/Invalid schema|Malformed|Unexpected/);
  const base=envelope('site-source-static','L1','passed');
  assert.throws(()=>validateDiagnosticEnvelope(base,['l1-static.json','wrong-stage','L1']),/Unexpected diagnostic source/);
  const stale={...base,provenance:{...base.provenance,sha:'b'.repeat(40)}};
  assert.doesNotThrow(()=>validateDiagnosticEnvelope(stale,['l1-static.json','site-source-static','L1']));
  const reports=[envelope('site-source-static','L1','passed'),envelope('site-source-contracts','L2','passed')];
  assert.equal(authoritativeRun(reports),false);
});

test('create, reuse, update, resolution candidate and reappearance plans are deterministic',()=>{
  const finding={fingerprint:canonicalFingerprint('SF-SYNTHETIC-001','/conf/synthetic','compatibility-advisory'),
    ruleId:'SF-SYNTHETIC-001',severity:'warning',blocking:false,tracking:'issue',
    canonicalResource:'/conf/synthetic',findingKind:'compatibility-advisory',
    source:'manifests/site-foundation.json',contract:'SF6.1a',evidence:'offline synthetic fixture'};
  const section=renderMachineSection(finding);
  assert.equal(plan({findings:[finding],existingIssues:[],authoritative:true})[0].action,'create');
  const body=`Human text\n${section}\nHuman footer`;
  const reuse=plan({findings:[finding],existingIssues:[{number:1,state:'open',body,user:bot}],authoritative:true});
  assert.equal(reuse[0].action,'none');
  const staleFinding={...finding,evidence:'new evidence'};
  const update=plan({findings:[staleFinding],existingIssues:[{number:1,state:'open',body,user:bot}],authoritative:true});
  assert.equal(update[0].action,'update');
  assert.match(update[0].body,/new evidence/);
  assert.match(update[0].body,/Human text/);
  const resolution=plan({findings:[],existingIssues:[{number:1,state:'open',body,user:bot}],authoritative:true});
  assert.equal(resolution[0].action,'resolution-candidate');
  const closed={number:2,state:'closed',state_reason:'completed',body,user:bot};
  assert.deepEqual(plan({findings:[finding],existingIssues:[closed],authoritative:true,absenceObserved:new Set([finding.fingerprint])}).map(p=>p.action),['reopen']);
  for (const state_reason of ['not_planned','duplicate',null]) assert.deepEqual(plan({findings:[finding],existingIssues:[{...closed,state_reason}],authoritative:true,absenceObserved:new Set([finding.fingerprint])}).map(p=>p.action),['triage-human']);
  for (const existingIssues of [[closed],[{number:1,state:'open',body,user:bot}]]) assert.deepEqual(plan({findings:[staleFinding],existingIssues,authoritative:false,absenceObserved:new Set([finding.fingerprint])}).map(p=>p.action),['non-authoritative']);
});

test('dedupe, ambiguity, pagination and spoofed markers are fail safe',()=>{
  const finding={fingerprint:canonicalFingerprint('SF-SYNTHETIC-001','/conf/synthetic','compatibility-advisory'),
    ruleId:'SF-SYNTHETIC-001',severity:'warning',blocking:false,tracking:'issue',
    canonicalResource:'/conf/synthetic',findingKind:'compatibility-advisory',
    source:'manifests/site-foundation.json',contract:'SF6.1a',evidence:'offline synthetic fixture'};
  const section=renderMachineSection(finding);
  const issues=[
    {number:1,state:'open',body:`${section}`,user:bot},
    {number:2,state:'open',body:`${section}`,user:bot}
  ];
  const plans=plan({findings:[finding],existingIssues:issues,authoritative:true});
  assert.equal(plans.some(plan=>plan.action==='triage-human'),true);
  assert.equal(plan({findings:[finding],existingIssues:[{number:3,state:'open',body:'Human text only'}],authoritative:true})[0].action,'create');
  const spoof=`Human text\nFingerprint: quality-feedback-fingerprint-v1:${finding.fingerprint}`;
  assert.equal(plan({findings:[finding],existingIssues:[{number:4,state:'open',body:spoof,user:bot}],authoritative:true})[0].action,'triage-human');
  assert.equal(plan({findings:[finding],existingIssues:[{number:4,state:'open',body:section,user:{login:'human',id:10,type:'User'}}],authoritative:true})[0].action,'triage-human');
  assert.equal(plan({findings:[finding],existingIssues:[{number:4,state:'open',body:section+section,user:bot}],authoritative:true})[0].action,'triage-human');
  const paginated=paginate([...Array(205).keys()],100,0);
  assert.equal(paginated.items.length,100);
  assert.equal(paginated.nextCursor,100);
  assert.throws(()=>paginate([],0,0),/pagination/);
});

test('no write adapter exists and root/CI boundaries stay read-only',async()=>{
  const transport=dryRunTransport();
  assert.equal(transport.mode,'dry-run');
  assert.throws(()=>transport.write(),/forbidden/);
  const workflow=await readFile(join(repo,'.github','workflows','ci.yml'),'utf8');
  assert.doesNotMatch(workflow,/issues\s*:\s*write/);
  assert.doesNotMatch(workflow,/pull_request_target|workflow_run/);
  assert.match(workflow,/quality-feedback-readonly/);
  assert.doesNotMatch(workflow,/group: quality-feedback-main/);
  assert.doesNotMatch(workflow,/GITHUB_TOKEN|gh\s+issue|github\.rest\.issues/);
  const initializer=JSON.parse(await readFile(join(repo,'initializer','package.json'),'utf8'));
  assert.doesNotMatch(initializer.files.join(','),/(^|,)scripts(\/|,)|(^|,)tests(\/|,)/);
  const reference=JSON.parse(await readFile(join(repo,'reference-project','package.json'),'utf8'));
  assert.equal(reference.scripts['quality-feedback'],undefined);
});

test('pagination requests every simulated page in state all and propagates errors',async()=>{
  const calls=[];
  const issues=await collectIssuePages(async options=>{
    calls.push(options);
    return options.page === 1 ? Array.from({length:100},(_,i)=>({number:i+1})) : [{number:101}];
  });
  assert.equal(issues.length,101);
  assert.deepEqual(calls.map(call=>call.state),['all','all']);
  await assert.rejects(collectIssuePages(async ({page})=>{
    if(page===1)return Array(100).fill({});
    throw new Error('simulated API failure');
  }),/simulated API failure/);
  const finding={fingerprint:canonicalFingerprint('SF-SYNTHETIC-001','/conf/synthetic','compatibility-advisory'),
    ruleId:'SF-SYNTHETIC-001',canonicalResource:'/conf/synthetic',findingKind:'compatibility-advisory',
    contract:'SF6.1a',evidence:'Reference profile diagnostics'};
  const section=renderMachineSection(finding);
  const pages=await collectIssuePages(async ({page})=>page===1
    ? [...Array.from({length:99},(_,i)=>({number:i+1,state:'open',body:'human'})),{number:100,state:'open',body:section,user:bot}]
    : [{number:101,state:'open',body:section,user:bot}]);
  assert.equal(plan({findings:[finding],existingIssues:pages,authoritative:true})[0].reason,'duplicate-fingerprint');
});

test('loading reports rejects mixed runAttempt and ref, including with CI expectations',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'quality-provenance-'));
  const sources=[
    ['l1-static.json','site-source-static','L1','passed'],
    ['l2-contracts.json','site-source-contracts','L2','passed'],
    ['l2-inventory.json','tenant-reference-inventory-a','L2','passed'],
    ['l3-provisioning.json','provisioning-simulation-b','L3','passed-reference-profile']
  ];
  try {
    for (const [file,stage,level,status] of sources) await writeFile(join(dir,file),JSON.stringify(envelope(stage,level,status)));
    const expected={sha,runId:'1',runAttempt:'1',ref:'refs/heads/main'};
    assert.equal(authoritativeRun(await loadDiagnosticReports(dir,expected)),true);
    for(const [key,value] of [['runAttempt','2'],['ref','refs/heads/other']]){
      const bad=envelope(sources[3][1],sources[3][2],sources[3][3]);
      bad.provenance[key]=value;
      await writeFile(join(dir,sources[3][0]),JSON.stringify(bad));
      await assert.rejects(loadDiagnosticReports(dir),/Stale diagnostic provenance/);
      await assert.rejects(loadDiagnosticReports(dir,expected),/Stale diagnostic provenance/);
    }
  } finally { await rm(dir,{recursive:true,force:true}); }
});

test('dry-run capture rejects missing report files',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'quality-feedback-'));
  try{
    await mkdir(dir,{recursive:true});
    await assert.rejects(import('../scripts/quality-feedback.mjs').then(module=>module.loadDiagnosticReports(dir)),/Missing or unreadable/);
  }finally{
    await rm(dir,{recursive:true,force:true});
  }
});

test('capture failure preserves actual validator stdout, stderr and exit status',async()=>{
  const directory=await mkdtemp(join(tmpdir(),'quality-capture-'));
  const preload=join(repo,'scripts','capture-diagnostics.cjs');
  const project=join(repo,'reference-project');
  const metadata={GITHUB_SHA:sha,GITHUB_RUN_ID:'1',GITHUB_RUN_ATTEMPT:'1',GITHUB_REF:'refs/heads/main'};
  try {
    const impossible=join(directory,'not-a-directory');
    await writeFile(impossible,'file');
    for (const script of ['static.mjs','contracts.mjs','reference-inventory.mjs','provisioning-simulation.mjs']) {
      const command=join(project,'scripts','validation',script);
      const invoke=extra=>spawnSync(process.execPath,[command],{cwd:project,encoding:'utf8',env:{...process.env,...metadata,...extra}});
      const normal=invoke({});
      const failedCapture=invoke({NODE_OPTIONS:`--require=${preload}`,G7C_DIAGNOSTICS_DIR:impossible});
      const captured=invoke({NODE_OPTIONS:`--require=${preload}`,G7C_DIAGNOSTICS_DIR:join(directory,'reports')});
      assert.deepEqual([failedCapture.status,failedCapture.stdout,failedCapture.stderr],[normal.status,normal.stdout,normal.stderr],script);
      assert.deepEqual([captured.status,captured.stdout,captured.stderr],[normal.status,normal.stdout,normal.stderr],script);
      assert.equal(normal.status,0,script);
    }
    assert.equal(authoritativeRun(await loadDiagnosticReports(join(directory,'reports'),{sha,runId:'1',runAttempt:'1',ref:'refs/heads/main'})),true);
  } finally { await rm(directory,{recursive:true,force:true}); }
});
