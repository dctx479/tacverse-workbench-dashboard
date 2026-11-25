"""Independent reconciliation and referential integrity checks for shipped data.

Source-dependent checks run when the authorized workbooks are available. The
portable checks also run in CI against the committed snapshot, without Excel.
"""
import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
TASK_ROOT = Path(r'\\wsl.localhost\Ubuntu-24.04\home\ubuntu\xense\xense-task')
STOCK = Path(r'C:\Users\jay\Downloads\TacVerse存量数据汇总表-2026-07-01-2026-11-24-20261123.xlsx')
BASELINE = TASK_ROOT / 'outputs/selected-277-20261109/三家公司246项任务汇总.xlsx'


class SnapshotTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads((ROOT / 'public/data/workbench.json').read_text(encoding='utf-8'))
        cls.tasks = cls.data['tasks']
        cls.datasets = cls.data['datasets']
        cls.task_by_id = {t['id']: t for t in cls.tasks}
        cls.dataset_by_id = {d['id']: d for d in cls.datasets}
        editor=ROOT/'data/overrides/editor.json'
        cls.approved=json.loads(editor.read_text(encoding='utf8')) if editor.is_file() else {}

    def test_unique_identifiers_and_cross_references(self):
        self.assertEqual(len(self.tasks), len(self.task_by_id))
        self.assertEqual(len(self.datasets), len(self.dataset_by_id))
        mapping_ids = set()
        for task in self.tasks:
            self.assertTrue(task['name'].strip())
            self.assertTrue(task['sources'])
            self.assertEqual(len(task['sources']), len(set(task['sources'])))
            for did in task['related_datasets']:
                self.assertIn(did, self.dataset_by_id)
                self.assertIn(task['id'], self.dataset_by_id[did]['related_tasks'])
        for dataset in self.datasets:
            self.assertTrue(dataset['provenance'], dataset['id'])
            for tid in dataset.get('related_tasks', []):
                self.assertIn(tid, self.task_by_id)
                self.assertIn(dataset['id'], self.task_by_id[tid]['related_datasets'])
        for mapping in self.data['mappings']:
            tid = mapping['task_id']
            self.assertIn(tid, self.task_by_id)
            self.assertNotIn(tid, mapping_ids)
            mapping_ids.add(tid)
            self.assertEqual(set(d['dataset_id'] for d in mapping['datasets']),
                             set(self.task_by_id[tid]['related_datasets']))
            self.assertEqual(mapping['coverage_status'] == 'gap', not bool(mapping['datasets']))
        self.assertEqual(mapping_ids, set(self.task_by_id))

    def test_task_shapes_are_complete(self):
        for task in self.tasks:
            for key in ('duration', 'quantity'):
                self.assertIn('value', task[key])
                self.assertIn('unit', task[key])
            for key in ('capability', 'object', 'custom'):
                self.assertIsInstance(task['tags'][key], list)
            self.assertIsInstance(task['tags']['scene_domain'], str)
            if task['id'] in self.approved.get('created_tasks',{}):
                self.assertEqual(task['source_location']['file'],'editor.json')
            else:
                self.assertGreater(task['source_location']['row'], 0)

    def test_metadata_reconciles_to_records(self):
        stats = self.data['metadata']['statistics']
        self.assertEqual(stats['total_tasks'], len(self.tasks))
        self.assertEqual(stats['total_datasets'], len(self.datasets))
        associated = sum(bool(t['related_datasets']) for t in self.tasks)
        self.assertEqual(stats['total_mappings'], associated)
        self.assertAlmostEqual(stats['coverage_rate'], round(associated / len(self.tasks) * 100, 2))
        inventory_groups={(d['collection_mode'],d['english_name']):d['duration']['total_hours'] for d in self.datasets if d['platform']=='inventory'}
        inventory_hours = sum(inventory_groups.values())
        self.assertAlmostEqual(stats['inventory_hours'], inventory_hours, places=7)
        self.assertTrue(self.data['metadata']['generated_at'].startswith('2026-'))
    def test_unapproved_tasks_have_one_active_source_and_keep_historical_candidates(self):
        for task in self.tasks:
            if not task.get('allow_multiple_sources'):
                self.assertEqual(len(task['sources']),1)
                self.assertLessEqual(len(task.get('demand_sources',[])),1)
                self.assertTrue(all(len(source['file'].splitlines())<=1 for source in task.get('demand_sources',[])))
            self.assertLessEqual(set(task['sources']),set(task.get('source_candidates',task['sources'])))

    def test_file_bindings_publish_names_without_source_paths(self):
        def check(value):
            if isinstance(value, dict):
                for key, item in value.items():
                    if key in ('file', '来源文件', '文件路径', 'source_path') and isinstance(item,str):
                        self.assertNotIn('\\',item)
                        self.assertNotIn('/',item)
                    else:
                        check(item)
            elif isinstance(value,list):
                for item in value:
                    check(item)
        check(self.data)

    def test_tags_use_individual_authoritative_options(self):
        dims = self.data['taxonomy']['dimensions']
        scenes = {x['name'] for x in dims['scenes']['domains']}
        caps = {x['name'] for x in dims['capabilities']['families']}
        objects = {x['name'] for x in dims['objects']['categories']}
        self.assertEqual((len(scenes), len(caps), len(objects)), (13, 17, 16))
        for task in self.tasks:
            self.assertIn(task['tags']['scene_domain'], scenes | {''})
            self.assertLessEqual(set(task['tags']['capability']), caps)
            self.assertLessEqual(set(task['tags']['object']), objects)
        cells = {(t['tags']['scene_domain'], c, o)
                 for t in self.tasks if t['tags']['scene_domain']
                 for c in t['tags']['capability'] for o in t['tags']['object']}
        coverage = self.data['taxonomy']['coverage_matrix']
        self.assertEqual(coverage['total_cells'], 13 * 17 * 16)
        self.assertEqual(coverage['occupied_cells'], len(cells))

    @unittest.skipUnless(STOCK.is_file(), 'Original inventory workbook unavailable in this environment')
    def test_inventory_reconciles_to_excel_not_subtotals(self):
        import openpyxl
        wb = openpyxl.load_workbook(STOCK, data_only=True)
        try:
            source_rows = {i: row for i, row in enumerate(wb['场景分类'].iter_rows(values_only=True), 1)
                           if i > 1 and row[3] and row[4]}
            self.assertEqual(len(source_rows), 189)
            actual_rows = []
            inventory = [d for d in self.datasets if d['platform'] == 'inventory']
            for dataset in inventory:
                for origin in dataset['provenance']:
                    if origin['file'] == STOCK.name:
                        actual_rows.append(origin['row'])
                        self.assertIn(origin['row'], source_rows)
            self.assertCountEqual(actual_rows, source_rows)
            self.assertEqual(len(inventory), 189, 'Configuration is part of inventory identity')
            self.assertAlmostEqual(sum(row[5] for row in source_rows.values()),
                                   sum(d.get('reported_duration',d['duration'])['total_hours'] for d in inventory), places=7)
            totals = {d['collection_type']: 0.0 for d in inventory}
            for d in inventory:
                totals[d['collection_type']] += d.get('reported_duration',d['duration'])['total_hours']
            self.assertAlmostEqual(totals['带头显'], 649.1241018518517, places=7)
            self.assertAlmostEqual(totals['不带头显'], 1746.712972222222, places=7)
        finally:
            wb.close()

    @unittest.skipUnless(BASELINE.is_file(), 'Original task baseline unavailable in this environment')
    def test_all_baseline_rows_have_correct_company_provenance(self):
        import openpyxl
        wb = openpyxl.load_workbook(BASELINE, data_only=True)
        try:
            baseline_rows = {i: row for i, row in enumerate(wb.active.iter_rows(values_only=True), 1)
                             if i > 7 and row[0] is not None and row[4] is not None}
            self.assertEqual(len(baseline_rows), 246)
            companies = {'千觉': 'qianjue', '星依智能': 'xinyi', '博登': 'boden'}
            seen = set()
            for task in self.tasks:
                for origin in task['provenance']:
                    if origin['file'] != BASELINE.name:
                        continue
                    row = baseline_rows[origin['row']]
                    seen.add(origin['row'])
                    self.assertEqual(origin['original_name'], row[4])
                    expected = {code for name, code in companies.items() if name in row[1]}
                    self.assertIn(origin['company'], expected)
                    approved_sources=self.approved.get('tasks',{}).get(task['id'],{}).get('sources')
                    if approved_sources is not None:
                        self.assertEqual(set(task['sources']),set(approved_sources))
                    elif task.get('allow_multiple_sources'):
                        self.assertLessEqual(expected, set(task['sources']))
                    else:
                        self.assertEqual(len(task['sources']),1)
                        self.assertLessEqual(expected,set(task.get('source_candidates',[])))
            self.assertEqual(seen, set(baseline_rows))
            fold = [t for t in self.tasks if any(p.get('file') == BASELINE.name and p.get('row') == 47
                                               for p in t['provenance'])]
            self.assertEqual(len(fold), 1)
            if 'sources' not in self.approved.get('tasks',{}).get(fold[0]['id'],{}):
                self.assertIn('qianjue', fold[0]['sources'])
                self.assertIn('xinyi', fold[0]['source_candidates'])
        finally:
            wb.close()

    @unittest.skipUnless(STOCK.is_file(), 'Original ontology workbook unavailable in this environment')
    def test_heatmap_cells_preserve_excel_values(self):
        import openpyxl
        wb = openpyxl.load_workbook(STOCK, data_only=True)
        try:
            for key, sheet in [('scene_capability', '场景域 × 任务族'),
                               ('capability_object', '任务族 × 操作物体'),
                               ('scene_object', '场景域 × 操作物体')]:
                values = list(wb[sheet].iter_rows(values_only=True))
                matrix = self.data['taxonomy']['matrices'][key]
                self.assertEqual(matrix['rows'], [row[0] for row in values[1:] if row[0]])
                self.assertEqual(matrix['columns'], [v for v in values[0][1:] if v])
                self.assertEqual(matrix['values'], [list(row[1:]) for row in values[1:] if row[0]])
        finally:
            wb.close()


if __name__ == '__main__':
    unittest.main()
