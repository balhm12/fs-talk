"""Offline authentication gateway prototype. Not a vendor callback adapter.
Only use synthetic keys in tests. A private trusted adapter must sign events;
never sign public comments or model-provided role claims automatically.
"""
import hashlib
import hmac
import json
import re
import time

FIELDS = {"event_id", "task_id", "baseline", "attempt", "kind", "principal",
          "issued_at", "repository", "issue", "scope"}
ROLES = {"dispatch":"controller", "accepted":"developer", "ready":"developer",
         "review":"controller", "pass":"reviewer", "changes":"reviewer",
         "uncertain":"controller"}

def canonical(event):
    return json.dumps(event, sort_keys=True, separators=(",", ":"),
                      ensure_ascii=True, allow_nan=False).encode("ascii")

class Gateway:
    def __init__(self, controller, keys, *, repository, issue, clock=time.time):
        if set(keys) != {"controller", "developer", "reviewer"}:
            raise ValueError("three distinct roles required")
        if any(type(k) is not bytes or len(k)<32 for k in keys.values()):
            raise ValueError("minimum 32-byte keys")
        if len(set(keys.values())) != 3:
            raise ValueError("keys must be distinct")
        self.controller, self.keys = controller, dict(keys)
        self.repository, self.issue, self.clock = repository, issue, clock

    def accept(self, event, signature):
        if type(event) is not dict or set(event) != FIELDS:
            return "REJECTED"
        e = dict(event)
        for field in FIELDS - {"attempt", "issued_at", "issue"}:
            if type(e[field]) is not str or not 1 <= len(e[field]) <= 256:
                return "REJECTED"
        if any(type(e[f]) is not int for f in ("attempt","issued_at","issue")):
            return "REJECTED"
        if not 0 <= e["attempt"] <= 3:
            return "REJECTED"
        if (e["repository"], e["issue"], e["scope"]) != (
            self.repository, self.issue, "PREVIEW ONLY"):
            return "REJECTED"
        role = ROLES.get(e["kind"])
        if role is None or role != e["principal"]:
            return "REJECTED"
        age = self.clock() - e["issued_at"]
        if not 0 <= age <= 300:
            return "REJECTED"
        if type(signature) is not str or not re.fullmatch(r"[0-9a-f]{64}", signature):
            return "REJECTED"
        expected = hmac.new(self.keys[role], canonical(e), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(expected, signature):
            return "REJECTED"
        return self.controller.event(**{k:e[k] for k in
            ("event_id","task_id","baseline","attempt","kind","principal")})
