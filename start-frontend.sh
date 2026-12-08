#!/data/data/com.termux/files/usr/bin/bash
termux-wake-lock 2>/dev/null || true
cd "$HOME/super-studio-fresh" || exit 1
mkdir -p public
TARGET_URL="http://127.0.0.1:8080/public/index.html"
[ -f "public/index.html" ] || TARGET_URL="http://127.0.0.1:8080/"
(sleep 2 && (am start -a android.intent.action.VIEW -d "$TARGET_URL" com.android.chrome 2>/dev/null || termux-open-url "$TARGET_URL" 2>/dev/null || true)) >/dev/null 2>&1 &
npx --yes http-server "$PWD" -p 8080 -c-1 --cors
