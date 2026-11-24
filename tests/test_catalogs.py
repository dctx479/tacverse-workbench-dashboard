"""Offline catalog normalization preserves source evidence and missing values."""
import importlib.util
import hashlib
import json
from pathlib import Path
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('import_catalogs', ROOT / 'scripts/import_catalogs.py')
catalogs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(catalogs)


class CatalogTests(unittest.TestCase):
    def test_unknown_metrics_are_not_zero_and_real_zero_is_preserved(self):
        d = catalogs.normalize_entry({'repoId': 'org/task', 'totalEpisodes': 0, 'durationHours': 0,
                                     'metadataState': 'error'}, 'huggingface', 'source.json', 1, '2026-11-23T00:00:00Z')
        self.assertEqual(d['episodes'], 0)
        self.assertEqual(d['duration']['total_hours'], 0)
        self.assertIsNone(d['size_bytes'])
        self.assertNotIn('total_frames', d)
        self.assertEqual(d['status'], 'error')
        self.assertEqual(d['metadata']['last_modified'], '2026-11-23T00:00:00Z')

    def test_modelscope_uses_real_hub_identity_and_path(self):
        d = catalogs.normalize_entry({'repoId': 'TacVerse/foo', 'hubRepoId': 'XenseRobotics/TacVerse-Raw',
                                     'hubPath': 'foo/my subset', 'metadataState': 'ok'},
                                    'modelscope', 'source.json', 2, '2026-11-23T00:00:00Z')
        self.assertEqual(d['urls']['hub'],
                         'https://modelscope.cn/datasets/XenseRobotics/TacVerse-Raw/files?path=foo%2Fmy+subset')
        self.assertEqual(d['metadata']['hub_repo_id'], 'XenseRobotics/TacVerse-Raw')
        self.assertNotIn('duration', d)

    def test_folder_container_does_not_inflate_repository_totals(self):
        with tempfile.TemporaryDirectory() as directory:
            hf = Path(directory) / 'hf.json'
            ms = Path(directory) / 'ms.json'
            hf.write_text(json.dumps({'refreshedAt': '2026-11-23T00:00:00Z', 'datasets': [
                {'repoId': 'org/folder', 'layout': 'folder', 'children': [{'name': 'child', 'durationHours': 100}]},
                {'repoId': 'org/child', 'layout': 'dataset', 'durationHours': 100}]}), encoding='utf-8')
            ms.write_text(json.dumps({'refreshedAt': '2026-11-23T00:00:00Z', 'datasets': []}), encoding='utf-8')
            result = catalogs.import_catalogs(hf, ms)
            self.assertEqual(len(result['datasets']), 1)
            self.assertEqual(sum(d['duration']['total_hours'] for d in result['datasets']), 100)
            self.assertEqual(result['metadata']['excluded_folders'][0]['child_count'], 1)

    def test_invalid_numbers_are_not_accepted_as_statistics(self):
        for value in (True, False, float('nan'), float('inf'), -1, '10'):
            self.assertIsNone(catalogs.number(value))

    @unittest.skipUnless((ROOT / 'data/catalogs/viewer.json').is_file(), 'No imported viewer catalog')
    def test_actual_import_preserves_known_source_totals(self):
        result = json.loads((ROOT / 'data/catalogs/viewer.json').read_text(encoding='utf-8'))
        if result['metadata'].get('refresh'):
            self.assertTrue(all(d.get('provenance') for d in result['datasets']))
            return
        for source in result['metadata']['sources']:
            entries = [d for d in result['datasets'] if d['platform'] == source['platform']]
            self.assertEqual(len(entries), source['included_repositories'])
            self.assertTrue(all(d['metadata']['catalog_refreshed_at'] == source['refreshed_at'] for d in entries))
            original_path = catalogs.VIEWER_STATE / source['file']
            if not original_path.is_file():
                continue
            raw = original_path.read_bytes()
            self.assertEqual(hashlib.sha256(raw).hexdigest(), source['sha256'], 'Reimport after viewer cache refresh')
            original = json.loads(raw.decode('utf-8'))
            expected = [e for e in original['datasets'] if e.get('layout') != 'folder']
            self.assertEqual(len(entries), len(expected))
            self.assertAlmostEqual(sum(d.get('duration', {}).get('total_hours', 0) for d in entries),
                                   sum(catalogs.number(e.get('durationHours')) or 0 for e in expected), places=6)
            by_repo = {e['repoId']: e for e in expected}
            for dataset in entries:
                self.assertEqual(dataset['episodes'], catalogs.number(by_repo[dataset['repo_id']].get('totalEpisodes')))
                self.assertEqual(dataset['size_bytes'], catalogs.number(by_repo[dataset['repo_id']].get('storageBytes')))


if __name__ == '__main__':
    unittest.main()
