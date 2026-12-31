#!/usr/bin/env bash
# Build a macOS .dmg for one architecture. nsh has no dmg target, so wrap the
# packaged .app with hdiutil.
#   scripts/make-dmg.sh <arm64|x86_64> [version]
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

arch="${1:?usage: make-dmg.sh <arm64|x86_64> [version]}"
version="${2:-$(node -p 'require("./nsh.json").version')}"

nsh package --target macos --arch "$arch" --app-version "$version" --sign -

stage=".nsh/dmg/$arch"
rm -rf "$stage"
mkdir -p "$stage"
cp -R .nsh/out/Markdown.app "$stage/Markdown.app"
ln -s /Applications "$stage/Applications"

name="Markdown_${arch}_${version}.dmg"
rm -f "$name"
hdiutil create -quiet -volname Markdown -srcfolder "$stage" -format UDZO -ov "$name"
echo "$root/$name"
