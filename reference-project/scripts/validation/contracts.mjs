import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { readRepositoryModel } from './repository-model.mjs';
import {writeDiagnosticReport} from './report-output.mjs';
import { validate as validateStatic } from './static.mjs';
import { validateTemplateFoundation } from './template-foundation.mjs';
import { validateAuthoringGovernance } from './authoring-governance.mjs';
import { validateStyleSystem } from './style-system.mjs';
import { validateComponentContracts } from './component-contracts.mjs';
import { validateEditorialContracts } from './editorial-contracts.mjs';
import { validateMediaContracts } from './media-contracts.mjs';
import { validateDocumentContracts } from './document-contracts.mjs';
import { validateInteractiveContracts } from './interactive-contracts.mjs';
import { validateReusableContracts } from './reusable-contracts.mjs';
import { validateNavigationContracts } from './navigation-contracts.mjs';
import { validateFormsContracts } from './forms-contracts.mjs';
import { validateStarterContent } from './starter-content.mjs';
import { validateShowcase } from './showcase.mjs';
import { validateErrorContent } from './error-content.mjs';
import { isNativeContentModelResource, validateStructuredContent } from './structured-content.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const type=node=>node?.properties['sling:resourceType']?.value;
const value=(node,key)=>node?.properties[key]?.value;
const policyType='wcm/core/components/policy/policy';
const xfPage='cq/experience-fragments/components/xfpage';
const xfParent='cq/experience-fragments/components/experiencefragment';
const nativeXfTemplate='/libs/cq/experience-fragments/components/experiencefragment/template';

// Fingerprint canonique du sous-arbre inline, sans dépendance au format XML
// ni au chemin absolu de la définition. Préserve types, cardinalité et ordre.
export function policyFingerprint(nodes,path,tenantId) {
  const canonical=p=>{
    const node=nodes.get(p);
    if(!node) throw new Error('Missing policy node: '+p);
    return [Object.keys(node.properties).sort().map(k=>{
      const prop=node.properties[k];
      // Contrat Language Navigation SF5.2 : seul le binding exact à la
      // racine du tenant est équivalent entre deux instances.
      if(tenantId&&p==='/conf/'+tenantId+'/settings/wcm/policies/core/wcm/components/languagenavigation/v2/languagenavigation/default'&&k==='navigationRoot'&&prop.value==='/content/'+tenantId)
        return [k,{...prop,value:'/content/{site-id}'}];
      return [k,prop];
    }),
      node.inlineChildren.map(name=>[name,canonical(p+'/'+name)])];
  };
  return createHash('sha256').update(JSON.stringify(canonical(path))).digest('hex');
}

export async function validateContracts(project=root) {
  const staticIssues=await validateStatic(project);
  if(staticIssues.length) return staticIssues;
  const load=async name=>JSON.parse(await readFile(join(project,'manifests',name+'.json'),'utf8'));
  const [site,components,policies,styles,assets,models]=await Promise.all(['site-foundation','component-catalog','policy-catalog','style-registry','asset-catalog','content-model-catalog'].map(load));
  const {nodes}=await readRepositoryModel(project,site.allowedScopes,site.implementedScopes);
  return validateContractGraph(site,nodes,components,policies,styles,assets,models);
}

