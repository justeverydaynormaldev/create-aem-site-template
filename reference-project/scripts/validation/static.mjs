import { readFile } from 'node:fs/promises';
import { join, resolve, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Ajv from 'ajv';
import { showcaseSelection } from './showcase.mjs';
import { tenantRoots, validateTenantIdentity } from './tenant-identity.mjs';
import { validateAssets } from './assets.mjs';
import { parseXml, readRepositoryModel, walkFiles } from './repository-model.mjs';
import {writeDiagnosticReport} from './report-output.mjs';
export { parseXml, parseProperty, decodeSegment } from './repository-model.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const names = ["site-foundation","component-catalog","policy-catalog","style-registry","asset-catalog","content-model-catalog"];
const configName = 'com.adobe.cq.wcm.core.components.internal.DataLayerConfig';
const rule = (id, source, message) => ({ruleId: id, level: 'L1', status: 'failed', severity: 'error', blocking: true, source, message});
const sorted = values => [...values].sort();
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

export async function validate(project = root) {
  const issues = [], manifests = {};
  const add = (id, source, message) => issues.push(rule(id, source, message));
  const load = async path => JSON.parse(await readFile(join(project,path),'utf8'));
  const ajv = new Ajv({allErrors:true, strict:true});
  for (const name of names) {
    const source = 'manifests/' + name + '.json';
    try {
      const schema = await load('manifests/schemas/' + name + '.schema.json');
      const check = ajv.compile(schema);
      const value = await load(source);
      if (!check(value)) add('SF-L1-SCHEMA-001',source,ajv.errorsText(check.errors));
      else manifests[name] = value;
    } catch(error) {add('SF-L1-SCHEMA-001',source,error.message);}
  }
  const site = manifests['site-foundation'];
  if (!site) return issues;
  try { showcaseSelection(site); } catch(error) { add('SF-L1-SHOWCASE-001','manifests/site-foundation.json',error.message); return issues; }
  const identities = validateTenantIdentity(site);
  for (const issue of identities) add(issue.ruleId,issue.source,issue.message);
  if (identities.length) return issues;
  const id = site.tenant.id;
  const allowed = Object.values(tenantRoots(id));
  const languageIds = site.localization.languages.map(l=>l.id);
  const locales = site.localization.languages.map(l=>l.locale.toLowerCase());
  if (new Set(languageIds).size !== languageIds.length || new Set(locales).size !== locales.length || !languageIds.includes(site.localization.defaultLanguage) || (site.localization.profile === 'unilingual' ? languageIds.length !== 1 : languageIds.length < 2)) add('SF-L1-IDENTITY-002','manifests/site-foundation.json','Invalid language configuration');
  for (const name of names.slice(1)) {
    const items = manifests[name]?.items;
    if (!items) continue;
    const ids = items.map(i=>i.identity?.id ?? i.id);
    if (new Set(ids).size !== ids.length) add('SF-L1-IDENTITY-003','manifests/'+name+'.json','Duplicate identifier');
  }
  for(const item of manifests['component-catalog']?.items ?? []) {
    if (item.native.allowedComponentPath !== '/libs/'+item.native.resourceType || item.native.coreComponentsBaseline !== site.coreComponentsBaseline || !item.native.resourceType.includes('/v'+item.native.componentVersion+'/')) add('SF-L1-CATALOG-001','manifests/component-catalog.json','Native component identity mismatch: '+item.identity.id);
  }
  const filter = 'site/src/main/content/META-INF/vault/filter.xml';
  let roots = [];
  try {
    const xml = parseXml(await readFile(join(project,filter),'utf8'));
    if (xml.name !== 'workspaceFilter' || xml.uri || xml.text.trim() || xml.attributes.version !== '1.0' || Object.keys(xml.attributes).some(k=>k !== 'version') || xml.children.some(n=>n.name !== 'filter' || n.uri || n.text.trim() || n.children.length || Object.keys(n.attributes).some(k=>k !== 'root'))) throw new Error('Unsupported workspace filter shape');
    roots = xml.children.map(n=>n.attributes.root);
    if (roots.some(r=>!allowed.includes(r)) || !same(roots,site.implementedScopes)) throw new Error('Filter roots must exactly match implemented tenant scopes');
  } catch(error) {add('SF-L1-SCOPE-002',filter,error.message);}
  // Vérifier tout le module site, et non uniquement les fichiers XML connus.
  try {
    for (const path of await walkFiles(join(project,'site'))) {
      const source = relative(project,path).split(sep).join('/');
      if (source !== filter && source !== 'site/pom.xml' && !source.startsWith('site/target/') && !source.startsWith('site/src/main/content/jcr_root/')) {
        add('SF-L1-PAYLOAD-001',source,'Unexpected source file in site module');
      }
    }
  } catch(error) { add('SF-L1-PAYLOAD-001','site',error.message); }
  const {nodes,issues:modelIssues,binaries} = await readRepositoryModel(project,allowed,roots);
  for (const issue of modelIssues) add('SF-L1-DOCVIEW-001',issue.source,issue.message);
  for(const scope of roots) if(!nodes.has(scope)) add('SF-L1-SCOPE-003',filter,'Filtered root has no declared resource: '+scope);
  const acdl = nodes.get('/conf/'+id+'/sling:configs/'+configName)?.properties;
  if (!acdl || acdl.enabled?.type !== 'Boolean' || acdl.enabled.multi || acdl.enabled.value !== true || site.configuration.dataLayer.enabled !== true || site.configuration.dataLayer.skipClientlibInclude !== false || site.configuration.dataLayer.objectName !== 'adobeDataLayer' || (acdl.skipClientlibInclude && (acdl.skipClientlibInclude.type !== 'Boolean' || acdl.skipClientlibInclude.multi || acdl.skipClientlibInclude.value !== false)) || (acdl.name && (acdl.name.multi || !['Undefined','String'].includes(acdl.name.type) || acdl.name.value !== 'adobeDataLayer'))) add('SF-L1-CONFIG-001','site/src/main/content/jcr_root','Expected native Data Layer configuration missing or inconsistent');
  if(manifests['asset-catalog']) for(const issue of validateAssets(site,manifests['asset-catalog'],nodes,binaries)) add(issue.ruleId,issue.source,issue.message);
  return issues;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const issues = await validate();
  const report={stage:'site-source-static',level:'L1',status:issues.length?'failed':'passed',issues,limitations:['Supported DocView subset only; implicit JCR types unresolved','JPEG/PNG and original tagged PDF fixture signatures; full decoding, PDF/UA, ordering-only nodes and import modes deferred','No native FileVault package or AEM runtime validation','L3 reference-profile simulation reported separately']};
  await writeDiagnosticReport(report,'l1-static.json');
  console.log(JSON.stringify(report,null,2));
  process.exitCode = issues.length ? 1 : 0;
}
