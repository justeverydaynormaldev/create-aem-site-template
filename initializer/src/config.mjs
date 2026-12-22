import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import Ajv from 'ajv';
import {parsePackageSelection} from '../../reference-project/scripts/package-selection.mjs';

const schema = JSON.parse(readFileSync(fileURLToPath(new URL('./config.schema.json', import.meta.url)), 'utf8'));
const schemaVersion = Number(/:v(\d+)$/u.exec(schema.$id)?.[1]);
if (!Number.isSafeInteger(schemaVersion) || schemaVersion < 1) {
  throw new Error('Configuration schema must declare a versioned $id');
}

const ajv = new Ajv({allErrors: true, strict: true});
const validateSchema = ajv.compile(schema);
const cleanText = value => typeof value === 'string' && !/[\u0000-\u001f\u007f]/u.test(value);

function assertNoDuplicateKeys(json) {
  let index = 0;
  const whitespace = () => {
    while (/\s/u.test(json[index] ?? '')) index++;
  };
  const string = () => {
    const start = index++;
    while (index < json.length) {
      if (json[index] === '\\') {
        index += 2;
      } else if (json[index++] === '"') {
        return JSON.parse(json.slice(start, index));
      }
    }
    throw new Error('Configuration contains an unterminated JSON string');
  };
  const value = () => {
    whitespace();
    if (json[index] === '{') {
      index++;
      whitespace();
      const keys = new Set();
      if (json[index] === '}') {
        index++;
        return;
      }
      while (index < json.length) {
        whitespace();
        if (json[index] !== '"') throw new Error('Configuration must be valid JSON');
        const key = string();
        if (keys.has(key)) throw new Error(`Duplicate configuration key: ${key}`);
        keys.add(key);
        whitespace();
        if (json[index++] !== ':') throw new Error('Configuration must be valid JSON');
        value();
        whitespace();
        const delimiter = json[index++];
        if (delimiter === '}') return;
        if (delimiter !== ',') throw new Error('Configuration must be valid JSON');
      }
      throw new Error('Configuration must be valid JSON');
    }
    if (json[index] === '[') {
      index++;
      whitespace();
      if (json[index] === ']') {
        index++;
        return;
      }
      while (index < json.length) {
        value();
        whitespace();
        const delimiter = json[index++];
        if (delimiter === ']') return;
        if (delimiter !== ',') throw new Error('Configuration must be valid JSON');
      }
      throw new Error('Configuration must be valid JSON');
    }
    if (json[index] === '"') {
      string();
      return;
    }
    while (index < json.length && !/[\s,[\]{}]/u.test(json[index])) index++;
  };
  value();
  whitespace();
  if (index !== json.length) throw new Error('Configuration must be valid JSON');
}

export async function parseConfiguration(json) {
  assertNoDuplicateKeys(json);
  let raw;
  try {
    raw = JSON.parse(json);
  } catch (error) {
    throw new Error(`Invalid JSON configuration: ${error.message}`);
  }
  return normalizeConfiguration(raw);
}

export async function normalizeConfiguration(raw) {
  if (!validateSchema(raw)) {
    const details = validateSchema.errors
      .map(error => `${error.instancePath || '/'} ${error.message}`)
      .join('; ');
    throw new Error(`Invalid configuration: ${details}`);
  }
  for (const [path, value] of [
    ['/template/id', raw.template.id],
    ['/template/title', raw.template.title],
    ['/template/description', raw.template.description],
    ['/template/createdBy', raw.template.createdBy],
    ['/tenant/id', raw.tenant?.id],
    ['/tenant/groupId', raw.tenant?.groupId],
    ['/theme/name', raw.theme?.name],
    ['/content/homeSlug/en', raw.content?.homeSlug?.en],
    ['/content/homeSlug/fr', raw.content?.homeSlug?.fr]
  ]) {
    if (value !== undefined && !cleanText(value)) {
      throw new Error(`Invalid configuration value at ${path}: control characters are not allowed`);
    }
  }

  const language = raw.content?.language ?? 'en-fr';
  const profile = raw.content?.profile ?? 'starter';
  const showcase = raw.content?.showcase ?? false;
  const selection = parsePackageSelection([
    '--language', language,
    '--profile', profile,
    ...(showcase ? ['--showcase'] : [])
  ]);
  const defaultLanguage = raw.content?.defaultLanguage ??
    (selection.languageIds.length === 1 ? selection.languageIds[0] : 'en');
  if (!selection.languageIds.includes(defaultLanguage)) {
    throw new Error('content.defaultLanguage must be one of the selected languages');
  }

  const templateId = raw.template.id;
  const {normalizeIdentity} = await import('../../reference-project/scripts/identity-remapping.mjs');
  const identity = normalizeIdentity({
    templateId,
    tenantId: raw.tenant?.id ?? templateId,
    npmName: templateId,
    title: raw.template.title ?? templateId,
    description: raw.template.description ?? 'AEM Site Template',
    createdBy: raw.template.createdBy ?? 'Everyday Normal Dev',
    version: raw.template.version ?? '0.1.0',
    groupId: raw.tenant?.groupId ?? `local.${templateId}`,
    themeName: raw.theme?.name ?? `${templateId}-theme`,
    themeVersion: raw.theme?.version ?? raw.template.version ?? '0.1.0',
    defaultLanguage,
    homeSlugs: {
      en: raw.content?.homeSlug?.en ?? 'home',
      fr: raw.content?.homeSlug?.fr ?? 'accueil'
    }
  }, templateId);
  return Object.freeze({
    identity,
    selection,
    schemaVersion,
    template: Object.freeze({
      id: identity.templateId,
      title: identity.title,
      description: identity.description,
      createdBy: identity.createdBy,
      version: identity.version
    }),
    tenant: Object.freeze({id: identity.tenantId, groupId: identity.groupId}),
    theme: Object.freeze({name: identity.themeName, version: identity.themeVersion}),
    content: Object.freeze({
      language: selection.language,
      profile: selection.profile,
      showcase: selection.includeShowcase,
      defaultLanguage: identity.defaultLanguage,
      homeSlug: identity.homeSlugs
    })
  });
}

export {schema as configurationSchema};
