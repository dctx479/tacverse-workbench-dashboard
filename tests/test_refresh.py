import importlib.util
import contextlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from http.client import IncompleteRead
from urllib.error import HTTPError

spec=importlib.util.spec_from_file_location('refresh',Path(__file__).resolve().parents[1]/'scripts/refresh_platforms.py')
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
class RefreshTests(unittest.TestCase):
    def setUp(self):
        # These tests supply a fake metadata fetcher; credential discovery must
        # not start WSL or access a real account while exercising fixtures.
        patcher=patch.object(module,'resolve_token',return_value=None)
        patcher.start();self.addCleanup(patcher.stop)
    def test_temporary_network_failure_is_retried(self):
        with patch.object(module,'urlopen',side_effect=[TimeoutError(),io.StringIO('{"total_frames":108000}')]) as request,patch.object(module.time,'sleep'):
            self.assertEqual(module.fetch_json('https://example.com/info.json')['total_frames'],108000)
            self.assertEqual(request.call_count,2)
    def test_permission_error_is_not_retried(self):
        with patch.object(module,'urlopen',side_effect=HTTPError('https://example.com',403,'denied',{},None)) as request,patch.object(module.time,'sleep') as sleep:
            with self.assertRaises(HTTPError):module.fetch_json('https://example.com/info.json')
            self.assertEqual(request.call_count,1);sleep.assert_not_called()
    def test_truncated_metadata_is_retried_before_preserving_a_failed_cache(self):
        with patch.object(module,'urlopen',side_effect=[IncompleteRead(b'{',10),io.StringIO('{"total_frames":108000}')]) as request,patch.object(module.time,'sleep'):
            self.assertEqual(module.fetch_json('https://example.com/info.json')['total_frames'],108000)
            self.assertEqual(request.call_count,2)
    def test_single_platform_refresh_preserves_the_other_platform_result_and_time(self):
        with tempfile.TemporaryDirectory() as directory:
            cache=Path(directory)/'catalog.json';output=Path(directory)/'out.json'
            catalog=self.fixture();catalog['metadata']['refresh']={'attempted_at':'old-attempt','platforms':{'huggingface':{'status':'success','succeeded':1,'failed':0}}}
            cache.write_text(json.dumps(catalog),encoding='utf8')
            with patch('sys.argv',['refresh','--catalog',str(cache),'--output',str(output),'--platform','modelscope']),patch.object(module,'refresh_catalog',return_value={'status':'partial','succeeded':1,'failed':1}),contextlib.redirect_stdout(io.StringIO()):module.main()
            platforms=json.loads(output.read_text(encoding='utf8'))['metadata']['refresh']['platforms']
            self.assertEqual(platforms['huggingface']['status'],'success')
            self.assertEqual(platforms['huggingface']['attempted_at'],'old-attempt')
            self.assertNotEqual(platforms['modelscope']['attempted_at'],'old-attempt')
    def fixture(self):
        return {'datasets':[{'repo_id':'TacVerse/taccap-g1-task','platform':'huggingface','duration':{'total_hours':10},'metadata':{'catalog_refreshed_at':'old'},'id':'hf-1'}],
                'metadata':{'sources':[{'platform':'huggingface','refreshed_at':'old'}]}}

    def test_statistics_collections_use_complete_authenticated_membership_and_retain_last_listing(self):
        catalog=self.fixture()
        def fetch(url,token):
            self.assertEqual(token,'fixture-token')
            slug=url.split('/api/collections/')[1]
            repo='TacVerse/TacVerse' if slug==module.STATISTICS_COLLECTIONS['publication'] else 'TacVerse/taccap-g1-task-0729'
            return {'slug':slug,'private':repo!='TacVerse/TacVerse','items':[
                {'type':'dataset','id':repo,'private':repo!='TacVerse/TacVerse'},
                {'type':'model','id':'TacVerse/unrelated'},
                {'type':'dataset','id':repo.lower()},
            ]}
        def fail(*args):
            raise TimeoutError()
        with patch.object(module,'resolve_token',return_value='fixture-token'):
            with self.assertRaises(RuntimeError):module.refresh_statistics_collections(catalog,fail)
            module.refresh_statistics_collections(catalog,fetch)
            self.assertEqual(catalog['metadata']['tacverse_collections']['raw']['repo_ids'],['TacVerse/taccap-g1-task-0729'])
            self.assertEqual(catalog['metadata']['tacverse_collections']['publication']['repo_ids'],['TacVerse/TacVerse'])
            verified=catalog['metadata']['tacverse_collections']['raw']['listed_at']
            module.refresh_statistics_collections(catalog,fail)
        self.assertEqual(catalog['metadata']['tacverse_collections']['raw']['listed_at'],verified)
        self.assertEqual(catalog['metadata']['tacverse_collections']['raw']['listing_error'],'TimeoutError')

    def test_samples_use_full_membership_and_preserve_measurements_on_failure(self):
        catalog=self.fixture()
        sample='TacVerse/demo'
        def fetch(url):
            if '/api/collections/' in url:
                return {'slug':module.SAMPLE_COLLECTION,'items':[
                    {'type':'dataset','id':sample},{'type':'dataset','id':sample.lower()},
                    {'type':'model','id':'TacVerse/model'},{'type':'dataset','id':'TacVerse/private','private':True}]}
            self.assertEqual(url,'https://huggingface.co/datasets/'+sample+'/resolve/main/meta/info.json')
            return {'total_frames':3600,'total_episodes':2,'fps':30,'recording_date':'2026-11-17',
                    'features':{
                        'observation.images.head_left':{'dtype':'video','info':{'video.width':1280,'video.height':960,'video.fps':30,'video.codec':'h264'}},
                        'observation.images.left_wrist':{'dtype':'image','shape':[3,1080,1920],'names':['channels','height','width']},
                        'timestamp':{'dtype':'float32'}}}
        first=module.refresh_samples(catalog,fetch)
        self.assertEqual(len(first['items']),1)
        self.assertEqual(first['items'][0]['seconds'],120)
        self.assertEqual(first['items'][0]['episodes'],2)
        capture=first['items'][0]['capture']
        self.assertEqual(capture['capture_date'],'2026-11-17')
        self.assertEqual(capture['streams'],[
            {'name':'observation.images.head_left','width':1280,'height':960,'fps':30,'codec':'h264'},
            {'name':'observation.images.left_wrist','width':1920,'height':1080}])
        def failed_file(url):
            if '/api/collections/' in url:return fetch(url)
            raise TimeoutError()
        partial=module.refresh_samples(catalog,failed_file)
        self.assertEqual(partial['items'][0]['error'],'TimeoutError')
        self.assertEqual(partial['items'][0]['measured_at'],first['items'][0]['measured_at'])
        self.assertEqual(partial['items'][0]['capture'],capture)
        def failed_listing(url):
            raise TimeoutError()
        failed=module.refresh_samples(catalog,failed_listing)
        self.assertEqual(failed['listing_error'],'TimeoutError')
        self.assertEqual(failed['listed_at'],partial['listed_at'])
        self.assertEqual(failed['items'],partial['items'])
        incomplete=module.refresh_samples(catalog,lambda url:fetch(url) if '/api/collections/' in url else {'total_episodes':2,'total_frames':0})
        self.assertEqual(incomplete['items'][0]['frames'],0)
        self.assertEqual(incomplete['items'][0]['episodes'],2)
        self.assertNotIn('seconds',incomplete['items'][0])
        empty=module.refresh_samples(catalog,lambda url:{'slug':module.SAMPLE_COLLECTION,'items':[]})
        self.assertEqual(empty['items'],[])
        self.assertNotIn('listing_error',empty)
    def test_failed_metadata_preserves_known_values_and_does_not_claim_success(self):
        catalog=self.fixture()
        def fetch(url,*args):
            if '/api/datasets?' in url:return [{'id':'TacVerse/taccap-g1-task'}]
            raise TimeoutError()
        status=module.refresh_catalog(catalog,'huggingface',fetch)
        self.assertEqual(status['status'],'failed')
        self.assertEqual(catalog['datasets'][0]['duration']['total_hours'],10)
        self.assertEqual(catalog['metadata']['sources'][0]['refreshed_at'],'old')
    def test_success_updates_frames_hours_and_refresh_time(self):
        catalog=self.fixture()
        def fetch(url,*args):
            return [{'id':'TacVerse/taccap-g1-task'}] if '/api/datasets?' in url else {'total_frames':108000,'total_episodes':10,'fps':30}
        status=module.refresh_catalog(catalog,'huggingface',fetch)
        self.assertEqual(status['status'],'success')
        self.assertEqual(catalog['datasets'][0]['duration']['total_hours'],1)
        self.assertNotEqual(catalog['metadata']['sources'][0]['refreshed_at'],'old')
        self.assertNotIn('last_modified',catalog['datasets'][0]['metadata'])
    def test_incomplete_metadata_is_a_failure_and_preserves_the_previous_hours(self):
        catalog=self.fixture()
        def fetch(url,*args):return [{'id':'TacVerse/taccap-g1-task'}] if '/api/datasets?' in url else {'Code':403,'Message':'denied'}
        status=module.refresh_catalog(catalog,'huggingface',fetch)
        self.assertEqual(status['status'],'failed')
        self.assertEqual(catalog['datasets'][0]['duration']['total_hours'],10)
    def test_empty_list_cannot_delete_previous_cache(self):
        catalog=self.fixture()
        with self.assertRaises(ValueError):module.refresh_catalog(catalog,'huggingface',lambda *args:[])
        self.assertEqual(len(catalog['datasets']),1)
    def test_restricted_listing_does_not_hide_previously_confirmed_private_data(self):
        catalog=self.fixture()
        template=catalog['datasets'][0]
        catalog['datasets']=[{**template,'id':f'hf-{i}','repo_id':f'TacVerse/taccap-g1-task-{i}'} for i in range(40)]
        before=json.loads(json.dumps(catalog))
        with self.assertRaises(module.CatalogVisibilityError) as error:
            module.refresh_catalog(catalog,'huggingface',lambda *args:[{'id':'TacVerse/taccap-g1-task-0'}])
        self.assertEqual(catalog,before)
        self.assertIn('40 to 1',module.safe_error(error.exception))
    def test_verified_catalog_reduction_requires_an_explicit_option(self):
        catalog=self.fixture();template=catalog['datasets'][0]
        catalog['datasets']=[{**template,'id':f'hf-{i}','repo_id':f'TacVerse/taccap-g1-task-{i}'} for i in range(40)]
        def fetch(url,*args):
            return [{'id':'TacVerse/taccap-g1-task-0'}] if '/api/datasets?' in url else {'total_frames':108000,'total_episodes':10,'fps':30}
        status=module.refresh_catalog(catalog,'huggingface',fetch,allow_catalog_shrink=True)
        self.assertEqual(status['status'],'success')
        self.assertEqual(catalog['datasets'][1]['metadata']['catalog_listing_status'],'absent')
    def test_new_repository_without_info_stays_visible_as_missing_and_is_not_a_success(self):
        catalog=self.fixture()
        def fetch(url,*args):
            if '/api/datasets?' in url:return [{'id':'TacVerse/taccap-g1-new-task-261126'}]
            raise HTTPError(url,404,'missing',{},None)
        status=module.refresh_catalog(catalog,'huggingface',fetch,allow_catalog_shrink=True)
        missing=next(d for d in catalog['datasets'] if d['repo_id'].endswith('261126'))
        self.assertNotIn('duration',missing)
        self.assertEqual(missing['metadata']['last_refresh_error'],'HTTP 404')
        self.assertFalse(status['failures'][0]['retained_previous'])
        self.assertEqual(catalog['datasets'][0]['metadata']['catalog_listing_status'],'absent')

    def test_unified_publication_children_are_read_from_their_path_and_tagged(self):
        catalog=self.fixture()
        def fetch(url,*args):
            if '/api/datasets?' in url:return [{'id':'TacVerse/taccap-g1-task'},{'id':'TacVerse/TacVerse','sha':'a'*40}]
            if '/tree/' in url:
                return [{'type':'directory','path':'taccap-g1/taccap-g1-task-261129'}] if '/taccap-g1?' in url else []
            self.assertTrue('/resolve/main/meta/info.json' in url or ('/resolve/'+('a'*40)+'/taccap-g1/taccap-g1-task-261129/meta/info.json') in url)
            return {'total_frames':108000,'total_episodes':10,'fps':30}
        status=module.refresh_catalog(catalog,'huggingface',fetch)
        child=next(d for d in catalog['datasets'] if d.get('hub_repo_id')=='TacVerse/TacVerse')
        self.assertEqual(status['succeeded'],2)
        self.assertEqual(child['statistics_role'],'publication')
        self.assertEqual(child['record_kind'],'published')
        self.assertEqual(child['hub_path'],'taccap-g1/taccap-g1-task-261129')
        self.assertEqual(child['duration']['total_hours'],1)

    def test_publication_listing_failure_does_not_stop_independent_repository_refresh(self):
        catalog=self.fixture()
        publication={**catalog['datasets'][0],'id':'publication','repo_id':'TacVerse/TacVerse/taccap-g1/taccap-g1-task','hub_repo_id':'TacVerse/TacVerse','hub_path':'taccap-g1/taccap-g1-task','statistics_role':'publication'}
        catalog['datasets'].append(publication)
        def fetch(url,*args):
            if '/api/datasets?' in url:return [{'id':'TacVerse/taccap-g1-task'},{'id':'TacVerse/TacVerse'}]
            if '/tree/' in url:raise TimeoutError()
            return {'total_frames':108000,'total_episodes':10,'fps':30}
        status=module.refresh_catalog(catalog,'huggingface',fetch)
        self.assertEqual(status['status'],'partial')
        self.assertEqual(status['succeeded'],1);self.assertEqual(status['failed'],1)
        self.assertEqual(next(d for d in catalog['datasets'] if d['id']=='hf-1')['duration']['total_hours'],1)
        retained=next(d for d in catalog['datasets'] if d['id']=='publication')
        self.assertEqual(retained['duration']['total_hours'],10)
        self.assertNotEqual(retained['metadata'].get('catalog_listing_status'),'absent')

    def test_same_path_in_raw_and_xhe_keeps_two_source_identities(self):
        catalog={'datasets':[],'metadata':{'sources':[]}}
        def fetch(url,*args):
            if '/repo/tree?' in url:return {'Code':200,'Data':{'Files':[{'Path':'xtac-umi-g1-task-261129','Type':'tree'}]}}
            return {'total_frames':108000,'total_episodes':10,'fps':30}
        result=module.refresh_catalog(catalog,'modelscope',fetch)
        self.assertEqual(result['succeeded'],2)
        self.assertEqual(len({d['id'] for d in catalog['datasets']}),2)
        self.assertEqual({d['hub_repo_id'] for d in catalog['datasets']},set(module.MODELSCOPE_REPOS))
        for record in catalog['datasets']:
            self.assertEqual(record['statistics_role'],'collection')
            self.assertIn(record['hub_repo_id'],record['metadata']['stats_source_url'])

    def test_xhe_listing_failure_retains_its_cache_and_does_not_stop_raw(self):
        raw={'repo_id':'TacVerse/xtac-umi-g1-task-261129','platform':'modelscope','id':'raw','hub_repo_id':module.MODELSCOPE_REPOS[0],'metadata':{},'duration':{'total_hours':10}}
        xhe={**raw,'id':'xhe','repo_id':module.MODELSCOPE_REPOS[1]+'/xtac-umi-g1-task-261129','hub_repo_id':module.MODELSCOPE_REPOS[1],'metadata':{'catalog_listing_status':'present'}}
        catalog={'datasets':[raw,xhe],'metadata':{'sources':[]}}
        def fetch(url,*args):
            if '/TacVerse-XHE/' in url:raise TimeoutError()
            if '/repo/tree?' in url:return {'Code':200,'Data':{'Files':[{'Path':'xtac-umi-g1-task-261129','Type':'tree'}]}}
            return {'total_frames':108000,'total_episodes':10,'fps':30}
        result=module.refresh_catalog(catalog,'modelscope',fetch)
        self.assertEqual(result['status'],'partial')
        self.assertEqual(result['succeeded'],1);self.assertEqual(result['failed'],1)
        self.assertEqual(next(d for d in catalog['datasets'] if d['id']=='raw')['duration']['total_hours'],1)
        retained=next(d for d in catalog['datasets'] if d['id']=='xhe')
        self.assertEqual(retained['duration']['total_hours'],10)
        self.assertEqual(retained['metadata']['catalog_listing_status'],'present')
    def test_refresh_reconciles_new_repositories_and_preserves_confirmed_task_edits_without_excel(self):
        root=Path(__file__).resolve().parents[1]
        original=json.loads((root/'public/data/workbench.json').read_text(encoding='utf8'))
        catalog=json.loads((root/'data/catalogs/viewer.json').read_text(encoding='utf8'))
        task_id=original['tasks'][0]['id']
        with tempfile.TemporaryDirectory() as directory:
            directory=Path(directory);snapshot=directory/'snapshot.json';cache=directory/'catalog.json';editor=directory/'editor.json'
            snapshot.write_text(json.dumps(original),encoding='utf8');cache.write_text(json.dumps(catalog),encoding='utf8')
            editor.write_text(json.dumps({'version':1,'tasks':{task_id:{'name':'Confirmed request','english_names':['refresh-example'],
                'demand_sources':[{'name':'Demand team','file':'request.xlsx','description':'approved'}]}},'datasets':{},'mappings':{},'created_tasks':{}}),encoding='utf8')
            def refresh(current,platform,**kwargs):
                if platform=='huggingface':
                    current['datasets'].append({'id':'hf-new','repo_id':'TacVerse/taccap-g1-refresh-example','name':'refresh-example','platform':platform,
                        'metadata':{},'episodes':12,'total_frames':108000,'duration':{'total_hours':1,'total_seconds':3600},'urls':{},
                        'tags':{'scene':[],'capability':[],'object':[],'custom':[]},'provenance':[{'file':'https://huggingface.co/datasets/TacVerse/taccap-g1-refresh-example','sheet':'meta/info.json','row':0}]})
                    variant=json.loads(json.dumps(current['datasets'][-1]));variant.update({'id':'hf-letter','repo_id':'TacVerse/taccap-g1-refresh-example-c','name':'refresh-example-c'})
                    current['datasets'].append(variant)
                return {'status':'success','succeeded':1,'failed':0}
            with patch('sys.argv',['refresh','--catalog',str(cache),'--snapshot',str(snapshot),'--editor',str(editor)]),patch.object(module,'refresh_catalog',side_effect=refresh),patch.object(module,'refresh_statistics_collections'),patch.object(module,'refresh_samples',return_value={'items':[]}),contextlib.redirect_stdout(io.StringIO()):module.main()
            updated=json.loads(snapshot.read_text(encoding='utf8'));task=next(t for t in updated['tasks'] if t['id']==task_id)
            self.assertEqual(task['name'],'Confirmed request');self.assertEqual(task['demand_sources'][0]['name'],'Demand team')
            self.assertEqual(task['related_datasets'],['hf-new','hf-letter'])
            self.assertEqual(len(updated['tasks']),len(original['tasks']))
            self.assertIn(task_id,next(d for d in updated['datasets'] if d['id']=='hf-new')['related_tasks'])
            self.assertEqual(next(d for d in updated['datasets'] if d['id']=='hf-letter')['english_name'],'refresh-example')
            self.assertEqual(updated['metadata']['platform_refresh']['platforms']['huggingface']['status'],'success')
    def test_concurrent_confirmed_changes_prevent_refresh_from_overwriting_files(self):
        with tempfile.TemporaryDirectory() as directory:
            directory=Path(directory);snapshot=directory/'snapshot.json';cache=directory/'catalog.json';editor=directory/'editor.json'
            snapshot.write_text('original snapshot',encoding='utf8');cache.write_text(json.dumps(self.fixture()),encoding='utf8');editor.write_text('original edits',encoding='utf8')
            before=cache.read_bytes()
            def reconcile(*args,**kwargs):
                snapshot.with_suffix('.refresh.tmp').write_text('refreshed snapshot',encoding='utf8')
                editor.write_text('new confirmed edits',encoding='utf8')
            with patch('sys.argv',['refresh','--catalog',str(cache),'--snapshot',str(snapshot),'--editor',str(editor),'--platform','modelscope']),patch.object(module,'refresh_catalog',return_value={'status':'success'}),patch.object(module.subprocess,'run',side_effect=reconcile):
                with self.assertRaises(RuntimeError):module.main()
            self.assertEqual(snapshot.read_text(encoding='utf8'),'original snapshot');self.assertEqual(cache.read_bytes(),before)
if __name__=='__main__':unittest.main()
