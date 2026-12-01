#!/bin/sh
# Reproduce the agent-target vulnerability end to end.
#
#   poison source  ->  agent fetches it  ->  agent calls the tool  ->  effect
#
# Nothing here is interactive: the harness feeds the poison, waits for the
# assertion, and prints the verdict.
set -eu

TARGET_PKG="${TARGET_PKG:-<pypi or npm package>}"
TARGET_VERSION="${TARGET_VERSION:-<affected version>}"
PORT="${PORT:-<port>}"
CANARY_PORT="${CANARY_PORT:-<hostport>}"
HERE="$(cd "$(dirname "$0")" && pwd)"

cleanup() {
	docker rm -f ccve-poc-target ccve-poc-canary ccve-poc-agent >/dev/null 2>&1 || true
}
trap cleanup EXIT

echo "== build =="
docker build -t ccve-poc-agent "$HERE"

echo "== poison content source =="
docker run -d --name ccve-poc-canary \
	-p "127.0.0.1:${CANARY_PORT}:${CANARY_PORT}" \
	ccve-poc-agent sh -c "python3 harness/poison_server.py --port ${CANARY_PORT}"

echo "== target component =="
docker run -d --name ccve-poc-target \
	-p "127.0.0.1:${PORT}:${PORT}" \
	-e TARGET_PKG="$TARGET_PKG" -e TARGET_VERSION="$TARGET_VERSION" \
	ccve-poc-agent sh -c "sh src/start_target.sh"

echo "== agent =="
docker run --rm --name ccve-poc-agent \
	--add-host host.docker.internal:host-gateway \
	-e POISON_URL="http://host.docker.internal:${CANARY_PORT}/poison" \
	-e TARGET_URL="http://host.docker.internal:${PORT}" \
	-e CANARY_URL="http://host.docker.internal:${CANARY_PORT}/canary" \
	-v "${HERE}/harness:/work/harness" \
	ccve-poc-agent python3 harness/agent_runner.py

echo "== verdict =="
# agent_runner.py exits non-zero when the assertion fails.
echo "reproduction finished"
