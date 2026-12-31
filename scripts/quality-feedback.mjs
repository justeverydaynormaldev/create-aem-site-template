import {createHash} from 'node:crypto';
import {readFile, readdir} from 'node:fs/promises';
import {basename, join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const repo = fileURLToPath(new URL('../', import.meta.url));
const policyPath = join(repo, 'scripts/quality-feedback-policy.json');
const MARKER_VERSION = 'g7c-machine-v1';
const FINGERPRINT_MARKER = 'quality-feedback-fingerprint-v1';
const MACHINE_START = `<!-- ${MARKER_VERSION}:start -->`;
const MACHINE_END = `<!-- ${MARKER_VERSION}:end -->`;
const expectedReports = [
  ['l1-static.json', 'site-source-static', 'L1'],
  ['l2-contracts.json', 'site-source-contracts', 'L2'],
  ['l2-inventory.json', 'tenant-reference-inventory-a', 'L2'],
  ['l3-provisioning.json', 'provisioning-simulation-b', 'L3']
];
const safeText = /^[A-Za-z0-9._:/@\u0020\u002D]+$/u;
const forbiddenText = /(?:gh[pousr]_[A-Za-z0-9]+|github_pat_[A-Za-z0-9_]+|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|(?:^|[\/ ])(?:tmp|var\/tmp|runner\/temp)(?:[\/ ]|$))/iu;

export function canonicalFingerprint(ruleId, canonicalResource, findingKind) {
  for (const value of [ruleId, canonicalResource, findingKind]) {
    if (typeof value !== 'string' || !value || value.length > 512) throw new Error('Invalid canonical fingerprint component');
  }
  const tuple = JSON.stringify(['g7c-fingerprint-v1', ruleId, canonicalResource, findingKind]);
  return createHash('sha256').update(tuple).digest('hex');
}

export function validatePolicy(policy) {
  if (!policy || policy.schemaVersion !== 'g7c-policy-v1' || !Array.isArray(policy.rules) || policy.rules.length > 100) {
    throw new Error('Invalid quality feedback policy');
  }
  const seen = new Set();
  for (const rule of policy.rules) {
    if (!rule || typeof rule.ruleId !== 'string' || !/^SF-[A-Z0-9-]+$/.test(rule.ruleId) ||
        typeof rule.severity !== 'string' || typeof rule.canonicalResource !== 'string' ||
        typeof rule.findingKind !== 'string') throw new Error('Invalid quality feedback rule');
    if (rule.blocking !== false || rule.tracking !== 'issue') throw new Error('Ineligible quality feedback rule');
    if (safeText.test(rule.ruleId) === false || safeText.test(rule.canonicalResource) === false ||
        safeText.test(rule.findingKind) === false) throw new Error('Untrusted quality feedback rule');
    const key = JSON.stringify([rule.ruleId, rule.severity, rule.canonicalResource, rule.findingKind]);
    if (seen.has(key)) throw new Error('Duplicate quality feedback rule');
    seen.add(key);
  }
  return policy;
}

function cleanText(value, field, limit = 512) {
  if (typeof value !== 'string' || !value || value.length > limit) throw new Error(`Invalid ${field}`);
  if (!safeText.test(value) || forbiddenText.test(value)) throw new Error(`Untrusted ${field}`);
  return value;
}

export function validateDiagnosticEnvelope(report, expected) {
  if (!report || typeof report !== 'object' || Array.isArray(report)) throw new Error(`Malformed ${expected[0]}`);
  if (report.schemaVersion !== 'g7c-diagnostic-v1') throw new Error(`Invalid schema ${expected[0]}`);
  if (report.stage !== expected[1] || report.level !== expected[2]) throw new Error(`Unexpected diagnostic source ${expected[0]}`);
  if (!['passed', 'passed-reference-profile', 'failed', 'not-certified'].includes(report.status)) {
    throw new Error(`Invalid diagnostic status ${expected[0]}`);
  }
  if (!Array.isArray(report.issues) || report.issues.length > 100 || !Array.isArray(report.limitations)) {
    throw new Error(`Malformed diagnostic shape ${expected[0]}`);
  }
  if (!report.provenance || report.provenance.schemaVersion !== 'g7c-provenance-v1') {
    throw new Error(`Missing diagnostic provenance ${expected[0]}`);
  }
  for (const key of ['sha', 'runId', 'runAttempt', 'ref']) {
    if (typeof report.provenance[key] !== 'string' || !report.provenance[key]) {
      throw new Error(`Missing diagnostic provenance ${key}`);
  }
  }
  if (!/^[0-9a-f]{40,64}$/i.test(report.provenance.sha)) throw new Error(`Invalid provenance sha ${expected[0]}`);
  if (report.provenance.runId.length > 64 || report.provenance.runAttempt.length > 16) throw new Error(`Invalid provenance ${expected[0]}`);
  for (const issue of report.issues) {
    if (!issue || typeof issue !== 'object') throw new Error(`Malformed finding ${expected[0]}`);
    for (const key of ['ruleId', 'message']) {
      if (typeof issue[key] !== 'string' || !issue[key] || issue[key].length > 512) throw new Error(`Malformed finding ${key}`);
      if (forbiddenText.test(issue[key])) throw new Error(`Untrusted finding ${key}`);
    }
    if ('source' in issue) {
      if (typeof issue.source !== 'string' || issue.source.length > 512 || forbiddenText.test(issue.source)) {
        throw new Error('Untrusted finding source');
      }
    }
  }
  return report;
}

export function extractAdvisoryFindings(reports, policy) {
  validatePolicy(policy);
  const allow = new Map(policy.rules.map(rule => [
    JSON.stringify([rule.ruleId, rule.severity, rule.canonicalResource, rule.findingKind]),
    rule
  ]));
  const dedupe = new Map();
  for (const report of reports) {
    if (report.status !== 'passed' && report.status !== 'passed-reference-profile') continue;
    for (const issue of report.issues) {
      if (!issue.canonicalResource || !issue.findingKind) continue;
      if (issue.blocking !== false || issue.tracking !== 'issue') continue;
      const canonicalResource = cleanText(issue.canonicalResource, 'canonicalResource');
      const findingKind = cleanText(issue.findingKind, 'findingKind');
      const ruleId = cleanText(issue.ruleId, 'ruleId');
      const severity = cleanText(issue.severity, 'severity');
      const key = JSON.stringify([ruleId, severity, canonicalResource, findingKind]);
      if (!allow.has(key)) continue;
      const finding = {
        ruleId,
        severity,
        blocking: false,
        tracking: 'issue',
        canonicalResource,
        findingKind,
        source: cleanText(issue.source, 'source'),
        contract: issue.contract ? cleanText(issue.contract, 'contract') : 'SF6.1a',
        evidence: issue.evidence ? cleanText(issue.evidence, 'evidence') : 'local diagnostics'
      };
      const fingerprint = canonicalFingerprint(ruleId, canonicalResource, findingKind);
      if (dedupe.has(fingerprint)) continue;
      dedupe.set(fingerprint, {fingerprint, ...finding});
    }
  }
  return [...dedupe.values()].sort((a, b) => a.fingerprint.localeCompare(b.fingerprint));
}

export function paginate(items, pageSize = 100, cursor = 0) {
  if (!Array.isArray(items) || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100 ||
      !Number.isInteger(cursor) || cursor < 0) throw new Error('Invalid pagination');
  const page = items.slice(cursor, cursor + pageSize);
  return {items: page, nextCursor: cursor + page.length < items.length ? cursor + page.length : null};
}

export function renderMachineSection(finding) {
  return [
    MACHINE_START,
    `Fingerprint: ${FINGERPRINT_MARKER}:${finding.fingerprint}`,
    `Rule: ${finding.ruleId}`,
    `Ressource: ${finding.canonicalResource}`,
    `Nature: ${finding.findingKind}`,
    `Contrat: ${finding.contract}`,
    `Evidence: ${finding.evidence}`,
    `Resolution: pending human verification`,
    MACHINE_END
  ].join('\n');
}

export function replaceMachineSection(body, section) {
  if (typeof body !== 'string') throw new Error('Invalid issue body');
  const start = body.indexOf(MACHINE_START);
  const end = start === -1 ? -1 : body.indexOf(MACHINE_END, start);
  if (start === -1 || end === -1) throw new Error('Managed issue section missing');
  return body.slice(0, start) + section + body.slice(end + MACHINE_END.length);
}

export function planIssueActions({findings = [], existingIssues = [], authoritative = false, absenceObserved = new Set()} = {}) {
  if (!Array.isArray(findings) || !Array.isArray(existingIssues)) throw new Error('Invalid planner input');
  const plans = [];
  const seenFingerprints = new Map();
  for (const issue of existingIssues) {
    if (!issue || issue.pull_request || typeof issue.body !== 'string') continue;
    const matches = [...issue.body.matchAll(new RegExp(`Fingerprint: ${FINGERPRINT_MARKER}:([0-9a-f]{64})`, 'gu'))];
    for (const match of matches) {
      const fingerprint = match[1];
      const current = seenFingerprints.get(fingerprint) ?? [];
      current.push(issue);
      seenFingerprints.set(fingerprint, current);
    }
  }
  for (const [, issues] of seenFingerprints) {
    if (issues.length > 1) {
      plans.push({action: 'triage-human', reason: 'duplicate-fingerprint', issueNumbers: issues.map(issue => issue.number).sort((a, b) => a - b)});
    }
  }
  const activeFingerprints = new Map(findings.map(finding => [finding.fingerprint, finding]));
  for (const finding of findings) {
    const matches = seenFingerprints.get(finding.fingerprint) ?? [];
    if (matches.length > 1) continue;
    if (matches.length === 0) {
      plans.push({action: authoritative ? 'create' : 'none', fingerprint: finding.fingerprint, finding});
      continue;
    }
    const issue = matches[0];
    if (issue.state === 'closed') {
      if (issue.state_reason === 'not_planned' || issue.state_reason === 'duplicate') {
        plans.push({action: 'triage-human', reason: 'human-decision-required', fingerprint: finding.fingerprint, issueNumber: issue.number});
      } else if (absenceObserved.has(finding.fingerprint)) {
        plans.push({action: 'reopen', fingerprint: finding.fingerprint, issueNumber: issue.number, finding});
      } else {
        plans.push({action: 'triage-human', reason: 'reappearance-not-confirmed', fingerprint: finding.fingerprint, issueNumber: issue.number});
      }
      continue;
    }
    const section = renderMachineSection(finding);
    if (!issue.body.includes(MACHINE_START) || !issue.body.includes(MACHINE_END)) {
      plans.push({action: 'triage-human', reason: 'missing-machine-section', fingerprint: finding.fingerprint, issueNumber: issue.number});
      continue;
    }
    const start = issue.body.indexOf(MACHINE_START);
    const end = issue.body.indexOf(MACHINE_END, start);
    const existingSection = issue.body.slice(start, end + MACHINE_END.length);
    if (existingSection === section) plans.push({action: 'none', fingerprint: finding.fingerprint, issueNumber: issue.number});
    else plans.push({action: 'update', fingerprint: finding.fingerprint, issueNumber: issue.number,
      body: replaceMachineSection(issue.body, section), finding});
  }
  if (authoritative) {
    for (const [fingerprint, issues] of seenFingerprints) {
      if (activeFingerprints.has(fingerprint) || issues.length !== 1) continue;
      const issue = issues[0];
      if (issue.state !== 'open') continue;
      if (issue.body.includes('Resolution: candidate') || issue.body.includes('Resolution: resolution-candidate')) continue;
      const start = issue.body.indexOf(MACHINE_START);
      const end = start === -1 ? -1 : issue.body.indexOf(MACHINE_END, start);
      if (start === -1 || end === -1) continue;
      let section = issue.body.slice(start, end + MACHINE_END.length).replace('Resolution: pending human verification',
        'Resolution: candidate');
      plans.push({action: 'resolution-candidate', fingerprint, issueNumber: issue.number,
        body: issue.body.slice(0, start) + section + issue.body.slice(end + MACHINE_END.length)});
    }
  }
  return plans.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
}

export async function loadDiagnosticReports(directory, provenance) {
  const reports = [];
  for (const expected of expectedReports) {
    let raw;
    try {
      raw = await readFile(join(directory, expected[0]), 'utf8');
    } catch {
      throw new Error(`Missing or unreadable diagnostic ${expected[0]}`);
    }
    let report;
    try {
      report = JSON.parse(raw);
    } catch {
      throw new Error(`Malformed diagnostic ${expected[0]}`);
    }
    validateDiagnosticEnvelope(report, expected);
    if (provenance && (report.provenance.sha !== provenance.sha || report.provenance.runId !== provenance.runId)) {
      throw new Error(`Stale diagnostic provenance ${expected[0]}`);
    }
    reports.push(report);
  }
  return reports;
}

export function authoritativeRun(reports) {
  if (reports.length !== 4) return false;
  if (reports[0].status !== 'passed' || reports[1].status !== 'passed' ||
      reports[2].status !== 'passed' || reports[3].status !== 'passed-reference-profile') return false;
  return reports.every(report => report.issues.every(issue => issue.blocking !== true));
}

export function dryRunTransport() {
  return {
    mode: 'dry-run',
    write() {
      throw new Error('Live issue write is forbidden');
    }
  };
}

export async function main(argv = process.argv.slice(2)) {
  const dryRun = argv.includes('--dry-run');
  const noWrite = argv.includes('--no-write');
  const reportsIndex = argv.indexOf('--reports-dir');
  if (!dryRun || !noWrite || reportsIndex === -1) throw new Error('Reporter requires --dry-run --no-write --reports-dir');
  const directory = argv[reportsIndex + 1];
  if (!directory) throw new Error('Missing reports directory');
  const provenance = {
    sha: process.env.GITHUB_SHA,
    runId: process.env.GITHUB_RUN_ID
  };
  const reports = await loadDiagnosticReports(directory, provenance.sha && provenance.runId ? provenance : undefined);
  const policy = validatePolicy(JSON.parse(await readFile(policyPath, 'utf8')));
  const findings = extractAdvisoryFindings(reports, policy);
  const plans = planIssueActions({findings, existingIssues: [], authoritative: authoritativeRun(reports), absenceObserved: new Set()});
  if (findings.length === 0) {
    console.log(JSON.stringify({mode: 'dry-run', result: 'no-op', findings: 0, plans: plans.length}, null, 2));
  } else {
    console.log(JSON.stringify({mode: 'dry-run', result: 'plan-only', findings: findings.length, plans}, null, 2));
  }
  dryRunTransport();
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
