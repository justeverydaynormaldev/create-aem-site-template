import json
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import check_foundation as foundation


class FoundationTests(unittest.TestCase):
    def test_consistency(self):
        foundation.validate()

    def test_missing_required_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / 'repo'
            shutil.copytree(ROOT, root, ignore=shutil.ignore_patterns('.git', '__pycache__', 'node_modules'))
            (root / '.github/agents/initializer-maintainer.agent.md').unlink()
            with self.assertRaisesRegex(ValueError, 'Fichier requis manquant'):
                foundation.validate(root)

    def test_invalid_ruleset_target(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / 'repo'
            shutil.copytree(ROOT, root, ignore=shutil.ignore_patterns('.git', '__pycache__', 'node_modules'))
            path = root / 'github/main-ruleset.json'
            ruleset = json.loads(path.read_text(encoding='utf-8'))
            ruleset['conditions']['ref_name']['include'] = ['refs/heads/develop']
            path.write_text(json.dumps(ruleset), encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'Ruleset cible incorrecte'):
                foundation.validate(root)
