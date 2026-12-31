// SF6.3 : résultat attendu du provisioning, jamais le moteur Adobe.
// Aucune écriture JCR/FileVault, aucune sélection/génération de profil.
import { createHash } from 'node:crypto';
import { isDeepStrictEqual as equal } from 'node:util';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { under } from './repository-model.mjs';
import { isTenantId, tenantRoots, scopeKey } from './tenant-identity.mjs';
import { buildReferenceInventory, loadReferenceSource } from './reference-inventory.mjs';
import { validateAssets } from './assets.mjs';
import { policyFingerprint } from './contracts.mjs';
import { contentModelFingerprint } from './structured-content.mjs';
import {writeDiagnosticReport} from './report-output.mjs';

const sharedRoots=new Set(['/conf','/content','/content/dam','/content/experience-fragments']);
const compare=(a,b)=>a<b?-1:a>b?1:0;
const sorted=map=>[...map].sort(([a],[b])=>compare(a,b));
const siteOf=s=>s.manifests['site-foundation'];
const emptyExisting=()=>({nodes:new Map(),binaries:new Map(),tenantIds:[]});
const issue=(ruleId,message,context={})=>({ruleId,level:'L3',status:'failed',severity:'error',blocking:true,message,...context});
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
// Ordre des objets/maps non sémantique, tableaux et inlineChildren ordonnés;
// hacher les octets réels, pas seulement le checksum déclaré.
function canonical(value){
 if(Buffer.isBuffer(value))return {bytes:hash(value),size:value.length};
 if(value instanceof Map)return sorted(value).map(([k,v])=>[k,canonical(v)]);
 if(Array.isArray(value))return value.map(canonical);
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort(compare).map(k=>[k,canonical(value[k])]));
 return value;
}
export const graphDigest=graph=>hash(JSON.stringify(canonical({manifests:graph.manifests,nodes:graph.nodes,binaries:graph.binaries})));
const resultDigest=result=>hash(JSON.stringify(canonical({tenants:result.tenants,combined:result.combined})));
const cloneBinary=b=>({...structuredClone(b),bytes:Buffer.from(b.bytes)});
export function deriveProvisioningTenantIds(source){
 const sourceId=siteOf(source).tenant.id;
 const candidates=['alpha','bravo','charlie','delta','tenant-alpha','tenant-bravo'];
 const ids=[];
 for(const id of candidates){
  if(id!==sourceId&&isTenantId(id)&&ids.length<2)ids.push(id);
 }
 if(ids.length!==2)throw Error('Unable to derive two disjoint tenant IDs');
 return ids;
}
function mapPath(path,from,to){
 const key=scopeKey(path,from);
 if(!key)throw Error('Cannot map path outside source scopes: '+path);
 return to[key]+path.slice(from[key].length);
}
const inventoryOf=s=>buildReferenceInventory(siteOf(s),s.manifests,s.nodes,s.binaries);
function locatorKey(l){return JSON.stringify(l);}
function getAt(object,pointer){return pointer.reduce((v,k)=>v?.[k],object);}
function setAt(object,pointer,value){
 const parent=getAt(object,pointer.slice(0,-1)),key=pointer.at(-1);
 if(!parent||!Object.hasOwn(parent,key))throw Error('Invalid manifest locator: '+JSON.stringify(pointer));
 parent[key]=value;
}
function materialize(source,ids,existing,inventory){
 const from=tenantRoots(siteOf(source).tenant.id),tenants=new Map();
 const combined={nodes:new Map(sorted(existing.nodes).map(([p,n])=>[p,structuredClone(n)])),binaries:new Map(sorted(existing.binaries).map(([p,b])=>[p,cloneBinary(b)]))};
 for(const id of [...ids].sort(compare)){
  const to=tenantRoots(id),nodes=new Map(),binaries=new Map(),manifests=structuredClone(source.manifests);
  for(const [p,n] of sorted(source.nodes)){
   const path=mapPath(p,from,to);nodes.set(path,{...structuredClone(n),path});
  }
  for(const [p,b] of sorted(source.binaries)){
   const path=mapPath(p,from,to);binaries.set(path,{...cloneBinary(b),path});
  }
  // Le seul moteur de transformation travaille avec les locators classifiés.
  for(const r of inventory.references){
   if(r.action!=='remap')continue;
   const value=r.kind==='tenant-identity'?id:mapPath(r.value,from,to);
   const l=r.location;
   if(l.kind==='manifest')setAt(manifests[l.name],l.pointer,value);
   else {
    const prop=nodes.get(mapPath(l.path,from,to)).properties[l.property];
    if(l.index===null)prop.value=value;else prop.value[l.index]=value;
   }
  }
  for(const [p,n] of nodes)combined.nodes.set(p,n);
  for(const [p,b] of binaries)combined.binaries.set(p,b);
  tenants.set(id,{manifests,nodes,binaries});
 }
 return {tenants,combined};
}
function preflight(source,ids,existing){
 const issues=[],site=siteOf(source),inventory=inventoryOf(source);
 const sourceIssues=[...(source.issues??[]),...inventory.issues];
 for(const i of sourceIssues)issues.push(issue('INV-04','Source preflight: '+i.message,{source:i.source,sourceRule:i.ruleId,location:i.location}));
 if(!sourceIssues.length){
  for(const i of validateAssets(site,source.manifests['asset-catalog'],source.nodes,source.binaries))issues.push(issue('INV-08','Source asset dependency: '+i.message,{source:i.source}));
 }
 if(!Array.isArray(ids)||ids.length!==2||new Set(ids).size!==2)issues.push(issue('INV-02','Exactly two distinct tenant IDs are required'));
 const occupied=new Set(existing.tenantIds??[]),planned=[];
 for(const id of Array.isArray(ids)?ids:[]){
  if(!isTenantId(id)||id===site?.tenant?.id||occupied.has(id)){issues.push(issue('INV-02','Invalid, reserved, source or occupied tenant ID: '+id,{tenant:id}));continue;}
  occupied.add(id);
  const roots=Object.values(tenantRoots(id));
  for(const root of roots){
   if(planned.some(other=>under(root,other)||under(other,root)))issues.push(issue('INV-03','Overlapping planned tenant scope: '+root,{tenant:id,path:root}));
   planned.push(root);
  }
  for(const [p] of existing.nodes)if(!sharedRoots.has(p)&&roots.some(r=>under(p,r)||under(r,p)))issues.push(issue('INV-03','Existing node overlaps target scope: '+p,{tenant:id,path:p}));
  for(const [p] of existing.binaries)if(roots.some(r=>under(p,r)||under(r,p)))issues.push(issue('INV-03','Existing binary overlaps target scope: '+p,{tenant:id,path:p}));
 }
 return {inventory,issues};
}
// Oracle indépendant du moteur mapPath : position du segment tenant selon
// les quatre racines explicites, jamais un remplacement de sous-chaîne.
function oraclePath(path,sourceId,destinationId){
 const segments=path.split('/');
 let i=-1;
 if(segments[1]==='conf')i=2;
 if(segments[1]==='content')i=['dam','experience-fragments'].includes(segments[2])?3:2;
 if(i<0||segments[i]!==sourceId)throw Error('Unexpected oracle path: '+path);
 segments[i]=destinationId;return segments.join('/');
}
function tenantSegment(path){
 if(typeof path!=='string'||!path.startsWith('/'))return undefined;
 const parts=path.split('/');
 return parts[1]==='conf'?parts[2]:parts[1]==='content'?(['dam','experience-fragments'].includes(parts[2])?parts[3]:parts[2]):undefined;
}
function expectedReference(r,from,id){
 const l=r.location,loc=l.kind==='node'?{...l,path:oraclePath(l.path,from,id)}:l;
 const value=r.action==='preserve'?r.value:r.kind==='tenant-identity'?id:oraclePath(r.value,from,id);
 return {...r,location:loc,value,...(r.target?{target:oraclePath(r.target,from,id)}:{})};
}
function xfCycleIssues(graph,id,references){
 const root='/content/experience-fragments/'+id,edges=new Map();
 for(const r of references){
  if(r.location.kind!=='node'||r.location.property!=='fragmentVariationPath'||!r.target||!under(r.location.path,root))continue;
  let owner=r.location.path;
  while(owner!==root&&graph.nodes.get(owner)?.primaryType!=='cq:Page')owner=owner.slice(0,owner.lastIndexOf('/'));
  if(owner===root||!under(owner,root))continue;
  if(!edges.has(owner))edges.set(owner,new Set());edges.get(owner).add(r.target);
 }
 const active=new Set(),done=new Set(),issues=[];
 const visit=p=>{
  if(active.has(p)){issues.push(issue('INV-04','Cyclic provisioned XF references: '+[...active,p].join(' -> '),{tenant:id,path:p}));return;}
  if(done.has(p))return;
  active.add(p);for(const target of edges.get(p)??[])visit(target);active.delete(p);done.add(p);
 };
 for(const p of edges.keys())visit(p);
 return issues;
}
// Vérification indépendante : reclassifier les graphes cibles, vérifier
// toutes les propriétés (y compris celles hors inventaire) et les manifestes.
// Utilisable aussi sur un résultat corrompu par une fixture négative.
export function verifySimulation(source,result,ids,existing=emptyExisting()){
 ids=ids??deriveProvisioningTenantIds(source);
 const issues=[],sourceId=siteOf(source).tenant.id,inventory=inventoryOf(source);
 const add=(rule,message,tenant,path)=>issues.push(issue(rule,message,{tenant,path}));
 if(graphDigest(source)!==result.sourceDigest)add('INV-01','Source changed after snapshot');
 if(result.tenants.size!==ids.length||new Set(ids).size!==ids.length||ids.some(id=>!result.tenants.has(id)))add('INV-02','Unexpected simulated tenant identities');
 const expectedNodes=new Set(existing.nodes.keys()),expectedBinaries=new Set(existing.binaries.keys());
 for(const id of ids){
  const g=result.tenants.get(id);if(!g)continue;
  const expected=inventory.references.map(r=>expectedReference(r,sourceId,id));
  const expectedByLocator=new Map(expected.map(r=>[locatorKey(r.location),r]));
  const actual=inventoryOf(g),site=siteOf(g);
  if(site.tenant.id!==id||site.identity.templateId!==siteOf(source).identity.templateId)add('INV-02','Tenant or template identity mismatch',id);
  for(const i of actual.issues)add('INV-04','Target semantic inventory: '+i.message,id,i.location?.path??i.source);
  const actualByLocator=new Map(actual.references.map(r=>[locatorKey(r.location),r]));
  for(const r of expected){
   const got=actualByLocator.get(locatorKey(r.location)),l=r.location;
   // Lire aussi la valeur brute : une référence invalide n'est pas émise
   // par le reclassifier, mais doit être diagnostiquée comme résiduelle/cross.
   const prop=l.kind==='node'?g.nodes.get(l.path)?.properties[l.property]:undefined;
   const value=l.kind==='manifest'?getAt(g.manifests[l.name],l.pointer):l.index===null?prop?.value:prop?.value?.[l.index];
   if(r.action==='remap'&&typeof value==='string'){
    const owner=r.kind==='tenant-identity'?value:tenantSegment(value);
    if(owner===sourceId)add('INV-07','Residual source reference: '+value,id,l.path??l.name);
    else if(isTenantId(owner)&&owner!==id)add('INV-05','Cross-tenant reference: '+value,id,l.path??l.name);
   }
   if(!equal(got,r)||!equal(value,r.value))add(r.action==='preserve'?'INV-06':'INV-04','Reference mismatch: '+locatorKey(l),id,l.path??l.name);
   if(r.target&&!g.nodes.has(r.target))add('INV-04','Missing local target: '+r.target,id,l.path??l.name);
   if(prop&&(prop.type!==r.type||prop.multi!==r.multi||prop.explicit!==r.explicit))add('INV-09','Reference metadata changed: '+l.property,id,l.path);
  }
  for(const r of actual.references)if(!expectedByLocator.has(locatorKey(r.location)))add('INV-04','Unexpected semantic reference: '+locatorKey(r.location),id,r.location.path);
  if(g.nodes.size!==source.nodes.size||g.binaries.size!==source.binaries.size)add('INV-03','Resource cardinality changed',id);
  for(const [p,n] of source.nodes){
   const q=oraclePath(p,sourceId,id),target=g.nodes.get(q);
   if(expectedNodes.has(q))add('INV-03','Node collision: '+q,id,q);expectedNodes.add(q);
   if(!target||result.combined.nodes.get(q)!==target){add('INV-03','Missing or disconnected combined node',id,q);continue;}
   if(target.path!==q||target.primaryType!==n.primaryType||target.source!==n.source||!equal(target.inlineChildren,n.inlineChildren))add('INV-09','Node identity, provenance or child order changed',id,q);
   if(!equal(Object.keys(n.properties).sort(),Object.keys(target.properties).sort()))add('INV-09','Property inventory changed',id,q);
   for(const [key,prop] of Object.entries(n.properties)){
    const got=target.properties[key];
    if(!got||got.type!==prop.type||got.multi!==prop.multi||got.explicit!==prop.explicit||(prop.multi&&(!Array.isArray(got.value)||got.value.length!==prop.value.length)))add('INV-09','JCR property metadata changed: '+key,id,q);
    const expectedValue=prop.multi?prop.value.map((v,index)=>expectedByLocator.get(locatorKey({kind:'node',path:q,property:key,index}))?.value??v):expectedByLocator.get(locatorKey({kind:'node',path:q,property:key,index:null}))?.value??prop.value;
    if(!equal(got?.value,expectedValue))add('INV-06','Unexpected property value: '+key,id,q);
   }
  }
  for(const [p,b] of source.binaries){
   const q=oraclePath(p,sourceId,id),target=g.binaries.get(q);
   if(expectedBinaries.has(q))add('INV-03','Binary collision: '+q,id,q);expectedBinaries.add(q);
   if(!target||result.combined.binaries.get(q)!==target){add('INV-03','Missing or disconnected combined binary',id,q);continue;}
   if(!equal(target,{...b,path:q})||hash(target.bytes)!==b.checksum)add('INV-08','Original binary or metadata changed',id,q);
  }
  // Comparaison exhaustive du JSON, incluant IDs, styles, metadata, prose
  // et valeurs non inventoriées. L'oracle parcourt les feuilles sans setAt.
  function checkManifest(name,before,after,p=[]){
   if(before&&typeof before==='object'){
    if(!after||typeof after!=='object'||Array.isArray(before)!==Array.isArray(after)||!equal(Object.keys(before).sort(),Object.keys(after).sort())){add('INV-06','Manifest shape changed: '+name,id);return;}
    for(const k of Object.keys(before))checkManifest(name,before[k],after[k],[...p,Array.isArray(before)?Number(k):k]);
   }else{
    const ref=expectedByLocator.get(locatorKey({kind:'manifest',name,pointer:p}));
    if(!equal(after,ref?.value??before))add('INV-06','Unexpected manifest value: '+name+'/'+p.join('/'),id);
   }
  }
  if(!equal(Object.keys(g.manifests).sort(),Object.keys(source.manifests).sort()))add('INV-06','Manifest inventory changed',id);
  for(const [name,m] of Object.entries(source.manifests))checkManifest(name,m,g.manifests[name]);
  for(const i of validateAssets(site,g.manifests['asset-catalog'],g.nodes,g.binaries))add('INV-08',i.message,id,i.source);
  for(const p of g.manifests['policy-catalog'].items){
   try{if(policyFingerprint(g.nodes,p.path,id)!==p.fingerprint)add('INV-06','Policy baseline fingerprint changed: '+p.id,id,p.path);}
   catch(e){add('INV-04',e.message,id,p.path);}
  }
  for(const m of g.manifests['content-model-catalog'].items){
   try{if(contentModelFingerprint(g.nodes,m.path,id)!==m.fingerprint)add('INV-06','Content model baseline fingerprint changed: '+m.id,id,m.path);}
   catch(e){add('INV-04',e.message,id,m.path);}
  }
  issues.push(...xfCycleIssues(g,id,actual.references));
 }
 for(const [p,n] of existing.nodes)if(!equal(n,result.combined.nodes.get(p)))add('INV-03','Existing node changed',undefined,p);
 for(const [p,b] of existing.binaries)if(!equal(b,result.combined.binaries.get(p)))add('INV-03','Existing binary changed',undefined,p);
 if(!equal([...expectedNodes].sort(),[...result.combined.nodes.keys()].sort())||!equal([...expectedBinaries].sort(),[...result.combined.binaries.keys()].sort()))add('INV-03','Unexpected combined resource set');
 return issues;
}
function probeIsolation(source,result,ids){
 const [a,b]=ids.map(id=>result.tenants.get(id)),before=[graphDigest(source),graphDigest(b)],issues=[];
 const policy=a.manifests['policy-catalog'].items[0],node=a.nodes.get(policy.path),prop=node?.properties['jcr:title'];
 const binary=a.binaries.values().next().value,site=siteOf(a);
 if(!prop||!binary?.bytes.length)return [issue('INV-01','Missing independent mutation probe fixture')];
 const title=prop.value,byte=binary.bytes[0],template=site.identity.templateId;
 const aa=graphDigest(a);
 try{
  prop.value=title+' (simulation mutation)';binary.bytes[0]^=255;site.identity.templateId='simulation-probe';
  if(graphDigest(source)!==before[0]||graphDigest(b)!==before[1]||graphDigest(a)===aa)issues.push(issue('INV-01','Independent policy, binary or manifest mutation leaked'));
 }finally{prop.value=title;binary.bytes[0]=byte;site.identity.templateId=template;}
 if(graphDigest(a)!==aa||graphDigest(source)!==before[0]||graphDigest(b)!==before[1])issues.push(issue('INV-01','Graphs changed after mutation probe rollback'));
 return issues;
}
export function simulateProvisioning(source,ids,existing=emptyExisting()){
 ids=ids??deriveProvisioningTenantIds(source);
 const sourceDigest=graphDigest(source),{inventory,issues}=preflight(source,ids,existing);
 if(issues.length)return {sourceDigest,tenants:new Map(),combined:{nodes:new Map(),binaries:new Map()},issues,completed:false};
 const result={...materialize(source,ids,existing,inventory),sourceDigest};
 issues.push(...verifySimulation(source,result,ids,existing));
 if(!issues.length){
  issues.push(...probeIsolation(source,result,ids));
  // Reverse source/target insertion order; determinism is order-independent.
  const reversed={...source,nodes:new Map([...source.nodes].reverse()),binaries:new Map([...source.binaries].reverse())};
  const replay=materialize(reversed,[...ids].reverse(),existing,inventoryOf(reversed));
  if(resultDigest(result)!==resultDigest(replay))issues.push(issue('INV-10','Deterministic replay diverged'));
  if(sourceDigest!==graphDigest(source))issues.push(issue('INV-01','Source changed during simulation'));
 }
 return {...result,issues,completed:true};
}
export function summarizeSimulation(result){
 const invariants=Object.fromEntries(Array.from({length:10},(_,i)=>{
  const key='INV-'+String(i+1).padStart(2,'0');
  return [key,result.issues.some(x=>x.ruleId===key)?'failed':!result.completed||result.issues.length?'not-certified':key==='INV-08'?'partial-reference-profile':'passed'];
 }));
 const tenants=[...result.tenants].map(([id,g])=>({id,roots:tenantRoots(id),nodes:g.nodes.size,binaries:g.binaries.size,references:inventoryOf(g).references.length,digest:graphDigest(g)}));
 return {invariants,tenants,sharedOrganizationalRoots:[...sharedRoots],combined:{nodes:result.combined.nodes.size,binaries:result.combined.binaries.size},sourceDigest:result.sourceDigest,digest:result.completed?resultDigest(result):null};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{
  const source=await loadReferenceSource(),result=simulateProvisioning(source);
  const report={stage:'provisioning-simulation-b',level:'L3',status:result.issues.length?'failed':'passed-reference-profile',summary:summarizeSimulation(result),issues:result.issues,limitations:['Both tenants clone the real multilingual Starter reference payload, no profile generation or complete INV-08 matrix','Source-level synthetic graph only; no AEM runtime, ACL, wizard, package or delivery validation']};
  await writeDiagnosticReport(report,'l3-provisioning.json');
  console.log(JSON.stringify(report,null,2));
  process.exitCode=result.issues.length?1:0;
 }catch(error){console.error(error.message);process.exitCode=1;}
}
