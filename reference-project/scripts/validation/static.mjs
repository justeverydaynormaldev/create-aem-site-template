import { readFile, readdir, lstat } from 'node:fs/promises';
import { join, resolve, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import Ajv from 'ajv';
import { SaxesParser } from 'saxes';

const root = fileURLToPath(new URL('../../', import.meta.url));
const names = ["site-foundation","component-catalog","policy-catalog","style-registry","asset-catalog","content-model-catalog"];
const jcr = 'http://www.jcp.org/jcr/1.0';
const configName = 'com.adobe.cq.wcm.core.components.internal.DataLayerConfig';
const rule = (id, source, message) => ({ruleId: id, level: 'L1', status: 'failed', severity: 'error', blocking: true, source, message});
const under = (path, scope) => path === scope || path.startsWith(scope + '/');
const sorted = values => [...values].sort();
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

export function parseXml(text) {
  const parser = new SaxesParser({xmlns: true});
  const stack = [];
  let document;
  parser.on('doctype', () => { throw new Error('DOCTYPE forbidden'); });
  parser.on('error', error => { throw error; });
  parser.on('opentag', tag => {
    const node = {name: tag.name, uri: tag.uri, local: tag.local,
      attributes: Object.fromEntries(Object.values(tag.attributes).map(a => [a.name, a.value])), children: []};
    if (stack.length) stack.at(-1).children.push(node);
    else document = node;
    stack.push(node);
  });
  parser.on('closetag', () => stack.pop());
  parser.write(text).close();
  if (!document) throw new Error('Missing XML root');
  return document;
}

// Sous-ensemble DocView volontairement strict pour le socle. Les encodages
// supplémentaires doivent être implémentés et testés avant leur introduction.
export function decodeSegment(segment) {
  if (segment === '_sling_configs') return 'sling:configs';
  if (!/^[a-zA-Z0-9][a-zA-Z0-9.-]*$/.test(segment)) throw new Error('Unsupported DocView path segment: ' + segment);
  return segment;
}
export function parseProperty(value) {
  if (value.startsWith('{Boolean}')) {
    const v = value.slice(9);
    if (v !== 'true' && v !== 'false') throw new Error('Invalid Boolean');
    return {type:'Boolean', value:v === 'true'};
  }
  if (value.startsWith('{Long}')) {
    const v = value.slice(6);
    if (!/^-?\d+$/.test(v) || !Number.isSafeInteger(Number(v))) throw new Error('Unsupported Long');
    return {type:'Long', value:Number(v)};
  }
  if (value.startsWith('{') || value.startsWith('[') || value.includes('\\')) throw new Error('Unsupported typed/multivalued DocView property');
  return {type:'String', value};
}
async function walk(dir, out = []) {
  for (const entry of await readdir(dir, {withFileTypes:true})) {
    const path = join(dir, entry.name);
    if (entry.isSymbolicLink()) throw new Error('Symlink forbidden: ' + entry.name);
    if (entry.isDirectory()) await walk(path, out);
    else if (entry.isFile()) out.push(path);
    else throw new Error('Unsupported filesystem entry');
  }
  return sorted(out);
}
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
  const id = site.identity.templateId;
  if (['dam','experience-fragments','global'].includes(id)) add('SF-L1-IDENTITY-001','manifests/site-foundation.json','Reserved template identity');
  const allowed = ['/conf/'+id,'/content/'+id,'/content/dam/'+id,'/content/experience-fragments/'+id];
  if (!same(site.allowedScopes,allowed) || new Set(site.implementedScopes).size !== site.implementedScopes.length || !site.implementedScopes.every(s=>allowed.includes(s))) add('SF-L1-SCOPE-001','manifests/site-foundation.json','Invalid scope declaration');
  const languageIds = site.localization.languages.map(l=>l.id);
  if (new Set(languageIds).size !== languageIds.length || !languageIds.includes(site.localization.defaultLanguage)) add('SF-L1-IDENTITY-002','manifests/site-foundation.json','Invalid language configuration');
  for (const name of names.slice(1)) {
    const items = manifests[name]?.items;
    if (!items) continue;
    const ids = items.map(i=>i.identity?.id ?? i.id);
    if (new Set(ids).size !== ids.length) add('SF-L1-IDENTITY-003','manifests/'+name+'.json','Duplicate identifier');
  }
  for(const item of manifests['component-catalog']?.items ?? []) {
    if (item.native.allowedComponentPath !== '/libs/'+item.native.resourceType || item.native.coreComponentsBaseline !== site.coreComponentsBaseline) add('SF-L1-CATALOG-001','manifests/component-catalog.json','Native component identity mismatch: '+item.identity.id);
  }
  const filter = 'site/src/main/content/META-INF/vault/filter.xml';
  let roots = [];
  try {
    const xml = parseXml(await readFile(join(project,filter),'utf8'));
    if (xml.name !== 'workspaceFilter' || xml.attributes.version !== '1.0' || xml.children.some(n=>n.name !== 'filter' || n.children.length || Object.keys(n.attributes).some(k=>k !== 'root'))) throw new Error('Unsupported workspace filter shape');
    roots = xml.children.map(n=>n.attributes.root);
    if (roots.some(r=>!allowed.includes(r)) || !same(roots,site.implementedScopes)) throw new Error('Filter roots must exactly match implemented tenant scopes');
  } catch(error) {add('SF-L1-SCOPE-002',filter,error.message);}
  const jcrRoot = join(project,'site/src/main/content/jcr_root');
  const nodes = new Map();
  try {
    for (const path of await walk(jcrRoot)) {
      const source = relative(project,path).split(sep).join('/');
      try {
        const parts = relative(jcrRoot,path).split(sep);
        if (parts.pop() !== '.content.xml') throw new Error('Unsupported payload file in skeleton');
        const nodePath = '/'+parts.map(decodeSegment).join('/');
        if (!allowed.some(s=>under(nodePath,s)) || !roots.some(s=>under(nodePath,s))) throw new Error('Resource outside allowed and filtered scopes: '+nodePath);
        const xml = parseXml(await readFile(path,'utf8'));
        if (xml.uri !== jcr || xml.local !== 'root') throw new Error('Expected jcr:root');
        const visit = (node,current) => {
          if (nodes.has(current)) throw new Error('Duplicate resource: '+current);
          if (!node.attributes['jcr:primaryType']) throw new Error('Missing jcr:primaryType: '+current);
          const properties = Object.fromEntries(Object.entries(node.attributes).filter(([k])=>k!=='xmlns'&&!k.startsWith('xmlns:')).map(([k,v])=>[k,parseProperty(v)]));
          nodes.set(current,{path:current,properties,source});
          for(const child of node.children) {
            if (!/^[a-zA-Z0-9][a-zA-Z0-9.-]*$/.test(child.name)) throw new Error('Unsupported nested node name: '+child.name);
            visit(child,current+'/'+child.name);
          }
        };
        visit(xml,nodePath);
      } catch(error) {add('SF-L1-DOCVIEW-001',source,error.message);}
    }
  } catch(error) {add('SF-L1-DOCVIEW-001','site/src/main/content/jcr_root',error.message);}
  for(const scope of roots) if(!nodes.has(scope)) add('SF-L1-SCOPE-003',filter,'Filtered root has no declared resource: '+scope);
  const acdl = nodes.get('/conf/'+id+'/sling:configs/'+configName)?.properties;
  if (!acdl || acdl.enabled?.type !== 'Boolean' || acdl.enabled.value !== true || site.configuration.dataLayer.enabled !== true || site.configuration.dataLayer.skipClientlibInclude !== false || site.configuration.dataLayer.objectName !== 'adobeDataLayer' || (acdl.skipClientlibInclude && (acdl.skipClientlibInclude.type !== 'Boolean' || acdl.skipClientlibInclude.value !== false)) || (acdl.name && acdl.name.value !== 'adobeDataLayer')) add('SF-L1-CONFIG-001','site/src/main/content/jcr_root','Expected native Data Layer configuration missing or inconsistent');
  return issues;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const issues = await validate();
  console.log(JSON.stringify({stage:'skeleton',level:'L1',status:issues.length?'failed':'passed',issues,limitations:['DocView subset only','No package or AEM runtime validation','L2/L3 not implemented']},null,2));
  process.exitCode = issues.length ? 1 : 0;
}
