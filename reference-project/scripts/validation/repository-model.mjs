import { readFile, readdir, lstat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, relative, sep } from 'node:path';
import { SaxesParser } from 'saxes';

// Préfixes canoniques du périmètre AEM natif. Les namespaces inconnus
// sont refusés jusqu'à extension explicite du contrat.
const namespaces = new Map([
  ['http://www.jcp.org/jcr/1.0', 'jcr'],
  ['http://www.jcp.org/jcr/nt/1.0', 'nt'],
  ['http://www.jcp.org/jcr/mix/1.0', 'mix'],
  ['http://www.day.com/jcr/cq/1.0', 'cq'],
  ['http://sling.apache.org/jcr/sling/1.0', 'sling'],
  ['internal', 'rep'],
  ['http://www.day.com/dam/1.0','dam'],
  ['http://www.adobe.com/jcr/granite/1.0','granite'],
  ['http://purl.org/dc/elements/1.1/','dc'],
  ['http://ns.adobe.com/tiff/1.0/','tiff'],
  ['http://www.jcp.org/jcr/sv/1.0', 'sv'],
  ['http://www.day.com/jcr/vault/1.0', 'vlt']
]);
const jcr = 'http://www.jcp.org/jcr/1.0';
const xmlns = 'http://www.w3.org/2000/xmlns/';
const supportedTypes = new Set(['Undefined','String','Boolean','Long','Name','Path','Reference','WeakReference','URI','Date','Double','Decimal']);
const minLong = -(2n ** 63n);
const maxLong = 2n ** 63n - 1n;
export const under = (path, scope) => path === scope || path.startsWith(scope + '/');

function checkedSegment(value) {
  if (!value || value === '.' || value === '..' || /[\/\\[\]*|\u0000-\u001f\u007f]/u.test(value) || value.startsWith(' ') || value.endsWith(' ')) {
    throw new Error('Illegal repository name: ' + JSON.stringify(value));
  }
  // Périmètre volontairement limité aux noms locaux sans ':' et aux QName usuels.
  if (value.includes(':')) {
    const parts = value.split(':');
    if (parts.length !== 2 || ![...namespaces.values()].includes(parts[0]) || !parts[1]) throw new Error('Unsupported qualified name: ' + value);
  }
  return value;
}

export function decodeSegment(segment) {
  if (/%(?![0-9a-f]{2})/i.test(segment)) throw new Error('Malformed platform escape: ' + segment);
  if (/\.(dir|binary)$/.test(segment)) throw new Error('Unsupported FileVault special file: ' + segment);
  // Les séparateurs de namespace non échappés sont interprétés avant
  // les %xx : un underscore échappé ne devient pas un séparateur.
  let decoded = segment;
  if (segment.startsWith('__')) decoded = segment.slice(1);
  else if (/^_[^_]+_/.test(segment)) decoded = segment.replace(/^_([^_]+)_/, '$1:');
  decoded = decoded.replace(/%([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex,16)));
  return checkedSegment(decoded);
}

export function decodeXmlLocalName(local) {
  // ISO9075 : décodage en un seul passage, sans double expansion.
  return checkedSegment(local.replace(/_x([0-9a-f]{4})_/gi, (_, hex) => String.fromCharCode(parseInt(hex,16))));
}
function qualified(uri, local) {
  const name = decodeXmlLocalName(local);
  if (name.includes(':')) throw new Error('Colon in XML local name');
  if (!uri) return name;
  const prefix = namespaces.get(uri);
  if (!prefix) throw new Error('Unsupported XML namespace: ' + uri);
  return prefix + ':' + name;
}

