// API publique SF2.3 : IDs alloués immuables, classes et groupes.
// Le contrat est vérifié sur les sources, pas sur le DOM AEM.
const groups={
 container:{context:[['highlight','100010001','section-context--highlight'],['supporting','100010002','section-context--supporting']],width:[['constrained','100010003','container--constrained'],['full-width','100010004','container--full-width']]},
 title:{emphasis:[['featured','100020001','title--featured'],['supporting','100020002','title--supporting']]},
 text:{emphasis:[['lead','100030001','text--lead'],['supporting','100030002','text--supporting']]},
 button:{intent:[['primary','100060001','button--primary'],['secondary','100060002','button--secondary'],['tertiary','100060003','button--tertiary']]},
 teaser:{emphasis:[['featured','100070001','teaser--featured'],['supporting','100070002','teaser--supporting']]},
 image:{presentation:[['immersive','100050001','image--immersive']]},
 list:{presentation:[['featured','100170001','list--featured']]},
 separator:{emphasis:[['subtle','100080001','separator--subtle'],['strong','100080002','separator--strong']]}
};
const value=(n,k)=>n?.properties[k]?.value;
const equalSet=(a,b)=>Array.isArray(a)&&a.length===b.length&&new Set(a).size===a.length&&b.every(v=>a.includes(v));
const expected=Object.entries(groups).flatMap(([componentId,gs])=>Object.entries(gs).flatMap(([group,rows])=>rows.map(([intent,styleId,cls])=>({id:componentId+'.'+intent,componentId,group,intent,styleId,cls}))));
export function validateStyleSystem(nodes,types,policies,styles,add){
 const fail=(rule,path,message)=>add(rule,nodes.get(path)?.source??'manifests/style-registry.json',message+': '+path);
 const byId=new Map(styles.items.map(s=>[s.id,s]));
 const byNative=new Map(styles.items.map(s=>[s.styleId,s]));
 if(!equalSet(styles.items.map(s=>s.id),expected.map(s=>s.id)))fail('SF-L2-STYLE-003','manifests/style-registry.json','Unexpected intent inventory');
 for(const e of expected){
   const s=byId.get(e.id);
   if(!s||!types.has(e.componentId)||s.componentId!==e.componentId||s.group!==e.group||s.intent!==e.intent||s.styleId!==e.styleId||!equalSet(s.classes,[e.cls]))fail('SF-L2-STYLE-003',e.id,'Stable style contract mismatch');
 }
 const seen=new Set();
 for(const p of policies.items){
   const n=nodes.get(p.path),gPath=p.path+'/cq:styleGroups',g=nodes.get(gPath);
   const spec=p.id==='container.root'?undefined:groups[p.componentId];
   if(!spec){if(g||p.styleRefs.length)fail('SF-L2-STYLE-004',p.path,'Unexpected selectable styles');continue}
   seen.add(p.componentId);
   if(!equalSet(g?.inlineChildren,Object.keys(spec)))fail('SF-L2-STYLE-004',gPath,'Missing or unexpected style group');
   if(value(n,'cq:styleDefaultClasses')!==undefined)fail('SF-L2-STYLE-004',p.path,'Selectable intent must not be forced as default class');
   for(const [group,rows] of Object.entries(spec)){
     const path=gPath+'/'+group,gn=nodes.get(path),sn=nodes.get(path+'/cq:styles');
     const multi=gn?.properties['cq:styleGroupMultiple'];
     if(multi?.type!=='Boolean'||multi.multi||multi.value!==false)fail('SF-L2-STYLE-004',path,'Style group must be exclusive');
     if(!equalSet(sn?.inlineChildren,rows.map(r=>r[0])))fail('SF-L2-STYLE-004',path,'Unexpected group intents');
     for(const [intent,styleId,cls] of rows){
       const s=nodes.get(path+'/cq:styles/'+intent),id=s?.properties['cq:styleId'],classes=s?.properties['cq:styleClasses'];
       if(!id||id.multi||!['String','Undefined'].includes(id.type)||id.value!==styleId||!classes||classes.multi||!['String','Undefined'].includes(classes.type)||classes.value!==cls)fail('SF-L2-STYLE-004',path+'/cq:styles/'+intent,'Style node type or identity mismatch');
     }
   }
   if(!equalSet(p.styleRefs,expected.filter(s=>s.componentId===p.componentId).map(s=>s.id)))fail('SF-L2-STYLE-004',p.path,'Policy intent coverage mismatch');
 }
 for(const id of Object.keys(groups))if(!seen.has(id))fail('SF-L2-STYLE-004',id,'Missing styled component policy');
 for(const [path,n] of nodes){
   const ids=n.properties['cq:styleIds'];
   if(!ids)continue;
   const rt=value(n,'sling:resourceType'),selected=ids.value;
   if(!ids.multi||!['Undefined','String'].includes(ids.type)||!Array.isArray(selected)||new Set(selected).size!==selected.length){fail('SF-L2-STYLE-005',path,'Selected styles must be unique string array');continue}
   const used=new Set();
   for(const id of selected){
     const s=byNative.get(id);
     if(!s||types.get(s.componentId)!==rt){fail('SF-L2-STYLE-005',path,'Style ID not owned by component '+id);continue}
     if(used.has(s.group))fail('SF-L2-STYLE-005',path,'Conflicting selections in exclusive group '+s.group);
     used.add(s.group);
   }
 }
}
