// SF3.3 WCM Forms : inspecter le contrat et l'absence d'activation source.
// Aucun simulateur de POST, de stockage ou de validation AEM; rien ne
// garantit qu'une policy désactive les actions natives en runtime.
const value=(n,k)=>n?.properties[k]?.value;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const manifest='manifests/component-catalog.json';
const ids=['form-container','form-text','form-options','form-hidden','form-button'];
const rt=id=>'core/wcm/components/form/'+id.slice(5)+'/v2/'+id.slice(5);
const roots=['.cmp-form','.cmp-form-text','.cmp-form-options','input[type="hidden"]','.cmp-form-button'];
const libs=['core.wcm.components.form.container.v2','core.wcm.components.form.text.v2'];
const textTypes=['text','textarea','email','tel','date','time','number','password'];
const optionTypes=['checkbox','radio','drop-down','multi-drop-down'];
const fieldPaths=ids.slice(1).map(id=>'/libs/'+rt(id));
const cleanString=v=>typeof v==='string'&&v.trim().length>0;
export function validateFormsContracts(nodes,components,policies,add){
 const byId=new Map(components.items.map(c=>[c.identity.id,c]));
 const check=(ok,id,path,msg)=>{if(!ok)add('SF-L2-COMPONENT-011',nodes.get(path)?.source??manifest,id+': '+msg+' ('+path+')')};
 const cfg=(id,key)=>byId.get(id)?.configuration?.find(c=>c.id===id+'.'+key);
 const expect=(id,key,mechanism,expected,state,property)=>{const c=cfg(id,key);return c?.mechanism===mechanism&&c.state===state&&equal(c.expected,expected)&&(!property||c.property===property)};
 ids.forEach((id,i)=>{
  const c=byId.get(id),owned=policies.items.filter(p=>p.componentId===id);
  check(c?.native?.resourceType===rt(id)&&c?.native?.allowedComponentPath==='/libs/'+rt(id)&&c?.native?.coreComponentsBaseline==='2.33.0',id,manifest,'Native v2 resource type mismatch');
  check(c?.readiness==='site-configured'&&c?.lifecycle==='experimental'&&c?.validation?.state==='specified',id,manifest,'Conditional contracts must not claim operational validation');
  check(c?.theme?.rootSelector===roots[i]&&c?.theme?.styleRefs?.length===0,id,manifest,'Native theme hook / styles mismatch');
  check(owned.length===(i===0?1:0),id,manifest,'No empty child policies or new style overrides');
  const required=i<2?[libs[i]]:[];
  check(expect(id,'site-clientlibs','documentation',required,i<2?'deferred':'implemented'),id,manifest,'Site clientlib opt-in contract mismatch');
  check(i<2?c?.dependencies?.some(d=>d.kind==='clientlib'&&d.id===libs[i]&&d.activation==='deferred'):!c?.dependencies?.some(d=>d.kind==='clientlib'&&d.activation==='policy'),id,manifest,'Native clientlib activation mismatch');
  check(c?.prerequisites?.some(p=>p.id===id+'.site-opt-in'&&p.owner==='site'&&p.verification==='deferred')&&c?.prerequisites?.some(p=>p.id===id+'.runtime'&&p.verification==='runtime-pending'),id,manifest,'Explicit opt-in and runtime prerequisites required');
 });
 const def=policies.items.find(p=>p.id==='form-container.default'), n=nodes.get(def?.path);
 const children=n?.properties.components;
 check(children?.multi===true&&equal(children.value,fieldPaths)&&expect('form-container','children','policy',fieldPaths,'implemented','components'),'form-container',def?.path,'Four native children only');
 check(n&&!['actionType','workflowModel','workflowTitle','redirect'].some(k=>k in n.properties),'form-container',def?.path,'Do not configure instance actions in policy');
 check(expect('form-container','action-configuration','documentation','explicit-site-opt-in','deferred')&&expect('form-container','native-transport','native-default',{method:'POST',enctype:'multipart/form-data',action:'current-page-url'},'native-default')&&expect('form-container','baseline-content','documentation','no-operational-form','implemented'),'form-container',manifest,'POST and explicit action opt-in required');
 check(byId.get('form-container')?.dependencies?.some(d=>d.id==='granite.csrf.standalone'&&d.activation==='deferred'),'form-container',manifest,'Native CSRF dependency must be documented as conditional');
 check(expect('form-text','types','documentation',textTypes,'deferred')&&expect('form-text','display-validation','native-default',false,'native-default','displayValidation')&&expect('form-text','native-defaults','native-default',{type:'text',rows:2,required:false,readOnly:false,hideTitle:false,usePlaceholder:false},'native-default'),'form-text',manifest,'Native field types and validation defaults mismatch');
 check(expect('form-options','types','documentation',optionTypes,'deferred')&&expect('form-options','sources','documentation',['local','list','datasource'],'deferred')&&expect('form-options','source-default','native-default','local','native-default'),'form-options',manifest,'Native option modes and sources mismatch');
 check(expect('form-hidden','native-defaults','native-default',{name:'hidden',value:''},'native-default'),'form-hidden',manifest,'Native hidden defaults mismatch');
 check(expect('form-button','types','documentation',['button','submit'],'deferred')&&expect('form-button','native-type','native-default','submit','native-default','type')&&expect('form-button','theme','theme','button-consistent','deferred'),'form-button',manifest,'Native submit behavior / skin mismatch');
 for(const [path,node] of nodes){
  if(ids.some(id=>value(node,'sling:resourceType')===rt(id)))check(false,'forms',path,'No WCM Form resource instance in source baseline, including template structure/initial and XF');
  for(const [key,prop] of Object.entries(node.properties)){
   if(!key.startsWith('clientlibs'))continue;
   const values=Array.isArray(prop.value)?prop.value:[prop.value];
   check(!values.some(v=>typeof v==='string'&&(v.startsWith('core.wcm.components.form.')||v==='granite.csrf.standalone')),'forms',path,'No direct form/CSRF clientlib activation in baseline');
  }
 }
}
// Isolated non-rendered test fixture: native field vocabulary only. This is
// not a security/PII detector or a prescription for live submissions.
export function validateOfflineFormFixture(fixture){
 const issues=[],fail=m=>issues.push(m);
 if(fixture?.resourceType!==rt('form-container')||fixture?.mode!=='offline-no-collection'||!Array.isArray(fixture?.children)){fail('Expected isolated offline form descriptor');return issues}
 if(!Object.keys(fixture).every(k=>['resourceType','mode','children'].includes(k)))fail('No action, endpoint or workflow in fixture');
 const names=new Set(), seenTypes=new Set();
 for(const field of fixture.children){
  const id=ids.slice(1).find(id=>rt(id)===field?.resourceType);
  if(!id){fail('Unexpected form child');continue}
  seenTypes.add(id);
  const p=field.properties??{};
  if(!cleanString(p.name)||names.has(p.name))fail('Explicit unique field name required');
  names.add(p.name);
  const allowed={
   'form-text':['name','type','jcr:title','hideTitle','helpMessage','usePlaceholder','constraintMessage','requiredMessage','required','readOnly','rows'],
   'form-options':['name','type','jcr:title','source','items','helpMessage'],
   'form-hidden':['name','value'],
   'form-button':['name','type','jcr:title']
  }[id];
  if(!Object.keys(p).every(k=>allowed.includes(k)))fail('Unexpected property in inert fixture');
  if(id!=='form-hidden'&&!cleanString(p['jcr:title']))fail('Accessible authored label required');
  if(id==='form-text'){
   if(!textTypes.includes(p.type)||p.type==='password')fail('Use non-credential native text fixture type');
   if(['hideTitle','required','readOnly','usePlaceholder'].some(k=>k in p&&typeof p[k]!=='boolean'))fail('Boolean text flags required');
   if('rows' in p&&(!Number.isInteger(p.rows)||p.rows<1||p.type!=='textarea'))fail('Positive textarea rows required');
  }
  if(id==='form-options'){
   if(!optionTypes.includes(p.type)||p.source!=='local'||!Array.isArray(p.items)||!p.items.length)fail('Local native options required');
   else if(p.items.some(it=>!cleanString(it.text)||!cleanString(it.value)||typeof it.selected!=='boolean'||typeof it.disabled!=='boolean'))fail('Native option items and boolean flags required');
  }
  if(id==='form-hidden'&&(p.name!=='fixtureMarker'||p.value!=='offline-example'))fail('Only known non-sensitive fixture marker allowed');
  if(id==='form-button'&&p.type!=='button')fail('Explicit non-submit fixture button required');
 }
 if(seenTypes.size!==4)fail('Fixture must cover all four child contracts');
 return issues;
}
