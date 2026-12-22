import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const metadata = JSON.parse(readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8'));

export const initializerName = metadata.name;
export const initializerVersion = metadata.version;
