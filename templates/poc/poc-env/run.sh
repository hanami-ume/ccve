#!/bin/sh
set -e
cd "$(dirname "$0")"

# Build the LOCAL reproduction environment, bring the target up, run the PoC, tear down.
# Everything here runs against the local container only — never against a public host.

trap 'docker compose down -v >/dev/null 2>&1 || true' EXIT

docker compose down -v >/dev/null 2>&1 || true
docker compose up -d --build

i=0
while [ $i -lt 90 ]; do
	if docker compose logs target 2>&1 | grep -q "ready on"; then
		break
	fi
	i=$((i + 1))
	sleep 1
done
if [ $i -ge 90 ]; then
	echo "target did not become ready" >&2
	docker compose logs target >&2
	exit 1
fi

HOSTPORT="${HOSTPORT:?set HOSTPORT to the host port this poc exposes}"

# poc.py prints ✓/✗ per step (error injection / logic / impact) and the evidence.
# CMD (optional) is for RCE-class findings only.
python3 exp/poc.py 127.0.0.1 "$HOSTPORT" ${CMD:+"$CMD"}
