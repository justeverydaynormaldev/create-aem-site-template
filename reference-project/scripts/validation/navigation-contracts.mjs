// SF3.3 / F01 : source-level native navigation contracts. Pas de moteur de
// localisation, de PageFilter, de résolution URL ou de filtre TOC simulés.
const value=(n,k)=>n?.properties[k]?.value;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const str=p=>p&&!p.multi&&['String','Undefined'].includes(p.type)&&typeof p.value==='string';
const bool=p=>p&&p.type==='Boolean'&&!p.multi&&typeof p.value==='boolean';
const long=p=>p&&p.type==='Long'&&!p.multi&&Number.isInteger(p.value);
const within=(path,root)=>typeof path==='string'&&(path===root||path.startsWith(root+'/'));
const ids=['navigation','language-navigation','breadcrumb','table-of-contents'];
const roots={navigation:'.cmp-navigation','language-navigation':'.cmp-languagenavigation',breadcrumb:'.cmp-breadcrumb','table-of-contents':'.cmp-toc__content'};
const bcLib='core.wcm.components.breadcrumb.v2';
const filter='com.adobe.cq.wcm.core.components.internal.servlets.TableOfContentsFilter';
const chrome=['cmp-experiencefragment--header','cmp-experiencefragment--footer'];
const manifest='manifests/component-catalog.json';
export function validateNavigationContracts(site,nodes,components,policies,add){
 const byId=new Map(components.items.map(c=>[c.identity.id,c]));
 const tenant='/content/'+site.identity.templateId, xf='/content/experience-fragments/'+site.identity.templateId;
 const languages=site.localization.languages.map(l=>l.id);
 const check=(ok,id,path,msg)=>{if(!ok)add('SF-L2-COMPONENT-010',nodes.get(path)?.source??manifest,id+': '+msg+' ('+path+')')};
 const cfg=(id,key)=>byId.get(id)?.configuration?.find(c=>c.id===id+'.'+key);
 const expect=(id,key,mechanism,expected,state,property)=>{const c=cfg(id,key);return c?.mechanism===mechanism&&c.state===state&&equal(c.expected,expected)&&(!property||c.property===property)};
 const type=id=>byId.get(id)?.native.resourceType;
 const policy=id=>policies.items.find(p=>p.id===id+'.default');
 const localLanguagePage=path=>languages.some(lang=>within(path,tenant+'/'+lang))&&nodes.get(path)?.primaryType==='cq:Page';
 const rows={
  navigation:[['depth','structureDepth',2,'Long',false],['start','structureStart',1,'Long',false],['collect-all','collectAllPages',false,'Boolean',false],['shadowing','disableShadowing',false,'Boolean',false]],
  'language-navigation':[['root','navigationRoot',tenant,'Undefined',false],['depth','structureDepth',1,'Long',false]],
  breadcrumb:[['start','startLevel',2,'Long',false],['show-hidden','showHidden',false,'Boolean',false],['hide-current','hideCurrent',false,'Boolean',false],['shadowing','disableShadowing',false,'Boolean',false]],
  'table-of-contents':[['restrict-list','restrictListType','norestriction','Undefined',false],['restrict-start','restrictStartLevel','norestriction','Undefined',false],['restrict-stop','restrictStopLevel','norestriction','Undefined',false],['ignore-chrome','ignoreClasses',chrome,'String',true]]
 };
 for(const id of ids){
  const c=byId.get(id),def=policy(id),n=nodes.get(def?.path);
  check(!!n&&policies.items.filter(p=>p.componentId===id).length===1,id,def?.path,'Expected one native policy');
  check(c?.theme?.rootSelector===roots[id]&&c?.theme?.styleRefs?.length===0&&c?.readiness===(id==='table-of-contents'?'site-configured':'out-of-the-box-candidate'),id,manifest,'Native theme/readiness mismatch');
  if(id==='breadcrumb')check(expect(id,'site-clientlibs','policy',[bcLib],'implemented','clientlibs')&&c?.dependencies?.some(d=>d.kind==='clientlib'&&d.id===bcLib&&d.activation==='policy'),id,manifest,'Native Breadcrumb v2 base CSS category missing');
  else check(expect(id,'site-clientlibs','documentation',[],'implemented'),id,manifest,'No dedicated site lib for this component');
  for(const [key,property,exp,kind,multi] of rows[id]){
   const p=n?.properties[property];
   check(p&&p.type===kind&&p.multi===multi&&equal(p.value,exp)&&expect(id,key,'policy',exp,'implemented',property),id,def?.path,'Policy mismatch: '+property);
  }
 }
 const nav=nodes.get(policy('navigation')?.path),toc=nodes.get(policy('table-of-contents')?.path),bc=nodes.get(policy('breadcrumb')?.path);
 check(!nav?.properties.navigationRoot&&!nav?.properties.skipNavigationRoot&&!nav?.properties.accessibilityLabel&&expect('navigation','root','documentation','tenant-language-root','implemented','navigationRoot'),'navigation',policy('navigation')?.path,'Language root must be explicit per instance; no global/shared root or deprecated property');
 check(!bc?.properties.navigationRoot,'breadcrumb',policy('breadcrumb')?.path,'Breadcrumb uses absolute startLevel, not navigationRoot');
 check(!toc?.properties.startLevel&&!toc?.properties.stopLevel&&!toc?.properties.listType&&!toc?.properties.includeClasses,'table-of-contents',policy('table-of-contents')?.path,'No fabricated defaults or invented inclusion selector');
 check(expect('table-of-contents','starter-heading-preset','documentation',{startLevel:'h2',stopLevel:'h3'},'deferred')&&expect('table-of-contents','native-heading-range','native-default',{startLevel:'h1',stopLevel:'h6'},'native-default'),'table-of-contents',manifest,'Distinguish authored H2/H3 preset from real native fallback');
 check(expect('table-of-contents','filter','platform',filter,'deferred')&&expect('table-of-contents','filter-enabled','platform',true,'deferred','enabled')&&byId.get('table-of-contents')?.validation.state==='specified'&&byId.get('table-of-contents')?.dependencies?.some(d=>d.id===filter&&d.kind==='platform'&&d.activation==='deferred'),'table-of-contents',manifest,'F01 filter must remain deferred platform prerequisite');
 for(const p of policies.items.filter(p=>p.componentId==='page')){
  const libs=value(nodes.get(p.path),'clientlibs');
  check(Array.isArray(libs)&&libs.filter(l=>l===bcLib).length===1&&!libs.some(l=>/^core\.wcm\.components\.(navigation|languagenavigation|tableofcontents)\.|^core\.wcm\.components\.breadcrumb\.v[13]$/.test(l)),'navigation',p.path,'Native Breadcrumb v2 CSS once; no invented site/editor category');
 }
 for(const [path,n] of nodes){
  const id=ids.find(id=>type(id)&&value(n,'sling:resourceType')===type(id));
  if(path.split('/').at(-1)===filter)check(false,'table-of-contents',path,'F01 no OSGi config provisioned in baseline');
  if(!id)continue;
  if(id==='table-of-contents'){
   check(false,id,path,'F01 no operational TOC instance before activation');
   continue;
  }
  const label=n.properties.accessibilityLabel;
  if(label)check(str(label)&&label.value.trim().length>0,id,path,'Nonempty localized accessibilityLabel expected');
  const num=(k,min,max)=>{const p=n.properties[k];if(p)check(long(p)&&p.value>=min&&p.value<=max,id,path,'Invalid numeric field '+k)};
  const flags=keys=>{for(const k of keys)if(n.properties[k])check(bool(n.properties[k]),id,path,'Expected Boolean '+k)};
  if(id==='navigation'){
   const root=n.properties.navigationRoot;
   check(str(root)&&localLanguagePage(root.value),id,path,'navigationRoot must be explicit tenant-local language page');
   num('structureDepth',1,100);num('structureStart',0,100);flags(['collectAllPages','disableShadowing']);
   check(!n.properties.skipNavigationRoot,id,path,'Use structureStart, not deprecated skipNavigationRoot');
  }else if(id==='language-navigation'){
   const root=n.properties.navigationRoot, depth=n.properties.structureDepth;
   if(root)check(str(root)&&root.value===tenant,id,path,'Language Navigation root must be tenant root');
   if(depth)check(long(depth)&&depth.value===1,id,path,'Simple profile depth 1; MSM depth not certified');
   check(languages.length>1,id,path,'No language switcher provisioned for single language');
  }else{
   num('startLevel',1,100);flags(['showHidden','hideCurrent','disableShadowing']);
   check(!n.properties.navigationRoot,id,path,'Breadcrumb uses startLevel, not navigationRoot');
  }
 }
 // Les quatre XF shell déjà présents reçoivent des labels distincts. La
 // localisation effective et le HTML livré ne sont pas simulés ici.
 for(const lang of languages){
  const labelValues=[];
  for(const kind of ['header','footer']){
   const path=xf+'/'+lang+'/'+kind+'/master/jcr:content/root/navigation', n=nodes.get(path);
   check(value(n,'sling:resourceType')===type('navigation')&&value(n,'navigationRoot')===tenant+'/'+lang&&value(n,'structureDepth')===2&&value(n,'structureStart')===1&&value(n,'collectAllPages')===false&&str(n?.properties.accessibilityLabel)&&value(n,'accessibilityLabel').trim().length>0,'navigation',path,'Localized shell navigation contract mismatch');
   labelValues.push(value(n,'accessibilityLabel'));
   if(kind==='header'&&languages.length>1){
    const lp=xf+'/'+lang+'/header/master/jcr:content/root/languages', ln=nodes.get(lp);
    check(value(ln,'sling:resourceType')===type('language-navigation')&&value(ln,'navigationRoot')===tenant&&value(ln,'structureDepth')===1&&str(ln?.properties.accessibilityLabel)&&value(ln,'accessibilityLabel').trim().length>0,'language-navigation',lp,'Localized header language selection contract mismatch');
    labelValues.push(value(ln,'accessibilityLabel'));
   }
  }
  check(labelValues.every(l=>typeof l==='string'&&l.trim())&&new Set(labelValues).size===labelValues.length,'navigation',xf+'/'+lang,'Distinct navigation landmark labels required');
 }
}
