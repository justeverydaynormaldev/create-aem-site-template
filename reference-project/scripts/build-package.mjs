// Sélectionner les profils bornés dans un staging temporaire; aucun générateur.
import assert from 'node:assert/strict';
import {cp, mkdtemp, mkdir, readFile, writeFile, rm, copyFile, lstat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import AdmZip from 'adm-zip';
import {walkFiles} from './validation/repository-model.mjs';
import {validate as validateStatic} from './validation/static.mjs';
import {validateContracts} from './validation/contracts.mjs';
import {loadReferenceSource} from './validation/reference-inventory.mjs';
import {graphDigest,simulateProvisioning} from './validation/provisioning-simulation.mjs';
import {buildProfileFixture} from '../tests/fixtures/profile-graph.mjs';
import {assertArchiveParity,readArchiveEntries} from './package-archive.mjs';
import {packageOutputDirectory,parsePackageSelection} from './package-selection.mjs';
import {resolvePackageProvenance} from './package-provenance.mjs';
import {countPackageCensus} from './package-census.mjs';

const root = fileURLToPath(new URL('../',import.meta.url));
const sha = b => createHash('sha256').update(b).digest('hex');
const provenance=resolvePackageProvenance(root);
const commandVersion=(command,args)=>{const result=spawnSync(command,args,{encoding:'utf8',shell:false});return ((result.stdout||'')+(result.stderr||'')).trim().split('\n').slice(0,2).join(' ');};
const selection=parsePackageSelection(process.argv.slice(2));
const output=packageOutputDirectory(root,selection);
// Fichiers distribués explicitement : ni secrets locaux ni fichiers arbitraires sous src.
const themePaths = [
  '.gitignore','.env.example','README.md','package.json','package-lock.json','tsconfig.json','vite.config.ts',
  '.github/copilot-instructions.md','.github/agents/theme.agent.md',
  '.github/skills/core-skinning/SKILL.md','.github/skills/tokens-and-hooks/SKILL.md',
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
  const pkg=JSON.parse(sourcePackage);
  const source=await loadReferenceSource(root);
  assert.deepEqual(source.issues,[]);
  const before=graphDigest(source);
  const sourceJcr=await files(join(root,'site/src/main/content/jcr_root'));
  const sourceManifests=await files(join(root,'manifests'));
  const sourceFilter=sha(await readFile(join(root,'site/src/main/content/META-INF/vault/filter.xml')));
  const site=source.manifests['site-foundation'];
  await cp(join(root,'site/src'),join(stage,'site/src'),{recursive:true});
  await copyFile(join(root,'site/pom.xml'),join(stage,'site/pom.xml'));
  await cp(join(root,'manifests'),join(stage,'manifests'),{recursive:true});
  const pom=await readFile(join(stage,'site/pom.xml'),'utf8');
  assert.match(pom,/<groupId>dev\.everydaynormal\.reference<\/groupId>/);
  assert.match(pom,/<artifactId>reference-site\.site<\/artifactId>/);
  assert.match(pom,/<version>0\.1\.0<\/version>/);
  assert.match(pom,/<packaging>content-package<\/packaging>/);
  assert.match(pom,/<group>dev\.everydaynormal\.reference<\/group>/);
  assert.match(pom,/<name>reference-site\.site<\/name>/);
  assert.match(pom,/<packageType>content<\/packageType>/);
  assert.match(pom,/<artifactId>filevault-package-maven-plugin<\/artifactId>\s*<version>1\.4\.0<\/version>/);
  assert.match(pom,/<artifactId>aem-nodetypes<\/artifactId>\s*<version>2026\.06\.0<\/version>/);
  const jcrRoot=join(stage,'site/src/main/content/jcr_root');
  const selected=JSON.parse(JSON.stringify(site));
  selected.contentProfile=selection.profile;
  selected.includeShowcase=selection.includeShowcase;
  selected.showcase.contentMode='distribution';
  selected.localization.languages=selected.localization.languages.filter(language=>selection.languageIds.includes(language.id));
  selected.localization.defaultLanguage=selected.localization.languages[0].id;
  selected.localization.profile=selection.languageIds.length===1?'unilingual':'multilingual';
  const homeSlugs=Object.fromEntries(selected.localization.languages.map(language=>[language.id,language.homeSlug]));
  const nodePath=path=>join(jcrRoot,...path.split('/'));
  const removeNode=async path=>{
    const target=nodePath(path),stat=await lstat(target);
    assert.ok(stat.isDirectory()&&!stat.isSymbolicLink(),'Expected a staged directory at '+path);
    await rm(target,{recursive:true});
  };
  const editNode=async(path,edit)=>{
    const file=nodePath(path)+'/.content.xml';
    const original=await readFile(file,'utf8');
    const updated=edit(original);
    if(updated!==original)await writeFile(file,updated);
  };
  const changeAttribute=(xml,name,value)=>{
    const pattern=new RegExp(`\\s${name.replace(/[.*+?^${}()|[\\]\\\\]/g,'\\\\$&')}="[^"]*"`);
    const matches=xml.match(new RegExp(pattern.source,'g'))??[];
    assert.equal(matches.length,1,'Expected one '+name+' property');
    return xml.replace(pattern,` ${name}="${value}"`);
  };
  const removeElement=(xml,name)=>{
    const pattern=new RegExp(`\\s*<${name}\\b[^>]*?\\/>|\\s*<${name}\\b[^>]*>[\\s\\S]*?<\\/${name}>`);
    const matches=xml.match(new RegExp(pattern.source,'g'))??[];
    assert.equal(matches.length,1,'Expected one '+name+' child');
    return xml.replace(pattern,'');
  };
  for(const language of ['en','fr']){
    if(!selection.languageIds.includes(language)){
      for(const path of [
        `${selected.tenant.contentRoot.slice(1)}/${language}`,
        `content/experience-fragments/${selected.tenant.id}/${language}`,
        `content/dam/${selected.tenant.id}/documents/${language}`,
        `content/dam/${selected.tenant.id}/fragments/${language}`
      ]) await removeNode(path);
    }
  }
  if(selection.languageIds.length===1){
    const language=selection.languageIds[0],id=selected.tenant.id;
    await editNode(`content/${id}`,xml=>changeAttribute(xml,'cq:redirectTarget',`${selected.tenant.contentRoot}/${language}`));
    await editNode(`content/${id}/${language}`,xml=>changeAttribute(xml,'cq:redirectTarget',`${selected.tenant.contentRoot}/${language}/${homeSlugs[language]}`));
    const structures=[
      `conf/${id}/settings/wcm/template-types/standard-page/structure`,
      `conf/${id}/settings/wcm/templates/home-page/structure`,
      `conf/${id}/settings/wcm/templates/content-page/structure`,
      `conf/${id}/settings/wcm/templates/article-page/structure`
    ];
    let shellReferences=0;
    for(const path of structures){
      if(language==='fr')await editNode(path,xml=>xml.replaceAll(
          `/content/experience-fragments/${id}/en/`,
          `/content/experience-fragments/${id}/${language}/`
        ));
      const xml=await readFile(nodePath(path)+'/.content.xml','utf8');
      shellReferences+=xml.match(new RegExp(`/content/experience-fragments/${id}/${language}/(?:header|footer)/master`,'g'))?.length??0;
    }
    assert.equal(shellReferences,8,'Standard templates must bind both shells to the selected language');
    await editNode(`content/experience-fragments/${id}/${language}/header/master`,xml=>removeElement(xml,'languages'));
    if(selection.includeShowcase){
      await editNode(`content/${id}/${language}/showcase/navigation`,xml=>removeElement(xml,'languages'));
    }
  }
  if(!selection.includeShowcase){
    for(const language of selection.languageIds) await removeNode(`${selected.tenant.contentRoot.slice(1)}/${language}/showcase`);
  }
  if(selection.profile==='essential'){
    const id=selected.tenant.id;
    await removeNode(`content/dam/${id}/images`);
    await removeNode(`content/dam/${id}/documents`);
    await removeNode(`conf/${id}/settings/dam/cfm/models/content-item`);
    for(const language of selection.languageIds){
      const about=language==='en'?'about':'a-propos';
      await removeNode(`${selected.tenant.contentRoot.slice(1)}/${language}/${about}`);
      await removeNode(`content/experience-fragments/${id}/${language}/shared`);
      await removeNode(`content/dam/${id}/fragments/${language}`);
      await editNode(`${selected.tenant.contentRoot.slice(1)}/${language}/${homeSlugs[language]}`,xml=>{
        let updated=removeElement(xml,'section');
        updated=removeElement(updated,'actions');
        for(const [name,value] of [
          ['fileReference',null],['alt',null],['altValueFromDAM',null],['isDecorative',null],['actionsEnabled','{Boolean}false']
        ]){
          if(value===null){
            const pattern=new RegExp(`\\s${name}="[^"]*"`);
            assert.equal(updated.match(new RegExp(pattern.source,'g'))?.length,1,'Expected one '+name+' property');
            updated=updated.replace(pattern,'');
          }else updated=changeAttribute(updated,name,value);
        }
        return updated;
      });
    }
  }
  const contentModels=JSON.parse(await readFile(join(stage,'manifests/content-model-catalog.json'),'utf8'));
  if(selection.profile==='essential') contentModels.items=[];
  else if(selection.languageIds.length===1){
    for(const model of contentModels.items){
      for(const key of ['fragments','allowedModelFolders']){
        model.references[key]=model.references[key].filter(path=>path.includes(`/fragments/${selection.languageIds[0]}/`));
      }
    }
  }
  const assets=JSON.parse(await readFile(join(stage,'manifests/asset-catalog.json'),'utf8'));
  assets.items=assets.items.filter(asset=>asset.profiles.includes(selection.profile)&&
    (asset.localization==='shared'||selection.languageIds.includes(asset.localization)));
  await writeFile(join(stage,'manifests/site-foundation.json'),JSON.stringify(selected,null,2)+'\n');
  await writeFile(join(stage,'manifests/content-model-catalog.json'),JSON.stringify(contentModels,null,2)+'\n');
  await writeFile(join(stage,'manifests/asset-catalog.json'),JSON.stringify(assets,null,2)+'\n');
  pkg.siteTemplate.openItem=`{Path}/${selected.localization.defaultLanguage}/${selected.localization.languages[0].homeSlug}`;
  const expected=buildProfileFixture(source,selection.language,selection.profile,selection.includeShowcase);
  assert.equal(selected.showcase.contentMode,'distribution');
  assert.deepEqual(await validateStatic(stage),[],'Selected staging must pass source-level L1 validation');
  assert.deepEqual(await validateContracts(stage),[]);
  const stagedSource=await loadReferenceSource(stage);
  assert.deepEqual(stagedSource.issues,[]);
  const beforeGraph=graphDigest(stagedSource);
  assert.equal(beforeGraph,graphDigest(expected),'Staged graph must match independent profile oracle');
  const l3=simulateProvisioning(stagedSource);
  assert.deepEqual(l3.issues,[],'Selected staging must pass applicable L3 simulation');
  assert.equal(l3.tenants.size,2);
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
  const name=pkg.name+'-'+pkg.version+'.zip';
  const zip=await readFile(join(stage,name));
  const outer=readArchiveEntries(new AdmZip(zip));
  assert.deepEqual([...outer.keys()].sort(),['package.json','site.zip','theme-sources.zip','theme.zip'].sort());
  assert.deepEqual(JSON.parse(outer.get('package.json')),pkg);
  assert.equal(pkg.siteTemplate.openItem,`{Path}/${selected.localization.defaultLanguage}/${selected.localization.languages[0].homeSlug}`);
  const content=readArchiveEntries(new AdmZip(outer.get('site.zip')));
  const payload=new Map([...content].filter(([k])=>k.startsWith('jcr_root/')));
  const expectedSiteEntries=[
    ...[...expectedPayload.keys()].map(path=>'jcr_root/'+path),
    'META-INF/MANIFEST.MF',
    'META-INF/maven/dev.everydaynormal.reference/reference-site.site/pom.properties',
    'META-INF/maven/dev.everydaynormal.reference/reference-site.site/pom.xml',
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
  assert.equal(vaultEntry('groupId'),'dev.everydaynormal.reference');
  assert.equal(vaultEntry('group'),'dev.everydaynormal.reference');
  assert.equal(vaultEntry('artifactId'),'reference-site.site');
  assert.equal(vaultEntry('name'),'reference-site.site');
  assert.equal(vaultEntry('version'),'0.1.0');
  assert.equal(vaultEntry('packageType'),'content');
  assert.equal(vaultEntry('requiresRoot'),'false');
  assert.equal(vaultEntry('cloudManagerTarget'),'none');
  const vaultDefinition=content.get('META-INF/vault/definition/.content.xml')?.toString('utf8')||'';
  assert.match(vaultDefinition,/vlt:PackageDefinition/);
  assert.match(vaultDefinition,/Package Maven Plugin 1\.4\.0/);
  assert.doesNotMatch(await readFile(join(stage,'site/src/main/content/META-INF/vault/filter.xml'),'utf8'),/mode="/);
  const compiled=readArchiveEntries(new AdmZip(outer.get('theme.zip')));
  assert.ok(compiled.get('css/theme.css')?.length && compiled.get('js/theme.js')?.length);
  assert.ok([...compiled.keys()].every(k=>k==='css/theme.css'||k==='js/theme.js'||k.startsWith('resources/')));
  assertArchiveParity(fingerprint(compiled),await files(join(stage,'theme/dist')),'Theme dist parity');
  const sources=readArchiveEntries(new AdmZip(outer.get('theme-sources.zip')));
  assertArchiveParity(fingerprint(sources),allow,'Theme sources allowlist');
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
    outerArchiveEntries:[...outer.keys()].sort(),
    fileVaultMetadata:{
      group:vaultEntry('group'),
      name:vaultEntry('name'),
      version:vaultEntry('version'),
      packageType:vaultEntry('packageType'),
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
    toolVersions:{node:process.version,npm:process.env.npm_config_user_agent?.match(/npm\/([\d.]+)/)?.[1]??null,java:commandVersion('java',['-version']),maven:commandVersion('mvn',['-version']),siteTemplateBuilder:pkg.devDependencies['@adobe/aem-site-template-builder'],siteThemeBuilder:JSON.parse(await readFile(join(root,'theme/package.json'),'utf8')).devDependencies['@adobe/aem-site-theme-builder'],fileVault:'1.4.0'},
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
