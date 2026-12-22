import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {themePaths} from '../../scripts/source-selection.mjs';

const root=fileURLToPath(new URL('../..',import.meta.url));
const read=path=>readFile(join(root,path),'utf8');

test('Copilot guidance is local, optional and explicitly packaged for the standalone Theme',async()=>{
 const themeFiles=[
  '.github/copilot-instructions.md',
  '.github/agents/theme.agent.md',
  '.github/skills/core-skinning/SKILL.md',
  '.github/skills/tokens-and-hooks/SKILL.md'
 ];
 const build=await read('scripts/build-package.mjs');
 const declaration=build.match(/import \{themePaths\} from '\.\/source-selection\.mjs';/);
 assert.ok(declaration,'Expected shared explicit Theme source allowlist');
 const allowlist=themePaths;
 for(const path of themeFiles){
  assert.ok(allowlist.includes(path),`${path} must be explicitly allowlisted`);
  assert.ok((await stat(join(root,'theme',path))).isFile(),`${path} must be a regular file`);
 }
 assert.ok(allowlist.every(path=>!path.includes('*')),'Theme allowlist must not use globs');

 const themePackage=JSON.parse(await read('theme/package.json'));
 for(const command of ['typecheck','build','watch'])assert.ok(themePackage.scripts[command]);
 const rootFiles=[
  '.github/copilot-instructions.md',
  '.github/agents/site-template.agent.md',
  '.github/skills/site-foundation-contracts/SKILL.md',
  '.github/skills/core-skinning-tokens/SKILL.md',
  '.github/skills/packaging-qa/SKILL.md'
 ];
 for(const path of [...rootFiles,'theme/README.md',...themeFiles.map(path=>`theme/${path}`)]){
  const content=await read(path);
  assert.doesNotMatch(content,/https?:\/\/github\.com\/justeverydaynormaldev\//,`${path} must not rely on private links`);
  assert.doesNotMatch(content,/#(?:[0-9]+)\b/,`${path} must not reference private issue numbers`);
  assert.doesNotMatch(content,/Copilot is required|AI is required|l'IA est requise/i,`${path} must keep AI optional`);
 }
 const instructions=await read('theme/.github/copilot-instructions.md');
 for(const command of ['npm ci','npm run typecheck','npm run build','npm run watch'])assert.ok(instructions.includes(command));
 const themeReadme=await read('theme/README.md');
 for(const command of ['npm ci','npm run typecheck','npm run build','npm run watch'])assert.ok(themeReadme.includes(command));
 for(const contract of [
  'Core Components 2.33.0',
  'Site Theme Builder 6.0.1',
  'TLS désactivé',
  'binding loopback non explicite',
  'transfert des requêtes non substituées',
  `Ces risques n'ont pas été testés par exposition réseau`,
  `L'activation sécurisée et la qualification runtime sont différées`
 ])assert.ok(themeReadme.includes(contract),`Theme README must preserve ${contract}`);
 assert.match(instructions,/D3 ADAPT/);
 assert.match(instructions,/runtime/);
 for(const path of [
  'docs/native-vertical-slice.md','docs/delivery-integration-guide.md','README.md','.nvmrc','manifests/site-foundation.json',
  'theme/src/tokens/_primitives.scss','theme/src/tokens/_semantic.scss','theme/src/tokens/_context.scss',
  'theme/src/components/','theme/.env.example'
 ])assert.ok((await stat(join(root,path))).isFile()||(await stat(join(root,path))).isDirectory(),`${path} must resolve locally`);
});
