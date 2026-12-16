// SF4.5 : modèle CF natif et fragments structurés (source-level uniquement).
import { createHash } from 'node:crypto';
const v=(n,k)=>n?.properties[k]?.value;
const str=p=>p&&!p.multi&&['String','Undefined'].includes(p.type)&&typeof p.value==='string';
const nonempty=p=>str(p)&&!!p.value.trim();
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const isType=(n,type)=>n?.primaryType===type;
const manifest='manifests/content-model-catalog.json';
const entity='dam/cfm/models/console/components/data/entity/default';
const scaffold='wcm/scaffolding/components/scaffolding';
const dialog='cq/gui/components/authoring/dialog';
const columns='granite/ui/components/coral/foundation/fixedcolumns';
const fieldType='granite/ui/components/coral/foundation/form/textfield';
const multiType='dam/cfm/admin/components/authoring/contenteditor/multieditor';
const referenceType='dam/cfm/models/editor/components/contentreference';
const fieldSpec=[
 {id:'title',type:'single-line-text',required:true,translatable:true,label:'Title',meta:'text-single',valueType:'string',rt:fieldType},
 {id:'summary',type:'multi-line-plain-text',required:false,translatable:true,label:'Summary',meta:'text-multi',valueType:'string/multiline',rt:multiType,mime:'text/plain'},
 {id:'body',type:'multi-line-rich-text',required:false,translatable:true,label:'Body',meta:'text-multi',valueType:'string/multiline',rt:multiType,mime:'text/html'},
 {id:'image',type:'content-reference',required:false,translatable:false,label:'Image',meta:'reference',valueType:'string/reference',rt:referenceType},
 {id:'link',type:'single-line-text',required:false,translatable:true,label:'Link',meta:'text-single',valueType:'string',rt:fieldType}
];
const modelPath=id=>'/conf/'+id+'/settings/dam/cfm/models/content-item';
const itemsPath=p=>p+'/jcr:content/model/cq:dialog/content/items';
// Les seuls resource types additionnels sont ceux de l'éditeur de modèle
// natif, aux emplacements exacts du modèle. Pas d'allowlist globale Granite.
export function isNativeContentModelResource(site,path,rt){
 const m=modelPath(site.identity.templateId),items=itemsPath(m);
 if(path===m+'/jcr:content')return rt===entity;
 if(path===m+'/jcr:content/model')return rt===scaffold;
 if(path===m+'/jcr:content/model/cq:dialog')return rt===dialog;
 if(path===m+'/jcr:content/model/cq:dialog/content')return rt===columns;
 if(path.startsWith(items+'/')&&!path.slice(items.length+1).includes('/'))return [fieldType,multiType,referenceType].includes(rt);
 return false;
}
// Canonicaliser uniquement les deux références tenant-local dont la
// sémantique est établie; conserver toutes les autres valeurs/types/ordres.
export function contentModelFingerprint(nodes,path,tenantId){
 const canonical=p=>{
  const n=nodes.get(p);
  if(!n)throw new Error('Missing model node: '+p);
  const properties=Object.keys(n.properties).sort().map(k=>{
   const prop=n.properties[k];let value=prop.value;
   if(k==='cq:scaffolding'&&value===modelPath(tenantId)+'/jcr:content/model')value='/conf/{site-id}/settings/dam/cfm/models/content-item/jcr:content/model';
   if(k==='rootPath'&&value==='/content/dam/'+tenantId)value='/content/dam/{site-id}';
   return [k,{...prop,value}];
  });
  return [properties,n.inlineChildren.map(name=>[name,canonical(p+'/'+name)])];
 };
 return createHash('sha256').update(JSON.stringify(canonical(path))).digest('hex');
}
const fragmentNames=['create','compose'];
const expectedFolders=site=>site.localization.languages.map(l=>'/content/dam/'+site.identity.templateId+'/fragments/'+l.id+'/examples');
const expectedFragments=site=>expectedFolders(site).flatMap(p=>fragmentNames.map(n=>p+'/'+n));
// L1 garde le budget média séparé des CF, sans accepter un actif arbitraire
// marqué contentFragment. L2 vérifiera l'intégralité du modèle et des données.
export function isReferenceStructuredAsset(site,nodes,path){
 const content=nodes.get(path+'/jcr:content'),flag=content?.properties.contentFragment;
 return site.contentProfile==='starter'&&expectedFragments(site).includes(path)&&isType(nodes.get(path),'dam:Asset')&&isType(content,'dam:AssetContent')&&flag?.type==='Boolean'&&!flag.multi&&flag.value===true&&isType(nodes.get(path+'/jcr:content/data'),'nt:unstructured')&&isType(nodes.get(path+'/jcr:content/data/master'),'nt:unstructured');
}
export function validateStructuredContent(site,models,assets,nodes,types,add){
 const id=site.identity.templateId,conf='/conf/'+id,dam='/content/dam/'+id,tenant='/content/'+id,cfm=conf+'/settings/dam/cfm',m=modelPath(id);
 const get=p=>nodes.get(p),val=(p,k)=>v(get(p),k),rt=p=>val(p,'sling:resourceType');
 const check=(ok,rule,p,message)=>{if(!ok)add(rule,get(p)?.source??manifest,message+' ('+p+')')};
 const modelRule='SF-L2-CF-001',fieldRule='SF-L2-CF-002',folderRule='SF-L2-CF-003',fragmentRule='SF-L2-CF-004',refRule='SF-L2-CF-005';
 const equalSet=(a,b)=>Array.isArray(a)&&a.length===b.length&&new Set(a).size===a.length&&b.every(x=>a.includes(x));
 const starter=site.contentProfile==='starter';
 const folders=starter?expectedFolders(site):[], fragments=starter?expectedFragments(site):[];
 const modelEntries=starter?[m]:[];
 check(equalSet(models.items.map(x=>x.path),modelEntries),modelRule,m,'Expected profile model inventory');
 const actualModels=[...nodes].filter(([p,n])=>p.startsWith(cfm+'/models/')&&n.primaryType==='cq:Template').map(([p])=>p);
 check(equalSet(actualModels,modelEntries),modelRule,m,'Uncatalogued, missing or duplicate CF model');
 for(const p of [conf+'/settings/dam',cfm,cfm+'/models'])
  check(isType(get(p),'cq:Page'),modelRule,p,'Content Fragment Model capability uses native configuration folders');
 check(val(dam+'/jcr:content','cq:conf')===conf,folderRule,dam,'DAM root bound to tenant configuration');
 check(isType(get(dam+'/fragments'),'sling:OrderedFolder'),folderRule,dam+'/fragments','Structured content folder available in both profiles');
 const activePolicyPaths=[...nodes].filter(([,n])=>n.properties['policy-cfm-allowedModelsByPaths']!==undefined).map(([p])=>p);
 check(equalSet(activePolicyPaths,folders.map(p=>p+'/jcr:content/policies/cfm')),folderRule,dam,'Allowed Models policies only on Starter examples folders');
 const actualFragments=[...nodes].filter(([p,n])=>p.startsWith(dam+'/')&&n.primaryType==='dam:Asset'&&val(p+'/jcr:content','contentFragment')===true).map(([p])=>p);
 check(equalSet(actualFragments,fragments),fragmentRule,dam,'Expected localized fragment inventory');
 if(!starter)return;
 const model=models.items.find(x=>x.path===m),mc=m+'/jcr:content',sc=mc+'/model',d=sc+'/cq:dialog',items=itemsPath(m);
 check(!!model&&model.id==='content-item'&&model.contractVersion==='0.1.0'&&same(model.profiles,['starter'])&&model.lifecycle==='experimental'&&model.validation==='implemented',modelRule,m,'Model contract identity, version, lifecycle and profile');
 check(equalSet(model?.references?.fragments,fragments)&&equalSet(model?.references?.allowedModelFolders,folders)&&model?.compatibility?.strategy==='side-by-side-on-breaking',modelRule,m,'Model references and evolution strategy');
 check(isType(get(m),'cq:Template')&&same(val(m,'allowedPaths'),['/content/entities(/.*)?'])&&val(m,'ranking')===100&&get(m)?.properties.ranking?.type==='Long',modelRule,m,'Native CF template/scaffolding metadata');
 check(isType(get(mc),'cq:PageContent')&&val(mc,'status')==='enabled'&&val(mc,'cq:scaffolding')===sc&&val(mc,'cq:templateType')==='/libs/settings/dam/cfm/model-types/fragment'&&rt(mc)===entity&&val(mc,'sling:resourceSuperType')==='dam/cfm/models/console/components/data/entity'&&nonempty(get(mc)?.properties['jcr:title'])&&isType(get(mc+'/metadata'),'nt:unstructured'),modelRule,mc,'Enabled native model entity and scaffolding reference');
 check(isType(get(sc),'cq:PageContent')&&rt(sc)===scaffold&&val(sc,'cq:targetPath')==='/content/entities'&&val(sc,'dataTypesConfig')==='/mnt/overlay/settings/dam/cfm/models/formbuilderconfig/datatypes'&&rt(d)===dialog&&rt(d+'/content')===columns&&isType(get(items),'nt:unstructured'),modelRule,sc,'Platform scaffolding convention and native editor');
 const fields=get(items)?.inlineChildren??[];
 check(fields.length===fieldSpec.length,fieldRule,items,'Exactly five ordered model fields; no composite or nested field');
 const declared=fieldSpec.map(({id,type,required,translatable})=>({id,type,required,translatable}));
 check(same(model?.fields,declared),fieldRule,m,'Manifest fields/types/required/translation/order match contract');
 for(let i=0;i<fieldSpec.length;i++){
  const spec=fieldSpec[i],p=items+'/'+fields[i],n=get(p);
  check(isType(n,'nt:unstructured')&&val(p,'name')===spec.id&&rt(p)===spec.rt&&val(p,'metaType')===spec.meta&&val(p,'valueType')===spec.valueType&&(spec.mime?val(p,'cfm-element'):val(p,'fieldLabel'))===spec.label,fieldRule,p,'Stable native field '+spec.id+' type, label and order');
  check((spec.required?val(p,'required')==='on':val(p,'required')===undefined)&&(spec.translatable?val(p,'translatable')==='true':val(p,'translatable')===undefined),fieldRule,p,'Native required and translation flags');
  check(val(p,'renderReadOnly')==='false'&&val(p,'showEmptyInReadOnly')==='true'&&isType(get(p+'/granite:data'),'nt:unstructured'),fieldRule,p,'Native editable single-value field');
  if(spec.mime)check(val(p,'default-mime-type')===spec.mime,fieldRule,p,'Native multi-line text MIME mode');
  if(spec.rt===fieldType)check(val(p,'maxlength')==='255'&&!n?.properties.validation,fieldRule,p,'Single-line field contract (link accepts local references)');
  if(spec.id==='image')check(val(p,'rootPath')===dam&&val(p,'nameSuffix')==='contentReference'&&val(p,'filter')==='hierarchy'&&val(p,'validation')==='cfm.validation.contenttype.image',fieldRule,p,'Tenant-local DAM image reference picker');
 }
 if(model&&get(m))try{check(model.fingerprint===contentModelFingerprint(nodes,m,id),modelRule,m,'Model fingerprint mismatch')}catch(e){check(false,modelRule,m,e.message)}
 const imagePaths=new Set(assets.items.filter(a=>a.mime.startsWith('image/')).map(a=>dam+'/'+a.path));
 const byLocale=new Map();
 for(const lang of site.localization.languages){
  const folder=dam+'/fragments/'+lang.id+'/examples',policy=folder+'/jcr:content/policies/cfm';
  check(isType(get(dam+'/fragments/'+lang.id),'sling:OrderedFolder')&&isType(get(folder),'sling:OrderedFolder')&&isType(get(policy),'nt:unstructured')&&same(val(policy,'policy-cfm-allowedModelsByPaths'),[m])&&val(policy,'policy-cfm-allowedModelsByTags')===undefined,folderRule,folder,'Explicit local model by path, no global/tag fallback for examples');
  const localeValues=[];
  for(const name of fragmentNames){
   const p=folder+'/'+name,c=p+'/jcr:content',data=c+'/data',master=data+'/master',n=get(master);
   check(isReferenceStructuredAsset(site,nodes,p)&&val(c,'cq:name')===name&&val(c,'cq:parentPath')===folder&&val(data,'cq:model')===m&&isType(get(c+'/metadata'),'nt:unstructured')&&isType(get(c+'/related'),'nt:unstructured'),fragmentRule,p,'Native structured DAM asset, tenant-local model, master and parent');
   check(same(get(data)?.inlineChildren,['master'])&&same(val(master,'jcr:mixinTypes'),['cq:Taggable','dam:cfVariationNode'])&&!get(p)?.properties['jcr:uuid']&&!get(p)?.properties['jcr:isCheckedOut']&&!nodes.has(c+'/renditions'),fragmentRule,p,'Master only, native variation mixin, no fixed UUID, binary or repository state');
   check(nonempty(n?.properties.title)&&n.properties.title.value.length<=255&&val(c,'jcr:title')===v(n,'title'),fragmentRule,master,'Required localized title and asset title');
   const allowed=new Set(['jcr:primaryType','jcr:mixinTypes','title','summary','summary@ContentType','body','body@ContentType','image','link']);
   check(!!n&&Object.keys(n.properties).every(k=>allowed.has(k))&&!n.inlineChildren.length,fragmentRule,master,'Known scalar model fields only; no nested content');
   for(const field of ['summary','body','image','link'])if(n?.properties[field])check(str(n.properties[field]),fragmentRule,master,'Expected scalar optional field '+field);
   for(const [field,mime] of [['summary','text/plain'],['body','text/html']])
    check(n?.properties[field]?val(master,field+'@ContentType')===mime:val(master,field+'@ContentType')===undefined,fragmentRule,master,'Native content type for '+field);
   if(n?.properties.summary)check(!/[<>]/.test(v(n,'summary')),fragmentRule,master,'Sample summary uses plain text');
   const language=get(c+'/metadata')?.properties['dc:language'];
   check(language?.type==='String'&&language.multi&&same(language.value,[lang.locale]),fragmentRule,p,'Localized DAM language metadata');
   if(n?.properties.image&&v(n,'image'))check(imagePaths.has(v(n,'image'))&&isType(get(v(n,'image')),'dam:Asset'),refRule,master,'Image resolves to catalogued tenant-local image');
   if(n?.properties.link&&v(n,'link')){
    const link=v(n,'link');let external=false;
    try{const url=new URL(link);external=['http:','https:'].includes(url.protocol)&&!!url.hostname&&!url.username&&!url.password}catch{}
    check(link.length<=255&&(external||(link.startsWith(tenant+'/'+lang.id+'/')&&isType(get(link),'cq:Page'))),refRule,master,'Text link resolves within same-language tenant pages or HTTP(S) destination');
   }
   localeValues.push({title:v(n,'title'),summary:v(n,'summary'),body:v(n,'body'),image:v(n,'image')});
  }
  byLocale.set(lang.id,localeValues);
 }
 if(byLocale.size>1)for(let i=0;i<fragmentNames.length;i++){
  const records=[...byLocale.values()].map(x=>x[i]);
  for(const field of ['title','summary','body']){
   const present=records.map(r=>r[field]).filter(x=>x!==undefined&&x!=='');
   check(new Set(present).size===present.length,fragmentRule,dam,'Localized sample '+fragmentNames[i]+' '+field+' must differ');
  }
  const images=records.map(r=>r.image).filter(Boolean);
  check(new Set(images).size<=1,refRule,dam,'Reference samples share image across languages');
 }
 // Lors du Showcase, les références provisionnées doivent rester explicites et
 // localisées; aucune instance VCF, query globale ou rendu custom.
 for(const [p,n] of nodes){
  if(!p.startsWith(tenant+'/'))continue;
  const lang=p.slice(tenant.length+1).split('/')[0],local=site.localization.languages.some(l=>l.id===lang);
  if(!local)continue;
  const folder=dam+'/fragments/'+lang+'/examples';
  const name=p.split('/').at(-1),resourceType=v(n,'sling:resourceType');
  if(resourceType===types.get('content-fragment')&&v(n,'fragmentPath')){
   const target=v(n,'fragmentPath');
   if(typeof target==='string'&&target.startsWith(dam+'/fragments/'))check(target.startsWith(dam+'/fragments/'+lang+'/'),refRule,p,'Explicit reference to same-language structured content');
   if(name==='cf-example')check(target===folder+'/create'&&v(n,'variationName')==='master'&&v(n,'displayMode')==='multi'&&same(v(n,'elementNames'),['title','summary','body']),refRule,p,'Reference CF scenario uses local create master and native fields');
  }
  if(resourceType===types.get('content-fragment-list')&&v(n,'modelPath')){
   const target=v(n,'parentPath');
   if(typeof target==='string'&&target.startsWith(dam+'/fragments/'))check(target.startsWith(dam+'/fragments/'+lang+'/'),refRule,p,'Explicit query on same-language structured content');
   if(name==='cf-list-example')check(v(n,'modelPath')===m&&target===folder&&same(v(n,'elementNames'),['title','summary'])&&n.properties.maxItems?.type==='Long'&&v(n,'maxItems')===12&&v(n,'orderBy')==='jcr:content/data/master/title'&&v(n,'sortOrder')==='asc'&&!n.properties.tagNames,refRule,p,'Reference CF List scenario uses local parent, ordered title and native limit');
  }
 }
}
