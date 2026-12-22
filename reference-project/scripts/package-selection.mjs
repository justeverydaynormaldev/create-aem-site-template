import {join} from 'node:path';

const languages = new Set(['en', 'fr', 'en-fr']);
const profiles = new Set(['essential', 'starter']);

export function parsePackageSelection(args) {
  const selection = {language: 'en-fr', profile: 'starter', includeShowcase: false};
  const seen = new Set();
  for (let index = 0; index < args.length; index++) {
    const option = args[index];
    if (option === '--showcase') {
      if (seen.has(option)) throw new Error('Duplicate argument: '+option);
      seen.add(option);
      selection.includeShowcase = true;
      continue;
    }
    if (option !== '--language' && option !== '--profile') throw new Error('Unknown argument: '+option);
    if (seen.has(option)) throw new Error('Duplicate argument: '+option);
    seen.add(option);
    const value = args[++index];
    if (!value || value.startsWith('--')) throw new Error('Missing value for '+option);
    selection[option === '--language' ? 'language' : 'profile'] = value;
  }
  if (!languages.has(selection.language)) throw new Error('Unsupported language selection: '+selection.language);
  if (!profiles.has(selection.profile)) throw new Error('Unsupported content profile: '+selection.profile);
  if (selection.includeShowcase && selection.profile !== 'starter') {
    throw new Error('Essential + Showcase is unsupported; select Starter or omit --showcase');
  }
  selection.languageIds = selection.language === 'en-fr' ? ['en', 'fr'] : [selection.language];
  selection.key = `${selection.profile}-${selection.language}${selection.includeShowcase ? '-showcase' : ''}`;
  return Object.freeze(selection);
}

export function packageSelectionFromManifest(site) {
  if (site?.showcase?.contentMode !== 'distribution') {
    throw new Error('A distribution selection requires contentMode=distribution');
  }
  if (typeof site.includeShowcase !== 'boolean') {
    throw new Error('Distribution manifest includeShowcase must be a boolean');
  }
  if (!Array.isArray(site.localization?.languages) || site.localization.languages.length === 0) {
    throw new Error('Distribution manifest requires at least one selected language');
  }
  const ids = site.localization?.languages?.map(language => language.id);
  const language = ids?.join('-');
  const selection = parsePackageSelection([
    '--language', language,
    '--profile', site.contentProfile,
    ...(site.includeShowcase === true ? ['--showcase'] : [])
  ]);
  if (selection.languageIds.length !== ids.length ||
      selection.languageIds.some((id, index) => id !== ids[index]) ||
      !selection.languageIds.includes(site.localization.defaultLanguage) ||
      site.localization.profile !== (ids.length === 1 ? 'unilingual' : 'multilingual')) {
    throw new Error('Distribution manifest has inconsistent language selection');
  }
  return selection;
}

export function validatePackageIdentity(packageManifest,siteManifest) {
 const hasTemplateId=packageManifest?.templateId!==undefined;
 const hasTenantId=packageManifest?.tenantId!==undefined;
 if(!hasTemplateId&&!hasTenantId){
  if(siteManifest?.showcase?.contentMode==='reference-source')return;
  throw new Error('Distribution package metadata must declare templateId and tenantId');
 }
 if(!hasTemplateId||!hasTenantId)throw new Error('Package identity metadata must declare both templateId and tenantId');
 for(const [packageKey,manifestValue,label] of [
  ['templateId',siteManifest?.identity?.templateId,'template'],
  ['tenantId',siteManifest?.tenant?.id,'tenant']
 ]){
  if(packageManifest?.[packageKey]!==undefined&&packageManifest[packageKey]!==manifestValue){
   throw new Error('Package '+packageKey+' must match the site '+label+' identity');
  }
 }
}

export function resolvePackageSelection(site, args, packageManifest) {
  if (packageManifest !== undefined) validatePackageIdentity(packageManifest,site);
  if (site?.showcase?.contentMode === 'reference-source') {
    return parsePackageSelection(args);
  }
  const manifestSelection = packageSelectionFromManifest(site);
  if (packageManifest !== undefined) {
    const language=site.localization.languages.find(item=>item.id===site.localization.defaultLanguage);
    if (typeof language?.homeSlug !== 'string' || language.homeSlug.length === 0) {
      throw new Error('Distribution manifest default language must have a home slug');
    }
    const expectedOpenItem=`{Path}/${site.localization.defaultLanguage}/${language.homeSlug}`;
    if (packageManifest.siteTemplate?.openItem !== expectedOpenItem) {
      throw new Error('Distribution package siteTemplate.openItem must match its profile manifest: '+expectedOpenItem);
    }
  }
  if (args.length === 0) return manifestSelection;
  const requested = parsePackageSelection(args);
  if (requested.key !== manifestSelection.key) {
    throw new Error('Requested selection must exactly match the distribution manifest; profile expansion is unsupported');
  }
  return manifestSelection;
}

export function portableArtifactName(packageManifest,siteTemplate){
 if(packageManifest.templateId!==undefined||packageManifest.tenantId!==undefined){
  validatePackageIdentity(packageManifest,siteTemplate);
 }
 const templateId=packageManifest.templateId||siteTemplate?.identity?.templateId;
 const base=templateId||packageManifest.name.replace(/^@[^/]+\//,'');
 if(!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(base))throw new Error('Portable artifact base must be a tenant-safe template ID');
 if(!/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(packageManifest.version))throw new Error('Invalid package version');
 return base+'-'+packageManifest.version+'.zip';
}

export function packageOutputDirectory(root, selection, isDistribution = false) {
  const dist = join(root, 'dist');
  if (isDistribution) return dist;
  const isDefault = selection.language === 'en-fr' && selection.profile === 'starter' && !selection.includeShowcase;
  return isDefault ? dist : join(dist, 'profiles', selection.key);
}
