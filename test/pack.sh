#!/bin/bash
# 試験用：APKに入れるのと同じ形とページを /tmp/mt に作る
set -euo pipefail
cd "$(dirname "$0")/.."; mkdir -p /tmp/mt/app; node_modules/.bin/esbuild src/boot.js --bundle --minify --format=iife --target=chrome64 --charset=utf8 --legal-comments=none --outfile=/tmp/mt/app/game.js --log-level=warning; cp src/index.html /tmp/mt/app/; OUT=/tmp/mt bash web.sh
