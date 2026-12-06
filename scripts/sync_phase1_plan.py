"""Sync portable Phase1 dictionaries from the authorized planning documents.

This only imports planning definitions. It never creates tasks, changes task
ownership/completion, or imports historical data quantities.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
from openpyxl import load_workbook

ROOT=Path(__file__).resolve().parents[1]
DEFAULT_ROOT=Path(r'\\wsl.localhost\Ubuntu-24.04\home\ubuntu\xense\xense-task')


def planning_tables(text):
    sections={}
    current=None
    for line in text.splitlines():
        heading=re.match(r'^## ([1-6])\s',line)
        if heading:
            current=int(heading[1]);sections[current]=[]
        elif current and line.startswith('|'):
            cells=[value.strip() for value in line.strip('|').split('|')]
            if current==6 and len(cells)>=3 and cells[0] in ['S','A','B','C']:
                sections[current].append({'name':cells[0],'market_grade':cells[0],'description':cells[1],'target':cells[2]})
            elif current!=6 and len(cells)>=3 and cells[1] in ['S','A','B','C']:
                sections[current].append({'name':cells[0],'market_grade':cells[1],'description':cells[2]})
    expected={1:13,2:18,3:16,4:17,5:10,6:4}
    for section,count in expected.items():
        if len(sections.get(section,[]))!=count:raise ValueError(f'Phase1 section {section}: expected {count} definitions')
    return sections


def task_set_plan(text):
    text=text.replace('\\','')
    def capture(pattern):
        match=re.search(pattern,text)
        if not match:
            raise ValueError(f'Task-set planning statement missing: {pattern}')
        return int(match[1])

    return {
        'umi': {
            'internal_tasks':capture(r'(\d+)个触觉强相关任务'),
            'boden_first_batch':capture(r'博登数据集[^\n]+\n\s*第一批：(\d+)个任务'),
            'xinyi_first_batch':capture(r'翟老师[^\n]+\n\s*第一批：(\d+)个任务'),
            'expansion_tasks':capture(r'额外的(\d+)个左右'),
        },
    }


def ontology_options(path):
    workbook=load_workbook(path,read_only=True,data_only=True)
    try:
        rows=workbook['标签选项'].values
        columns={str(text).strip():index for index,text in enumerate(next(rows))}
        labels={name:[] for name in ('场景域','任务族','操作物体')}
        for row in rows:
            for name,options in labels.items():
                index=columns[name]
                if index<len(row) and row[index]:
                    options.append(str(row[index]).strip())
        return labels
    finally:
        workbook.close()


def sync(task_root,output):
    plan_path=task_root/'outputs/Phase1_10k小时数据集规划.md'
    tasks_path=task_root/'数采场景_任务集/数采场景_任务集.md'
    tables=planning_tables(plan_path.read_text(encoding='utf8'))
    task_text=tasks_path.read_text(encoding='utf8')
    if '3536' not in task_text or '295' not in task_text:raise ValueError('Task-set projection/bridge analysis missing')
    plan=json.loads(output.read_text(encoding='utf8'))
    labels_path=task_root/plan['sources']['ontology_reference']
    options=ontology_options(labels_path)
    core_tables={}
    supplementary={item['name'] for item in plan['supplementary_capabilities']}
    for dimension,field,section in [('scenes','场景域',1),('capabilities','任务族',2),('objects','操作物体',3)]:
        entries={item['name']:item for item in tables[section]}
        if set(options[field])!=entries.keys() or len(options[field])!=len(entries):
            raise ValueError(f'原表「标签选项」与规划定义不一致：{field}')
        core_tables[dimension]=[entries[name] for name in options[field] if dimension!='capabilities' or name not in supplementary]
    plan['dimensions']=core_tables
    plan['difficulties']=[item['name'] for item in tables[4]]
    plan['information_closures']=[item['name'] for item in tables[5]]
    plan['market_levels']=tables[6]
    plan['task_set']=task_set_plan(task_text)
    plan['source_evidence']=[{'file':path.name,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()} for path in [plan_path,tasks_path,labels_path]]
    plan['targets']={'hours':10000,'task_tiers':{'重点任务':16,'主要任务':48,'一般任务':64},'allocation_status':'planned_not_assigned'}
    plan.pop('acquisition_tracks',None)
    output.write_text(json.dumps(plan,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    return plan


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--task-root',type=Path,default=DEFAULT_ROOT)
    parser.add_argument('--output',type=Path,default=ROOT/'data/phase1-plan.json')
    args=parser.parse_args()
    plan=sync(args.task_root,args.output)
    print(json.dumps({'dimensions':{key:len(value) for key,value in plan['dimensions'].items()},'difficulties':len(plan['difficulties']),'information_closures':len(plan['information_closures'])}))
