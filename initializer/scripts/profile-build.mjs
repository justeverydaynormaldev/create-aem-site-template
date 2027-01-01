import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {cp,mkdtemp,readdir,rm,mkdir,readFile,writeFile,lstat,copyFile} from 'node:fs/promises';
import {basename,dirname,join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {materializeIdentity} from '../../reference-project/scripts/identity-remapping.mjs';
import {materializeProfile} from '../../reference-project/scripts/profile-materialization.mjs';
import {packageOutputDirectory,parsePackageSelection} from '../../reference-project/scripts/package-selection.mjs';
import {themePaths} from '../../reference-project/scripts/source-selection.mjs';
import {buildMaintainerConfiguration,validateG7BEvidenceAggregate} from './g7b-evidence.mjs';
import {verifyProvenance} from '../src/generate.mjs';
import {validateMaterializedProfile} from '../../reference-project/scripts/profile-materialization.mjs';
import {loadReferenceSource} from '../../reference-project/scripts/validation/reference-inventory.mjs';
import {countPackageCensus} from '../../reference-project/scripts/package-census.mjs';

const sourceRoot=fileURLToPath(new URL('../../reference-project/',import.meta.url));
const sourceManifest=JSON.parse(await readFile(join(sourceRoot,'manifests/site-foundation.json'),'utf8'));
assert.equal(sourceManifest.showcase.contentMode,'reference-source','Maintainer profile proof requires the complete reference-source');
if(!process.env.G6D_TARBALL)throw new Error('G6D_TARBALL is required; direct-copy fallback is disabled');
const g6dReportPath=join(dirname(resolve(process.env.G6D_TARBALL)),'g6d-pack-report.json');
const temporary=await mkdtemp(join(tmpdir(),'G6 B external profile proof with spaces-'));
const evidenceOutput=resolve(process.env.G7B_OUTPUT_DIR||await mkdtemp(join(tmpdir(),'g7b-profile-evidence-')));
const ignored=new Set(['.git','node_modules','dist','target']);
const matrixScenarios=[
  {name:'G7-B Essential EN',directory:'g7b-essential-en',selection:{language:'en',profile:'essential',includeShowcase:false}},
  {name:'G7-B Essential FR Alpha',directory:'g7b-essential-fr-alpha',selection:{language:'fr',profile:'essential',includeShowcase:false},identity:{
    templateId:'alpha-essential-template',tenantId:'alpha',npmName:'essential-fr-alpha',title:'Alpha & Essential Site',
    description:'G7-B FR Essential external proof.',createdBy:'G7-B maintainer proof',version:'1.2.3',
    groupId:'org.example.proof.alpha',themeName:'alpha-essential-theme',themeVersion:'1.2.4',
    defaultLanguage:'fr',homeSlugs:{en:'start-here',fr:'bienvenue'}
  }},
  {name:'G7-B Essential EN-FR',directory:'g7b-essential-en-fr',selection:{language:'en-fr',profile:'essential',includeShowcase:false}},
  {name:'G7-B Starter EN',directory:'g7b-starter-en',selection:{language:'en',profile:'starter',includeShowcase:false}},
  {name:'G7-B Starter FR',directory:'g7b-starter-fr',selection:{language:'fr',profile:'starter',includeShowcase:false}},
  {name:'G7-B Starter EN-FR Shared Slug',directory:'g7b-starter-en-fr-shared',selection:{language:'en-fr',profile:'starter',includeShowcase:false},identity:{
    templateId:'shared-slug-template',tenantId:'shared-slug-tenant',npmName:'shared-slug-template',
    title:'Shared Slug Starter',description:'G7-A bilingual Starter external proof.',createdBy:'G7-A maintainer proof',
    version:'1.2.3',groupId:'org.example.proof.shared',themeName:'shared-slug-theme',themeVersion:'1.2.3',
    defaultLanguage:'fr',homeSlugs:{en:'accueil',fr:'accueil'}
  }},
  {name:'G7-B Starter+Showcase EN',directory:'g7b-starter-showcase-en',selection:{language:'en',profile:'starter',includeShowcase:true}},
  {name:'G7-B Starter+Showcase FR',directory:'g7b-starter-showcase-fr',selection:{language:'fr',profile:'starter',includeShowcase:true}},
  {name:'G7-B Starter+Showcase EN-FR',directory:'g7b-starter-showcase-en-fr',selection:{language:'en-fr',profile:'starter',includeShowcase:true}}
];
const complementScenarios=[
  {name:'G6-A Essential EN pre-identity complement',directory:'historical essential en',selection:{language:'en',profile:'essential',includeShowcase:false},complement:true},
  {name:'G6-B Starter EN-FR Bravo complement',directory:'identity bravo starter en fr',selection:{language:'en-fr',profile:'starter',includeShowcase:false},complement:true,identity:{
    templateId:'bravo-starter-template',tenantId:'bravo',npmName:'starter-fr-bravo',title:'Bravo & Starter Site',
    description:'G6-B bilingual Starter external proof.',createdBy:'G6-B maintainer proof',version:'2.3.4',
    groupId:'com.example.proof.bravo',themeName:'bravo-starter-theme',themeVersion:'2.3.5',
    defaultLanguage:'fr',homeSlugs:{en:'start-here',fr:'bienvenue'}
  }}
];
const scenarios=[...matrixScenarios,...complementScenarios];
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const g6dPackReport=JSON.parse(await readFile(g6dReportPath,'utf8'));
const tarballBytes=await readFile(resolve(process.env.G6D_TARBALL));
assert.equal(sha(tarballBytes),g6dPackReport.tarball.sha256,'G7-B tarball must match the G6-D pack report');
const tarEntries=spawnSync('tar',['-tzf',resolve(process.env.G6D_TARBALL)],{encoding:'utf8',shell:false});
assert.equal(tarEntries.status,0,'Tarball inventory must be readable');
assert.doesNotMatch(tarEntries.stdout,/(profile-build\.mjs|g7b-evidence\.mjs|g7b-profile-boundary\.test\.mjs)/,
  'Maintainer harness must be excluded from the local tarball payload');
const packagedInventoryResult=spawnSync('tar',['-xOzf',resolve(process.env.G6D_TARBALL),'package/payload/inventory.json'],{encoding:'utf8',shell:false});
assert.equal(packagedInventoryResult.status,0,'Packaged payload inventory must be readable');
const packagedInventory=JSON.parse(packagedInventoryResult.stdout);
assert.ok(Array.isArray(packagedInventory.entries),'Packaged payload inventory entries are required');
assert.doesNotMatch(packagedInventoryResult.stdout,/(profile-build\.mjs|g7b-evidence\.mjs|g7b-profile-boundary\.test\.mjs)/,
  'Maintainer harness must be absent from the packaged payload inventory');
async function listProjectFiles(root){
  const files=[];
  async function visit(directory){
    for(const entry of await readdir(directory,{withFileTypes:true})){
      if(['.git','node_modules','dist','target'].includes(entry.name))continue;
      const path=join(directory,entry.name);
      if(entry.isDirectory())await visit(path);
      else files.push(path);
    }
  }
  await visit(root);
  return files;
}
const run=(command,args,cwd,env=process.env)=>{
  const executable=command==='npm'&&env.npm_execpath?process.execPath:command;
  const commandArgs=command==='npm'&&env.npm_execpath?[env.npm_execpath,...args]:args;
  console.log(`[${basename(cwd)}] $ ${command} ${args.join(' ')}`);
  const result=spawnSync(executable,commandArgs,{cwd,env,stdio:'inherit',shell:false});
  if(result.error)throw result.error;
  if(result.status!==0)throw new Error(`${command} ${args.join(' ')} failed with status ${result.status}`);
};
const npm=(args,cwd)=>run('npm',args,cwd);
const readJson=async path=>JSON.parse(await readFile(path,'utf8'));
const assertIdentityLockTransition=(before,after,name,version,label)=>{
  const expected=structuredClone(before);
  expected.name=name;
  expected.version=version;
  expected.packages[''].name=name;
  expected.packages[''].version=version;
  assert.deepEqual(after,expected,label+' lock must change only its root identity fields');
};

try{
  await mkdir(evidenceOutput,{recursive:true});
  assert.deepEqual(await readdir(evidenceOutput),[],'G7-B evidence output directory must be fresh');
  const evidenceRows=[];
  let matrixCount=0;
  let complementCount=0;
  for(const scenario of scenarios){
    const startedAt=Date.now();
    const projectRoot=join(temporary,scenario.directory,'project');
    const selection=parsePackageSelection([
      '--language',scenario.selection.language,
      '--profile',scenario.selection.profile,
      ...(scenario.selection.includeShowcase?['--showcase']:[])
    ]);
    const expectedShowcase=scenario.selection.includeShowcase??false;
    await mkdir(join(projectRoot,'..'),{recursive:true});
    console.log(`[${scenario.name}] isolated external project: ${projectRoot}`);
    const useTarball=scenario.complement&&!scenario.identity
      ? false
      : Boolean(process.env.G6D_TARBALL);
    let identity=scenario.identity;
    let rootLockBeforeIdentity,themeLockBeforeIdentity,rootLockAfterIdentity,themeLockAfterIdentity;
    let rootLockBeforeIdentityBytes,themeLockBeforeIdentityBytes;
    let normalizedConfiguration;
    let generationProvenance=null;
    if(useTarball){
      assert.ok(await readFile(process.env.G6D_TARBALL));
      rootLockBeforeIdentityBytes=await readFile(join(sourceRoot,'package-lock.json'));
      themeLockBeforeIdentityBytes=await readFile(join(sourceRoot,'theme/package-lock.json'));
      rootLockBeforeIdentity=await readJson(join(sourceRoot,'package-lock.json'));
      themeLockBeforeIdentity=await readJson(join(sourceRoot,'theme/package-lock.json'));
      const builtConfiguration=await buildMaintainerConfiguration(scenario);
      const rawConfiguration=builtConfiguration.raw;
      normalizedConfiguration=builtConfiguration.normalized;
      identity={
        ...normalizedConfiguration.identity,
        npmName:normalizedConfiguration.identity.templateId,
        defaultLanguage:normalizedConfiguration.identity.defaultLanguage,
        homeSlugs:normalizedConfiguration.identity.homeSlugs
      };
      if(scenario.identity){
        assert.equal(normalizedConfiguration.identity.templateId,scenario.identity.templateId);
        assert.equal(normalizedConfiguration.identity.tenantId,scenario.identity.tenantId);
        assert.equal(normalizedConfiguration.identity.npmName,scenario.identity.templateId);
        assert.equal(normalizedConfiguration.identity.defaultLanguage,scenario.identity.defaultLanguage);
        for(const language of normalizedConfiguration.selection.languageIds){
          assert.equal(normalizedConfiguration.identity.homeSlugs[language],scenario.identity.homeSlugs[language]);
        }
        assert.equal(normalizedConfiguration.identity.groupId,scenario.identity.groupId);
        assert.equal(normalizedConfiguration.identity.themeName,scenario.identity.themeName);
        assert.equal(normalizedConfiguration.identity.themeVersion,scenario.identity.themeVersion);
      }
      const configPath=join(dirname(projectRoot),'generator-config.json');
      const cachePath=join(dirname(projectRoot),'isolated-npm-cache');
      await mkdir(cachePath);
      assert.deepEqual(await readdir(cachePath),[],'Tarball consumer cache must start empty');
      await writeFile(configPath,JSON.stringify(rawConfiguration,null,2)+'\n');
      const npmArgs=[
        'exec','--offline','--yes','--ignore-scripts','--no-audit','--no-fund','--cache',cachePath,
        `--package=${resolve(process.env.G6D_TARBALL)}`,'--',
        'create-aem-site-template','generate','--config',configPath,'--output',projectRoot
      ];
      npm(npmArgs,dirname(projectRoot));
      generationProvenance=await verifyProvenance(projectRoot);
      assert.equal(generationProvenance.snapshot.digest,g6dPackReport.source.snapshotDigest);
      assert.equal(generationProvenance.result.digest,
        (await readJson(join(projectRoot,'generation-provenance.json'))).result.digest);
      console.log(`[${scenario.name}] generated from local tarball; npmName derives from template.id, tenant remains independent`);
    }else{
      await cp(sourceRoot,projectRoot,{
        recursive:true,
        filter:path=>!ignored.has(basename(path))
      });
      const materialized=await materializeProfile(projectRoot,selection);
      assert.equal(materialized.site.showcase.contentMode,'distribution');
      assert.equal(materialized.site.localization.defaultLanguage,selection.languageIds[0]);
      if(scenario.identity){
        rootLockBeforeIdentityBytes=await readFile(join(projectRoot,'package-lock.json'));
        themeLockBeforeIdentityBytes=await readFile(join(projectRoot,'theme/package-lock.json'));
        rootLockBeforeIdentity=await readJson(join(projectRoot,'package-lock.json'));
        themeLockBeforeIdentity=await readJson(join(projectRoot,'theme/package-lock.json'));
        const remapped=await materializeIdentity(projectRoot,scenario.identity);
        assert.deepEqual(remapped.source.issues,[]);
        assert.deepEqual(remapped.inventory.issues,[]);
        assert.equal(remapped.identity.templateId,scenario.identity.templateId);
        assert.equal(remapped.identity.tenantId,scenario.identity.tenantId);
        assert.notEqual(remapped.identity.templateId,remapped.identity.tenantId);
        assert.equal(remapped.identity.defaultLanguage,'fr');
        assert.equal(remapped.source.manifests['site-foundation'].localization.defaultLanguage,'fr');
        assert.ok(remapped.source.manifests['site-foundation'].localization.languages
          .some(language=>language.id==='fr'&&language.homeSlug==='bienvenue'));
        assert.equal(remapped.source.manifests['site-foundation'].showcase.contentMode,'distribution');
      }
    }
    const generatedSite=await readJson(join(projectRoot,'manifests/site-foundation.json'));
    assert.equal(generatedSite.showcase.contentMode,'distribution');
    const validation=await validateMaterializedProfile(projectRoot,selection);
    assert.deepEqual(validation.source.issues,[]);
    assert.deepEqual(validation.l3.issues,[]);
    const actualSource=await loadReferenceSource(projectRoot);
    assert.deepEqual(actualSource.issues,[]);
    const census=countPackageCensus(actualSource,generatedSite,selection.languageIds);
    const projectFiles=await listProjectFiles(projectRoot);
    assert.ok(projectFiles.every(path=>!/(profile-build\.mjs|g7b-evidence\.mjs|g7b-profile-boundary\.test\.mjs)/.test(path)),
      'Maintainer harness must be excluded from every generated project');
    const expectedDefaultLanguage=normalizedConfiguration?.identity.defaultLanguage
      ??identity?.defaultLanguage
      ??selection.languageIds[0];
    assert.equal(generatedSite.localization.defaultLanguage,
      expectedDefaultLanguage);
    if(useTarball){
      assert.equal(themePaths.length,23,'The generated standalone Theme must retain all 23 approved source files');
      for(const path of themePaths){
        const sourcePath=join(sourceRoot,'theme',...path.split('/'));
        const generatedPath=join(projectRoot,'theme',...path.split('/'));
        const [sourceStat,generatedStat,sourceBytes,generatedBytes]=await Promise.all([
          lstat(sourcePath),lstat(generatedPath),readFile(sourcePath),readFile(generatedPath)
        ]);
        assert.ok(sourceStat.isFile()&&!sourceStat.isSymbolicLink(),`Theme source must be a regular file: ${path}`);
        assert.ok(generatedStat.isFile()&&!generatedStat.isSymbolicLink(),`Generated Theme source must be a regular file: ${path}`);
        assert.equal(generatedStat.mode&0o777,sourceStat.mode&0o777,`Generated Theme source mode changed: ${path}`);
        if(path==='package.json'){
          const expected=JSON.parse(sourceBytes);
          expected.name=identity.themeName;
          expected.version=identity.themeVersion;
          assert.deepEqual(JSON.parse(generatedBytes),expected,'Theme package metadata may change only its identity fields');
        }else if(path==='package-lock.json'){
          assertIdentityLockTransition(
            JSON.parse(sourceBytes),JSON.parse(generatedBytes),
            identity.themeName,identity.themeVersion,'Theme source'
          );
        }else{
          assert.deepEqual(generatedBytes,sourceBytes,`Generated Theme source bytes changed: ${path}`);
        }
      }
    }

    if(scenario.identity){
      rootLockAfterIdentity=await readJson(join(projectRoot,'package-lock.json'));
      themeLockAfterIdentity=await readJson(join(projectRoot,'theme/package-lock.json'));
      assertIdentityLockTransition(rootLockBeforeIdentity,rootLockAfterIdentity,
        identity.npmName,identity.version,'Root');
      assertIdentityLockTransition(themeLockBeforeIdentity,themeLockAfterIdentity,
        identity.themeName,identity.themeVersion,'Theme');
      assert.notEqual(identity.templateId,identity.tenantId);
      assert.equal(generatedSite.identity.templateId,identity.templateId);
      assert.equal(generatedSite.tenant.id,identity.tenantId);
      assert.equal(generatedSite.localization.defaultLanguage,'fr');
      assert.ok(generatedSite.localization.languages.some(language=>language.id==='fr'&&language.homeSlug===identity.homeSlugs.fr));
      console.log(`[${scenario.name}] identity: ${identity.templateId} / ${identity.tenantId}, defaultLanguage=fr`);
    }

    const pkg=await readJson(join(projectRoot,'package.json'));
    if(identity?.homeSlugs.en==='accueil'){
      assert.deepEqual(generatedSite.localization.languages.map(language=>[language.id,language.homeSlug]),[['en','accueil'],['fr','accueil']]);
      const contentRoot=join(projectRoot,'site/src/main/content/jcr_root/content',identity.tenantId);
      for(const language of ['en','fr']){
        assert.ok((await lstat(join(contentRoot,language,'accueil'))).isDirectory());
        const languageRoot=await readFile(join(contentRoot,language,'.content.xml'),'utf8');
        assert.ok(languageRoot.includes(`cq:redirectTarget="/content/${identity.tenantId}/${language}/accueil"`));
        const errorHome=await readFile(join(contentRoot,language,'errors/404/.content.xml'),'utf8');
        assert.ok(errorHome.includes(`link="/content/${identity.tenantId}/${language}/accueil"`));
      }
      const filters=await readFile(join(projectRoot,'site/src/main/content/META-INF/vault/filter.xml'),'utf8');
      for(const root of ['/conf','/content','/content/dam','/content/experience-fragments']){
        assert.ok(filters.includes(`root="${root}/${identity.tenantId}"`),`Missing remapped FileVault scope: ${root}`);
      }
      assert.equal(pkg.siteTemplate.openItem,'{Path}/fr/accueil');
    }
    if(scenario.complement&&!scenario.identity){
      assert.equal(pkg.templateId,undefined,'Historical G6-A proof remains pre-identity');
      assert.equal(pkg.tenantId,undefined,'Historical G6-A proof remains pre-identity');
    }else{
      assert.equal(pkg.templateId,identity.templateId);
      assert.equal(pkg.tenantId,identity.tenantId);
      assert.equal(pkg.name,identity.npmName);
      assert.equal(pkg.title,identity.title);
      assert.equal(pkg.description,identity.description);
      assert.equal(pkg.createdBy,identity.createdBy);
      assert.equal(pkg.version,identity.version);
      assert.equal(pkg.groupId,identity.groupId);
      const theme=await readJson(join(projectRoot,'theme/package.json'));
      assert.equal(theme.name,identity.themeName);
      assert.equal(theme.version,identity.themeVersion);
    }
    const rootLockAfterRemap=await readFile(join(projectRoot,'package-lock.json'));
    const themeLockAfterRemap=await readFile(join(projectRoot,'theme/package-lock.json'));
    if(useTarball){
      assertIdentityLockTransition(
        rootLockBeforeIdentity,await readJson(join(projectRoot,'package-lock.json')),
        identity.npmName,identity.version,'Tarball root'
      );
      assertIdentityLockTransition(
        themeLockBeforeIdentity,await readJson(join(projectRoot,'theme/package-lock.json')),
        identity.themeName,identity.themeVersion,'Tarball Theme'
      );
    }

    npm(['ci'],projectRoot);

    // Refuse a mismatched selection or expansion before the build creates temp staging.
    const preflight=join(temporary,scenario.directory,'preflight staging with spaces');
    await mkdir(preflight);
    const npmExecutable=process.env.npm_execpath?process.execPath:'npm';
    const mismatch=[
      '--language',selection.language==='en'?'fr':'en',
      '--profile',selection.profile==='starter'?'essential':'starter'
    ];
    assert.notEqual(parsePackageSelection(mismatch).key,selection.key,'Preflight selection must differ from the distribution');
    const npmArguments=process.env.npm_execpath
      ? [process.env.npm_execpath,'run','build','--',...mismatch]
      : ['run','build','--',...mismatch];
    const rejected=spawnSync(npmExecutable,npmArguments,{
      cwd:projectRoot,env:{...process.env,TMPDIR:preflight,NODE_DISABLE_COMPILE_CACHE:'1'},encoding:'utf8',shell:false
    });
    assert.notEqual(rejected.status,0,'A distribution build must refuse a mismatched selection');
    assert.match(rejected.stderr,/exactly match the distribution manifest/);
    assert.deepEqual(await readdir(preflight),[],'Mismatch or expansion must fail before creating staging');

    npm(['ci','--prefix','theme'],projectRoot);
    npm(['run','validate:site'],projectRoot);
    npm(['test'],projectRoot);
    npm(['--prefix','theme','run','typecheck'],projectRoot);
    npm(['run','build:theme'],projectRoot);
    npm(['run','test:lab'],projectRoot);
    npm(['run','build'],projectRoot);
    const verificationEnv={...process.env,GITHUB_WORKSPACE:projectRoot};
    delete verificationEnv.GITHUB_OUTPUT;
    run(process.execPath,['scripts/verify-package-report.mjs'],projectRoot,verificationEnv);

    const output=packageOutputDirectory(projectRoot,selection,true);
    const report=await readJson(join(output,'package-report.json'));
    assert.equal(report.contentMode,'distribution');
    assert.equal(report.selection.profile,scenario.selection.profile);
    assert.equal(report.selection.showcase,expectedShowcase);
    assert.equal(report.nativeValidation.fileVaultValidatorCount,12);
    assert.equal(report.nativeValidation.fileVaultPackageMetadata,'passed');
    assert.equal(report.nativeValidation.adobeTemplateBuilder,'passed');
    assert.deepEqual(report.scopes,generatedSite.allowedScopes,
      'Package report scopes must match the generated manifest allowedScopes');
    assert.equal(report.themeSourceFiles,23,'Every native package report must preserve all 23 Theme source files');
    assert.equal(report.standaloneTheme,'passed','Every profile must pass standalone Theme rebuild');
    assert.equal(report.tokenCustomization,'passed','Every profile must pass token customization');
    assert.equal(report.provenance.commit,null,'External distribution must not claim the parent checkout HEAD');
    assert.equal(report.provenance.source,process.env.GITHUB_SHA?'declared-not-verified':'none');
    if(process.env.GITHUB_SHA)assert.equal(report.provenance.declaredCommit,process.env.GITHUB_SHA);
    if(identity){
      assert.equal(report.selectedOpenItem,
        `{Path}/${identity.defaultLanguage}/${identity.homeSlugs[identity.defaultLanguage]}`);
      assert.equal(report.fileVaultMetadata.group,identity.groupId);
      assert.equal(report.fileVaultMetadata.name,identity.templateId+'.site');
      assert.equal(report.fileVaultMetadata.version,identity.version);
    }
    const artifact=join(output,report.artifact);
    const artifactHash=sha(await readFile(artifact));
    assert.equal(artifactHash,report.sha256,'Built ZIP digest must match its verified package report');
    const zipEntries=spawnSync('unzip',['-Z1',artifact],{encoding:'utf8',shell:false});
    assert.equal(zipEntries.status,0,'Adobe ZIP inventory must be readable');
    assert.doesNotMatch(zipEntries.stdout,/(profile-build\.mjs|g7b-evidence\.mjs|g7b-profile-boundary\.test\.mjs)/,
      'Maintainer harness must be excluded from every Adobe ZIP');
    assert.deepEqual(await readFile(join(projectRoot,'package-lock.json')),rootLockAfterRemap,
      'Root lockfile changed after its recorded identity-only update');
    assert.deepEqual(await readFile(join(projectRoot,'theme/package-lock.json')),themeLockAfterRemap,
      'Theme lockfile changed after its recorded identity-only update');
    if(identity){
      assertIdentityLockTransition(rootLockBeforeIdentity,await readJson(join(projectRoot,'package-lock.json')),
        identity.npmName,identity.version,'Final root');
      assertIdentityLockTransition(themeLockBeforeIdentity,await readJson(join(projectRoot,'theme/package-lock.json')),
        identity.themeName,identity.themeVersion,'Final Theme');
    }
    if(useTarball){
      assert.equal(report.themeSourceFiles,23,'Verified native package report must preserve all 23 Theme sources');
      assert.equal(report.standaloneTheme,'passed','Verified native package report must pass standalone Theme rebuild');
      assert.equal(report.tokenCustomization,'passed','Verified native package report must pass token customization');
      console.log(`[${scenario.name}] verified package report confirms ${report.themeSourceFiles} Theme sources, standalone rebuild, and token customization`);
    }
    const scenarioId=scenario.complement?'complement-'+(complementCount+1):`matrix-${String(matrixCount+1).padStart(2,'0')}`;
    await mkdir(join(evidenceOutput,scenarioId),{recursive:true});
    await copyFile(join(output,'package-report.json'),join(evidenceOutput,scenarioId,'package-report.json'));
    await copyFile(artifact,join(evidenceOutput,scenarioId,report.artifact));
    const row={
      scenario:scenario.name,
      kind:scenario.complement?'complement':'matrix',
      status:'passed',
      language:scenario.selection.language,
      profile:scenario.selection.profile,
      showcase:scenario.selection.includeShowcase,
      configurationNormalized:normalizedConfiguration?{
        template:normalizedConfiguration.template,
        tenant:normalizedConfiguration.tenant,
        theme:normalizedConfiguration.theme,
        content:normalizedConfiguration.content
      }:null,
      generation:useTarball?{
        origin:'tarball',
        tarballSha256:sha(tarballBytes),
        packagedCommit:g6dPackReport.source.packagedCommit,
        generationProvenance:{
          snapshot:generationProvenance.snapshot,
          result:generationProvenance.result,
          baseline:generationProvenance.baseline
        }
      }:{
        origin:'historical-copy',
        tarballSha256:null,
        generationProvenance:null
      },
      l1l2InventoryL3:{
        l1:'passed',
        l2:'passed',
        inventory:'passed',
        l3:'passed',
        l3Mode:'distribution',
        inv01To10:'partial-reference-profile'
      },
      graphAndCensus:census,
      scopes:{
        tenant:generatedSite.tenant.id,
        allowedScopes:generatedSite.allowedScopes,
        implementedScopes:generatedSite.implementedScopes
      },
      gates:{
        rootInstall:'passed',
        themeInstall:'passed',
        validateSite:'passed',
        tests:'passed',
        themeTypecheck:'passed',
        themeBuild:'passed',
        lab:'passed',
        adobeBuild:'passed',
        packageReport:'passed',
        mismatchPreflight:'passed'
      },
      locks:{
        rootBeforeIdentity:rootLockBeforeIdentityBytes?sha(rootLockBeforeIdentityBytes):null,
        rootAfterIdentity:sha(rootLockAfterRemap),
        rootAfterBuild:sha(await readFile(join(projectRoot,'package-lock.json'))),
        themeBeforeIdentity:themeLockBeforeIdentityBytes?sha(themeLockBeforeIdentityBytes):null,
        themeAfterIdentity:sha(themeLockAfterRemap),
        themeAfterBuild:sha(await readFile(join(projectRoot,'theme/package-lock.json')))
      },
      packageReport:{
        sha256:artifactHash,
        themeSourceFiles:report.themeSourceFiles,
        standaloneTheme:report.standaloneTheme,
        tokenCustomization:report.tokenCustomization,
        fileVaultValidators:report.nativeValidation.fileVaultValidatorCount
      },
      durationMs:Date.now()-startedAt,
      projectRoot,
      provenance:report.provenance,
      tarballSha256:useTarball?sha(tarballBytes):null,
      artifact:report.artifact,
      artifactSha256:artifactHash,
      report:`${scenarioId}/package-report.json`
    };
    await writeFile(join(evidenceOutput,scenarioId,'evidence.json'),`${JSON.stringify(row,null,2)}\n`);
    evidenceRows.push(row);
    if(scenario.complement)complementCount+=1;else matrixCount+=1;
    console.log(JSON.stringify({
      scenario:scenario.name,
      identity:identity?{templateId:identity.templateId,tenantId:identity.tenantId,npmName:identity.npmName}:null,
      selectedOpenItem:report.selectedOpenItem,
      provenance:report.provenance,
      artifact:report.artifact,
      sha256:artifactHash,
      maven:{group:report.fileVaultMetadata.group,artifact:report.fileVaultMetadata.name,version:report.fileVaultMetadata.version},
      fileVaultValidators:report.nativeValidation.fileVaultValidatorCount,
      sourceLockfiles:'identity-only root metadata; unchanged during commands/build',
      rootLockSha256BeforeIdentity:rootLockBeforeIdentityBytes?sha(rootLockBeforeIdentityBytes):null,
      rootLockSha256AfterIdentity:sha(rootLockAfterRemap),
      rootLockSha256AfterBuild:sha(await readFile(join(projectRoot,'package-lock.json'))),
      themeLockSha256BeforeIdentity:themeLockBeforeIdentityBytes?sha(themeLockBeforeIdentityBytes):null,
      themeLockSha256AfterIdentity:sha(themeLockAfterRemap),
      themeLockSha256AfterBuild:sha(await readFile(join(projectRoot,'theme/package-lock.json'))),
      node:report.toolVersions.node,
      npm:report.toolVersions.npm
    },null,2));
  }
  let rejectedEssentialShowcase=0;
  const rejectionRows=[];
  for(const language of ['en','fr','en-fr']){
    const directory=join(temporary,`g7b rejection ${language}`);
    await mkdir(directory);
    const configPath=join(directory,'configuration.json');
    const output=join(directory,'must-not-exist');
    const configuration={
      template:{id:'g7b-rejected-showcase'},
      tenant:{id:'g7b-rejected-showcase'},
      content:{language,profile:'essential',showcase:true}
    };
    await writeFile(configPath,`${JSON.stringify(configuration,null,2)}\n`);
    const npmPath=process.env.npm_execpath;
    const result=spawnSync(npmPath?process.execPath:'npm',
      npmPath
        ?[npmPath,'exec','--offline','--yes','--ignore-scripts','--cache',join(temporary,'g7b rejection cache'),
          '--no-audit','--no-fund',`--package=${resolve(process.env.G6D_TARBALL)}`,'--',
          'create-aem-site-template','generate','--config',configPath,'--output',output]
        :['exec','--offline','--yes','--ignore-scripts','--cache',join(temporary,'g7b rejection cache'),
          '--no-audit','--no-fund',`--package=${resolve(process.env.G6D_TARBALL)}`,'--',
          'create-aem-site-template','generate','--config',configPath,'--output',output],
      {cwd:directory,encoding:'utf8',env:{...process.env,npm_config_offline:'true'},shell:false});
    assert.notEqual(result.status,0,`Essential + Showcase must be rejected (${language})`);
    assert.match(result.stderr,/Essential \+ Showcase/);
    await assert.rejects(readFile(output),{code:'ENOENT'});
    const rejectionRow={
      kind:'rejection',
      status:'passed',
      language,
      profile:'essential',
      showcase:true,
      expectedError:'Essential + Showcase',
      destination:output,
      destinationCreated:false,
      report:`reject-${language}/evidence.json`
    };
    const rejectionDir=join(evidenceOutput,`reject-${language}`);
    await mkdir(rejectionDir,{recursive:true});
    await writeFile(join(rejectionDir,'evidence.json'),`${JSON.stringify(rejectionRow,null,2)}\n`);
    rejectionRows.push(rejectionRow);
    rejectedEssentialShowcase+=1;
  }
  assert.equal(matrixCount,9,'G7-B requires exactly nine matrix rows');
  assert.equal(complementCount,2,'G7-B requires exactly two complementary rows');
  assert.equal(rejectedEssentialShowcase,3,'G7-B requires exactly three Essential + Showcase rejects');
  const aggregate={
    result:'PASS',
    matrix:{required:9,passed:matrixCount},
    rejectedEssentialShowcase:{required:3,passed:rejectedEssentialShowcase},
    rejections:rejectionRows,
    complements:{required:2,passed:complementCount},
    tarballSha256:process.env.G6D_TARBALL?sha(await readFile(process.env.G6D_TARBALL)):null,
    g6dPackReport:{
      packagedCommit:g6dPackReport.source.packagedCommit,
      snapshotAlgorithm:g6dPackReport.source.snapshotAlgorithm,
      snapshotDigest:g6dPackReport.source.snapshotDigest,
      tarballSha256:g6dPackReport.tarball.sha256
    },
    historicalEvidence:{
      g1:'G1.01-15',
      inv:'INV-01-10',
      g114:'fixtures G1.14 preserved',
      g6d:g6dReportPath,
      l3:'L3 distribution matrix and retained partial-reference-profile evidence are distinct'
    },
    rows:evidenceRows
  };
  validateG7BEvidenceAggregate(aggregate);
  await writeFile(join(evidenceOutput,'g7b-profile-matrix.json'),`${JSON.stringify(aggregate,null,2)}\n`);
  process.stdout.write(`${JSON.stringify(aggregate,null,2)}\n`);
}finally{
  await rm(temporary,{recursive:true,force:true});
}
