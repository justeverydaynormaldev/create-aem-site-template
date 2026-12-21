// Contrôle de parité du dist réellement utilisé par le Lab avec le ZIP natif.
import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join,relative,sep} from 'node:path';
import {walkFiles} from './validation/repository-model.mjs';
import {packageOutputDirectory,parsePackageSelection} from './package-selection.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const selection=parsePackageSelection(process.argv.slice(2));
const output=packageOutputDirectory(root,selection);
const dist=join(root,'theme/dist');
const hash=async path=>createHash('sha256').update(await readFile(path)).digest('hex');
const report=JSON.parse(await readFile(join(output,'package-report.json'),'utf8'));
const pkg=JSON.parse(await readFile(join(root,'package.json'),'utf8'));
const files=Object.fromEntries(await Promise.all((await walkFiles(dist)).map(async path=>[relative(dist,path).split(sep).join('/'),await hash(path)])));
assert.deepEqual(files,report.themeFilesSha256,'Lab dist and packaged theme must match exactly');
assert.equal(Object.keys(files).length,report.themeFiles);
assert.equal(report.artifact,pkg.name+'-'+pkg.version+'.zip');
assert.equal(report.selection.language,selection.language);
assert.deepEqual(report.selection.languages,selection.languageIds);
assert.equal(report.selection.profile,selection.profile);
assert.equal(report.selection.showcase,selection.includeShowcase);
const artifact=join(output,report.artifact);
assert.equal(await hash(artifact),report.sha256);
if(process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT,'artifact_path=reference-project/'+relative(root,artifact).split(sep).join('/')+'\n');
console.log('Lab dist / native ZIP / report: PASS');
