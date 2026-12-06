import importlib.util
import json
from pathlib import Path
import unittest

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('phase1',ROOT/'scripts/sync_phase1_plan.py')
phase1=importlib.util.module_from_spec(spec);spec.loader.exec_module(phase1)

class Phase1PlanTests(unittest.TestCase):
    def test_portable_plan_has_separate_market_and_task_tier_definitions(self):
        plan=json.loads((ROOT/'data/phase1-plan.json').read_text(encoding='utf8'))
        self.assertEqual([len(plan['dimensions'][key]) for key in ['scenes','capabilities','objects']],[13,17,16])
        self.assertEqual(len(plan['difficulties']),17)
        self.assertEqual(len(plan['information_closures']),10)
        self.assertEqual(plan['targets']['hours'],10000)
        self.assertEqual(plan['targets']['allocation_status'],'planned_not_assigned')
        self.assertEqual(plan['targets']['task_tiers'],{'重点任务':16,'主要任务':48,'一般任务':64})
        self.assertEqual(set(plan['task_set']),{'umi'})

    @unittest.skipUnless(phase1.DEFAULT_ROOT.is_dir(),'Authorized planning documents unavailable')
    def test_dictionary_and_source_hashes_reconcile_to_actual_planning_documents(self):
        import hashlib
        plan=json.loads((ROOT/'data/phase1-plan.json').read_text(encoding='utf8'))
        path=phase1.DEFAULT_ROOT/'outputs/Phase1_10k小时数据集规划.md'
        tables=phase1.planning_tables(path.read_text(encoding='utf8'))
        self.assertEqual(plan['dimensions']['scenes'],tables[1])
        self.assertEqual(plan['difficulties'],[item['name'] for item in tables[4]])
        self.assertEqual(plan['information_closures'],[item['name'] for item in tables[5]])
        self.assertEqual(plan['source_evidence'][0]['sha256'],hashlib.sha256(path.read_bytes()).hexdigest())
        task_set=phase1.DEFAULT_ROOT/'数采场景_任务集/数采场景_任务集.md'
        self.assertEqual(plan['task_set'],phase1.task_set_plan(task_set.read_text(encoding='utf8')))
        self.assertEqual(plan['source_evidence'][1]['sha256'],hashlib.sha256(task_set.read_bytes()).hexdigest())
        workbook=phase1.DEFAULT_ROOT/plan['sources']['ontology_reference']
        options=phase1.ontology_options(workbook)
        self.assertEqual(options['场景域'],[item['name'] for item in plan['dimensions']['scenes']])
        self.assertEqual(options['任务族'],[item['name'] for item in plan['dimensions']['capabilities']+plan['supplementary_capabilities']])
        self.assertEqual(options['操作物体'],[item['name'] for item in plan['dimensions']['objects']])
        self.assertEqual(plan['source_evidence'][2]['sha256'],hashlib.sha256(workbook.read_bytes()).hexdigest())

if __name__=='__main__':unittest.main()
