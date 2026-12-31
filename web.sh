#!/bin/bash
# iPadのSafariで開くページ（1つのHTML）を作る
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p "${OUT:=out}"; B=$(mktemp -d /tmp/marble-web.XXXXXX)
node_modules/.bin/esbuild src/boot.js --bundle --minify --format=iife --target=safari15 --charset=utf8 --legal-comments=none --define:__WEB__=true --outfile="$B/game.js" --log-level=warning
node web.mjs "$B/game.js" "$OUT/marble-web.html"
