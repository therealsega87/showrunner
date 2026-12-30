#!/usr/bin/env bash
# Builds module.zip and sets module.json for a release tag. Used by GitHub: it changes files in place.
# Usage: package.sh v0.3.0 owner/repository
set -euo pipefail
TAG="$1"
REPOSITORY="$2"
VERSION="${TAG#v}"
CURRENT="$(jq -r .version module.json)"

case "$VERSION" in
  *-dev.*)
    sed -i "s/^export const MODULE_ID = 'showrunner';/export const MODULE_ID = 'showrunner-dev';/" src/store.ts
    grep -q "MODULE_ID = 'showrunner-dev'" src/store.ts
    sed -i 's#modules/showrunner/#modules/showrunner-dev/#g' templates/*.hbs
    jq --arg m "https://github.com/$REPOSITORY/releases/download/dev/module.json" \
      '.id = "showrunner-dev" | .title = "Showrunner DEV" | .manifest = $m' module.json > module.tmp
    mv module.tmp module.json
    ;;
  "$CURRENT") ;;
  *)
    echo "Tag $TAG does not match module.json version $CURRENT"
    exit 1
    ;;
esac

npm run build
jq --arg v "$VERSION" --arg d "https://github.com/$REPOSITORY/releases/download/$TAG/module.zip" '.version = $v | .download = $d' module.json > module.tmp
mv module.tmp module.json
rm -f module.zip
zip -qr module.zip module.json dist styles templates lang LICENSE README.md CHANGELOG.md
