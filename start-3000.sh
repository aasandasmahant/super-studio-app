#!/data/data/com.termux/files/usr/bin/bash
termux-wake-lock 2>/dev/null || true
cd "$HOME/super-studio-fresh" || exit 1
pkill -f "http-server" 2>/dev/null || true
pkill -f "node.*server" 2>/dev/null || true
ENTRY=""
for f in server.js index.js app.js backend/server.js; do
  [ -f "$f" ] && ENTRY="$f" && break
done
if [ -z "$ENTRY" ]; then
  cat << 'JS' > server.js
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = process.env.PORT || 3000;
http.createServer((req, res) => {
  const u = (req.url || '/').split('?')[0];
  let fp = path.join(__dirname, u === '/' ? 'public/index.html' : u);
  if (!fs.existsSync(fp) && fs.existsSync(path.join(__dirname, 'public', u))) fp = path.join(__dirname, 'public', u);
  if (fs.existsSync(fp) && fs.statSync(fp).isFile()) {
    res.writeHead(200);
    fs.createReadStream(fp).pipe(res);
  } else {
    res.writeHead(404);
    res.end('Not Found');
  }
}).listen(PORT, '0.0.0.0', () => console.log('Running on http://127.0.0.1:' + PORT));
JS
  ENTRY="server.js"
fi
(sleep 2 && (am start -a android.intent.action.VIEW -d "http://127.0.0.1:3000" com.android.chrome 2>/dev/null || termux-open-url "http://127.0.0.1:3000" 2>/dev/null || true)) >/dev/null 2>&1 &
PORT=3000 node "$ENTRY"
