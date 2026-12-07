#!/usr/bin/env bash
set -u

FOUND_DIR=""
for cand in \
  "$PWD" \
  "$HOME/super-studio-fresh" \
  "$HOME/projects/super-studio-fresh" \
  "$HOME/workspace/super-studio-fresh"
do
  if [ -d "$cand" ] && [ "$(basename "$cand")" = "super-studio-fresh" ]; then
    FOUND_DIR="$cand"
    break
  fi
done

if [ -z "$FOUND_DIR" ]; then
  FOUND_DIR="$(find "$HOME" -maxdepth 4 -type d -name "super-studio-fresh" 2>/dev/null | head -n 1 || true)"
fi

if [ -z "$FOUND_DIR" ]; then
  FOUND_DIR="$PWD"
fi

HTML_FILE=""
for hcand in \
  "$FOUND_DIR/public/index.html" \
  "$FOUND_DIR/index.html" \
  "$FOUND_DIR/client/index.html" \
  "$FOUND_DIR/dist/index.html"
do
  if [ -f "$hcand" ]; then
    HTML_FILE="$hcand"
    break
  fi
done

if [ -z "$HTML_FILE" ]; then
  HTML_FILE="$(find "$FOUND_DIR" -maxdepth 4 -name "index.html" ! -path "*/node_modules/*" 2>/dev/null | head -n 1 || true)"
fi

LIVE_HTML="$(curl -s -m 3 "http://127.0.0.1:3000/" || true)"
HEALTH_JSON="$(curl -s -m 3 "http://127.0.0.1:3000/health" || true)"
MON_JSON="$(curl -s -m 3 "http://127.0.0.1:3000/api/monetization/status" || true)"

export AUTO_REPO_DIR="$FOUND_DIR"
export AUTO_HTML_FILE="$HTML_FILE"
export AUTO_LIVE_HTML="$LIVE_HTML"
export AUTO_HEALTH_JSON="$HEALTH_JSON"
export AUTO_MON_JSON="$MON_JSON"

node << 'NODEEOF'
const fs = require("fs");
const path = require("path");

const repoDir = process.env.AUTO_REPO_DIR || process.cwd();
const htmlFile = process.env.AUTO_HTML_FILE || "";
const liveHtml = process.env.AUTO_LIVE_HTML || "";
const healthJson = process.env.AUTO_HEALTH_JSON || "";
const monJson = process.env.AUTO_MON_JSON || "";

const diskHtml = htmlFile && fs.existsSync(htmlFile) ? fs.readFileSync(htmlFile, "utf8") : "";
const html = liveHtml || diskHtml || "";

const serverAlive = Boolean(healthJson || liveHtml);
const hasScript = /<script[\s>]/i.test(html);
const hasSearch = /search/i.test(html);
const hasSearchLogic = /(search|query|filter).*(input|keyup|change|submit)|addeventlistener\s*\(\s*["']input/i.test(html);

const filters = ["all", "trending", "low", "medium", "high"];
const foundFilters = filters.filter(f => new RegExp("\\b" + f + "\\b", "i").test(html));
const hasFilterLogic = /(filter|category|price).*(onclick|addeventlistener|function|=>|setfilter)/i.test(html);

const hasCards = /(card|product|feed|grid|item)/i.test(html);
const hasRealImg = /<img\b[^>]*src\s*=\s*["'][^"']+["']/i.test(html);
const hasPlaceholder = /(featured product preview|recommended item preview|placeholder|lorem ipsum)/i.test(html);
const hasDetailAction = /(modal|detail|href\s*=|target\s*=\s*["']_blank["']|buy|affiliate)/i.test(html);

const tabs = ["home", "chat", "bookmark", "profile"];
const foundTabs = tabs.filter(t => new RegExp("\\b" + t + "\\b", "i").test(html));
const hasTabLogic = /(tab|view|route|section|page).*(onclick|addeventlistener|active|switch|show)/i.test(html);

const monApiLive = Boolean(monJson && !monJson.includes("Not Found") && monJson.includes("overallPercent"));
const engineExists = fs.existsSync(path.join(repoDir, "modules/monetization-engine.js"));

const items = [
  {
    name: "Home Screen Layout & Theme",
    built: html ? (hasCards && foundTabs.length >= 3 ? 80 : 50) : 0,
    working: serverAlive && html ? (hasCards ? 75 : 40) : 0,
    kami: !hasRealImg
      ? "Real product images aur swipe gallery nahi hai; preview text/cards dikh rahe hain."
      : "Layout structure maujood hai; real device interaction test baaki hai."
  },
  {
    name: "Search Bar Filtering",
    built: hasSearch ? (hasSearchLogic ? 85 : 55) : 10,
    working: serverAlive && hasSearch && hasSearchLogic && hasScript ? 70 : (hasSearch ? 20 : 0),
    kami: !hasSearchLogic
      ? "Search input UI hai, lekin typing par items filter karne ka live JS handler missing/unverified hai."
      : "Empty search / no-match state check karein."
  },
  {
    name: "Price & Category Filters (All/Trending/Low/Medium/High)",
    built: Math.round((foundFilters.length / filters.length) * (hasFilterLogic ? 90 : 60)),
    working: serverAlive && foundFilters.length >= 3 && hasFilterLogic ? 70 : (foundFilters.length >= 3 ? 25 : 0),
    kami: !hasFilterLogic
      ? "Filter buttons/labels hain, lekin click karne par active filter & price/category filtering ka logic wired nahi mila."
      : "Sabhi price/category filters ka combined test baaki hai."
  },
  {
    name: "Product Cards, Real Preview & Detail Action",
    built: hasCards ? (hasRealImg && !hasPlaceholder ? 85 : (hasDetailAction ? 60 : 45)) : 10,
    working: serverAlive && hasCards && hasRealImg && !hasPlaceholder ? 75 : (hasCards ? 30 : 0),
    kami: hasPlaceholder
      ? "Placeholder preview text ke bajay real product photos/swipe preview aur card click detail/buy action jorna baaki hai."
      : "Product detail modal ya safe buy/affiliate link action baaki hai."
  },
  {
    name: "Bottom Navigation (Home/Chat/Bookmark/Profile)",
    built: Math.round((foundTabs.length / tabs.length) * (hasTabLogic ? 90 : 60)),
    working: serverAlive && foundTabs.length >= 3 && hasTabLogic ? 70 : (foundTabs.length >= 3 ? 25 : 0),
    kami: !hasTabLogic
      ? "Bottom tabs dikh rahe hain, lekin Chat, Bookmark, aur Profile tab click par alag view/section kholne ka logic baaki hai."
      : "Har tab ke andar ke features poore karne baaki hain."
  },
  {
    name: "Monetization Engine & API (30% PayPal + In-Feed Ads)",
    built: monApiLive ? 100 : (engineExists ? 80 : 20),
    working: monApiLive ? 100 : (serverAlive ? 40 : 0),
    kami: !monApiLive
      ? "Port 3000 par chalne wale server ke saath /api/monetization/status aur In-Feed Ads routes jorna baaki hai."
      : "Koi API kami nahi."
  }
];

const homeBuiltPct = Math.round((items[0].built + items[1].built + items[2].built + items[3].built + items[4].built) / 5);
const homeWorkPct = Math.round((items[0].working + items[1].working + items[2].working + items[3].working + items[4].working) / 5);
const allBuiltPct = Math.round(items.reduce((s, x) => s + x.built, 0) / items.length);
const allWorkPct = Math.round(items.reduce((s, x) => s + x.working, 0) / items.length);

console.log("==========================================================");
console.log("AUTO-FOUND REPOSITORY & HOME SCREEN AUDIT OUTPUT");
console.log("==========================================================");
console.log("Repository Path          :", repoDir);
console.log("HTML File Found          :", htmlFile || "Not found on disk");
console.log("Server :3000 Alive       :", serverAlive ? "YES" : "NO");
console.log("Home Screen Built %      :", homeBuiltPct + "%");
console.log("Home Screen Real Work %  :", homeWorkPct + "%");
console.log("All Features Built %     :", allBuiltPct + "%");
console.log("All Features Real Work % :", allWorkPct + "%");
console.log("----------------------------------------------------------");
console.log("HOME SCREEN LAYOUT & FEATURES MEIN KYA KAMI HAI:");
items.forEach((it, i) => {
  console.log(`${i + 1}. ${it.name}`);
  console.log(`   - Built: ${it.built}% | Real Working: ${it.working}%`);
  console.log(`   - Kami / Baaki kaam: ${it.kami}`);
});
console.log("==========================================================");
NODEEOF
