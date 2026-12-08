function renderYasChatHtml() {
  return `<!doctype html>
<html lang="hi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>YAS Chat — Live Room</title>
  <style>
    :root {
      --bg: #0b0f17;
      --card: #131a26;
      --line: #233044;
      --txt: #eef2f7;
      --mut: #94a3b8;
      --acc: #38bdf8;
      --del: #ef4444;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, sans-serif;
      background: var(--bg);
      color: var(--txt);
      min-height: 100vh;
      display: flex;
      flex-direction: column;
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 16px;
      background: var(--card);
      border-bottom: 1px solid var(--line);
    }
    .brand { font-weight: 700; font-size: 16px; color: var(--acc); }
    .meta { font-size: 12px; color: var(--mut); }
    main {
      flex: 1;
      max-width: 760px;
      width: 100%;
      margin: 0 auto;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    #feed {
      flex: 1;
      background: var(--card);
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 12px;
      overflow-y: auto;
      max-height: 62vh;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .msg {
      background: #0d131d;
      border: 1px solid #1e293b;
      border-radius: 8px;
      padding: 8px 10px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 8px;
    }
    .msg-user { font-size: 12px; font-weight: 700; color: var(--acc); }
    .msg-text { font-size: 14px; margin-top: 2px; word-break: break-word; }
    .del-btn {
      background: transparent;
      color: var(--del);
      border: 1px solid rgba(239, 68, 68, 0.4);
      border-radius: 6px;
      padding: 4px 8px;
      font-size: 11px;
      cursor: pointer;
    }
    form {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    input {
      background: var(--card);
      color: var(--txt);
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 10px 12px;
      font-size: 14px;
    }
    #userInput { width: 140px; }
    #textInput { flex: 1; min-width: 170px; }
    .send-btn {
      background: var(--acc);
      color: #061018;
      font-weight: 700;
      border: none;
      border-radius: 8px;
      padding: 10px 16px;
      cursor: pointer;
    }
    #status { font-size: 12px; color: var(--mut); min-height: 18px; }
  </style>
</head>
<body>
  <header>
    <div class="brand">YAS Chat</div>
    <div class="meta" id="connState">Connecting...</div>
  </header>
  <main>
    <div id="feed"></div>
    <div id="status"></div>
    <form id="chatForm">
      <input id="userInput" type="text" maxlength="40" value="AasanDas" placeholder="Naam" required />
      <input id="textInput" type="text" maxlength="500" placeholder="Message likhein..." required />
      <button class="send-btn" type="submit">Send</button>
    </form>
  </main>
  <script>
    const feed = document.getElementById("feed");
    const form = document.getElementById("chatForm");
    const userInput = document.getElementById("userInput");
    const textInput = document.getElementById("textInput");
    const statusEl = document.getElementById("status");
    const connState = document.getElementById("connState");

    function upsertMessage(m) {
      if (!m || !m.id) return;
      let row = document.getElementById("msg-" + m.id);
      if (!row) {
        row = document.createElement("div");
        row.className = "msg";
        row.id = "msg-" + m.id;
        feed.appendChild(row);
      }
      row.innerHTML = "";
      const left = document.createElement("div");
      const u = document.createElement("div");
      u.className = "msg-user";
      u.textContent = m.user || "User";
      const t = document.createElement("div");
      t.className = "msg-text";
      t.textContent = m.text || "";
      left.appendChild(u);
      left.appendChild(t);

      const del = document.createElement("button");
      del.className = "del-btn";
      del.type = "button";
      del.textContent = "Delete";
      del.onclick = async () => {
        const r = await fetch("/api/chat/messages/" + encodeURIComponent(m.id), { method: "DELETE" });
        if (!r.ok) statusEl.textContent = "Delete failed";
      };

      row.appendChild(left);
      row.appendChild(del);
      feed.scrollTop = feed.scrollHeight;
    }

    function removeMessage(id) {
      const row = document.getElementById("msg-" + id);
      if (row) row.remove();
    }

    async function loadInitial() {
      const r = await fetch("/api/chat/messages?limit=50");
      if (!r.ok) return;
      const d = await r.json();
      feed.innerHTML = "";
      (d.messages || []).forEach(upsertMessage);
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const text = textInput.value.trim();
      const user = userInput.value.trim() || "AasanDas";
      if (!text) return;
      statusEl.textContent = "";
      const r = await fetch("/api/chat/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user, text })
      });
      const d = await r.json().catch(() => ({}));
      if (r.status === 201 && d.message) {
        upsertMessage(d.message);
        textInput.value = "";
      } else {
        statusEl.textContent = d.error || "Send failed";
      }
    });

    function connectStream() {
      const es = new EventSource("/api/chat/stream");
      es.addEventListener("connected", () => { connState.textContent = "Live Connected"; });
      es.addEventListener("message", (ev) => {
        try { upsertMessage(JSON.parse(ev.data)); } catch {}
      });
      es.addEventListener("deleted", (ev) => {
        try {
          const obj = JSON.parse(ev.data);
          if (obj && obj.id) removeMessage(obj.id);
        } catch {}
      });
      es.onerror = () => { connState.textContent = "Reconnecting..."; };
    }

    loadInitial().then(connectStream);
  </script>
</body>
</html>`;
}

function handleChatUi(req, res) {
  const urlObj = new URL(req.url || "/", "http://127.0.0.1");
  if (urlObj.pathname === "/yas-chat" && (req.method === "GET" || req.method === "HEAD")) {
    const html = renderYasChatHtml();
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Length": Buffer.byteLength(html),
      "Cache-Control": "no-store"
    });
    res.end(req.method === "HEAD" ? undefined : html);
    return true;
  }
  return false;
}

module.exports = { handleChatUi };
