FROM python:3.13-slim

# Reproduction environment for an agent-target vulnerability.
# The target component itself is installed from the upstream index at the
# pinned version by src/start_target.sh -- it is not baked into this image.

RUN apt-get update && apt-get install -y --no-install-recommends \
        git curl jq procps ca-certificates build-essential pkg-config \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /work
CMD ["sleep", "infinity"]
