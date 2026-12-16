// Matrice de référence SF2.2 : vérifier les artefacts, sans simuler AEM.
// Root ne constitue pas une zone éditoriale; Panel et Form sont des
// contexts natifs attachés aux policies des composants concernés.
const all=['title','text','image','button','teaser','separator','download','embed','pdf-viewer','container','accordion','tabs','carousel','experience-fragment','content-fragment','content-fragment-list','list','navigation','language-navigation','breadcrumb','table-of-contents','form-container'];
const basic=['title','text','image','button','separator','list'];
export const authoringContexts=Object.freeze({
 root:Object.freeze(['container','experience-fragment']),
 main:Object.freeze([...all]),
 header:Object.freeze([...basic,'container','navigation','language-navigation','breadcrumb']),
 footer:Object.freeze([...basic,'download','container','navigation','language-navigation']),
 article:Object.freeze(all.filter(id=>!['navigation','language-navigation'].includes(id))),
 error:Object.freeze([...basic]),
 container:Object.freeze([...all]),
 panel:Object.freeze(all.filter(id=>!['accordion','tabs','carousel','navigation','language-navigation','breadcrumb','table-of-contents','form-container'].includes(id))),
 form:Object.freeze(['form-text','form-options','form-hidden','form-button'])
});
const policyContexts={
 'container.root':'root','container.main':'main','container.header':'header','container.footer':'footer','container.article':'article','container.error':'error','container.default':'container',
 'accordion.default':'panel','tabs.default':'panel','carousel.default':'panel','form-container.default':'form'
};
const templateContexts={
 'home-page':'main','content-page':'main','article-page':'article','landing-page':'main','error-page':'error','blank-page':'main',
 'experience-fragments-header':'header','experience-fragments-footer':'footer','experience-fragments-content':'container',
 'standard-page':'main','freeform-page':'main','experience-fragments-base':'container'
};
const childContext=id=>id==='container'?'container':(['accordion','tabs','carousel'].includes(id)?'panel':(id==='form-container'?'form':null));
const value=(n,k)=>n?.properties[k]?.value;
const equalSet=(a,b)=>Array.isArray(a)&&a.length===b.length&&new Set(a).size===a.length&&b.every(v=>a.includes(v));
export function validateAuthoringGovernance(site,nodes,types,policies,add){
 const prefix='/conf/'+site.identity.templateId+'/settings/wcm/policies/';
 const byId=new Map(policies.items.map(p=>[p.id,p]));
 const fail=(rule,path,message)=>add(rule,nodes.get(path)?.source??'manifests/policy-catalog.json',message+': '+path);
 for(const [id,ctx] of Object.entries(policyContexts)){
   const def=byId.get(id);
   if(!def){fail('SF-L2-ALLOWLIST-001',id,'Missing context policy');continue}
   const expected=authoringContexts[ctx].map(cid=>'/libs/'+types.get(cid));
   if(expected.some(p=>p.endsWith('/undefined'))||!equalSet(value(nodes.get(def.path),'components'),expected))fail('SF-L2-ALLOWLIST-001',def.path,'Allowed Components differ from SF2.2 '+ctx);
 }
 const rel=id=>byId.get(id+'.default')?.path.slice(prefix.length);
 // Couverture finie : mappings directs des policies livrées, puis
 // descendants explicitement matérialisés. Aucune résolution récursive
 // du runtime n'est revendiquée.
 function checkContext(path,ctx,depth=0){
   const allowed=authoringContexts[ctx];
   for(const [id,rt] of types){
     const target=path+'/'+rt;
     const actual=value(nodes.get(target),'cq:policy');
     const expected=allowed.includes(id)?rel(id):undefined;
     if(actual!==expected)fail('SF-L2-MAPPING-001',target,'Unexpected or missing contextual mapping for '+id+' in '+ctx);
     const child=childContext(id);
     if(depth===0&&expected&&child)checkContext(target,child,1);
   }
 }
 for(const t of [...site.templateTypes,...site.templates]){
   const ctx=templateContexts[t.id];
   if(!ctx)continue;
   const xf=t.id.startsWith('experience-fragments-');
   const root=t.path+'/policies/jcr:content/root'+(xf?'':'/main');
   checkContext(root,ctx);
   const section=root+'/section',hero=root+'/hero';
   if(nodes.has(section)){
     if(!authoringContexts[ctx].includes('container')||value(nodes.get(section),'cq:policy')!==rel('container'))fail('SF-L2-MAPPING-001',section,'Invalid named section mapping');
     checkContext(section,'container');
   }
   if(nodes.has(hero)&&(!authoringContexts[ctx].includes('teaser')||value(nodes.get(hero),'cq:policy')!==rel('teaser')))fail('SF-L2-MAPPING-001',hero,'Invalid named hero mapping');
 }
 const accordion=nodes.get(byId.get('accordion.default')?.path),carousel=nodes.get(byId.get('carousel.default')?.path),form=nodes.get(byId.get('form-container.default')?.path);
 if(value(accordion,'headingElement')!=='h3'||!equalSet(value(accordion,'allowedHeadingElements'),['h2','h3','h4','h5','h6'])||value(accordion,'singleExpansion')!==undefined)fail('SF-L2-AUTHORING-001',accordion?.path??'accordion.default','Invalid Accordion policy defaults');
 if(value(carousel,'autoplay')!==false||value(carousel,'autopauseDisabled')!==false)fail('SF-L2-AUTHORING-001',carousel?.path??'carousel.default','Carousel defaults must disable autoplay and retain auto pause');
 if(['actionType','workflowModel','workflowTitle','redirect'].some(k=>value(form,k)!==undefined))fail('SF-L2-AUTHORING-001',form?.path??'form-container.default','Form actions are not policy defaults');
 // Aucun formulaire opérationnel dans le contenu du site/XF au MVP.
 for(const [path,node] of nodes)if(path.startsWith('/content/')&&value(node,'sling:resourceType')===types.get('form-container'))fail('SF-L2-AUTHORING-001',path,'Operational WCM Form must not be provisioned');
}
