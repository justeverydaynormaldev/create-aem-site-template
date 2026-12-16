// SF4.6 — source éditable AEM et contrat de sélection de distribution.
// Pas de génération, de rendu AEM, de contrôle ACL ni de publication ici.
import { authoringContexts } from './authoring-governance.mjs';
const manifest='manifests/site-foundation.json';
const componentManifest='manifests/component-catalog.json';
const v=(n,k)=>n?.properties[k]?.value;
const usable=x=>typeof x==='string'&&x.trim().length>0;
const within=(p,r)=>p===r||p.startsWith(r+'/');
const setEqual=(a,b)=>a.length===b.length&&new Set(a).size===a.length&&b.every(x=>a.includes(x));
const conditional=new Set(['embed','pdf-viewer','table-of-contents','form-container','form-text','form-options','form-hidden','form-button']);
const pageInventory=new Map([
 ['.','content-page'],['foundations','content-page'],['content-media','content-page'],
 ['interactive','content-page'],['reusable-content','content-page'],['navigation','content-page'],
 ['forms','content-page'],['compositions','content-page'],['templates','content-page'],
 ['templates/article','article-page'],['templates/landing','landing-page'],['templates/blank','blank-page']
]);
const requiredScenarios=['teaser.default','teaser.featured','teaser.supporting','teaser.without-image','teaser.long-content','teaser.multiple-instances','teaser.context-variations','content-fragment.master','content-fragment-list.localized-query','list.empty','container.empty','accordion.multiple-expansion','tabs.default'];
const requiredCompositions=['hero','grid','editorial','faq','tabs','gallery','structured-content','download-pdf','xf','forms-no-collection'].map(x=>'composition.'+x);

