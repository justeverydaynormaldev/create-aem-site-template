import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstat,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {loadReferenceSource} from '../../scripts/validation/reference-inventory.mjs';
import {validate as validateStatic} from '../../scripts/validation/static.mjs';
import {validateContracts} from '../../scripts/validation/contracts.mjs';
import {simulateProvisioning} from '../../scripts/validation/provisioning-simulation.mjs';
import {countPackageCensus} from '../../scripts/package-census.mjs';

const localAssets={
  'hero.jpg':'baa4c107fcb4cfd6ccc34a4fe5338a12622f6cb075dd4103d6eaa1ddba007e53',
  'download-en.pdf':'06d48c3438e5ef5c4225eabcedc33faf189b616d7b41ff9138d3413c1606aa83',
  'download-fr.pdf':'9181b213959c70fdeeef9239568d9d1e16336334fdb5a2d1c33b2acb4ca2e686'
};
const expectedCensus={
  'essential-en':{editorialPages:1,notFoundPages:1,experienceFragmentMasters:2,originalBinaries:1,contentFragments:0,contentFragmentModels:0,showcasePages:0},
  'essential-fr':{editorialPages:1,notFoundPages:1,experienceFragmentMasters:2,originalBinaries:1,contentFragments:0,contentFragmentModels:0,showcasePages:0},
  'essential-en-fr':{editorialPages:2,notFoundPages:2,experienceFragmentMasters:4,originalBinaries:1,contentFragments:0,contentFragmentModels:0,showcasePages:0},
  'starter-en':{editorialPages:2,notFoundPages:1,experienceFragmentMasters:3,originalBinaries:4,contentFragments:2,contentFragmentModels:1,showcasePages:0},
  'starter-fr':{editorialPages:2,notFoundPages:1,experienceFragmentMasters:3,originalBinaries:4,contentFragments:2,contentFragmentModels:1,showcasePages:0},
  'starter-en-fr':{editorialPages:4,notFoundPages:2,experienceFragmentMasters:6,originalBinaries:5,contentFragments:4,contentFragmentModels:1,showcasePages:0},
  'starter-en-showcase':{editorialPages:2,notFoundPages:1,experienceFragmentMasters:3,originalBinaries:4,contentFragments:2,contentFragmentModels:1,showcasePages:12},
  'starter-fr-showcase':{editorialPages:2,notFoundPages:1,experienceFragmentMasters:3,originalBinaries:4,contentFragments:2,contentFragmentModels:1,showcasePages:12},
  'starter-en-fr-showcase':{editorialPages:4,notFoundPages:2,experienceFragmentMasters:6,originalBinaries:5,contentFragments:4,contentFragmentModels:1,showcasePages:24}
};
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const under=(path,root)=>path===root||path.startsWith(root+'/');

export async function validateDistributionProject(projectRoot) {
  const site=JSON.parse(await readFile(join(projectRoot,'manifests/site-foundation.json'),'utf8'));
  assert.equal(site.showcase.contentMode,'distribution','Distribution suite requires a physically selected profile');
  assert.ok(['essential','starter'].includes(site.contentProfile),'Supported content profile');
  assert.ok([false,true].includes(site.includeShowcase),'Showcase selection is explicit');
  assert.ok(!(site.contentProfile==='essential'&&site.includeShowcase),'Essential + Showcase is unsupported');
  const graph=await loadReferenceSource(projectRoot);
  assert.deepEqual(graph.issues,[],'L1/L2/inventory source graph validation');
  assert.deepEqual(await validateStatic(projectRoot),[],'L1 selected project validation');
  assert.deepEqual(await validateContracts(projectRoot),[],'L2 selected project validation');
  const l3=simulateProvisioning(graph);
  assert.deepEqual(l3.issues,[],'Applicable two-tenant L3 simulation');
  assert.equal(l3.tenants.size,2);

  const languages=site.localization.languages.map(language=>language.id);
  assert.ok(languages.length===1||languages.join('-')==='en-fr','Supported language selection');
  assert.ok(languages.includes(site.localization.defaultLanguage),'Default language must belong to selected distribution');
  assert.equal(site.localization.profile,languages.length===1?'unilingual':'multilingual');
  const key=site.contentProfile+'-'+languages.join('-')+(site.includeShowcase?'-showcase':'');
  assert.deepEqual(countPackageCensus(graph,site,languages),expectedCensus[key],
    'Literal selected-profile census for '+key);
  const pkg=JSON.parse(await readFile(join(projectRoot,'package.json'),'utf8'));
  const home=site.localization.languages.find(language=>language.id===site.localization.defaultLanguage).homeSlug;
  assert.equal(pkg.siteTemplate.openItem,`{Path}/${site.localization.defaultLanguage}/${home}`);

  const tenant=site.tenant.id;
  const excluded=languages.length===1?(languages[0]==='en'?'fr':'en'):null;
  if(excluded){
    for(const path of [
      site.tenant.contentRoot+'/'+excluded,
      site.tenant.xfRoot+'/'+excluded,
      site.tenant.damRoot+'/documents/'+excluded,
      site.tenant.damRoot+'/fragments/'+excluded
    ]){
      assert.ok([...graph.nodes.keys(),...graph.binaries.keys()].every(candidate=>!under(candidate,path)),
        'Excluded language subtree absent: '+path);
    }
  }
  if(site.contentProfile==='essential'){
    assert.equal(graph.manifests['content-model-catalog'].items.length,0);
    for(const path of [
      site.tenant.damRoot+'/images',
      site.tenant.damRoot+'/documents'
    ])assert.ok([...graph.nodes.keys(),...graph.binaries.keys()].every(candidate=>!under(candidate,path)),
      'Essential DAM subtree absent: '+path);
    for(const language of ['en','fr'])assert.ok([...graph.nodes.keys(),...graph.binaries.keys()].every(candidate=>
      !under(candidate,site.tenant.damRoot+'/fragments/'+language)),'Essential CF fragments absent: '+language);
    for(const language of languages){
      const homePath=site.tenant.contentRoot+'/'+language+'/'+site.localization.languages.find(item=>item.id===language).homeSlug;
      assert.equal(graph.nodes.get(homePath+'/jcr:content/root/main/hero')?.properties.actionsEnabled?.value,false);
      assert.ok(!graph.nodes.has(homePath+'/jcr:content/root/main/hero/actions'));
    }
  }else{
    assert.ok(graph.manifests['content-model-catalog'].items.length>0);
  }
  const showcasePaths=[...graph.nodes.keys()].filter(path=>under(path,site.tenant.contentRoot)&&path.includes('/showcase'));
  assert.equal(showcasePaths.length>0,site.includeShowcase,'Showcase payload matches manifest selection');

  for(const [name,expected] of Object.entries(localAssets)){
    const asset=join(projectRoot,'lab/fixtures/assets',name);
    assert.ok((await lstat(asset)).isFile(),'Lab-only asset is present: '+name);
    assert.equal(sha(await readFile(asset)),expected,'Lab-only asset provenance checksum: '+name);
  }
  return {site,graph,l3,census:countPackageCensus(graph,site,languages),localAssets:Object.keys(localAssets),tenant};
}
