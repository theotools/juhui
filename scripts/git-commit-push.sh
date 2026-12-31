#!/usr/bin/env bash
# 共用 bot commit／push：避免多個 workflow 同時 push 造成 non-fast-forward 失敗。
# 用法：bash scripts/git-commit-push.sh "<commit message>" <path> [path...]
# 策略：stage → commit → push；push 失敗就 fetch origin master、reset --mixed 到最新 remote，
#       再重新 stage 我哋指定嘅 path 重 commit，最多 5 次。只會 commit 指定 path，唔會蓋其他 workflow 嘅改動。
set -euo pipefail

if [ "$#" -lt 2 ]; then
  echo "usage: bash scripts/git-commit-push.sh \"<commit message>\" <path> [path...]" >&2
  exit 2
fi

MSG="$1"
shift

git config user.name >/dev/null 2>&1 || git config user.name "juhui-bot"
git config user.email >/dev/null 2>&1 || git config user.email "bot@users.noreply.github.com"

for attempt in 1 2 3 4 5; do
  if [ "$attempt" -gt 1 ]; then
    if ! git fetch origin master; then
      echo "fetch origin/master 失敗（attempt $attempt），稍後重試…"
      sleep 2
      continue
    fi
    git reset --mixed origin/master
  fi

  git add -- "$@"
  if git diff --cached --quiet; then
    echo "冇變化，唔 commit"
    exit 0
  fi

  git commit -m "$MSG"
  if git push origin HEAD:master; then
    echo "已 push（attempt $attempt）"
    exit 0
  fi
  echo "push 失敗（attempt $attempt），fetch origin/master 後重試…"
  sleep 2
done

echo "git push 連續 5 次失敗" >&2
exit 1
