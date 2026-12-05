"""Offline monthly budget reservation prototype. No billing API or network.
Amounts are integer KRW, conservatively inclusive of taxes and conversion.
Private persistent storage and verified provider bounds are prerequisites.
"""
import sqlite3
from datetime import datetime
from zoneinfo import ZoneInfo

LIMIT_KRW=10000

class Budget:
    def __init__(self,path):
        self.db=sqlite3.connect(path,timeout=10,isolation_level=None)
        self.db.execute("""CREATE TABLE IF NOT EXISTS reservations (
            request_id TEXT PRIMARY KEY, month TEXT NOT NULL,
            upper_krw INTEGER NOT NULL CHECK(upper_krw>=0))""")

    def reserve(self,request_id,upper_krw,*,verified_bound=False):
        # No estimate or uncertain maximum may authorize spending.
        if verified_bound is not True or type(upper_krw) is not int or upper_krw<0:
            return "BLOCKED"
        if type(request_id) is not str or not request_id or len(request_id)>256:
            return "BLOCKED"
        month=datetime.now(ZoneInfo("Asia/Seoul")).strftime("%Y-%m")
        self.db.execute("BEGIN IMMEDIATE")
        try:
            if self.db.execute("SELECT 1 FROM reservations WHERE request_id=?",(request_id,)).fetchone():
                return "DUPLICATE"
            # Conservative: retain all unresolved and prior reservations
            # until a trusted reconciliation mechanism is implemented.
            total=self.db.execute("SELECT COALESCE(SUM(upper_krw),0) FROM reservations").fetchone()[0]
            if total+upper_krw>LIMIT_KRW:
                return "BLOCKED"
            self.db.execute("INSERT INTO reservations VALUES(?,?,?)",(request_id,month,upper_krw))
            self.db.execute("COMMIT")
            return "RESERVED"
        finally:
            if self.db.in_transaction:
                self.db.execute("ROLLBACK")
