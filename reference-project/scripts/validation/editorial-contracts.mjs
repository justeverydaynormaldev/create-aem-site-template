// Contrats éditoriaux source-level, sans prétendre reproduire le RTE natif.
const value=(n,k)=>n?.properties[k]?.value;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const headings=['h1','h2','h3','h4','h5','h6'];
const formats=['p','h2','h3','h4','h5','h6','blockquote'];
const plugins={format:'bold,italic',links:'modifylink,unlink',lists:'*',paraformat:'*',subsuperscript:'*',misctools:'specialchars',table:'*',styles:'-',justify:'-'};
export function validateEditorialContracts(nodes,components,policies,add){
 const byId=new Map(components.items.map(c=>[c.identity.id,c]));
 const cfg=(c,id)=>byId.get(c)?.configuration?.find(x=>x.id===id);
 const policy=id=>policies.items.find(p=>p.id===id+'.default')?.path;
 const fail=(id,path,msg)=>add('SF-L2-COMPONENT-005',nodes.get(path)?.source??'manifests/component-catalog.json',id+': '+msg);
 const check=(ok,id,path,msg)=>{if(!ok)fail(id,path,msg)};
 const title=policy('title'),text=policy('text'),separator=policy('separator'),button=policy('button');
 check(value(nodes.get(title),'type')==='h2'&&cfg('title','title.heading')?.expected==='h2','title',title,'Default heading must be H2');
 check(equal(value(nodes.get(title),'allowedTypes'),headings)&&equal(cfg('title','title.allowed-headings')?.expected,headings),'title',title,'Heading policy drift');
 const rte=text+'/rtePlugins',pf=rte+'/paraformat/formats';
 const formatNodes=nodes.get(pf)?.inlineChildren??[];
 check(value(nodes.get(pf),'override')===true&&equal(formatNodes.map(n=>value(nodes.get(pf+'/'+n),'tag')),formats)&&equal(cfg('text','text.formats')?.expected,formats),'text',pf,'Semantic paragraph formats drift');
 for(const [name,expected] of Object.entries(plugins)){
  const p=rte+'/'+name,prop=nodes.get(p)?.properties.features;
  check(prop&&!prop.multi&&prop.value===expected&&cfg('text','text.plugins')?.expected?.[name]===expected,'text',p,'RTE feature contract mismatch: '+name);
 }
 check(equal(nodes.get(rte)?.inlineChildren?.slice().sort(),Object.keys(plugins).sort()),'text',rte,'Unapproved RTE plugin');
 check(value(nodes.get(separator),'isDecorative')===false&&cfg('separator','separator.decorative')?.expected===false,'separator',separator,'Default separator must be semantic');
 check(cfg('button','button.primary')?.expected==='primary'&&cfg('button','button.primary')?.mechanism==='theme'&&cfg('button','button.primary')?.state==='deferred'&&value(nodes.get(button),'cq:styleDefaultClasses')===undefined,'button',button,'Primary fallback belongs to theme, not forced native class');
 for(const id of ['title','text','button','separator'])check(byId.get(id)?.theme?.rootSelector==='.cmp-'+id,id,'manifests/component-catalog.json','Native root selector mismatch');
 for(const [path,n] of nodes){
  const rt=value(n,'sling:resourceType');
  if(rt===byId.get('title')?.native.resourceType){const type=value(n,'type');if(type!==undefined)check(headings.includes(type),'title',path,'Invalid instance heading')}
  if(rt===byId.get('separator')?.native.resourceType){const decorative=n.properties.isDecorative;if(decorative)check(decorative.type==='Boolean'&&!decorative.multi,'separator',path,'Decorative property must be Boolean')}
 }
}
