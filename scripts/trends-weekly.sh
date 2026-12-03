#!/bin/sh
# Weekly: pull Google Trends through SerpApi for the year ending last Saturday (the newest full week), then commit,
# push and deploy the Searches map. Runs from launchd on mac-mini (agent-setup bin/com.codemyvibe.onthestand-trends.plist).
# The key lives in the login keychain: security add-generic-password -a onthestand -s serpapi -w <key>
set -eu
export PATH="$HOME/.bun/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin"
cd "$(dirname "$0")/.."
echo "== $(date) =="
GIT_TERMINAL_PROMPT=0 git pull --rebase -q
SERPAPI_KEY=$(security find-generic-password -a onthestand -s serpapi -w)
export SERPAPI_KEY
to=$(bun -e 'const d = new Date(); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 1) % 7 || 7)); console.log(d.toISOString().slice(0, 10))')
bun test scripts/trends.test.ts
bun scripts/trends.ts "$to" --from-serpapi ".cache/trends/$to" > /dev/null
git add site/data/search-interest.json
git commit -qm "Searches map: Google Trends for the year ending $to"
git push -q
sh "$HOME/Documents/CodeMyVibe/Business/agent-setup/skills/cf-pages/scripts/deploy.sh" site where-they-stand-f6dbe6 --unlisted
