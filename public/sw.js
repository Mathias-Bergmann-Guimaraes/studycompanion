// Serves the copy of the site saved on this device (public/js/offline.js saves and refreshes it)
// when there is no connection. It's only registered once a member saves the site for offline use.
//
// - The page, its scripts and styles come from the network first, so a new version of the site
//   shows up straight away. Only if that fails (or takes longer than NETWORK_WAIT) does the saved
//   copy answer, and every good answer from the network refreshes it.
// - Fonts, KaTeX, icons and exam PDFs rarely change: the saved copy answers them straight away.
// - Logins, progress, votes and usage always go to the network. progress.js, the account's
//   progress, is never saved: offline it says so instead, and app.js then keeps the progress in
//   this browser until the next visit with a connection.
// - Only files the server marked as the site's own (X-Site-File) are kept, never the login page.

const CACHE = "site-offline"; // offline.js has the same name
const NETWORK_WAIT = 4000;
const LIVE = /^\/(access\/|progress$|votes$|usage$|offline-files\.json$|transcripts\/|sw\.js$)/;
const STILL = /^\/(fonts|vendor|icons)\/|\.(pdf|woff2|png)$/;

// After the network has just failed, files come from the saved copy without waiting for it again.
let failedAt = 0;
const FAILED_FOR = 30000;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // offline.js saving or refreshing the copy wants the server's file, not the saved one.
  if (url.origin !== location.origin || LIVE.test(url.pathname) || req.headers.get("X-Offline-Save")) return;
  if (url.pathname === "/progress.js") return e.respondWith(progressScript(req));
  const key = url.pathname === "/index.html" ? "/" : url.pathname;
  e.respondWith(STILL.test(key) ? savedFirst(req, key) : networkFirst(req, key, req.mode === "navigate"));
});

const isSiteFile = (res) => res.ok && res.headers.get("X-Site-File") === "1";

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then((v) => { clearTimeout(t); resolve(v); }, (err) => { clearTimeout(t); reject(err); });
  });
}

async function networkFirst(req, key, page) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(key);
  if (!saved) return fetch(req); // not part of the saved copy: as if there were no service worker
  if (!page && Date.now() - failedAt < FAILED_FOR) return saved;
  try {
    const res = await withTimeout(fetch(req), NETWORK_WAIT);
    // The login page (signed out) or an error goes to the page as it is, and the copy stays.
    if (isSiteFile(res)) cache.put(key, res.clone());
    failedAt = 0;
    return res;
  } catch {
    failedAt = Date.now();
    return saved;
  }
}

async function savedFirst(req, key) {
  const saved = await (await caches.open(CACHE)).match(key);
  return saved || fetch(req);
}

async function progressScript(req) {
  try {
    return await withTimeout(fetch(req), NETWORK_WAIT);
  } catch {
    return new Response("window.SERVER_PROGRESS_OFFLINE = true;\n", {
      headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
}
