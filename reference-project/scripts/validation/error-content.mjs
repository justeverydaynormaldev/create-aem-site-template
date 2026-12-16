// SF4.6 : contenu éditorial localisé; aucun statut HTTP simulé.
const v=(n,k)=>n?.properties[k]?.value;
const present=value=>typeof value==='string'&&value.trim().length>0;
const pageType='core/wcm/components/page/v3/page';
export function validateErrorContent(site,nodes,types,add){
 const tenant='/content/'+site.identity.templateId,dam='/content/dam/'+site.identity.templateId;
 const wcm='/conf/'+site.identity.templateId+'/settings/wcm/templates/';
 const get=p=>nodes.get(p),val=(p,k)=>v(get(p),k),rt=p=>val(p,'sling:resourceType');
 const check=(ok,path,message)=>{if(!ok)add('SF-L2-CONTENT-005',get(path)?.source??'manifests/site-foundation.json',message+' ('+path+')')};
 const page=(p,template)=>get(p)?.primaryType==='cq:Page'&&get(p+'/jcr:content')?.primaryType==='cq:PageContent'&&rt(p+'/jcr:content')===pageType&&val(p+'/jcr:content','cq:template')===wcm+template;
 const hidden=p=>{
  const c=get(p+'/jcr:content'),nav=c?.properties.hideInNav,robots=c?.properties['cq:robotsTags'];
  return nav?.type==='Boolean'&&!nav.multi&&nav.value===true&&robots?.multi&&Array.isArray(robots.value)&&robots.value.includes('noindex');
 };
 const hasStyle=(p,id)=>Array.isArray(val(p,'cq:styleIds'))&&val(p,'cq:styleIds').includes(id);
 const texts=new Map();
 for(const lang of site.localization.languages){
  const home=tenant+'/'+lang.id+'/'+lang.homeSlug,parent=tenant+'/'+lang.id+'/errors',p=parent+'/404',meta=p+'/jcr:content',root=meta+'/root',main=root+'/main';
  check(page(parent,'blank-page')&&hidden(parent)&&val(parent+'/jcr:content','cq:redirectTarget')===p,parent,'Technical parent hidden, noindex and native local redirect');
  check(page(p,'error-page')&&hidden(p)&&!val(meta,'cq:redirectTarget')&&present(val(meta,'jcr:title'))&&present(val(meta,'jcr:description')),p,'Localized non-redirecting Error Page hidden from navigation and noindex');
  check(rt(root)===types.get('container')&&val(root,'layout')==='simple'&&get(root)?.inlineChildren?.length===1&&get(root)?.inlineChildren?.[0]==='main',root,'Freeform structure, no Header/Footer or shell copy');
  check(rt(main)===types.get('container')&&val(main,'layout')==='responsiveGrid'&&val(main,'id')==='main-content'&&val(main,'roleAttribute')==='main'&&hasStyle(main,'100010003'),main,'Constrained main using existing Error policy');
  check(JSON.stringify(get(main)?.inlineChildren)===JSON.stringify(['logo','code','title','message','cta']),main,'Error composition contains exactly five native components, no nested Container');
  const logo=main+'/logo',code=main+'/code',title=main+'/title',message=main+'/message',cta=main+'/cta';
  check(rt(logo)===types.get('image')&&val(logo,'fileReference')===dam+'/brand/logo.png'&&get(dam+'/brand/logo.png')?.primaryType==='dam:Asset'&&val(logo,'altValueFromDAM')===false&&val(logo,'isDecorative')===false&&present(val(logo,'alt')),logo,'Shared logo with localized alternative text');
  check(rt(code)===types.get('text')&&val(code,'text')==='<p>404</p>'&&val(code,'textIsRich')===true&&hasStyle(code,'100030002'),code,'Supporting 404 code');
  check(rt(title)===types.get('title')&&val(title,'type')==='h1'&&present(val(title,'jcr:title')),title,'Localized H1');
  check(rt(message)===types.get('text')&&present(val(message,'text'))&&val(message,'textIsRich')===true,message,'Localized rich textual message');
  check(rt(cta)===types.get('button')&&val(cta,'link')===home&&get(home)?.primaryType==='cq:Page'&&!val(cta,'linkURL')&&present(val(cta,'jcr:title'))&&hasStyle(cta,'100060001'),cta,'Native Primary Button with same-language Home target');
  texts.set(lang.id,[val(meta,'jcr:title'),val(meta,'jcr:description'),val(logo,'alt'),val(title,'jcr:title'),val(message,'text'),val(cta,'jcr:title')]);
 }
 if(texts.size>1)for(let i=0;i<6;i++){
  const values=[...texts.values()].map(row=>row[i]);
  check(values.every(present)&&new Set(values).size===values.length,tenant,'Distinct localized error copy');
 }
}
