/*
 * Nook waitlist core: one set of rules shared by the Node server (server/server.js)
 * and the in-browser demo API (sw.js). Pure logic, no I/O: storage is passed in.
 *
 *   const api = NookCore.create({ load, save, now, demo })
 *   const res = await api.handle('POST', '/api/join', { email, ref })
 *   -> { status: 200, body: { ... } }
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NookCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var BOOST = 25;            // spots you move up for each friend who joins
  var DAY = 86400000;
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function code(seed) {      // short, URL-safe referral code
    var h = 2166136261;
    for (var i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36).slice(0, 6).padStart(6, '0');
  }
  function mask(email) {
    var p = email.split('@');
    return p[0].charAt(0) + '***@' + p[1];
  }
  function displayName(u) {
    if (u.name) return u.name;
    var local = u.email.split('@')[0].replace(/[._\d-]+/g, ' ').trim();
    return local ? local.charAt(0).toUpperCase() + local.slice(1, 12) : 'Someone';
  }

  // Lower score = closer to the front. Every referral jumps you exactly BOOST places
  // (the half point wins the tie with whoever already held that spot).
  function score(u) { return u.seq - u.referrals * BOOST - (u.referrals ? 0.5 : 0); }
  function ranked(state) {
    return state.users.slice().sort(function (a, b) {
      return score(a) - score(b) || a.seq - b.seq;
    });
  }
  // Your spot counts only people still waiting: invited people have left the line.
  function waiting(state) { return ranked(state).filter(function (u) { return !u.invited; }); }
  function positionOf(state, user) {
    if (user.invited) return 0;
    var list = waiting(state);
    for (var i = 0; i < list.length; i++) if (list[i].id === user.id) return i + 1;
    return list.length;
  }
  function publicUser(state, u) {
    return { code: u.code, email: mask(u.email), name: displayName(u), referrals: u.referrals,
      position: positionOf(state, u), total: waiting(state).length, invited: !!u.invited, boost: BOOST };
  }

  function addUser(state, email, ref, at, name) {
    var u = { id: state.seq + 1, seq: state.seq + 1, email: email, name: name || null,
      code: code(email + ':' + state.seq), ref: null, referrals: 0, joinedAt: at, invited: false };
    var referrer = ref && state.users.find(function (x) { return x.code === ref; });
    if (referrer && referrer.email !== email) { u.ref = referrer.code; referrer.referrals += 1; }
    state.seq += 1;
    state.users.push(u);
    return u;
  }

  // Deterministic demo data so the page and the dashboard have something to show.
  function seed(state, now, count) {
    var names = ['Priya S.', 'Marco L.', 'Aisha K.', 'Tom W.', 'Yuki T.', 'Lena M.', 'Omar F.', 'Sofia R.',
      'Jonas B.', 'Mei C.', 'Arjun P.', 'Clara D.', 'Diego A.', 'Nora H.', 'Felix G.', 'Ines V.'];
    var r = 1234567;
    var rand = function () { r = (Math.imul(r, 1103515245) + 12345) >>> 0; return r / 4294967296; };
    var start = now - 14 * DAY;
    for (var i = 0; i < count; i++) {
      // more people join each day as word spreads
      var t = start + Math.pow(i / count, 0.72) * 14 * DAY + rand() * 3600000;
      var n = i < names.length ? names[i] : null;
      var ref = null;
      if (i > 20 && rand() < 0.38) {               // about a third arrive through a friend's link
        var pick = Math.floor(Math.pow(rand(), 3.2) * Math.min(i, 400));
        ref = state.users[pick].code;
      }
      addUser(state, 'demo' + i + '@example.com', ref, Math.min(t, now - 60000), n);
    }
  }

  function stats(state, now) {
    var days = [];
    var today0 = new Date(now); today0.setHours(0, 0, 0, 0);
    for (var d = 13; d >= 0; d--) days.push({ day: today0.getTime() - d * DAY, count: 0 });
    var referred = 0;
    state.users.forEach(function (u) {
      if (u.ref) referred++;
      for (var k = days.length - 1; k >= 0; k--) if (u.joinedAt >= days[k].day) { days[k].count++; break; }
    });
    var top = state.users.slice().sort(function (a, b) { return b.referrals - a.referrals; }).slice(0, 5);
    var latest = state.users.slice(-6).reverse();
    return {
      total: state.users.length,
      waiting: state.users.filter(function (u) { return !u.invited; }).length,
      today: days[days.length - 1].count,
      days: days,
      referredShare: state.users.length ? referred / state.users.length : 0,
      kFactor: state.users.length ? referred / (state.users.length - referred || 1) : 0,
      invited: state.users.filter(function (u) { return u.invited; }).length,
      top: top.map(function (u) { return { name: displayName(u), referrals: u.referrals }; }),
      latest: latest.map(function (u) { return { email: mask(u.email), via: !!u.ref, joinedAt: u.joinedAt }; })
    };
  }

  function create(opts) {
    var now = opts.now || function () { return Date.now(); };
    var state = null;
    function ok(body) { return { status: 200, body: body }; }
    function fail(status, msg) { return { status: status, body: { error: msg } }; }
    async function ready() {
      if (state) return state;
      state = (await opts.load()) || null;
      if (!state || !state.users) {
        state = { seq: 0, users: [] };
        if (opts.demo) seed(state, now(), 1240);
        await opts.save(state);
      }
      return state;
    }

    async function handle(method, path, body, query) {
      var s = await ready();
      body = body || {}; query = query || {};
      var find = function (c) { return s.users.find(function (u) { return u.code === c; }); };

      if (method === 'POST' && path === '/api/join') {
        var email = String(body.email || '').trim().toLowerCase();
        if (!EMAIL.test(email) || email.length > 200) return fail(400, 'That email doesn\'t look right. Check for typos and try again.');
        var existing = s.users.find(function (u) { return u.email === email; });
        if (existing) return ok({ user: publicUser(s, existing), returning: true });
        var u = addUser(s, email, String(body.ref || '').slice(0, 12), now(), null);
        await opts.save(s);
        return ok({ user: publicUser(s, u), returning: false });
      }
      if (method === 'GET' && path === '/api/me') {
        var me = find(query.code);
        return me ? ok({ user: publicUser(s, me) }) : fail(404, 'We couldn\'t find that spot in line.');
      }
      if (method === 'GET' && path === '/api/leaderboard') {
        return ok({ top: stats(s, now()).top, boost: BOOST });
      }
      if (method === 'GET' && path === '/api/stats') {
        return ok(stats(s, now()));
      }
      if (method === 'POST' && path === '/api/invite') {
        var n = Math.max(1, Math.min(500, parseInt(body.count, 10) || 50));
        var picked = waiting(s).slice(0, n);
        picked.forEach(function (u) { u.invited = true; });
        await opts.save(s);
        return ok({ invited: picked.length, emails: picked.map(function (u) { return mask(u.email); }) });
      }
      if (method === 'GET' && path === '/api/export.csv') {
        var rows = [['position', 'email', 'referrals', 'referred_by', 'joined_at', 'invited']];
        ranked(s).forEach(function (u, i) {
          rows.push([i + 1, u.email, u.referrals, u.ref || '', new Date(u.joinedAt).toISOString(), u.invited]);
        });
        return { status: 200, csv: rows.map(function (r) { return r.join(','); }).join('\n') };
      }
      if (method === 'POST' && path === '/api/demo/friend') {
        if (!opts.demo) return fail(403, 'Demo actions are turned off on this server.');
        var who = find(body.code);
        if (!who) return fail(404, 'We couldn\'t find that spot in line.');
        var f = addUser(s, 'friend' + s.seq + '@example.com', who.code, now(), null);
        await opts.save(s);
        return ok({ user: publicUser(s, who), friend: mask(f.email) });
      }
      return fail(404, 'No such endpoint.');
    }
    return { handle: handle, BOOST: BOOST };
  }

  return { create: create, BOOST: BOOST, _code: code, _mask: mask };
});
