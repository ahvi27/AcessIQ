#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ -f .env ]]; then
  set -a
  source .env
  set +a
fi
mkdir -p build
javac --release 21 -encoding UTF-8 -cp 'lib/*' -d build src/main/java/iq/*.java
exec java -cp 'build:src/main/resources:lib/*' iq.App
