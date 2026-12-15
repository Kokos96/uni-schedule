import json
import os
import unittest
from pathlib import Path
from unittest.mock import patch

from plan import build, OUT
from convert import convert, INVENTORY
from parse import classify, resolve_day, expand


class TestImport(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw = json.loads((OUT/'public.json').read_text())
        cls.plan = build(cls.raw)

    def test_scope(self):
        docs = [d for d in self.plan['documents'] if d['actual']=='Word97']
        self.assertEqual(len(docs),10)
        self.assertEqual(sum(d['faculty']=='1007' for d in docs),9)
        self.assertFalse(any(d['status']=='failure' for d in self.plan['documents']))
        items = [e for e in self.plan['delta'] if e['group_id']=='lnu:ІНА-35с']
        self.assertEqual({(e['event_date'],e['subject']) for e in items},{
            ('2026-12-15','Ресурси мовних компетентностей'),('2026-12-19','Стилістика'),
            ('2026-12-22','Історія мови'),('2027-01-03','Філософія'),('2027-01-08','Друга іноз.мова')})
        self.assertTrue(all(e['faculty_id']=='1007' for e in items))
        self.assertFalse(any(e['group_id'] in ('lnu:ІНІ-31с','lnu:ІНІ-32с') and
                             e['subject']=='Друга іноземна мова' and e['event_type']=='credit'
                             for e in self.plan['delta']))
        exceptions=[e for e in self.plan['delta'] if e['event_date']=='2026-12-21' and e['subject']=='Перша іноземна мова (англ.)']
        self.assertEqual(len(exceptions),7)
        self.assertTrue(all(e['start_time'] is None for e in exceptions))
        self.assertEqual(len(self.plan['delta']),len(self.plan['provenance']))

    def test_partial_failure(self):
        import plan
        original=plan.convert
        def broken(data,src):
            return original(data[:-50] if src['file']=='3-kurs.doc' else data,src)
        with patch.object(plan,'convert',broken):
            partial=build(self.raw)
        self.assertEqual([d['file'] for d in partial['documents'] if d['status']=='failure'],['3-kurs.doc'])
        self.assertEqual(partial['delta'],[e for e in self.plan['delta'] if not e['source_url'].endswith('/3-kurs.doc')])

    def test_idempotent(self):
        self.assertFalse(build(dict(self.raw,events=self.raw['events']+self.plan['delta']))['delta'])

    def test_rules(self):
        self.assertEqual(expand('IHA–31,32'),['ІНА-31С','ІНА-32С'])
        self.assertEqual(classify('Диференційований залік'),('credit','Диференційований залік'))
        self.assertEqual(classify('Консультація'),('consultation',None))
        with self.assertRaises(ValueError):
            resolve_day('31.11')
        with self.assertRaises(ValueError):
            convert(b'PK', INVENTORY['files'][0])


if __name__=='__main__':
    unittest.main()
