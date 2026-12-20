// Batch A : sélectionner uniquement le Starter EN/FR existant; aucun générateur.
import assert from 'node:assert/strict';
import {cp, mkdtemp, mkdir, readFile, writeFile, rm, copyFile, lstat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import AdmZip from 'adm-zip';
import {walkFiles} from './validation/repository-model.mjs';
import {validateContracts} from './validation/contracts.mjs';
import {loadReferenceSource} from './validation/reference-inventory.mjs';
import {graphDigest} from './validation/provisioning-simulation.mjs';
import {buildProfileFixture} from '../tests/fixtures/profile-graph.mjs';

const root = fileURLToPath(new URL('../',import.meta.url));
const sha = b => createHash('sha256').update(b).digest('hex');
// Fichiers distribués explicitement : ni secrets locaux ni fichiers arbitraires sous src.
const themePaths = [
  '.gitignore','.env.example','README.md','package.json','package-lock.json','tsconfig.json','vite.config.ts',
  'src/theme.ts','src/theme.scss','src/components/_content.scss','src/components/_navigation.scss','src/components/_teaser.scss',
  'src/foundations/_base.scss','src/layout/_container.scss','src/tokens/_context.scss','src/tokens/_primitives.scss','src/tokens/_semantic.scss'
];
const run = (command,args,cwd) => {
  const result=spawnSync(command,args,{cwd,stdio:'inherit',shell:false});
  if(result.error || result.status!==0) throw Error(command+' failed: '+(result.error||result.status));
};
const npm = (args,cwd) => {
  assert.ok(process.env.npm_execpath,'Run npm run build to supply npm_execpath');
  run(process.execPath,[process.env.npm_execpath,...args],cwd);
};
const files = async dir => new Map(await Promise.all((await walkFiles(dir)).map(async p=>[relative(dir,p).split(sep).join('/'),sha(await readFile(p))])));
const safeEntries = zip => {
  const seen=new Set(), entries=new Map();
  for(const e of zip.getEntries()){
    const name=e.entryName;
    assert.ok(name && !name.startsWith('/') && !name.includes('\\') && !/^[a-z]:/i.test(name) && !name.split('/').includes('..') && !name.split('/').includes('.'),name);
    assert.ok(!seen.has(name),'Duplicate archive path '+name); seen.add(name);
    assert.notEqual((e.attr>>>16)&0o170000,0o120000,'Symlink '+name);
    if(!e.isDirectory) entries.set(name,e.getData());
  }
  return entries;
};
const fingerprint = entries=>new Map([...entries].map(([name,bytes])=>[name,sha(bytes)]));
const compare = (actual,expected,label)=>assert.deepEqual([...actual].sort(),[...expected].sort(),label);

assert.deepEqual(process.argv.slice(2),[],'Batch A supports default Starter EN/FR only; profile selection expands in Batch C.');
const stage=await mkdtemp(join(tmpdir(),'reference-site-package-'));
let extracted;
try{
  const pkg=JSON.parse(await readFile(join(root,'package.json'),'utf8'));
  const source=await loadReferenceSource(root);
  assert.deepEqual(source.issues,[]);
  const before=graphDigest(source);
  const site=source.manifests['site-foundation'];
  assert.equal(site.contentProfile,'starter');
  assert.equal(site.localization.profile,'multilingual');
  assert.deepEqual(site.localization.languages.map(l=>l.id),['en','fr']);
  assert.equal(site.includeShowcase,false);
  assert.equal(site.showcase.contentMode,'reference-source');
  await cp(join(root,'site/src'),join(stage,'site/src'),{recursive:true});
  await copyFile(join(root,'site/pom.xml'),join(stage,'site/pom.xml'));
  await cp(join(root,'manifests'),join(stage,'manifests'),{recursive:true});
  const expected=buildProfileFixture(source,'en-fr','starter',false);
  const selected=structuredClone(site);
  selected.showcase.contentMode='distribution';
  for(const language of selected.localization.languages){
    await rm(join(stage,'site/src/main/content/jcr_root',selected.tenant.contentRoot.slice(1),language.id,'showcase'),{recursive:true});
  }
  await writeFile(join(stage,'manifests/site-foundation.json'),JSON.stringify(selected,null,2)+'\n');
  assert.deepEqual(await validateContracts(stage),[]);
  const stagedSource=await loadReferenceSource(stage);
  assert.equal(graphDigest(stagedSource),graphDigest(expected),'Staged graph must match existing profile oracle');
  const expectedPayload=await files(join(stage,'site/src/main/content/jcr_root'));
  const expectedFilter=sha(await readFile(join(stage,'site/src/main/content/META-INF/vault/filter.xml')));
  await mkdir(join(stage,'theme'));
  for(const path of themePaths){
    const sourcePath=join(root,'theme',path), target=join(stage,'theme',path);
    assert.ok((await lstat(sourcePath)).isFile(),'Theme source must be a regular file: '+path);
    await mkdir(join(target,'..'),{recursive:true});
    await copyFile(sourcePath,target);
  }
  await copyFile(join(root,'package.json'),join(stage,'package.json'));
  for(const dir of ['previews','files']) await mkdir(join(stage,dir));
  const allow=await files(join(stage,'theme'));
  const lock=await readFile(join(stage,'theme/package-lock.json'));
  const themeManifest=await readFile(join(stage,'theme/package.json'));
  const rootLock=await readFile(join(root,'package-lock.json'));
  npm(['ci'],join(stage,'theme'));
  run(process.execPath,[join(root,'node_modules/@adobe/aem-site-template-builder/bin/index.js')],stage);
  assert.deepEqual(await readFile(join(stage,'theme/package-lock.json')),lock,'Theme lockfile changed during Adobe build');
  assert.deepEqual(await readFile(join(stage,'theme/package.json')),themeManifest,'Theme manifest changed during Adobe build');
  assert.deepEqual(await readFile(join(root,'package-lock.json')),rootLock,'Root lockfile changed');
  const name=pkg.name+'-'+pkg.version+'.zip';
  const zip=await readFile(join(stage,name));
  const outer=safeEntries(new AdmZip(zip));
  assert.deepEqual([...outer.keys()].sort(),['package.json','site.zip','theme-sources.zip','theme.zip'].sort());
  assert.deepEqual(JSON.parse(outer.get('package.json')),pkg);
  const content=safeEntries(new AdmZip(outer.get('site.zip')));
  const payload=new Map([...content].filter(([k])=>k.startsWith('jcr_root/')));
  compare(fingerprint(payload),new Map([...expectedPayload].map(([k,v])=>['jcr_root/'+k,v])),'FileVault payload parity');
  assert.equal(sha(content.get('META-INF/vault/filter.xml')),expectedFilter);
  assert.match(content.get('META-INF/vault/properties.xml').toString(),/<entry key="packageType">content<\/entry>/);
  const compiled=safeEntries(new AdmZip(outer.get('theme.zip')));
  assert.ok(compiled.get('css/theme.css')?.length && compiled.get('js/theme.js')?.length);
  assert.ok([...compiled.keys()].every(k=>k==='css/theme.css'||k==='js/theme.js'||k.startsWith('resources/')));
  compare(fingerprint(compiled),await files(join(stage,'theme/dist')),'Theme dist parity');
  const sources=safeEntries(new AdmZip(outer.get('theme-sources.zip')));
  compare(fingerprint(sources),allow,'Theme sources allowlist');
  // Éliminer le staging avant la recompilation : aucun import ne peut s'y résoudre.
  await rm(stage,{recursive:true,force:true});
  extracted=await mkdtemp(join(tmpdir(),'reference-site-standalone-theme-'));
  for(const [path,bytes] of sources){const target=join(extracted,path);assert.ok(resolve(target).startsWith(extracted+sep));await mkdir(join(target,'..'),{recursive:true});await writeFile(target,bytes);}
  npm(['ci'],extracted);
  npm(['run','typecheck'],extracted);
  npm(['run','build'],extracted);
  compare(await files(join(extracted,'dist')),fingerprint(compiled),'Standalone theme build');
  // Prouver que l'artefact est réellement personnalisable sans changer le JCR.
  const tokenPath=join(extracted,'src/tokens/_primitives.scss');
  const tokenSource=await readFile(tokenPath,'utf8');
  const tokenPattern=/--brand-accent\s*:\s*([^;]+);/;
  const current=compiled.get('css/theme.css').toString().match(tokenPattern)?.[1].trim();
  assert.ok(current && tokenPattern.test(tokenSource),'Theme must expose the accent token');
  const replacement=current.toLowerCase()==='#184773'?'#315b4a':'#184773';
  await writeFile(tokenPath,tokenSource.replace(tokenPattern,'--brand-accent: '+replacement+';'));
  npm(['run','build'],extracted);
  const changedCss=await readFile(join(extracted,'dist/css/theme.css'),'utf8');
  assert.equal(changedCss.match(tokenPattern)?.[1].trim(),replacement,'Token customization must reach compiled CSS');
  assert.notEqual(sha(changedCss),sha(compiled.get('css/theme.css')));
  assert.equal(graphDigest(await loadReferenceSource(root)),before,'Source graph changed');
  const output=join(root,'dist');
  await mkdir(output,{recursive:true});
  await writeFile(join(output,name),zip);
  const report={commit:process.env.GITHUB_SHA||null,artifact:name,sha256:sha(zip),bytes:zip.length,siteFiles:payload.size,themeFiles:compiled.size,themeFilesSha256:Object.fromEntries(fingerprint(compiled)),themeCssSha256:sha(compiled.get('css/theme.css')),themeJsSha256:sha(compiled.get('js/theme.js')),themeSourceFiles:sources.size,scopes:selected.allowedScopes,showcase:false,profile:'starter EN/FR',graphDigest:graphDigest(stagedSource),standaloneTheme:'passed',tokenCustomization:'passed',lockfiles:'unchanged',limitations:['No AEM import/runtime','Only Starter EN/FR without Showcase materialized; full profiles Batch C/#8/#9','Binary ZIP reproducibility not claimed']};
  await writeFile(join(output,'package-report.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report,null,2));
}finally{await rm(stage,{recursive:true,force:true});if(extracted) await rm(extracted,{recursive:true,force:true});}
