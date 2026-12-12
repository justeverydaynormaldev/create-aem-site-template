#!/usr/bin/env python3
"""Compléter explicitement un repository privé existant via GitHub CLI."""
import argparse
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPO = 'justeverydaynormaldev/aem-site-template-archetype'
OWNER = REPO.split('/')[0]


def run(*args):
    return subprocess.run(args, cwd=ROOT, check=True, text=True, stdout=subprocess.PIPE).stdout.strip()


def gh(*args):
    return run('gh', *args)


def data(name):
    return json.loads((ROOT / 'github' / (name + '.json')).read_text(encoding='utf-8'))


def auth():
    if gh('api', 'user', '--jq', '.login') != OWNER:
        raise RuntimeError('Le compte GitHub actif doit être ' + OWNER)


def assert_private_target():
    info = json.loads(gh('repo', 'view', REPO, '--json', 'nameWithOwner,isPrivate'))
    if info != {'nameWithOwner': REPO, 'isPrivate': True}:
        raise RuntimeError('Repository cible incorrect ou non privé')
    origin = run('git', 'remote', 'get-url', 'origin')
    allowed = {f'https://github.com/{REPO}', f'https://github.com/{REPO}.git',
               f'git@github.com:{REPO}.git', f'ssh://git@github.com/{REPO}.git'}
    if origin not in allowed:
        raise RuntimeError('Le remote origin doit pointer vers le nouveau projet')


def configure():
    assert_private_target()
    gh('repo', 'edit', REPO, '--enable-issues', '--enable-wiki=false',
       '--enable-squash-merge', '--enable-merge-commit=false', '--enable-rebase-merge=false',
       '--delete-branch-on-merge')
    existing = json.loads(gh('label', 'list', '--repo', REPO, '--limit', '1000', '--json', 'name'))
    for label in data('labels'):
        if label['name'] not in {x['name'] for x in existing}:
            gh('label', 'create', label['name'], '--repo', REPO, '--color', label['color'],
               '--description', label['description'])
    pages = json.loads(gh('api', '--paginate', '--slurp', f'repos/{REPO}/milestones?state=all&per_page=100'))
    milestones = {x['title']: x['number'] for page in pages for x in page}
    for item in data('milestones'):
        if item['title'] not in milestones:
            result = json.loads(gh('api', '--method', 'POST', f'repos/{REPO}/milestones',
                                   '-f', 'title=' + item['title'], '-f', 'description=' + item['description']))
            milestones[item['title']] = result['number']
    existing = json.loads(gh('issue', 'list', '--repo', REPO, '--state', 'all', '--limit', '1000',
                             '--json', 'title,number,labels,milestone'))
    for item in data('backlog'):
        matches = [x for x in existing if x['title'] == item['title']]
        if len(matches) > 1:
            raise RuntimeError('Titres dupliqués : ' + item['title'])
        if matches:
            issue = matches[0]
            args = ['issue', 'edit', str(issue['number']), '--repo', REPO]
            changes = []
            labels = {x['name'] for x in issue['labels']}
            for label in item['labels']:
                if label not in labels:
                    changes += ['--add-label', label]
            if item['milestone'] and not issue['milestone']:
                changes += ['--milestone', item['milestone']]
            if changes:
                print(gh(*args, *changes))
            continue
        args = ['issue', 'create', '--repo', REPO, '--title', item['title'], '--body', item['body']]
        for label in item['labels']:
            args += ['--label', label]
        if item['milestone']:
            args += ['--milestone', item['milestone']]
        print(gh(*args))
    print('Settings et backlog traités. Suivre docs/github.md pour Project, Rulesets et sécurité.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--configure', action='store_true', required=True)
    parser.parse_args()
    auth()
    configure()


if __name__ == '__main__':
    try:
        main()
    except (RuntimeError, OSError, subprocess.CalledProcessError, ValueError) as exc:
        raise SystemExit(f'Bootstrap interrompu : {exc}. Vérifier l’état distant avant toute reprise.')
