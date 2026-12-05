import tempfile
import unittest
from pathlib import Path
from budget_fixture import Budget

class BudgetTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.path=str(Path(self.tmp.name)/"budget.db")
        self.b=Budget(self.path)
    def tearDown(self):
        self.b.db.close()
        self.tmp.cleanup()
    def test_cap(self):
        self.assertEqual(self.b.reserve("a",6000,verified_bound=True),"RESERVED")
        self.assertEqual(self.b.reserve("b",4001,verified_bound=True),"BLOCKED")
        self.assertEqual(self.b.reserve("c",4000,verified_bound=True),"RESERVED")
        self.assertEqual(self.b.reserve("d",1,verified_bound=True),"BLOCKED")
    def test_unknown(self):
        for value in (None,-1,True,0.1):
            self.assertEqual(self.b.reserve("a",value,verified_bound=True),"BLOCKED")
        self.assertEqual(self.b.reserve("a",100),"BLOCKED")
    def test_restart(self):
        self.b.reserve("a",9000,verified_bound=True)
        self.b.db.close()
        self.b=Budget(self.path)
        self.assertEqual(self.b.reserve("a",9000,verified_bound=True),"DUPLICATE")
        self.assertEqual(self.b.reserve("b",1001,verified_bound=True),"BLOCKED")
if __name__=="__main__":
    unittest.main()
