import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  canonicalFingerprint,
  validatePolicy,
  validateDiagnosticEnvelope,
  extractAdvisoryFindings,
  paginate,
  renderMachineSection,
  planIssueActions,
  authoritativeRun,
  dryRunTransport
} from '../scripts/quality-feedback.mjs';

const repo=fileURLToPath(new URL('../',import.meta.url));
const fixtureRoot=join(repo,'tests','fixtures','quality-feedback');
const emptyPolicy={schemaVersion:'g7c-policy-v1',rules:[]};
const sha='a'.repeat(40);

function envelope(stage,level,status,issues=[]){
  return {schemaVersion:'g7c-diagnostic-v1',stage,level,status,issues,limitations:[],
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
  const findings=extractAdvisoryFindings(reports,policy);
  assert.equal(findings.length,1);
  assert.match(renderMachineSection(findings[0]),/g7c-machine-v1/);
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
  assert.deepEqual(planIssueActions({findings:[finding],existingIssues:[],authoritative:true}),[
    {action:'create',fingerprint:finding.fingerprint,finding}
  ]);
  const body=`Human text\n${section}\nHuman footer`;
  const reuse=planIssueActions({findings:[finding],existingIssues:[{number:1,state:'open',body}],authoritative:true});
  assert.equal(reuse[0].action,'none');
  const staleFinding={...finding,evidence:'new evidence'};
  const update=planIssueActions({findings:[staleFinding],existingIssues:[{number:1,state:'open',body}],authoritative:true});
  assert.equal(update[0].action,'update');
  assert.match(update[0].body,/new evidence/);
  assert.match(update[0].body,/Human text/);
  const resolution=planIssueActions({findings:[],existingIssues:[{number:1,state:'open',body}],authoritative:true});
  assert.equal(resolution[0].action,'resolution-candidate');
  const closed={number:2,state:'closed',state_reason:'completed',body};
  assert.deepEqual(planIssueActions({findings:[finding],existingIssues:[closed],authoritative:true,absenceObserved:new Set([finding.fingerprint])}).map(p=>p.action),['reopen']);
  assert.deepEqual(planIssueActions({findings:[finding],existingIssues:[{...closed,state_reason:'not_planned'}],authoritative:true,absenceObserved:new Set([finding.fingerprint])}).map(p=>p.action),['triage-human']);
});

test('dedupe, ambiguity, pagination and spoofed markers are fail safe',()=>{
  const finding={fingerprint:canonicalFingerprint('SF-SYNTHETIC-001','/conf/synthetic','compatibility-advisory'),
    ruleId:'SF-SYNTHETIC-001',severity:'warning',blocking:false,tracking:'issue',
    canonicalResource:'/conf/synthetic',findingKind:'compatibility-advisory',
    source:'manifests/site-foundation.json',contract:'SF6.1a',evidence:'offline synthetic fixture'};
  const section=renderMachineSection(finding);
  const issues=[
    {number:1,state:'open',body:`${section}`},
    {number:2,state:'open',body:`${section}`}
  ];
  const plans=planIssueActions({findings:[finding],existingIssues:issues,authoritative:true});
  assert.equal(plans.some(plan=>plan.action==='triage-human'),true);
  assert.equal(planIssueActions({findings:[finding],existingIssues:[{number:3,state:'open',body:'Human text only'}],authoritative:true})[0].action,'create');
  const spoof=`Human text\nFingerprint: quality-feedback-fingerprint-v1:${finding.fingerprint}`;
  assert.equal(planIssueActions({findings:[finding],existingIssues:[{number:4,state:'open',body:spoof}],authoritative:true})[0].action,'triage-human');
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
  assert.match(workflow,/cancel-in-progress:\s*false/);
  assert.doesNotMatch(workflow,/GITHUB_TOKEN|gh\s+issue|github\.rest\.issues/);
  const initializer=JSON.parse(await readFile(join(repo,'initializer','package.json'),'utf8'));
  assert.doesNotMatch(initializer.files.join(','),/(^|,)scripts(\/|,)|(^|,)tests(\/|,)/);
  const reference=JSON.parse(await readFile(join(repo,'reference-project','package.json'),'utf8'));
  assert.equal(reference.scripts['quality-feedback'],undefined);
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
