"""Offline synthetic controller prototype. No network or GitHub access.
Authenticated events and trusted time must be supplied by a future private adapter.
SQLite state is durable only on a persistent private volume.
"""
import sqlite3
import json

SCHEMA = """
CREATE TABLE IF NOT EXISTS task (
 id TEXT PRIMARY KEY, baseline TEXT NOT NULL, scope TEXT NOT NULL,
 state TEXT NOT NULL, attempt INTEGER NOT NULL, budget INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS event (id TEXT PRIMARY KEY, task_id TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS control (id INTEGER PRIMARY KEY CHECK(id=1), stopped INTEGER NOT NULL);
INSERT OR IGNORE INTO control VALUES (1,0);
"""
class Controller:
    def __init__(self, path):
        self.db = sqlite3.connect(path, timeout=10, isolation_level=None)
        self.db.executescript(SCHEMA)

    def stop(self):
        self.db.execute("UPDATE control SET stopped=1 WHERE id=1")

    def approve_fixture(self, task_id, baseline, scope="PREVIEW ONLY"):
        if scope != "PREVIEW ONLY":
            raise ValueError("prototype supports preview only")
        self.db.execute("INSERT INTO task VALUES (?,?,?,'APPROVED',0,8)",
                        (task_id, baseline, scope))

    def event(self, *, event_id, task_id, baseline, attempt, kind, principal):
        # principal is a synthetic fixture, NOT proof of real identity.
        roles = {"dispatch":"controller", "accepted":"developer",
                 "ready":"developer", "review":"controller",
                 "pass":"reviewer", "changes":"reviewer", "uncertain":"controller"}
        if roles.get(kind) != principal:
            return "REJECTED"
        self.db.execute("BEGIN IMMEDIATE")
        try:
            row = self.db.execute("SELECT baseline,scope,state,attempt,budget FROM task WHERE id=?",
                                  (task_id,)).fetchone()
            stopped = self.db.execute("SELECT stopped FROM control WHERE id=1").fetchone()[0]
            if stopped or not row or row[0] != baseline or row[1] != "PREVIEW ONLY" or row[3] != attempt:
                return "REJECTED"
            if self.db.execute("SELECT 1 FROM event WHERE id=?", (event_id,)).fetchone():
                return "DUPLICATE"
            _,_,state,n,budget = row
            transitions = {
                ("APPROVED","dispatch"): "DISPATCH_RESERVED",
                ("DISPATCH_RESERVED","accepted"): "RUNNING",
                ("RUNNING","ready"): "READY_FOR_REVIEW",
                ("READY_FOR_REVIEW","review"): "REVIEW_RESERVED",
                ("REVIEW_RESERVED","pass"): "WAITING_USER_APPROVAL",
                ("REVIEW_RESERVED","changes"): "APPROVED" if n < 3 else "BLOCKED",
                ("DISPATCH_RESERVED","uncertain"): "BLOCKED",
                ("REVIEW_RESERVED","uncertain"): "BLOCKED",
            }
            target = transitions.get((state,kind))
            if not target:
                return "REJECTED"
            if kind in ("dispatch","review"):
                if budget <= 0:
                    target = "BLOCKED"
                else:
                    budget -= 1
            if kind == "changes" and target == "APPROVED":
                n += 1
            self.db.execute("INSERT INTO event VALUES (?,?)",(event_id,task_id))
            self.db.execute("UPDATE task SET state=?,attempt=?,budget=? WHERE id=?",
                            (target,n,budget,task_id))
            self.db.execute("COMMIT")
            return target
        finally:
            if self.db.in_transaction:
                self.db.execute("ROLLBACK")
