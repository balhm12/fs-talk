import json
import unittest
from codex_summary import classify, BOT_ID, APP_ID, BOT_LOGIN, MARKER

class CodexSummaryTests(unittest.TestCase):
    sha="a"*40
    def comment(self, **patch):
        review=dict(commit_sha=self.sha,has_any_findings=False,
                    has_unresolved_findings=False,status="completed")
        review.update(patch)
        return dict(user=dict(login=BOT_LOGIN,id=BOT_ID,type="Bot"),
                    performed_via_github_app=dict(id=APP_ID,slug="chatgpt-codex-connector"),
                    body=MARKER+"\n<!-- codex-review-state:v1 "+json.dumps({"code_review":review})+" -->")
    def check(self,c,**patch):
        args=dict(repository="balhm12/fs-talk",pr=138,expected_sha=self.sha,current_sha=self.sha)
        args.update(patch)
        return classify(c,**args)
    def test_pass(self):
        self.assertEqual(self.check(self.comment()),"REVIEW_PASS")
    def test_changes(self):
        self.assertEqual(self.check(self.comment(has_any_findings=True,has_unresolved_findings=True)),"CHANGES_REQUESTED")
    def test_wait(self):
        self.assertEqual(self.check(self.comment(status="in_progress")),"WAITING")
    def test_wrong_identity(self):
        for field,value in (("user",{"login":BOT_LOGIN}),("performed_via_github_app",None)):
            c=self.comment()
            c[field]=value
            self.assertEqual(self.check(c),"BLOCKED")
    def test_wrong_context(self):
        for patch in (dict(pr=139),dict(repository="other/repo"),dict(current_sha="b"*40)):
            self.assertEqual(self.check(self.comment(),**patch),"BLOCKED")
        self.assertEqual(self.check(self.comment(commit_sha="b"*40)),"BLOCKED")
    def test_ambiguous_findings(self):
        for patch in (dict(has_any_findings=True),dict(has_unresolved_findings=True),dict(has_any_findings=None),dict(status="failed")):
            self.assertEqual(self.check(self.comment(**patch)),"BLOCKED")
    def test_invalid_body(self):
        for body in ("REVIEW_PASS",MARKER+"\n<!-- codex-review-state:v1 {} -->",self.comment()["body"]+"\n"+self.comment()["body"]):
            c=self.comment()
            c["body"]=body
            self.assertEqual(self.check(c),"BLOCKED")
    def test_duplicate_json(self):
        c=self.comment()
        c["body"]=c["body"].replace('"status": "completed"','"status": "completed", "status": "completed"')
        self.assertEqual(self.check(c),"BLOCKED")
if __name__=="__main__":
    unittest.main()
