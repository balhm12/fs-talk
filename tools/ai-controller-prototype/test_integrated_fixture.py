"""Offline end-to-end simulation. No vendor calls or production access."""
import hashlib
import hmac
import json
import tempfile
import unittest
from pathlib import Path
from controller import Controller
from gateway import Gateway, canonical
from budget_fixture import Budget
from adapter_fixture import prepare_request, parse_receipt, UncertainDispatch
from codex_summary import classify, BOT_ID, APP_ID, BOT_LOGIN, MARKER

class IntegratedTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.path=str(Path(self.tmp.name)/"fixture.db")
        self.c=Controller(self.path)
        self.b=Budget(self.path)
        self.sha="a"*40
        self.c.approve_fixture("pilot",self.sha)
        self.keys={role:bytes([i])*32 for i,role in enumerate(("controller","developer","reviewer"),1)}
        self.g=Gateway(self.c,self.keys,repository="fixture/repo",issue=1,clock=lambda:1000)
        self.seq=0
        self.calls=0
    def tearDown(self):
        self.c.db.close()
        self.b.db.close()
        self.tmp.cleanup()
    def send(self,kind,role,attempt):
        self.seq+=1
        e=dict(event_id=f"e{self.seq}",task_id="pilot",baseline=self.sha,attempt=attempt,
               kind=kind,principal=role,issued_at=1000,repository="fixture/repo",issue=1,scope="PREVIEW ONLY")
        sig=hmac.new(self.keys[role],canonical(e),hashlib.sha256).hexdigest()
        return self.g.accept(e,sig)
    def round(self,n,changes=False):
        self.assertEqual(self.b.reserve(f"dev{n}",1000,verified_bound=True),"RESERVED")
        self.assertEqual(self.send("dispatch","controller",n),"DISPATCH_RESERVED")
        req=prepare_request(repository="fixture/repo",issue=1,task_id="pilot",baseline=self.sha,attempt=n,scope="PREVIEW ONLY")
        self.assertIn("PREVIEW ONLY",req["text"])
        self.calls+=1
        self.assertEqual(parse_receipt(200,{"type":"routine_fire","claude_code_session_id":f"mock-{n}"}),f"mock-{n}")
        self.assertEqual(self.send("accepted","developer",n),"RUNNING")
        self.assertEqual(self.send("ready","developer",n),"READY_FOR_REVIEW")
        self.assertEqual(self.b.reserve(f"review{n}",1000,verified_bound=True),"RESERVED")
        self.assertEqual(self.send("review","controller",n),"REVIEW_RESERVED")
        self.calls+=1
        review=dict(commit_sha=self.sha,has_any_findings=changes,has_unresolved_findings=changes,status="completed")
        comment=dict(user=dict(login=BOT_LOGIN,id=BOT_ID,type="Bot"),
                     performed_via_github_app=dict(id=APP_ID,slug="chatgpt-codex-connector"),
                     body=MARKER+"\n<!-- codex-review-state:v1 "+json.dumps({"code_review":review})+" -->")
        decision=classify(comment,repository="balhm12/fs-talk",pr=138,expected_sha=self.sha,current_sha=self.sha)
        self.assertEqual(decision,"CHANGES_REQUESTED" if changes else "REVIEW_PASS")
        return self.send("changes" if changes else "pass","reviewer",n)
    def test_fix_and_pass(self):
        self.assertEqual(self.round(0,True),"APPROVED")
        self.assertEqual(self.round(1),"WAITING_USER_APPROVAL")
        self.assertEqual(self.send("dispatch","controller",1),"REJECTED")
        self.assertEqual(self.calls,4)
    def test_three_fix_limit(self):
        for n in range(4):
            self.assertEqual(self.round(n,True),"APPROVED" if n<3 else "BLOCKED")
        self.assertEqual(self.send("dispatch","controller",3),"REJECTED")
        self.assertEqual(self.calls,8)
    def test_budget_prevents_dispatch(self):
        self.assertEqual(self.b.reserve("prior",10000,verified_bound=True),"RESERVED")
        self.assertEqual(self.b.reserve("dev0",1,verified_bound=True),"BLOCKED")
        self.assertEqual(self.calls,0)
    def test_timeout_fail_closed(self):
        self.assertEqual(self.send("dispatch","controller",0),"DISPATCH_RESERVED")
        with self.assertRaises(UncertainDispatch):
            parse_receipt(504,{})
        self.assertEqual(self.send("uncertain","controller",0),"BLOCKED")
        self.assertEqual(self.send("dispatch","controller",0),"REJECTED")

if __name__=="__main__":
    unittest.main()
