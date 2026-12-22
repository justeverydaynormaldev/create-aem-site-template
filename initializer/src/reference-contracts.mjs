import {readFileSync} from 'node:fs';
import {existsSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const initializerRoot = resolve(fileURLToPath(new URL('../', import.meta.url)));
const manifest = JSON.parse(readFileSync(join(initializerRoot, 'package.json'), 'utf8'));
const payloadDirectory = join(initializerRoot, 'payload');
export const packagedRuntime = manifest.g6dPayloadVersion === 1 || existsSync(payloadDirectory);
export const referenceScriptsRoot = packagedRuntime
  ? join(initializerRoot, 'src/engine/reference-project/scripts')
  : resolve(initializerRoot, '../reference-project/scripts');

let contractsPromise;
export function loadReferenceContracts() {
  if (!contractsPromise) {
    const scriptUrl = name => pathToFileURL(join(referenceScriptsRoot, name));
    contractsPromise = Promise.all([
      import(scriptUrl('source-selection.mjs')),
      import(scriptUrl('package-selection.mjs')),
      import(scriptUrl('profile-materialization.mjs')),
      import(scriptUrl('identity-remapping.mjs'))
    ]).then(([selection, packageSelection, profile, identity]) => ({
      ...selection,
      ...packageSelection,
      ...profile,
      ...identity
    }));
  }
  return contractsPromise;
}

