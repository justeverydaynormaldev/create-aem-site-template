// SF5.1/SF5.2 : convention de produit, pas validation d'un nom JCR
// générique ni comportement garanti du wizard Quick Site Creation.
import { under } from './repository-model.mjs';
const manifest='manifests/site-foundation.json';
export const reservedTenantIds=Object.freeze(['dam','experience-fragments','global','cq:tags']);
const idPattern=/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const reservedPortableName=/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i;
export function isPortableSegment(value){
 return typeof value==='string'&&value.length>0&&!/[<>:"\\|?*\u0000-\u001f]/u.test(value)&&
  !/[. ]$/u.test(value)&&!reservedPortableName.test(value);
}
export function isTenantId(id){
 return isPortableSegment(id)&&idPattern.test(id)&&!reservedTenantIds.includes(id);
}
export function tenantRoots(id){
 if(!isTenantId(id))throw new Error('Invalid or reserved tenant ID: '+String(id));
 return {configRoot:'/conf/'+id,contentRoot:'/content/'+id,damRoot:'/content/dam/'+id,xfRoot:'/content/experience-fragments/'+id};
}
// Les frontières sont des segments JCR, jamais un préfixe arbitraire.
export function scopeKey(path,roots){
 if(typeof path!=='string')return undefined;
 return Object.keys(roots).find(key=>under(path,roots[key]));
}
export function validateTenantIdentity(site){
 const issues=[],add=(ruleId,message)=>issues.push({ruleId,source:manifest,message});
 if(!isTenantId(site?.identity?.templateId))add('SF-L1-IDENTITY-001','Invalid or reserved template identity');
 if(!isTenantId(site?.tenant?.id)){
  add('SF-L1-IDENTITY-001','Invalid or reserved tenant identity');
  return issues;
 }
 const roots=tenantRoots(site.tenant.id),allowed=Object.values(roots);
 if(Object.entries(roots).some(([k,v])=>site.tenant[k]!==v))add('SF-L1-IDENTITY-004','Tenant roots must derive solely from tenant.id, not templateId or hostname');
 if(site.tenant.idStrategy!=='explicit-tenant-id'||site.configuration?.strategy!=='tenant-root'||site.configuration?.inheritance!=='native'||site.remapping?.strategy!=='native-provisioning'||site.remapping?.crossTenantReferences!==false)add('SF-L1-IDENTITY-004','Expected explicit tenant identity and native configuration/remapping contract');
 const a=site.allowedScopes,i=site.implementedScopes;
 if(!Array.isArray(a)||a.length!==allowed.length||new Set(a).size!==a.length||!allowed.every(r=>a.includes(r))||!Array.isArray(i)||new Set(i).size!==i.length||!i.every(r=>allowed.includes(r)))add('SF-L1-SCOPE-001','Invalid tenant scope declaration');
 return issues;
}
