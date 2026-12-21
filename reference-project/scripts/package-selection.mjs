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

export function packageOutputDirectory(root, selection) {
  const dist = join(root, 'dist');
  const isDefault = selection.language === 'en-fr' && selection.profile === 'starter' && !selection.includeShowcase;
  return isDefault ? dist : join(dist, 'profiles', selection.key);
}
