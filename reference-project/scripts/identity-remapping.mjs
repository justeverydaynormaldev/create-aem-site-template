import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {lstat,mkdir,readFile,realpath,rename,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseProperty,parseXml} from './validation/repository-model.mjs';
import {buildReferenceInventory,loadReferenceSource} from './validation/reference-inventory.mjs';
import {isPortableSegment,tenantRoots,isTenantId} from './validation/tenant-identity.mjs';

const numericIdentifier='(?:0|[1-9]\\d*)';
const prereleaseIdentifier='(?:0|[1-9]\\d*|[0-9A-Za-z-]*[A-Za-z-][0-9A-Za-z-]*)';
const semver=new RegExp(`^${numericIdentifier}\\.${numericIdentifier}\\.${numericIdentifier}(?:-${prereleaseIdentifier}(?:\\.${prereleaseIdentifier})*)?(?:\\+[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?$`);
const npmName=/^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/;
const slug=/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
const xmlEscape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
const xmlUnescape=value=>value.replace(/&#x([0-9a-f]+);/gi,(_,h)=>String.fromCharCode(parseInt(h,16))).replace(/&#([0-9]+);/g,(_,d)=>String.fromCharCode(parseInt(d,10))).replaceAll('&quot;','"').replaceAll('&apos;',"'").replaceAll('&gt;','>').replaceAll('&lt;','<').replaceAll('&amp;','&');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const referenceProjectRoot=resolve(fileURLToPath(new URL('../',import.meta.url)));

export function normalizeIdentity(identity,templateId='reference-site',manifest){
 const selectedLanguages=manifest?.localization?.languages?.map(language=>language.id);
 const manifestDefault=manifest?.localization?.defaultLanguage;
 const selectedDefault=manifestDefault&&selectedLanguages?.includes(manifestDefault)?manifestDefault:
  selectedLanguages?.length===1?selectedLanguages[0]:
  selectedLanguages?.includes('en')?'en':undefined;
 const value={
  templateId:identity.templateId??templateId,
  tenantId:identity.tenantId??identity.templateId??templateId,
  npmName:identity.npmName??identity.templateId??templateId,
  title:identity.title??(identity.templateId??templateId),
  description:identity.description??'AEM Site Template',
  createdBy:identity.createdBy??'Everyday Normal Dev',
  version:identity.version??'0.1.0',
  groupId:identity.groupId??`local.${identity.templateId??templateId}`,
  themeName:identity.themeName??`${identity.templateId??templateId}-theme`,
  themeVersion:identity.themeVersion??identity.version??'0.1.0',
  defaultLanguage:identity.defaultLanguage??selectedDefault??'en',
  homeSlugs:{
   en:identity.homeSlugs?.en??'home',
   fr:identity.homeSlugs?.fr??'accueil'
  }
 };
 assert.ok(isTenantId(value.templateId),'Invalid templateId');
 assert.ok(isTenantId(value.tenantId),'Invalid tenantId');
 assert.ok(npmName.test(value.npmName),'Invalid npmName');
 assert.ok(npmName.test(value.themeName),'Invalid themeName');
 assert.ok(typeof value.title==='string'&&value.title.length>0,'Invalid title');
 assert.ok(typeof value.description==='string','Invalid description');
 assert.ok(typeof value.createdBy==='string','Invalid createdBy');
 assert.ok(semver.test(value.version),'Invalid template version');
 assert.ok(semver.test(value.themeVersion),'Invalid theme version');
 assert.ok(/^[A-Za-z][A-Za-z0-9]*(?:[.-][A-Za-z0-9]+)*(?:\.[A-Za-z][A-Za-z0-9]*(?:[.-][A-Za-z0-9]+)*)*$/.test(value.groupId),'Invalid Maven groupId');
 assert.ok(['en','fr'].includes(value.defaultLanguage),'Invalid defaultLanguage');
 if(selectedLanguages?.length)assert.ok(selectedLanguages.includes(value.defaultLanguage),'Default language absent from selected distribution');
 assert.ok(slug.test(value.homeSlugs.en)&&slug.test(value.homeSlugs.fr),'Invalid homeSlug');
 const reservedSlugs=new Set(['404','errors','about','a-propos','showcase']);
 assert.ok(Object.values(value.homeSlugs).every(isPortableSegment),'Home slugs must be portable path segments');
 assert.ok(!Object.values(value.homeSlugs).some(slug=>reservedSlugs.has(slug)),'Home slug collides with About, 404 or Showcase');
 assert.ok(new Set(Object.values(value.homeSlugs)).size===2,'Home slugs must be distinct');
 return Object.freeze({...value,homeSlugs:Object.freeze({...value.homeSlugs})});
}

export function isSemVer(value){
 return typeof value==='string'&&semver.test(value);
}

export function remapTenantPath(path,sourceId,targetId){
 if(typeof path!=='string'||!path.startsWith('/'))return path;
 const oldRoots=tenantRoots(sourceId),newRoots=tenantRoots(targetId);
 for(const [key,oldRoot] of Object.entries(oldRoots)){
  if(path===oldRoot)return newRoots[key];
  if(path.startsWith(oldRoot+'/'))return newRoots[key]+path.slice(oldRoot.length);
 }
 return path;
}

function pointerGet(object,pointer){
 return pointer.reduce((value,key)=>value?.[key],object);
}
function pointerSet(object,pointer,value){
 const parent=pointer.slice(0,-1).reduce((item,key)=>item?.[key],object);
 const key=pointer.at(-1);
 assert.ok(parent&&Object.hasOwn(parent,key),'Invalid manifest locator: '+JSON.stringify(pointer));
 parent[key]=value;
}

function escapeDocValue(value){
 return String(value).replaceAll('\\','\\\\').replaceAll(',','\\,').replaceAll('[','\\[').replaceAll(']','\\]').replaceAll('{','\\{').replaceAll('}','\\}');
}
function serializeDocView(raw,property,value,multi){
 const explicit=/^\{[^}]+\}/.exec(raw)?.[0]??'';
 if(!multi)return explicit+escapeDocValue(value);
 if(!Array.isArray(value)||value.length===0)return explicit+'[]';
 return explicit+'['+value.map(escapeDocValue).join(',')+']';
}

