"""Build the only browser data snapshot from explicitly selected, traceable sources.

246 is the baseline; Xinyi's workbook is authoritative for its task details.
274 is used for reviewed aliases and labels, never added wholesale. Inventory
records are datasets, not additional planning tasks. No network access occurs.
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

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--task-root',type=Path,default=TASK_BASE)
    parser.add_argument('--stock',type=Path,default=Path(r'C:\Users\jay\Downloads\TacVerse存量数据汇总表-2026-07-01-2026-11-24-20261123.xlsx'))
    parser.add_argument('--output',type=Path,default=Path('public/data/workbench.json'))
    parser.add_argument('--catalog',type=Path,help='Verified offline HF/ModelScope normalized catalog JSON')
    parser.add_argument('--dsh',type=Path,help='Read-only DSH export JSON; enrich existing tasks only')
    parser.add_argument('--mappings',type=Path,help='Reviewed browser-exported mapping JSON array')
    parser.add_argument('--editor',type=Path,default=Path(__file__).resolve().parents[1]/'data/overrides/editor.json',help='Approved local panel edits, applied after source aggregation')
    args=parser.parse_args()
    base=args.task_root
    baseline=base/'outputs/selected-277-20261109/三家公司246项任务汇总.xlsx'
    label_file=base/'outputs/task-update-20261112/274项任务-TacVerse任务本体核心标签总表-去重版.xlsx'
    xinyi=base/'星依智能/千觉-UMI视触觉平行夹爪数据采集任务规划.xlsx'
    boden=base/'博登/博登5个一级场景50任务清单.xlsx'
    inputs=[baseline,label_file,xinyi,boden,args.stock]
    for p in inputs:
        if not p.is_file(): raise FileNotFoundError(p)
    issues=[]
    labels={}
    alias_group={}
    for n,d in rows(label_file,'TacVerse 任务本体核心标签总表','任务名称'):
        labels[key(d['任务名称'])]=d
    for n,d in rows(label_file,'去重合并记录','去重后任务名称'):
        canonical=key(d['去重后任务名称'])
        for alias in lines(d['原任务名称']): alias_group[key(alias)]=canonical

    def canonical(name): return alias_group.get(key(name),key(name))

    tasks={}
    name_index={}
    slug_index={}
    def task_for(name, origin):
        k=canonical(name)
        if k in name_index: return tasks[name_index[k]]
        t={'id':uid('task-',k), 'code':'', 'name':clean(name), 'aliases':[], 'sources':[],
           'source':'custom','status':'planned', 'scene_primary':'','scene_secondary':'','config':'',
           'duration':{'value':None,'unit':'小时'},'quantity':{'value':None,'unit':'episodes'},
           'tags':{'scene_domain':'','capability':[],'object':[],'custom':[]},
           'source_location':origin,'provenance':[],'related_datasets':[], 'notes':'', 'priority':None}
        t['code']=t['id'].replace('task-','XR-')
        tasks[t['id']]=t; name_index[k]=t['id']; return t

    def add_origin(t,company,name,origin,code='',details=None):
        if company not in t['sources']: t['sources'].append(company)
        t['source']=t['sources'][0]
        if clean(name) not in t['aliases']:t['aliases'].append(clean(name))
        t['provenance'].append({**origin,'company':company,'original_name':clean(name),'original_code':clean(code),'details':details or {}})
        name_index[key(name)]=t['id']

    baseline_count=0
    for n,d in rows(baseline,'246项任务汇总','汇总编号'):
        if not clean(d.get('任务名称')) or not any(c in clean(d.get('来源公司')) for c in COMPANIES): continue
        baseline_count+=1
        t=task_for(d['任务名称'],location(baseline,'246项任务汇总',n))
        for company,s in COMPANIES.items():
            if company in clean(d['来源公司']):
                add_origin(t,s,d['任务名称'],location(baseline,'246项任务汇总',n),d['汇总编号'],
                    {k:clean(d.get(k)) for k in ['动作要求','对应物品准备','视觉传感器关注点','触觉传感器关注点','成功判据','去重说明','来源文件','来源工作表','来源行号','原任务编号/PDF序号','来源记录数','原任务名称']})
        t['scenes_primary']=source_values(d.get('一级场景/任务类型'));t['scenes_secondary']=source_values(d.get('二级场景'))
        t['scene_primary']=' / '.join(t['scenes_primary']); t['scene_secondary']=' / '.join(t['scenes_secondary'])
        for alias in lines(d.get('原任务名称')): name_index[key(alias)]=t['id']; t['aliases'].append(alias)
        for slug in re.findall(r'(?:taccap|xtac|xense|umi)[\w-]+',clean(d.get('数据集名称'))): slug_index[slug]=t['id']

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
        t=task_for(d['任务名称'],location(xinyi,'113项任务清单',n))
        add_origin(t,'xinyi',d['任务名称'],location(xinyi,'113项任务清单',n),d['任务编号'],
          {k:clean(d.get(k)) for k in ['任务类别','关联任务','任务进度','动作要求/操作流程','任务细化动作','对应物品准备','触觉传感器关注点','泛化变量/扰动维度']})
        if not t['scene_primary']:t['scene_primary']=clean(d.get('任务类别'))
        if d.get('任务进度')=='已完成': t['status']='completed'
        t['notes']=clean(d.get('任务细化动作')) or clean(d.get('动作要求/操作流程'))
    # Boden details enrich matching baseline tasks; they are not blindly appended.
    for n,d in rows(boden,'任务清单','子任务'):
        tid=name_index.get(key(d['子任务']))
        if tid:
            add_origin(tasks[tid],'boden',d['子任务'],location(boden,'任务清单',n),str(n-1),
                {'一级场景':clean(d.get('一级场景')),'二级场景':clean(d.get('二级场景'))})
    dsh_metadata=None
    if args.dsh:
        dsh=json.loads(args.dsh.read_text(encoding='utf8'))
        dsh_metadata=dsh['metadata']
        matched=0
        for record in dsh['records']:
            tid=name_index.get(canonical(record['task_name']))
            company=next((s for name,s in COMPANIES.items() if name in clean(record.get('source_name'))),'custom')
            if not tid:continue
            matched+=1
            p=record['provenance']
            add_origin(tasks[tid],company,record['task_name'],{'file':p['file'],'sheet':p.get('sheet',''), 'row':p.get('row') or 0},
                record.get('task_code'),{'DSH记录ID':str(record['id']),'DSH来源哈希':p['source_sha256'],'来源类型':record.get('record_type',''),'备注':record.get('note','')})
        dsh_metadata['matched_records']=matched

    # Split multivalue tags. Only categories defined in the stock workbook apply.
    stock_wb=openpyxl.load_workbook(args.stock,data_only=True)
    matrices={}
    for name,sheet in [('scene_capability','场景域 × 任务族'),('capability_object','任务族 × 操作物体'),('scene_object','场景域 × 操作物体')]:
        values=list(stock_wb[sheet].iter_rows(values_only=True))
        matrices[name]={'rows':[clean(r[0]) for r in values[1:] if r[0]],
                        'columns':[clean(c) for c in values[0][1:] if c],
                        'values':[list(r[1:]) for r in values[1:] if r[0]]}
    scenes=matrices['scene_capability']['rows']; caps=matrices['scene_capability']['columns']; objects=matrices['capability_object']['columns']
    for t in tasks.values():
        label=labels.get(canonical(t['name'])) or labels.get(key(t['name']))
        if not label: continue
        t['tags']={'scene_domain':clean(label.get('场景域')) if clean(label.get('场景域')) in scenes else '',
            'capability':[c for c in lines(label.get('任务族')) if c in caps],
            'object':[o for o in lines(label.get('操作物体')) if o in objects],
            'custom':lines(label.get('核心难点'))+lines(label.get('信息闭环'))}
        priority=clean(label.get('任务等级'))
        t['priority']=priority if priority in ['S','A','B','C'] else None

    # Resolve merged cells precisely; subtotal labels must never forward-fill.
    ws=stock_wb['场景分类']
    merged={}
    for region in ws.merged_cells.ranges:
        v=ws.cell(region.min_row,region.min_col).value
        for r in range(region.min_row,region.max_row+1):
            for c in range(region.min_col,region.max_col+1): merged[(r,c)]=v
    datasets={}; stock_rows=0
    unmatched=[]
    for n in range(2,ws.max_row+1):
        row=[merged.get((n,c),ws.cell(n,c).value) for c in range(1,7)]
        if not row[3] or not row[4] or any(word in clean(row[3])+clean(row[4]) for word in ['小计','合计','总计']):continue
        stock_rows+=1
        collection,scene,secondary,name,slug,hours=row
        collection=clean(collection); slug=clean(slug)
        did=uid('inventory-',collection+'|'+slug)
        tid=name_index.get(canonical(name)) or name_index.get(key(name))
        if not tid:
            for candidate in ['taccap-g1-'+slug,'xtac-umi-g1-'+slug,slug]:
                tid=slug_index.get(candidate)
                if tid:break
        t=tasks.get(tid)
        ds=datasets.setdefault(did,{'id':did,'repo_id':slug,'name':clean(name),'platform':'inventory','layout':collection,
            'collection_type':collection,'status':'unknown','episodes':None,'size_bytes':None,
            'duration':{'total_hours':0,'total_seconds':0},
            'tags':{'scene':[], 'capability':[], 'object':[], 'custom':[]},
            'scene_primary':clean(scene),'scene_secondary':clean(secondary), 'related_tasks':[],
            'metadata':{'created_at':'','last_modified':''},'urls':{'hub':''},'provenance':[]})
        if not isinstance(hours,(int,float)) or hours<0:raise ValueError(f'Invalid inventory hours at row {n}: {hours}')
        ds['duration']['total_hours']+=hours; ds['duration']['total_seconds']+=hours*3600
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
            targets=set(ds.get('related_tasks',[]))
            targets.update(slug_index[candidate] for candidate in candidates if candidate in slug_index)
            for stock in matching_stock:targets.update(stock['related_tasks'])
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
    taxonomy={'version':'2.0.0','description':'以存量数据汇总表的原有标签及矩阵为准','last_updated':'2026-11-24',
        'dimensions':{'scenes':{'total':len(scenes),'levels':[],'domains':[{'id':s,'name':s,'level':'表内标签','task_count':sum(t['tags']['scene_domain']==s for t in tasks.values()),'coverage':{'capabilities':0,'objects':0}} for s in scenes]},
                      'capabilities':{'total':len(caps),'families':[{'id':c,'name':c,'task_count':sum(c in t['tags']['capability'] for t in tasks.values()),'scenes':[]} for c in caps]},
                      'objects':{'total':len(objects),'categories':[{'id':o,'name':o,'examples':[],'task_count':sum(o in t['tags']['object'] for t in tasks.values())} for o in objects]}},
        'coverage_matrix':{'total_cells':len(scenes)*len(caps)*len(objects),'occupied_cells':len(cells),'coverage_rate':round(len(cells)/(len(scenes)*len(caps)*len(objects))*100,2),'gap_candidates':0,'priority_gaps':{'S_level':0,'A_level':0,'B_level':0}},
        'matrices':matrices}
    warnings=['存量表是 HF/ModelScope 数据的历史汇总；按英文名与采集模式关联平台目录，不作为第三份数据相加。缺失轨迹数、大小和需求方保持未知。',
        '246为基线，星依113项按名称及已复核同义关系合并后补充；274表仅提供标签与同义关系。',
        '暂无目标时长/轨迹数，关联率不代表采集达标率。']
    if unmatched:warnings.append(f'{len(unmatched)}条存量记录未找到确定规划关联，保留待确认，不猜测供应方。')
    if not args.catalog:warnings.append('未载入已核验HF/ModelScope统计目录，平台页显示未导入。')
    snapshot={'schema_version':2,'tasks':list(tasks.values()),'datasets':list(datasets.values()),'mappings':mappings,'taxonomy':taxonomy,
        'metadata':{'version':'2.0.0','generated_at':datetime.now(timezone.utc).isoformat(), 'aggregator_version':'2.0.0',
            'statistics':{'total_tasks':len(tasks),'total_datasets':len(datasets),'total_mappings':associated,'coverage_rate':round(associated/len(tasks)*100,2),
                'inventory_hours':sum(ds['duration']['total_hours'] for ds in datasets.values() if ds['platform']=='inventory'),
                'baseline_records':baseline_count,'xinyi_records':xinyi_count,'stock_records':stock_rows,
                'source_counts':dict(Counter(s for t in tasks.values() for s in t['sources']))},
            'inputs':[{'file':p.name,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in inputs],
            'warnings':warnings + (catalog.get('metadata',{}).get('warnings',[]) if args.catalog else []),
            'catalog_sources':catalog.get('metadata',{}).get('sources',[]) if args.catalog else [],
            'dsh_source':dsh_metadata,'excluded_xinyi':excluded,'unmatched_inventory':unmatched}}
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
