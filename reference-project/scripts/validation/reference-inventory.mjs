// SF5.2 / SF6.3 : preflight L2 pour la simulation L3. L'inventaire
// décrit quoi remapper et quoi préserver; il ne transforme rien.
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readRepositoryModel, under } from './repository-model.mjs';
import { tenantRoots, scopeKey, validateTenantIdentity } from './tenant-identity.mjs';
import {writeDiagnosticReport} from './report-output.mjs';

const projectRoot=fileURLToPath(new URL('../../',import.meta.url));
const manifestNames=['site-foundation','component-catalog','policy-catalog','style-registry','asset-catalog','content-model-catalog'];
const page='contentRoot',conf='configRoot',dam='damRoot',xf='xfRoot';
const lexical=(a,b)=>a<b?-1:a>b?1:0;
const val=(node,key)=>node?.properties[key]?.value;
const repositoryLike=v=>typeof v==='string'&&v.startsWith('/');
const technicalModel='/libs/settings/dam/cfm/model-types/fragment';
const nativeXfTemplate='/libs/cq/experience-fragments/components/experiencefragment/template';
const xfParent='cq/experience-fragments/components/experiencefragment';
const pathTypes=new Set(['String','Undefined','Path']);
const stringTypes=new Set(['String','Undefined']);
const canonicalPath=v=>typeof v==='string'&&v.startsWith('/')&&!/[\\?#\u0000-\u001f\u007f]/.test(v)&&v.slice(1).split('/').every(s=>s&&s!=='.'&&s!=='..'&&!/%[0-9a-f]{2}/i.test(s));
const relativePath=v=>typeof v==='string'&&!v.startsWith('/')&&canonicalPath('/'+v);
function httpUrl(v){
 if(typeof v!=='string'||!/^https?:\/\//i.test(v))return false;
 try{const u=new URL(v);return ['http:','https:'].includes(u.protocol)&&!!u.hostname&&!u.username&&!u.password}catch{return false}
}
const rules=Object.freeze({
 'cq:conf':{scope:conf,exact:true},'sling:configRef':{scope:conf,exact:true},
 'cq:template':{scope:conf,sub:'settings/wcm/templates',primary:'cq:Template'},
 'cq:templateType':{scope:conf,sub:'settings/wcm/template-types',primary:'cq:Template'},
 'cq:allowedTemplates':{scope:conf,sub:'settings/wcm/templates',primary:'cq:Template',multi:true},
 'fragmentVariationPath':{scope:xf,primary:'cq:Page',optional:true},
 'fileReference':{scope:dam,primary:'dam:Asset',optional:true},
 'fragmentPath':{scope:dam,primary:'dam:Asset',optional:true},
 'modelPath':{scope:conf,sub:'settings/dam/cfm/models',primary:'cq:Template',optional:true},
 'parentPath':{scope:dam,optional:true},'cq:parentPath':{scope:dam},
 'cq:model':{scope:conf,sub:'settings/dam/cfm/models',primary:'cq:Template'},
 'policy-cfm-allowedModelsByPaths':{scope:conf,sub:'settings/dam/cfm/models',primary:'cq:Template',multi:true},
 'navigationRoot':{scope:page,primary:'cq:Page',optional:true},
 'parentPage':{scope:page,primary:'cq:Page',optional:true},
 'searchIn':{scope:page,primary:'cq:Page',optional:true},
 'tagsSearchRoot':{scope:page,primary:'cq:Page',optional:true},
 'cq:redirectTarget':{scope:page,primary:'cq:Page'},
 'link':{scope:page,primary:'cq:Page',external:true,optional:true},
 'linkURL':{scope:page,primary:'cq:Page',external:true,optional:true}
});
const editorialKeys=new Set(['jcr:title','jcr:description','text','title','summary','body','alt','description','linkText','helpMessage','requiredMessage','constraintMessage','dc:title','dc:description','dc:creator','dc:rights','jcr:createdBy','jcr:lastModifiedBy']);
const preservedProperties={
 'sling:resourceType':{kind:'native-resource-type'},
 'components':{kind:'native-component-path',multi:true},
 'clientlibs':{kind:'native-clientlib',multi:true},
 'cq:styleIds':{kind:'style-id',multi:true},
 'cq:styleId':{kind:'style-id'},
 'cq:styleClasses':{kind:'style-class'},
 'cq:styleDefaultClasses':{kind:'style-class'},
 'cq:tags':{kind:'native-tag-id',multi:true}
};
const nodeLocation=(node,property,index)=>({kind:'node',path:node.path,property,index});
const manifestLocation=(name,pointer)=>({kind:'manifest',name,pointer});
const fileOf=name=>'manifests/'+name+'.json';
const pointerString=p=>'/'+p.map(v=>String(v).replaceAll('~','~0').replaceAll('/','~1')).join('/');
function compareRecord(a,b){
 return lexical(JSON.stringify(a.location),JSON.stringify(b.location));
}

// Contrat strict sur les valeurs absolues du payload de référence.
// Les IDs et les chemins relatifs ont une sémantique propre, les
// descriptions/URL de preuve ne deviennent jamais des références JCR.
export function buildReferenceInventory(site,manifests,nodes,binaries=new Map()){
 const resources=[],references=[],issues=[];
 const fail=(ruleId,source,location,message)=>issues.push({ruleId,level:'L2',status:'failed',severity:'error',blocking:true,source,location,message});
 for(const i of validateTenantIdentity(site))issues.push({...i,level:'L1',status:'failed',severity:'error',blocking:true});
 if(issues.length)return {resources,references,issues};
 const roots=tenantRoots(site.tenant.id);
 const modelRoot=roots.configRoot+'/settings/dam/cfm/models/content-item';
 const nativeAllowed=new Set((manifests['component-catalog']?.items??[]).filter(c=>c.native.allowedComponentPath==='/libs/'+c.native.resourceType&&c.native.resourceType.startsWith('core/wcm/components/')).map(c=>c.native.allowedComponentPath));
 const emit=(location,source,kind,value,action,target,typed)=>references.push({location,source,kind,value,action,...(target?{target}:{}),...(typed?{type:typed.type,multi:typed.multi,explicit:typed.explicit}: {})});
 const bad=(source,loc,msg,rule='SF-L2-SEMREF-001')=>fail(rule,source,loc,msg);
 function local(value,spec,loc,source,typed,kind='tenant-path',action='remap',literal=value){
  if(!canonicalPath(value)||scopeKey(value,roots)!==spec.scope||!site.implementedScopes.some(r=>under(value,r))){
   bad(source,loc,'Expected local '+spec.scope+' reference, got '+String(value));return;
  }
  const root=roots[spec.scope];
  if((spec.exact&&value!==root)||(spec.sub&&!under(value,root+'/'+spec.sub))){
   bad(source,loc,'Reference outside semantic target scope: '+value);return;
  }
  if(!nodes.has(value)||(spec.primary&&nodes.get(value).primaryType!==spec.primary)){
   bad(source,loc,'Missing or incompatible tenant-local target: '+value,'SF-L2-SEMREF-002');return;
  }
  emit(loc,source,kind,literal,action,value,typed);
 }
 function propertyValues(node,key,prop,spec,visit){
  const loc=nodeLocation(node,key,null);
  if(prop.multi!==!!spec.multi||!((spec.path?pathTypes:stringTypes).has(prop.type)||(spec.external&&prop.type==='URI'))||(prop.multi&&!Array.isArray(prop.value))){
   bad(node.source,loc,'Incorrect property type/cardinality for semantic reference: '+key,'SF-L2-SEMREF-003');return;
  }
  const values=prop.multi?prop.value:[prop.value];
  for(let i=0;i<values.length;i++){
   const location=nodeLocation(node,key,prop.multi?i:null),value=values[i];
   if(typeof value!=='string'){bad(node.source,location,'Reference requires a string value','SF-L2-SEMREF-003');continue;}
   if(!value&&spec.optional){emit(location,node.source,'empty-reference',value,'preserve',undefined,prop);continue;}
   visit(value,location);
  }
 }
 function nativePath(value,location,source,typed,allowed){
  if(!allowed){bad(source,location,'Unexpected native path: '+value);return;}
  emit(location,source,'native-path',value,'preserve',undefined,typed);
 }
 function resource(kind,path,node){
  const scope=scopeKey(path,roots),loc={kind,path};
  if(node.path!==path||!canonicalPath(path)||!scope||!site.implementedScopes.some(r=>under(path,r))){
   bad(node.source,loc,'Resource outside its declared tenant identity: '+path);return;
  }
  resources.push({kind,path,scope,source:node.source});
 }
 for(const [path,node] of [...nodes].sort(([a],[b])=>lexical(a,b))){
  resource('node',path,node);
  for(const key of Object.keys(node.properties).sort()){
   const prop=node.properties[key],source=node.source;
   // Exceptions du modèle CFM et du parent XF: aucune exemption /libs
   // générique, aucun faux nœud /content/entities à provisionner.
   if(key==='dataTypesConfig'){
    propertyValues(node,key,prop,{path:false},(value,loc)=>nativePath(value,loc,source,prop,path===modelRoot+'/jcr:content/model'&&value==='/mnt/overlay/settings/dam/cfm/models/formbuilderconfig/datatypes'));continue;
   }
   if(key==='allowedPaths'||key==='cq:targetPath'){
    const isAllowed=key==='allowedPaths';
    propertyValues(node,key,prop,{multi:isAllowed,path:false},(value,loc)=>{
     if(path!==(isAllowed?modelRoot:modelRoot+'/jcr:content/model')||value!==(isAllowed?'/content/entities(/.*)?':'/content/entities')){
      bad(source,loc,'Unexpected CFM technical path convention: '+value);return;
     }
     emit(loc,source,'native-technical',value,'preserve',undefined,prop);
    });continue;
   }
   if(key==='cq:scaffolding'||key==='rootPath'||key==='image'){
    const isModelScaffold=key==='cq:scaffolding'&&path===modelRoot+'/jcr:content';
    const isModelImage=key==='rootPath'&&path.startsWith(modelRoot+'/jcr:content/model/cq:dialog/content/items/')&&val(node,'name')==='image'&&val(node,'sling:resourceType')==='dam/cfm/models/editor/components/contentreference';
    const isCfImage=key==='image'&&under(path,roots.damRoot+'/fragments')&&path.endsWith('/jcr:content/data/master');
    if(isModelScaffold||isModelImage||isCfImage){
     const spec=isModelScaffold?{scope:conf,sub:'settings/dam/cfm/models/content-item/jcr:content/model'}:isModelImage?{scope:dam,exact:true}:{scope:dam,primary:'dam:Asset',optional:true};
     propertyValues(node,key,prop,{...spec,path:true},(value,loc)=>local(value,spec,loc,source,prop));continue;
    }
    // Propriété homonyme en dehors du contexte déclaré: ne pas remapper.
    if((prop.multi?prop.value:[prop.value]).some(repositoryLike))bad(source,nodeLocation(node,key,null),'Path-like property outside its supported semantic context: '+key,'SF-L2-SEMREF-004');
    continue;
   }
   if(key==='cq:policy'){
    propertyValues(node,key,prop,{path:false},(value,loc)=>{
     if(!relativePath(value)){bad(source,loc,'Expected native relative cq:policy mapping: '+value);return;}
     const target=roots.configRoot+'/settings/wcm/policies/'+value;
     if(val(nodes.get(target),'sling:resourceType')!=='wcm/core/components/policy/policy'){bad(source,loc,'Missing mapped policy: '+target,'SF-L2-SEMREF-002');return;}
     local(target,{scope:conf,sub:'settings/wcm/policies'},loc,source,prop,'policy-relative','preserve',value);
    });continue;
   }
   if(Object.hasOwn(rules,key)){
    const spec=rules[key];
    propertyValues(node,key,prop,{...spec,path:true},(value,loc)=>{
     if(key==='cq:template'&&value===nativeXfTemplate){
      nativePath(value,loc,source,prop,under(path,roots.xfRoot)&&val(node,'sling:resourceType')===xfParent);return;
     }
     if(key==='cq:templateType'&&value===technicalModel){nativePath(value,loc,source,prop,path===modelRoot+'/jcr:content');return;}
     if(spec.external&&httpUrl(value)){emit(loc,source,'external-url',value,'preserve',undefined,prop);return;}
     // Les URI sont réservées au cas URL externe, pas à une JCR path.
     if(prop.type==='URI'){bad(source,loc,'URI type only supported for external URL','SF-L2-SEMREF-003');return;}
     local(value,spec,loc,source,prop);
    });continue;
   }
   if(Object.hasOwn(preservedProperties,key)){
    const spec=preservedProperties[key];
    propertyValues(node,key,prop,{...spec,path:false},(value,loc)=>{
     if(spec.kind==='native-component-path'){nativePath(value,loc,source,prop,nativeAllowed.has(value));return;}
     if(!value||repositoryLike(value)){bad(source,loc,'Invalid preserved native identifier: '+key);return;}
     emit(loc,source,spec.kind,value,'preserve',undefined,prop);
    });continue;
   }
   // Texte éditorial et descriptions restent des littéraux. Détecter
   // conservativement un attribut de lien HTML non HTTP(S)/ancre; aucun
   // parseur/remapper HTML général n'est implémenté dans cette tranche.
   if((editorialKeys.has(key)||key.startsWith('accessibility'))&&!['Path','Reference','WeakReference'].includes(prop.type)){
    if(!prop.multi&&typeof prop.value==='string'&&/<[a-z][^>]*\b(?:href|src)\s*=/i.test(prop.value)){
     const attrs=[...prop.value.matchAll(/\b(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)];
     if(!attrs.length||attrs.some(m=>{const link=m[1]??m[2]??m[3];return !httpUrl(link)&&!link.startsWith('#')}))bad(source,nodeLocation(node,key,null),'Embedded HTML reference requires an explicit semantic contract; no global text substitution','SF-L2-SEMREF-004');
    }
    continue;
   }
   if(['Path','Reference','WeakReference'].includes(prop.type)||(prop.multi?prop.value:[prop.value]).some(repositoryLike))bad(source,nodeLocation(node,key,null),'Unclassified repository-like property: '+key,'SF-L2-SEMREF-004');
  }
 }
 for(const [path,binary] of [...binaries].sort(([a],[b])=>lexical(a,b)))resource('binary',path,binary);

 // Les entrées des six manifestes sont inventoriées par pointeurs JSON
 // explicites. Les URLs de preuves et descriptions ne sont pas réécrites.
 const visited=new Set(),token=(name,p)=>name+pointerString(p);
 function entry(name,p,value,spec,kind='tenant-path',action='remap'){
  visited.add(token(name,p));const loc=manifestLocation(name,p),source=fileOf(name);
  if(kind==='native-path'){nativePath(value,loc,source,undefined,nativeAllowed.has(value));return;}
  if(kind==='dam-relative'){
   if(!relativePath(value)){bad(source,loc,'Invalid relative DAM path');return;}
   local(roots.damRoot+'/'+value,{scope:dam,primary:'dam:Asset'},loc,source,undefined,kind,'preserve',value);return;
  }
  if(kind==='template-identity'||kind==='tenant-identity'||kind==='native-resource-type'){
   emit(loc,source,kind,value,action);return;
  }
  local(value,spec,loc,source,undefined,kind,action);
 }
 const sn='site-foundation';
 entry(sn,['identity','templateId'],site.identity.templateId,{},'template-identity','preserve');
 entry(sn,['tenant','id'],site.tenant.id,{},'tenant-identity');
 for(const [key,value] of Object.entries(roots))entry(sn,['tenant',key],site.tenant[key],{scope:key,exact:true});
 for(const key of ['allowedScopes','implementedScopes'])site[key].forEach((v,i)=>entry(sn,[key,i],v,{scope:scopeKey(v,roots),exact:true}));
 for(const [key,sub] of [['templates','settings/wcm/templates'],['templateTypes','settings/wcm/template-types']])site[key].forEach((v,i)=>entry(sn,[key,i,'path'],v.path,{scope:conf,sub,primary:'cq:Template'}));
 for(const [i,p] of (manifests['policy-catalog']?.items??[]).entries())entry('policy-catalog',['items',i,'path'],p.path,{scope:conf,sub:'settings/wcm/policies'});
 for(const [i,a] of (manifests['asset-catalog']?.items??[]).entries())entry('asset-catalog',['items',i,'path'],a.path,{},'dam-relative','preserve');
 for(const [i,m] of (manifests['content-model-catalog']?.items??[]).entries()){
  entry('content-model-catalog',['items',i,'path'],m.path,{scope:conf,sub:'settings/dam/cfm/models',primary:'cq:Template'});
  for(const [key,spec] of [['fragments',{scope:dam,primary:'dam:Asset'}],['allowedModelFolders',{scope:dam}]])for(const [j,v] of (m.references?.[key]??[]).entries())entry('content-model-catalog',['items',i,'references',key,j],v,spec);
 }
 const cn='component-catalog';
 for(const [i,c] of (manifests[cn]?.items??[]).entries()){
  entry(cn,['items',i,'native','resourceType'],c.native.resourceType,{},'native-resource-type','preserve');
  entry(cn,['items',i,'native','allowedComponentPath'],c.native.allowedComponentPath,{},'native-path','preserve');
  for(const [j,cfg] of (c.configuration??[]).entries()){
   if(cfg.id==='language-navigation.root')entry(cn,['items',i,'configuration',j,'expected'],cfg.expected,{scope:page,exact:true});
   if(cfg.id==='form-container.children'&&Array.isArray(cfg.expected))cfg.expected.forEach((v,k)=>entry(cn,['items',i,'configuration',j,'expected',k],v,{},'native-path','preserve'));
  }
 }
 // Fail closed sur un nouveau chemin absolu dans une valeur de contrat
 // non inventoriée; les champs de prose/preuves sont des littéraux.
 const prose=new Set(['scope','description','limitations','source','provenance','evidenceRefs','prerequisites','title','label']);
 function scan(name,value,p=[]){
  if(p.some(k=>prose.has(k)))return;
  if(Array.isArray(value)){value.forEach((x,i)=>scan(name,x,[...p,i]));return;}
  if(value&&typeof value==='object'){Object.entries(value).forEach(([k,v])=>scan(name,v,[...p,k]));return;}
  if(repositoryLike(value)&&!visited.has(token(name,p)))bad(fileOf(name),manifestLocation(name,p),'Unclassified manifest repository path: '+pointerString(p),'SF-L2-SEMREF-004');
 }
 for(const name of manifestNames)scan(name,name===sn?site:manifests[name]);
 resources.sort((a,b)=>lexical(a.path,b.path)||lexical(a.kind,b.kind));
 references.sort(compareRecord);
 issues.sort((a,b)=>lexical(JSON.stringify(a.location??a.source),JSON.stringify(b.location??b.source))||lexical(a.ruleId,b.ruleId));
 return {resources,references,issues};
}
export async function loadReferenceSource(project=projectRoot){
 const manifests=Object.fromEntries(await Promise.all(manifestNames.map(async name=>[name,JSON.parse(await readFile(join(project,fileOf(name)),'utf8'))])));
 const site=manifests['site-foundation'],identities=validateTenantIdentity(site);
 if(identities.length)return {manifests,nodes:new Map(),binaries:new Map(),issues:identities.map(i=>({...i,level:'L1',status:'failed',severity:'error',blocking:true}))};
 const {nodes,binaries,issues}=await readRepositoryModel(project,site.allowedScopes,site.implementedScopes);
 return {manifests,nodes,binaries,issues:issues.map(i=>({...i,ruleId:'SF-L1-DOCVIEW-001',level:'L1',status:'failed',severity:'error',blocking:true}))};
}
export async function loadReferenceInventory(project=projectRoot){
 const {manifests,nodes,binaries,issues}=await loadReferenceSource(project);
 if(issues.length)return {resources:[],references:[],issues};
 return buildReferenceInventory(manifests['site-foundation'],manifests,nodes,binaries);
}
export function summarizeInventory(inventory){
 const byKind={},byAction={},byProperty={};
 for(const r of inventory.references){
  byKind[r.kind]=(byKind[r.kind]??0)+1;byAction[r.action]=(byAction[r.action]??0)+1;
  if(r.location.kind==='node')byProperty[r.location.property]=(byProperty[r.location.property]??0)+1;
 }
 return {nodes:inventory.resources.filter(r=>r.kind==='node').length,binaries:inventory.resources.filter(r=>r.kind==='binary').length,references:inventory.references.length,byKind,byAction,byProperty};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{
  const result=await loadReferenceInventory();
  const report={stage:'tenant-reference-inventory-a',level:'L2',status:result.issues.length?'failed':'passed',summary:summarizeInventory(result),issues:result.issues,...(process.argv.includes('--details')?{resources:result.resources,references:result.references}:{}),limitations:['Semantic inventory only; cloning/remapping and L3 reported separately','No runtime validation, ACL, JCR UUID resolution, arbitrary HTML remapping or initializer']};
  await writeDiagnosticReport(report,'l2-inventory.json');
  console.log(JSON.stringify(report,null,2));
  process.exitCode=result.issues.length?1:0;
 }catch(error){console.error(error.message);process.exitCode=1;}
}