function encodeXmlSegment(segment){
 if(/^[A-Za-z_]/.test(segment)&&!segment.includes(':'))return segment;
 if(/^[0-9]/.test(segment))return `_x${segment.codePointAt(0).toString(16).padStart(4,'0')}_${segment.slice(1)}`;
 return segment;
}

async function preRemapXml(project,sourceGraph,inventory,oldTenant,newIdentity,oldRoots,newRoots,oldHomeSlugs){
 const groups=new Map();
 for(const reference of inventory.references){
  if(reference.location.kind!=='node'||reference.action==='preserve'||reference.location.index!==null)continue;
  const node=sourceGraph.nodes.get(reference.location.path);
  if(!node)throw new Error('Missing source node for locator '+reference.location.path);
  let newValue=reference.kind==='tenant-identity'?newIdentity.tenantId:remapTenantPath(reference.value,oldTenant,newIdentity.tenantId);
  if(typeof reference.value==='string'){
   for(const language of ['en','fr']){
    const oldSlug=oldHomeSlugs[language];
    const newSlug=newIdentity.homeSlugs[language];
    if(oldSlug&&newSlug&&oldSlug!==newSlug){
     const oldHome=oldRoots.contentRoot+'/'+language+'/'+oldSlug;
     const newHome=newRoots.contentRoot+'/'+language+'/'+newSlug;
     if(reference.value===oldHome)newValue=newHome;
    }
   }
  }
  const key=JSON.stringify([node.source,reference.location.property,reference.value,newValue]);
  if(!groups.has(key))groups.set(key,{source:node.source,property:reference.location.property,oldValue:reference.value,newValue,locators:[]});
  groups.get(key).locators.push(reference.location);
 }
 for(const group of groups.values()){
  const source=join(project,group.source);
  let text=await readFile(source,'utf8');
  const escapedProperty=group.property.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const matches=[];
  for(const quote of ['"',"'"]){
   const pattern=new RegExp(`(^|\\s)${escapedProperty}=${quote}([^${quote}]*)${quote}`,'g');
   let match;
   while((match=pattern.exec(text))){
    let prop;
    try{prop=parseProperty(xmlUnescape(match[2]),group.property);}catch(error){throw new Error('Invalid XML property in '+group.source+': '+error.message);}
    let matchesValue;
    matchesValue=prop.value===group.oldValue;
    if(matchesValue)matches.push({match,raw:match[2],quote,prop,prefix:match[1]});
   }
  }
  assert.equal(matches.length,group.locators.length,'XML locator/property cardinality mismatch: '+group.source+' '+group.property+' '+group.oldValue+' => '+matches.length+'/'+group.locators.length);
  for(const found of matches.sort((a,b)=>b.match.index-a.match.index)){
   const replacement=serializeDocView(xmlUnescape(found.raw),group.property,group.newValue,found.prop.multi);
   const escaped=xmlEscape(replacement);
   const original=found.match[0];
   const updated=`${found.prefix}${group.property}=${found.quote}${escaped}${found.quote}`;
   text=text.slice(0,found.match.index)+updated+text.slice(found.match.index+original.length);
  }
  await writeFile(source,text,'utf8');
 }
}

