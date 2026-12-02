(function () {
  if (window.__yasChatLiveMounted) return;
  window.__yasChatLiveMounted = true;

  let activeGroupId = "grp_tech";
  let activeCategoryId = "";
  let activeSubTab = "chat"; // "chat" | "categories" | "community"
  let menuExpanded = false;
  let cachedCategories = [];
  let cachedGroups = [];
  let es = null;
  const hiddenHomeEls = [];

  function hideHomeChrome() {
    hiddenHomeEls.length = 0;
    document.querySelectorAll("header, nav, div, section, ul").forEach((el) => {
      if (el.closest("#yaschat-live-panel")) return;
      const txt = (el.textContent || "").trim();
      const rect = el.getBoundingClientRect ? el.getBoundingClientRect() : { height: el.offsetHeight || 0, top: 0 };
      if (rect.height <= 0 || rect.height > 120) return;

      // 1) Top Home Header (YasChat + search + 3-dots + hamburger)
      const isTopHeader =
        rect.top < 90 &&
        /YasChat/i.test(txt) &&
        !/Community & Help/i.test(txt) &&
        !/Home.*Chat.*Bookmark.*Profile/i.test(txt.replace(/\s+/g, " "));

      // 2) Home Category Strip (All | Trending | Health & Ayurveda...)
      const isCategoryStrip =
        /\bAll\b/i.test(txt) &&
        /Trending/i.test(txt) &&
        el.querySelectorAll("button, a, span, li").length >= 2;

      if (isTopHeader || isCategoryStrip) {
        hiddenHomeEls.push({ el, prevDisplay: el.style.display });
        el.style.display = "none";
      }
    });
  }

  function restoreHomeChrome() {
    while (hiddenHomeEls.length) {
      const item = hiddenHomeEls.pop();
      if (item && item.el) item.el.style.display = item.prevDisplay || "";
    }
  }

  function ensureChatPanel() {
    let panel = document.getElementById("yaschat-live-panel");
    if (panel) return panel;

    panel = document.createElement("div");
    panel.id = "yaschat-live-panel";
    panel.style.cssText =
      "display:none;margin:0 0 12px 0;padding:0;background:#121212;color:#f1f1f1;font-family:sans-serif;position:relative;z-index:30;";

    panel.innerHTML = `
      <div id="yc-fixed-top-bar" style="position:sticky;top:0;z-index:40;display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:#181818;border-bottom:1px solid #2c2c2c;">
        <button id="yc-menu-trigger" type="button" style="background:#262626;color:#fff;border:1px solid #444;padding:7px 14px;border-radius:7px;font-size:13px;font-weight:bold;">☰ Chat Menu</button>
        <span style="font-size:14px;font-weight:bold;color:#fff;">YasChat Live</span>
      </div>

      <div id="yc-menu-drawer" style="display:none;margin:10px 12px;background:#1b1b1b;border:1px solid #333;border-radius:9px;padding:10px;">
        <div id="yc-chat-menu" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;border-bottom:1px solid #2c2c2c;padding-bottom:8px;">
          <button type="button" class="yc-menu-tab" data-tab="chat" style="background:#e53935;color:#fff;border:none;padding:6px 10px;border-radius:6px;font-size:12px;">Live Chat</button>
          <button type="button" class="yc-menu-tab" data-tab="categories" style="background:#262626;color:#fff;border:1px solid #3c3c3c;padding:6px 10px;border-radius:6px;font-size:12px;">Categories</button>
          <button type="button" class="yc-menu-tab" data-tab="community" style="background:#262626;color:#fff;border:1px solid #3c3c3c;padding:6px 10px;border-radius:6px;font-size:12px;">Community & Join</button>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <input id="yc-user-input" type="text" value="Aasan Das" placeholder="Your name" style="flex:1;min-width:120px;padding:8px;border-radius:6px;border:1px solid #333;background:#0f0f0f;color:#fff;" />
          <button id="yc-join30-btn" type="button" style="background:#1976d2;color:#fff;border:none;padding:8px 10px;border-radius:6px;font-size:12px;">Join 30% Share</button>
        </div>

        <div id="yc-view-categories" style="display:none;margin-bottom:6px;">
          <div style="font-size:12px;color:#bbb;margin-bottom:6px;">9 Categories:</div>
          <div id="yc-cat-list" style="display:flex;flex-direction:column;gap:6px;max-height:210px;overflow-y:auto;"></div>
        </div>

        <div id="yc-view-community" style="display:none;margin-bottom:6px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
            <button type="button" class="yc-tier-btn" data-tier="Low" style="background:#262626;color:#fff;border:1px solid #444;padding:5px 8px;border-radius:6px;font-size:12px;">Join Low</button>
            <button type="button" class="yc-tier-btn" data-tier="Medium" style="background:#262626;color:#fff;border:1px solid #444;padding:5px 8px;border-radius:6px;font-size:12px;">Join Medium</button>
            <button type="button" class="yc-tier-btn" data-tier="High" style="background:#262626;color:#fff;border:1px solid #444;padding:5px 8px;border-radius:6px;font-size:12px;">Join High</button>
          </div>
          <div style="font-size:12px;color:#bbb;margin-bottom:6px;">Community Groups (Join & Open Chat):</div>
          <div id="yc-community-list" style="display:flex;flex-direction:column;gap:6px;max-height:210px;overflow-y:auto;"></div>
        </div>
      </div>

      <div id="yc-view-chat" style="padding:10px 12px;">
        <div id="yc-groups-strip" style="display:none;gap:6px;overflow-x:auto;padding-bottom:6px;margin-bottom:8px;"></div>
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          <input id="yc-search-input" type="text" placeholder="Search chat messages..." style="flex:1;padding:6px 8px;border-radius:6px;border:1px solid #333;background:#0f0f0f;color:#fff;font-size:12px;" />
          <button id="yc-search-btn" type="button" style="background:#2a2a2a;color:#fff;border:1px solid #3c3c3c;padding:6px 10px;border-radius:6px;font-size:12px;">Find</button>
        </div>
        <div id="yc-messages-box" style="max-height:230px;overflow-y:auto;background:#0e0e0e;padding:8px;border-radius:8px;border:1px solid #262626;margin-bottom:10px;"></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <select id="yc-tag-select" style="padding:8px;border-radius:6px;border:1px solid #333;background:#0f0f0f;color:#fff;">
            <option value="Tip">Tip</option>
            <option value="Question">Question</option>
            <option value="Review">Review</option>
            <option value="Deal">Deal</option>
          </select>
          <input id="yc-msg-input" type="text" placeholder="Type live message..." style="flex:1;min-width:140px;padding:8px;border-radius:6px;border:1px solid #333;background:#0f0f0f;color:#fff;" />
          <button id="yc-send-btn" type="button" style="background:#e53935;color:#fff;border:none;padding:8px 12px;border-radius:6px;">Send</button>
        </div>
        <div id="yc-status" style="font-size:12px;color:#aaa;margin-top:8px;"></div>
      </div>
    `;

    document.body.insertBefore(panel, document.body.firstChild);

    document.getElementById("yc-menu-trigger").addEventListener("click", async () => {
      menuExpanded = !menuExpanded;
      document.getElementById("yc-menu-drawer").style.display = menuExpanded ? "block" : "none";
      document.getElementById("yc-groups-strip").style.display = menuExpanded ? "flex" : "none";
      if (menuExpanded) {
        updateMenuTabs();
        await loadGroups();
        if (activeSubTab === "categories") await loadCategories();
        if (activeSubTab === "community") await loadCommunityList();
      }
    });

    panel.querySelectorAll(".yc-menu-tab").forEach((btn) => {
      btn.addEventListener("click", async () => {
        activeSubTab = btn.getAttribute("data-tab");
        updateMenuTabs();
        if (activeSubTab === "categories") await loadCategories();
        if (activeSubTab === "community") await loadCommunityList();
        if (activeSubTab === "chat") await loadMessages();
      });
    });

    document.getElementById("yc-join30-btn").addEventListener("click", async () => {
      const userName = document.getElementById("yc-user-input").value.trim();
      const res = await fetch("/api/join/share-30", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userName })
      });
      const data = await res.json();
      document.getElementById("yc-status").textContent = data.ok
        ? `Joined 30% Share (${data.partner.id})`
        : data.error;
    });

    panel.querySelectorAll(".yc-tier-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const userName = document.getElementById("yc-user-input").value.trim();
        const tier = btn.getAttribute("data-tier");
        const res = await fetch("/api/join/price-tier", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userName, tier })
        });
        const data = await res.json();
        document.getElementById("yc-status").textContent = data.ok
          ? `Joined ${tier} alert (${data.subscriberCount})`
          : data.error;
      });
    });

    document.getElementById("yc-search-btn").addEventListener("click", loadMessages);
    document.getElementById("yc-search-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") loadMessages();
    });

    document.getElementById("yc-send-btn").addEventListener("click", sendLiveMessage);
    document.getElementById("yc-msg-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") sendLiveMessage();
    });

    return panel;
  }

  function updateMenuTabs() {
    const panel = document.getElementById("yaschat-live-panel");
    if (!panel) return;
    panel.querySelectorAll(".yc-menu-tab").forEach((btn) => {
      const isActive = btn.getAttribute("data-tab") === activeSubTab;
      btn.style.background = isActive ? "#e53935" : "#262626";
      btn.style.border = isActive ? "none" : "1px solid #3c3c3c";
    });
    document.getElementById("yc-view-categories").style.display =
      activeSubTab === "categories" ? "block" : "none";
    document.getElementById("yc-view-community").style.display =
      activeSubTab === "community" ? "block" : "none";
  }

  async function loadCategories() {
    const res = await fetch("/api/categories");
    const data = await res.json();
    const listEl = document.getElementById("yc-cat-list");
    if (!listEl || !data.ok) return;
    cachedCategories = data.categories || [];
    listEl.innerHTML = "";

    cachedCategories.forEach((cat) => {
      const card = document.createElement("div");
      card.style.cssText =
        "background:#1f1f1f;padding:8px;border-radius:8px;border:1px solid " +
        (activeCategoryId === cat.id ? "#e53935" : "#333") +
        ";";

      const title = document.createElement("div");
      title.style.cssText = "font-size:13px;font-weight:bold;margin-bottom:4px;";
      title.textContent = cat.name;

      const subs = document.createElement("div");
      subs.style.cssText = "font-size:11px;color:#bbb;margin-bottom:6px;";
      subs.textContent = "Sub: " + (cat.subCategories || []).join(", ");

      const openGrpBtn = document.createElement("button");
      openGrpBtn.type = "button";
      openGrpBtn.textContent = "Open Category Group Chat";
      openGrpBtn.style.cssText =
        "background:#2e7d32;color:#fff;border:none;padding:5px 9px;border-radius:6px;font-size:11px;";
      openGrpBtn.addEventListener("click", async () => {
        activeCategoryId = cat.id;
        await loadGroups();
        const match = cachedGroups.find((g) => g.categoryId === cat.id);
        if (match) {
          activeGroupId = match.id;
          connectStream();
        }
        activeSubTab = "chat";
        updateMenuTabs();
        await loadMessages();
      });

      card.appendChild(title);
      card.appendChild(subs);
      card.appendChild(openGrpBtn);
      listEl.appendChild(card);
    });
  }

  async function loadGroups() {
    const userName = encodeURIComponent(document.getElementById("yc-user-input").value.trim());
    const res = await fetch(`/api/groups?userName=${userName}`);
    const data = await res.json();
    if (!data.ok) return;
    cachedGroups = data.groups || [];

    const stripEl = document.getElementById("yc-groups-strip");
    if (stripEl) {
      stripEl.innerHTML = "";
      cachedGroups.forEach((g) => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = `${g.name} (${g.memberCount})`;
        b.style.cssText =
          "white-space:nowrap;padding:5px 9px;border-radius:8px;font-size:12px;color:#fff;border:1px solid " +
          (g.id === activeGroupId ? "#e53935" : "#3a3a3a") +
          ";background:" +
          (g.id === activeGroupId ? "#311818" : "#222") +
          ";";
        b.addEventListener("click", async () => {
          activeGroupId = g.id;
          await loadGroups();
          await loadMessages();
          connectStream();
        });
        stripEl.appendChild(b);
      });
    }
  }

  async function loadCommunityList() {
    await loadGroups();
    const listEl = document.getElementById("yc-community-list");
    if (!listEl) return;
    listEl.innerHTML = "";

    cachedGroups.forEach((g) => {
      const row = document.createElement("div");
      row.style.cssText =
        "display:flex;justify-content:space-between;align-items:center;gap:8px;background:#1f1f1f;padding:8px;border-radius:8px;border:1px solid #333;";

      const info = document.createElement("div");
      info.innerHTML = `<div style="font-size:13px;font-weight:bold;">${g.name} (${g.memberCount})</div><div style="font-size:11px;color:#bbb;">${g.description}</div>`;

      const actions = document.createElement("div");
      actions.style.cssText = "display:flex;gap:5px;flex-shrink:0;";

      const joinBtn = document.createElement("button");
      joinBtn.type = "button";
      joinBtn.textContent = g.joined ? "Joined" : "Join";
      joinBtn.style.cssText =
        "background:" + (g.joined ? "#2e7d32" : "#1976d2") + ";color:#fff;border:none;padding:5px 8px;border-radius:6px;font-size:11px;";
      joinBtn.addEventListener("click", async () => {
        const u = document.getElementById("yc-user-input").value.trim();
        await fetch(`/api/groups/${encodeURIComponent(g.id)}/join`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userName: u })
        });
        await loadCommunityList();
      });

      const chatBtn = document.createElement("button");
      chatBtn.type = "button";
      chatBtn.textContent = "Chat";
      chatBtn.style.cssText =
        "background:#333;color:#fff;border:none;padding:5px 8px;border-radius:6px;font-size:11px;";
      chatBtn.addEventListener("click", async () => {
        activeGroupId = g.id;
        activeSubTab = "chat";
        updateMenuTabs();
        await loadGroups();
        await loadMessages();
        connectStream();
      });

      actions.appendChild(joinBtn);
      actions.appendChild(chatBtn);
      row.appendChild(info);
      row.appendChild(actions);
      listEl.appendChild(row);
    });
  }

  function renderMessage(msg) {
    const box = document.getElementById("yc-messages-box");
    if (!box) return;
    if (box.querySelector(`[data-msg-id="${msg.id}"]`)) return;
    const row = document.createElement("div");
    row.setAttribute("data-msg-id", msg.id);
    row.style.cssText = "padding:6px 8px;border-bottom:1px solid #1d1d1d;font-size:13px;";
    const time = msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString() : "";
    row.textContent = `[${msg.tag || "Tip"}] ${msg.sender}: ${msg.text} (${time})`;
    box.appendChild(row);
    box.scrollTop = box.scrollHeight;
  }

  async function loadMessages() {
    const box = document.getElementById("yc-messages-box");
    if (!box) return;
    box.innerHTML = "";
    const q = encodeURIComponent((document.getElementById("yc-search-input")?.value || "").trim());
    const url = `/api/chat/messages?groupId=${encodeURIComponent(activeGroupId)}${q ? `&q=${q}` : ""}`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.ok && Array.isArray(data.messages)) {
      data.messages.forEach(renderMessage);
    }
  }

  async function sendLiveMessage() {
    const sender = document.getElementById("yc-user-input").value.trim();
    const textEl = document.getElementById("yc-msg-input");
    const tag = document.getElementById("yc-tag-select").value;
    const text = textEl.value.trim();
    if (!text) return;

    const res = await fetch("/api/chat/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sender, groupId: activeGroupId, tag, text })
    });
    const data = await res.json();
    if (data.ok) {
      textEl.value = "";
      renderMessage(data.message);
      document.getElementById("yc-status").textContent = "Sent live";
    } else {
      document.getElementById("yc-status").textContent = data.error || "Failed";
    }
  }

  function connectStream() {
    if (es) {
      es.close();
      es = null;
    }
    es = new EventSource(`/api/chat/stream?groupId=${encodeURIComponent(activeGroupId)}`);
    es.addEventListener("new_message", (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        renderMessage(msg);
      } catch {}
    });
  }

  async function openChatPanel() {
    hideHomeChrome();
    const panel = ensureChatPanel();
    panel.style.display = "block";
    menuExpanded = false;
    document.getElementById("yc-menu-drawer").style.display = "none";
    document.getElementById("yc-groups-strip").style.display = "none";
    window.scrollTo({ top: 0, behavior: "smooth" });
    await loadMessages();
    connectStream();
  }

  document.addEventListener("click", (e) => {
    const target = e.target.closest("a, button, [role='tab'], [role='button']");
    if (!target) return;
    if (target.closest("#yaschat-live-panel")) return;

    const label = (target.textContent || "").trim().toLowerCase();
    if (label === "chat") {
      e.preventDefault();
      openChatPanel();
    } else if (label === "home" || label === "bookmark" || label === "profile") {
      const panel = document.getElementById("yaschat-live-panel");
      if (panel) panel.style.display = "none";
      restoreHomeChrome();
    }
  });
})();
