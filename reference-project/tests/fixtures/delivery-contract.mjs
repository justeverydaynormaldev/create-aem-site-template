// Oracle d'exécution de fixtures SF5.3/SF5.4 (L3), exclusivement in-memory.
// Aucun serveur, règle Apache/Sling, parseur HTTP ou registre opérationnel.
import {under} from '../../scripts/validation/repository-model.mjs';
import {isTenantId,tenantRoots} from '../../scripts/validation/tenant-identity.mjs';

const slug=/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
// Exception explicite au slug éditorial : chemin réservé de la page d'erreur.
const validPagePath=parts=>parts.join('/')==='errors/404'||parts.every(s=>slug.test(s));
const hostPattern=/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
const requireContract=(condition,rule,message)=>{
 if(!condition)throw Error(rule+': '+message);
};
const fail=(reason)=>({kind:'refused',reason});
const pageAt=(graph,path)=>graph.nodes.get(path)?.primaryType==='cq:Page';
const assetAt=(graph,path)=>graph.nodes.get(path)?.primaryType==='dam:Asset';
const siteOf=graph=>graph.manifests['site-foundation'];
const publicUrl=(entry,path,query='')=>entry.site.delivery.scheme+'://'+entry.binding.canonicalHost+path+query;
// Ce sous-ensemble lexical des fixtures refuse les formes ambiguës au lieu
// d'imiter les étapes de décodage/normalisation de l'infrastructure réelle.
const fixturePath=path=>typeof path==='string'&&path.startsWith('/')&&!path.includes('//')&&!/[\\%?#\s\x00-\x1f\x7f]/u.test(path)&&!path.split('/').some(s=>s==='.'||s==='..');
const fixtureQuery=q=>typeof q==='string'&&(q===''||q.startsWith('?')&&!/[#\r\n\x00]/u.test(q));

export function compileBindings(bindings,graphs){
 const hosts=new Map();
 for(const binding of bindings){
  const {canonicalHost,aliases,tenantId,publicRoot,defaultLanguage,languages,technicalRoutes=[]}=binding;
  const graph=graphs.get(tenantId),site=graph&&siteOf(graph);
  requireContract(isTenantId(tenantId)&&site?.tenant.id===tenantId&&publicRoot===tenantRoots(tenantId).contentRoot&&site.tenant.contentRoot===publicRoot,'SF-L3-DELIVERY-001','Binding must reference the exact tenant public root');
  requireContract(site.delivery?.scheme==='https'&&site.delivery.languagePrefix==='required'&&site.delivery.homepage==='language-root','SF-L3-DELIVERY-001','Unsupported delivery convention');
  requireContract(Array.isArray(languages)&&languages.length>0&&new Set(languages.map(l=>l.id)).size===languages.length&&languages.some(l=>l.id===defaultLanguage),'SF-L3-DELIVERY-001','Invalid binding languages/default');
  for(const lang of languages){
   const declared=site.localization.languages.find(l=>l.id===lang.id);
   const root=publicRoot+'/'+lang.id;
   requireContract(declared&&slug.test(lang.id)&&slug.test(lang.homeSlug)&&lang.homeSlug===declared.homeSlug&&lang.locale===declared.locale&&pageAt(graph,root)&&pageAt(graph,root+'/'+lang.homeSlug),'SF-L3-DELIVERY-001','Language or home binding mismatch: '+lang.id);
  }
  requireContract(Array.isArray(aliases),'SF-L3-DELIVERY-001','Aliases must be explicit');
  const technical=new Map([['/sitemap.xml','domain-sitemap'],['/robots.txt','platform-robots']]);
  for(const {path,source} of technicalRoutes){
   // Une route d'image native /content est délibérément distincte d'une page.
   // Le chemin technique est une hypothèse explicite; le nœud source doit exister.
   const clientlib=typeof path==='string'&&path.startsWith('/etc.clientlibs/')&&source===undefined;
   const nativeImage=typeof path==='string'&&typeof source==='string'&&under(source,publicRoot)&&languages.some(l=>under(source,publicRoot+'/'+l.id))&&graph.nodes.has(source)&&path?.startsWith(source+'.coreimg.');
   requireContract(fixturePath(path)&&(clientlib||nativeImage)&&!technical.has(path),'SF-L3-DELIVERY-002','Technical route outside allowlist or collision: '+path);
   technical.set(path,clientlib?'native-clientlib':'native-image');
  }
  const entry={binding,graph,site,technical,languages:new Map(languages.map(l=>[l.id,l]))};
  for(const host of [canonicalHost,...aliases]){
   requireContract(typeof host==='string'&&hostPattern.test(host),'SF-L3-DELIVERY-001','Invalid explicit hostname: '+host);
   requireContract(!hosts.has(host),'SF-L3-DELIVERY-002','Duplicate canonical/alias hostname: '+host);
   hosts.set(host,entry);
  }
 }
 return hosts;
}

function classify(entry,path){
 const {binding,graph,site,technical,languages}=entry;
 const c=site.delivery,ext=c.pageExtension;
 if(path==='/')return {kind:'redirect',status:c.rootRedirectStatus,path:'/'+binding.defaultLanguage+'/'};
 if(technical.has(path))return {kind:'technical',route:technical.get(path)};
 const dam=site.tenant.damRoot;
 if(under(path,dam)&&graph.manifests['asset-catalog'].items.some(a=>dam+'/'+a.path===path)&&assetAt(graph,path))
  return {kind:'asset',target:path};
 const parts=path.slice(1).split('/'),lang=languages.get(parts[0]);
 if(!lang)return fail('not-allowlisted');
 const prefix='/'+lang.id,home=binding.publicRoot+prefix+'/'+lang.homeSlug;
 if(path===prefix)return {kind:'redirect',status:c.canonicalRedirectStatus,path:prefix+'/'};
 if(path===prefix+'/')return {kind:'page',target:home+ext,exists:pageAt(graph,home)};
 if(path===prefix+'/'+lang.homeSlug+ext)return {kind:'redirect',status:c.canonicalRedirectStatus,path:prefix+'/'};
 // Le mapping d'un chemin syntaxiquement admissible ne garantit ni que la
 // page existe ni qu'elle est publiée. Les 404 sont des attentes séparées.
 if(!path.endsWith(ext)||parts.length<2)return fail('not-allowlisted');
 const relative=path.slice(prefix.length+1,-ext.length);
 if(!validPagePath(relative.split('/')))return fail('not-allowlisted');
 const target=binding.publicRoot+prefix+'/'+relative;
 return {kind:'page',target:target+ext,exists:pageAt(graph,target)};
}

export function evaluateRequest(registry,{host,path,query='',method='GET'}){
 const entry=registry.get(host);
 if(!entry)return fail('unknown-host');
 if(!fixturePath(path)||!fixtureQuery(query))return fail('ambiguous-input');
 if(!['GET','HEAD'].includes(method))return fail('method-outside-fixture');
 const result=classify(entry,path);
 if(result.kind==='refused')return result;
 // Alias canonique d'abord, puis normalisation de chemin sur requête publique.
 // Pas de réinjection du chemin réécrit dans la logique de redirection.
 if(host!==entry.binding.canonicalHost)return {kind:'redirect',status:entry.site.delivery.canonicalRedirectStatus,location:publicUrl(entry,path,query)};
 if(result.kind==='redirect')return {kind:'redirect',status:result.status,location:publicUrl(entry,result.path,query)};
 return {...result,tenantId:entry.binding.tenantId,query};
}

export function mapOutbound(registry,host,repositoryPage){
 const entry=registry.get(host);
 if(!entry)return fail('unknown-host');
 const {binding,graph,languages,site}=entry;
 if(typeof repositoryPage!=='string'||!under(repositoryPage,binding.publicRoot)||!pageAt(graph,repositoryPage))return fail('not-public-page');
 const relative=repositoryPage.slice(binding.publicRoot.length+1),[language,...parts]=relative.split('/');
 const lang=languages.get(language);
 if(!lang||parts.length===0||!validPagePath(parts))return fail('not-public-page');
 const path=parts.length===1&&parts[0]===lang.homeSlug?'/'+language+'/':'/'+relative+site.delivery.pageExtension;
 return {kind:'public-page',url:publicUrl(entry,path)};
}

// Réservation logique des vanity uniquement : aucune résolution author-facing.
// Comparaison par domaine canonique même si la déclaration utilise un alias.
export function checkVanityClaims(registry,claims){
 const keys=new Set();
 for(const {host,path} of claims){
  const entry=registry.get(host);
  requireContract(entry&&fixturePath(path),'SF-L3-DELIVERY-002','Invalid vanity claim');
  const key=entry.binding.canonicalHost+' '+path;
  const segment=path.split('/')[1];
  const reserved=classify(entry,path).kind!=='refused'||entry.languages.has(segment)||['content','conf','apps','libs','etc.clientlibs'].includes(segment);
  requireContract(!reserved&&!keys.has(key),'SF-L3-DELIVERY-002','Vanity collision: '+key);
  keys.add(key);
 }
}

// Clefs logiques, pas les clefs CDN/Dispatcher réellement calculées. Le probe
// de partage ne porte que sur les contenus existants anonymes sans query.
export function expectedCacheKeys(registry,request,{personalized=false,partition}={}){
 const result=evaluateRequest(registry,request);
 if(personalized||result.query!==''||!(result.kind==='asset'||result.kind==='page'&&result.exists))return null;
 const entry=registry.get(request.host);
 return {tenantId:result.tenantId,canonicalHost:entry.binding.canonicalHost,representation:result.target,
  cdn:publicUrl(entry,request.path),dispatcher:partition?[partition,result.target]:[result.target]};
}
export function checkCacheIsolation(entries){
 for(const layer of ['cdn','dispatcher']){
  const seen=new Map();
  for(const item of entries.filter(Boolean)){
   const key=JSON.stringify(item[layer]),identity=JSON.stringify([item.tenantId,item.canonicalHost,item.representation]);
   requireContract(!seen.has(key)||seen.get(key)===identity,'SF-L3-DELIVERY-003','Conflicting '+layer+' cache key: '+key);
   seen.set(key,identity);
  }
 }
}

export function expectedError(registry,{host,path,status,originAvailable=true}){
 const entry=registry.get(host);
 if(status!==404||!entry||!originAvailable)return {kind:'platform-error',status,path};
 const language=path.split('/')[1],lang=entry.languages.has(language)?language:entry.binding.defaultLanguage;
 const p=entry.binding.publicRoot+'/'+lang+'/errors/404';
 if(!pageAt(entry.graph,p))return {kind:'platform-error',status,path};
 return {kind:'localized-404',status,path,target:p+entry.site.delivery.pageExtension};
}
