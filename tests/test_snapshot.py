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

    def test_retired_dsh_source_is_not_in_the_snapshot(self):
        self.assertNotIn('dsh_source',self.data['metadata'])
        for task in self.tasks:
            for origin in task['provenance']:
                self.assertNotIn('DSH记录ID',origin['details'])
                self.assertNotIn('DSH来源哈希',origin['details'])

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

    def test_current_inventory_belongs_only_to_qianjue_without_copied_english_names(self):
        self.assertEqual(self.data['metadata']['source_policy']['inventory_collector'],'qianjue')
        for dataset in self.datasets:
            self.assertEqual(dataset['collector'],'qianjue')
            for tid in dataset.get('related_tasks',[]):self.assertIn('qianjue',self.task_by_id[tid]['sources'])
        seen={}
        for task in self.tasks:
            if task['source'] in ['xinyi','boden']:self.assertEqual(task['related_datasets'],[])
            for name in task.get('english_names',[]):
                previous = seen.get(name)
                if previous is not None:
                    # The Boden workbook uses this task ID for both scenes.
                    self.assertEqual(name, 'return-balls-to-rack')
                    self.assertTrue(all(row['source'] == 'boden' and row['name'] == '归位球类'
                                        for row in (previous, task)))
                    self.assertEqual({previous['scene_secondary'], task['scene_secondary']}, {'篮球馆', '桌球'})
                seen[name]=task

    def test_metadata_reconciles_to_records(self):
        stats = self.data['metadata']['statistics']
        self.assertEqual(stats['total_tasks'], len(self.tasks))
        self.assertEqual(stats['total_datasets'], len(self.datasets))
        associated = sum(bool(t['related_datasets']) for t in self.tasks)
        self.assertEqual(stats['total_mappings'], associated)
        self.assertAlmostEqual(stats['coverage_rate'], round(associated / len(self.tasks) * 100, 2))
        batches={}
        for d in self.datasets:
            if d['platform'] not in ('huggingface','modelscope') or d.get('record_kind')!='batch' or d.get('metadata',{}).get('catalog_listing_status')=='absent':continue
            key=(d['collection_mode'],d.get('source_english_name',d['english_name']),d['batch'])
            if key not in batches or (d.get('duration') and (not batches[key].get('duration') or d['platform']=='huggingface')):batches[key]=d
        inventory_hours=sum(d.get('duration',{}).get('total_hours',0) for d in batches.values())
        self.assertAlmostEqual(stats['inventory_hours'], inventory_hours, places=7)
        self.assertTrue(self.data['metadata']['generated_at'].startswith('2026-'))
    def test_unapproved_tasks_have_one_active_source_and_keep_historical_candidates(self):
        for task in self.tasks:
            if not task.get('allow_multiple_sources'):
                self.assertEqual(len(task['sources']),1)
                self.assertLessEqual(len(task.get('demand_sources',[])),1)
                self.assertTrue(all(len(source['file'].splitlines())<=1 for source in task.get('demand_sources',[])))
            self.assertLessEqual(set(task['sources']),set(task.get('source_candidates',task['sources'])))
            self.assertTrue(set(task['sources']) <= {'qianjue','xinyi','boden','taiying','suzhou','custom','unassigned'})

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
        self.assertEqual((len(scenes), len(caps), len(objects)), (13, 18, 16))
        for task in self.tasks:
            self.assertIn(task['tags']['scene_domain'], scenes | {''})
            self.assertLessEqual(set(task['tags']['capability']), caps)
            self.assertLessEqual(set(task['tags']['object']), objects)
        cells = {(scene, c, o)
                 for t in self.tasks
                 for scene in set(t['tags'].get('scene_domains',[]) + ([t['tags']['scene_domain']] if t['tags']['scene_domain'] else []))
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
            self.assertTrue(all('reported_duration' not in d for d in inventory))
            self.assertNotIn('stock_reported_hours',self.data['metadata']['statistics'])
            self.assertEqual(self.data['metadata']['statistics_policy']['excel_quantities'],'ignored')
        finally:
            wb.close()

    @unittest.skipUnless(BASELINE.is_file(), 'Original task baseline unavailable in this environment')
    def test_reference_rows_enrich_content_without_assigning_companies(self):
        import openpyxl
        wb = openpyxl.load_workbook(BASELINE, data_only=True)
        try:
            baseline_rows = {i: row for i, row in enumerate(wb.active.iter_rows(values_only=True), 1)
                             if i > 7 and row[0] is not None and row[4] is not None}
            self.assertEqual(len(baseline_rows), 246)
            seen = set()
            for task in self.tasks:
                for origin in task['provenance']:
                    if origin['file'] != BASELINE.name:
                        continue
                    row = baseline_rows[origin['row']]
                    seen.add(origin['row'])
                    self.assertEqual(origin['original_name'], row[4])
                    self.assertEqual(origin['role'],'reference')
                    self.assertEqual(origin['company'],'custom')
                    self.assertNotIn(BASELINE.name,[source['file'] for source in task.get('demand_sources',[])])
            seen.update(reference['row'] for reference in self.data['metadata'].get('unmatched_references',[]) if reference['file']==BASELINE.name)
            self.assertEqual(seen, set(baseline_rows))
        finally:
            wb.close()

    def test_task_ownership_comes_only_from_authoritative_source_files(self):
        policy=self.data['metadata']['source_policy']
        self.assertEqual(policy['version'],4)
        for task in self.tasks:
            created = self.approved.get('created_tasks', {}).get(task['id'])
            if created is not None:
                sources = self.approved.get('tasks', {}).get(task['id'], {}).get('sources', created.get('sources', ['custom']))
                self.assertEqual(task['sources'], sources)
                self.assertEqual(task['source_location']['file'], 'editor.json')
                continue
            if task['source']=='custom':continue
            origins=[p for p in task['provenance'] if p.get('role')=='authoritative']
            self.assertTrue(origins,task['name'])
            if task['source_location']['file']==self.data['metadata'].get('task_progress',{}).get('file'):
                original_company='xinyi'
                self.assertTrue(task['source_key'].startswith('xinyi|MC'))
                self.assertTrue(all(p['file']==self.data['metadata']['task_progress']['file'] for p in origins))
                self.assertEqual(task['demand_sources'][0]['name'],'Memories')
            else:
                original_company=origins[0]['company']
                self.assertEqual(task['source_location']['file'],policy['authoritative'][original_company])
                self.assertTrue(all(p['company']==original_company and p['file']==policy['authoritative'][original_company] for p in origins))
            for source in task.get('demand_sources',[]):self.assertNotIn(source['file'],policy['references'])
            if 'sources' not in self.approved.get('tasks',{}).get(task['id'],{}):self.assertEqual(task['sources'],[original_company])

    @unittest.skipUnless(STOCK.is_file(),'Original Qianjue workbook unavailable')
    def test_qianjue_tasks_cover_every_original_inventory_task_name(self):
        import openpyxl
        wb=openpyxl.load_workbook(STOCK,data_only=True)
        try:
            rows={n:row for n,row in enumerate(wb['场景分类'].iter_rows(values_only=True),1) if n>1 and row[3] and row[4]}
            tasks=[task for task in self.tasks if task['source_location']['file']==STOCK.name]
            self.assertEqual({task['name'] for task in tasks},{str(row[3]).strip() for row in rows.values()})
            origins=[origin['row'] for task in tasks for origin in task['provenance'] if origin.get('role')=='authoritative' and origin['file']==STOCK.name]
            self.assertCountEqual(origins,rows)
        finally:wb.close()

    @unittest.skipUnless((TASK_ROOT/'星依智能/千觉-UMI视触觉平行夹爪数据采集任务规划.xlsx').is_file(),'Original Xinyi workbook unavailable')
    def test_xinyi_original_task_codes_stay_independent_and_struck_rows_stay_excluded(self):
        import openpyxl
        path=TASK_ROOT/'星依智能/千觉-UMI视触觉平行夹爪数据采集任务规划.xlsx'
        wb=openpyxl.load_workbook(path,data_only=True)
        try:
            ws=wb['113项任务清单']
            active={n:str(ws.cell(n,2).value).strip() for n in range(4,ws.max_row+1) if str(ws.cell(n,2).value).startswith('VT') and not ws.cell(n,5).font.strike}
            tasks=[task for task in self.tasks if task['source_location']['file']==path.name]
            origins=[origin for task in tasks for origin in task['provenance'] if origin.get('role')=='authoritative' and origin['file']==path.name]
            self.assertEqual(len(tasks),len(active))
            self.assertEqual({origin['row']:origin['original_code'] for origin in origins},active)
        finally:wb.close()

    @unittest.skipUnless((TASK_ROOT/'博登/博登5个一级场景50任务清单.xlsx').is_file(),'Original Boden workbook unavailable')
    def test_boden_source_rows_keep_same_named_tasks_in_different_scenes(self):
        import openpyxl
        path=TASK_ROOT/'博登/博登5个一级场景50任务清单.xlsx'
        wb=openpyxl.load_workbook(path,data_only=True)
        try:
            rows={n:row for n,row in enumerate(wb['任务清单'].iter_rows(values_only=True),1) if n>1 and row[2]}
            self.assertEqual(len(rows),50)
            imported={}
            for task in self.tasks:
                for origin in task['provenance']:
                    if origin.get('role')=='authoritative' and origin['file']==path.name:
                        self.assertNotIn(origin['row'],imported)
                        imported[origin['row']]=task
                        self.assertEqual(task['name'],rows[origin['row']][2])
                        self.assertEqual(task['scene_secondary'],rows[origin['row']][1])
            self.assertEqual(set(imported),set(rows))
            self.assertNotEqual(imported[26]['id'],imported[33]['id'])
            self.assertEqual(imported[26]['name'],imported[33]['name'])
        finally:wb.close()

    @unittest.skipUnless(STOCK.is_file(), 'Original ontology workbook unavailable in this environment')
    def test_heatmap_cells_preserve_relations_without_excel_counts(self):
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
                expected=[[('○' if value>0 else None) if isinstance(value,(int,float)) else value for value in row[1:]] for row in values[1:] if row[0]]
                self.assertEqual(matrix['values'],expected)
        finally:
            wb.close()


if __name__ == '__main__':
    unittest.main()