// Le Reference Project contient les fixtures source même si l'option de
// distribution est false. Les distributions sélectionnées doivent refléter
// strictement l'option. #8 utilisera ce contrat avant toute génération.
export function showcaseSelection(site){
 if(site.includeShowcase&&site.contentProfile!=='starter')throw new Error('Essential + Showcase is unsupported in MVP; select Starter or set includeShowcase=false');
 if(site.showcase.contentMode==='reference-source'){
  if(site.contentProfile!=='starter'||site.includeShowcase)throw new Error('Reference source must be Starter with default distribution option includeShowcase=false');
  return true;
 }
 if(site.showcase.contentMode!=='distribution')throw new Error('Unknown Showcase content mode');
 return site.includeShowcase===true;
}
export function validateShowcase(site,nodes,components,styles,add){
 const id=site.identity.templateId,tenant='/content/'+id,conf='/conf/'+id+'/settings/wcm/templates/',xf='/content/experience-fragments/'+id;
 const get=p=>nodes.get(p),val=(p,k)=>v(get(p),k),rt=p=>val(p,'sling:resourceType');
 const rule=(family,p,msg)=>add('SF-L2-SHOWCASE-00'+family,get(p)?.source??manifest,msg+' ('+p+')');
 const check=(ok,f,p,msg)=>{if(!ok)rule(f,p,msg)};
 let included;
 try{included=showcaseSelection(site)}catch(e){rule(1,manifest,e.message);return}
 const byType=new Map(components.items.map(c=>[c.native.resourceType,c.identity.id]));
 const types=new Map(components.items.map(c=>[c.identity.id,c.native.resourceType]));
 const records=site.showcase.pages,paths=records.map(x=>x.path);
 check(setEqual(paths,[...pageInventory.keys()])&&records.every(x=>pageInventory.get(x.path)===x.templateId),1,manifest,'Showcase page inventory and template assignments');
 const scenarios=new Map();
 for(const c of components.items){
  const cid=c.identity.id;
  const entries=c.showcaseScenarios??[];
  check(entries.length>0,2,componentManifest,'Missing scenario for '+cid);
  for(const s of entries){
   check(s.id.startsWith(cid+'.')&&!scenarios.has(s.id),2,componentManifest,'Scenario identity must be unique and owned by '+cid+': '+s.id);
   scenarios.set(s.id,{...s,cid});
   check(pageInventory.has(s.page)&&s.mode===(conditional.has(cid)?'conditional':'native'),2,componentManifest,'Invalid page or readiness mode for '+s.id);
   check((s.requiresMultilingual===true)===(cid==='language-navigation'),2,componentManifest,'Only Language Navigation is multilingual-only');
   if(s.mode==='conditional'){
    check(setEqual(s.prerequisiteRefs??[],(c.prerequisites??[]).map(p=>p.id))&&!!s.prerequisiteRefs?.length,2,componentManifest,'Conditional scenario must reference existing prerequisites: '+s.id);
   }else check(!s.prerequisiteRefs,2,componentManifest,'Native scenario must not claim conditional prerequisite coverage: '+s.id);
  }
 }
 for(const s of requiredScenarios)check(scenarios.has(s),2,componentManifest,'Missing approved risk scenario: '+s);
 check(setEqual(site.showcase.transversalScenarios.map(s=>s.id),requiredCompositions),2,manifest,'Composition inventory mismatch');
 for(const s of site.showcase.transversalScenarios)check(s.scenarioRefs.every(id=>scenarios.has(id)),2,manifest,'Unresolved composition scenario: '+s.id);
 const templates=site.showcase.templateExamples;
 check(setEqual(templates.map(x=>x.templateId),site.templates.map(x=>x.id)),2,manifest,'All nine templates must be represented');
 const roots=site.localization.languages.map(l=>tenant+'/'+l.id+'/showcase');
 const inShowcase=p=>roots.some(r=>within(p,r));
 // A selected distribution must not retain a subtree, including children
 // without cq:Page parents. No ordinary content may depend on Showcase.
 for(const [p,n] of nodes){
  if(p.startsWith(tenant+'/')&&p.split('/')[4]==='showcase'&&!inShowcase(p))rule(1,p,'Unexpected language Showcase');
  if(inShowcase(p)){
   if(!included)rule(1,p,'Showcase must be absent from excluded distribution');
   continue;
  }
  for(const k of ['link','linkURL','cq:redirectTarget','parentPage','navigationRoot']){
   const target=v(n,k);
   if(typeof target==='string'&&inShowcase(target))rule(3,p,'Ordinary content must not reference Showcase: '+k);
  }
 }
 if(!included)return;
 const seenStyles=new Set();
 const byStyle=new Map(styles.items.map(s=>[s.id,s.styleId]));
 const selectedStyles={
  'container.highlight-constrained':['container.highlight','container.constrained'],
  'container.supporting-full-width':['container.supporting','container.full-width']
 };
 for(const lang of site.localization.languages){
  const local=tenant+'/'+lang.id,root=local+'/showcase';
  const resolvePage=rel=>rel==='.'?root:root+'/'+rel;
  const actual=[...nodes].filter(([p,n])=>within(p,root)&&n.primaryType==='cq:Page').map(([p])=>p===root?'.':p.slice(root.length+1));
  check(setEqual(actual,[...pageInventory.keys()]),1,root,'Actual Showcase page inventory must match declared paths');
  for(const [rel,tid] of pageInventory){
   const p=resolvePage(rel),meta=p+'/jcr:content',r=meta+'/root',main=r+'/main',m=get(meta);
   check(get(p)?.primaryType==='cq:Page'&&m?.primaryType==='cq:PageContent'&&rt(meta)===types.get('page')&&val(meta,'cq:template')===conf+tid,1,p,'Native editable page and matching template required');
   check(m?.properties.hideInNav?.type==='Boolean'&&val(meta,'hideInNav')===true&&m?.properties['cq:robotsTags']?.multi===true&&val(meta,'cq:robotsTags')?.includes('noindex')&&!val(meta,'cq:redirectTarget')&&usable(val(meta,'jcr:title'))&&usable(val(meta,'jcr:description')),1,p,'Hide in navigation, noindex and editable localized metadata required');
   check(rt(r)===types.get('container')&&val(r,'layout')==='simple'&&setEqual(get(r)?.inlineChildren??[],['main'])&&rt(main)===types.get('container')&&val(main,'layout')==='responsiveGrid'&&val(main,'id')==='main-content'&&val(main,'roleAttribute')==='main',1,p,'Authored main only; structural shell comes from template');
   const children=[...nodes].filter(([path])=>within(path,main));
   const h1=children.filter(([path])=>(rt(path)===types.get('title')&&val(path,'type')==='h1')||(rt(path)===types.get('teaser')&&val(path,'titleType')==='h1'));
   check(h1.length===1,1,p,'Exactly one authored H1');
   // Validate authored direct children with approved contextual allowlists.
   function descend(parent,ctx){
    for(const name of get(parent)?.inlineChildren??[]){
     const child=parent+'/'+name,cid=byType.get(rt(child));
     if(!cid){rule(3,child,'Non-native child in authored context');continue}
     check(authoringContexts[ctx].includes(cid),3,child,'Component outside authoring context '+ctx);
     if(cid==='container')descend(child,'container');
     else if(['accordion','tabs','carousel'].includes(cid))descend(child,'panel');
    }
   }
   descend(main,tid==='article-page'?'article':'main');
   for(const [path,n] of children){
    for(const sid of v(n,'cq:styleIds')??[])seenStyles.add(sid);
    for(const k of ['link','linkURL','cq:redirectTarget','parentPage']){
     const target=v(n,k);
     if(target!==undefined)check(typeof target==='string'&&within(target,local)&&get(target)?.primaryType==='cq:Page',3,path,'Showcase page link must resolve in same language: '+k);
    }
    if(rt(path)===types.get('download'))check(val(path,'fileReference')==='/content/dam/'+id+'/documents/'+lang.id+'/sample.pdf',3,path,'Download must use local language sample PDF');
    if(rt(path)===types.get('experience-fragment'))check(val(path,'fragmentVariationPath')===xf+'/'+lang.id+'/shared/example/master',3,path,'Showcase must use explicit local Shared XF');
    if(rt(path)===types.get('navigation'))check(val(path,'navigationRoot')===local,3,path,'Explicit local language navigation root');
   }
   for(const [path,n] of nodes)if(within(path,p+'/jcr:content')){
    check(!Object.keys(n.properties).some(k=>/^cq:(lastReplicat|replication|lastPublished)/i.test(k)),1,path,'No replication/publication state in source');
   }
  }
  const indexItems=get(root+'/jcr:content/root/main/sections/static')?.inlineChildren??[];
  const links=indexItems.map(n=>val(root+'/jcr:content/root/main/sections/static/'+n,'linkURL'));
  check(setEqual(links,[...pageInventory.keys()].filter(x=>x!=='.'&&!x.includes('/')).map(resolvePage)),3,root,'Index links exactly to all Showcase families');
  for(const s of scenarios.values()){
   const p=resolvePage(s.page)+'/'+s.node;
   if(s.requiresMultilingual&&site.localization.languages.length===1){check(!get(p),2,p,'Language switcher not provisioned in unilingual selection');continue}
   check(!!get(p)&&rt(p)===types.get(s.mode==='conditional'?'text':s.cid),2,p,'Scenario must resolve to expected native component or conditional instruction: '+s.id);
   if(s.mode==='conditional'){
    check(usable(val(p,'text'))&&val(p,'textIsRich')===true,2,p,'Conditional instructions must be visible native Text, no live integration');
    continue;
   }
   const intents=selectedStyles[s.id]??(byStyle.has(s.id)?[s.id]:[]);
   if(intents.length)check(setEqual(val(p,'cq:styleIds')??[],intents.map(i=>byStyle.get(i))),4,p,'Scenario style selection must match logical intent: '+s.id);
   if(s.id==='teaser.without-image')check(!val(p,'fileReference')&&val(p,'actionsEnabled')===false,4,p,'Text-only Teaser without image/actions');
   if(s.id==='teaser.long-content')check(String(val(p,'jcr:title')??'').length>=65&&usable(val(p,'jcr:description')),4,p,'Long Teaser fixture');
   if(s.id==='teaser.hero')check(val(p,'disableLazyLoading')===true&&val(p,'fileReference')&&val(p,'actionsEnabled')===true,4,p,'Hero uses eager local image and CTA');
   if(s.id==='image.decorative')check(val(p,'isDecorative')===true&&val(p,'alt')==='',4,p,'Decorative Image has no authored alt text');
   if(s.id==='image.default'||s.id==='image.immersive')check(usable(val(p,'fileReference'))&&usable(val(p,'alt'))&&val(p,'isDecorative')===false,4,p,'Informative Image must have local asset and alt');
   if(s.id==='container.empty')check(!get(p)?.inlineChildren?.length,4,p,'Empty Container example must be empty');
   if(s.id==='list.empty')check(val(p,'listFrom')==='static'&&!get(p+'/static')?.inlineChildren?.length,4,p,'Empty static List example must be empty');
   if(s.id==='content-fragment.master')check(val(p,'fragmentPath')==='/content/dam/'+id+'/fragments/'+lang.id+'/examples/create',3,p,'CF scenario must select localized Create');
   if(s.id==='content-fragment-list.localized-query')check(val(p,'modelPath')==='/conf/'+id+'/settings/dam/cfm/models/content-item'&&val(p,'parentPath')==='/content/dam/'+id+'/fragments/'+lang.id+'/examples',3,p,'CF List scenario must explicitly select local model and folder');
   if(s.cid==='accordion'||s.cid==='tabs'||s.cid==='carousel'){
    check((get(p)?.inlineChildren??[]).length>=2&&get(p).inlineChildren.every(n=>usable(val(p+'/'+n,'jcr:title'))),4,p,'Panel examples require two or more named native items');
    if(s.cid==='carousel')check(val(p,'autoplay')===false&&val(p,'autopauseDisabled')===false&&usable(val(p,'accessibilityLabel'))&&usable(val(p,'accessibilityPrevious'))&&usable(val(p,'accessibilityNext')),4,p,'Gallery must not autoplay and must have localized controls');
   }
  }
  for(const e of templates){
   const prefix=e.scope==='xf'?xf+'/'+lang.id:local;
   const p=prefix+'/'+(e.path==='$home'?lang.homeSlug:e.path);
   check(get(p)?.primaryType==='cq:Page'&&val(p+'/jcr:content','cq:template')===conf+e.templateId,2,p,'Template example must resolve to a page/variation with expected template');
  }
 }
 check(setEqual([...seenStyles],styles.items.map(s=>s.styleId)),4,manifest,'All declared style intents must be demonstrated in actual Showcase source');
 // Les titres et descriptions des fixtures doivent rester localisés.
 if(roots.length>1)for(const p of paths){
  const meta=roots.map(r=>(p==='.'?r:r+'/'+p)+'/jcr:content');
  for(const k of ['jcr:title','jcr:description'])check(new Set(meta.map(m=>val(m,k))).size===meta.length,1,manifest,'Distinct localized '+k+' for '+p);
 }
}
