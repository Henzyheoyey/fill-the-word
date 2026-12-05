#!/bin/sh
# 사이트 배포: 빌드한 dist/ 를 gh-pages 브랜치로 올림 → https://henzyheoyey.github.io/fill-the-word/
# 사용: npm run deploy
set -e
cd "$(dirname "$0")/.."
npm run build
REMOTE=$(git remote get-url origin)
TMP=$(mktemp -d)
cp -R dist/. "$TMP"
touch "$TMP/.nojekyll"   # _ 로 시작하는 파일도 그대로 제공
cd "$TMP"
git init -q -b gh-pages
git add -A
git -c user.name="$(git -C "$OLDPWD" config user.name)" -c user.email="$(git -C "$OLDPWD" config user.email)" \
  commit -q -m "사이트 배포 $(date '+%Y-%m-%d %H:%M')"
git push -q -f "$REMOTE" gh-pages
cd - >/dev/null
rm -rf "$TMP"
echo "배포 완료: 1~2분 뒤 https://henzyheoyey.github.io/fill-the-word/ 에 반영됩니다"
