const http = require("http");
const fs = require("fs");
const path = require("path");
const { formatUptime } = require("./status-helper");
const PORT = process.env.PORT || 3000;
const pubDir = path.join(__dirname, "public");
http.createServer((req, res) => {
  const cleanUrl = (req.url || "/").split("?")[0];
  if (cleanUrl === "/health") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({ ok: true, app: "super-studio-fresh" }));
  }
  if (cleanUrl === "/status") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({ ok: true, uptime: formatUptime(process.uptime()) }));
  }
  const filePath = path.join(pubDir, cleanUrl === "/" ? "index.html" : cleanUrl);
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Not Found");
    }
    const ext = path.extname(filePath);
    const type = ext === ".html" ? "text/html; charset=utf-8" : ext === ".json" ? "application/json" : "text/plain; charset=utf-8";
    res.writeHead(200, { "Content-Type": type });
    res.end(data);
  });
}).listen(PORT, "0.0.0.0", () => console.log("Running on http://0.0.0.0:" + PORT));
