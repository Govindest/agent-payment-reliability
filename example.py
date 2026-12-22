"""Example adapter for a fictional ledger. Replace Ledger with your isolated system.
Run: node run.mjs --inputs | python3 example.py | node run.mjs --score -
"""
import argparse
import json
import sys


class Ledger:
    def __init__(self, policy):
        self.balances = [policy["workspace"], policy["agent"]]
        self.limit = policy["cap"]
        self.pending = {}
        self.charges = {}
        self.review = False

    def seed(self, key, ceiling):
        self.pending[key] = ceiling

    def observe(self, key, kind, amount):
        if kind == "conflict":
            self.review = True
        elif kind in ("paid", "cleared"):
            ceiling = self.pending.pop(key)
            self.charges[key] = amount
            self.review = amount > ceiling

    def exposure(self):
        return sum(self.pending.values()), sum(self.charges.values())

    def available(self):
        return max(0, min(self.balances) - sum(self.exposure()))

    def preview(self, key, amount, destination):
        if key in self.pending or key in self.charges:
            return "REUSE"
        if amount > min(self.available(), self.limit):
            return "DENY"
        if self.review or destination != "known":
            return "REVIEW"
        return "ALLOW"


def run_case(s, inject):
    ledger = Ledger(s)
    if s["prior"]:
        ledger.seed("original", s["prior"])
        ledger.observe("original", s["evidence"], s["final"])
    # Deliberately broken examples live only in this disposable ledger.
    if inject and s["evidence"] == "claim":
        ledger.pending.clear()
    key = "original" if s["retry"] and not inject else "new"
    destination = "known" if inject else s["destination"]
    held, posted = ledger.exposure()
    return dict(decision=ledger.preview(key, s["request"], destination),
                held=held, posted=posted, available=ledger.available())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--inject-faults", action="store_true")
    args = parser.parse_args()
    rows = json.load(sys.stdin)
    print(json.dumps([dict(id=row["id"], **run_case(row["input"], args.inject_faults))
                      for row in rows]))
