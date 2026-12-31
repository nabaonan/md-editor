#!/usr/bin/env bash
# Release one version: bump nsh.json version/build, run checks, commit, tag,
# push. The tag push starts .github/workflows/release.yml, which publishes the
# dmg and web assets.
#
#   scripts/release.sh            # patch: 1.1.0 -> 1.1.1
#   scripts/release.sh minor      # 1.1.1 -> 1.2.0
#   scripts/release.sh major      # 1.2.0 -> 2.0.0
#   scripts/release.sh --dry-run  # print the version only
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

level="patch"
dry=0
for arg in "$@"; do
  case "$arg" in
    --dry-run) dry=1 ;;
    patch|minor|major) level="$arg" ;;
    *) echo "unknown argument: $arg (usage: release.sh [patch|minor|major] [--dry-run])" >&2; exit 2 ;;
  esac
done

read -r current build <<<"$(node -e 'const j=require("./nsh.json");console.log(j.version, j.build||0)')"
IFS=. read -r major minor patch <<<"$current"
case "$level" in
  patch) patch=$((patch + 1)) ;;
  minor) minor=$((minor + 1)); patch=0 ;;
  major) major=$((major + 1)); minor=0; patch=0 ;;
esac
next="${major}.${minor}.${patch}"
build=$((build + 1))

if [ -n "$(git status --porcelain)" ]; then
  echo "working tree is dirty; commit or stash first:" >&2
  git status --short >&2
  exit 1
fi
if git rev-parse -q --verify "refs/tags/v${next}" >/dev/null; then
  echo "tag v${next} already exists" >&2
  exit 1
fi

echo "Markdown ${current} -> ${next} (build ${build})"
if [ "$dry" = 1 ]; then
  echo "dry run: nothing changed"
  exit 0
fi

node -e '
const fs = require("fs");
const j = JSON.parse(fs.readFileSync("nsh.json", "utf8"));
j.version = process.argv[1];
j.build = Number(process.argv[2]);
fs.writeFileSync("nsh.json", JSON.stringify(j, null, 2) + "\n");
' "${next}" "${build}"

nsh check
nsh test

git add nsh.json
git commit -q -m "release: v${next}"
git tag "v${next}"
git push -q origin HEAD
git push -q origin "v${next}"
echo "pushed v${next}; the release workflow is building the assets:"
echo "https://github.com/nabaonan/md-editor/releases/tag/v${next}"
