// SF3 / SF4.5 : contrôles source, sans exécuter localisation, requêtes, DAM ou services AEM.
const value=(n,k)=>n?.properties[k]?.value;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const str=p=>p&&!p.multi&&['String','Undefined'].includes(p.type)&&typeof p.value==='string';
const bool=p=>p&&p.type==='Boolean'&&!p.multi&&typeof p.value==='boolean';
const strings=p=>p&&p.multi&&['String','Undefined'].includes(p.type)&&Array.isArray(p.value)&&p.value.every(x=>typeof x==='string'&&x.length);
const integer=p=>p&&!p.multi&&p.type==='Long'&&Number.isInteger(p.value);
const within=(path,root)=>typeof path==='string'&&(path===root||path.startsWith(root+'/'));
const ids=['experience-fragment','content-fragment','content-fragment-list','list'];
const manifest='manifests/component-catalog.json';
const roots={ 'experience-fragment':'.cmp-experiencefragment','content-fragment':'.cmp-contentfragment','content-fragment-list':'.cmp-contentfragmentlist',list:'.cmp-list' };
const modes=['children','static','search','tags'];
export function validateReusableContracts(site,nodes,components,policies,models,add){
 const byId=new Map(components.items.map(c=>[c.identity.id,c]));
 const modelByPath=new Map(models.items.map(m=>[m.path,m]));
 const tenant=site.identity.templateId, dam='/content/dam/'+tenant, conf='/conf/'+tenant+'/settings/dam/cfm/models', pages='/content/'+tenant, xf='/content/experience-fragments/'+tenant;
 const check=(ok,id,path,msg)=>{if(!ok)add('SF-L2-COMPONENT-009',nodes.get(path)?.source??manifest,id+': '+msg+' ('+path+')')};
 const cfg=(id,key)=>byId.get(id)?.configuration?.find(c=>c.id===id+'.'+key);
 const expected=(id,key,mechanism,result,state,property)=>{const c=cfg(id,key);return c?.mechanism===mechanism&&c.state===state&&equal(c.expected,result)&&(!property||c.property===property)};
 const type=id=>byId.get(id)?.native.resourceType;
 const localPage=path=>within(path,pages)&&nodes.get(path)?.primaryType==='cq:Page';
 const localModel=path=>within(path,conf)&&modelByPath.has(path)&&nodes.has(path);
 const localFolder=path=>within(path,dam)&&['sling:Folder','sling:OrderedFolder','nt:folder'].includes(nodes.get(path)?.primaryType);
 const listPolicy=policies.items.find(p=>p.id==='list.default');
 for(const id of ids){
  const c=byId.get(id);
  check(c?.readiness==='out-of-the-box-candidate'&&c?.theme?.rootSelector===roots[id]&&equal(c?.theme?.styleRefs,id==='list'?['list.featured']:[]),id,manifest,'Native component/readiness/theme contract mismatch');
  check(expected(id,'site-clientlibs','documentation',[],'implemented'),id,manifest,'No direct site clientlib for standard render');
  if(id!=='list')check(!policies.items.some(p=>p.componentId===id)&&expected(id,'policy','documentation','none','not-applicable'),id,manifest,'No synthetic policy or mapping');
 }
 const listN=nodes.get(listPolicy?.path);
 check(!!listN&&policies.items.filter(p=>p.componentId==='list').length===1,'list',listPolicy?.path,'Expected one native List policy');
 for(const [key,property,exp] of [['disable-children','disableChildren',false],['disable-static','disableStatic',false],['disable-search','disableSearch',false],['disable-tags','disableTags',false],['link-items','linkItems',true]]){
  const p=listN?.properties[property];
  check(bool(p)&&p.value===exp&&expected('list',key,'policy',exp,'implemented',property),'list',listPolicy?.path,'Policy mismatch: '+property);
 }
 check(['listFrom','maxItems','pages','childDepth','orderBy','sortOrder','query','parentPage','searchIn','tagsSearchRoot','tags','tagsMatch'].every(k=>!listN?.properties[k]),'list',listPolicy?.path,'Instance-only property in List policy');
 check(expected('list','sources','documentation',modes,'implemented','listFrom')&&expected('list','max-items','documentation',10,'deferred','maxItems')&&expected('list','as-teaser','native-default',false,'native-default','displayItemAsTeaser'),'list',manifest,'Native modes, recommended limit and teaser default mismatch');
 check(expected('experience-fragment','localization','native-default','template-localization-with-configured-fallback','native-default'),'experience-fragment',manifest,'Native localization contract mismatch');
 check(expected('content-fragment','variation','native-default','master','native-default','variationName')&&expected('content-fragment','display-modes','documentation',['multi','singleText'],'implemented','displayMode')&&expected('content-fragment','vcf','documentation','not-supported-in-baseline','not-applicable'),'content-fragment',manifest,'Native standard CF mode/variation contract');
 check(expected('content-fragment-list','parent','documentation','tenant-local-DAM-folder','implemented','parentPath')&&expected('content-fragment-list','max-items','documentation',12,'deferred','maxItems')&&expected('content-fragment-list','order-by','documentation','jcr:content/data/master/title','deferred','orderBy'),'content-fragment-list',manifest,'Local query and starter defaults mismatch');
 for(const p of policies.items.filter(p=>p.componentId==='page')){
  const libs=value(nodes.get(p.path),'clientlibs');
  check(Array.isArray(libs)&&!libs.some(l=>/^core\.wcm\.components\.(contentfragment|contentfragmentlist|experiencefragment|list)\.|^core\.wcm\.components\.vcf\./.test(l)),'reusable',p.path,'No global CF/VCF, XF/List or reusable editor clientlib');
 }
 const checkElements=(id,path,n,model)=>{
  const p=n.properties.elementNames;
  if(p)check(strings(p)&&new Set(p.value).size===p.value.length&&(!model||p.value.every(name=>model.fields.some(f=>f.id===name))),id,path,'elementNames must be unique valid model field names');
 };
 for(const [path,n] of nodes){
  const id=ids.find(id=>type(id)&&value(n,'sling:resourceType')===type(id));
  if(!id)continue;
  if(id==='experience-fragment'){
   const target=n.properties.fragmentVariationPath;
   if(target)check(str(target)&&within(target.value,xf)&&nodes.get(target.value)?.primaryType==='cq:Page'&&value(nodes.get(target.value+'/jcr:content'),'sling:resourceType')==='cq/experience-fragments/components/xfpage'&&value(nodes.get(target.value+'/jcr:content'),'cq:xfVariantType')==='web',id,path,'XF reference must resolve to tenant-local web variation page');
  }
  if(id==='content-fragment'){
   const target=n.properties.fragmentPath, mode=n.properties.displayMode, variation=n.properties.variationName;
   check(!n.properties.vcfTemplate&&(!mode||(str(mode)&&['multi','singleText'].includes(mode.value))),id,path,'Standard CF only; no VCF mode or template');
   let model;
   if(target&&target.value!==''){
    const targetPath=target.value, data=nodes.get(targetPath+'/jcr:content/data'), modelPath=value(data,'cq:model');
    check(str(target)&&within(targetPath,dam)&&nodes.get(targetPath)?.primaryType==='dam:Asset'&&localModel(modelPath),id,path,'CF reference must be a tenant-local model-backed DAM asset');
    model=modelByPath.get(modelPath);
    if(variation&&variation.value!=='')check(str(variation)&&/^[^/]+$/.test(variation.value)&&nodes.has(targetPath+'/jcr:content/data/'+variation.value),id,path,'Unknown CF variation');
   }
   if(target)check(str(target),id,path,'fragmentPath must be scalar String');
   if(variation)check(str(variation),id,path,'variationName must be scalar String');
   checkElements(id,path,n,model);
  }
  if(id==='content-fragment-list'){
   const mp=n.properties.modelPath, pp=n.properties.parentPath, limit=n.properties.maxItems, sort=n.properties.sortOrder, order=n.properties.orderBy, tags=n.properties.tagNames;
   const model=mp&&modelByPath.get(mp.value);
   if(mp&&mp.value!==''){
    check(str(mp)&&localModel(mp.value),id,path,'modelPath must resolve to tenant-local catalogued model');
    check(str(pp)&&localFolder(pp.value),id,path,'Configured query requires explicit tenant-local DAM folder');
   }
   if(pp&&pp.value!=='')check(str(pp)&&localFolder(pp.value),id,path,'parentPath must resolve to tenant-local DAM folder');
   if(mp)check(str(mp),id,path,'modelPath must be scalar String');
   if(pp)check(str(pp),id,path,'parentPath must be scalar String');
   if(limit)check(integer(limit)&&limit.value>=0,id,path,'maxItems must be nonnegative Long');
   if(sort)check(str(sort)&&['asc','desc'].includes(sort.value),id,path,'Invalid sortOrder');
   if(order)check(str(order)&&(['','jcr:created','jcr:content/jcr:lastModified'].includes(order.value)||(/^jcr:content\/data\/master\/[^/]+$/.test(order.value)&&(!model||model.fields.some(f=>order.value==='jcr:content/data/master/'+f.id)))),id,path,'orderBy must be native property path');
   if(tags)check(strings(tags),id,path,'Expected multi-valued tagNames');
   check(!n.properties.variationName,id,path,'CF List does not select a variation');
   checkElements(id,path,n,model);
  }
  if(id==='list'){
   const source=n.properties.listFrom, max=n.properties.maxItems, depth=n.properties.childDepth, sort=n.properties.sortOrder, order=n.properties.orderBy, match=n.properties.tagsMatch;
   if(source)check(str(source)&&modes.includes(source.value),id,path,'Invalid native source');
   for(const k of ['parentPage','searchIn','tagsSearchRoot']){
    const p=n.properties[k];if(p)check(str(p)&&(p.value===''||localPage(p.value)),id,path,'Page root must be tenant-local: '+k);
   }
   if(max)check(integer(max)&&max.value>=0,id,path,'maxItems must be nonnegative Long');
   if(depth)check(integer(depth)&&depth.value>=1&&depth.value<=100,id,path,'childDepth outside native dialog range');
   if(sort)check(str(sort)&&['asc','desc'].includes(sort.value),id,path,'Invalid sortOrder');
   if(order)check(str(order)&&['','title','modified'].includes(order.value),id,path,'Invalid orderBy');
   if(match)check(str(match)&&['any','all'].includes(match.value),id,path,'Invalid tagsMatch');
   if(n.properties.tags)check(strings(n.properties.tags),id,path,'Expected multi-valued tags');
   for(const k of ['linkItems','showDescription','showModificationDate','displayItemAsTeaser'])if(n.properties[k])check(bool(n.properties[k]),id,path,'Expected scalar Boolean: '+k);
   check(!n.properties.pages,id,path,'New source uses native v4 static multifield, not legacy pages property');
   if(source?.value==='static'){
    const staticPath=path+'/static';
    for(const [p,item] of nodes){
     if(!p.startsWith(staticPath+'/')||p.slice(staticPath.length+1).includes('/'))continue;
     const link=item.properties.linkURL,target=item.properties.linkTarget,label=item.properties.linkText;
     const external=typeof link?.value==='string'&&/^https?:\/\//.test(link.value);
     check(str(link)&&(external||localPage(link.value)),id,p,'Expected internal page or HTTP(S) external link');
     if(target)check(str(target)&&['_self','_blank'].includes(target.value),id,p,'Invalid native link target');
     if(label)check(str(label),id,p,'Expected scalar linkText');
    }
   }
  }
 }
}
