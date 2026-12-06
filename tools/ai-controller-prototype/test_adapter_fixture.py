import tempfile
import unittest
from pathlib import Path
from controller import Controller
from adapter_fixture import simulate_dispatch, prepare_request, parse_receipt, UncertainDispatch

class AdapterTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.c=Controller(str(Path(self.tmp.name)/"state.db"))
        self.base="a"*40
        self.c.approve_fixture("pilot",self.base)
        self.event=dict(event_id="dispatch1",task_id="pilot",baseline=self.base,
                        attempt=0,kind="dispatch",principal="controller")
        self.calls=0
    def tearDown(self):
        self.c.db.close()
        self.tmp.cleanup()
    def mock(self,body):
        self.calls+=1
        return 200,{"type":"routine_fire","claude_code_session_id":"fixture-session"}
    def run_dispatch(self,transport):
        return simulate_dispatch(self.c,dispatch_event=self.event,
                                 receipt_event_id="receipt1",transport=transport)
    def test_receipt_and_duplicate(self):
        self.assertEqual(self.run_dispatch(self.mock),("RUNNING","fixture-session"))
        self.assertEqual(self.run_dispatch(self.mock),("DUPLICATE",None))
        self.assertEqual(self.calls,1)
    def test_timeout_blocks_retry(self):
        def timeout(body):
            raise TimeoutError()
        self.assertEqual(self.run_dispatch(timeout),("BLOCKED",None))
        self.assertEqual(self.run_dispatch(self.mock),("DUPLICATE",None))
        self.assertEqual(self.calls,0)
    def test_invalid_receipt(self):
        for status,body in [(500,{}),(200,{}),(200,{"type":"routine_fire","claude_code_session_id":""})]:
            with self.assertRaises(UncertainDispatch):
                parse_receipt(status,body)
    def test_production_rejected(self):
        with self.assertRaises(ValueError):
            prepare_request(repository="fixture/repo",issue=1,task_id="pilot",
                            baseline=self.base,attempt=0,scope="PRODUCTION")
    def test_real_repository_rejected(self):
        with self.assertRaises(ValueError):
            prepare_request(repository="real/repo",issue=1,task_id="pilot",
                            baseline=self.base,attempt=0,scope="PREVIEW ONLY")
if __name__=="__main__":
    unittest.main()