export async function setXmlReference(project,sourceGraph,location,oldValue,newValue,metadata){
 assert.equal(location.kind,'node','Expected node locator');
 const node=sourceGraph.nodes.get(location.path);
 assert.ok(node,'Missing source node for locator '+location.path);
 const source=join(project,node.source);
 const text=await readFile(source,'utf8');
 const escapedProperty=location.property.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const matches=[];
 for(const quote of ['"',"'"]){
  const pattern=new RegExp(`(^|\\s)${escapedProperty}=${quote}([^${quote}]*)${quote}`,'g');
  let match;
  while((match=pattern.exec(text))){
   const decoded=xmlUnescape(match[2]);
   let prop;
   try{prop=parseProperty(decoded,location.property);}catch(error){throw new Error('Invalid XML property at '+location.path+': '+error.message);}
   let matchesValue;
   if(location.index===null)matchesValue=prop.value===oldValue;
   else matchesValue=prop.multi&&Array.isArray(prop.value)&&prop.value[location.index]===oldValue;
   if(matchesValue)matches.push({match,raw:match[2],quote,prop,prefix:match[1]});
  }
 }
 const rootCandidates=[...sourceGraph.nodes].filter(([,n])=>n.source===node.source).sort(([a],[b])=>a.length-b.length);
 assert.ok(rootCandidates.length,'Missing XML root for '+location.path);
 const rootPath=rootCandidates[0][0];
 const suffix=location.path===rootPath?[]:location.path.slice(rootPath.length+1).split('/');
 const xml=parseXml(text);
 let targetElement=xml;
 for(const segment of suffix){
  const child=targetElement.children.find(item=>item.name===segment||item.name===encodeXmlSegment(segment));
  assert.ok(child,'Missing XML inline element '+segment+' for '+location.path);
  targetElement=child;
 }
 const targetRaw=targetElement.attributes?.[location.property];
 if(targetRaw!==undefined){
  let targetProp;
  try{targetProp=parseProperty(targetRaw,location.property);}catch(error){throw new Error('Invalid target XML property at '+location.path+': '+error.message);}
  const targetValue=location.index===null?targetProp.value:targetProp.value?.[location.index];
  if(targetValue===newValue)return;
  assert.equal(targetValue,oldValue,'XML target is neither source nor target for '+location.path+': '+location.property);
 }
 let matchOrdinal=-1,matchCount=0;
 const visit=element=>{
  const raw=element.attributes?.[location.property];
  if(raw!==undefined){
   let prop;
   try{prop=parseProperty(raw,location.property);}catch{return;}
   let matchesValue;
   if(location.index===null)matchesValue=prop.value===oldValue;
   else matchesValue=prop.multi&&Array.isArray(prop.value)&&prop.value[location.index]===oldValue;
   if(matchesValue){
    if(element===targetElement)matchOrdinal=matchCount;
    matchCount++;
   }
  }
  for(const child of element.children??[])visit(child);
 };
 visit(xml);
 assert.ok(matchOrdinal>=0,'Missing XML target element/property for '+location.path+': '+location.property+'; root='+rootPath+'; suffix='+suffix.join('/')+'; target='+targetElement.name+'; targetRaw='+String(targetElement.attributes?.[location.property])+'; old='+String(oldValue)+'; count='+matchCount);
 assert.equal(matches.length,matchCount,'XML raw/file match cardinality differs from parsed DocView');
 assert.equal(matches.length>matchOrdinal,true,'Missing XML raw match ordinal');
 matches.sort((a,b)=>a.match.index-b.match.index);
 const found=matches[matchOrdinal];
 assert.equal(found.prop.type,metadata.type,'XML type mismatch at '+location.path+': '+location.property);
 assert.equal(found.prop.multi,metadata.multi,'XML cardinality mismatch at '+location.path+': '+location.property);
 assert.equal(found.prop.explicit,metadata.explicit,'XML explicit-type mismatch at '+location.path+': '+location.property);
 const value=found.prop.multi?found.prop.value:found.prop.value;
 if(location.index===null)assert.deepEqual(value,oldValue,'Unexpected XML value at '+location.path+': '+location.property);
 else assert.equal(value[location.index],oldValue,'Unexpected XML array value at '+location.path);
 const updated=location.index===null?newValue:(value.map((item,index)=>index===location.index?newValue:item));
 const replacement=serializeDocView(xmlUnescape(found.raw),location.property,updated,found.prop.multi);
 const escaped=xmlEscape(replacement);
 const original=found.match[0];
 const updatedAttribute=`${found.prefix}${location.property}=${found.quote}${escaped}${found.quote}`;
 const updatedText=text.slice(0,found.match.index)+updatedAttribute+text.slice(found.match.index+original.length);
 assert.notEqual(updatedText,text,'XML property did not change');
 await writeFile(source,updatedText,'utf8');
}

