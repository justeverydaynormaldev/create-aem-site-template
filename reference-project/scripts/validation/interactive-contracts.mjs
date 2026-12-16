// SF2.2 / SF3.2 : contrats source des containers interactifs natifs.
// Le modèle ne reproduit pas le rendu, la résolution effective ou le JS AEM.
import { authoringContexts } from './authoring-governance.mjs';
const ids=['accordion','tabs','carousel'];
const headings=['h2','h3','h4','h5','h6'];
const common='core.wcm.components.commons.site.container';
const editor='core.wcm.components.commons.editor.dialog.childreneditor.v1';
const lib=id=>'core.wcm.components.'+id+'.v1';
const value=(n,k)=>n?.properties[k]?.value;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sameSet=(a,b)=>Array.isArray(a)&&a.length===b.length&&new Set(a).size===a.length&&b.every(v=>a.includes(v));
const scalarString=p=>p&&!p.multi&&['String','Undefined'].includes(p.type)&&typeof p.value==='string';
const scalarBool=p=>p&&p.type==='Boolean'&&!p.multi&&typeof p.value==='boolean';
const manifest='manifests/component-catalog.json';
export function validateInteractiveContracts(nodes,components,policies,add){
 const byId=new Map(components.items.map(c=>[c.identity.id,c]));
 const panelTypes=authoringContexts.panel.map(id=>byId.get(id)?.native.resourceType);
 const cfg=(id,key)=>byId.get(id)?.configuration?.find(c=>c.id===id+'.'+key);
 const check=(ok,id,path,message)=>{if(!ok)add('SF-L2-COMPONENT-008',nodes.get(path)?.source??manifest,id+': '+message+' ('+path+')')};
 const expectedCfg=(id,key,mechanism,expected,state,property)=>{const c=cfg(id,key);return c?.mechanism===mechanism&&c.state===state&&equal(c.expected,expected)&&(!property||c.property===property)};
 const policyRows={
  accordion:[['heading','headingElement','h3','Undefined',false],['allowed-headings','allowedHeadingElements',headings,'Undefined',true]],
  tabs:[],
  carousel:[['autoplay','autoplay',false,'Boolean',false],['autopause-disabled','autopauseDisabled',false,'Boolean',false]]
 };
 for(const id of ids){
  const c=byId.get(id), owned=policies.items.filter(p=>p.componentId===id), path=owned.find(p=>p.id===id+'.default')?.path, n=nodes.get(path);
  check(owned.length===1&&!!n,id,path,'Expected one native panel policy');
  check(sameSet(value(n,'components'),panelTypes.map(t=>'/libs/'+t))&&sameSet(cfg(id,'panel-allowlist')?.expected,authoringContexts.panel)&&cfg(id,'panel-allowlist')?.property==='components'&&cfg(id,'panel-allowlist')?.mechanism==='policy'&&cfg(id,'panel-allowlist')?.state==='implemented',id,path,'Panel allowlist mismatch');
  for(const [key,property,expected,type,multi] of policyRows[id]){
   const p=n?.properties[property];
   check(p&&p.type===type&&p.multi===multi&&equal(p.value,expected)&&expectedCfg(id,key,'policy',expected,'implemented',property),id,path,'Policy mismatch: '+property);
  }
  const instanceOnly=['activeItem','singleExpansion','expandedItems','accessibilityLabel','accessibilityPrevious','accessibilityNext','accessibilityPlay','accessibilityPause','accessibilityTablist','accessibilityAutoItemTitles','id'];
  check(instanceOnly.every(k=>!n?.properties[k]),id,path,'Instance-only property in policy');
  check(c?.readiness==='out-of-the-box-candidate'&&c?.theme?.rootSelector==='.cmp-'+id&&c?.theme?.styleRefs?.length===0&&sameSet(c?.authoringContexts,['main','article','container']),id,manifest,'Native component baseline mismatch');
  check(expectedCfg(id,'clientlib','policy',lib(id),'implemented','clientlibs')&&c?.dependencies?.some(d=>d.id===lib(id)&&d.kind==='clientlib'&&d.activation==='policy'),id,manifest,'Native site category contract');
  check(expectedCfg(id,'transitive-site-clientlibs','native-default',id==='carousel'?[]:[common],'native-default')&&(c?.dependencies?.some(d=>d.id===common&&d.kind==='clientlib'&&d.activation==='native')??false)===(id!=='carousel'),id,manifest,'Native transitive category contract');
  check(c?.dependencies?.some(d=>d.id==='core/wcm/components/panelcontainer/v1/panelcontainer'&&d.kind==='native-resource-type'&&d.activation==='native')&&c?.dependencies?.some(d=>d.id===editor&&d.kind==='clientlib'&&d.activation==='native'),id,manifest,'Native panel/editor inheritance contract');
  for(const p of policies.items.filter(p=>p.componentId==='page')){
   const libs=value(nodes.get(p.path),'clientlibs');
   check(Array.isArray(libs)&&libs.filter(l=>l===lib(id)).length===1&&!libs.includes(common)&&!libs.some(l=>l.includes('.editor.')),id,p.path,'Include site category once; no direct transitive/editor category');
  }
 }
 check(!byId.has('panel-container')&&!components.items.some(c=>c.native.resourceType==='core/wcm/components/panelcontainer/v1/panelcontainer'),'panel',manifest,'Panel Container is not a standalone component');
 check(expectedCfg('accordion','single-expansion','native-default',false,'native-default','singleExpansion')&&expectedCfg('accordion','expanded-items','native-default',[],'native-default','expandedItems'),'accordion',manifest,'Native expansion defaults');
 for(const id of ['tabs','carousel'])check(expectedCfg(id,'active-item','native-default','first-component-child','native-default','activeItem'),id,manifest,'Native active item fallback');
 const carouselPolicy=nodes.get(policies.items.find(p=>p.id==='carousel.default')?.path);
 check(expectedCfg('carousel','delay','native-default',5000,'native-default','delay')&&!carouselPolicy?.properties.delay&&expectedCfg('carousel','controls-prepended','native-default',false,'native-default','controlsPrepended')&&!carouselPolicy?.properties.controlsPrepended,'carousel',manifest,'Native delay and control position defaults');
 for(const [path,n] of nodes){
  const id=ids.find(id=>value(n,'sling:resourceType')===byId.get(id)?.native.resourceType);
  if(!id)continue;
  const children=[...nodes.keys()].filter(p=>p.startsWith(path+'/')&&!p.slice(path.length+1).includes('/')).map(p=>nodes.get(p)).filter(c=>value(c,'sling:resourceType')!==undefined);
  const names=children.map(c=>c.path.split('/').at(-1));
  check(children.every(c=>panelTypes.includes(value(c,'sling:resourceType'))),id,path,'Direct panel child is outside allowlist');
  if(id==='accordion'){
   const single=n.properties.singleExpansion, expanded=n.properties.expandedItems, heading=n.properties.headingElement;
   if(single)check(scalarBool(single),id,path,'Expected scalar Boolean singleExpansion');
   if(expanded)check(expanded.type==='String'&&expanded.multi&&Array.isArray(expanded.value)&&new Set(expanded.value).size===expanded.value.length&&expanded.value.every(name=>names.includes(name))&&(!(single?.value===true)||expanded.value.length<=1),id,path,'Expanded items must be unique direct child names; single expansion permits at most one');
   if(heading)check(scalarString(heading)&&headings.includes(heading.value),id,path,'Unsupported headingElement');
   check(!n.properties.activeItem,id,path,'Accordion uses expandedItems, not activeItem');
  }else{
   const active=n.properties.activeItem;
   if(active)check(scalarString(active)&&(active.value===''||names.includes(active.value)),id,path,'Active item must be a direct child name or empty for fallback');
   check(!n.properties.expandedItems&&!n.properties.singleExpansion,id,path,'Component uses activeItem, not accordion expansion fields');
   if(n.properties.accessibilityLabel)check(scalarString(n.properties.accessibilityLabel),id,path,'Expected scalar accessibilityLabel');
  }
  if(id==='carousel'){
   for(const key of ['autoplay','autopauseDisabled','accessibilityAutoItemTitles'])if(n.properties[key])check(scalarBool(n.properties[key]),id,path,'Expected scalar Boolean '+key);
   const delay=n.properties.delay;
   if(delay)check(delay.type==='Long'&&!delay.multi&&Number.isInteger(delay.value)&&delay.value>=0&&delay.value<=600000,id,path,'Delay must be a scalar Long in native dialog range');
   check(!n.properties.controlsPrepended,id,path,'controlsPrepended is a design property, not an instance field');
   for(const key of ['accessibilityPrevious','accessibilityNext','accessibilityPlay','accessibilityPause','accessibilityTablist'])if(n.properties[key])check(scalarString(n.properties[key]),id,path,'Expected scalar '+key);
  }
 }
}