// Même L2 pour les artefacts réels et les fixtures normalisées de dépendances.
// La validation de fichiers/schemas et de binaires demeure une responsabilité L1.
export function validateContractGraph(site,nodes,components,policies,styles,assets,models) {
  const issues=[];
  const add=(ruleId,source,message)=>issues.push({ruleId,level:'L2',status:'failed',severity:'error',blocking:true,source,message});
  const conf='/conf/'+site.tenant.id;
  const content='/content/'+site.tenant.id;
  const xf='/content/experience-fragments/'+site.tenant.id;
  const wcm=conf+'/settings/wcm';
  const types=new Map(components.items.map(c=>[c.identity.id,c.native.resourceType]));
  const native=new Set([...types.values(),xfPage,xfParent,policyType,'wcm/core/components/policies/mapping','wcm/core/components/policies/mappings']);
  const policiesByPath=new Map(policies.items.map(p=>[p.path,p]));
  const stylesById=new Map(styles.items.map(s=>[s.styleId,s]));
  const assetPaths=new Set(assets.items.map(a=>'/content/dam/'+site.tenant.id+'/'+a.path));
  const stylesByLogical=new Map(styles.items.map(s=>[s.id,s]));
  if(policiesByPath.size!==policies.items.length) add('SF-L2-POLICY-001','manifests/policy-catalog.json','Duplicate policy path');
  if(stylesById.size!==styles.items.length) add('SF-L2-STYLE-001','manifests/style-registry.json','Duplicate native style ID');
  for(const p of policies.items){
    const node=nodes.get(p.path);
    const rt=p.componentId==='xf-page'?xfPage:types.get(p.componentId);
    if(!rt||!node||type(node)!==policyType||!p.path.startsWith(wcm+'/policies/'+rt+'/')) {
      add('SF-L2-POLICY-001','manifests/policy-catalog.json','Invalid policy definition: '+p.id);continue;
    }
    if(policyFingerprint(nodes,p.path,site.tenant.id)!==p.fingerprint) add('SF-L2-POLICY-002',node.source,'Policy fingerprint mismatch: '+p.id);
    const refs=new Set(p.styleRefs);
    const actual=new Set();
    for(const [path,child] of nodes){
      if(!path.startsWith(p.path+'/')) continue;
      const sid=value(child,'cq:styleId');
      if(sid===undefined) continue;
      const s=stylesById.get(sid);
      if(!s||s.classes.join(' ')!==value(child,'cq:styleClasses')||s.label!==value(child,'cq:styleLabel')) add('SF-L2-STYLE-001',child.source,'Unknown or inconsistent policy style: '+sid);
      else actual.add(s.id);
    }
    if(refs.size!==p.styleRefs.length||[...refs].some(s=>!stylesByLogical.has(s)||!actual.has(s))||[...actual].some(s=>!refs.has(s))) add('SF-L2-STYLE-001',node.source,'Policy style registry mismatch: '+p.id);
  }
  const declaredTypes=new Set(site.templateTypes.map(t=>t.path));
  const declaredTemplates=new Set(site.templates.map(t=>t.path));
  for(const t of [...site.templateTypes,...site.templates]){
    const p=t.path, isTemplate='type' in t;
    if(nodes.get(p)?.primaryType!=='cq:Template'||!nodes.has(p+'/jcr:content')||['structure','initial','policies'].some(part=>!nodes.has(p+'/'+part+'/jcr:content'))) add('SF-L2-TEMPLATE-001','manifests/site-foundation.json','Incomplete template definition: '+p);
    if(isTemplate&&(!declaredTypes.has(value(nodes.get(p+'/jcr:content'),'cq:templateType'))||value(nodes.get(p+'/jcr:content'),'cq:templateType')!==wcm+'/template-types/'+t.type)) add('SF-L2-TEMPLATE-001','manifests/site-foundation.json','Invalid template type binding: '+p);
  }
  for(const [path,node] of nodes){
    const rt=type(node);
    if(rt&&!native.has(rt)&&!isNativeContentModelResource(site,path,rt)) add('SF-L2-NATIVE-001',node.source,'Unknown native resource type: '+rt);
    if(rt===policyType&&!policiesByPath.has(path)) add('SF-L2-POLICY-001',node.source,'Uncatalogued policy: '+path);
    const mapped=value(node,'cq:policy');
    if(mapped!==undefined&&(typeof mapped!=='string'||!policiesByPath.has(wcm+'/policies/'+mapped))) add('SF-L2-POLICY-001',node.source,'Missing policy mapping: '+mapped);
    const template=value(node,'cq:template');
    if(template!==undefined&&(!declaredTemplates.has(template)||!nodes.has(template))&&!(template===nativeXfTemplate&&rt===xfParent)) add('SF-L2-TEMPLATE-002',node.source,'Missing or invalid template: '+template);
    for(const key of ['cq:conf','sling:configRef','cq:redirectTarget','fragmentVariationPath','navigationRoot','linkURL','fileReference']){
      const target=value(node,key);
      if(target===undefined) continue;
      if(key==='linkURL'&&typeof target==='string'&&/^https?:\/\//.test(target)) continue;
      if(typeof target!=='string'||!nodes.has(target)) add('SF-L2-REF-001',node.source,'Unresolved '+key+': '+target);
      else if(key==='fileReference'&&(!assetPaths.has(target)||nodes.get(target)?.primaryType!=='dam:Asset')) add('SF-L2-ASSET-001',node.source,'File reference is not a catalogued DAM asset: '+target);
      else if(key==='fragmentVariationPath'&&type(nodes.get(target+'/jcr:content'))!==xfPage) add('SF-L2-XF-001',node.source,'Target is not an XF variation: '+target);
    }
    if(rt===types.get('image')||rt===types.get('teaser')){
      const ref=value(node,'fileReference');
      if(ref!==undefined&&value(node,'isDecorative')!==true&&(typeof value(node,'alt')!=='string'||!value(node,'alt').trim())&&value(node,'altValueFromDAM')!==true) add('SF-L2-ASSET-002',node.source,'Missing image alternative text: '+path);
    }
    if(path.includes('/actions/')&&value(node,'link')!==undefined){
      const link=value(node,'link');
      if(typeof link!=='string'||(!/^https?:\/\//.test(link)&&!nodes.has(link+'/jcr:content'))) add('SF-L2-REF-001',node.source,'Unresolved CTA link: '+link);
    }
    const libs=value(node,'clientlibs');
    if(Array.isArray(libs)&&libs.some(lib=>typeof lib==='string'&&lib.startsWith('core.wcm.components.commons.datalayer.'))) add('SF-L2-CONFIG-001',node.source,'Data Layer native clientlib must not be duplicated');
    const allowedTemplates=value(node,'cq:allowedTemplates');
    if(allowedTemplates!==undefined&&(!Array.isArray(allowedTemplates)||allowedTemplates.some(t=>!declaredTemplates.has(t)||!nodes.has(t)))) add('SF-L2-TEMPLATE-002',node.source,'Invalid allowed template reference');
    const allowed=value(node,'components');
    if(allowed!==undefined&&(!Array.isArray(allowed)||allowed.some(p=>typeof p!=='string'||!p.startsWith('/libs/')||!typesHas(p.slice(6))))) add('SF-L2-NATIVE-001',node.source,'Unknown allowed component path');
    const ids=value(node,'cq:styleIds');
    if(ids!==undefined&&(!Array.isArray(ids)||ids.some(s=>!stylesById.has(s)))) add('SF-L2-STYLE-002',node.source,'Unknown selected style ID');
  }
  function typesHas(rt){return [...types.values()].includes(rt)}
  const binding=nodes.get(content+'/jcr:content');
  if(site.implementedScopes.includes(content)&&(value(binding,'cq:conf')!==conf||value(binding,'sling:configRef')!==conf)) add('SF-L2-REF-001','manifests/site-foundation.json','Missing tenant-root configuration binding');
  if(site.implementedScopes.includes(xf)){
    for(const lang of site.localization.languages){
      for(const kind of ['header','footer']){
        const p=xf+'/'+lang.id+'/'+kind+'/master';
        const node=nodes.get(p+'/jcr:content');
        if(type(node)!==xfPage||value(node,'cq:xfMasterVariation')!==true||value(node,'cq:xfVariantType')!=='web'||value(node,'cq:template')!==wcm+'/templates/experience-fragments-'+kind) add('SF-L2-XF-002','manifests/site-foundation.json','Missing or invalid localized XF variation: '+p);
      }
      const home=content+'/'+lang.id+'/'+lang.homeSlug;
      if(!nodes.has(home+'/jcr:content')) add('SF-L2-REF-001','manifests/site-foundation.json','Missing localized Home: '+home);
    }
  }
  validateTemplateFoundation(site,nodes,types,add);
  validateAuthoringGovernance(site,nodes,types,policies,add);
  validateStyleSystem(nodes,types,policies,styles,add);
  validateComponentContracts(site,nodes,components,policies,styles,add);
  validateEditorialContracts(nodes,components,policies,add);
  validateMediaContracts(site,nodes,components,policies,add);
  validateDocumentContracts(nodes,components,policies,add);
  validateInteractiveContracts(nodes,components,policies,add);
  validateReusableContracts(site,nodes,components,policies,models,add);
  validateNavigationContracts(site,nodes,components,policies,add);
  validateFormsContracts(nodes,components,policies,add);
  validateStarterContent(site,nodes,types,add);
  validateErrorContent(site,nodes,types,add);
  validateStructuredContent(site,models,assets,nodes,types,add);
  validateShowcase(site,nodes,components,styles,add);
  return issues;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const issues=await validateContracts();
  const report={stage:'site-source-contracts',level:'L2',status:issues.length?'failed':'passed',issues,limitations:['Source-level subset only','Effective policy resolution and authoring deferred to AEM runtime','XF localization, rendered headings, SEO and public URLs require runtime','HTTP error status, sitemap exclusion, CF creation/editor/query/rendering deferred; Showcase authoring, rendering and selective publication deferred']};
  await writeDiagnosticReport(report,'l2-contracts.json');
  console.log(JSON.stringify(report,null,2));
  process.exitCode=issues.length?1:0;
}
