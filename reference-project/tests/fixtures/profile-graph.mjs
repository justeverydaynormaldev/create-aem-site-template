import assert from 'node:assert/strict';
import {under} from '../../scripts/validation/repository-model.mjs';
import {showcaseSelection} from '../../scripts/validation/showcase.mjs';

const id='reference-site',content='/content/'+id,xf='/content/experience-fragments/'+id,dam='/content/dam/'+id,conf='/conf/'+id;
const localePaths={en:{home:'home',about:'about'},fr:{home:'accueil',about:'a-propos'}};

// Fixtures de test bornées à la référence EN/FR : édition explicite de
// sous-arbres et de bindings connus, sans sérialisation, I/O ni API CLI.
// Les opérations ne corrigent jamais automatiquement une référence résiduelle.
export function buildProfileFixture(source,language,profile,includeShowcase){
 const manifests=structuredClone(source.manifests),site=manifests['site-foundation'];
 site.contentProfile=profile;site.includeShowcase=includeShowcase;site.showcase.contentMode='distribution';
 const languages=language==='en-fr'?['en','fr']:[language];
 if(languages.length===1){
  site.localization.profile='unilingual';site.localization.defaultLanguage=language;
  site.localization.languages=site.localization.languages.filter(l=>l.id===language);
 }
 const include=showcaseSelection(site); // sélection linguistique effective, avant clonage des nœuds
 const nodes=structuredClone(source.nodes),binaries=new Map([...source.binaries].map(([p,b])=>[p,{...structuredClone(b),bytes:Buffer.from(b.bytes)}]));
 const remove=p=>{
  for(const path of nodes.keys())if(under(path,p))nodes.delete(path);
  for(const path of binaries.keys())if(under(path,p))binaries.delete(path);
  const parent=nodes.get(p.slice(0,p.lastIndexOf('/')));
  if(parent)parent.inlineChildren=parent.inlineChildren.filter(n=>n!==p.split('/').at(-1));
 };
 const set=(p,k,v)=>{assert.ok(nodes.get(p)?.properties[k],p+' '+k);nodes.get(p).properties[k].value=v;};
 if(languages.length===1){
  const excluded=language==='en'?'fr':'en';
  for(const root of [content,xf,dam+'/documents',dam+'/fragments'])remove(root+'/'+excluded);
  set(content+'/jcr:content','cq:redirectTarget',content+'/'+language);
  // Quatre définitions standard partagent le shell de la langue par défaut.
  for(const path of ['template-types/standard-page','templates/home-page','templates/content-page','templates/article-page'])
   for(const kind of ['header','footer'])set(conf+'/settings/wcm/'+path+'/structure/jcr:content/root/'+kind,'fragmentVariationPath',xf+'/'+language+'/'+kind+'/master');
  remove(xf+'/'+language+'/header/master/jcr:content/root/languages');
  if(include)remove(content+'/'+language+'/showcase/navigation/jcr:content/root/main/languages');
 }
 if(!include)for(const l of languages)remove(content+'/'+l+'/showcase');
 if(profile==='essential'){
  remove(dam+'/images');remove(dam+'/documents');
  remove(conf+'/settings/dam/cfm/models/content-item');
  for(const l of languages){
   remove(content+'/'+l+'/'+localePaths[l].about);remove(xf+'/'+l+'/shared');remove(dam+'/fragments/'+l);
   // Home Essential textuelle : conserver le Hero natif H1 sans CTA ni média d'exemple.
   const main=content+'/'+l+'/'+localePaths[l].home+'/jcr:content/root/main',hero=main+'/hero';
   remove(main+'/section');remove(hero+'/actions');
   for(const k of ['fileReference','alt','altValueFromDAM','isDecorative'])delete nodes.get(hero).properties[k];
   set(hero,'actionsEnabled',false);
  }
  manifests['content-model-catalog'].items=[];
 }else if(languages.length===1){
  const m=manifests['content-model-catalog'].items[0];
  for(const key of ['fragments','allowedModelFolders'])m.references[key]=m.references[key].filter(p=>under(p,dam+'/fragments/'+language));
 }
 manifests['asset-catalog'].items=manifests['asset-catalog'].items.filter(a=>a.profiles.includes(profile)&&(a.localization==='shared'||languages.includes(a.localization)));
 return {manifests,nodes,binaries,issues:[]};
}
