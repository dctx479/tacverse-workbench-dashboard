"""Build the only browser data snapshot from explicitly selected, traceable sources.

Task ownership comes only from Qianjue inventory, Xinyi's main task workbook
and Boden's scene list. The 246/274 workbooks enrich existing tasks, without
creating tasks or assigning companies. No network access occurs.
"""
from __future__ import annotations
import argparse
from collections import Counter
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import unicodedata
import openpyxl
import subprocess

TASK_BASE = Path(r'\\wsl.localhost\Ubuntu-24.04\home\ubuntu\xense\xense-task')
COMPANIES = {'千觉':'qianjue', '星依智能':'xinyi', '博登':'boden'}

def clean(v):
    return '' if v is None else str(v).strip()

def key(v):
    return re.sub(r'\s+', '', unicodedata.normalize('NFKC',clean(v))).casefold()

def uid(prefix, v):
    return prefix + hashlib.sha256(v.encode('utf8')).hexdigest()[:16]

def repo_slug_candidates(slug):
    """Known collection prefixes and valid date batches; no fuzzy matching."""
    candidates=[slug]
    match=re.fullmatch(r'((?:taccap-g1-|xtac-umi-g1-).+)-(\d{4}|\d{6})',slug)
    if match:
        try:
            datetime.strptime(match[2] if len(match[2])==6 else '2000'+match[2],'%y%m%d' if len(match[2])==6 else '%Y%m%d')
            candidates.append(match[1])
        except ValueError:pass
    return list(dict.fromkeys(v for candidate in candidates for v in [candidate,re.sub(r'^(?:taccap-g1-|xtac-umi-g1-)', '',candidate)]))

def lines(v):
    return list(dict.fromkeys(x.strip() for x in re.split(r'[\n；;]+', clean(v)) if x.strip()))

def source_values(v):
    return list(dict.fromkeys(re.sub(r'^\[[^\]]+\]\s*','',line) for line in lines(v)))

def rows(path, sheet, required):
    wb = openpyxl.load_workbook(path, data_only=True)
    try:
        ws = wb[sheet] if sheet else wb.active
        header = None
        for n, row in enumerate(ws.iter_rows(values_only=True),1):
            if header is None:
                if required in row:
                    header = [clean(x) for x in row]
                continue
            d = dict(zip(header,row))
            if clean(d.get(required)):
                yield n,d
    finally:
        wb.close()

def location(path,sheet,row):
    return {'file':path.name, 'sheet':sheet, 'row':row}