async function renameExactDirectory(project,oldRoot,newRoot){
 if(oldRoot===newRoot)return;
 const old=join(project,'site/src/main/content/jcr_root',...oldRoot.slice(1).split('/'));
 const newPath=join(project,'site/src/main/content/jcr_root',...newRoot.slice(1).split('/'));
 const oldStat=await lstat(old).catch(()=>null);
 assert.ok(oldStat&&oldStat.isDirectory()&&!oldStat.isSymbolicLink(),'Missing tenant root: '+oldRoot);
 const newStat=await lstat(newPath).catch(()=>null);
 assert.ok(!newStat,'Tenant target collision: '+newRoot);
 await mkdir(join(newPath,'..'),{recursive:true});
 await rename(old,newPath);
}

async function pathStat(path){
 try{return await lstat(path);}
 catch(error){if(error.code==='ENOENT')return null;throw error;}
}

async function preflightIdentityPaths(project,oldRoots,newRoots,oldHomeSlugs,languages,identity){
 const jcrRoot=join(project,'site/src/main/content/jcr_root');
 for(const key of ['configRoot','contentRoot','damRoot','xfRoot']){
  const oldPath=join(jcrRoot,...oldRoots[key].slice(1).split('/'));
  const oldStat=await pathStat(oldPath);
  assert.ok(oldStat?.isDirectory()&&!oldStat.isSymbolicLink(),'Missing tenant root: '+oldRoots[key]);
  if(oldRoots[key]!==newRoots[key]){
   const newPath=join(jcrRoot,...newRoots[key].slice(1).split('/'));
   assert.ok(!await pathStat(newPath),'Tenant target collision: '+newRoots[key]);
  }
 }
 for(const language of languages){
  const oldSlug=oldHomeSlugs[language.id],newSlug=identity.homeSlugs[language.id];
  const contentRoot=oldRoots.contentRoot;
  const oldHome=join(jcrRoot,...contentRoot.slice(1).split('/'),language.id,oldSlug);
  const oldStat=await pathStat(oldHome);
  assert.ok(oldStat?.isDirectory()&&!oldStat.isSymbolicLink(),'Missing home directory: '+oldSlug);
  if(oldSlug!==newSlug){
   const newHome=join(jcrRoot,...newRoots.contentRoot.slice(1).split('/'),language.id,newSlug);
   assert.ok(!await pathStat(newHome),'Home slug collision: '+newSlug);
  }
 }
}

