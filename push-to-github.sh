#!/usr/bin/env bash
# 将本目录同步到独立仓库并推送到 GitHub（需先: gh auth login）
set -euo pipefail

PLUGIN_DIR="$(cd "$(dirname "$0")" && pwd)"
STANDALONE="${STANDALONE_REPO_PATH:-$HOME/openclaw-lumii}"
REPO_NAME="${GITHUB_REPO_NAME:-openclaw-lumii}"

mkdir -p "$(dirname "$STANDALONE")"
rsync -a --delete --exclude node_modules --exclude .git "$PLUGIN_DIR/" "$STANDALONE/"
cd "$STANDALONE"

if [[ ! -d .git ]]; then
  git init -b main
fi

pnpm install
git add -A
if ! git diff --cached --quiet 2>/dev/null; then
  git commit -m "sync: openclaw-lumii-plugin from AINO"
fi

if ! gh auth status &>/dev/null; then
  echo "请先在本机执行: gh auth login"
  exit 1
fi

if git remote get-url origin &>/dev/null; then
  echo "remote origin 已存在，执行 push..."
  git push -u origin main
else
  echo "创建 GitHub 仓库并推送: $REPO_NAME"
  gh repo create "$REPO_NAME" --public --source=. --remote=origin --push
fi

echo "完成: $STANDALONE → github.com/$(gh api user -q .login)/$REPO_NAME"