def inventory_rows(path):
    wb=openpyxl.load_workbook(path,data_only=True)
    try:
        ws=wb['场景分类']; merged={}
        for region in ws.merged_cells.ranges:
            value=ws.cell(region.min_row,region.min_col).value
            for r in range(region.min_row,region.max_row+1):
                for c in range(region.min_col,region.max_col+1):merged[r,c]=value
        for n in range(2,ws.max_row+1):
            # Read classification only; Excel quantities are not statistical inputs.
            values=[merged.get((n,c),ws.cell(n,c).value) for c in range(1,6)]+[None]
            if not values[3] or not values[4] or any(word in clean(values[3])+clean(values[4]) for word in ['小计','合计','总计']):continue
            yield n,values
    finally:wb.close()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--task-root',type=Path,default=TASK_BASE)
    parser.add_argument('--stock',type=Path,default=Path(r'C:\Users\jay\Downloads\TacVerse存量数据汇总表-2026-07-01-2026-11-24-20261123.xlsx'))
    parser.add_argument('--output',type=Path,default=Path('public/data/workbench.json'))
    parser.add_argument('--catalog',type=Path,help='Verified offline HF/ModelScope normalized catalog JSON')
    parser.add_argument('--mappings',type=Path,help='Reviewed browser-exported mapping JSON array')
    parser.add_argument('--editor',type=Path,default=Path(__file__).resolve().parents[1]/'data/overrides/editor.json',help='Approved local panel edits, applied after source aggregation')
    args=parser.parse_args()
    base=args.task_root
    baseline=base/'outputs/selected-277-20261109/三家公司246项任务汇总.xlsx'
    label_file=base/'outputs/task-update-20261112/274项任务-TacVerse任务本体核心标签总表-去重版.xlsx'
    xinyi=base/'星依智能/千觉-UMI视触觉平行夹爪数据采集任务规划.xlsx'
    boden=base/'博登/博登5个一级场景50任务清单.xlsx'
    attachments=base/'数采场景_任务集/Images_attachments'
    if (attachments/label_file.name).is_file():label_file=attachments/label_file.name
    if (attachments/boden.name).is_file():boden=attachments/boden.name
    inputs=[baseline,label_file,xinyi,boden,args.stock]
    for p in inputs:
        if not p.is_file(): raise FileNotFoundError(p)
    issues=[]; unmatched_references=[]
    labels={}; label_rows={}
    phase1=json.loads((Path(__file__).resolve().parents[1]/'data/phase1-plan.json').read_text(encoding='utf8'))
    alias_group={}
    for n,d in rows(label_file,'TacVerse 任务本体核心标签总表','任务名称'):
        labels[key(d['任务名称'])]=d
        label_rows[key(d['任务名称'])]=n
    for n,d in rows(label_file,'去重合并记录','去重后任务名称'):
        canonical=key(d['去重后任务名称'])
        for alias in lines(d['原任务名称']): alias_group[key(alias)]=canonical

    def canonical(name): return alias_group.get(key(name),key(name))

    tasks={}; source_index={}; name_index={}; slug_index={}
    previous_path=Path(__file__).resolve().parents[1]/'public/data/workbench.json'
    previous=json.loads(previous_path.read_text(encoding='utf8'))['tasks'] if previous_path.is_file() else []
    def task_for(name, origin, company, identity, original_code=''):
        source_key=company+'|'+identity
        if source_key in source_index:return tasks[source_index[source_key]]
        # Keep existing IDs for the same authoritative record, including older
        # snapshots keyed by a reference alias. References do not control membership.
        candidates=[t for t in previous if t.get('source_key')==source_key]
        candidates += [t for t in previous if t['source']==company and original_code and any(p['file']==origin['file'] and p['original_code']==original_code for p in t['provenance'])]
        candidates += [t for t in previous if t['source']==company and key(name) in {key(v) for v in [t['name'],*t['aliases']]}]
        tid=next((t['id'] for t in candidates if t['id'] not in tasks),uid('task-',source_key))
        if tid in tasks:raise ValueError('Duplicate authoritative task identity')
        k=key(name)
        t={'id':tid,'source_key':source_key,'code':'', 'name':clean(name), 'aliases':[], 'sources':[company],
           'source':company,'status':'planned', 'scene_primary':'','scene_secondary':'','config':'',
           'duration':{'value':None,'unit':'小时'},'quantity':{'value':None,'unit':'episodes'},
           'tags':{'scene_domain':'','scene_domains':[],'capability':[],'object':[],'core_difficulties':[],'information_closure':[],'custom':[]},
           'source_location':origin,'provenance':[],'related_datasets':[], 'notes':'', 'priority':None}
        t['code']=t['id'].replace('task-','XR-')
        tasks[t['id']]=t; source_index[source_key]=t['id']
        name_index.setdefault(k,set()).add(t['id']);return t

    def add_origin(t,company,name,origin,code='',details=None):
        if company!=t['source']:raise ValueError('An authoritative source cannot reassign another company task')
        if clean(name) not in t['aliases']:t['aliases'].append(clean(name))
        t['provenance'].append({**origin,'role':'authoritative','company':company,'original_name':clean(name),'original_code':clean(code),'details':details or {}})
        name_index.setdefault(key(name),set()).add(t['id'])

    stock_entries=list(inventory_rows(args.stock))
    for n,(collection,scene,secondary,name,slug,hours) in stock_entries:
        t=task_for(name,location(args.stock,'场景分类',n),'qianjue',key(name))
        add_origin(t,'qianjue',name,location(args.stock,'场景分类',n),details={'采集模式':clean(collection),'一级场景':clean(scene),'二级场景':clean(secondary),'英文数据名':clean(slug)})
        t['scenes_primary']=list(dict.fromkeys([*t.get('scenes_primary',[]),clean(scene)]))
        t['scenes_secondary']=list(dict.fromkeys([*t.get('scenes_secondary',[]),clean(secondary)]))
        t['scene_primary']=' / '.join(filter(None,t['scenes_primary']));t['scene_secondary']=' / '.join(filter(None,t['scenes_secondary']))
        for candidate in [clean(slug),'taccap-g1-'+clean(slug),'xtac-umi-g1-'+clean(slug)]:slug_index.setdefault(candidate,set()).add(t['id'])

    # Read the authoritative Xinyi source once; ignore formatted empty rows.
    xinyi_count=0
    excluded=[]
    source_wb=openpyxl.load_workbook(xinyi,data_only=True)
    inactive_rows={r for r in range(4,source_wb['113项任务清单'].max_row+1) if source_wb['113项任务清单'].cell(r,5).font.strike}
    source_wb.close()
    for n,d in rows(xinyi,'113项任务清单','任务编号'):
        if not re.fullmatch(r'VT\d+',clean(d['任务编号'])) or not clean(d.get('任务名称')):continue
        xinyi_count+=1
        if n in inactive_rows:
            excluded.append({'file':xinyi.name,'row':n,'code':clean(d['任务编号']),'name':clean(d['任务名称']),'reason':'源任务名称有删除线，排除新增或详情覆盖'})
            continue
        t=task_for(d['任务名称'],location(xinyi,'113项任务清单',n),'xinyi',clean(d['任务编号']),clean(d['任务编号']))
        add_origin(t,'xinyi',d['任务名称'],location(xinyi,'113项任务清单',n),d['任务编号'],
          {k:clean(d.get(k)) for k in ['任务类别','关联任务','任务进度','动作要求/操作流程','任务细化动作','对应物品准备','触觉传感器关注点','泛化变量/扰动维度']})
        if not t['scene_primary']:t['scene_primary']=clean(d.get('任务类别'))
        if d.get('任务进度')=='已完成': t['status']='completed'
        t['notes']=clean(d.get('任务细化动作')) or clean(d.get('动作要求/操作流程'))
    boden_count=0
    for n,d in rows(boden,'任务清单','子任务'):
        boden_count+=1
        identity='|'.join(key(d.get(k)) for k in ['子任务','一级场景','二级场景'])
        t=task_for(d['子任务'],location(boden,'任务清单',n),'boden',identity)
        add_origin(t,'boden',d['子任务'],location(boden,'任务清单',n),str(n-1),{'一级场景':clean(d.get('一级场景')),'二级场景':clean(d.get('二级场景'))})
        t['scene_primary']=clean(d.get('一级场景'));t['scene_secondary']=clean(d.get('二级场景'))

    # The reference alias groups are lookup hints for enrichment only. They
    # never collapse authoritative rows or contribute collector assignments.
    reference_index={}
    for name,ids in name_index.items():reference_index.setdefault(canonical(name),set()).update(ids)
    def attach_reference(t,name,path,sheet,n,code,details):
        t['provenance'].append({**location(path,sheet,n),'role':'reference','company':'custom','original_name':clean(name),'original_code':clean(code),'details':{**details,'参考用途':'补充内容，不作为任务归属或来源依据'}})
    baseline_count=0
    for n,d in rows(baseline,'246项任务汇总','汇总编号'):
        if not clean(d.get('任务名称')):continue
        baseline_count+=1
        names=[d['任务名称'],*lines(d.get('原任务名称'))]
        targets=set().union(*(reference_index.get(canonical(name),set()) for name in names))
        if not targets:unmatched_references.append({**location(baseline,'246项任务汇总',n),'name':clean(d['任务名称']),'details':{k:clean(v) for k,v in d.items() if clean(v)}})
        for tid in targets:
            t=tasks[tid]
            attach_reference(t,d['任务名称'],baseline,'246项任务汇总',n,d['汇总编号'],{k:clean(d.get(k)) for k in ['动作要求','对应物品准备','视觉传感器关注点','触觉传感器关注点','成功判据','去重说明','来源公司','来源文件','来源工作表','来源行号','原任务编号/PDF序号','原任务名称']})
            t['aliases']=list(dict.fromkeys([*t['aliases'],*(clean(name) for name in names)]))
            # Reference names enrich content only, never establish data ownership.
    # Keep the original matrix layout for exports. Task labels use the planning dictionary.
    stock_wb=openpyxl.load_workbook(args.stock,data_only=True)
    matrices={}
    for name,sheet in [('scene_capability','场景域 × 任务族'),('capability_object','任务族 × 操作物体'),('scene_object','场景域 × 操作物体')]:
        values=list(stock_wb[sheet].iter_rows(values_only=True))
        matrices[name]={'rows':[clean(r[0]) for r in values[1:] if r[0]],
                        'columns':[clean(c) for c in values[0][1:] if c],
                        'values':[[('○' if v>0 else None) if isinstance(v,(int,float)) else v for v in r[1:]] for r in values[1:] if r[0]]}
    scenes=[item['name'] for item in phase1['dimensions']['scenes']]
    caps=[item['name'] for item in phase1['dimensions']['capabilities']]
    capability_options=[*phase1['dimensions']['capabilities'],*phase1['supplementary_capabilities']]
    all_caps={item['name'] for item in capability_options}
    objects=[item['name'] for item in phase1['dimensions']['objects']]
    for t in tasks.values():
        label=labels.get(canonical(t['name'])) or labels.get(key(t['name']))
        if not label: continue
        scene_domains=[s for s in lines(label.get('场景域')) if s in scenes]
        difficulties=[s for s in lines(label.get('核心难点')) if s in phase1['difficulties']]
        closures=[s for s in lines(label.get('信息闭环')) if s in phase1['information_closures']]
        t['tags']={'scene_domain':scene_domains[0] if scene_domains else '', 'scene_domains':scene_domains,
            'capability':[c for c in lines(label.get('任务族')) if c in all_caps],
            'object':[o for o in lines(label.get('操作物体')) if o in objects],
            'core_difficulties':difficulties,'information_closure':closures,
            'custom':[v for v in lines(label.get('核心难点'))+lines(label.get('信息闭环')) if v not in phase1['difficulties'] and v not in phase1['information_closures']]}
        task_tier=clean(label.get('任务等级'))
        market_grade=clean(label.get('市场等级'))
        t['task_tier']=task_tier if task_tier in phase1['task_tiers'] else None
        t['market_grade']=market_grade if market_grade in ['S','A','B','C'] else None
        # Compatibility alias: priority means explicit market grade, never task tier.
        t['priority']=t['market_grade']
        t['phase1_source_row']=label_rows[key(label['任务名称'])]
        attach_reference(t,label['任务名称'],label_file,'TacVerse 任务本体核心标签总表',label_rows[key(label['任务名称'])],'', {k:clean(v) for k,v in label.items() if clean(v)})
    for name,label in labels.items():
        if not reference_index.get(canonical(name)):unmatched_references.append({**location(label_file,'TacVerse 任务本体核心标签总表',label_rows[name]),'name':clean(label['任务名称']),'details':{k:clean(v) for k,v in label.items() if clean(v)}})

    datasets={}; stock_rows=0
    unmatched=[]
    for n,row in stock_entries:
        stock_rows+=1
        collection,scene,secondary,name,slug,hours=row
        collection=clean(collection); slug=clean(slug)
        did=uid('inventory-',collection+'|'+slug)
        tid=source_index['qianjue|'+key(name)]
        t=tasks.get(tid)
        ds=datasets.setdefault(did,{'id':did,'repo_id':slug,'name':clean(name),'platform':'inventory','layout':collection,'collector':'qianjue',
            'collection_type':collection,'status':'unknown','episodes':None,'size_bytes':None,
            'tags':{'scene':[], 'capability':[], 'object':[], 'custom':[]},
            'scene_primary':clean(scene),'scene_secondary':clean(secondary), 'related_tasks':[],
            'metadata':{'created_at':'','last_modified':''},'urls':{'hub':''},'provenance':[]})
        ds['provenance'].append(location(args.stock,'场景分类',n))
        if t:
            if tid not in ds['related_tasks']:ds['related_tasks'].append(tid)
            if did not in t['related_datasets']:t['related_datasets'].append(did)
            ds['tags']={'scene':[t['tags']['scene_domain']] if t['tags']['scene_domain'] else [],
                'capability':t['tags']['capability'], 'object':t['tags']['object'],'custom':[]}
        else:unmatched.append({'dataset_id':did,'task_name':clean(name),'row':n})
    stock_wb.close()

    if args.catalog:
        catalog=json.loads(args.catalog.read_text(encoding='utf8'))
        for ds in catalog['datasets']:
            if ds.get('platform') not in ['huggingface','modelscope','local']:raise ValueError('Unknown catalog platform')
            if not ds.get('repo_id') or not ds.get('provenance'):raise ValueError('Catalog requires repo_id and provenance')
            if ds['id'] in datasets:raise ValueError('Duplicate catalog dataset ID')
            slug=ds['repo_id'].rsplit('/',1)[-1]
            candidates=repo_slug_candidates(slug)
            # Dated raw batches resolve only to an already-known exact base slug.
            matching_stock=[d for d in datasets.values() if d['platform']=='inventory' and d['repo_id'] in candidates]
            ds['collector']='qianjue'
            targets={tid for tid in ds.get('related_tasks',[]) if tid in tasks and tasks[tid]['source']=='qianjue'}
            for candidate in candidates:targets.update(slug_index.get(candidate,set()))
            for stock in matching_stock:targets.update(stock['related_tasks'])
            targets={tid for tid in targets if tasks[tid]['source']=='qianjue'}
            ds['related_tasks']=sorted(targets)
            if targets:
                for tag in ds['tags']:
                    ds['tags'][tag]=list(dict.fromkeys(v for target in targets for v in ([tasks[target]['tags']['scene_domain']] if tag=='scene' else tasks[target]['tags'].get(tag,[])) if v))
            datasets[ds['id']]=ds
            for tid in ds.get('related_tasks',[]):
                if tid not in tasks:raise ValueError('Dangling catalog task reference')
                if ds['id'] not in tasks[tid]['related_datasets']:tasks[tid]['related_datasets'].append(ds['id'])

    manual_edges=set()
    if args.mappings:
        overrides=json.loads(args.mappings.read_text(encoding='utf8'))
        if not isinstance(overrides,list):raise ValueError('Mapping overrides must be an array')
        seen_tasks=set()
        for m in overrides:
            tid=m['task_id']
            if tid not in tasks or tid in seen_tasks:raise ValueError('Unknown or duplicate override task ID')
            seen_tasks.add(tid)
            ids=[item['dataset_id'] for item in m['datasets']]
            if any(did not in datasets for did in ids) or len(ids)!=len(set(ids)):raise ValueError('Unknown or duplicate override dataset ID')
            if any(datasets[did]['collector'] not in tasks[tid]['sources'] for did in ids):raise ValueError('Dataset collector does not match task company')
            tasks[tid]['related_datasets']=ids
            manual_edges.update((tid,did) for did in ids)
        for ds in datasets.values():
            ds['related_tasks']=[t['id'] for t in tasks.values() if ds['id'] in t['related_datasets']]
    mappings=[]
    for t in tasks.values():
        mappings.append({'task_id':t['id'],'task_name':t['name'],'task_source':t['source'], 'task_sources':t['sources'],
            'datasets':[{'dataset_id':did,'platform':datasets[did]['platform'],'repo_id':datasets[did]['repo_id'],
                         'match_type':'manual' if (t['id'],did) in manual_edges else 'auto','match_confidence':1.0} for did in t['related_datasets']],
            'coverage_status':'partial' if t['related_datasets'] else 'gap'})
    # Inventory evidence proves an association, not target completion.
    associated=sum(bool(t['related_datasets']) for t in tasks.values())
    cells=set()
    for t in tasks.values():
        for c in t['tags']['capability']:
            for o in t['tags']['object']:
                if t['tags']['scene_domain']:cells.add((t['tags']['scene_domain'],c,o))
    scene_grade={item['name']:item['market_grade'] for item in phase1['dimensions']['scenes']}
    capability_grade={item['name']:item['market_grade'] for item in capability_options}
    object_grade={item['name']:item['market_grade'] for item in phase1['dimensions']['objects']}
    taxonomy={'version':'3.0.0','description':'Phase1 场景×任务族×物体三维任务空间及 5 类标签口径','last_updated':'2026-12-04',
        'dimensions':{'scenes':{'total':len(scenes),'levels':[],'domains':[{'id':s,'name':s,'level':'Phase1 场景域','market_grade':scene_grade.get(s),'task_count':sum(s in t['tags'].get('scene_domains',[t['tags']['scene_domain']]) for t in tasks.values()),'coverage':{'capabilities':0,'objects':0}} for s in scenes]},
                      'capabilities':{'total':len(capability_options),'families':[{'id':c,'name':c,'market_grade':grade,'task_count':sum(c in t['tags']['capability'] for t in tasks.values()),'scenes':[]} for c,grade in capability_grade.items()]},
                      'objects':{'total':len(objects),'categories':[{'id':o,'name':o,'market_grade':object_grade.get(o),'examples':[],'task_count':sum(o in t['tags']['object'] for t in tasks.values())} for o in objects]},
                      'core_difficulties':{'total':len(phase1['difficulties']),'items':[{'id':v,'name':v,'task_count':sum(v in t['tags']['core_difficulties'] for t in tasks.values())} for v in phase1['difficulties']]},
                      'information_closures':{'total':len(phase1['information_closures']),'items':[{'id':v,'name':v,'task_count':sum(v in t['tags']['information_closure'] for t in tasks.values())} for v in phase1['information_closures']]}},
        'coverage_matrix':{'total_cells':len(scenes)*len(caps)*len(objects),'occupied_cells':len(cells),'coverage_rate':round(len(cells)/(len(scenes)*len(caps)*len(objects))*100,2),'gap_candidates':0,'priority_gaps':{'S_level':0,'A_level':0,'B_level':0}},
        'matrices':matrices}
    warnings=['存量表仅提供任务分类、名称与标签，忽略原表数据量。时长、轨迹数和帧数只使用 HF/ModelScope 平台元数据，缺失测量保持未知。',
        '任务来源只按千觉存量表、星依UMI规划主表和博登场景清单确定；246汇总表和274本体表仅补充内容，不决定来源归属或任务数量。',
        '同名跨公司任务分别保留；博登同名任务按原表场景区分，跨任务共享数据按英文名与采集模式去重统计。',
        '暂无目标时长/轨迹数，关联率不代表采集达标率。']
    if unmatched:warnings.append(f'{len(unmatched)}条存量记录未找到确定规划关联，保留待确认，不猜测供应方。')
    if not args.catalog:warnings.append('未载入已核验HF/ModelScope统计目录，平台页显示未导入。')
    if excluded:warnings.append(f'星依主表{xinyi_count}条记录中，{len(excluded)}条名称有删除线，保留排除记录，不计入当前任务。')
    snapshot={'schema_version':2,'tasks':list(tasks.values()),'datasets':list(datasets.values()),'mappings':mappings,'taxonomy':taxonomy,
        'metadata':{'version':'2.0.0','generated_at':datetime.now(timezone.utc).isoformat(), 'aggregator_version':'2.0.0',
            'statistics':{'total_tasks':len(tasks),'total_datasets':len(datasets),'total_mappings':associated,'coverage_rate':round(associated/len(tasks)*100,2),
                'inventory_hours':0,
                'baseline_records':baseline_count,'xinyi_records':xinyi_count,'stock_records':stock_rows,'boden_records':boden_count,
                'source_counts':dict(Counter(s for t in tasks.values() for s in t['sources']))},
            'inputs':[{'file':p.name,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'role':'reference' if p in [baseline,label_file] else 'authoritative','company':next((company for path,company in [(args.stock,'qianjue'),(xinyi,'xinyi'),(boden,'boden')] if path==p),None)} for p in inputs],
            'source_policy':{'version':4,'inventory_collector':'qianjue','authoritative':{'qianjue':args.stock.name,'xinyi':xinyi.name,'boden':boden.name},'references':[baseline.name,label_file.name]},
            'phase1_plan':phase1,
            'source_record_counts':{'qianjue':stock_rows,'xinyi':xinyi_count,'boden':boden_count},'unmatched_references':unmatched_references,
            'warnings':warnings + (catalog.get('metadata',{}).get('warnings',[]) if args.catalog else []),
            'catalog_sources':catalog.get('metadata',{}).get('sources',[]) if args.catalog else [],
            'platform_refresh':catalog.get('metadata',{}).get('refresh') if args.catalog else None,
            **({'sample_collection':catalog['metadata']['sample_collection']} if args.catalog and catalog.get('metadata',{}).get('sample_collection') else {}),
            **({'tacverse_collections':catalog['metadata']['tacverse_collections']} if args.catalog and catalog.get('metadata',{}).get('tacverse_collections') else {}),
            'excluded_xinyi':excluded,'unmatched_inventory':unmatched}}
    args.output.parent.mkdir(parents=True,exist_ok=True)
    temp=args.output.with_suffix('.tmp')
    temp.write_text(json.dumps(snapshot,ensure_ascii=False,indent=2,allow_nan=False),encoding='utf8')
    try:
        command=['node',str(Path(__file__).with_name('apply_editor_overrides.mjs')),str(temp)]
        if args.editor.is_file():command.append(str(args.editor))
        subprocess.run(command,check=True)
        snapshot=json.loads(temp.read_text(encoding='utf8'))
    except Exception:
        temp.unlink(missing_ok=True)
        raise
    temp.replace(args.output)
    print(json.dumps(snapshot['metadata']['statistics'],ensure_ascii=False))

if __name__=='__main__': main()
