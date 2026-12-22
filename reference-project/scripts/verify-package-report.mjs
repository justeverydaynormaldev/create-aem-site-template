// Contrôle de parité du dist réellement utilisé par le Lab avec le ZIP natif.
import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join,relative,sep} from 'node:path';
import {walkFiles} from './validation/repository-model.mjs';
import {packageOutputDirectory,resolvePackageSelection} from './package-selection.mjs';
import {artifactPathInWorkspace} from './artifact-path.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const site=JSON.parse(await readFile(join(root,'manifests/site-foundation.json'),'utf8'));
const pkg=JSON.parse(await readFile(join(root,'package.json'),'utf8'));
const selection=resolvePackageSelection(site,process.argv.slice(2),pkg);
const output=packageOutputDirectory(root,selection,site.showcase.contentMode==='distribution');
const dist=join(root,'theme/dist');
const hash=async path=>createHash('sha256').update(await readFile(path)).digest('hex');
const report=JSON.parse(await readFile(join(output,'package-report.json'),'utf8'));
assert.equal(report.contentMode,site.showcase.contentMode,'Package report build context must match the project manifest');
const files=Object.fromEntries(await Promise.all((await walkFiles(dist)).map(async path=>[relative(dist,path).split(sep).join('/'),await hash(path)])));
assert.deepEqual(files,report.themeFilesSha256,'Lab dist and packaged theme must match exactly');
assert.equal(Object.keys(files).length,report.themeFiles);
assert.equal(report.artifact,(pkg.templateId||site.identity.templateId||pkg.name)+'-'+pkg.version+'.zip');
assert.ok(!/[\\/\r\n]/.test(report.artifact) && report.artifact !== '.' && report.artifact !== '..','Artifact must be a filename');
assert.equal(report.selection.language,selection.language);
assert.deepEqual(report.selection.languages,selection.languageIds);
assert.equal(report.selection.profile,selection.profile);
assert.equal(report.selection.showcase,selection.includeShowcase);
const defaultLanguage=site.showcase.contentMode==='distribution'
  ? site.localization.defaultLanguage
  : selection.languageIds[0];
const homeSlug=site.localization.languages.find(language=>language.id===defaultLanguage)?.homeSlug;
assert.equal(report.selectedOpenItem,`{Path}/${defaultLanguage}/${homeSlug}`);
if(site.showcase.contentMode==='distribution')assert.equal(report.selectedOpenItem,pkg.siteTemplate.openItem);
assert.equal(typeof report.provenance?.source,'string');
assert.equal(report.nativeValidation.fileVaultValidatorCount,12);
assert.equal(report.nativeValidation.fileVaultPackageMetadata,'passed');
assert.equal(report.fileVaultMetadata.packageType,'content');
const expectedGroup=pkg.groupId||'dev.everydaynormal.reference';
const expectedArtifact=(pkg.templateId||site.identity.templateId||'reference-site')+'.site';
assert.equal(report.fileVaultMetadata.group,expectedGroup);
assert.equal(report.fileVaultMetadata.name,expectedArtifact);
assert.equal(report.fileVaultMetadata.version,pkg.version);
const artifact=join(output,report.artifact);
assert.equal(await hash(artifact),report.sha256);
if(process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT,'artifact_path='+await artifactPathInWorkspace(artifact,process.env.GITHUB_WORKSPACE)+'\n');
console.log('Lab dist / native ZIP / report: PASS');
