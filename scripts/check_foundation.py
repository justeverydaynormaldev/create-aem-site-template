#!/usr/bin/env python3
"""Contrôles locaux de cohérence de la gouvernance versionnée."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def validate(root=ROOT):
    required = ['README.md', 'docs/vision.md', 'docs/roadmap.md', 'docs/github.md',
                'docs/provisioning.md', 'docs/adr/0001-architecture.md', 'SECURITY.md',
                'CONTRIBUTING.md', '.github/workflows/ci.yml', '.github/dependabot.yml',
                '.github/release.yml', '.github/copilot-instructions.md',
                '.github/pull_request_template.md', '.github/agents/initializer-maintainer.agent.md',
                '.github/skills/native-first/SKILL.md', 'github/main-ruleset.json',
                'initializer/package.json', 'initializer/package-lock.json',
                'initializer/bin/create-aem-site-template.mjs',
                'initializer/src/config.schema.json', 'initializer/tests/config.test.mjs']
    for path in required:
        if not (root / path).is_file():
            raise ValueError(f'Fichier requis manquant : {path}')
    ruleset = json.loads((root / 'github/main-ruleset.json').read_text(encoding='utf-8'))
    if ruleset['conditions']['ref_name']['include'] != ['refs/heads/main']:
        raise ValueError('Ruleset cible incorrecte')
    package = json.loads((root / 'initializer/package.json').read_text(encoding='utf-8'))
    if (package.get('private') is not True or package.get('type') != 'module' or
            package.get('engines', {}).get('node') != '>=22.12.0' or
            package.get('engines', {}).get('npm') != '10.x' or
            package.get('packageManager') != 'npm@10.9.4' or
            package.get('bin', {}).get('create-aem-site-template') != './bin/create-aem-site-template.mjs'):
        raise ValueError('Contrat du package initializer incorrect')
    print('Foundation valide : fichiers de gouvernance et Ruleset cible')


if __name__ == '__main__':
    validate()
