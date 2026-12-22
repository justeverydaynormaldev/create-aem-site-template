import assert from 'node:assert/strict';
import {PassThrough, Writable} from 'node:stream';
import {test} from 'node:test';
import {normalizeConfiguration, parseConfiguration} from '../src/config.mjs';
import {promptConfiguration} from '../src/cli.mjs';

const base = {template: {id: 'northstar'}};

test('normalizes all documented defaults through the shared identity and profile contracts', async () => {
  const normalized = await normalizeConfiguration(base);
  assert.deepEqual(normalized.template, {
    id: 'northstar',
    title: 'northstar',
    description: 'AEM Site Template',
    createdBy: 'Everyday Normal Dev',
    version: '0.1.0'
  });
  assert.deepEqual(normalized.tenant, {id: 'northstar', groupId: 'local.northstar'});
  assert.deepEqual(normalized.theme, {name: 'northstar-theme', version: '0.1.0'});
  assert.deepEqual(normalized.content, {
    language: 'en-fr',
    profile: 'starter',
    showcase: false,
    defaultLanguage: 'en',
    homeSlug: {en: 'home', fr: 'accueil'}
  });
});

test('accepts the approved fields and keeps template and tenant identities independent', async () => {
  const normalized = await normalizeConfiguration({
    template: {id: 'northstar-template', title: 'Northstar & Co', version: '1.2.3'},
    tenant: {id: 'northstar', groupId: 'org.example.northstar'},
    theme: {name: 'northstar-theme', version: '2.0.0'},
    content: {
      language: 'fr',
      profile: 'essential',
      defaultLanguage: 'fr',
      homeSlug: {fr: 'bienvenue'}
    }
  });
  assert.notEqual(normalized.identity.templateId, normalized.identity.tenantId);
  assert.equal(normalized.identity.title, 'Northstar & Co');
  assert.equal(normalized.content.defaultLanguage, 'fr');
  assert.equal(normalized.content.homeSlug.fr, 'bienvenue');
});

test('rejects unknown keys, duplicate JSON keys, unsupported values and semantic collisions', async () => {
  await assert.rejects(normalizeConfiguration({...base, extra: true}), /additional properties/);
  await assert.rejects(parseConfiguration('{"template":{"id":"northstar","id":"southstar"}}'), /Duplicate configuration key/);
  await assert.rejects(normalizeConfiguration({template: {id: 'northstar'}, content: {language: 'de'}}), /must be equal to one of the allowed values/);
  await assert.rejects(normalizeConfiguration({template: {id: 'northstar'}, content: {profile: 'essential', showcase: true}}), /Essential \+ Showcase/);
  await assert.rejects(normalizeConfiguration({template: {id: 'northstar'}, content: {language: 'en', defaultLanguage: 'fr'}}), /one of the selected languages/);
  await assert.rejects(normalizeConfiguration({template: {id: 'northstar'}, content: {homeSlug: {en: 'about'}}}), /Home slug collides/);
  await assert.rejects(normalizeConfiguration({template: {id: 'CON'}}), /Invalid templateId/);
  await assert.rejects(normalizeConfiguration({template: {id: 'northstar'}, tenant: {id: 'con'}}), /Invalid tenantId/);
  await assert.rejects(normalizeConfiguration({template: {id: 'northstar'}, content: {homeSlug: {en: 'nul'}}}), /portable path segments/);
  await assert.rejects(normalizeConfiguration({template: {id: 'northstar', version: 'v1'}}), /Invalid template version/);
  await assert.rejects(normalizeConfiguration({template: {id: 'northstar', version: '1.0.0-01'}}), /Invalid template version/);
  await assert.rejects(normalizeConfiguration({template: {id: 'northstar', version: '1.0.0-a..b'}}), /Invalid template version/);
});

test('interactive answers normalize to the same configuration as JSON', async () => {
  const answers = [
    'northstar-template', 'en-fr', 'starter', 'non', 'fr', 'start-here', 'bienvenue',
    '1.2.3', 'Northstar & Co', 'Site bilingue', 'A maintainer', 'northstar',
    'org.example.northstar', 'northstar-theme', '2.0.0'
  ];
  const input = new PassThrough();
  const output = new Writable({
    write(_chunk, _encoding, callback) {
      const answer = answers.shift();
      if (answer === undefined) {
        callback(new Error('Interactive prompt requested more answers than expected'));
        return;
      }
      input.write(`${answer}\n`);
      callback();
    }
  });
  const interactive = await promptConfiguration({input, output});
  input.end();
  const declarative = await parseConfiguration(JSON.stringify({
    template: {
      id: 'northstar-template',
      title: 'Northstar & Co',
      description: 'Site bilingue',
      createdBy: 'A maintainer',
      version: '1.2.3'
    },
    tenant: {id: 'northstar', groupId: 'org.example.northstar'},
    theme: {name: 'northstar-theme', version: '2.0.0'},
    content: {
      language: 'en-fr',
      profile: 'starter',
      showcase: false,
      defaultLanguage: 'fr',
      homeSlug: {en: 'start-here', fr: 'bienvenue'}
    }
  }));
  assert.deepEqual(interactive, declarative);
});
