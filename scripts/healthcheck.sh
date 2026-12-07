#!/bin/sh
# Container health check (tech-core): the service's liveness route.
set -e
wget -qO- "http://127.0.0.1:${PORT:-3300}/api/health/status" > /dev/null 2>&1
