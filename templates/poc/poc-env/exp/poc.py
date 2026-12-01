#!/usr/bin/env python3
"""Self-contained PoC skeleton for a CNVD submission.

Runs against the LOCAL reproduction environment only. Default posture is read-only:
it proves the defect without destroying data (no file writes, no deletes, no full
dump; take evidence only as far as needed to prove impact, e.g. a few bytes of a hash).

Three layers, each prints ✓/✗ and the evidence:
  1. error injection  — a malformed input triggers an observable anomaly (proves the sink).
  2. logic            — read/modify data you should not be able to.
  3. impact           — obtain actual sensitive data as the harm evidence.
"""
import sys
import urllib.request
import urllib.parse

HOST = sys.argv[1] if len(sys.argv) > 1 else "127.0.0.1"
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 80
CMD = sys.argv[3] if len(sys.argv) > 3 else None  # RCE-class only
BASE = f"http://{HOST}:{PORT}"


def http(path, data=None, headers=None, method=None):
    url = BASE + path
    body = urllib.parse.urlencode(data).encode() if isinstance(data, dict) else data
    req = urllib.request.Request(url, data=body, headers=headers or {}, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "replace")


def step(name, ok, evidence):
    print(f"[{'✓' if ok else '✗'}] {name}: {evidence}")
    return ok


def run():
    results = []

    # 1. error injection — TODO: send malformed input, assert an observable anomaly.
    status, body = http("/")
    results.append(step("error-injection", False, f"TODO (got HTTP {status})"))

    # 2. logic — TODO: prove you can read/modify data you should not.
    results.append(step("logic", False, "TODO"))

    # 3. impact — TODO: pull the harm evidence (e.g. admin hash prefix). Read-only.
    results.append(step("impact", False, "TODO"))

    if CMD:
        # RCE-class only: prove command execution without destructive payloads.
        results.append(step("rce", False, f"TODO: prove exec of {CMD!r}"))

    ok = all(results)
    print(f"\n*** VERDICT: {'VULNERABLE' if ok else 'NOT PROVEN (skeleton)'} ***")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    run()
