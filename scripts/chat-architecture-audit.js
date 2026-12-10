#!/usr/bin/env node
'use strict';

/**
 * Super Studio Chat architecture audit (read-only).
 * Run: npm run audit:chat
 * This script does not modify project files or application data.
 */
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (relative) => {
  try { return fs.readFileSync(path.join(root, relative), 'utf8'); }
  catch { return ''; }
};
const exists = (relative) => fs.existsSync(path.join(root, relative));
const files = [
  'server.js',
  'chat-module.js',
  'yaschat-routes.js',
  'yaschat-live.js',
  'yaschat-ui.js',
  'models/ChatAdmin.js',
  'routes/chatAdmin.js',
  'routes/user-auth-routes.js',
  'public/index.html'
];
const source = Object.fromEntries(files.map((file) => [file, read(file)]));
const checks = [];
const add = (name, status, detail) => checks.push({ name, status, detail });

for (const file of files) {
  add(`Source: ${file}`, exists(file) ? 'FOUND' : 'MISSING',
    exists(file) ? 'File is present; runtime integration is not implied.' : 'Expected source file was not found.');
}

const server = source['server.js'];
const chatModule = source['chat-module.js'];
const routes = source['yaschat-routes.js'];
const live = source['yaschat-live.js'];
const ui = source['yaschat-ui.js'];
const admin = source['routes/chatAdmin.js'];
const auth = source['routes/user-auth-routes.js'];
const html = source['public/index.html'];

const nativeHttp = /http\.createServer\s*\(/.test(server);
const expressBootstrap = /express\s*\(/.test(server);
const expressChatRegistration = /registerChatRoutes\s*\(\s*app\s*\)/.test(server);
add('Server bootstrap model',
  nativeHttp && !expressBootstrap ? 'RISK' : 'REVIEW',
  nativeHttp && !expressBootstrap
    ? 'server.js creates a native HTTP server; verify every Express-style router is mounted through a compatible adapter.'
    : 'Inspect the server and router mounting path before consolidating modules.');

add('Express-style chat module registration',
  /function\s+registerChatRoutes/.test(chatModule) && expressChatRegistration ? 'RISK' : 'REVIEW',
  'Confirm the registration target exists and is actually invoked; a guarded reference to an undefined app does not mount routes.');

const apiPaths = [...new Set([
  ...[...chatModule.matchAll(/['"`](\/api\/chat\/[^'"`?]*)/g)].map((m) => m[1]),
  ...[...routes.matchAll(/['"`](\/api\/chat\/[^'"`?]*)/g)].map((m) => m[1])
])].sort();
add('Chat API route inventory', apiPaths.length ? 'FOUND' : 'REVIEW',
  apiPaths.length ? apiPaths.join(', ') : 'No /api/chat routes were detected in the inspected route modules.');

const hasSse = /text\/event-stream|createServerResponse|Server-Sent Events/i.test(live + routes);
const hasBroadcast = /broadcastRealTime|sseClients|\.write\s*\(/.test(live + routes + chatModule);
add('Live transport implementation', hasSse && hasBroadcast ? 'FOUND' : 'RISK',
  `SSE markers: ${hasSse}; broadcast markers: ${hasBroadcast}. Verify a posted message reaches other connected users in an integration test.`);

const stores = [
  ['legacy JSON message store', /yas_server_state|messages\s*:\s*\{|writeStore\s*\(/.test(server)],
  ['chat module store', /loadStore\s*\(|saveStore\s*\(/.test(chatModule)],
  ['route-layer state store', /chatState|loadStore\s*\(|saveStore\s*\(/.test(routes + read('models/ChatAdmin.js'))]
].filter(([, present]) => present).map(([name]) => name);
add('Potential competing message stores', stores.length > 1 ? 'RISK' : 'REVIEW',
  stores.length ? stores.join('; ') : 'No known store marker found. Confirm persistence adapter manually.');

const authClosed = /router\.use\s*\(\s*\(req,\s*res\)\s*=>\s*res\.status\s*\(503\)/.test(auth);
add('User authentication availability', authClosed ? 'RISK' : 'REVIEW',
  authClosed ? 'User auth router contains a fail-closed 503 guard; authenticated chat cannot be considered production-ready until secure auth is wired.' :
    'Inspect session validation, identity binding and authorization on every chat endpoint.');

const defaultAdminKey = /ADMIN_KEY\s*\|\|\s*['"`][^'"`]+['"`]/.test(admin);
add('Chat admin default credential', defaultAdminKey ? 'RISK' : 'REVIEW',
  defaultAdminKey ? 'A fallback admin secret is hard-coded; remove fallback and fail closed when the environment secret is absent.' :
    'Verify admin secrets are mandatory, rotated and never exposed to clients.');

const hasChatMarkup = /id=["']chatSection["']|id=["']yaschat-live-panel["']/.test(html + live + ui);
add('Chat UI source markers', hasChatMarkup ? 'FOUND' : 'REVIEW',
  hasChatMarkup ? 'Chat UI markup or mount point exists; verify browser behavior and accessibility separately.' : 'No expected Chat UI marker found.');

console.log('\nSUPER STUDIO — CHAT STEP 1 READ-ONLY AUDIT');
console.log('Repository: aasandasmahant/super-studio-app');
console.log('Branch: chat/step-1-unified-architecture');
console.log('No files or application data were changed by this audit.\n');
for (const item of checks) {
  console.log(`[${item.status.padEnd(7)}] ${item.name}\n         ${item.detail}`);
}
const counts = checks.reduce((acc, item) => {
  acc[item.status] = (acc[item.status] || 0) + 1;
  return acc;
}, {});
console.log('\nSUMMARY ' + Object.entries(counts).map(([key, value]) => `${key}=${value}`).join(' '));
console.log('NOTE: Static source inspection only. It does not replace live HTTP, multi-user, security or load tests.');
