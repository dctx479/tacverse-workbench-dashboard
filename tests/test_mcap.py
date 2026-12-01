import io
import struct
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

from mcap.writer import Writer, CompressionType, IndexType
from scripts import mcap_metadata as module
from scripts import refresh_platforms


def fixture(duration='2500000000', summary=True):
    output = io.BytesIO()
    writer = Writer(output, compression=CompressionType.NONE, use_chunking=False,
                    index_types=IndexType.ALL if summary else IndexType.NONE,
                    use_statistics=summary, repeat_channels=summary, repeat_schemas=summary,
                    use_summary_offsets=summary)
    writer.start()
    channel = writer.register_channel('/camera', 'raw', 0)
    writer.add_message(channel, 1_000_000_000, b'message-body', 1_000_000_000)
    writer.add_message(channel, 4_000_000_000, b'message-body', 4_000_000_000)
    writer.add_metadata('xhe.episode', {'episode_id': 'ep1', **({'duration_ns': duration} if duration is not None else {})})
    writer.add_metadata('xhe.schema', {'profile': 'umi.dual.head-stereo'})
    writer.finish()
    return output.getvalue()


class McapTests(unittest.TestCase):
    def extract(self, data):
        ranges = []
        def read(start, end):
            ranges.append((start, end))
            return data[start:end + 1]
        result = module.extract({'size': len(data), 'path': 'task/ep.xhe.mcap', 'revision': 'a' * 40}, read)
        return result, ranges

    def test_indexed_episode_duration_and_messages_are_distinct(self):
        data = fixture()
        result, ranges = self.extract(data)
        self.assertEqual(result['duration_ns'], 2_500_000_000)
        self.assertEqual(result['message_count'], 2)
        self.assertEqual(result['duration_basis'], 'xhe.episode.duration_ns')
        body = data.index(b'message-body')
        self.assertFalse(any(start <= body <= end for start, end in ranges))

    def test_timestamp_span_is_used_only_when_explicit_duration_is_absent(self):
        result, _ = self.extract(fixture(None))
        self.assertEqual(result['duration_ns'], 3_000_000_000)
        self.assertEqual(result['duration_basis'], 'mcap.statistics.message_time_span')
        with self.assertRaises(ValueError): self.extract(fixture('-1'))
        self.assertEqual(self.extract(fixture('0'))[0]['duration_ns'], 0)

    def test_bad_magic_and_missing_summary_do_not_trigger_body_scan(self):
        for data in [fixture()[:-8] + b'badmagic', fixture(summary=False)]:
            calls = []
            with self.assertRaises(ValueError):
                module.extract({'size': len(data)}, lambda start, end: calls.append((start, end)) or data[start:end+1])
            self.assertEqual(len(calls), 1)

    def test_oversized_summary_is_refused_before_read(self):
        size = module.MAX_SECTION + 100
        footer = struct.pack('<BQQQI', 2, 20, 8, 0, 0) + module.MAGIC
        calls = []
        with self.assertRaises(ValueError):
            module.extract({'size': size}, lambda start, end: calls.append((start, end)) or footer)
        self.assertEqual(calls, [(size-37, size-1)])

    def test_summary_message_or_malformed_record_is_refused(self):
        for data in [struct.pack('<BQ', 5, 0), struct.pack('<BQ', 11, 500)]:
            with self.assertRaises(ValueError): list(module.records(data, {11}))

    def test_range_200_wrong_offsets_truncation_and_extra_bytes_are_refused(self):
        class Response(io.BytesIO):
            status = 206
            headers = {'Content-Range': 'bytes 1-3/5'}
        for status, content_range, body in [(200,'bytes 1-3/5',b'123'),(206,'bytes 0-2/5',b'123'),(206,'bytes 1-3/5',b'12'),(206,'bytes 1-3/5',b'1234')]:
            response = Response(body);response.status=status;response.headers={'Content-Range':content_range}
            with self.assertRaises(ValueError):module.read_range('https://example.com',5,1,3,opener=lambda *args,**kwargs:response)
            if status == 200:self.assertEqual(response.tell() if not response.closed else 0,0)
        self.assertEqual(module.read_range('https://example.com',5,1,3,opener=lambda *args,**kwargs:Response(b'123')),b'123')

    def test_paginated_listing_pins_revisions_and_counts_files_once(self):
        calls = []
        def fetch(url, *args):
            calls.append(url)
            entries=[{'Path':f'task/ep{i}.mcap','Revision':'a'*40,'Size':100,'Type':'blob'} for i in range(100)] if 'PageNumber=1&' in url else []
            return {'Code':200,'Data':{'Files':entries}}
        files = module.list_modelscope_files('task',None,fetch)
        self.assertEqual(len(files),100);self.assertEqual(len(calls),2)
        self.assertTrue(all(file['revision']=='a'*40 for file in files))

    def test_partial_file_failures_keep_known_duration_without_fabricating_frames(self):
        data=fixture()
        files=[{'path':f'task/{i}.mcap','size':len(data),'revision':'a'*40} for i in range(2)]
        def read(url,size,start,end,*args):
            if '1.mcap' in url:raise TimeoutError()
            return data[start:end+1]
        with patch.object(module,'list_modelscope_files',return_value=files):
            result=module.refresh_modelscope_mcap('task',None,None,'now',read)
        self.assertEqual(result['episodes'],2);self.assertIsNone(result['total_frames'])
        self.assertEqual(result['mcap']['known_seconds'],2.5)
        self.assertIsNone(result['mcap']['message_count']);self.assertNotIn('duration',result)
        self.assertEqual(len(result['mcap']['failed_files']),1)

    def test_unchanged_file_version_reuses_verified_metadata(self):
        data=fixture()
        file={'path':'task/ep.mcap','size':len(data),'revision':'a'*40}
        evidence=module.extract(file,lambda start,end:data[start:end+1])
        with patch.object(module,'list_modelscope_files',return_value=[file]):
            result=module.refresh_modelscope_mcap('task',None,None,'now',lambda *args:self.fail('Unchanged MCAP file was downloaded again'),previous={'files':[evidence]})
        self.assertEqual(result['duration']['total_seconds'],2.5)

    def test_unpinned_lfs_file_requires_stable_content_hash_and_listing(self):
        data=fixture();file={'path':'task/ep.mcap','size':len(data),'revision':'master','sha256':'b'*64}
        with patch.object(module,'list_modelscope_files',side_effect=[[file],[{**file,'sha256':'c'*64}]]):
            with self.assertRaisesRegex(ValueError,'changed during'):
                module.refresh_modelscope_mcap('task',None,None,'now',lambda url,size,start,end,*args:data[start:end+1])

    def test_transient_range_timeout_is_retried(self):
        response=io.BytesIO(b'123');response.status=206;response.headers={'Content-Range':'bytes 1-3/5'}
        with patch.object(module.time,'sleep'),patch.object(module,'urlopen'):
            calls=iter([TimeoutError(),response])
            def opener(*args,**kwargs):
                value=next(calls)
                if isinstance(value,Exception):raise value
                return value
            self.assertEqual(module.read_range('https://example.com',5,1,3,opener=opener),b'123')

    def test_missing_lerobot_info_falls_back_only_for_modelscope_404(self):
        catalog={'datasets':[],'metadata':{'sources':[]}}
        def fetch(url,*args):
            if '/TacVerse-XHE/' in url:return {'Code':200,'Data':{'Files':[]}}
            if '/repo/tree?' in url:return {'Code':200,'Data':{'Files':[{'Path':'xtac-umi-g1-task-261129','Type':'tree'}]}}
            raise HTTPError(url,404,'missing',{},None)
        measured={'data_format':'mcap','episodes':1,'total_frames':None,'duration':{'total_seconds':2.5,'total_hours':2.5/3600},'metadata':{'last_refresh_status':'ok'},'mcap':{'failed_files':[]}}
        with patch.object(refresh_platforms,'resolve_token',return_value=None),patch.object(refresh_platforms,'refresh_modelscope_mcap',return_value=measured) as fallback:
            status=refresh_platforms.refresh_catalog(catalog,'modelscope',fetch)
        self.assertEqual(status['succeeded'],1);fallback.assert_called_once()
        self.assertEqual(catalog['datasets'][0]['data_format'],'mcap')
        self.assertFalse(any(origin['sheet']=='meta/info.json' for origin in catalog['datasets'][0]['provenance']))

    def test_xhe_repository_is_used_for_directory_and_range_requests(self):
        data=fixture()
        def fetch(url,*args):
            self.assertIn('/datasets/XenseRobotics/TacVerse-XHE/repo/tree?',url)
            return {'Code':200,'Data':{'Files':[{'Path':'task/ep.mcap','Revision':'a'*40,'Size':len(data),'Type':'blob'}]}}
        def read(url,size,start,end,*args):
            self.assertIn('/datasets/XenseRobotics/TacVerse-XHE/repo?',url)
            return data[start:end+1]
        result=module.refresh_modelscope_mcap('task',None,fetch,'now',read,repo='XenseRobotics/TacVerse-XHE')
        self.assertEqual(result['duration']['total_seconds'],2.5)
        self.assertEqual(result['episodes'],1)

    def test_repository_migration_reuses_only_matching_content_hash_and_size(self):
        data=fixture();old={'path':'old/ep.mcap','size':len(data),'revision':'a'*40,'sha256':'c'*64}
        evidence=module.extract(old,lambda start,end:data[start:end+1])
        new={**old,'path':'new/ep.mcap','revision':'b'*40}
        with patch.object(module,'list_modelscope_files',return_value=[new]):
            result=module.refresh_modelscope_mcap('new',None,None,'now',lambda *args:self.fail('Verified migrated bytes were fetched again'),previous={'files':[evidence]},repo='XenseRobotics/TacVerse-XHE')
        self.assertEqual(result['duration']['total_seconds'],2.5)
        self.assertEqual(result['mcap']['files'][0]['path'],'new/ep.mcap')
        self.assertEqual(result['mcap']['files'][0]['revision'],'b'*40)


if __name__ == '__main__':unittest.main()
