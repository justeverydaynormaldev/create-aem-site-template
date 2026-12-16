import { authoringContexts } from './authoring-governance.mjs';
// Contrat commun aux 27 candidats SF3.1. Phase 05 : complétude et readiness,
// sans certification de disponibilité ou fonctionnement runtime.
const value=(n,k)=>n?.properties[k]?.value;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const setEqual=(a,b)=>Array.isArray(a)&&a.length===b.length&&new Set(a).size===a.length&&b.every(x=>a.includes(x));
const completeFields=['policyRefs','authoringContexts','theme','dependencies','configuration','prerequisites'];
export function validateComponentContracts(site,nodes,components,policies,styles,add){
 const byId=new Map(components.items.map(c=>[c.identity.id,c]));
 const stylesById=new Map(styles.items.map(s=>[s.id,s]));
 const fail=(rule,id,message)=>add(rule,'manifests/component-catalog.json',id+': '+message);
 for(const id of ['page','container','title','text','button','separator','image','teaser','download','embed','pdf-viewer','accordion','tabs','carousel','experience-fragment','content-fragment','content-fragment-list','list','navigation','language-navigation','breadcrumb','table-of-contents','form-container','form-text','form-options','form-hidden','form-button'])if(!byId.has(id)||!completeFields.every(k=>byId.get(id)[k]!==undefined))fail('SF-L2-COMPONENT-001',id,'Delivered component contract incomplete');
 const included=['page','container','title','text','image','button','teaser','separator','download','embed','pdf-viewer','accordion','tabs','carousel','experience-fragment','content-fragment','content-fragment-list','list','navigation','language-navigation','breadcrumb','table-of-contents','form-container','form-text','form-options','form-hidden','form-button'];
 const configured=new Set(['embed','table-of-contents','form-container','form-text','form-options','form-hidden','form-button']);
 if(!setEqual(components.items.map(c=>c.identity.id),included))fail('SF-L2-COMPONENT-012','phase-05','SF3.1 exactly 27 included components; Quick Search, Content AI Search, Progress Bar and Social Media Sharing remain outside baseline');
 for(const c of components.items){
   const id=c.identity.id;
   const readiness=configured.has(id)?'site-configured':id==='pdf-viewer'?'external-service':'out-of-the-box-candidate';
   if(c.readiness!==readiness||c.lifecycle!=='experimental')fail('SF-L2-COMPONENT-012',id,'Phase 05 classification 19/8 and experimental lifecycle must be preserved');
   if(!completeFields.some(k=>c[k]!==undefined))continue;
   if(!completeFields.every(k=>c[k]!==undefined)){fail('SF-L2-COMPONENT-001',id,'Partial detailed contract');continue}
   const owned=policies.items.filter(p=>p.componentId===id);
   if(!setEqual(c.policyRefs,owned.map(p=>p.id)))fail('SF-L2-COMPONENT-002',id,'Policy references differ from policy catalog');
   const ctx=Object.entries(authoringContexts).filter(([,ids])=>ids.includes(id)).map(([key])=>key);
   if(!setEqual(c.authoringContexts,ctx))fail('SF-L2-COMPONENT-002',id,'Authoring contexts differ from SF2.2');
   const styleIds=[...new Set(owned.flatMap(p=>p.styleRefs))];
   if(!setEqual(c.theme.styleRefs,styleIds)||c.theme.styleRefs.some(s=>stylesById.get(s)?.componentId!==id))fail('SF-L2-COMPONENT-002',id,'Theme style references differ from registry');
   const evidence=c.validation.evidenceRefs;
   const evidenceIds=new Set(evidence.map(e=>e.id));
   if(evidenceIds.size!==evidence.length||!evidence.some(e=>e.level==='L2'&&e.blobSha&&e.result==='passed')||!evidence.some(e=>e.level==='L6'&&e.result==='not-executed'))fail('SF-L2-COMPONENT-003',id,'Expected versioned upstream and deferred runtime evidence');
   if(new Set(c.configuration.map(x=>x.id)).size!==c.configuration.length||c.configuration.some(x=>!x.evidenceIds.length||x.evidenceIds.some(e=>!evidenceIds.has(e))))fail('SF-L2-COMPONENT-003',id,'Configuration evidence unresolved or duplicate');
   if(c.lifecycle==='active'||c.validation.state==='runtime-validated')fail('SF-L2-COMPONENT-003',id,'Runtime certification not available in reference baseline');
 }
 const page=byId.get('page'),container=byId.get('container');
 const cfg=(c,id)=>c?.configuration?.find(x=>x.id===id)?.expected;
 const assert=(ok,id,msg)=>{if(!ok)fail('SF-L2-COMPONENT-004',id,msg)};
 for(const p of policies.items.filter(p=>p.componentId==='page')){
   const n=nodes.get(p.path),v=k=>value(n,k);
   assert(cfg(page,'page.skip-link')==='main-content'&&v('mainContentSelector')===cfg(page,'page.skip-link'),'page','Skip link policy mismatch: '+p.id);
   assert(cfg(page,'page.alternates')===true&&v('renderAlternateLanguageLinks')===true,'page','Alternate language links mismatch: '+p.id);
   assert(equal(v('clientlibs'),cfg(page,'page.clientlibs'))&&Array.isArray(v('clientlibs'))&&new Set(v('clientlibs')).size===v('clientlibs').length,'page','Clientlib declaration mismatch: '+p.id);
   assert((v('cq:styleDefaultClasses')??null)===cfg(page,'page.context')?.[p.id],'page','Page context class mismatch: '+p.id);
 }
 const config='/conf/'+site.identity.templateId+'/sling:configs/';
 const acdl=nodes.get(config+site.configuration.dataLayer.name);
 assert(value(acdl,'enabled')===true&&cfg(page,'page.acdl')===true&&(value(acdl,'skipClientlibInclude')??false)===cfg(page,'page.acdl-native-clientlib')&&(value(acdl,'name')??'adobeDataLayer')===cfg(page,'page.acdl-name'),'page','Data Layer configuration mismatch');
 assert(!nodes.has(config+'com.adobe.cq.wcm.core.components.config.HtmlPageItemsConfig'),'page','Unexpected HtmlPageItemsConfig in foundation baseline');
 assert(page?.theme?.rootSelector==='body','page','Page root selector must reflect native HTL');
 for(const p of policies.items.filter(p=>p.componentId==='container')){
   const n=nodes.get(p.path),expected=p.id==='container.root'?cfg(container,'container.shell'):cfg(container,'container.grid');
   assert(expected===(p.id==='container.root'?'simple':'responsiveGrid')&&value(n,'layout')===expected,'container','Native layout mismatch: '+p.id);
   assert(cfg(container,'container.background-image')===false&&cfg(container,'container.background-color')===false&&value(n,'backgroundImageEnabled')===false&&value(n,'backgroundColorEnabled')===false,'container','Background options must be disabled: '+p.id);
 }
 for(const t of [...site.templateTypes,...site.templates]){
   const root=t.path+'/structure/jcr:content';
   if(!t.id.startsWith('experience-fragments-')){
     const main=nodes.get(root+'/root/main');
     assert(value(main,'id')===cfg(container,'container.main-id')&&value(main,'roleAttribute')===cfg(container,'container.main-role'),'container','Main landmark contract mismatch: '+t.id);
   }
   const bp=cfg(container,'container.breakpoints');
   assert(bp?.mobile===value(nodes.get(root+'/cq:responsive/breakpoints/mobile'),'width')&&bp?.tablet===value(nodes.get(root+'/cq:responsive/breakpoints/tablet'),'width'),'container','Breakpoint contract mismatch: '+t.id);
 }
 assert(container?.theme?.rootSelector==='.cmp-container'&&cfg(container,'container.columns')===12&&container.configuration.find(x=>x.id==='container.columns')?.state==='deferred','container','Grid theme/runtime prerequisite mismatch');
}
