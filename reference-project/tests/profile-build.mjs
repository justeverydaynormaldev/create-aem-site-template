import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {cp,mkdtemp,readdir,rm,mkdir,readFile,writeFile,lstat} from 'node:fs/promises';
import {basename,dirname,join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {materializeIdentity} from '../scripts/identity-remapping.mjs';
import {materializeProfile} from '../scripts/profile-materialization.mjs';
import {packageOutputDirectory,parsePackageSelection} from '../scripts/package-selection.mjs';
import {themePaths} from '../scripts/source-selection.mjs';

const sourceRoot=fileURLToPath(new URL('../',import.meta.url));
const sourceManifest=JSON.parse(await readFile(join(sourceRoot,'manifests/site-foundation.json'),'utf8'));
assert.equal(sourceManifest.showcase.contentMode,'reference-source','Maintainer profile proof requires the complete reference-source');
if(!process.env.G6D_TARBALL)throw new Error('G6D_TARBALL is required; direct-copy fallback is disabled');
const temporary=await mkdtemp(join(tmpdir(),'G6 B external profile proof with spaces-'));
const ignored=new Set(['.git','node_modules','dist','target']);
const scenarios=[
  {
    name:'G6-A Essential EN pre-identity',
    directory:'historical essential en',
    selection:{language:'en',profile:'essential',includeShowcase:false}
  },
  {
    name:'G6-B Essential FR alpha',
    directory:'identity alpha essential fr',
    selection:{language:'fr',profile:'essential',includeShowcase:false},
    identity:{
      templateId:'alpha-essential-template',
      tenantId:'alpha',
      npmName:'essential-fr-alpha',
      title:'Alpha & Essential Site',
      description:'G6-B FR Essential external proof.',
      createdBy:'G6-B maintainer proof',
      version:'1.2.3',
      groupId:'org.example.proof.alpha',
      themeName:'alpha-essential-theme',
      themeVersion:'1.2.4',
      defaultLanguage:'fr',
      homeSlugs:{en:'start-here',fr:'bienvenue'}
    }
  },
  {
    name:'G6-B Starter EN-FR default FR bravo',
    directory:'identity bravo starter en fr',
    selection:{language:'en-fr',profile:'starter',includeShowcase:false},
    identity:{
      templateId:'bravo-starter-template',
      tenantId:'bravo',
      npmName:'starter-fr-bravo',
      title:'Bravo & Starter Site',
      description:'G6-B bilingual Starter external proof.',
      createdBy:'G6-B maintainer proof',
      version:'2.3.4',
      groupId:'com.example.proof.bravo',
      themeName:'bravo-starter-theme',
      themeVersion:'2.3.5',
      defaultLanguage:'fr',
      homeSlugs:{en:'start-here',fr:'bienvenue'}
    }
  },
  {
    name:'G7-A Starter EN-FR same home slug',
    directory:'same slug starter en fr',
    selection:{language:'en-fr',profile:'starter',includeShowcase:false},
    identity:{
      templateId:'shared-slug-template',
      tenantId:'shared-slug-tenant',
      npmName:'shared-slug-template',
      title:'Shared Slug Starter',
      description:'G7-A bilingual Starter external proof.',
      createdBy:'G7-A maintainer proof',
      version:'1.2.3',
      groupId:'org.example.proof.shared',
      themeName:'shared-slug-theme',
      themeVersion:'1.2.3',
      defaultLanguage:'fr',
      homeSlugs:{en:'accueil',fr:'accueil'}
    }
  }
];
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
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
  for(const scenario of scenarios){
    const projectRoot=join(temporary,scenario.directory,'project');
    const selection=parsePackageSelection([
      '--language',scenario.selection.language,
      '--profile',scenario.selection.profile
    ]);
    const expectedShowcase=scenario.selection.includeShowcase??false;
    await mkdir(join(projectRoot,'..'),{recursive:true});
    console.log(`[${scenario.name}] isolated external project: ${projectRoot}`);
    const useTarball=scenario.identity&&process.env.G6D_TARBALL;
    let identity=scenario.identity;
    let rootLockBeforeIdentity,themeLockBeforeIdentity,rootLockAfterIdentity,themeLockAfterIdentity;
    let rootLockBeforeIdentityBytes,themeLockBeforeIdentityBytes;
    if(useTarball){
      assert.ok(await readFile(process.env.G6D_TARBALL));
      identity={...scenario.identity,npmName:scenario.identity.templateId};
      rootLockBeforeIdentityBytes=await readFile(join(sourceRoot,'package-lock.json'));
      themeLockBeforeIdentityBytes=await readFile(join(sourceRoot,'theme/package-lock.json'));
      rootLockBeforeIdentity=await readJson(join(sourceRoot,'package-lock.json'));
      themeLockBeforeIdentity=await readJson(join(sourceRoot,'theme/package-lock.json'));
      const languages=scenario.selection.language==='en-fr'?['en','fr']:[scenario.selection.language];
      const configuration={
        template:{
          id:identity.templateId,title:identity.title,description:identity.description,
          createdBy:identity.createdBy,version:identity.version
        },
        tenant:{id:identity.tenantId,groupId:identity.groupId},
        theme:{name:identity.themeName,version:identity.themeVersion},
        content:{
          language:scenario.selection.language,
          profile:scenario.selection.profile,
          showcase:expectedShowcase,
          defaultLanguage:identity.defaultLanguage,
          homeSlug:Object.fromEntries(languages.map(language=>[language,identity.homeSlugs[language]]))
        }
      };
      const configPath=join(dirname(projectRoot),'generator-config.json');
      const cachePath=join(dirname(projectRoot),'isolated-npm-cache');
      await mkdir(cachePath);
      assert.deepEqual(await readdir(cachePath),[],'Tarball consumer cache must start empty');
      await writeFile(configPath,JSON.stringify(configuration,null,2)+'\n');
      const npmArgs=[
        'exec','--offline','--yes','--ignore-scripts','--no-audit','--no-fund','--cache',cachePath,
        `--package=${resolve(process.env.G6D_TARBALL)}`,'--',
        'create-aem-site-template','generate','--config',configPath,'--output',projectRoot
      ];
      npm(npmArgs,dirname(projectRoot));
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
    assert.equal(generatedSite.localization.defaultLanguage,
      identity?.defaultLanguage??selection.languageIds[0]);
    if(useTarball&&scenario.identity?.templateId==='alpha-essential-template'){
      assert.equal(themePaths.length,21,'The generated standalone Theme must retain all 21 approved source files');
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
    if(!identity){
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

    npm(['ci'],projectRoot);

    // Refuse a mismatched selection or expansion before the build creates temp staging.
    const preflight=join(temporary,scenario.directory,'preflight staging with spaces');
    await mkdir(preflight);
    const npmExecutable=process.env.npm_execpath?process.execPath:'npm';
    const mismatch=['--language',selection.profile==='starter'?'fr':'en-fr','--profile','starter'];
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
    assert.equal(report.provenance.commit,null,'External distribution must not claim the parent checkout HEAD');
    assert.equal(report.provenance.source,process.env.GITHUB_SHA?'declared-not-verified':'none');
    if(process.env.GITHUB_SHA)assert.equal(report.provenance.declaredCommit,process.env.GITHUB_SHA);
    if(identity){
      assert.equal(report.selectedOpenItem,`{Path}/fr/${identity.homeSlugs.fr}`);
      assert.equal(report.fileVaultMetadata.group,identity.groupId);
      assert.equal(report.fileVaultMetadata.name,identity.templateId+'.site');
      assert.equal(report.fileVaultMetadata.version,identity.version);
    }
    const artifact=join(output,report.artifact);
    const artifactHash=sha(await readFile(artifact));
    assert.equal(artifactHash,report.sha256,'Built ZIP digest must match its verified package report');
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
    if(useTarball&&scenario.identity?.templateId==='alpha-essential-template'){
      assert.equal(report.themeSourceFiles,21,'Verified native package report must preserve all Theme sources');
      assert.equal(report.standaloneTheme,'passed','Verified native package report must pass standalone Theme rebuild');
      assert.equal(report.tokenCustomization,'passed','Verified native package report must pass token customization');
      console.log(`[${scenario.name}] verified package report confirms ${report.themeSourceFiles} Theme sources, standalone rebuild, and token customization`);
    }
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
}finally{
  await rm(temporary,{recursive:true,force:true});
}
