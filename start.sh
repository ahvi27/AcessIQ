#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ ! -f .env || ! -f lib/tomcat.jar || ! -d node_modules/axe-core ]]; then
  bash setup.sh
fi
exec bash run.sh
