import assert from 'node:assert/strict';
import {lstat, readFile, realpath, rm, writeFile} from 'node:fs/promises';
import {resolve, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {validate as validateStatic} from './validation/static.mjs';
import {validateContracts} from './validation/contracts.mjs';
import {loadReferenceSource} from './validation/reference-inventory.mjs';
import {simulateProvisioning} from './validation/provisioning-simulation.mjs';
import {parsePackageSelection, packageSelectionFromManifest} from './package-selection.mjs';

const referenceRoot=resolve(fileURLToPath(new URL('../',import.meta.url)));
const node=path=>join(path,'site/src/main/content/jcr_root');
const normalizeSelection=selection=>parsePackageSelection([
  '--language',selection.language,
  '--profile',selection.profile,
  ...(selection.includeShowcase?['--showcase']:[]
  )
]);
const equalSelection=(a,b)=>a.key===b.key;

async function validateSelectedTree(projectRoot,selection) {
  const site=JSON.parse(await readFile(join(projectRoot,'manifests/site-foundation.json'),'utf8'));
  const manifestSelection=packageSelectionFromManifest(site);
  assert.ok(equalSelection(manifestSelection,selection),'Selected profile must match its distribution manifest');
  assert.deepEqual(await validateStatic(projectRoot),[],'Selected tree must pass source-level L1 validation');
  assert.deepEqual(await validateContracts(projectRoot),[],'Selected tree must pass L2 contract validation');
  const source=await loadReferenceSource(projectRoot);
  assert.deepEqual(source.issues,[],'Selected tree must pass reference-inventory validation');
  const l3=simulateProvisioning(source);
  assert.deepEqual(l3.issues,[],'Selected tree must pass applicable L3 simulation');
  assert.equal(l3.tenants.size,2,'L3 must simulate two disjoint tenants');
  return {site,source,l3};
}

/**
 * Physically select one supported profile in an already isolated copy of the
 * Reference Project. This function performs no Adobe build, package install,
 * Maven, Git operation, network request, or write to the tracked source tree.
 */
export async function materializeProfile(projectRoot,requestedSelection) {
  const root=resolve(projectRoot);
  assert.notEqual(await realpath(root),await realpath(referenceRoot),'Refusing to materialize into the tracked Reference Project or a symlink alias');
  const selection=normalizeSelection(requestedSelection);
  const source=await loadReferenceSource(root);
  assert.deepEqual(source.issues,[],'Source profile must pass reference-inventory validation');
  const sourceSite=source.manifests['site-foundation'];
  assert.equal(sourceSite.showcase.contentMode,'reference-source','Materialization requires a complete reference-source tree');
  assert.equal(sourceSite.contentProfile,'starter','Reference source must retain the Starter baseline');
  assert.equal(sourceSite.includeShowcase,false,'Reference source selection default must remain Showcase-off');

  const selected=structuredClone(sourceSite);
  selected.contentProfile=selection.profile;
  selected.includeShowcase=selection.includeShowcase;
  selected.showcase.contentMode='distribution';
  selected.localization.languages=selected.localization.languages.filter(language=>selection.languageIds.includes(language.id));
  selected.localization.defaultLanguage=selected.localization.languages[0].id;
  selected.localization.profile=selection.languageIds.length===1?'unilingual':'multilingual';
  const homeSlugs=Object.fromEntries(selected.localization.languages.map(language=>[language.id,language.homeSlug]));
  const jcrRoot=node(root);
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
    const pattern=new RegExp(`\\s${name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}="[^"]*"`);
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

  const contentModels=JSON.parse(await readFile(join(root,'manifests/content-model-catalog.json'),'utf8'));
  if(selection.profile==='essential') contentModels.items=[];
  else if(selection.languageIds.length===1){
    for(const model of contentModels.items){
      for(const key of ['fragments','allowedModelFolders']){
        model.references[key]=model.references[key].filter(path=>path.includes(`/fragments/${selection.languageIds[0]}/`));
      }
    }
  }
  const assets=JSON.parse(await readFile(join(root,'manifests/asset-catalog.json'),'utf8'));
  assets.items=assets.items.filter(asset=>asset.profiles.includes(selection.profile)&&
    (asset.localization==='shared'||selection.languageIds.includes(asset.localization)));
  await writeFile(join(root,'manifests/site-foundation.json'),JSON.stringify(selected,null,2)+'\n');
  await writeFile(join(root,'manifests/content-model-catalog.json'),JSON.stringify(contentModels,null,2)+'\n');
  await writeFile(join(root,'manifests/asset-catalog.json'),JSON.stringify(assets,null,2)+'\n');

  const manifestPath=join(root,'package.json');
  const packageManifest=JSON.parse(await readFile(manifestPath,'utf8'));
  packageManifest.siteTemplate.openItem=`{Path}/${selected.localization.defaultLanguage}/${homeSlugs[selected.localization.defaultLanguage]}`;
  await writeFile(manifestPath,JSON.stringify(packageManifest,null,2)+'\n');
  const validated=await validateSelectedTree(root,selection);
  return {...validated,selection,homeSlugs};
}

export async function validateMaterializedProfile(projectRoot,requestedSelection) {
  const root=resolve(projectRoot);
  const source=await loadReferenceSource(root);
  assert.deepEqual(source.issues,[],'Distribution must pass reference-inventory validation');
  const manifestSelection=packageSelectionFromManifest(source.manifests['site-foundation']);
  const selection=requestedSelection?normalizeSelection(requestedSelection):manifestSelection;
  return {...await validateSelectedTree(root,selection),selection};
}