export function parseXml(text) {
  const parser = new SaxesParser({xmlns:true});
  const stack = [];
  let document;
  parser.on('doctype', () => { throw new Error('DOCTYPE forbidden'); });
  parser.on('error', error => { throw error; });
  parser.on('opentag', tag => {
    const bindings = {...(stack.at(-1)?.bindings ?? {}), ...tag.ns};
    const entries = Object.values(tag.attributes).filter(a=>a.uri!==xmlns).map(a=>[qualified(a.uri,a.local),a.value]);
    if (new Set(entries.map(([name])=>name)).size !== entries.length) throw new Error('Duplicate decoded property name');
    const node = {name:tag.name, uri:tag.uri, local:tag.local, bindings,
      attributes:Object.fromEntries(entries),
      children:[], text:''};
    if (stack.length) stack.at(-1).children.push(node);
    else document = node;
    stack.push(node);
  });
  const collect = value => {
    if (stack.length) stack.at(-1).text += value;
  };
  parser.on('text', collect);
  parser.on('cdata', collect);
  parser.on('closetag', () => stack.pop());
  parser.write(text).close();
  if (!document) throw new Error('Missing XML root');
  return document;
}

// Analyse lexicale DocView, sans déduire un type JCR d'une chaîne non typée.
// Les Long hors plage sûre JS sont conservés comme chaînes décimales exactes.
export function parseProperty(raw, name = '', bindings = {}) {
  let type = 'Undefined', body = raw;
  const explicit = raw.startsWith('{');
  if (explicit) {
    const match = /^\{([^}]+)\}/.exec(raw);
    if (!match || !supportedTypes.has(match[1])) throw new Error('Unsupported DocView type: ' + raw);
    type = match[1];
    body = raw.slice(match[0].length);
  }
  if (name === 'jcr:primaryType' || name === 'jcr:mixinTypes') {
    if (type !== 'Undefined' && type !== 'Name') throw new Error('Expected Name property: ' + name);
    type = 'Name';
  }
  const multi = body.startsWith('[');
  if (multi && !body.endsWith(']')) throw new Error('Unterminated DocView array');
  const input = multi ? body.slice(1,-1) : body;
  const values = [];
  let value = '';
  for (let i=0;i<input.length;i++) {
    const c = input[i];
    if (c === '\\') {
      const next = input[++i];
      if (next === undefined) throw new Error('Dangling DocView escape');
      if (next === 'u') {
        const hex = input.slice(i+1,i+5);
        if (!/^[0-9a-f]{4}$/i.test(hex)) throw new Error('Invalid DocView unicode escape');
        value += String.fromCharCode(parseInt(hex,16));
        i += 4;
      } else if (next === '0' && multi && input === '\\0') {
        // Valeur vide unique distincte du tableau vide [].
      } else if (['\\',',','[',']','{','}'].includes(next)) value += next;
      else throw new Error('Unsupported DocView escape: \\' + next);
    } else if (multi && c === ',') {
      values.push(value); value = '';
    } else value += c;
  }
  if (!multi || input.length) values.push(value);
  const convert = item => {
    if (type === 'Boolean') {
      if (!['true','false'].includes(item)) throw new Error('Invalid Boolean');
      return item === 'true';
    }
    if (type === 'Long') {
      if (!/^-?\d+$/.test(item)) throw new Error('Invalid Long');
      const n = BigInt(item);
      if (n < minLong || n > maxLong) throw new Error('Long out of range');
      return Number.isSafeInteger(Number(n)) ? Number(n) : n.toString();
    }
    if (type === 'Name') {
      const match = /^([^:]+):([^:]+)$/.exec(item);
      if (match) {
        const uri = bindings[match[1]];
        if (uri) {
          const prefix = namespaces.get(uri);
          if (!prefix) throw new Error('Unsupported Name namespace: ' + uri);
          return checkedSegment(prefix + ':' + match[2]);
        }
      }
      return checkedSegment(item);
    }
    // Les autres types explicites sont préservés lexicalement; leur
    // validité sémantique est du ressort de FileVault/JCR.
    return item;
  };
  return {type, multi, explicit, value:multi ? values.map(convert) : convert(values[0])};
}

