import subprocess
import unittest

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def is_ignored(path):
    result = subprocess.run(
        ['git', 'check-ignore', '--no-index', '-q', '--', path],
        cwd=ROOT,
        check=False,
    )
    if result.returncode not in (0, 1):
        raise AssertionError(f'git check-ignore failed for {path}')
    return result.returncode == 0


class IgnoreRulesTests(unittest.TestCase):
    def test_environment_examples_remain_trackable_and_local_env_files_are_ignored(self):
        for path in [
            '.env',
            '.env.local',
            'reference-project/.env',
            'reference-project/.env.production',
            'reference-project/theme/.env',
            'reference-project/theme/.env.development',
        ]:
            with self.subTest(path=path):
                self.assertTrue(is_ignored(path))

        for path in [
            '.env.example',
            'reference-project/.env.example',
            'reference-project/theme/.env.example',
        ]:
            with self.subTest(path=path):
                self.assertFalse(is_ignored(path))

    def test_credentials_caches_and_build_outputs_are_ignored(self):
        for path in [
            'credentials.json',
            'reference-project/aem-service-account.json',
            'reference-project/theme/private-key.pem',
            'node_modules/package/index.js',
            'dist/site.zip',
            'reference-project/site/target/package.zip',
            'reference-project/theme/node_modules/vite/index.js',
            'reference-project/theme/coverage/report.json',
            'reference-project/theme/test-results/result.json',
        ]:
            with self.subTest(path=path):
                self.assertTrue(is_ignored(path))

    def test_required_license_and_source_files_are_not_ignored(self):
        for path in [
            'LICENSE',
            'reference-project/LICENSE',
            'reference-project/theme/LICENSE',
            'reference-project/theme/public/resources/LICENSE',
        ]:
            with self.subTest(path=path):
                self.assertFalse(is_ignored(path))


if __name__ == '__main__':
    unittest.main()
