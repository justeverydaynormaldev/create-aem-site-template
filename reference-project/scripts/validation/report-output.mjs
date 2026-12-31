import {mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

export async function writeDiagnosticReport(report, fileName) {
  const directory = process.env.G7C_DIAGNOSTICS_DIR;
  if (!directory) return;
  await mkdir(directory, {recursive: true});
  const envelope = {
    schemaVersion: 'g7c-diagnostic-v1',
    stage: report.stage,
    level: report.level,
    status: report.status,
    issues: report.issues,
    limitations: report.limitations,
    provenance: {
      schemaVersion: 'g7c-provenance-v1',
      sha: process.env.GITHUB_SHA || '0'.repeat(40),
      runId: process.env.GITHUB_RUN_ID || 'local',
      runAttempt: process.env.GITHUB_RUN_ATTEMPT || '1',
      ref: process.env.GITHUB_REF || 'refs/heads/local'
    }
  };
  await writeFile(join(directory, fileName), JSON.stringify(envelope, null, 2)+'\n', {mode: 0o600});
}
