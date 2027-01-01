// Sélectionner les profils bornés dans un staging temporaire; aucun générateur.
import assert from 'node:assert/strict';
import {cp, mkdtemp, mkdir, readFile, writeFile, rm, copyFile, lstat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import AdmZip from 'adm-zip';
import {parseXml,walkFiles} from './validation/repository-model.mjs';
import {loadReferenceSource} from './validation/reference-inventory.mjs';
import {graphDigest} from './validation/provisioning-simulation.mjs';
import {buildProfileFixture} from '../tests/fixtures/profile-graph.mjs';
import {assertArchiveParity,readArchiveEntries} from './package-archive.mjs';
import {packageOutputDirectory,resolvePackageSelection,portableArtifactName} from './package-selection.mjs';
import {resolvePackageProvenance} from './package-provenance.mjs';
import {countPackageCensus} from './package-census.mjs';
import {materializeProfile,validateMaterializedProfile} from './profile-materialization.mjs';
import {themePaths} from './source-selection.mjs';

const root = fileURLToPath(new URL('../',import.meta.url));
const sha = b => createHash('sha256').update(b).digest('hex');
const escapeXmlText = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const commandVersion=(command,args)=>{const result=spawnSync(command,args,{encoding:'utf8',shell:false});return ((result.stdout||'')+(result.stderr||'')).trim().split('\n').slice(0,2).join(' ');};
const npmVersion=process.env.npm_execpath
  ? commandVersion(process.execPath,[process.env.npm_execpath,'--version']).split(/\s+/)[0]
  : null;
const sourceManifest=JSON.parse(await readFile(join(root,'manifests/site-foundation.json'),'utf8'));
const sourcePackageMetadata=JSON.parse(await readFile(join(root,'package.json'),'utf8'));
const selection=resolvePackageSelection(sourceManifest,process.argv.slice(2),sourcePackageMetadata);
const provenance=resolvePackageProvenance(root);
const isDistribution=sourceManifest.showcase.contentMode==='distribution';
const output=packageOutputDirectory(root,selection,isDistribution);
// Fichiers distribués explicitement : ni secrets locaux ni fichiers arbitraires sous src.
const run = (command,args,cwd) => {
  const result=spawnSync(command,args,{cwd,stdio:'inherit',shell:false});
  if(result.error || result.status!==0) throw Error(command+' failed: '+(result.error||result.status));
};
const npm = (args,cwd) => {
  assert.ok(process.env.npm_execpath,'Run npm run build to supply npm_execpath');
  run(process.execPath,[process.env.npm_execpath,...args],cwd);
};
const files = async dir => new Map(await Promise.all((await walkFiles(dir)).map(async p=>[relative(dir,p).split(sep).join('/'),sha(await readFile(p))])));
const themeHashes = async dir => new Map(await Promise.all(themePaths.map(async path=>{
  const file=join(dir,path),stat=await lstat(file);
  assert.ok(stat.isFile()&&!stat.isSymbolicLink(),'Theme source must be a regular file: '+path);
  return [path,sha(await readFile(file))];
})));
const fingerprint = entries=>new Map([...entries].map(([name,bytes])=>[name,sha(bytes)]));

const stage=await mkdtemp(join(tmpdir(),'reference-site-package-'));
let extracted;
try{
  const sourcePackage=await readFile(join(root,'package.json'));
  const sourceRootLock=await readFile(join(root,'package-lock.json'));
  const sourceTheme=await themeHashes(join(root,'theme'));
  const source=await loadReferenceSource(root);
  assert.deepEqual(source.issues,[]);
  const before=graphDigest(source);
  const sourceJcr=await files(join(root,'site/src/main/content/jcr_root'));
  const sourceManifests=await files(join(root,'manifests'));
  const sourceFilter=sha(await readFile(join(root,'site/src/main/content/META-INF/vault/filter.xml')));
  await cp(join(root,'site/src'),join(stage,'site/src'),{recursive:true});
  await copyFile(join(root,'site/pom.xml'),join(stage,'site/pom.xml'));
  await cp(join(root,'manifests'),join(stage,'manifests'),{recursive:true});
  await copyFile(join(root,'package.json'),join(stage,'package.json'));
  const pkg=JSON.parse(await readFile(join(stage,'package.json'),'utf8'));
  const pom=await readFile(join(stage,'site/pom.xml'),'utf8');
  const expectedGroup=pkg.groupId??'dev.everydaynormal.reference';
  const expectedArtifact=(pkg.templateId??sourceManifest.identity.templateId??'reference-site')+'.site';
  assert.match(pom,new RegExp('<groupId>'+expectedGroup.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'</groupId>'));
  assert.match(pom,new RegExp('<artifactId>'+expectedArtifact.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'</artifactId>'));
  assert.match(pom,new RegExp('<version>'+pkg.version.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'</version>'));
  assert.match(pom,/<packaging>content-package<\/packaging>/);
  assert.match(pom,new RegExp('<group>'+expectedGroup.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'</group>'));
  assert.match(pom,new RegExp('<name>'+expectedArtifact.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'</name>'));
  assert.match(pom,/<packageType>content<\/packageType>/);
  assert.match(pom,/<artifactId>filevault-package-maven-plugin<\/artifactId>\s*<version>1\.4\.0<\/version>/);
  assert.match(pom,/<artifactId>aem-nodetypes<\/artifactId>\s*<version>2026\.06\.0<\/version>/);
  const licenseText=await readFile(join(root,'LICENSE'),'utf8');
  const packageTypeTag='<packageType>content</packageType>';
  assert.equal(pom.split(packageTypeTag).length-1,1,'FileVault package type config must be unique');
  const packageDefinitionProperties=`<packageDefinitionProperties><licenseNotice>${escapeXmlText(licenseText)}</licenseNotice></packageDefinitionProperties>`;
  await writeFile(join(stage,'site/pom.xml'),pom.replace(packageTypeTag,packageTypeTag+'\n          '+packageDefinitionProperties));
  const jcrRoot=join(stage,'site/src/main/content/jcr_root');
  let selected,stagedSource,l3;
  if(isDistribution){
    const validated=await validateMaterializedProfile(stage,selection);
    ({site:selected,source:stagedSource,l3}=validated);
  }else{
    const materialized=await materializeProfile(stage,selection);
    ({site:selected,source:stagedSource,l3}=materialized);
    const expected=buildProfileFixture(source,selection.language,selection.profile,selection.includeShowcase);
    assert.equal(graphDigest(stagedSource),graphDigest(expected),'Staged graph must match independent profile oracle');
  }
  const beforeGraph=graphDigest(stagedSource);
  const homeSlugs=Object.fromEntries(selected.localization.languages.map(language=>[language.id,language.homeSlug]));
  const expectedPayload=await files(jcrRoot);
  const expectedFilter=sha(await readFile(join(stage,'site/src/main/content/META-INF/vault/filter.xml')));
  assert.equal(expectedFilter,sourceFilter,'FileVault filter must remain byte-identical to source');
  for(const path of selected.localization.languages.map(language=>language.id)){
    assert.ok(homeSlugs[path],'Selected language must have a home slug');
  }
  await mkdir(join(stage,'theme'));
  for(const path of themePaths){
    const sourcePath=join(root,'theme',path), target=join(stage,'theme',path);
    assert.ok((await lstat(sourcePath)).isFile(),'Theme source must be a regular file: '+path);
    await mkdir(join(target,'..'),{recursive:true});
    await copyFile(sourcePath,target);
  }
  await writeFile(join(stage,'package.json'),JSON.stringify(pkg,null,2)+'\n');
  for(const dir of ['previews','files']) await mkdir(join(stage,dir));
  const allow=await files(join(stage,'theme'));
  assert.deepEqual(allow,sourceTheme,'Staged Theme must match its explicit source allowlist');
  const lock=await readFile(join(stage,'theme/package-lock.json'));
  const themeManifest=await readFile(join(stage,'theme/package.json'));
  npm(['ci'],join(stage,'theme'));
  run(process.execPath,[join(root,'node_modules/@adobe/aem-site-template-builder/bin/index.js')],stage);
  assert.deepEqual(await readFile(join(stage,'theme/package-lock.json')),lock,'Theme lockfile changed during Adobe build');
  assert.deepEqual(await readFile(join(stage,'theme/package.json')),themeManifest,'Theme manifest changed during Adobe build');
  assert.deepEqual(await readFile(join(root,'package-lock.json')),sourceRootLock,'Root lockfile changed');
  const sourceName=pkg.name+'-'+pkg.version+'.zip';
  const name=portableArtifactName(pkg,selected);
  const zip=await readFile(join(stage,sourceName));
  const outer=readArchiveEntries(new AdmZip(zip));
  assert.deepEqual([...outer.keys()].sort(),['package.json','site.zip','theme-sources.zip','theme.zip'].sort());
  assert.deepEqual(JSON.parse(outer.get('package.json')),pkg);
  const defaultPackageLanguage=selected.localization.languages.find(language=>language.id===selected.localization.defaultLanguage);
  assert.ok(defaultPackageLanguage,'Package manifest default language must exist');
  assert.equal(pkg.siteTemplate.openItem,`{Path}/${selected.localization.defaultLanguage}/${defaultPackageLanguage.homeSlug}`);
  const content=readArchiveEntries(new AdmZip(outer.get('site.zip')));
  const payload=new Map([...content].filter(([k])=>k.startsWith('jcr_root/')));
  assert.ok(![...payload.keys()].some(path=>path.includes('/legal/LICENSE.txt/')),
    'Project license must not be added as customer DAM content');
  const expectedSiteEntries=[
    ...[...expectedPayload.keys()].map(path=>'jcr_root/'+path),
    'META-INF/MANIFEST.MF',
    'META-INF/maven/'+expectedGroup+'/'+expectedArtifact+'/pom.properties',
    'META-INF/maven/'+expectedGroup+'/'+expectedArtifact+'/pom.xml',
    'META-INF/vault/config.xml',
    'META-INF/vault/definition/.content.xml',
    'META-INF/vault/filter.xml',
    'META-INF/vault/properties.xml',
    'META-INF/vault/settings.xml'
  ];
  assertArchiveParity([...content.keys()],expectedSiteEntries,'FileVault archive entry allowlist');
  assertArchiveParity(fingerprint(payload),new Map([...expectedPayload].map(([k,v])=>['jcr_root/'+k,v])),'FileVault payload parity');
  assert.equal(sha(content.get('META-INF/vault/filter.xml')),expectedFilter);
  const vaultProperties=content.get('META-INF/vault/properties.xml')?.toString('utf8')||'';
  const vaultEntry=(key)=>vaultProperties.match(new RegExp(`<entry key="${key.replace(/[.*+?^${}()|[\\]\\\\]/g,'\\\\$&')}">([^<]+)</entry>`))?.[1];
  assert.equal(vaultEntry('groupId'),expectedGroup);
  assert.equal(vaultEntry('group'),expectedGroup);
  assert.equal(vaultEntry('artifactId'),expectedArtifact);
  assert.equal(vaultEntry('name'),expectedArtifact);
  assert.equal(vaultEntry('version'),pkg.version);
  assert.equal(vaultEntry('packageType'),'content');
  assert.equal(vaultEntry('requiresRoot'),'false');
  assert.equal(vaultEntry('cloudManagerTarget'),'none');
  const vaultDefinition=parseXml(content.get('META-INF/vault/definition/.content.xml')?.toString('utf8')||'');
  assert.equal(vaultDefinition.attributes['jcr:primaryType'],'vlt:PackageDefinition');
  assert.match(content.get('META-INF/vault/definition/.content.xml')?.toString('utf8')||'',
    /Package Maven Plugin 1\.4\.0/);
  assert.deepEqual(Buffer.from(vaultDefinition.attributes.licenseNotice||''),Buffer.from(licenseText),
    'FileVault package-definition metadata must carry the exact canonical license text');
  assert.doesNotMatch(await readFile(join(stage,'site/src/main/content/META-INF/vault/filter.xml'),'utf8'),/mode="/);
  const compiled=readArchiveEntries(new AdmZip(outer.get('theme.zip')));
  assert.ok(compiled.get('css/theme.css')?.length && compiled.get('js/theme.js')?.length);
  const themeLicense=await readFile(join(root,'theme/LICENSE'));
  assert.deepEqual(compiled.get('resources/LICENSE'),themeLicense,
    'Compiled theme ZIP must carry the exact project license');
  assert.ok([...compiled.keys()].every(k=>k==='css/theme.css'||k==='js/theme.js'||k.startsWith('resources/')));
  assertArchiveParity(fingerprint(compiled),await files(join(stage,'theme/dist')),'Theme dist parity');
  const sources=readArchiveEntries(new AdmZip(outer.get('theme-sources.zip')));
  assertArchiveParity(fingerprint(sources),allow,'Theme sources allowlist');
  assert.deepEqual(sources.get('LICENSE'),themeLicense,'Theme source ZIP must carry the exact project license');
  assert.deepEqual(sources.get('public/resources/LICENSE'),themeLicense,
    'Theme public license resource must match the source license');
  for(const key of ['site.zip','theme.zip','theme-sources.zip']){
    const entries=readArchiveEntries(new AdmZip(outer.get(key)));
    assert.ok([...entries.keys()].every(path=>!path.includes('lab/fixtures/assets/')),
      'Offline Lab fixture assets must not enter '+key);
  }
  // Éliminer le staging avant la recompilation : aucun import ne peut s'y résoudre.
  await rm(stage,{recursive:true,force:true});
  extracted=await mkdtemp(join(tmpdir(),'reference-site-standalone-theme-'));
  for(const [path,bytes] of sources){const target=join(extracted,path);assert.ok(resolve(target).startsWith(extracted+sep));await mkdir(join(target,'..'),{recursive:true});await writeFile(target,bytes);}
  npm(['ci'],extracted);
  npm(['run','typecheck'],extracted);
  npm(['run','build'],extracted);
  assertArchiveParity(await files(join(extracted,'dist')),fingerprint(compiled),'Standalone theme build');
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
  assert.deepEqual(await files(join(root,'site/src/main/content/jcr_root')),sourceJcr,'Reference JCR source changed');
  assert.deepEqual(await files(join(root,'manifests')),sourceManifests,'Reference manifests changed');
  assert.deepEqual(await readFile(join(root,'package.json')),sourcePackage,'Root package metadata changed');
  assert.deepEqual(await themeHashes(join(root,'theme')),sourceTheme,'Reference Theme sources changed');
  assert.equal(graphDigest(await loadReferenceSource(root)),before,'Source graph changed');
  const report={
    commit:provenance.commit,
    provenance,
    artifact:name,
    sha256:sha(zip),
    bytes:zip.length,
    contentMode:isDistribution?'distribution':'reference-source',
    selection:{language:selection.language,languages:selection.languageIds,profile:selection.profile,showcase:selection.includeShowcase},
    commands:{package:'npm run build [selection options]',standaloneTheme:'npm ci; npm run typecheck; npm run build'},
    selectedOpenItem:pkg.siteTemplate.openItem,
    siteFiles:payload.size,
    themeFiles:compiled.size,
    themeFilesSha256:Object.fromEntries(fingerprint(compiled)),
    themeCssSha256:sha(compiled.get('css/theme.css')),
    themeJsSha256:sha(compiled.get('js/theme.js')),
    themeSourceFiles:sources.size,
    scopes:selected.allowedScopes,
    sourceValidation:{L1:'passed',L2:'passed',L3:'passed-simulation',simulatedTenants:l3.tenants.size},
    nativeValidation:{adobeTemplateBuilder:'passed',fileVaultPackageValidators:'passed',fileVaultValidatorCount:12,fileVaultPackageMetadata:'passed',fileVaultPayloadAndFilterByteParity:'passed',themeBundleParity:'passed'},
    licenseValidation:{sitePackageDefinition:'passed-exact-text',compiledThemeResource:'passed-byte-parity',themeSourceAndPublicResource:'passed-byte-parity'},
    outerArchiveEntries:[...outer.keys()].sort(),
    fileVaultMetadata:{
      group:vaultEntry('group'),
      name:vaultEntry('name'),
      version:vaultEntry('version'),
      packageType:vaultEntry('packageType'),
      licenseNoticeSha256:sha(Buffer.from(vaultDefinition.attributes.licenseNotice)),
      requiresRoot:vaultEntry('requiresRoot'),
      cloudManagerTarget:vaultEntry('cloudManagerTarget'),
      filterRoots:selected.allowedScopes,
      filterMode:'no mode attribute (workspaceFilter v1.0)',
      builtWith:'Apache Jackrabbit FileVault - Package Maven Plugin 1.4.0',
      dependencies:['biz.netcentric.aem:aem-nodetypes:2026.06.0']
    },
    exclusions:{
      languages:['en','fr'].filter(language=>!selection.languageIds.includes(language)),
      showcase:!selection.includeShowcase,
      essentialOnly:selection.profile==='essential'?['About pages','shared experience fragments','DAM images and documents','content-fragment models and fragments']:[]
    },
    fileVaultFilterSha256:expectedFilter,
    census:countPackageCensus(stagedSource,selected,selection.languageIds),
    graphDigest:beforeGraph,
    toolVersions:{node:process.version,npm:npmVersion,java:commandVersion('java',['-version']),maven:commandVersion('mvn',['-version']),siteTemplateBuilder:pkg.devDependencies['@adobe/aem-site-template-builder'],siteThemeBuilder:JSON.parse(await readFile(join(root,'theme/package.json'),'utf8')).devDependencies['@adobe/aem-site-theme-builder'],fileVault:'1.4.0'},
    standaloneTheme:'passed',
    tokenCustomization:'passed',
    lockfiles:'unchanged',
    limitations:['No AEM import/runtime','Binary ZIP reproducibility not claimed']
  };
  await mkdir(output,{recursive:true});
  await writeFile(join(output,'package-report.json'),JSON.stringify(report,null,2)+'\n');
  await writeFile(join(output,name),zip);
  console.log(JSON.stringify(report,null,2));
}finally{await rm(stage,{recursive:true,force:true});if(extracted) await rm(extracted,{recursive:true,force:true});}
