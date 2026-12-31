const {mkdirSync, writeFileSync} = require('node:fs');
const {join, resolve} = require('node:path');

const validators = new Map([
  ['static.mjs', 'l1-static.json'],
  ['contracts.mjs', 'l2-contracts.json'],
  ['reference-inventory.mjs', 'l2-inventory.json'],
  ['provisioning-simulation.mjs', 'l3-provisioning.json']
].map(([script, report]) => [resolve(__dirname, '../reference-project/scripts/validation', script), report]));
const reportName = process.argv[1] && validators.get(resolve(process.argv[1]));
const directory = process.env.G7C_DIAGNOSTICS_DIR;
const {GITHUB_SHA: sha, GITHUB_RUN_ID: runId, GITHUB_RUN_ATTEMPT: runAttempt, GITHUB_REF: ref} = process.env;

if (reportName && directory && sha && runId && runAttempt && ref) {
  const original = console.log;
  console.log = function (...args) {
    original.apply(this, args);
    try {
      if (args.length !== 1 || typeof args[0] !== 'string') return;
      const report = JSON.parse(args[0]);
      const envelope = {
        ...report,
        schemaVersion: 'g7c-diagnostic-v1',
        provenance: {schemaVersion: 'g7c-provenance-v1', sha, runId, runAttempt, ref}
      };
      mkdirSync(directory, {recursive: true});
      writeFileSync(join(directory, reportName), JSON.stringify(envelope, null, 2) + '\n', {flag: 'wx', mode: 0o600});
    } catch {
      // La capture auxiliaire ne modifie jamais la sortie ni le code des validateurs.
    }
  };
}