export async function walkFiles(dir) {
  const stat = await lstat(dir);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('Expected real directory: ' + dir);
  const out = [];
  async function walk(path) {
    for (const entry of await readdir(path,{withFileTypes:true})) {
      const child = join(path,entry.name);
      if (entry.isSymbolicLink()) throw new Error('Symlink forbidden: ' + child);
      if (entry.isDirectory()) await walk(child);
      else if (entry.isFile()) out.push(child);
      else throw new Error('Unsupported filesystem entry: ' + child);
    }
  }
  await walk(dir);
  return out.sort();
}

export async function readRepositoryModel(project, allowedScopes, filteredScopes) {
  const jcrRoot = join(project,'site/src/main/content/jcr_root');
  const nodes = new Map(), issues = [], binaries = new Map();
  const sourceOf = path => relative(project,path).split(sep).join('/');
  const add = (source,error) => issues.push({source,message:error.message});
  let files;
  try { files = await walkFiles(jcrRoot); }
  catch(error) { add('site/src/main/content/jcr_root',error); return {nodes,issues,binaries}; }
  for (const path of files) {
    const source = sourceOf(path);
    const staged = new Map();
    try {
      const parts = relative(jcrRoot,path).split(sep);
      const filename=parts.pop();
      const damScope=allowedScopes.find(s=>s.startsWith('/content/dam/'));
      const isOriginal=filename==='original'&&parts.at(-1)==='renditions'&&parts.at(-2)==='_jcr_content';
      const isCompanion=filename==='.content.xml'&&parts.at(-1)==='original.dir'&&parts.at(-2)==='renditions'&&parts.at(-3)==='_jcr_content';
      if(isCompanion) parts[parts.length-1]='original';
      if(isOriginal) parts.push('original');
      if(filename!=='.content.xml'&&!isOriginal) throw new Error('Unsupported payload file at this stage');
      const nodePath='/'+parts.map(decodeSegment).join('/');
      if(isOriginal||isCompanion){
        if(!damScope||!under(nodePath,damScope)||!filteredScopes.some(s=>under(nodePath,s))||!/(?:\.(?:jpg|png|pdf)|\/legal\/LICENSE\.txt)\/jcr:content\/renditions\/original$/.test(nodePath)) throw new Error('Unsupported original rendition path: '+nodePath);
      }
      if(isOriginal){
        if(binaries.has(nodePath)) throw new Error('Duplicate binary resource: '+nodePath);
        const bytes=await readFile(path);
        binaries.set(nodePath,{path:nodePath,source,bytes,size:bytes.length,checksum:createHash('sha256').update(bytes).digest('hex')});
        continue;
      }
      const xml = parseXml(await readFile(path,'utf8'));
      if (xml.uri !== jcr || xml.local !== 'root') throw new Error('Expected jcr:root');
      const visit = (node,current) => {
        if (!allowedScopes.some(s=>under(current,s)) || !filteredScopes.some(s=>under(current,s))) throw new Error('Resource outside allowed and filtered scopes: '+current);
        if (nodes.has(current) || staged.has(current)) throw new Error('Duplicate resource: '+current);
        if (node.text.trim()) throw new Error('Unexpected DocView text content: '+current);
        const properties = Object.fromEntries(Object.entries(node.attributes).map(([k,v])=>[k,parseProperty(v,k,node.bindings)]));
        const primary = properties['jcr:primaryType'];
        if (!primary || primary.multi || primary.type !== 'Name') throw new Error('Missing or invalid jcr:primaryType: '+current);
        const children = node.children.map(child=>qualified(child.uri,child.local));
        staged.set(current,{path:current,primaryType:primary.value,properties,source,inlineChildren:children});
        node.children.forEach((child,i)=>visit(child,current+'/'+children[i]));
      };
      visit(xml,nodePath);
      for (const [key,node] of staged) nodes.set(key,node);
    } catch(error) { add(source,error); }
  }
  return {nodes,issues,binaries};
}
