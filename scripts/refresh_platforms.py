"""Refresh public HF/MS metadata. Failed requests preserve the last good cache.

Credentials come from HF_TOKEN/MS_TOKEN or the active Python environment's
HF/MS SDK login cache, only on the server. No local Excel, WSL checkout, or
viewer runtime is required by the scheduled GitHub job.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor,as_completed
from datetime import date,datetime,timezone
import hashlib
from http.client import IncompleteRead
import json
import math
import os
from pathlib import Path
import re
import subprocess
import time
from urllib.error import HTTPError
from urllib.parse import quote,urlencode
from urllib.request import Request,urlopen
try:
    from mcap_metadata import refresh_modelscope_mcap
except ImportError:
    from scripts.mcap_metadata import refresh_modelscope_mcap

class CatalogVisibilityError(ValueError):
    """A large listing reduction cannot establish deletion or complete access."""

PUBLICATION_REPO='TacVerse/TacVerse'
STATISTICS_COLLECTIONS={
    'publication':'TacVerse/tacverse-6a963afcd810c6db414bcce6',
    'raw':'TacVerse/raw-6a9ead0aa8f361f8636111f7',
}
SAMPLE_COLLECTION='TacVerse/tacverse-samples-6a97cf6d157fe67e799a1bc7'
MODELSCOPE_REPOS=('XenseRobotics/TacVerse-Raw','XenseRobotics/TacVerse-XHE')

def modelscope_repo(record):
    return record.get('hub_repo_id') or record.get('metadata',{}).get('hub_repo_id') or MODELSCOPE_REPOS[0]

def modelscope_identities(repo,fetch,token):
    identities=[]
    for page in range(1,101):
        endpoint='https://modelscope.cn/api/v1/datasets/'+quote(repo,safe='/')+'/repo/tree?'+urlencode({'Revision':'master','Root':'','PageNumber':page,'PageSize':50})
        payload=fetch(endpoint,token,True)
        if payload.get('Code')!=200 or not isinstance(payload.get('Data',{}).get('Files'),list):raise ValueError('Invalid ModelScope tree')
        files=payload['Data']['Files']
        for item in files:
            name=item.get('Path') or item.get('Name')
            if isinstance(name,str) and '/' not in name and name.startswith(('xtac-umi-g1-','taccap-g1-')) and item.get('Type','').lower() in ('tree','directory','dir'):
                # Preserve existing Raw identities. New sources include their
                # repository so matching slugs cannot overwrite Raw records.
                logical_id=('TacVerse/' if repo==MODELSCOPE_REPOS[0] else repo+'/')+name
                identities.append({'repo_id':logical_id,'path':name,'hub_repo_id':repo,'hub_path':name,'statistics_role':'collection',
                    'url':'https://modelscope.cn/datasets/'+repo+'/files?'+urlencode({'path':name})})
        if len(files)<50:return identities
    raise ValueError('ModelScope pagination limit exceeded')

def publication_identities(fetch,token,revision='main'):
    """Only the two mode folders contain published LeRobot datasets."""
    identities=[]
    for mode in ('taccap-g1','xtac-umi-g1'):
        endpoint='https://huggingface.co/api/datasets/'+PUBLICATION_REPO+'/tree/'+quote(revision,safe='')+'/'+mode+'?limit=1000'
        entries=fetch(endpoint,token)
        if not isinstance(entries,list) or len(entries)>=1000:raise ValueError('Incomplete publication directory listing')
        for entry in entries:
            path=entry.get('path','')
            if entry.get('type')!='directory' or not path.startswith(mode+'/') or path.count('/')!=1 or not path.split('/')[-1].startswith(mode+'-'):continue
            identities.append({'repo_id':PUBLICATION_REPO+'/'+path,'path':path.split('/')[-1],
                'url':'https://huggingface.co/datasets/'+PUBLICATION_REPO+'/tree/main/'+quote(path,safe='/'),
                'hub_repo_id':PUBLICATION_REPO,'hub_path':path,'revision':revision,'statistics_role':'publication'})
    if not identities:raise ValueError('Empty publication directory listing')
    return identities

def fetch_json(url,token=None,modelscope=False,timeout=20):
    headers={'User-Agent':'TacVerse-Workbench/1.0'}
    if token:
        headers['Authorization']='Bearer '+token
        if modelscope:headers.update({'Token':token,'Cookie':'m_session_id='+quote(token)})
    for attempt in range(3):
        try:
            with urlopen(Request(url,headers=headers),timeout=timeout) as response:
                return json.load(response)
        except (OSError,TimeoutError,IncompleteRead) as error:
            if isinstance(error,HTTPError):error.close()
            if isinstance(error,HTTPError) and error.code not in (408,429,500,502,503,504):raise
            if attempt==2:raise
            time.sleep(attempt+1)

def safe_error(error):
    if isinstance(error,CatalogVisibilityError):return str(error)
    if isinstance(error,HTTPError):return 'HTTP '+str(error.code)
    return type(error).__name__

def read_huggingface_info(fetch,url):
    try:
        return fetch(url),url
    except IncompleteRead:
        # info.json is a Git metadata file; the raw route can return it
        # directly when the resolve route truncates the response.
        raw=url.replace('/resolve/','/raw/',1)
        return fetch(raw),raw

def resolve_token(platform):
    value=os.environ.get('HF_TOKEN' if platform=='huggingface' else 'MS_TOKEN')
    if value and value.strip():return value.strip()
    if platform=='huggingface':
        try:
            from huggingface_hub import get_token
            value=get_token()
            if value:return value
        except ImportError:pass
        cached=Path(r'\\wsl.localhost\Ubuntu-24.04\home\ubuntu\.cache\huggingface\token')
        if cached.is_file():return cached.read_text(encoding='utf8').strip() or None
    else:
        try:
            from modelscope.hub.api import ModelScopeConfig
            for cookie in ModelScopeConfig.get_cookies() or []:
                if cookie.name=='m_session_id' and not cookie.is_expired():return cookie.value
        except Exception:pass
        # Reuse the viewer's trusted SDK helper; its secret stdout stays inside
        # this process and is never included in tool output, snapshots or logs.
        for executable in ['/home/ubuntu/xense/xense-lerobot-viewer/.venv/bin/python','python3']:
            try:
                result=subprocess.run(['wsl','-d','Ubuntu-24.04','--',executable,'/home/ubuntu/xense/xense-lerobot-viewer/scripts/modelscope_cached_token.py'],capture_output=True,text=True,timeout=10)
                if result.returncode==0 and result.stdout.strip():return result.stdout.strip()
            except (OSError,subprocess.TimeoutExpired):pass
    return None

def number(value):
    return not isinstance(value,bool) and isinstance(value,(int,float)) and math.isfinite(value)

def metadata(info,now):
    frames=info.get('total_frames');episodes=info.get('total_episodes');fps=info.get('fps')
    if not number(frames) or frames<0 or not number(fps) or fps<=0:raise ValueError('Incomplete dataset metadata')
    result={'data_format':'lerobot','status':'valid','total_frames':frames,'episodes':episodes if number(episodes) and episodes>=0 else None,
        'metadata':{'catalog_refreshed_at':now,'metadata_state':'ok','stats_fps':fps,'info_sha256':hashlib.sha256(json.dumps(info,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()).hexdigest(),'last_refresh_status':'ok'}}
    result['duration']={'total_hours':frames/fps/3600,'total_seconds':frames/fps}
    return result

def sample_capture_config(info):
    config={}
    for field in ('robot_type','tracker_mount_revision'):
        value=info.get(field)
        if isinstance(value,str) and value.strip():config[field]=value.strip()
    for field in ('capture_date','collection_date','recording_date'):
        value=info.get(field)
        if isinstance(value,str) and re.fullmatch(r'\d{4}-\d{2}-\d{2}',value):
            try:
                config['capture_date']=date.fromisoformat(value).isoformat()
                break
            except ValueError:
                continue
    streams=[]
    features=info.get('features')
    for name,feature in features.items() if isinstance(features,dict) else ():
        if not isinstance(feature,dict) or feature.get('dtype') not in ('video','image'):continue
        stream={'name':name}
        video=feature.get('info') or feature.get('video_info')
        if not isinstance(video,dict):video={}
        axes,shape=feature.get('names'),feature.get('shape')
        dimensions=dict(zip(axes,shape)) if isinstance(axes,list) and isinstance(shape,list) and all(isinstance(axis,str) for axis in axes) else {}
        for axis in ('width','height'):
            value=video.get('video.'+axis)
            if type(value) is not int or value<=0:value=dimensions.get(axis)
            if type(value) is int and value>0:stream[axis]=value
        fps=video.get('video.fps')
        if number(fps) and fps>0:stream['fps']=fps
        codec=video.get('video.codec')
        if isinstance(codec,str) and codec.strip():stream['codec']=codec.strip()
        streams.append(stream)
    if streams:config['streams']=streams
    return config

def collection_repositories(collection,slug,public_only=False):
    if collection.get('slug')!=slug or (public_only and collection.get('private')) or not isinstance(collection.get('items'),list):
        raise ValueError('Invalid Hugging Face collection')
    repos={}
    for item in collection['items']:
        if item.get('type')!='dataset' or (public_only and item.get('private')):continue
        repo_id=item.get('id','')
        if not isinstance(repo_id,str) or not re.fullmatch(r'[\w.-]+/[\w.-]+',repo_id,flags=re.ASCII):
            raise ValueError('Invalid collection repository ID')
        repos.setdefault(repo_id.casefold(),repo_id)
    return list(repos.values())

def refresh_statistics_collections(catalog,fetch=fetch_json):
    now=datetime.now(timezone.utc).isoformat()
    token=resolve_token('huggingface')
    previous=catalog['metadata'].get('tacverse_collections',{})
    states={}
    for role,slug in STATISTICS_COLLECTIONS.items():
        try:
            payload=fetch('https://huggingface.co/api/collections/'+slug,token)
            repo_ids=collection_repositories(payload,slug)
            if not repo_ids:raise ValueError('Empty statistics collection')
            states[role]={'repo_ids':repo_ids,'listed_at':now,'attempted_at':now}
        except Exception as error:
            if not previous.get(role,{}).get('listed_at'):
                raise RuntimeError(f'Unable to establish the {role} collection membership: {safe_error(error)}') from error
            states[role]={**previous[role],'attempted_at':now,'listing_error':safe_error(error)}
    catalog['metadata']['tacverse_collections']=states

def refresh_samples(catalog,fetch=fetch_json,workers=6):
    """Resolve membership from the collection detail, which lists every item."""
    now=datetime.now(timezone.utc).isoformat()
    previous=catalog['metadata'].get('sample_collection') or {'items':[]}
    state={**previous,'attempted_at':now}
    catalog['metadata']['sample_collection']=state
    try:
        collection=fetch('https://huggingface.co/api/collections/'+SAMPLE_COLLECTION)
        repo_ids=collection_repositories(collection,SAMPLE_COLLECTION,public_only=True)
    except Exception as error:
        state['listing_error']=safe_error(error)
        return state

    cached={item['repo_id'].casefold():item for item in previous['items']}
    def read(repo_id):
        url='https://huggingface.co/datasets/'+quote(repo_id,safe='/')+'/resolve/main/meta/info.json'
        try:
            info,_=read_huggingface_info(fetch,url)
            item={'repo_id':repo_id,'measured_at':now}
            for source,field in [('total_frames','frames'),('total_episodes','episodes'),('fps','fps')]:
                value=info.get(source)
                if number(value) and (value>0 if field=='fps' else value>=0):item[field]=value
            if 'frames' in item and 'fps' in item:item['seconds']=item['frames']/item['fps']
            capture=sample_capture_config(info)
            if capture:item['capture']=capture
            if len(item)==2:raise ValueError('Missing sample measurements and capture configuration')
            return item
        except Exception as error:
            return {**cached.get(repo_id.casefold(),{}),'repo_id':repo_id,'error':safe_error(error)}

    with ThreadPoolExecutor(max_workers=workers) as pool:
        items=list(pool.map(read,repo_ids))
    state.update({'listed_at':now,'items':items})
    state.pop('listing_error',None)
    return state

def refresh_catalog(catalog,platform,fetch=fetch_json,limit=None,workers=6,known_only=False,allow_catalog_shrink=False):
    now=datetime.now(timezone.utc).isoformat()
    old=[d for d in catalog['datasets'] if d['platform']==platform]
    by_repo={d['repo_id']:d for d in old}
    token=resolve_token(platform)
    listing_failures=[]
    listed_modelscope=set()
    if known_only:
        identities=[{'repo_id':d['repo_id'],'url':d.get('urls',{}).get('hub',''),'path':d['repo_id'].split('/')[-1],
            **({'hub_repo_id':PUBLICATION_REPO,'hub_path':d['hub_path'],'statistics_role':'publication'} if d.get('hub_repo_id')==PUBLICATION_REPO else {'hub_repo_id':modelscope_repo(d),'hub_path':d.get('hub_path') or d['repo_id'].split('/')[-1],'statistics_role':'collection'} if platform=='modelscope' else {})} for d in old if d['repo_id'].split('/')[-1].startswith(('xtac-umi-g1-','taccap-g1-'))]
    elif platform=='huggingface':
        listed=fetch('https://huggingface.co/api/datasets?'+urlencode({'author':'TacVerse','limit':1000}),token)
        if not isinstance(listed,list):raise ValueError('Invalid HF dataset list')
        identities=[{'repo_id':d['id'],'url':'https://huggingface.co/datasets/'+d['id'],'path':d['id'].split('/')[-1]} for d in listed if isinstance(d.get('id'),str) and d['id'].split('/')[-1].startswith(('xtac-umi-g1-','taccap-g1-'))]
        if not limit:
            members=catalog['metadata'].get('tacverse_collections',{})
            repo_ids={item['repo_id'].casefold() for item in identities}
            for state in members.values():
                for repo_id in state['repo_ids']:
                    if repo_id==PUBLICATION_REPO or repo_id.casefold() in repo_ids:continue
                    identities.append({'repo_id':repo_id,'url':'https://huggingface.co/datasets/'+repo_id,'path':repo_id.split('/')[-1]})
                    repo_ids.add(repo_id.casefold())
        publication=next((d for d in listed if d.get('id')==PUBLICATION_REPO),None)
        if not publication and PUBLICATION_REPO in catalog['metadata'].get('tacverse_collections',{}).get('publication',{}).get('repo_ids',[]):
            publication={'id':PUBLICATION_REPO}
        if publication:
            try:identities.extend(publication_identities(fetch,token,publication.get('sha') or 'main'))
            except Exception as error:listing_failures.append({'repo_id':PUBLICATION_REPO,'error':safe_error(error),'retained_previous':True})
            if not listing_failures:
                catalog['metadata']['excluded_folders']=[entry for entry in catalog['metadata'].get('excluded_folders',[]) if entry.get('repo_id')!=PUBLICATION_REPO]
                catalog['metadata']['publication_roots']=[{'repo_id':PUBLICATION_REPO,'directories':sum(item.get('hub_repo_id')==PUBLICATION_REPO for item in identities),'revision':publication.get('sha') or 'main'}]
    else:
        identities=[]
        for repo in MODELSCOPE_REPOS:
            try:
                identities.extend(modelscope_identities(repo,fetch,token));listed_modelscope.add(repo)
            except Exception as error:
                listing_failures.append({'repo_id':repo,'error':safe_error(error),'retained_previous':True})
    if not identities:raise ValueError('Empty platform catalog; retained previous data')
    if platform=='huggingface' and not limit and not known_only and not allow_catalog_shrink:
        repositories=[d for d in old if d.get('hub_repo_id')!=PUBLICATION_REPO]
        known_count=len(repositories)
        listed_count=len({item['repo_id'] for item in identities if item.get('hub_repo_id')!=PUBLICATION_REPO})
        listed_repos={item['repo_id'] for item in identities}
        missing_confirmed=[record for record in repositories if record.get('metadata',{}).get('catalog_listing_status')!='absent' and record['repo_id'] not in listed_repos]
        if missing_confirmed or (known_count>=20 and listed_count<known_count/2):
            raise CatalogVisibilityError(f'HuggingFace catalog shrank from {known_count} to {listed_count}; verify token access to private TacVerse datasets before replacing the confirmed catalog')
    if limit:identities=identities[:limit]
    successes=0;failures=len(listing_failures);failure_details=list(listing_failures)
    if not limit and not known_only:
        listed_repos={item['repo_id'] for item in identities}
        for record in old:
            if listing_failures and record.get('hub_repo_id')==PUBLICATION_REPO:continue
            if platform=='modelscope' and modelscope_repo(record) not in listed_modelscope:continue
            record.setdefault('metadata',{})['catalog_listing_status']='present' if record['repo_id'] in listed_repos else 'absent'
    def read(item):
        previous=by_repo.get(item['repo_id'])
        if platform=='huggingface':
            endpoint='https://huggingface.co/datasets/'+(item.get('hub_repo_id') or item['repo_id'])+'/resolve/'+quote(item.get('revision','main'),safe='')+'/'+(quote(item['hub_path'],safe='/')+'/' if item.get('hub_repo_id')==PUBLICATION_REPO else '')+'meta/info.json'
        else:endpoint='https://modelscope.cn/api/v1/datasets/'+item['hub_repo_id']+'/repo?'+urlencode({'Revision':'master','FilePath':item['hub_path']+'/meta/info.json'})
        try:
            try:
                if platform=='huggingface':
                    info,endpoint=read_huggingface_info(lambda url:fetch(url,token,False),endpoint)
                else:
                    info=fetch(endpoint,token,True)
                if not isinstance(info,dict):raise ValueError('Invalid metadata')
                measured=metadata(info,now)
            except HTTPError as error:
                if platform!='modelscope' or error.code!=404:raise
                error.close()
                evidence=(previous or {}).get('mcap') or {'files':[file for record in old for file in record.get('mcap',{}).get('files',[])]}
                measured=refresh_modelscope_mcap(item['hub_path'],token,fetch,now,previous=evidence,repo=item['hub_repo_id'])
                endpoint='https://modelscope.cn/api/v1/datasets/'+item['hub_repo_id']+'/repo/tree?'+urlencode({'Revision':'master','Root':item['hub_path']})
            if previous:result=json.loads(json.dumps(previous))
            else:
                result={'id':platform+'-'+hashlib.sha256(item['repo_id'].encode()).hexdigest()[:16],'repo_id':item['repo_id'],'name':item['path'],'platform':platform,'layout':'dataset','episodes':None,'size_bytes':None,
                    'metadata':{'created_at':'','last_modified':''},'tags':{'scene':[],'capability':[],'object':[],'custom':[]},'related_tasks':[],'urls':{'hub':item['url']},'provenance':[{'file':endpoint,'sheet':'meta/info.json','row':0}]}
            if platform=='modelscope':result.update({'hub_repo_id':item['hub_repo_id'],'hub_path':item['hub_path'],'statistics_role':'collection'})
            previous_meta=result.get('metadata',{})
            if item.get('hub_repo_id')==PUBLICATION_REPO:
                result.update({'hub_repo_id':PUBLICATION_REPO,'hub_path':item['hub_path'],'statistics_role':'publication','record_kind':'published'})
            result.pop('duration',None)
            result.update(measured);result['metadata']={**previous_meta,**result['metadata'],'stats_source_url':endpoint,'catalog_listing_status':'present'}
            result['metadata'].pop('last_refresh_error',None)
            is_mcap=measured['data_format']=='mcap'
            if is_mcap:
                result['metadata'].pop('stats_fps',None)
                result.pop('config',None)
                result['provenance']=[origin for origin in result.get('provenance',[]) if origin.get('sheet')!='meta/info.json']
            else:
                result.pop('mcap',None)
                result['config']={**result.get('config',{}),'robot':info.get('robot_type') or result.get('config',{}).get('robot',''),'fps':info['fps'],'cameras':result.get('config',{}).get('cameras',[])}
            result['provenance']=[*result.get('provenance',[]),{'file':endpoint,'sheet':'MCAP indexed metadata' if is_mcap else 'meta/info.json','row':0,'refreshed_at':now}]
            result['provenance']=list({(p['file'],p.get('sheet','')):p for p in result['provenance']}.values())
            success=not is_mcap or not result['mcap']['failed_files']
            if not success:
                failure_details.append({'repo_id':item['repo_id'],'error':'Incomplete MCAP metadata','retained_previous':False,'files':result['mcap']['failed_files']})
            return result,success
        except Exception as error:
            failure_details.append({'repo_id':item['repo_id'],'error':safe_error(error),'retained_previous':previous is not None})
            if not previous:
                previous={'id':platform+'-'+hashlib.sha256(item['repo_id'].encode()).hexdigest()[:16],'repo_id':item['repo_id'],'name':item['path'],'platform':platform,'layout':'dataset','episodes':None,'size_bytes':None,'metadata':{'created_at':'','last_modified':''},'tags':{'scene':[],'capability':[],'object':[],'custom':[]},'related_tasks':[],'urls':{'hub':item['url']},'provenance':[{'file':endpoint,'sheet':'meta/info.json','row':0}]}
            if item.get('hub_repo_id')==PUBLICATION_REPO:previous.update({'hub_repo_id':PUBLICATION_REPO,'hub_path':item['hub_path'],'statistics_role':'publication','record_kind':'published'})
            if platform=='modelscope':previous.update({'hub_repo_id':item['hub_repo_id'],'hub_path':item['hub_path'],'statistics_role':'collection'})
            previous['metadata']={**previous.get('metadata',{}),'last_refresh_status':'failed','last_refresh_attempted_at':now,'last_refresh_error':safe_error(error),'catalog_listing_status':'present'}
            return previous,False
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures=[pool.submit(read,item) for item in identities]
        try:
            for future in as_completed(futures,timeout=1200):
                result,success=future.result()
                successes+=int(success);failures+=int(not success)
                if result:by_repo[result['repo_id']]=result
                if fetch is fetch_json and (successes+failures)%100==0:print(f'{platform}: {successes+failures}/{len(identities)} checked, {successes} succeeded',flush=True)
        except TimeoutError:
            for future in futures:future.cancel()
            failures=len(identities)-successes
    catalog['datasets']=[d for d in catalog['datasets'] if d['platform']!=platform]+list(by_repo.values())
    status='success' if not failures and not limit and not known_only else 'partial' if successes else 'failed'
    sources=catalog['metadata'].setdefault('sources',[])
    source=next((s for s in sources if s['platform']==platform),None)
    if source:
        source['included_repositories']=len(by_repo)
        if status=='success':source['refreshed_at']=now
    return {'status':status,'refreshed_at':now if status=='success' else None,'succeeded':successes,'failed':failures,'failures':sorted(failure_details,key=lambda item:item['repo_id']),'listing_source':'known_cache' if known_only else 'platform_api'}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--catalog',type=Path,default=Path('data/catalogs/viewer.json'))
    parser.add_argument('--snapshot',type=Path,default=Path('public/data/workbench.json'))
    parser.add_argument('--editor',type=Path,default=Path('data/overrides/editor.json'))
    parser.add_argument('--limit',type=int,help='Smoke-test limit; never marked a full refresh')
    parser.add_argument('--output',type=Path,help='Write a test cache only, without updating the dashboard')
    parser.add_argument('--known-only',action='store_true',help='Refresh known repositories without claiming a complete platform listing')
    parser.add_argument('--allow-catalog-shrink',action='store_true',help='Explicitly accept a verified large reduction in the HuggingFace catalog')
    parser.add_argument('--platform',choices=['all','huggingface','modelscope'],default='all')
    parser.add_argument('--workers',type=int,default=6)
    args=parser.parse_args()
    def content(path):return path.read_bytes() if path.exists() else None
    original_snapshot=content(args.snapshot) if not args.output else None
    original_editor=content(args.editor) if not args.output else None
    catalog=json.loads(args.catalog.read_text(encoding='utf8'));results={}
    if args.platform!='modelscope' and not args.limit and not args.known_only:
        refresh_statistics_collections(catalog)
    previous_refresh=catalog['metadata'].get('refresh',{})
    previous_results={platform:{**result,'attempted_at':result.get('attempted_at') or previous_refresh.get('attempted_at')} for platform,result in previous_refresh.get('platforms',{}).items()}
    for platform in (['huggingface','modelscope'] if args.platform=='all' else [args.platform]):
        attempted_at=datetime.now(timezone.utc).isoformat()
        try:results[platform]=dict(refresh_catalog(catalog,platform,limit=args.limit,workers=args.workers,known_only=args.known_only,allow_catalog_shrink=args.allow_catalog_shrink))
        except Exception as error:results[platform]={'status':'failed','error':safe_error(error),'succeeded':0,'failed':0,'failures':[],'listing_source':'known_cache' if args.known_only else 'platform_api'}
        results[platform]['attempted_at']=attempted_at
    if 'huggingface' in results and not args.limit and not args.known_only:
        samples=refresh_samples(catalog,workers=args.workers)
        if samples.get('listing_error') and not samples.get('listed_at'):
            raise RuntimeError('Unable to establish the Sample collection membership: '+samples['listing_error'])
        print('HuggingFace samples: '+json.dumps({'datasets':len(samples['items']),
              'failed':sum(bool(item.get('error')) for item in samples['items']),
              'listing_error':samples.get('listing_error')}))
    catalog['metadata']['refresh']={'attempted_at':datetime.now(timezone.utc).isoformat(),'platforms':{**previous_results,**results}}
    destination=args.output or args.catalog
    temporary=destination.with_suffix('.refresh.tmp')
    temporary.parent.mkdir(parents=True,exist_ok=True)
    temporary.write_text(json.dumps(catalog,ensure_ascii=False,indent=2,allow_nan=False),encoding='utf8')
    if not args.output:
        snapshot_temp=args.snapshot.with_suffix('.refresh.tmp')
        subprocess.run(['node',str(Path(__file__).with_name('reconcile_catalog.mjs')),str(args.snapshot),str(temporary),str(snapshot_temp),str(args.editor)],check=True)
        if content(args.snapshot)!=original_snapshot or content(args.editor)!=original_editor:
            raise RuntimeError('Confirmed data changed during platform refresh; retry without overwriting edits')
        snapshot_temp.replace(args.snapshot)
    temporary.replace(destination)
    print(json.dumps(results,ensure_ascii=False))

if __name__=='__main__':main()
