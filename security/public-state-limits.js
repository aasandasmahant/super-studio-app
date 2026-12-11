'use strict';

const ALLOWED_ROOMS = Object.freeze([
  'General Community',
  'Deals & Referrals',
  'Creator Support'
]);
const MAX_MESSAGE_CHARS = 2000;
const MAX_MESSAGES_PER_ROOM = 100;
const MAX_BOOKMARKS = 100;

function normalizeRoom(value) {
  return typeof value === 'string' && ALLOWED_ROOMS.includes(value) ? value : null;
}

function normalizeMessage(value) {
  if (typeof value !== 'string') return null;
  const text = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (!text || text.length > MAX_MESSAGE_CHARS) return null;
  return text;
}

function escapeHtml(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function sanitizePublicState(input, defaults, productIds) {
  const source = input && typeof input === 'object' ? input : {};
  const allowedProducts = productIds instanceof Set ? productIds : new Set(productIds || []);
  const bookmarks = Array.isArray(source.bookmarks)
    ? [...new Set(source.bookmarks.filter(id => typeof id === 'string' && allowedProducts.has(id)))].slice(0, MAX_BOOKMARKS)
    : [];
  const room = normalizeRoom(source.room) || defaults.room;
  const messages = {};
  const sourceMessages = source.messages && typeof source.messages === 'object' && !Array.isArray(source.messages)
    ? source.messages : {};
  for (const allowedRoom of ALLOWED_ROOMS) {
    const items = Array.isArray(sourceMessages[allowedRoom]) ? sourceMessages[allowedRoom] : (defaults.messages[allowedRoom] || []);
    messages[allowedRoom] = items
      .filter(item => typeof item === 'string')
      .slice(-MAX_MESSAGES_PER_ROOM)
      .map(item => item.replace(/<[^>]*>/g, '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').slice(0, MAX_MESSAGE_CHARS));
  }
  return { bookmarks, room, messages };
}

function appendBoundedMessage(state, room, message) {
  if (!Array.isArray(state.messages[room])) state.messages[room] = [];
  state.messages[room].push(message);
  if (state.messages[room].length > MAX_MESSAGES_PER_ROOM) {
    state.messages[room] = state.messages[room].slice(-MAX_MESSAGES_PER_ROOM);
  }
}

function toClientState(state) {
  const messages = {};
  for (const room of ALLOWED_ROOMS) {
    messages[room] = (state.messages[room] || []).map(escapeHtml);
  }
  return { bookmarks: state.bookmarks.slice(), room: state.room, messages };
}

module.exports = {
  ALLOWED_ROOMS, MAX_MESSAGE_CHARS, MAX_MESSAGES_PER_ROOM, MAX_BOOKMARKS,
  normalizeRoom, normalizeMessage, sanitizePublicState, appendBoundedMessage,
  escapeHtml, toClientState
};
