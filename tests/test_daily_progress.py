import importlib.util
from pathlib import Path
import unittest

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('daily',ROOT/'scripts/import_daily_progress.py')
daily=importlib.util.module_from_spec(spec);spec.loader.exec_module(daily)

class DailyProgressTests(unittest.TestCase):
    def test_codes_and_ranges_are_explicit_and_zero_padded(self):
        self.assertEqual(daily.normalize_code('VT40'),'VT040')
        self.assertEqual(daily.mentioned_codes('MC001–MC009'),[f'MC{n:03d}' for n in range(1,10)])
        self.assertEqual(daily.mentioned_codes('MC 系列'),[])
        self.assertEqual(daily.mentioned_codes('—'),[])
        with self.assertRaises(ValueError):daily.mentioned_codes('MC001–MC999')

    @unittest.skipUnless(Path('C:/Users/jay/Downloads/千觉-星依UMI数采记录整理.xlsx').is_file(),'Original daily workbook unavailable')
    def test_workbook_mentions_43_unique_tasks_without_importing_quantities(self):
        result=daily.extract(Path('C:/Users/jay/Downloads/千觉-星依UMI数采记录整理.xlsx'))
        self.assertEqual(len(result['tasks']),43)
        self.assertEqual(sum('new_task' in task for task in result['tasks']),9)
        self.assertTrue(all('duration' not in task and 'quantity' not in task for task in result['tasks']))

if __name__=='__main__':unittest.main()
