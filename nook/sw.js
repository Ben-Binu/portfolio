// Demo backend: the same Nook API as server/server.js, running in a service worker
// so the live site works on static hosting. Data is kept in this browser (IndexedDB).
importScripts('core.js');

var DB = 'nook-demo', STORE = 'kv', KEY = 'state-v1';
function idb() {
  return new Promise(function (res, rej) {
    var q = indexedDB.open(DB, 1);
    q.onupgradeneeded = function () { q.result.createObjectStore(STORE); };
    q.onsuccess = function () { res(q.result); };
    q.onerror = function () { rej(q.error); };
  });
}
function kv(mode, fn) {
  return idb().then(function (db) {
    return new Promise(function (res, rej) {
      var tx = db.transaction(STORE, mode), r = fn(tx.objectStore(STORE));
      tx.oncomplete = function () { res(r && r.result); };
      tx.onerror = function () { rej(tx.error); };
    });
  });
}
var api = NookCore.create({
  demo: true,
  load: function () { return kv('readonly', function (s) { return s.get(KEY); }); },
  save: function (state) { return kv('readwrite', function (s) { s.put(state, KEY); }); }
});
var queue = Promise.resolve();   // one request at a time keeps the line consistent

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  var i = url.pathname.indexOf('/api/');
  if (url.origin !== location.origin || i < 0) return;
  var path = url.pathname.slice(i);
  e.respondWith(queue = queue.catch(function () {}).then(function () {
    return (e.request.method === 'POST' ? e.request.clone().json().catch(function () { return {}; }) : Promise.resolve({}))
      .then(function (body) {
        return api.handle(e.request.method, path, body, Object.fromEntries(url.searchParams));
      })
      .then(function (out) {
        if (out.csv) return new Response(out.csv, { headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="nook-waitlist.csv"' } });
        return new Response(JSON.stringify(out.body), { status: out.status, headers: { 'Content-Type': 'application/json' } });
      });
  }));
});
