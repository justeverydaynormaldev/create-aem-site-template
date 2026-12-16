// Contrat produit SF1.1–3/SF4.2, commun à tous les profils.
// Contrôles de source, sans prétendre reproduire le Template Editor.
const value=(n,k)=>n?.properties[k]?.value;
const rt=n=>value(n,'sling:resourceType');
const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((x,i)=>x===b[i]);
const setSame=(a,b)=>Array.isArray(a)&&same([...a].sort(),[...b].sort());
const specs={
  'home-page':['standard-page','promotional','main',{hero:'teaser',section:'container'}],
  'content-page':['standard-page','default','main',{}],
  'article-page':['standard-page','editorial','article',{breadcrumb:'breadcrumb',title:'title',article:'text'}],
  'landing-page':['freeform-page','promotional','main',{hero:'teaser',section:'container',cta:'button'}],
  'error-page':['freeform-page','utility','error',{title:'title',message:'text',cta:'button'}],
  'blank-page':['freeform-page','default','main',{}],
  'experience-fragments-header':['experience-fragments-base','default','header',{}],
  'experience-fragments-footer':['experience-fragments-base','default','footer',{}],
  'experience-fragments-content':['experience-fragments-base','default','default',{}]
};
const typeIds=['standard-page','freeform-page','experience-fragments-base'];
const xfPage='cq/experience-fragments/components/xfpage';

