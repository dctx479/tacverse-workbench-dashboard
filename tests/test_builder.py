"""Regression checks for conservative names and reviewed override round trips."""
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('builder',ROOT/'scripts/build_snapshot.py')
builder=importlib.util.module_from_spec(spec);spec.loader.exec_module(builder)

class BuilderTests(unittest.TestCase):
    def test_classification_import_ignores_missing_invalid_and_large_excel_quantities(self):
        import openpyxl
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/'classification.xlsx'
            workbook=openpyxl.Workbook();sheet=workbook.active;sheet.title='场景分类'
            sheet.append(['采集类型','一级场景','二级场景','任务名称','数据集名称','时长(小时)'])
            for quantity in [None,-1,'not a measurement',999999]:
                sheet.append(['不带头显','场景','分类','任务','task-name',quantity])
            workbook.save(path);workbook.close()
            records=list(builder.inventory_rows(path))
            self.assertEqual(len(records),4)
            self.assertTrue(all(values[5] is None for _,values in records))

    def test_name_normalization_preserves_meaningful_punctuation(self):
        self.assertEqual(builder.key(' ＡＢＣ 任务 '),builder.key('ABC任务'))
        self.assertNotEqual(builder.key('取/放'),builder.key('取放'))
        self.assertNotEqual(builder.key('旋拧(恢复)'),builder.key('旋拧恢复'))
    def test_batch_name_rule_accepts_valid_dates_only(self):
        self.assertIn('arrange-desk-items',builder.repo_slug_candidates('xtac-umi-g1-arrange-desk-items-260916'))
        self.assertIn('prepare-whiteboard-marker',builder.repo_slug_candidates('taccap-g1-prepare-whiteboard-marker-0731'))
        self.assertNotIn('arrange-desk-items',builder.repo_slug_candidates('xtac-umi-g1-arrange-desk-items-261332'))
        self.assertNotIn('part',builder.repo_slug_candidates('part-1234'))

    @unittest.skipUnless(builder.TASK_BASE.is_dir(),'Authorized source Excel unavailable')
    def test_reviewed_mapping_round_trip_and_unknown_ids_rejected(self):
        snapshot=json.loads((ROOT/'public/data/workbench.json').read_text(encoding='utf8'))
        task=next(t for t in snapshot['tasks'] if t['source']=='qianjue')
        dataset=snapshot['datasets'][0]
        with tempfile.TemporaryDirectory() as directory:
            output=Path(directory)/'snapshot.json'; override=Path(directory)/'mappings.json'
            override.write_text(json.dumps([{'task_id':task['id'],'datasets':[{'dataset_id':dataset['id']}]}]),encoding='utf8')
            cmd=[sys.executable,str(ROOT/'scripts/build_snapshot.py'),'--catalog',str(ROOT/'data/catalogs/viewer.json'),'--mappings',str(override),'--output',str(output)]
            result=subprocess.run(cmd,cwd=ROOT,capture_output=True)
            self.assertEqual(result.returncode,0,result.stderr.decode('utf8',errors='replace'))
            data=json.loads(output.read_text(encoding='utf8'))
            mapped=next(m for m in data['mappings'] if m['task_id']==task['id'])
            self.assertEqual(mapped['datasets'][0]['match_type'],'manual')
            self.assertIn(task['id'],next(d for d in data['datasets'] if d['id']==dataset['id'])['related_tasks'])
            self.assertEqual(data['metadata']['statistics']['total_mappings'],snapshot['metadata']['statistics']['total_mappings'])
            override.write_text(json.dumps([{'task_id':task['id'],'datasets':[{'dataset_id':'nonexistent'}]}]),encoding='utf8')
            before=output.read_bytes()
            self.assertNotEqual(subprocess.run(cmd,cwd=ROOT,capture_output=True).returncode,0)
            self.assertEqual(before,output.read_bytes(),'Failed import must preserve the previous snapshot')

    @unittest.skipUnless(builder.TASK_BASE.is_dir(),'Authorized source Excel unavailable')
    def test_approved_panel_edits_survive_regeneration_and_bad_edits_do_not_overwrite(self):
        snapshot=json.loads((ROOT/'public/data/workbench.json').read_text(encoding='utf8'))
        tid=snapshot['tasks'][0]['id']
        with tempfile.TemporaryDirectory() as directory:
            output=Path(directory)/'snapshot.json'; editor=Path(directory)/'editor.json'
            edits={'version':1,'tasks':{tid:{'notes':'经面板确认的备注','tags':{'custom':['面板标签']}}},'datasets':{},'mappings':{},'created_tasks':{}}
            editor.write_text(json.dumps(edits,ensure_ascii=False),encoding='utf8')
            cmd=[sys.executable,str(ROOT/'scripts/build_snapshot.py'),'--catalog',str(ROOT/'data/catalogs/viewer.json'),'--editor',str(editor),'--output',str(output)]
            result=subprocess.run(cmd,cwd=ROOT,capture_output=True)
            self.assertEqual(result.returncode,0,result.stderr.decode('utf8',errors='replace'))
            data=json.loads(output.read_text(encoding='utf8')); task=next(t for t in data['tasks'] if t['id']==tid)
            self.assertEqual(task['notes'],'经面板确认的备注');self.assertEqual(task['tags']['custom'],['面板标签'])
            before=output.read_bytes()
            edits['tasks'][tid]={'tags':{'capability':['未定义标签']}}
            editor.write_text(json.dumps(edits),encoding='utf8')
            self.assertNotEqual(subprocess.run(cmd,cwd=ROOT,capture_output=True).returncode,0)
            self.assertEqual(output.read_bytes(),before)

if __name__=='__main__':unittest.main()
