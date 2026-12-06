"""Synthetic fixtures only. No live credentials or external calls."""
import hashlib
import hmac
import tempfile
import unittest
from pathlib import Path
from controller import Controller
from gateway import Gateway, canonical

class GatewayTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.c = Controller(str(Path(self.tmp.name)/"state.db"))
        self.c.approve_fixture("fixture","base")
        self.keys = {r:bytes([i])*32 for i,r in enumerate(
            ("controller","developer","reviewer"),1)}
        self.g = Gateway(self.c,self.keys,repository="fixture/repo",issue=1,clock=lambda:1000)
        self.e = dict(event_id="e1",task_id="fixture",baseline="base",attempt=0,
                      kind="dispatch",principal="controller",issued_at=1000,
                      repository="fixture/repo",issue=1,scope="PREVIEW ONLY")
    def tearDown(self):
        self.c.db.close()
        self.tmp.cleanup()
    def sign(self,e,key="controller"):
        return hmac.new(self.keys[key],canonical(e),hashlib.sha256).hexdigest()
    def test_valid_replay(self):
        sig=self.sign(self.e)
        self.assertEqual(self.g.accept(self.e,sig),"DISPATCH_RESERVED")
        self.assertEqual(self.g.accept(self.e,sig),"DUPLICATE")
    def test_wrong_key(self):
        self.assertEqual(self.g.accept(self.e,self.sign(self.e,"developer")),"REJECTED")
    def test_tamper(self):
        sig=self.sign(self.e)
        self.assertEqual(self.g.accept(dict(self.e,event_id="altered"),sig),"REJECTED")
    def test_time(self):
        for t in (699,1001):
            e=dict(self.e,issued_at=t)
            self.assertEqual(self.g.accept(e,self.sign(e)),"REJECTED")
    def test_scope(self):
        for patch in (dict(repository="wrong/repo"),dict(issue=2),
                      dict(scope="PRODUCTION"),dict(baseline="stale"),
                      dict(attempt=1)):
            e=dict(self.e,**patch)
            self.assertEqual(self.g.accept(e,self.sign(e)),"REJECTED")
    def test_unknown_fields_and_types(self):
        for patch in (dict(extra="x"),dict(attempt=True),dict(principal=[])):
            e=dict(self.e,**patch)
            self.assertEqual(self.g.accept(e,self.sign(e)),"REJECTED")
    def test_role_spoof(self):
        e=dict(self.e,principal="developer")
        self.assertEqual(self.g.accept(e,self.sign(e,"developer")),"REJECTED")
    def test_shared_keys(self):
        with self.assertRaises(ValueError):
            Gateway(self.c,{r:b"x"*32 for r in self.keys},
                    repository="fixture/repo",issue=1)
if __name__=="__main__":
    unittest.main()
