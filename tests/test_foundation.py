import json
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import bootstrap_github as bootstrap
import check_foundation as foundation


class FoundationTests(unittest.TestCase):
    def test_consistency(self):
        foundation.validate()

    def test_invalid_backlog_label(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / 'repo'
            shutil.copytree(ROOT, root, ignore=shutil.ignore_patterns('.git', '__pycache__'))
            path = root / 'github/backlog.json'
            issues = json.loads(path.read_text())
            issues[0]['labels'] = ['unknown']
            path.write_text(json.dumps(issues))
            with self.assertRaises(ValueError):
                foundation.validate(root)

    @patch.object(bootstrap, 'gh', return_value='wrong-account')
    def test_wrong_account(self, gh):
        with self.assertRaises(RuntimeError):
            bootstrap.auth()

    @patch.object(bootstrap, 'gh', return_value=json.dumps({'nameWithOwner': bootstrap.REPO, 'isPrivate': False}))
    def test_public_repo_refused(self, gh):
        with self.assertRaises(RuntimeError):
            bootstrap.assert_private_target()

    @patch.object(bootstrap, 'run', return_value='https://github.com/other/factory.git')
    @patch.object(bootstrap, 'gh', return_value=json.dumps({'nameWithOwner': bootstrap.REPO, 'isPrivate': True}))
    def test_wrong_origin(self, gh, run):
        with self.assertRaises(RuntimeError):
            bootstrap.assert_private_target()

    @patch.object(bootstrap, 'run', return_value='https://github.com/' + bootstrap.REPO + '.git')
    @patch.object(bootstrap, 'gh', return_value=json.dumps({'nameWithOwner': bootstrap.REPO, 'isPrivate': True}))
    def test_private_target(self, gh, run):
        bootstrap.assert_private_target()

    def fake_api(self, incomplete=False):
        def fake(*args):
            if args[:2] == ('label', 'list'):
                return json.dumps(bootstrap.data('labels'))
            if args[:2] == ('api', '--paginate'):
                return json.dumps([[dict(item, number=i+1) for i,item in enumerate(bootstrap.data('milestones'))]])
            if args[:2] == ('issue', 'list'):
                return json.dumps([dict(item, number=i+1,
                    labels=[] if incomplete and i==0 else [{'name': l} for l in item['labels']],
                    milestone=None if incomplete and i==0 else ({'title': item['milestone']} if item['milestone'] else None))
                    for i,item in enumerate(bootstrap.data('backlog'))])
            return ''
        return fake

    @patch.object(bootstrap, 'assert_private_target')
    @patch.object(bootstrap, 'gh')
    def test_configure_existing(self, gh, target):
        gh.side_effect = self.fake_api()
        bootstrap.configure()
        self.assertFalse(any(call.args[:2] in [('issue','create'), ('issue','edit'), ('label','create'), ('api','--method')] for call in gh.call_args_list))

    @patch.object(bootstrap, 'assert_private_target')
    @patch.object(bootstrap, 'gh')
    def test_complete_existing_issue(self, gh, target):
        gh.side_effect = self.fake_api(incomplete=True)
        bootstrap.configure()
        edits = [call.args for call in gh.call_args_list if call.args[:2] == ('issue','edit')]
        self.assertEqual(len(edits), 1)
        self.assertIn('--add-label', edits[0])
        self.assertIn('--milestone', edits[0])
        self.assertFalse(any(call.args[:2] == ('issue','create') for call in gh.call_args_list))
