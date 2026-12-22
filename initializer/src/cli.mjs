import {readFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {createInterface} from 'node:readline/promises';
import {normalizeConfiguration, parseConfiguration} from './config.mjs';
import {initializerVersion} from './package-metadata.mjs';

const help = `create-aem-site-template — initializer privé

Usage :
  create-aem-site-template init [--output <dossier>]
  create-aem-site-template validate --config <fichier.json>
  create-aem-site-template generate --config <fichier.json> --output <dossier>
  create-aem-site-template --help | --version

La génération ne télécharge, n’installe et ne construit rien.
`;

function parseCommand(command, args) {
  const allowed = command === 'init' ? ['output']
    : command === 'validate' ? ['config']
      : command === 'generate' ? ['config', 'output'] : [];
  if (!allowed.length) throw new Error(`Unknown command: ${command}`);
  const seen = new Set();
  for (const argument of args) {
    if (!argument.startsWith('--')) continue;
    const name = argument.slice(2).split('=', 1)[0];
    if (seen.has(name)) throw new Error(`Duplicate argument: --${name}`);
    seen.add(name);
  }
  let values;
  try {
    ({values} = parseArgs({
      args,
      options: Object.fromEntries(allowed.map(name => [name, {type: 'string'}])),
      strict: true,
      allowPositionals: false
    }));
  } catch (error) {
    throw new Error(`Invalid arguments: ${error.message}`);
  }
  if (command === 'init' && values.config !== undefined) throw new Error('init does not accept --config');
  if (command === 'validate' && values.config === undefined) throw new Error('validate requires --config <fichier.json>');
  if (command === 'generate' && (values.config === undefined || values.output === undefined)) {
    throw new Error('generate requires --config <fichier.json> and --output <dossier>');
  }
  return values;
}

async function ask(readline, question, fallback) {
  const answer = await readline.question(`${question}${fallback === undefined ? '' : ` [${fallback}]`}: `);
  return answer || fallback;
}

export async function promptConfiguration({input = process.stdin, output = process.stdout} = {}) {
  const readline = createInterface({input, output});
  try {
    const id = await ask(readline, 'Identifiant du template', undefined);
    const language = await ask(readline, 'Langues (en, fr, en-fr)', 'en-fr');
    const profile = await ask(readline, 'Profil (essential, starter)', 'starter');
    const showcaseAnswer = await ask(readline, 'Inclure Showcase (oui/non)', 'non');
    if (!['oui', 'non', 'o', 'n', 'yes', 'no'].includes(showcaseAnswer.toLowerCase())) {
      throw new Error('Réponse Showcase invalide : utiliser oui ou non');
    }
    const content = {
      language,
      profile,
      showcase: ['oui', 'o', 'yes'].includes(showcaseAnswer.toLowerCase())
    };
    if (language === 'en-fr') {
      content.defaultLanguage = await ask(readline, 'Langue par défaut (en, fr)', 'en');
    }
    content.homeSlug = {};
    if (language !== 'fr') content.homeSlug.en = await ask(readline, 'Slug Home anglais', 'home');
    if (language !== 'en') content.homeSlug.fr = await ask(readline, 'Slug Home français', 'accueil');
    const templateVersion = await ask(readline, 'Version du template', '0.1.0');
    const raw = {
      template: {
        id,
        title: await ask(readline, 'Titre', id),
        description: await ask(readline, 'Description', 'AEM Site Template'),
        createdBy: await ask(readline, 'Créé par', 'Everyday Normal Dev'),
        version: templateVersion
      },
      tenant: {
        id: await ask(readline, 'Identifiant du tenant', id),
        groupId: await ask(readline, 'Group ID Maven', `local.${id}`)
      },
      theme: {
        name: await ask(readline, 'Nom du thème', `${id}-theme`),
        version: await ask(readline, 'Version du thème', templateVersion)
      },
      content
    };
    return normalizeConfiguration(raw);
  } finally {
    readline.close();
  }
}

async function loadConfiguration(path) {
  let text;
  try {
    text = await readFile(path, 'utf8');
  } catch (error) {
    throw new Error(`Cannot read configuration ${path}: ${error.message}`);
  }
  return parseConfiguration(text);
}

function utilityMode(argv) {
  const flags = argv.filter(argument => ['--help', '-h', '--version', '-v'].includes(argument));
  if (!flags.length) return undefined;
  if (argv.length === 1 && flags.length === 1) {
    if (flags[0] === '--help' || flags[0] === '-h') return 'help';
    return 'version';
  }
  if (argv.length === 2 && flags.length === 1 &&
      ['init', 'validate', 'generate'].includes(argv[0]) &&
      (flags[0] === '--help' || flags[0] === '-h')) return 'help';
  throw new Error('Help and version flags must be used alone (or help after one command)');
}

export async function runCli(argv = process.argv.slice(2), io = process) {
  try {
    const mode = utilityMode(argv);
    if (mode === 'help') {
      io.stdout.write(help);
      return 0;
    }
    if (mode === 'version') {
      io.stdout.write(`${initializerVersion}\n`);
      return 0;
    }
    let command = argv[0];
    let args = argv.slice(1);
    if (!command) {
      if (!io.stdin.isTTY) throw new Error('No command in non-interactive mode; use generate --config <json> --output <dir>');
      command = 'init';
      args = [];
    } else if (command.startsWith('-')) {
      command = 'init';
      args = argv;
    }
    const values = parseCommand(command, args);
    if (command === 'init') {
      if (!io.stdin.isTTY) throw new Error('init requires an interactive TTY');
      const configuration = await promptConfiguration({input: io.stdin, output: io.stdout});
      const {generateProject} = await import('./generate.mjs');
      const result = await generateProject(configuration, values.output ?? configuration.template.id);
      io.stdout.write(`Projet créé : ${result.target}\n`);
      return 0;
    }
    const configuration = await loadConfiguration(values.config);
    if (command === 'validate') {
      io.stdout.write('Configuration valide.\n');
      return 0;
    }
    const {generateProject} = await import('./generate.mjs');
    const result = await generateProject(configuration, values.output);
    io.stdout.write(`Projet créé : ${result.target}\n`);
    return 0;
  } catch (error) {
    io.stderr.write(`Erreur : ${error.message}\n`);
    return 1;
  }
}

export {help};