async function updateLockfile(project,file,name,version){
 const path=join(project,file);
 const lock=JSON.parse(await readFile(path,'utf8'));
 const before=structuredClone(lock.packages);
 const root=lock.packages?.[''];
 assert.ok(root,'Missing lockfile root packages[""]: '+file);
 assert.equal(lock.name,root.name,'Lockfile name/root mismatch');
 lock.name=name;lock.version=version;
 root.name=name;root.version=version;
 for(const [key,value] of Object.entries(before)){
  if(key==='')continue;
  assert.deepEqual(lock.packages[key],value,'Dependency graph changed while updating '+file);
 }
 await writeFile(path,JSON.stringify(lock,null,2)+'\n');
}

export async function materializeIdentity(projectRoot,options={}){
 const project=resolve(projectRoot);
 assert.notEqual(await realpath(project),await realpath(referenceProjectRoot),'Refusing to remap the tracked Reference Project or a symlink alias');
 const stat=await lstat(project).catch(()=>null);
 assert.ok(stat?.isDirectory()&&!stat.isSymbolicLink(),'Identity output must be a real directory');
 const source=await loadReferenceSource(project);
 assert.deepEqual(source.issues,[],'Source inventory must pass before identity remapping');
 const site=source.manifests['site-foundation'];
 assert.equal(site.showcase.contentMode,'distribution','Identity remapping requires a selected distribution');
 const oldTemplate=site.identity.templateId,oldTenant=site.tenant.id;
 const oldHomeSlugs=Object.fromEntries(site.localization.languages.map(language=>[language.id,language.homeSlug]));
 const identity=normalizeIdentity(options,oldTemplate,site);
 assert.ok(identity.templateId&&!identity.templateId.includes(' '),'Invalid template identity');
 const oldRoots=tenantRoots(oldTenant),newRoots=tenantRoots(identity.tenantId);
 const inventory=buildReferenceInventory(site,source.manifests,source.nodes,source.binaries);
 assert.deepEqual(inventory.issues,[],'Classified inventory must pass before remapping');
 const oldBinaries=new Map([...source.binaries].map(([p,b])=>[p,sha(b.bytes)]));
 await preflightIdentityPaths(project,oldRoots,newRoots,oldHomeSlugs,site.localization.languages,identity);
 await preRemapXml(project,source,inventory,oldTenant,identity,oldRoots,newRoots,oldHomeSlugs);

 for(const reference of inventory.references){
  if(reference.location.kind==='manifest'){
   const sourceLocation=reference.location;
   const pointer=sourceLocation.pointer;
   let value;
   if(pointer.length===2&&pointer[0]==='identity'&&pointer[1]==='templateId')value=identity.templateId;
   else if(reference.kind==='tenant-identity')value=identity.tenantId;
   else if(reference.action==='remap')value=remapTenantPath(reference.value,oldTenant,identity.tenantId);
   else value=reference.value;
   if(reference.location.name==='site-foundation'&&pointer[0]==='tenant'){
    if(pointer[1]==='id')value=identity.tenantId;
    else if(Object.hasOwn(newRoots,pointer[1]))value=newRoots[pointer[1]];
   }
   pointerSet(source.manifests[sourceLocation.name],pointer,value);
   continue;
  }
  if(reference.action==='preserve')continue;
  if(reference.location.index===null)continue;
  let value=reference.kind==='tenant-identity'?identity.tenantId:remapTenantPath(reference.value,oldTenant,identity.tenantId);
  if(typeof reference.value==='string'){
   for(const language of ['en','fr']){
    const oldSlug=site.localization.languages.find(item=>item.id===language)?.homeSlug;
    const newSlug=identity.homeSlugs[language];
    if(oldSlug&&newSlug&&oldSlug!==newSlug){
     const oldHome=oldRoots.contentRoot+'/'+language+'/'+oldSlug;
     const newHome=newRoots.contentRoot+'/'+language+'/'+newSlug;
     if(reference.value===oldHome)value=newHome;
    }
   }
  }
  await setXmlReference(project,source,reference.location,reference.value,value,reference);
 }

 for(const manifestName of Object.keys(source.manifests)){
  const file=join(project,'manifests',manifestName+'.json');
  await writeFile(file,JSON.stringify(source.manifests[manifestName],null,2)+'\n');
 }
 const manifest=source.manifests['site-foundation'];
 manifest.identity.templateId=identity.templateId;
 manifest.tenant.id=identity.tenantId;
 Object.assign(manifest.tenant,newRoots);
 manifest.allowedScopes=Object.values(newRoots);
 manifest.implementedScopes=Object.values(newRoots);
 manifest.localization.defaultLanguage=identity.defaultLanguage;
 for(const language of manifest.localization.languages)language.homeSlug=identity.homeSlugs[language.id];
 await writeFile(join(project,'manifests/site-foundation.json'),JSON.stringify(manifest,null,2)+'\n');

 const packagePath=join(project,'package.json');
 const pkg=JSON.parse(await readFile(packagePath,'utf8'));
 pkg.name=identity.npmName;pkg.title=identity.title;pkg.description=identity.description;pkg.createdBy=identity.createdBy;pkg.version=identity.version;
 pkg.groupId=identity.groupId;pkg.themeName=identity.themeName;pkg.themeVersion=identity.themeVersion;
 pkg.templateId=identity.templateId;pkg.tenantId=identity.tenantId;
 pkg.siteTemplate.title=identity.title;pkg.siteTemplate.createdBy=identity.createdBy;
 const defaultLanguage=identity.defaultLanguage;
 const home=identity.homeSlugs[defaultLanguage];
 pkg.siteTemplate.openItem=`{Path}/${defaultLanguage}/${home}`;
 await writeFile(packagePath,JSON.stringify(pkg,null,2)+'\n');

 const themePath=join(project,'theme/package.json');
 const theme=JSON.parse(await readFile(themePath,'utf8'));
 theme.name=identity.themeName;theme.version=identity.themeVersion;
 await writeFile(themePath,JSON.stringify(theme,null,2)+'\n');

 const pomPath=join(project,'site/pom.xml');
 let pom=await readFile(pomPath,'utf8');
 const replacements=[
  ['<groupId>dev\\.everydaynormal\\.reference</groupId>',`<groupId>${identity.groupId}</groupId>`],
  ['<artifactId>reference-site\\.site</artifactId>',`<artifactId>${identity.templateId}.site</artifactId>`],
  ['<version>0\\.1\\.0</version>',`<version>${identity.version}</version>`],
  ['<name>Reference Site</name>',`<name>${xmlEscape(identity.title)}</name>`],
  ['<group>dev\\.everydaynormal\\.reference</group>',`<group>${identity.groupId}</group>`],
  ['<name>reference-site\\.site</name>',`<name>${identity.templateId}.site</name>`]
 ];
 for(const [pattern,replacement] of replacements){
  const matches=pom.match(new RegExp(pattern,'g'))??[];
  assert.ok(matches.length>0,'Missing POM identity field: '+pattern);
  pom=pom.replace(new RegExp(pattern,'g'),replacement);
 }
 await writeFile(pomPath,pom);

 await updateLockfile(project,'package-lock.json',identity.npmName,identity.version);
 await updateLockfile(project,'theme/package-lock.json',identity.themeName,identity.themeVersion);

 const filterPath=join(project,'site/src/main/content/META-INF/vault/filter.xml');
 let filterXml=await readFile(filterPath,'utf8');
 for(const key of ['configRoot','contentRoot','damRoot','xfRoot']){
  const oldRoot=oldRoots[key],newRoot=newRoots[key];
  const matches=filterXml.match(new RegExp(oldRoot.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'g'))??[];
  assert.equal(matches.length,1,'FileVault filter root cardinality mismatch: '+oldRoot);
  filterXml=filterXml.replaceAll(oldRoot,newRoot);
 }
 await writeFile(filterPath,filterXml,'utf8');

 for(const key of ['configRoot','contentRoot','damRoot','xfRoot'])await renameExactDirectory(project,oldRoots[key],newRoots[key]);
 for(const language of manifest.localization.languages){
  const oldSlug=oldHomeSlugs[language.id];
  const newSlug=identity.homeSlugs[language.id];
  if(oldSlug&&oldSlug!==newSlug){
   const oldHome=join(project,'site/src/main/content/jcr_root',...newRoots.contentRoot.slice(1).split('/'),language.id,oldSlug);
   const newHome=join(project,'site/src/main/content/jcr_root',...newRoots.contentRoot.slice(1).split('/'),language.id,newSlug);
   const oldStat=await lstat(oldHome).catch(()=>null);
   assert.ok(oldStat&&!oldStat.isSymbolicLink(),'Missing home directory: '+oldSlug);
   assert.ok(!await lstat(newHome).catch(()=>null),'Home slug collision: '+newSlug);
   await rename(oldHome,newHome);
  }
 }

  const tenantRootFile=join(project,'site/src/main/content/jcr_root',...newRoots.contentRoot.slice(1).split('/'),'.content.xml');
  let tenantRootXml=await readFile(tenantRootFile,'utf8');
  const tenantRedirect=tenantRootXml.match(/cq:redirectTarget="[^"]*"/g)??[];
  assert.equal(tenantRedirect.length,1,'Tenant root redirect cardinality mismatch');
  tenantRootXml=tenantRootXml.replace(/cq:redirectTarget="[^"]*"/,`cq:redirectTarget="${newRoots.contentRoot}/${identity.defaultLanguage}"`);
  await writeFile(tenantRootFile,tenantRootXml,'utf8');

  const structurePaths=[
   join(project,'site/src/main/content/jcr_root/conf',identity.tenantId,'settings/wcm/template-types/standard-page/structure/.content.xml'),
   join(project,'site/src/main/content/jcr_root/conf',identity.tenantId,'settings/wcm/templates/home-page/structure/.content.xml'),
   join(project,'site/src/main/content/jcr_root/conf',identity.tenantId,'settings/wcm/templates/content-page/structure/.content.xml'),
   join(project,'site/src/main/content/jcr_root/conf',identity.tenantId,'settings/wcm/templates/article-page/structure/.content.xml')
  ];
  for(const structurePath of structurePaths){
   let structure=await readFile(structurePath,'utf8');
   const shellPattern=new RegExp(`(/content/experience-fragments/${identity.tenantId}/)(?:en|fr)/(header|footer)/master`,'g');
   const shells=[...structure.matchAll(shellPattern)];
   assert.equal(shells.length,2,'Localized XF shell cardinality mismatch: '+structurePath);
   structure=structure.replace(shellPattern,(_match,prefix,kind)=>prefix+identity.defaultLanguage+'/'+kind+'/master');
   await writeFile(structurePath,structure,'utf8');
  }

 const remapped=await loadReferenceSource(project);
 assert.deepEqual(remapped.issues,[],'Target inventory must pass after identity remapping');
 const remappedInventory=buildReferenceInventory(remapped.manifests['site-foundation'],remapped.manifests,remapped.nodes,remapped.binaries);
 assert.deepEqual(remappedInventory.issues,[],'Target semantic inventory must pass after remapping');
 const expectedBinaries=new Map([...oldBinaries].map(([path,digest])=>[remapTenantPath(path,oldTenant,identity.tenantId),digest]));
 assert.equal(expectedBinaries.size,oldBinaries.size,'Binary paths collide during identity remapping');
 assert.equal(remapped.binaries.size,oldBinaries.size,'Binary cardinality changed during identity remapping');
 assert.deepEqual([...remapped.binaries.keys()].sort(),[...expectedBinaries.keys()].sort(),'Binary paths changed during identity remapping');
 for(const [path,digest] of expectedBinaries){
  const binary=remapped.binaries.get(path);
  assert.ok(binary,'Unmapped binary target: '+path);
  assert.equal(sha(binary.bytes),digest,'Binary changed during identity remapping: '+path);
 }
 return {identity,source:remapped,inventory:remappedInventory};
}
