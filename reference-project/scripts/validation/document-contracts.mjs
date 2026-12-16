// SF3.2/3.3 : contrôles de baseline, pas une frontière de sécurité AEM.
// Aucun service tiers n'est provisionné; les vérifications runtime restent #6.
const value=(n,k)=>n?.properties[k]?.value;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const pdfLib='core.wcm.components.pdfviewer.v1';
const pdfConfig='com.adobe.cq.wcm.core.components.internal.services.pdfviewer.PdfViewerCaConfig';
const policyProperties={
 download:[
  ['upload','allowUpload',false,'Boolean',false],
  ['heading','titleType','h3','Undefined',false],
  ['display-size','displaySize',true,'Boolean',false],
  ['display-format','displayFormat',true,'Boolean',false],
  ['display-filename','displayFilename',true,'Boolean',false]
 ],
 embed:[
  ['url-disabled','urlDisabled',true,'Boolean',false],
  ['embeddables-disabled','embeddablesDisabled',true,'Boolean',false],
  ['html-disabled','htmlDisabled',true,'Boolean',false],
  ['allowed-embeddables','allowedEmbeddables',[],'String',true]
 ]
};
export function validateDocumentContracts(nodes,components,policies,add){
 const byId=new Map(components.items.map(c=>[c.identity.id,c]));
 const cfg=(id,key)=>byId.get(id)?.configuration?.find(c=>c.id===id+'.'+key);
 const def=id=>policies.items.find(p=>p.id===id+'.default')?.path;
 const check=(ok,id,path,message)=>{if(!ok)add('SF-L2-COMPONENT-007',nodes.get(path)?.source??'manifests/component-catalog.json',id+': '+message+' ('+path+')')};
 for(const [id,rows] of Object.entries(policyProperties)){
  const path=def(id);
  for(const [key,property,expected,type,multi] of rows){
   const p=nodes.get(path)?.properties[property], c=cfg(id,key);
   check(p&&p.type===type&&p.multi===multi&&equal(p.value,expected)&&c?.mechanism==='policy'&&c.property===property&&equal(c.expected,expected)&&c.state==='implemented',id,path,'Policy mismatch: '+property);
  }
 }
 const manifest='manifests/component-catalog.json';
 for(const [id,selector] of [['download','.cmp-download'],['embed','.cmp-embed'],['pdf-viewer','.cmp-pdfviewer']]){
  check(byId.get(id)?.theme?.rootSelector===selector,id,manifest,'Native root selector mismatch');
  check(byId.get(id)?.theme?.styleRefs?.length===0,id,manifest,'No artificial style intent in SF2.3');
 }
 check(cfg('download','inline')?.expected===false&&cfg('download','inline')?.mechanism==='native-default','download',manifest,'Native attachment default mismatch');
 check(cfg('download','delivery')?.expected==='coredownload','download',manifest,'Native download delivery mismatch');
 check(byId.get('download')?.readiness==='out-of-the-box-candidate','download',manifest,'Readiness is candidate, not runtime certification');
 check(byId.get('embed')?.readiness==='site-configured'&&cfg('embed','provider')?.expected==='opt-in'&&cfg('embed','provider')?.state==='deferred','embed',manifest,'External integrations must remain opt-in');
 check(cfg('embed','security-boundary')?.expected==='not-an-ACL','embed',manifest,'Do not claim policy is an ACL');
 check(byId.get('pdf-viewer')?.readiness==='external-service'&&byId.get('pdf-viewer')?.validation.state==='specified','pdf-viewer',manifest,'PDF Viewer service not provisioned');
 check(!policies.items.some(p=>p.componentId==='pdf-viewer')&&cfg('pdf-viewer','policy')?.state==='not-applicable','pdf-viewer',manifest,'No synthetic design policy');
 check(cfg('pdf-viewer','caconfig')?.expected===pdfConfig&&cfg('pdf-viewer','caconfig')?.state==='deferred'&&cfg('pdf-viewer','client-id')?.expected==='site-supplied'&&cfg('pdf-viewer','client-id')?.state==='deferred','pdf-viewer',manifest,'CAConfig must be explicit site opt-in');
 check(cfg('pdf-viewer','analytics')?.expected===''&&cfg('pdf-viewer','sdk')?.state==='deferred','pdf-viewer',manifest,'No default analytics or external SDK activation');
 check(cfg('pdf-viewer','clientlib')?.expected===pdfLib&&byId.get('pdf-viewer')?.dependencies?.some(d=>d.kind==='clientlib'&&d.id===pdfLib&&d.activation==='policy'),'pdf-viewer',manifest,'Native local clientlib contract missing');
 for(const p of policies.items.filter(p=>p.componentId==='page')){
  const libs=value(nodes.get(p.path),'clientlibs');
  check(Array.isArray(libs)&&libs.filter(l=>l===pdfLib).length===1,'pdf-viewer',p.path,'Local PDF Viewer clientlib must appear once');
 }
 for(const [path,n] of nodes){
  const rt=value(n,'sling:resourceType');
  // Aucun service actif ni exemple avec payload dans ce Reference Project.
  // Les scénarios Showcase conditionnels seront gouvernés en Phase 06.
  if(path.split('/').at(-1)===pdfConfig)
   check(false,'pdf-viewer',path,'PDF Viewer CAConfig must not be provisioned in baseline');
  if(rt===byId.get('embed')?.native.resourceType)
   check(false,'embed',path,'No Embed instance provisioned in baseline');
  if(rt===byId.get('pdf-viewer')?.native.resourceType)
   check(false,'pdf-viewer',path,'No PDF Viewer instance provisioned in baseline');
  if(rt===byId.get('download')?.native.resourceType){
   check(!nodes.has(path+'/file')&&value(n,'fileName')===undefined,'download',path,'Direct file upload outside DAM is not supported by baseline');
   for(const key of ['inline','titleFromAsset','descriptionFromAsset']){
    const prop=n.properties[key];
    if(prop)check(prop.type==='Boolean'&&!prop.multi,'download',path,'Expected scalar Boolean: '+key);
   }
   const reference=value(n,'fileReference');
   if(reference!==undefined)check(typeof reference==='string'&&nodes.get(reference)?.primaryType==='dam:Asset','download',path,'Download must reference native DAM asset');
  }
 }
}
