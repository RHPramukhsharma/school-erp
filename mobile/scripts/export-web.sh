#!/usr/bin/env bash
# Builds the mobile app for the browser into dist-web/, with relative paths so it works under /m/.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist-web
npx expo export --platform web --output-dir dist-web
mkdir -p dist-web/static
mv dist-web/_expo/static/js/web/*.js dist-web/static/app.js
rm -rf dist-web/_expo dist-web/metadata.json
V=$(md5sum dist-web/static/app.js | cut -c1-10)
sed -i "s#href=\"/favicon.ico\"#href=\"favicon.ico\"#; s#src=\"/_expo/static/js/web/[^\"]*\"#src=\"static/app.js?v=$V\"#" dist-web/index.html
