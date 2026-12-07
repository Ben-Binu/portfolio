// Nook waitlist API: Node.js + SQLite, no framework, no dependencies.
// Run:  ADMIN_TOKEN=change-me node server.js     (Node 22.13+; add DEMO=1 for seeded demo data)
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const NookCore = require('../core.js');

const PORT = Number(process.env.PORT || 8787);
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const DEMO = process.env.DEMO === '1';
const db = new DatabaseSync(process.env.DB_PATH || path.join(__dirname, 'nook.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY, seq INTEGER NOT NULL, email TEXT NOT NULL UNIQUE, name TEXT,
    code TEXT NOT NULL UNIQUE, ref TEXT, referrals INTEGER NOT NULL DEFAULT 0,
    joined_at INTEGER NOT NULL, invited INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS users_ref ON users(ref);
`);

const upsert = db.prepare(`
  INSERT INTO users (id, seq, email, name, code, ref, referrals, joined_at, invited)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET referrals = excluded.referrals, invited = excluded.invited`);

function load() {
  const rows = db.prepare('SELECT * FROM users ORDER BY seq').all();
  if (!rows.length) return null;
  return {
    seq: rows[rows.length - 1].seq,
    users: rows.map(r => ({ id: r.id, seq: r.seq, email: r.email, name: r.name, code: r.code, ref: r.ref,
      referrals: r.referrals, joinedAt: r.joined_at, invited: !!r.invited }))
  };
}
function save(state) {
  db.exec('BEGIN');
  try {
    for (const u of state.users) {
      upsert.run(u.id, u.seq, u.email, u.name, u.code, u.ref, u.referrals, u.joinedAt, u.invited ? 1 : 0);
    }
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}

const api = NookCore.create({ load, save, demo: DEMO });

// Simple fixed-window rate limit for sign-ups: 10 per minute per IP.
const hits = new Map();
function limited(ip) {
  const now = Date.now(), w = hits.get(ip) || { start: now, n: 0 };
  if (now - w.start > 60000) { w.start = now; w.n = 0; }
  w.n += 1; hits.set(ip, w);
  return w.n > 10;
}
const ADMIN_ONLY = new Set(['/api/invite', '/api/export.csv']);

function send(res, status, body, type) {
  res.writeHead(status, { 'Content-Type': type || 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': process.env.CORS_ORIGIN || '*' });
  res.end(type ? body : JSON.stringify(body));
}

async function route(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (!url.pathname.startsWith('/api/')) {          // serve the frontend from ../
    const file = path.join(__dirname, '..', url.pathname === '/' ? 'index.html' : url.pathname);
    if (!file.startsWith(path.join(__dirname, '..')) || !fs.existsSync(file)) return send(res, 404, { error: 'Not found' });
    const ext = path.extname(file);
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
    return send(res, 200, fs.readFileSync(file), types[ext] || 'application/octet-stream');
  }
  if (ADMIN_ONLY.has(url.pathname) && (!ADMIN_TOKEN || req.headers.authorization !== 'Bearer ' + ADMIN_TOKEN)) {
    return send(res, 401, { error: 'Admin token required.' });
  }
  if (url.pathname === '/api/join' && limited(req.socket.remoteAddress)) {
    return send(res, 429, { error: 'Too many sign-ups from this address. Try again in a minute.' });
  }
  let body = {};
  if (req.method === 'POST') {
    let raw = '';
    for await (const chunk of req) { raw += chunk; if (raw.length > 10000) return send(res, 413, { error: 'Request too large.' }); }
    try { body = raw ? JSON.parse(raw) : {}; } catch { return send(res, 400, { error: 'Send JSON.' }); }
  }
  const out = await api.handle(req.method, url.pathname, body, Object.fromEntries(url.searchParams));
  if (out.csv) return send(res, 200, out.csv, 'text/csv; charset=utf-8');
  send(res, out.status, out.body);
}

if (require.main === module) {
  http.createServer((req, res) => route(req, res).catch(e => { console.error(e); send(res, 500, { error: 'Server error.' }); }))
    .listen(PORT, () => console.log(`Nook API on http://localhost:${PORT}${DEMO ? ' (demo data)' : ''}`));
}
module.exports = { route };
