"""Read a DSH database without importing its application or migrating schema."""
from __future__ import annotations
import argparse
import hashlib
import json
from pathlib import Path
import sqlite3
from contextlib import closing

def import_dsh(path:Path):
    with closing(sqlite3.connect(path.resolve().as_uri()+'?mode=ro',uri=True)) as db:
        db.row_factory=sqlite3.Row
        sources={r['id']:dict(r) for r in db.execute('SELECT * FROM source_files')}
        records=[]
        for row in db.execute('SELECT * FROM records'):
            record=dict(row)
            source=sources.get(record['source_id'])
            if not source or not source.get('current',1) or source.get('sheet_role','main')!='main':continue
            records.append({**record,'provenance':{'file':source['filename'],'sheet':source.get('sheet_name',''),
                'row':record['source_row'],'source_sha256':source['sha256'],'record_id':record['id']}})
    return {'records':records,'metadata':{'file':path.name,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),
       'records':len(records),'source_count':len(sources),'note':'只读导出；同名已有规划仅补充来源，不新增重复任务。'}}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--database',type=Path,default=Path('D:/XENSE/DSH/data/task-dashboard.sqlite3'))
    parser.add_argument('--output',type=Path,default=Path('data/catalogs/dsh.json'))
    args=parser.parse_args()
    d=import_dsh(args.database)
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(d,ensure_ascii=False,indent=2),encoding='utf8')
    print(json.dumps(d['metadata'],ensure_ascii=False))
if __name__=='__main__':main()
