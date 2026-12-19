#!/bin/zsh
set -eu
cd "$(dirname "$0")"
: "${AZURE_SUBSCRIPTION_ID:?Set AZURE_SUBSCRIPTION_ID}" "${SPEECH_GROUP:?Set SPEECH_GROUP}" "${SPEECH_ACCOUNT:?Set SPEECH_ACCOUNT}"
if [[ ! -d node_modules ]]; then
  npm ci --ignore-scripts --no-audit --no-fund
fi
exec node server.cjs
