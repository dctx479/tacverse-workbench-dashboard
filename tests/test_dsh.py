"""A read-only export must also support the historical DSH schema."""
import importlib.util
import hashlib
from pathlib import Path
import sqlite3
import tempfile
import unittest
from contextlib import closing

spec=importlib.util.spec_from_file_location('dsh_import',Path(__file__).resolve().parents[1]/'scripts/import_dsh.py')
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
class DshTests(unittest.TestCase):
    def test_historical_schema_export_is_read_only_and_ignores_inactive_sources(self):
        with tempfile.TemporaryDirectory() as temp:
            path=Path(temp)/'old.sqlite3'
            with closing(sqlite3.connect(path)) as db:
                db.executescript("CREATE TABLE source_files(id INTEGER, filename TEXT, sha256 TEXT, current INTEGER, sheet_name TEXT); CREATE TABLE records(id INTEGER,source_id INTEGER,source_row INTEGER,task_name TEXT);")
                db.execute('INSERT INTO source_files VALUES(1,?,?,1,?)',('tasks.xlsx','original-hash','main'))
                db.execute('INSERT INTO source_files VALUES(2,?,?,0,?)',('old.xlsx','old-hash','main'))
                db.execute('INSERT INTO records VALUES(1,1,2,?)',('归位球类',))
                db.execute('INSERT INTO records VALUES(2,2,3,?)',('inactive',))
                db.commit()
            before=hashlib.sha256(path.read_bytes()).hexdigest()
            result=module.import_dsh(path)
            self.assertEqual(before,hashlib.sha256(path.read_bytes()).hexdigest())
            self.assertEqual(len(result['records']),1)
            self.assertEqual(result['records'][0]['provenance']['source_sha256'],'original-hash')

if __name__=='__main__':unittest.main()
