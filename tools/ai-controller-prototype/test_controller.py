import tempfile
import unittest
from pathlib import Path
from controller import Controller

class TestController(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.path=str(Path(self.tmp.name)/"private-fixture.db")
        self.c=Controller(self.path)
        self.c.approve_fixture("synthetic","base")
        self.i=0
    def tearDown(self):
        self.c.db.close()
        self.tmp.cleanup()
    def send(self,kind,role,attempt=0,**kw):
        self.i+=1
        args=dict(event_id=str(self.i),task_id="synthetic",baseline="base",
                  attempt=attempt,kind=kind,principal=role)
        args.update(kw)
        return self.c.event(**args)
    def round(self,n):
        for kind,role,target in [
            ("dispatch","controller","DISPATCH_RESERVED"),
            ("accepted","developer","RUNNING"),
            ("ready","developer","READY_FOR_REVIEW"),
            ("review","controller","REVIEW_RESERVED")]:
            self.assertEqual(self.send(kind,role,n),target)
    def test_pass(self):
        self.round(0)
        self.assertEqual(self.send("pass","reviewer"),"WAITING_USER_APPROVAL")
        self.assertEqual(self.send("dispatch","controller"),"REJECTED")
    def test_round_cap(self):
        for n in range(4):
            self.round(n)
            self.assertEqual(self.send("changes","reviewer",n),
                             "APPROVED" if n<3 else "BLOCKED")
        self.assertEqual(self.send("dispatch","controller",3),"REJECTED")
    def test_wrong_role_and_binding(self):
        self.assertEqual(self.send("dispatch","shared-account"),"REJECTED")
        self.assertEqual(self.send("dispatch","controller",baseline="stale"),"REJECTED")
        self.assertEqual(self.send("dispatch","controller",task_id="wrong"),"REJECTED")
        self.assertEqual(self.send("dispatch","controller",1),"REJECTED")
    def test_duplicate_and_restart(self):
        self.assertEqual(self.send("dispatch","controller",event_id="fixed"),"DISPATCH_RESERVED")
        self.c.db.close()
        self.c=Controller(self.path)
        self.assertEqual(self.send("dispatch","controller",event_id="fixed"),"DUPLICATE")
        self.assertEqual(self.send("dispatch","controller"),"REJECTED")
    def test_uncertain(self):
        self.send("dispatch","controller")
        self.assertEqual(self.send("uncertain","controller"),"BLOCKED")
        self.assertEqual(self.send("dispatch","controller"),"REJECTED")
    def test_stop_persists(self):
        self.c.stop()
        self.c.db.close()
        self.c=Controller(self.path)
        self.assertEqual(self.send("dispatch","controller"),"REJECTED")
    def test_no_deploy(self):
        self.assertEqual(self.send("deploy","controller"),"REJECTED")
        with self.assertRaises(ValueError):
            self.c.approve_fixture("other","base","PRODUCTION")

if __name__=="__main__":
    unittest.main()
