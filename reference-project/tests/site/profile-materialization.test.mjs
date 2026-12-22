import test from 'node:test';
import assert from 'node:assert/strict';
import {cp,mkdir,mkdtemp,readFile,readdir,rm,symlink,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {loadReferenceSource} from '../../scripts/validation/reference-inventory.mjs';
import {graphDigest} from '../../scripts/validation/provisioning-simulation.mjs';
import {countPackageCensus} from '../../scripts/package-census.mjs';
import {packageOutputDirectory,parsePackageSelection,portableArtifactName,resolvePackageSelection} from '../../scripts/package-selection.mjs';
import {materializeProfile,validateMaterializedProfile} from '../../scripts/profile-materialization.mjs';
import {validateDistributionProject} from '../distribution/profile-contracts.mjs';
import {buildProfileFixture} from '../fixtures/profile-graph.mjs';

const sourceRoot=fileURLToPath(new URL('../..',import.meta.url));
const source=await loadReferenceSource(sourceRoot);
assert.deepEqual(source.issues,[]);
const sourceDigest=graphDigest(source);
const sourceFilter=await readFile(join(sourceRoot,'site/src/main/content/META-INF/vault/filter.xml'));
const cases=[
  ['en','essential',false],
  ['fr','essential',false],
  ['en-fr','essential',false],
  ['en','starter',false],
  ['fr','starter',false],
  ['en-fr','starter',false],
  ['en','starter',true],
  ['fr','starter',true],
  ['en-fr','starter',true]
];

async function isolatedProject(target) {
  await cp(join(sourceRoot,'site'),join(target,'site'),{recursive:true});
  await cp(join(sourceRoot,'manifests'),join(target,'manifests'),{recursive:true});
  await cp(join(sourceRoot,'package.json'),join(target,'package.json'));
  await cp(join(sourceRoot,'lab/fixtures/assets'),join(target,'lab/fixtures/assets'),{recursive:true});
}

test('physical profile materializer produces all nine external distributions matching the independent oracle',async t=>{
  const temporary=await mkdtemp(join(tmpdir(),'profile-materialization-'));
  t.after(()=>rm(temporary,{recursive:true,force:true}));
  for(const [language,profile,showcase] of cases){
    const selection=parsePackageSelection([
      '--language',language,'--profile',profile,
      ...(showcase?['--showcase']:[]
      )
    ]);
    const output=join(temporary,selection.key);
    await isolatedProject(output);
    const result=await materializeProfile(output,selection);
    const expected=buildProfileFixture(source,language,profile,showcase);
    const manifest=result.site;
    assert.equal(graphDigest(result.source),graphDigest(expected),selection.key+' graph/oracle parity');
    assert.equal(manifest.showcase.contentMode,'distribution');
    assert.equal(manifest.contentProfile,profile);
    assert.equal(manifest.includeShowcase,showcase);
    assert.deepEqual(manifest.localization.languages.map(item=>item.id),selection.languageIds);
    assert.equal(manifest.localization.defaultLanguage,selection.languageIds[0]);
    assert.equal(manifest.localization.profile,selection.languageIds.length===1?'unilingual':'multilingual');
    const pkg=JSON.parse(await readFile(join(output,'package.json'),'utf8'));
    assert.equal(pkg.templateId,undefined,'G6-A does not add package identity fields');
    assert.equal(pkg.tenantId,undefined,'G6-A does not add package identity fields');
    assert.equal(resolvePackageSelection(manifest,[],pkg).key,selection.key,
      'Pre-identity G6-A profile remains build-selectable');
    assert.equal(portableArtifactName(pkg,manifest),manifest.identity.templateId+'-'+pkg.version+'.zip',
      'Pre-identity G6-A artifact identity falls back to its selected site manifest');
    const home=manifest.localization.languages.find(item=>item.id===manifest.localization.defaultLanguage).homeSlug;
    assert.equal(pkg.siteTemplate.openItem,`{Path}/${manifest.localization.defaultLanguage}/${home}`);
    assert.deepEqual(await readFile(join(output,'site/src/main/content/META-INF/vault/filter.xml')),sourceFilter);
    assert.equal(result.l3.tenants.size,2);
    const checked=await validateMaterializedProfile(output);
    assert.equal(checked.selection.key,selection.key);
    assert.deepEqual(countPackageCensus(result.source,manifest,selection.languageIds),
      countPackageCensus(expected,expected.manifests['site-foundation'],selection.languageIds));
    const distribution=await validateDistributionProject(output);
    assert.deepEqual(distribution.census,countPackageCensus(expected,expected.manifests['site-foundation'],selection.languageIds));
  }
  assert.equal(graphDigest(await loadReferenceSource(sourceRoot)),sourceDigest,'Tracked source graph remains unchanged');
});

test('profile preflight rejects all Essential + Showcase requests without changing the external payload',async t=>{
  const temporary=await mkdtemp(join(tmpdir(),'profile-reject-'));
  t.after(()=>rm(temporary,{recursive:true,force:true}));
  for(const language of ['en','fr','en-fr']){
    const output=join(temporary,language);
    await isolatedProject(output);
    const before=graphDigest(await loadReferenceSource(output));
    const selection=parsePackageSelection(['--language',language,'--profile','starter']);
    await assert.rejects(
      materializeProfile(output,{...selection,profile:'essential',includeShowcase:true}),
      /Essential \+ Showcase is unsupported/
    );
    assert.equal(graphDigest(await loadReferenceSource(output)),before,language+' payload changed after rejection');
    assert.equal(JSON.parse(await readFile(join(output,'manifests/site-foundation.json'),'utf8')).showcase.contentMode,'reference-source');
  }
});

test('distribution build selection defaults to its manifest and refuses expansion or mismatch',()=>{
  const site={contentProfile:'essential',includeShowcase:false,showcase:{contentMode:'distribution'},
    identity:{templateId:'fr-template'},tenant:{id:'fr-tenant'},
    localization:{languages:[{id:'fr',homeSlug:'bienvenue'}],defaultLanguage:'fr',profile:'unilingual'}};
  const selected=resolvePackageSelection(site,[]);
  assert.equal(selected.key,'essential-fr');
  assert.equal(resolvePackageSelection(site,['--language','fr','--profile','essential']).key,'essential-fr');
  assert.throws(()=>resolvePackageSelection(site,['--language','en-fr','--profile','starter']),/exactly match/);
  assert.throws(()=>resolvePackageSelection({...site,includeShowcase:'false'},[]),/includeShowcase must be a boolean/);
  const preIdentityPackage={siteTemplate:{openItem:'{Path}/fr/bienvenue'}};
  assert.equal(resolvePackageSelection(site,[],preIdentityPackage).key,'essential-fr');
  assert.equal(portableArtifactName({...preIdentityPackage,name:'fr-package',version:'1.0.0'},site),
    'fr-template-1.0.0.zip');
  assert.throws(()=>resolvePackageSelection(site,[],{templateId:'other-template',tenantId:'fr-tenant'}),/templateId must match/);
  assert.throws(()=>resolvePackageSelection(site,[],{templateId:'fr-template',tenantId:'other-tenant'}),/tenantId must match/);
  const identityMetadata={templateId:'fr-template',tenantId:'fr-tenant',siteTemplate:{openItem:'{Path}/fr/bienvenue'}};
  assert.equal(resolvePackageSelection(site,[],identityMetadata).key,'essential-fr');
  assert.equal(resolvePackageSelection({...site,showcase:{contentMode:'reference-source'}},[],{
    siteTemplate:{openItem:'{Path}/en/home'}
  }).key,'starter-en-fr','Historical reference-source metadata without identity fields remains valid');
  assert.equal(packageOutputDirectory('/outside/distribution',selected,true),'/outside/distribution/dist');
});

test('distribution openItem mismatch fails before creating build staging',async t=>{
  const temporary=await mkdtemp(join(tmpdir(),'profile-openitem-preflight-'));
  t.after(()=>rm(temporary,{recursive:true,force:true}));
  const project=join(temporary,'project'),staging=join(temporary,'staging');
  await isolatedProject(project);
  await materializeProfile(project,parsePackageSelection(['--language','fr','--profile','essential']));
  const site=JSON.parse(await readFile(join(project,'manifests/site-foundation.json'),'utf8'));
  const pkg=JSON.parse(await readFile(join(project,'package.json'),'utf8'));
  pkg.templateId=site.identity.templateId;
  pkg.tenantId=site.tenant.id;
  await cp(join(sourceRoot,'scripts'),join(project,'scripts'),{recursive:true});
  await mkdir(join(project,'tests/fixtures'),{recursive:true});
  await cp(join(sourceRoot,'tests/fixtures/profile-graph.mjs'),join(project,'tests/fixtures/profile-graph.mjs'),{recursive:true});
  await symlink(join(sourceRoot,'node_modules'),join(project,'node_modules'),'dir');
  await mkdir(staging);
  const runBuild=()=>spawnSync(process.execPath,['scripts/build-package.mjs','--language','fr','--profile','essential'],{
      cwd:project,
      env:{...process.env,TMPDIR:staging,NODE_DISABLE_COMPILE_CACHE:'1'},
      encoding:'utf8',
      timeout:10000
    });

  pkg.templateId='mismatched-template';
  pkg.tenantId=site.tenant.id;
  await writeFile(join(project,'package.json'),JSON.stringify(pkg,null,2)+'\n');
  const templateIdentityResult=runBuild();
  assert.notEqual(templateIdentityResult.status,0);
  assert.match(templateIdentityResult.stderr,/templateId must match the site template identity/);
  assert.deepEqual(await readdir(staging),[],'A template identity mismatch must fail before staging');

  pkg.templateId=site.identity.templateId;
  pkg.tenantId='mismatched-tenant';
  await writeFile(join(project,'package.json'),JSON.stringify(pkg,null,2)+'\n');
  const tenantIdentityResult=runBuild();
  assert.notEqual(tenantIdentityResult.status,0);
  assert.match(tenantIdentityResult.stderr,/tenantId must match the site tenant identity/);
  assert.deepEqual(await readdir(staging),[],'A tenant identity mismatch must fail before staging');

  pkg.templateId=site.identity.templateId;
  pkg.tenantId=site.tenant.id;
  pkg.siteTemplate.openItem='{Path}/fr/not-the-selected-home';
  await writeFile(join(project,'package.json'),JSON.stringify(pkg,null,2)+'\n');
  const openItemResult=runBuild();
  assert.notEqual(openItemResult.status,0);
  assert.match(openItemResult.stderr,/siteTemplate\.openItem must match its profile manifest/);
  assert.deepEqual(await readdir(staging),[],'An openItem mismatch must fail before staging');

  const home=site.localization.languages.find(item=>item.id==='fr').homeSlug;
  pkg.siteTemplate.openItem=`{Path}/fr/${home}`;
  site.includeShowcase='false';
  await writeFile(join(project,'package.json'),JSON.stringify(pkg,null,2)+'\n');
  await writeFile(join(project,'manifests/site-foundation.json'),JSON.stringify(site,null,2)+'\n');
  const showcaseResult=runBuild();
  assert.notEqual(showcaseResult.status,0);
  assert.match(showcaseResult.stderr,/includeShowcase must be a boolean/);
  assert.deepEqual(await readdir(staging),[],'A non-boolean includeShowcase must fail before staging');
});

test('physical materialization refuses a symlink alias to the tracked source without mutation',async t=>{
 const temporary=await mkdtemp(join(tmpdir(),'profile-symlink-reject-'));
 t.after(()=>rm(temporary,{recursive:true,force:true}));
 const alias=join(temporary,'reference-project');
 await symlink(sourceRoot,alias,'dir');
 const before=graphDigest(await loadReferenceSource(sourceRoot));
 await assert.rejects(
  materializeProfile(alias,parsePackageSelection(['--language','en','--profile','essential'])),
  /tracked Reference Project or a symlink alias/
 );
 assert.equal(graphDigest(await loadReferenceSource(sourceRoot)),before,'Symlink alias mutated tracked source');
});
