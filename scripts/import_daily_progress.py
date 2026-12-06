"""Read daily task IDs and evidence. Quantities and platform associations are never imported."""
import argparse
import hashlib
import json
import re
from pathlib import Path

import openpyxl


def normalize_code(value):
    match = re.fullmatch(r'(VT|MC)0*(\d+)', str(value).strip())
    return f'{match[1]}{int(match[2]):03d}' if match else ''


def mentioned_codes(value):
    text = str(value or '')
    codes = set()
    for start, end in re.findall(r'MC0*(\d+)\s*[–—-]\s*MC0*(\d+)', text):
        if int(end) - int(start) > 50:
            raise ValueError('Unexpected task range')
        codes.update(f'MC{n:03d}' for n in range(int(start), int(end) + 1))
    codes.update(normalize_code(code) for code in re.findall(r'(?:VT|MC)\d+', text))
    return sorted(codes)


def extract(path):
    workbook = openpyxl.load_workbook(path, data_only=True)
    plan = {normalize_code(row[0]): (n, row) for n, row in enumerate(workbook['任务清单'].values, 1) if normalize_code(row[0])}
    records = {}
    for n, row in enumerate(workbook['每日任务映射'].values, 1):
        row = tuple(row) + (None,) * max(0, 8 - len(row))
        for code in mentioned_codes(row[2]):
            records.setdefault(code, []).append({'row': n, 'date': str(row[0] or ''),
                'mapping_name': str(row[3] or ''), 'basis': str(row[6] or ''), 'note': str(row[7] or '')})
    tasks = []
    # MC tags are reviewed from the explicit action descriptions, using the existing dictionary.
    mc_tags = {
        'MC001': ('家庭台面/洗护', ['分拣/上料/摆正'], ['娱乐/非生产物体', '容器/餐具']),
        'MC002': ('家庭台面/洗护', ['液体/颗粒操作', '表面处理/擦拭'], ['容器/餐具', '液体/颗粒', '清洁/表面材料']),
        'MC003': ('家庭台面/洗护', ['分拣/上料/摆正'], ['食品/易碎品', '容器/餐具']),
        'MC004': ('商超/零售近场补货', ['盒盖/抽屉/铰链开合', '分拣/上料/摆正'], ['电商/质检商品', '透明/反光物']),
        'MC005': ('家庭台面/洗护', ['精密插接'], ['连接器/端子/线束']),
        'MC006': ('家庭台面/洗护', ['盒盖/抽屉/铰链开合', '通用桌面整理'], ['卡扣/外壳/结构件', '电商/质检商品']),
        'MC007': ('家庭台面/洗护', ['布料折叠/整理'], ['布料/柔性片材', '清洁/表面材料', '容器/餐具']),
        'MC008': ('商超/零售近场补货', ['软包/袋装操作'], ['食品/易碎品', '软袋/软包']),
        'MC009': ('家庭台面/洗护', ['通用桌面整理'], ['电商/质检商品']),
    }
    for code, evidence in sorted(records.items()):
        if code not in plan:
            raise ValueError(f'Missing task definition: {code}')
        row_number, row = plan[code]
        task = {'source_key': 'xinyi|' + code, 'code': code, 'name': str(row[1]), 'plan_row': row_number,
            'status': 'completed', 'records': evidence}
        if code.startswith('MC'):
            scene, capability, objects = mc_tags[code]
            task['new_task'] = {'source': 'xinyi', 'demand_name': 'Memories', 'scene_primary': str(row[2]),
                'notes': str(row[7] or ''), 'tags': {'scene_domain': scene, 'capability': capability, 'object': objects, 'custom': []},
                'tag_basis': '依据任务清单动作描述复核；不根据样例数据量推算'}
        tasks.append(task)
    workbook.close()
    return {'version': 1, 'file': path.name, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
        'sheet': '每日任务映射', 'quantity_policy': 'blank', 'tasks': tasks,
        'decisions': ['MC001–MC009 全部新增并标记完成；需求方 Memories，采集方星依智能；待核日期保留原注释',
            'VT032 按编号匹配刷化学器皿，保留每日映射名称差异', '编号补齐三位数，VT40 与 VT040 等价']}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('workbook', type=Path)
    parser.add_argument('--output', type=Path, default=Path('data/task-progress.json'))
    args = parser.parse_args()
    result = extract(args.workbook)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
    print(json.dumps({'tasks': len(result['tasks']), 'new_tasks': sum('new_task' in t for t in result['tasks'])}))
