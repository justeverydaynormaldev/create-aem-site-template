import assert from 'node:assert/strict';

export function countPackageCensus(source, selected, languageIds) {
 const tenant=selected.tenant;
 const editorialPages=[...source.nodes].filter(([path,node])=>path.startsWith(tenant.contentRoot+'/')&&
  node.primaryType==='cq:Page'&&path!==tenant.contentRoot&&!languageIds.some(language=>path===tenant.contentRoot+'/'+language)&&
  !path.endsWith('/errors')&&!path.endsWith('/errors/404')&&!path.includes('/showcase')).length;
 const notFoundPages=[...source.nodes].filter(([path,node])=>node.primaryType==='cq:Page'&&path.endsWith('/errors/404')).length;
 const experienceFragmentMasters=[...source.nodes].filter(([path,node])=>path.startsWith(`/content/experience-fragments/${tenant.id}/`)&&
  node.primaryType==='cq:Page'&&source.nodes.get(path+'/jcr:content')?.properties['cq:xfMasterVariation']?.value===true).length;
 const contentFragments=[...source.nodes].filter(([path,node])=>path.startsWith(`/content/dam/${tenant.id}/`)&&
  node.primaryType==='dam:Asset'&&source.nodes.get(path+'/jcr:content')?.properties.contentFragment?.value===true).length;
 const contentFragmentModels=[...source.nodes].filter(([path,node])=>path.startsWith(`/conf/${tenant.id}/settings/dam/cfm/models/`)&&
  node.primaryType==='cq:Template').length;
 const showcasePages=[...source.nodes].filter(([path,node])=>node.primaryType==='cq:Page'&&path.includes('/showcase')).length;
 assert.ok(Number.isSafeInteger(contentFragments));
 return {
  editorialPages,
  notFoundPages,
  experienceFragmentMasters,
  originalBinaries:source.binaries.size,
  contentFragments,
  contentFragmentModels,
  showcasePages
 };
}
