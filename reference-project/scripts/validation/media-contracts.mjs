// SF3.3 : vérifier les sources, sans simuler la résolution des policies AEM.
const value=(n,k)=>n?.properties[k]?.value;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const widths=['320','480','640','960','1280','1600','1920','2560'];
const headings=['h1','h2','h3','h4','h5','h6'];
const imageClientlib='core.wcm.components.image.v3';
const mediaProperties=[
 ['widths','allowedRenditionWidths',widths,'Undefined',true],
 ['quality','jpegQuality',82,'Long',false],
 ['asset-delivery','enableAssetDelivery',true,'Boolean',false],
 ['dynamic-media','enableDmFeatures',false,'Boolean',false],
 ['lazy','disableLazyLoading',false,'Boolean',false],
 ['decorative','isDecorative',false,'Boolean',false],
 ['alt-local','altValueFromDAM',false,'Boolean',false]
];
export function validateMediaContracts(site,nodes,components,policies,add){
 const byId=new Map(components.items.map(c=>[c.identity.id,c]));
 const cfg=(id,key)=>byId.get(id)?.configuration?.find(x=>x.id===id+'.'+key);
 const def=id=>policies.items.find(p=>p.id===id+'.default')?.path;
 const check=(ok,id,path,msg)=>{if(!ok)add('SF-L2-COMPONENT-006',nodes.get(path)?.source??'manifests/component-catalog.json',id+': '+msg+' ('+path+')')};
 function policyProps(id,path,rows){
  for(const [key,property,expected,type,multi] of rows){
   const p=nodes.get(path)?.properties[property], c=cfg(id,key);
   check(p&&p.type===type&&p.multi===multi&&equal(p.value,expected)&&c?.mechanism==='policy'&&c.property===property&&equal(c.expected,expected)&&c.state==='implemented',id,path,'Policy mismatch: '+property);
  }
 }
 for(const id of ['image','teaser']){
  const path=def(id);
  policyProps(id,path,mediaProperties);
  check(byId.get(id)?.theme?.rootSelector==='.cmp-'+id,id,path,'Native root selector mismatch');
  check(cfg(id,'delivery-fallback')?.expected==='AdaptiveImageServlet'&&cfg(id,'delivery-fallback')?.mechanism==='native-default',id,path,'Native delivery fallback missing');
  check(byId.get(id)?.dependencies?.some(d=>d.kind==='clientlib'&&d.id===imageClientlib&&d.activation==='policy'),id,path,'Shared native Image clientlib missing');
 }
 const teaser=def('teaser');
 policyProps('teaser',teaser,[
  ['heading','titleType','h2','Undefined',false],
  ['allowed-headings','allowedHeadingElements',headings,'Undefined',true],
  ['show-heading','showTitleType',true,'Boolean',false]
 ]);
 for(const name of ['actionsDisabled','pretitleHidden','titleHidden','descriptionHidden'])
  check(value(nodes.get(teaser),name)===undefined||value(nodes.get(teaser),name)===false,'teaser',teaser,'Native element disabled: '+name);
 check(cfg('teaser','image-delegate')?.expected===byId.get('image')?.native.resourceType&&cfg('teaser','image-delegate')?.mechanism==='native-default'&&value(nodes.get(teaser),'imageDelegate')===undefined,'teaser',teaser,'Use native Image delegate, not a synthetic policy');
 check(byId.get('teaser')?.dependencies?.some(d=>d.kind==='component'&&d.id==='image'&&d.activation==='native'),'teaser',teaser,'Image delegation dependency missing');
 check(cfg('image','remote')?.expected==='opt-in'&&cfg('image','remote')?.mechanism==='platform'&&cfg('image','remote')?.state==='deferred','image',def('image'),'Remote assets must remain platform opt-in');
 check(cfg('image','crop')?.state==='deferred','image',def('image'),'Native crop authoring is not certified offline');
 for(const p of policies.items.filter(p=>p.componentId==='page')){
  const libs=value(nodes.get(p.path),'clientlibs');
  check(Array.isArray(libs)&&libs.filter(l=>l===imageClientlib).length===1&&!libs.some(l=>/\.(editor|design)(\.|$)/.test(l)),'image',p.path,'Native site clientlib must appear once; editor categories not published');
 }
 // Hero : uniquement les squelettes et Home localisées de la baseline.
 const heroes=[
  ...site.templates.filter(t=>['home-page','landing-page'].includes(t.id)).map(t=>t.path+'/initial/jcr:content/root/main/hero'),
  ...site.localization.languages.map(l=>'/content/'+site.identity.templateId+'/'+l.id+'/'+l.homeSlug+'/jcr:content/root/main/hero')
 ];
 for(const path of heroes){
  const n=nodes.get(path), e=n?.properties.disableLazyLoading;
  check(value(n,'sling:resourceType')===byId.get('teaser')?.native.resourceType&&value(n,'titleType')==='h1'&&cfg('teaser','hero-heading')?.expected==='h1'&&cfg('teaser','hero-heading')?.mechanism==='initial-content','teaser',path,'Hero must preserve semantic H1');
  check(e?.type==='Boolean'&&!e.multi&&e.value===true&&cfg('teaser','hero-eager')?.expected===true&&cfg('teaser','hero-eager')?.mechanism==='initial-content','teaser',path,'Hero lazy-loading override must be targeted and typed');
 }
 for(const [path,n] of nodes){
  const rt=value(n,'sling:resourceType');
  const id=['image','teaser'].find(id=>rt===byId.get(id)?.native.resourceType);
  if(!id)continue;
  for(const key of ['isDecorative','altValueFromDAM','altValueFromPageImage','imageFromPageImage','disableLazyLoading',...(id==='teaser'?['titleFromPage','descriptionFromPage','actionsEnabled']:[])]){
   const p=n.properties[key];
   if(p)check(p.type==='Boolean'&&!p.multi,id,path,'Expected scalar Boolean instance property: '+key);
  }
  if(id==='teaser'){
   const heading=value(n,'titleType');
   if(heading!==undefined)check(headings.includes(heading),id,path,'Unsupported heading');
   const actions=nodes.get(path+'/actions');
   if(actions)for(const name of actions.inlineChildren){
    const item=nodes.get(path+'/actions/'+name),link=value(item,'link'),label=value(item,'text');
    check(typeof link==='string'&&link.trim()&&typeof label==='string'&&label.trim(),id,path+'/actions/'+name,'CTA requires native link and nonempty label');
   }
  }
 }
}
