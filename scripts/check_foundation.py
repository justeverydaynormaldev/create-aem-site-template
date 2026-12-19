#!/usr/bin/env python3
"""Contrôles locaux de cohérence des données de provisioning."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def validate(root=ROOT):
    required = ['README.md', 'docs/vision.md', 'docs/roadmap.md', 'docs/github.md',
                'docs/provisioning.md', 'docs/adr/0001-architecture.md', 'SECURITY.md',
                'CONTRIBUTING.md', '.github/workflows/ci.yml', '.github/dependabot.yml',
                '.github/release.yml', '.github/copilot-instructions.md',
                '.github/pull_request_template.md', '.github/agents/initializer-maintainer.agent.md',
                '.github/skills/native-first/SKILL.md']
    for path in required:
        if not (root / path).is_file():
            raise ValueError(f'Fichier requis manquant : {path}')
    def load(name):
        return json.loads((root / 'github' / (name + '.json')).read_text(encoding='utf-8'))
    def unique(items, key):
        values = [item[key] for item in items]
        if len(values) != len(set(values)) or not all(values):
            raise ValueError(f'Valeurs invalides ou dupliquées : {key}')
        return set(values)
    labels = unique(load('labels'), 'name')
    milestones = unique(load('milestones'), 'title')
    issues = load('backlog')
    unique(issues, 'title')
    for issue in issues:
        if not issue['body'] or not set(issue['labels']) <= labels:
            raise ValueError(f'Issue invalide : {issue["title"]}')
        if issue['milestone'] is not None and issue['milestone'] not in milestones:
            raise ValueError(f'Milestone inconnu : {issue["title"]}')
    ruleset = load('main-ruleset')
    if ruleset['conditions']['ref_name']['include'] != ['refs/heads/main']:
        raise ValueError('Ruleset cible incorrecte')
    print(f'Foundation valide : {len(issues)} Issues, {len(milestones)} milestones, {len(labels)} labels')


if __name__ == '__main__':
    validate()
