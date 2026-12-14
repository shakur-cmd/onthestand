#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
GIT_TERMINAL_PROMPT=0 git pull --rebase
snapshot=.cache/refresh-data
bun scripts/build-data.ts "$snapshot"
bun scripts/build-summary.ts "$snapshot"
cp site/data/statements.json site/data/overrides.json "$snapshot/"
bun scripts/check-data.ts "$snapshot"
bun scripts/check-statements.ts "$snapshot"