export function validateTemplateFoundation(site,nodes,types,add){
  const id=site.identity.templateId,wcm='/conf/'+id+'/settings/wcm';
  const manifest='manifests/site-foundation.json';
  const policyPath=(component,key)=>types.get(component)+'/'+key;
  const get=p=>nodes.get(p);
  const fail=(rule,p,message)=>add(rule,get(p)?.source??manifest,message+': '+p);
  const check=(ok,rule,p,message)=>{if(!ok)fail(rule,p,message)};
  check(setSame(site.templateTypes.map(t=>t.id),typeIds),'SF-L2-TEMPLATE-003',manifest,'Template type inventory mismatch');
  check(setSame(site.templates.map(t=>t.id),Object.keys(specs)),'SF-L2-TEMPLATE-003',manifest,'Template inventory mismatch');
  const declared=new Set([...site.templateTypes,...site.templates].map(t=>t.path));
  for(const [p,n] of nodes)if(n.primaryType==='cq:Template'&&(p.startsWith(wcm+'/templates/')||p.startsWith(wcm+'/template-types/'))&&!declared.has(p))fail('SF-L2-TEMPLATE-003',p,'Undeclared template');
  for(const t of [...site.templateTypes,...site.templates]){
    const isTemplate='type' in t;
    const spec=isTemplate?specs[t.id]:[t.id,'default',t.id==='experience-fragments-base'?'default':'main',{}];
    if(!spec)continue;
    const [type,context,container,initial]=spec;
    const xf=type==='experience-fragments-base';
    const p=wcm+'/'+(isTemplate?'templates/':'template-types/')+t.id;
    check(t.path===p&&(!isTemplate||t.type===type),'SF-L2-TEMPLATE-003',p,'Canonical identity/type mismatch');
    if(isTemplate)check(value(get(p+'/jcr:content'),'status')==='enabled','SF-L2-TEMPLATE-003',p,'Template not enabled');
    const structure=p+'/structure/jcr:content',root=structure+'/root',main=xf?root:root+'/main';
    check(rt(get(structure))===(xf?xfPage:types.get('page')),'SF-L2-ANATOMY-001',structure,'Unexpected page resource type');
    check(rt(get(root))===types.get('container')&&value(get(root),'layout')===(xf?'responsiveGrid':'simple'),'SF-L2-ANATOMY-001',root,'Invalid structural root');
    check(rt(get(main))===types.get('container')&&value(get(main),'layout')==='responsiveGrid'&&value(get(main),'editable')===true,'SF-L2-ANATOMY-001',main,'Main must be editable responsive grid');
    if(!xf){
      const standard=type==='standard-page';
      check(value(get(root),'editable')!==true&&same(get(root)?.inlineChildren,standard?['header','main','footer']:['main']),'SF-L2-ANATOMY-001',root,'Unexpected locked shell anatomy');
      check(value(get(main),'id')==='main-content'&&value(get(main),'roleAttribute')==='main','SF-L2-ANATOMY-001',main,'Main landmark mismatch');
      if(standard)for(const kind of ['header','footer']){
        const shell=root+'/'+kind;
        check(rt(get(shell))===types.get('experience-fragment')&&value(get(shell),'editable')!==true&&value(get(shell),'fragmentVariationPath')==='/content/experience-fragments/'+id+'/'+site.localization.defaultLanguage+'/'+kind+'/master','SF-L2-ANATOMY-001',shell,'Invalid locked localized XF reference');
      }
    }else check(same(get(root)?.inlineChildren,[]),'SF-L2-ANATOMY-001',root,'XF structural root must be empty and editable');
    const bp=structure+'/cq:responsive/breakpoints';
    check(value(get(bp+'/mobile'),'width')===768&&value(get(bp+'/tablet'),'width')===1200,'SF-L2-ANATOMY-001',bp,'Breakpoint contract mismatch');
    const init=p+'/initial/jcr:content/root'+(xf?'':'/main');
    check(rt(get(init))===types.get('container')&&same(get(init)?.inlineChildren,Object.keys(initial)),'SF-L2-INITIAL-001',init,'Unexpected initial composition');
    for(const [name,component] of Object.entries(initial))check(rt(get(init+'/'+name))===types.get(component),'SF-L2-INITIAL-001',init+'/'+name,'Wrong initial component');
    for(const [np,n] of nodes)if(np.startsWith(init+'/')&&['jcr:title','jcr:description','text','link','linkURL','fileReference'].some(k=>value(n,k)!==undefined))fail('SF-L2-INITIAL-001',np,'Editorial value baked into reusable initial content');
    const maps=p+'/policies/jcr:content',mainMap=maps+'/root'+(xf?'':'/main');
    const pagePolicy=xf?xfPage+'/default':policyPath('page',context);
    const containerPolicy=policyPath('container',container);
    check(value(get(maps),'cq:policy')===pagePolicy,'SF-L2-CONTEXT-001',maps,'Wrong page context mapping');
    check(value(get(mainMap),'cq:policy')===containerPolicy,'SF-L2-CONTEXT-001',mainMap,'Wrong authoring context mapping');
    if(!xf){
      check(value(get(maps+'/root'),'cq:policy')===policyPath('container','root'),'SF-L2-CONTEXT-001',maps+'/root','Wrong locked root policy');
      const n=get(wcm+'/policies/'+pagePolicy);
      check(context==='default'?value(n,'cq:styleDefaultClasses')===undefined:value(n,'cq:styleDefaultClasses')==='page-context--'+context,'SF-L2-CONTEXT-001',wcm+'/policies/'+pagePolicy,'Page context class mismatch');
    }
    const allowed=value(get(wcm+'/policies/'+containerPolicy),'components');
    for(const component of Object.values(initial))check(Array.isArray(allowed)&&allowed.includes('/libs/'+types.get(component)),'SF-L2-CONTEXT-001',mainMap,'Initial component not allowed: '+component);
  }
  const pageRoot='/content/'+id+'/jcr:content',xfRoot='/content/experience-fragments/'+id;
  check(setSame(value(get(pageRoot),'cq:allowedTemplates'),Object.keys(specs).filter(k=>specs[k][0]!=='experience-fragments-base').map(k=>wcm+'/templates/'+k)),'SF-L2-TEMPLATE-004',pageRoot,'Incorrect Page template allowlist');
  check(setSame(value(get(xfRoot),'cq:allowedTemplates'),Object.keys(specs).filter(k=>specs[k][0]==='experience-fragments-base').map(k=>wcm+'/templates/'+k)),'SF-L2-TEMPLATE-004',xfRoot,'Incorrect XF template allowlist');
}
