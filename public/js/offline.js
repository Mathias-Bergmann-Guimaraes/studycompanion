// Offline use: a member can save the whole site on this device (a tablet for a trip, a flight) and
// use it with no connection. The copy lives in the browser's cache storage ("site-offline"), and
// public/sw.js, registered when the copy is first saved, answers from it when the network can't.
//
// - The card at the end of the course picker's side column saves, updates and removes the copy.
//   The old exam PDFs are optional, as they are most of the size.
// - Each visit with a connection fetches the server's file list (/offline-files.json, every file
//   in public/ with its size and last change) and refreshes only what changed, so the copy keeps
//   up with the site.
// - Progress made offline stays in this browser and is sent on the next visit with a connection
//   (app.js: progress.offline, "offlineChanged").
// - Logging out removes the copy (app.js calls forgetOffline).
//
// On an iPhone or iPad, a site added to the Home Screen keeps its own storage, apart from Safari's
// (and Safari may clear a site's storage after a few weeks unused, an app on the Home Screen not):
// so the card says to save from the Home Screen app.

const OFFLINE_CACHE = "site-offline"; // sw.js has the same name
const OFFLINE_WORKERS = 4;
// { at, pdfs, complete, files: { [path]: "size:changed" } }, in this browser only.
const OFFLINE_KEY = "offlineCopy";

// `quiet`: the refresh on each visit, which the card doesn't show.
const offline = { busy: false, quiet: false, done: 0, total: 0, error: "", list: null };

// Needs the site's server (not a file opened from disk) and a secure page (https or localhost).
const offlinePossible = () =>
  "serviceWorker" in navigator && "caches" in window && window.isSecureContext && (progress.sync || progress.offline);

const offlineStamp = (f) => `${f.size}:${f.changed}`;
const offlineKey = (path) => (path === "/index.html" ? "/" : path);
const offlineWanted = (f, pdfs) => f.path !== "/sw.js" && (pdfs || !f.path.endsWith(".pdf"));
const mb = (bytes) => `${Math.max(1, Math.round(bytes / 1e6))} MB`;
const isApple = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

async function offlineList() {
  if (offline.list) return offline.list;
  const r = await fetch("/offline-files.json", { cache: "no-store" });
  if (!r.ok) throw new Error(r.status === 403 ? "You're signed out. Log in again, then save." : "The server didn't answer. Try again in a moment.");
  return (offline.list = await r.json());
}

// Saves what's missing or changed and drops what the site no longer has (or the PDFs, if they're
// no longer wanted). Files are kept as they come in, so an interrupted save carries on next time.
async function saveOffline(pdfs, { quiet = false } = {}) {
  if (offline.busy || !offlinePossible()) return;
  Object.assign(offline, { busy: true, quiet, done: 0, total: 0, error: "" });
  drawOfflineCard();
  try {
    await navigator.serviceWorker.register("/sw.js");
    // Asks the browser not to clear the copy when space runs low (granted or not, it still works).
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    offline.list = null;
    const want = (await offlineList()).filter((f) => offlineWanted(f, pdfs));
    const old = store.get(OFFLINE_KEY, null);
    const files = old && old.pdfs === pdfs ? { ...old.files } : old ? Object.fromEntries(Object.entries(old.files).filter(([p]) => pdfs || !p.endsWith(".pdf"))) : {};
    const cache = await caches.open(OFFLINE_CACHE);
    // A full save also checks that every file is really there (the browser may have cleared some).
    const have = new Set(quiet ? [] : (await cache.keys()).map((r) => new URL(r.url).pathname));
    const todo = want.filter((f) => files[f.path] !== offlineStamp(f) || (!quiet && !have.has(offlineKey(f.path))));
    offline.total = todo.length;
    // A copy that was complete stays usable while it's refreshed, file by file.
    const wasComplete = !!old && old.complete && old.pdfs === pdfs;
    const keep = (complete) => store.set(OFFLINE_KEY, { at: new Date().toISOString(), pdfs, complete, files });
    keep(wasComplete);
    let next = 0;
    let failed = null;
    const worker = async () => {
      while (next < todo.length && !failed) {
        const f = todo[next++];
        try {
          // The header has sw.js let this one through to the network, not answer from the copy.
          const res = await fetch(f.path, { cache: "no-cache", headers: { "X-Offline-Save": "1" } });
          if (!res.ok || res.headers.get("X-Site-File") !== "1") {
            throw new Error(res.status === 403 || res.ok ? "You're signed out. Log in again, then save." : `The server couldn't send ${f.path}.`);
          }
          await cache.put(offlineKey(f.path), res);
          files[f.path] = offlineStamp(f);
          offline.done++;
          if (offline.done % 10 === 0) keep(wasComplete);
          if (!quiet) drawOfflineProgress();
        } catch (err) {
          failed = err instanceof TypeError ? new Error("The connection dropped. Save again to carry on where it stopped.") : err;
          if (err.name === "QuotaExceededError") failed = new Error("This device ran out of space. Free some up, or save without the exam PDFs.");
        }
      }
    };
    await Promise.all(Array.from({ length: OFFLINE_WORKERS }, worker));
    if (failed) throw failed;
    // Whatever the copy holds that's no longer wanted goes.
    const wanted = new Set(want.map((f) => offlineKey(f.path)));
    for (const req of await cache.keys()) if (!wanted.has(new URL(req.url).pathname)) await cache.delete(req);
    for (const p of Object.keys(files)) if (!wanted.has(offlineKey(p))) delete files[p];
    keep(true);
    if (!quiet) track("offline.save");
  } catch (err) {
    offline.error = err.message || "Saving didn't work. Try again.";
  } finally {
    offline.busy = false;
    drawOfflineCard();
  }
}

