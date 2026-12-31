#!/usr/bin/env bash
# 发一个版本：改 nsh.json 的 version/build，跑校验，提交、打 tag 并推送。
# 推送后 release.yml 会自动出 dmg 与 web 包。
#   scripts/release.sh            # 第三位 +1（1.1.0 → 1.1.1）
#   scripts/release.sh minor      # 1.1.1 → 1.2.0
#   scripts/release.sh major      # 1.2.0 → 2.0.0
#   scripts/release.sh --dry-run  # 只打印将要发的版本
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

level="patch"
dry=0
for arg in "$@"; do
  case "$arg" in
    --dry-run) dry=1 ;;
    patch|minor|major) level="$arg" ;;
    *) echo "未知参数：$arg（用法：release.sh [patch|minor|major] [--dry-run]）" >&2; exit 2 ;;
  esac
done

read -r current build <<<"$(node -e 'const j=require("./nsh.json");console.log(j.version, j.build||0)')"
IFS=. read -r major minor patch <<<"$current"
case "$level" in
  patch) patch=$((patch + 1)) ;;
  minor) minor=$((minor + 1)); patch=0 ;;
  major) major=$((major + 1)); minor=0; patch=0 ;;
esac
next="$major.$minor.$patch"
build=$((build + 1))

if [ -n "$(git status --porcelain)" ]; then
  echo "工作区有未提交的改动，先提交或 stash：" >&2
  git status --short >&2
  exit 1
fi
if git rev-parse -q --verify "refs/tags/v$next" >/dev/null; then
  echo "标签 v$next 已存在" >&2
  exit 1
fi

echo "Markdown $current → $next（build $build）"
if [ "$dry" = 1 ]; then
  echo "dry-run：未修改文件、未提交、未推送"
  exit 0
fi

node -e '
const fs = require("fs");
const j = JSON.parse(fs.readFileSync("nsh.json", "utf8"));
j.version = process.argv[1];
j.build = Number(process.argv[2]);
fs.writeFileSync("nsh.json", JSON.stringify(j, null, 2) + "\n");
' "$next" "$build"

nsh check
nsh test

git add nsh.json
git commit -q -m "release: v$next"
git tag "v$next"
git push -q origin HEAD
git push -q origin "v$next"
echo "已推送 v$next，Release 流水线会自动出包："
echo "https://github.com/nabaonan/md-editor/releases/tag/v$next"
