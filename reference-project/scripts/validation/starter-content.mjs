// SF4.1–3 : Reference Project Starter source. Le routing, le rendu final
// et la résolution XF native restent à tester dans AEM (#6).
const v=(n,k)=>n?.properties[k]?.value;
const text=s=>typeof s==='string'&&s.trim().length>0;
const within=(p,root)=>typeof p==='string'&&(p===root||p.startsWith(root+'/'));
const manifest='manifests/site-foundation.json';
const pageType='core/wcm/components/page/v3/page';
const xfPage='cq/experience-fragments/components/xfpage';
const xfParent='cq/experience-fragments/components/experiencefragment';
const aboutSlug={en:'about',fr:'a-propos'};
export function validateStarterContent(site,nodes,types,add){
 const id=site.identity.templateId, tenant='/content/'+id, xf='/content/experience-fragments/'+id, dam='/content/dam/'+id;
 const wcm='/conf/'+id+'/settings/wcm/templates/';
 const get=path=>nodes.get(path), value=(path,key)=>v(get(path),key), rt=path=>value(path,'sling:resourceType');
 const check=(ok,rule,path,msg)=>{if(!ok)add(rule,get(path)?.source??manifest,msg+' ('+path+')')};
 const page=(path,template,resourceType=pageType)=>get(path)?.primaryType==='cq:Page'&&get(path+'/jcr:content')?.primaryType==='cq:PageContent'&&rt(path+'/jcr:content')===resourceType&&value(path+'/jcr:content','cq:template')===template;
 const c=(p,id)=>rt(p)===types.get(id);
 const rich=p=>text(value(p,'text'))&&value(p,'textIsRich')===true;
 const main=path=>path+'/jcr:content/root/main';
 const visible=path=>value(path+'/jcr:content','hideInNav')!==true&&!value(path+'/jcr:content','cq:redirectTarget');
 const pageContent='SF-L2-CONTENT-002', localeRule='SF-L2-CONTENT-001', xfRule='SF-L2-CONTENT-003', graphRule='SF-L2-CONTENT-004';
 const locales=site.localization.languages;
 check(page(tenant,wcm+'home-page')&&value(tenant+'/jcr:content','cq:redirectTarget')===tenant+'/'+site.localization.defaultLanguage,localeRule,tenant,'Tenant root must redirect to configured default language');
 const localizedCopy=new Map();
 const remember=(key,value)=>{if(!localizedCopy.has(key))localizedCopy.set(key,[]);localizedCopy.get(key).push(value)};
 for(const lang of locales){
  const lr=tenant+'/'+lang.id, home=lr+'/'+lang.homeSlug, about=lr+'/'+aboutSlug[lang.id], lxf=xf+'/'+lang.id;
  check(page(lr,wcm+'home-page')&&value(lr+'/jcr:content','jcr:language')===lang.locale&&value(lr+'/jcr:content','cq:redirectTarget')===home,localeRule,lr,'Language root is a localized cq:Page redirecting to separate Home');
  check(home!==lr&&page(home,wcm+'home-page')&&visible(home),pageContent,home,'Expected visible authored Home using home-page');
  const hm=main(home), hero=hm+'/hero', action=hero+'/actions/item0', section=hm+'/section';
  const header=lxf+'/header/master/jcr:content/root', footer=lxf+'/footer/master/jcr:content/root';
  check(c(header+'/identity','title')&&text(value(header+'/identity','jcr:title'))&&value(header+'/identity','linkURL')===home,localeRule,header,'Header identity links to local Home');
  check(c(footer+'/identity','text')&&rich(footer+'/identity')&&c(footer+'/copyright','text')&&rich(footer+'/copyright')&&String(value(footer+'/copyright','text')??'').includes('©'),xfRule,footer,'Localized editable Footer identity and copyright');
  remember('header identity',value(header+'/identity','jcr:title'));
  remember('footer identity',value(footer+'/identity','text'));
  remember('footer copyright',value(footer+'/copyright','text'));
  // Shell referenced from template structure, never copied into authored page.
  const verifyPage=(p,template)=>{
   const meta=p+'/jcr:content', root=meta+'/root', m=main(p);
   check(page(p,wcm+template)&&visible(p)&&text(value(meta,'jcr:title'))&&text(value(meta,'jcr:description')),pageContent,p,'Expected authored page and localized SEO description');
   check(c(root,'container')&&value(root,'layout')==='simple'&&c(m,'container')&&value(m,'layout')==='responsiveGrid'&&value(m,'id')==='main-content'&&value(m,'roleAttribute')==='main'&&!get(root+'/header')&&!get(root+'/footer'),pageContent,p,'Authored main anatomy, no duplicated structural XF');
   const h1=[...nodes].filter(([np])=>within(np,m)).filter(([np])=>c(np,'title')&&value(np,'type')==='h1'||c(np,'teaser')&&value(np,'titleType')==='h1');
   check(h1.length===1,pageContent,p,'Exactly one authored H1 within main');
   remember(template+' description',value(meta,'jcr:description'));
  };
  verifyPage(home,'home-page');
  if(site.contentProfile==='starter'){
   check(!!aboutSlug[lang.id]&&about!==home,pageContent,lr,'Expected localized About slug (Reference Project EN/FR)');
   verifyPage(about,'content-page');
   check(c(hero,'teaser')&&value(hero,'titleType')==='h1'&&text(value(hero,'jcr:title'))&&text(value(hero,'jcr:description'))&&Array.isArray(value(hero,'cq:styleIds'))&&value(hero,'cq:styleIds').includes('100070001')&&value(hero,'fileReference')===dam+'/images/shared/hero.jpg'&&value(hero,'actionsEnabled')===true,pageContent,hero,'Starter Featured Teaser, authored H1, image and CTA');
   check(value(action,'link')===about&&text(value(action,'text')),localeRule,action,'Hero CTA must point to existing About in same language');
   check(c(hm+'/title','title')&&value(hm+'/title','type')==='h2'&&text(value(hm+'/title','jcr:title'))&&c(hm+'/intro','text')&&rich(hm+'/intro'),pageContent,hm,'Localized introduction Title H2 and Text');
   check(c(section,'container')&&value(section,'layout')==='responsiveGrid',pageContent,section,'Starter editorial Responsive Container');
   for(const name of ['teaser-one','teaser-two']){const p=section+'/'+name;check(c(p,'teaser')&&text(value(p,'jcr:title'))&&text(value(p,'jcr:description'))&&value(p,'titleType')==='h2',pageContent,p,'Two authored editorial Teasers')}
   const image=section+'/image';
   check(c(image,'image')&&value(image,'fileReference')===dam+'/images/shared/editorial.jpg'&&text(value(image,'alt')),pageContent,image,'Existing localized illustrative Image preserved');
   check(text(value(hero,'alt'))&&value(hero,'altValueFromDAM')===false&&value(image,'altValueFromDAM')===false,pageContent,hero,'Authored context-specific alt');
   remember('hero alt',value(hero,'alt'));remember('editorial image alt',value(image,'alt'));
   remember('hero title',value(hero,'jcr:title'));remember('home intro',value(hm+'/intro','text'));
   const am=main(about),bc=am+'/breadcrumb',at=am+'/title',as=am+'/shared',folder=lxf+'/shared',parent=folder+'/example',variation=parent+'/master',vr=variation+'/jcr:content/root';
   check(c(bc,'breadcrumb')&&value(bc,'startLevel')===2&&value(bc,'showHidden')===false&&value(bc,'hideCurrent')===false&&value(bc,'disableShadowing')===false,pageContent,bc,'Breadcrumb uses language-level native properties; current visible');
   check(c(at,'title')&&value(at,'type')==='h1'&&text(value(at,'jcr:title'))&&c(am+'/intro','text')&&rich(am+'/intro'),pageContent,am,'About localized H1 and Text');
   check(c(as,'experience-fragment')&&value(as,'fragmentVariationPath')===variation,localeRule,as,'Explicit localized Shared XF variation, not a parent or fallback');
   check(get(folder)?.primaryType==='sling:OrderedFolder'&&page(parent,'/libs/cq/experience-fragments/components/experiencefragment/template',xfParent)&&text(value(parent+'/jcr:content','jcr:title')),xfRule,parent,'Native XF example parent and language-local folder');
   check(page(variation,wcm+'experience-fragments-content',xfPage)&&value(variation+'/jcr:content','cq:xfMasterVariation')===true&&value(variation+'/jcr:content','cq:xfVariantType')==='web'&&Array.isArray(value(variation+'/jcr:content','cq:tags'))&&value(variation+'/jcr:content','cq:tags').includes('experience-fragments:variation/web')&&c(vr,'container')&&value(vr,'layout')==='responsiveGrid'&&!value(vr,'roleAttribute'),xfRule,variation,'Generic web master, editable content root, no shell landmark');
   check(c(vr+'/title','title')&&text(value(vr+'/title','jcr:title'))&&value(vr+'/title','type')==='h2'&&c(vr+'/text','text')&&rich(vr+'/text'),xfRule,variation,'Reusable content Title H2 and Text');
   remember('hero CTA',value(action,'text'));remember('about heading',value(at,'jcr:title'));remember('about intro',value(am+'/intro','text'));remember('shared XF heading',value(vr+'/title','jcr:title'));remember('shared XF body',value(vr+'/text','text'));
  }
 }
 // Localized source must not regress into duplicate English/FR copy.
 if(locales.length>1){
  for(const [label,arr] of localizedCopy){
   check(arr.every(text)&&new Set(arr).size===arr.length,localeRule,tenant,'Distinct localized '+label);
  }
 }
 // Graph over actual declared XF variation pages; no simulated localization
 // or runtime recursion. Explicit local target resolution is also checked by
 // the shared reusable-component contract.
 const variations=[...nodes].filter(([p,n])=>within(p,xf)&&n.primaryType==='cq:Page'&&rt(p+'/jcr:content')===xfPage).map(([p])=>p);
 const graph=new Map(variations.map(p=>[p,[]]));
 for(const [p,n] of nodes){
  if(v(n,'sling:resourceType')!==types.get('experience-fragment'))continue;
  const owner=variations.find(variation=>within(p,variation+'/jcr:content'));
  if(!owner)continue;
  const target=v(n,'fragmentVariationPath');
  if(!text(target))continue;
  check(!/\/(header|footer)\/master$/.test(target),graphRule,p,'Do not nest structural Header/Footer XFs in other fragments');
  check(target.split('/')[4]===owner.split('/')[4],graphRule,p,'Nested XF must stay in the same language');
  if(graph.has(target))graph.get(owner).push(target);
 }
 const active=new Set(),done=new Set();
 function visit(p){
  if(active.has(p)){check(false,graphRule,p,'Circular explicit XF reference');return}
  if(done.has(p))return;
  active.add(p);
  for(const target of graph.get(p))visit(target);
  active.delete(p);done.add(p);
 }
 for(const p of variations)visit(p);
}
