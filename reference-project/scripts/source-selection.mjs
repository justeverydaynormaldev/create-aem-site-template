export const themePaths = Object.freeze([
  '.gitignore', '.env.example', 'README.md', 'package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts',
  '.github/copilot-instructions.md', '.github/agents/theme.agent.md',
  '.github/skills/core-skinning/SKILL.md', '.github/skills/tokens-and-hooks/SKILL.md',
  'src/theme.ts', 'src/theme.scss', 'src/components/_content.scss', 'src/components/_navigation.scss',
  'src/components/_teaser.scss', 'src/foundations/_base.scss', 'src/layout/_container.scss',
  'src/tokens/_context.scss', 'src/tokens/_primitives.scss', 'src/tokens/_semantic.scss'
]);

export const projectRootEntries = Object.freeze([
  '.gitattributes', '.github', '.gitignore', '.nvmrc', 'README.md', 'docs', 'lab', 'manifests',
  'package-lock.json', 'package.json', 'playwright.config.mjs', 'scripts', 'site', 'tests', 'theme'
]);

export const excludedProjectPaths = Object.freeze([
  '.github/agents/initializer-maintainer.agent.md'
]);
