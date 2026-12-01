FROM python:3.13-slim

# Agent-track debug image for the Python ecosystem (agent frameworks, MCP
# servers written in Python). The target component itself is NOT baked in --
# install it at run time from the upstream index, pinned to the affected
# version, so the image stays reusable across targets.
#
# The container is started with --add-host host.docker.internal:host-gateway,
# so a harness inside it can reach a poison-content server or a canary
# endpoint running on the host.

RUN apt-get update && apt-get install -y --no-install-recommends \
        git curl jq procps ca-certificates build-essential pkg-config \
    && rm -rf /var/lib/apt/lists/*

RUN pip install --no-cache-dir --upgrade pip

WORKDIR /work
CMD ["sleep", "infinity"]