// Removes the copy and stops the service worker, so the site works as before.
async function forgetOffline() {
  try {
    if ("serviceWorker" in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    if ("caches" in window) await caches.delete(OFFLINE_CACHE);
  } catch { /* nothing saved, or storage unavailable */ }
  store.del(OFFLINE_KEY);
}

/* ---------------------------------------------------------------- The card */

function offlineSizes() {
  if (!offline.list) return null;
  const all = offline.list.filter((f) => offlineWanted(f, true));
  const pdf = all.filter((f) => f.path.endsWith(".pdf")).reduce((n, f) => n + f.size, 0);
  return { site: all.reduce((n, f) => n + f.size, 0) - pdf, pdf };
}

function offlineCardHTML() {
  if (!offlinePossible()) return "";
  return `<div class="card cw offline-card" id="offlineCard">${offlineCardInner()}</div>`;
}

function offlineCardInner() {
  const copy = store.get(OFFLINE_KEY, null);
  const sizes = offlineSizes();
  const pdfs = copy ? copy.pdfs : store.get("offlinePdfs", true);
  const pdfLabel = `Old exam PDFs too${sizes && sizes.pdf ? ` (+${mb(sizes.pdf)})` : ""}`;
  const cap = `<h2 class="cw-cap">Offline</h2>`;
  if (offline.busy && !offline.quiet) {
    return `${cap}<p><b>Saving the site on this device…</b></p>
      <span class="lmastery-bar course-bar"><span id="offlineBar" style="width:${offline.total ? (offline.done / offline.total) * 100 : 0}%"></span></span>
      <p class="small muted" id="offlineCount">${offline.total ? `${offline.done} of ${offline.total} files` : "Checking which files are needed…"}</p>
      <p class="small muted">Keep this page open until it's done.</p>`;
  }
  const error = offline.error ? `<p class="small offline-error" role="alert">${offline.error}</p>` : "";
  const pdfBox = `<label class="offline-pdfs small"><input type="checkbox" data-offline="pdfs" ${pdfs ? "checked" : ""}> ${pdfLabel}</label>`;
  const where = isApple() && !isStandalone()
    ? `<p class="small offline-tip">On an iPad or iPhone, add the site to the Home Screen first (Share → Add to Home Screen), open it from there, log in and save there: the Home Screen app keeps its own copy, and Safari may clear this one.</p>`
    : `<p class="small muted">With no connection, open the site as usual in this browser${isStandalone() ? " or from its icon" : ", or install it as an app from the browser's menu"}.</p>`;
  if (copy && copy.complete) {
    const at = new Date(copy.at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    const size = sizes ? mb(sizes.site + (copy.pdfs ? sizes.pdf : 0)) : "";
    return `${cap}<p><b>✓ Saved on this device</b></p>
      <p class="small muted">Updated ${at}${size ? ` · ${size}` : ""} · ${copy.pdfs ? "with" : "without"} the old exam PDFs. It updates itself whenever you open the site with a connection.</p>
      ${progress.offline ? `<p class="small">You're offline: your progress is kept on this device and goes to your account the next time you open the site with a connection.</p>` : ""}
      ${error}${progress.offline ? "" : pdfBox}
      <div class="offline-actions">
        ${progress.offline ? "" : `<button class="btn" type="button" data-offline="save">Update now</button>`}
        <button class="btn" type="button" data-offline="forget">Remove copy</button>
      </div>`;
  }
  if (progress.offline) return `${cap}<p class="small muted">You're offline, and the copy on this device isn't complete. Save it again once you have a connection.</p>`;
  return `${cap}<p><b>Use the site with no connection</b></p>
    <p class="small muted">Saves every course on this device${sizes ? ` (${mb(sizes.site)})` : ""}, for a trip or anywhere without signal. Progress you make offline goes to your account once you're back online. Videos, songs and podcasts still need a connection.</p>
    ${copy ? `<p class="small">Saving stopped before the end. Save again to carry on.</p>` : ""}
    ${error}${pdfBox}${where}
    <div class="offline-actions"><button class="btn primary" type="button" data-offline="save">${copy ? "Carry on saving" : "Save on this device"}</button></div>`;
}

function drawOfflineCard() {
  const card = $("#offlineCard");
  if (card) card.innerHTML = offlineCardInner();
}

// While saving, only the bar and the count change (redrawing the card would steal focus).
function drawOfflineProgress() {
  const bar = $("#offlineBar");
  const count = $("#offlineCount");
  if (!bar || !count) return drawOfflineCard();
  bar.style.width = `${(offline.done / offline.total) * 100}%`;
  count.textContent = `${offline.done} of ${offline.total} files`;
}

function wireOfflineCard() {
  const card = $("#offlineCard");
  if (!card) return;
  card.onclick = async (e) => {
    const b = e.target.closest("button[data-offline]");
    if (!b || offline.busy) return;
    const pdfs = !!($('[data-offline="pdfs"]', card) || {}).checked;
    if (b.dataset.offline === "save") saveOffline(pdfs);
    if (b.dataset.offline === "forget") {
      if (!confirm("Remove the copy of the site from this device? Your progress stays in your account.")) return;
      await forgetOffline();
      offline.error = "";
      drawOfflineCard();
    }
  };
  card.onchange = (e) => {
    if (e.target.dataset.offline !== "pdfs") return;
    store.set("offlinePdfs", e.target.checked);
    // A saved copy follows the box straight away: the PDFs are fetched or dropped.
    const copy = store.get(OFFLINE_KEY, null);
    if (copy && copy.complete) saveOffline(e.target.checked);
  };
  // The sizes come from the server's file list, fetched once the card is shown.
  if (!offline.list && progress.sync) offlineList().then(drawOfflineCard, () => {});
}

/* ---------------------------------------------------------------- On every visit */

// Offline: a note in the top bar, which offers to reload once the connection is back (that sends
// the progress made meanwhile).
// (The browser's onLine can be true while the server is out of reach, so only the "online" event,
// a connection coming back, offers it.)
function drawOfflineBadge(e) {
  if (!progress.offline) return;
  const box = $("#account");
  box.innerHTML = e && e.type === "online"
    ? `<button class="account-btn" type="button" id="offlineReload" title="Reload to send the progress you made offline">Back online · sync</button>`
    : `<span class="offline-badge" title="Your progress is kept on this device until you're back online">Offline</span>`;
  const b = $("#offlineReload");
  if (b) b.onclick = () => location.reload();
}

addEventListener("online", drawOfflineBadge);
addEventListener("offline", drawOfflineBadge);

document.addEventListener("DOMContentLoaded", () => {
  drawOfflineBadge();
  const copy = store.get(OFFLINE_KEY, null);
  if (!copy || !copy.complete || !progress.sync || !offlinePossible()) return;
  // With a connection: refresh the copy quietly once the page has settled. A copy the browser
  // cleared meanwhile (no saved page any more) is forgotten, so the card offers to save it again.
  setTimeout(async () => {
    const page = await caches.open(OFFLINE_CACHE).then((c) => c.match("/")).catch(() => null);
    if (!page) {
      await forgetOffline();
      return drawOfflineCard();
    }
    saveOffline(copy.pdfs, { quiet: true });
  }, 5000);
});
