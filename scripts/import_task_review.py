"""Import completion decisions from the two Xingyi review workbooks."""
import argparse
from datetime import date
import hashlib
import json
from pathlib import Path
import re

from openpyxl import load_workbook

from import_daily_progress import mentioned_codes


def read_sheet(path, name):
    workbook = load_workbook(path, data_only=True, read_only=True)
    try:
        return list(workbook[name].values)
    finally:
        workbook.close()


def actual_codes(value):
    return sorted(set(re.findall(r'(?<![A-Z0-9])(?:VT|MC)\d{3}(?!\d)', str(value or ''))))


def source(path, sheet):
    return {'file': path.name, 'sheet': sheet, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}


def dates(value):
    return re.findall(r'\d{4}-\d{2}-\d{2}', str(value or ''))


def verified_dates(row):
    if row[10] == 'L1':
        return dates(row[5])
    if row[10] == 'L1/L3':
        return sorted({date.fromisoformat(f'20{token[:2]}-{token[2:4]}-{token[4:]}').isoformat()
                       for token in re.findall(r'\bdate=(\d{6})\b', row[7] or '')})
    return []


def extract(comparison, conclusion):
    sheet = '对照表（按映射依据）'
    review_sheet = '逐条核验'
    compared = read_sheet(comparison, sheet)[1:]
    reviewed = read_sheet(conclusion, review_sheet)[1:]
    if len(compared) != len(reviewed):
        raise ValueError('校对表和结论表行数不一致')

    entries = {}
    for n, (original, row) in enumerate(zip(compared, reviewed), 2):
        if tuple(original[i] for i in (0, 2, 3, 8, 10, 11, 12)) != tuple(row[:7]):
            raise ValueError(f'两份表第 {n} 行的任务、日期或结论不一致')
        registered = mentioned_codes(row[1])
        actual = actual_codes(row[4])
        supported = verified_dates(row)
        for code in sorted(set(registered + actual)):
            entry = entries.setdefault(code, {'source_key': f'xinyi|{code}', 'code': code,
                'status': None, 'records': [], 'note': ''})
            evidence = {'row': n, 'registered_date': (dates(row[0]) or [''])[0],
                'actual_dates': dates(row[5]) if code in actual else [],
                'verified_dates': supported if code in actual else [],
                'actual_codes': actual, 'finding': row[3], 'level': row[10],
                'assessment': row[9],
                'task_name': str(row[2] or '') if code in registered else ''}
            if row[10] not in ('L1', 'L2', 'L3', 'L4', 'L1/L3'):
                raise ValueError(f'未知核验等级：第 {n} 行')
            entry['records'].append(evidence)

    for entry in entries.values():
        if any(record['verified_dates'] for record in entry['records']):
            entry['status'] = 'completed'

    # These decisions override the old daily mapping. A wrong task identity
    # or a withdrawn record cannot certify the current roster task.
    corrections = {
        'VT002': ('planned', 34, '对', '校对表中的 VT002 是拧灯泡，现有清单的 VT002 是取放不同重量的零件盒。现有任务的完成状态待核。'),
        'VT007': (None, 2, '日期不对', '原规划已有完成记录；10 月 23 日的归属仍待复核。'),
        'VT015': ('planned', 7, '不对', '10 月 30 日实际采集 VT059，撤回 VT015 的完成登记。'),
        'VT032': ('planned', 35, '没采', '撤回 11 月 27 日的完成登记。12 月 3 日清洗实验器皿是否属于 VT032，待确认。'),
        'VT033': ('planned', 36, '没采', '撤回 11 月 27 日的完成登记，采集状态待复核。'),
        'VT065': ('merged', 15, '编号不对', '已并入 VT027；11 月 7 日的采集记录归到 VT027。'),
        'VT070': ('planned', 25, '没采', '11 月 17 日的采集归到 VT061，撤回 VT070 的完成登记。'),
        'MC005': (None, 41, '量偏少', '保留已确认的任务状态，采集上传是否齐全待复核。'),
    }
    for code, (status, row, finding, note) in corrections.items():
        entry = entries[code]
        if not any(record['row'] == row and record['finding'] == finding for record in entry['records']):
            raise ValueError(f'{code} 的更正依据已变化，请重新核对')
        entry.update(status=status, note=note)
    entries['VT002']['conflicting_name'] = next(record['task_name'] for record in entries['VT002']['records']
                                                if record['row'] == 34)

    return {'version': 1, 'sources': [source(comparison, sheet), source(conclusion, review_sheet)],
        'reviewed_rows': len(reviewed), 'tasks': sorted(entries.values(), key=lambda entry: entry['code'])}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('comparison', type=Path)
    parser.add_argument('conclusion', type=Path)
    parser.add_argument('--output', type=Path, default=Path('data/task-review.json'))
    args = parser.parse_args()
    output = extract(args.comparison, args.conclusion)
    args.output.write_text(json.dumps(output, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
    print(json.dumps({'rows': output['reviewed_rows'], 'tasks': len(output['tasks'])}))
