// Run: node --test     (from this folder)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const NookCore = require('../core.js');

function memory(opts = {}) {
  let saved = null;
  let t = 1_800_000_000_000;
  const api = NookCore.create({ load: async () => saved, save: async s => { saved = JSON.parse(JSON.stringify(s)); },
    now: () => (t += 1000), ...opts });
  return api;
}

test('joining puts you at the back of the line', async () => {
  const api = memory();
  const a = await api.handle('POST', '/api/join', { email: 'ana@example.com' });
  const b = await api.handle('POST', '/api/join', { email: 'ben@example.com' });
  assert.equal(a.body.user.position, 1);
  assert.equal(b.body.user.position, 2);
  assert.equal(b.body.user.total, 2);
});

test('the same email gets the same spot back', async () => {
  const api = memory();
  const first = await api.handle('POST', '/api/join', { email: 'Ana@Example.com ' });
  const again = await api.handle('POST', '/api/join', { email: 'ana@example.com' });
  assert.equal(again.body.returning, true);
  assert.equal(again.body.user.code, first.body.user.code);
});

test('bad emails are rejected with a helpful message', async () => {
  const api = memory();
  const r = await api.handle('POST', '/api/join', { email: 'not-an-email' });
  assert.equal(r.status, 400);
  assert.match(r.body.error, /typos/);
});

test('each friend who joins moves the referrer up by the boost', async () => {
  const api = memory();
  for (let i = 0; i < 60; i++) await api.handle('POST', '/api/join', { email: `p${i}@example.com` });
  const me = (await api.handle('POST', '/api/join', { email: 'me@example.com' })).body.user;
  assert.equal(me.position, 61);
  await api.handle('POST', '/api/join', { email: 'friend@example.com', ref: me.code });
  const after = (await api.handle('GET', '/api/me', null, { code: me.code })).body.user;
  assert.equal(after.referrals, 1);
  assert.equal(after.position, 61 - NookCore.BOOST);
});

test('you cannot refer yourself', async () => {
  const api = memory();
  const me = (await api.handle('POST', '/api/join', { email: 'me@example.com' })).body.user;
  await api.handle('POST', '/api/join', { email: 'me@example.com', ref: me.code });
  const after = (await api.handle('GET', '/api/me', null, { code: me.code })).body.user;
  assert.equal(after.referrals, 0);
});

test('invite marks the front of the line and export lists everyone', async () => {
  const api = memory();
  for (let i = 0; i < 5; i++) await api.handle('POST', '/api/join', { email: `p${i}@example.com` });
  const inv = await api.handle('POST', '/api/invite', { count: 2 });
  assert.equal(inv.body.invited, 2);
  const csv = (await api.handle('GET', '/api/export.csv')).csv.split('\n');
  assert.equal(csv[0], 'position,email,referrals,referred_by,joined_at,invited');
  assert.equal(csv.length, 6);
  assert.match(csv[1], /,true$/);
  const last = (await api.handle('POST', '/api/join', { email: 'p4@example.com' })).body.user;
  assert.equal(last.position, 3);   // two people ahead were invited, so the line moved up
});

test('demo actions are off unless demo mode is on', async () => {
  const api = memory();
  const me = (await api.handle('POST', '/api/join', { email: 'me@example.com' })).body.user;
  const r = await api.handle('POST', '/api/demo/friend', { code: me.code });
  assert.equal(r.status, 403);
});

test('demo mode seeds a realistic list', async () => {
  const api = memory({ demo: true });
  const s = (await api.handle('GET', '/api/stats')).body;
  assert.equal(s.total, 1240);
  assert.equal(s.days.length, 14);
  assert.ok(s.top[0].referrals > s.top[4].referrals);
});
