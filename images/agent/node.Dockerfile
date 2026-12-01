FROM node:22-bookworm-slim

# Agent-track debug image for the Node ecosystem (MCP servers in TypeScript,
# coding-agent harnesses, agent gateways). The target component is NOT baked
# in -- install it at run time from the upstream registry, pinned to the
# affected version.
#
# python3 is included because several MCP servers and agent harnesses shell
# out to a Python helper, and the container is started with
# --add-host host.docker.internal:host-gateway for the poison-content server
# and the canary endpoint on the host.

RUN apt-get update && apt-get install -y --no-install-recommends \
        git curl jq procps ca-certificates build-essential python3 python3-pip \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /work
CMD ["sleep", "infinity"]
