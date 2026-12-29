// Robotics I, chapter 6: Motion Planning — trajectories, configuration space, terms and problem
// classes, planning for mobile robots (Voronoi, visibility graph, cells, A*, potential fields) and for
// manipulators (PRM, DRM, RRT, RRT-Connect, RRT*, constraints, narrow passages).
// Every planner here is really run in the browser, on the same little map (RB_MAP), with a seeded
// random generator so that a slider changes the parameter and not the luck.

/* ---------------------------------------------------------------- Geometry on the map */

// Convex obstacles, corners counter-clockwise, in a square of side RB_MAP.S.
const RB_MAP = {
  S: 8, start: [0.6, 0.6], goal: [7.3, 6.8],
  obs: [
    [[1.2, 1], [3.2, 1.2], [3, 2.8], [1.6, 3]], [[4.4, 2.6], [6.4, 3], [5.6, 5], [4.4, 4.6]],
    [[1.6, 4.6], [3.2, 4.4], [3.4, 6.4], [2, 6.8]], [[5, 0.6], [7, 1], [6.6, 1.8], [5.2, 1.8]],
  ],
};
const rbSide = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
const rbInPoly = (p, poly) => poly.every((a, i) => rbSide(a, poly[(i + 1) % poly.length], p) > 1e-9);
// Does the segment a–b stay out of the inside of a convex polygon? (Running along an edge is allowed.)
function rbSegMisses(a, b, poly) {
  let lo = 0, hi = 1;
  for (let i = 0; i < poly.length; i++) {
    const u = poly[i], v = poly[(i + 1) % poly.length], L = Math.hypot(v[0] - u[0], v[1] - u[1]);
    const da = rbSide(u, v, a) / L - 1e-6, db = rbSide(u, v, b) / L - 1e-6;
    if (da <= 0 && db <= 0) return true;
    if (da < 0) lo = Math.max(lo, da / (da - db)); else if (db < 0) hi = Math.min(hi, da / (da - db));
    if (lo >= hi) return true;
  }
  return false;
}
const rbFree = (p, obs) => !obs.some((o) => rbInPoly(p, o));
const rbSegFree = (a, b, obs) => obs.every((o) => rbSegMisses(a, b, o));
const rbSegDist = (p, a, b) => {
  const d = [b[0] - a[0], b[1] - a[1]], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2)));
  return Math.hypot(p[0] - a[0] - t * d[0], p[1] - a[1] - t * d[1]);
};
const rbLen2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const rbPathLen = (ps) => ps.slice(1).reduce((s, p, i) => s + rbLen2(ps[i], p), 0);
// Small seeded random generator (mulberry32): numbers in [0, 1).
const rbRng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// Shortest path in a graph given as adj[i] = [[j, cost], …]: the vertices from s to g, or null.
function rbDijkstra(adj, s, g) {
  const dist = adj.map(() => Infinity), par = adj.map(() => -1), done = adj.map(() => false);
  dist[s] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < adj.length; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0) return null;
    if (u === g) break;
    done[u] = true;
    for (const [v, c] of adj[u]) if (dist[u] + c < dist[v]) { dist[v] = dist[u] + c; par[v] = u; }
  }
  const out = [];
  for (let v = g; v >= 0; v = par[v]) out.unshift(v);
  return out;
}
// The map as SVG, with whatever is drawn on it.
const rbMapFrame = () => rbFrame(300, 300, [0, RB_MAP.S], [0, RB_MAP.S], { l: 6, r: 6, t: 6, b: 6 });
const rbPts = (P, ps) => ps.map(([x, y]) => `${P.X(x).toFixed(1)},${P.Y(y).toFixed(1)}`).join(" ");
function rbMapSVG(P, inner, label, { obs = RB_MAP.obs, start = RB_MAP.start, goal = RB_MAP.goal, over = "" } = {}) {
  return `<svg class="lw-svg" viewBox="0 0 300 300" role="img" aria-label="${label}"><rect x="6" y="6" width="288" height="288" class="rb-cspace"/>
    ${over}${obs.map((o) => `<polygon points="${rbPts(P, o)}" class="rb-obst"/>`).join("")}${inner}
    ${start ? `<circle cx="${P.X(start[0])}" cy="${P.Y(start[1])}" r="6" class="rb-eef"/><text x="${P.X(start[0]) + 9}" y="${P.Y(start[1]) + 12}" class="rb-jl">start</text>` : ""}
    ${goal ? `<circle cx="${P.X(goal[0])}" cy="${P.Y(goal[1])}" r="6" class="rb-goal"/><text x="${P.X(goal[0]) - 9}" y="${P.Y(goal[1]) - 9}" text-anchor="middle" class="rb-jl">goal</text>` : ""}</svg>`;
}
const rbEdge = (P, a, b, cls = "rb-tree") => `<line x1="${P.X(a[0]).toFixed(1)}" y1="${P.Y(a[1]).toFixed(1)}" x2="${P.X(b[0]).toFixed(1)}" y2="${P.Y(b[1]).toFixed(1)}" class="${cls}"/>`;
const rbRoute = (P, ps) => `<polyline points="${rbPts(P, ps)}" class="rb-route"/>`;

/* ---------------------------------------------------------------- 6.1 Time scaling */

const RB_SCALES = {
  cubic: ["cubic", (u) => [3 * u * u - 2 * u ** 3, 6 * u - 6 * u * u, 6 - 12 * u], "One polynomial of degree 3 meets four conditions: position and velocity at both ends. The acceleration jumps at start and end."],
  ramp: ["ramp", (u) => { const a = 0.25, v = 1 / (1 - a); return u < a ? [(v * u * u) / (2 * a), (v * u) / a, v / a] : u > 1 - a ? [1 - (v * (1 - u) ** 2) / (2 * a), (v * (1 - u)) / a, -v / a] : [v * (u - a / 2), v, 0]; }, "Constant acceleration, constant speed, constant deceleration. The jumps in the acceleration can make the arm vibrate."],
  sin: ["sinusoidal", (u) => [u - Math.sin(2 * Math.PI * u) / (2 * Math.PI), 1 - Math.cos(2 * Math.PI * u), 2 * Math.PI * Math.sin(2 * Math.PI * u)], "The acceleration starts and ends at 0: smoother. With the same maximum acceleration it takes longer."],
};
function rbWTraj(root) {
  const { w, fig, read } = ppW(root, "traj");
  const st = { p: "cubic", T: 3, t: 1.5 };
  const q0 = 15, q1 = 75;
  const draw = () => {
    const inp = $('input[data-k="t"]', w);
    inp.max = st.T; st.t = Math.min(st.t, st.T); inp.value = st.t;
    lenOut(w, "T", `${rbN(st.T, 1)} s`); lenOut(w, "t", `${rbN(st.t, 1)} s`);
    const f = RB_SCALES[st.p][1], at = (t) => { const [s, d, a] = f(t / st.T); return [q0 + 60 * s, (60 * d) / st.T, (60 * a) / st.T ** 2]; };
    const ts = Array.from({ length: 121 }, (_, i) => (i / 120) * st.T), ys = ts.map(at), now = at(st.t);
    const plot = (k, oy, lo, hi, yt, name, cls) => {
      const P = rbFrame(300, 100, [0, st.T], [lo, hi], { l: 38, r: 10, t: 10, b: 8 });
      return `<g transform="translate(0,${oy})">${P.axes({ yt, yl: name })}<path d="${rbCurve(P, ts.map((t, i) => [t, ys[i][k]]))}" class="curve ${cls}"/>
        <line x1="${P.X(st.t)}" y1="10" x2="${P.X(st.t)}" y2="92" class="guide"/><circle cx="${P.X(st.t)}" cy="${P.Y(now[k])}" r="4" class="rb-th"/></g>`;
    };
    const vm = Math.max(...ys.map((y) => y[1])), am = Math.max(...ys.map((y) => Math.abs(y[2])));
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 300 305" role="img" aria-label="Angle, velocity and acceleration over time">
      ${plot(0, 0, 0, 90, [15, 75], "q [°]", "rb-c-a")}${plot(1, 100, 0, vm * 1.15, [Math.round(vm)], "q̇ [°/s]", "rb-c-b")}${plot(2, 200, -am * 1.15, am * 1.15, [-Math.round(am), Math.round(am)], "q̈ [°/s²]", "rb-c-c")}</svg>`;
    read.innerHTML = `${rbVals([["q(t)", `${rbN(now[0], 2)}°`], ["q̇(t)", `${rbN(now[1], 2)} °/s`], ["q̈(t)", `${rbN(now[2], 2)} °/s²`], ["largest speed", `${rbN(vm, 1)} °/s`], ["largest acceleration", `${rbN(am, 1)} °/s²`]])}
      <p class="small">${RB_SCALES[st.p][2]} The <b>path</b> (15° to 75°) is the same every time; only the time scaling $s(t)$ differs.</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 6.2 Workspace and configuration space */

function rbWCspace(root) {
  const { w, fig, read } = ppW(root, "cspace");
  const st = { ox: 1.1, oy: 0.6, a: 60, b: -120 };
  const N = 72; let cells = null, key = "";
  const box = () => { const s = 0.3; return [[st.ox - s, st.oy - s], [st.ox + s, st.oy - s], [st.ox + s, st.oy + s], [st.ox - s, st.oy + s]]; };
  const hit = (a, b, o) => { const p = rbPlanar([rbRad(a), rbRad(b)], [1, 0.8]); return !rbSegMisses(p[0], p[1], o) || !rbSegMisses(p[1], p[2], o); };
  const draw = () => {
    lenOut(w, "ox", rbN(st.ox, 2)); lenOut(w, "oy", rbN(st.oy, 2)); lenOut(w, "a", `${st.a}°`); lenOut(w, "b", `${st.b}°`);
    const o = box(), k = `${st.ox},${st.oy}`, dq = 360 / N;
    if (k !== key) { key = k; cells = Array.from({ length: N }, (_, j) => Array.from({ length: N }, (_, i) => hit(-180 + (i + 0.5) * dq, -180 + (j + 0.5) * dq, o))); }
    const P = rbFrame(220, 220, [-2, 2], [-2, 2], { l: 4, r: 4, t: 4, b: 4 }), C = rbFrame(230, 230, [-180, 180], [-180, 180], { l: 10, r: 6, t: 6, b: 10 });
    const c = C.X(-180 + dq) - C.X(-180);
    let d = "", nHit = 0;
    cells.forEach((row, j) => { for (let i = 0; i < N; i++) { if (!row[i]) continue; let e = i; while (e < N && row[e]) e++; nHit += e - i; d += `M${C.X(-180 + i * dq).toFixed(1)},${C.Y(-180 + j * dq).toFixed(1)}h${(c * (e - i)).toFixed(1)}v${(-c).toFixed(1)}h${(-c * (e - i)).toFixed(1)}Z`; i = e; } });
    const col = hit(st.a, st.b, o);
    fig.innerHTML = `<div class="gk-two rb-even"><svg class="lw-svg" viewBox="0 0 220 220" role="img" aria-label="Workspace with the arm and an obstacle"><rect x="4" y="4" width="212" height="212" class="rb-cspace"/>
        <polygon points="${rbPts(P, o)}" class="rb-obst"/>${rbArmSVG(P, rbPlanar([rbRad(st.a), rbRad(st.b)], [1, 0.8]), { cls: col ? "rb-strain" : "" })}<text x="12" y="20" class="cap">workspace</text></svg>
      <svg class="lw-svg rb-heat" viewBox="0 0 230 230" role="img" aria-label="Configuration space"><rect x="10" y="6" width="214" height="214" class="rb-cspace"/><path d="${d}" class="rb-cobs"/>${C.axes()}
        <text x="220" y="${C.Y(0) - 5}" text-anchor="end" class="ax-t">θ₁</text><text x="${C.X(0) + 5}" y="18" class="ax-t">θ₂</text>
        <circle cx="${C.X(st.a)}" cy="${C.Y(st.b)}" r="6" class="${col ? "rb-hitpt" : "rb-th"}"/></svg></div>`;
    const cs = $(".rb-heat", fig);
    cs.onclick = (e) => {
      const r = cs.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 230, y = ((e.clientY - r.top) / r.height) * 230;
      const cl = (v) => Math.max(-180, Math.min(180, Math.round(v / 5) * 5));
      st.a = cl(-180 + ((x - 10) / 214) * 360); st.b = cl(180 - ((y - 6) / 214) * 360);
      ["a", "b"].forEach((n) => ($(`input[data-k="${n}"]`, w).value = st[n])); draw();
    };
    read.innerHTML = `<p>$q = (${st.a}^\\circ, ${st.b}^\\circ)$ is <b class="${col ? "rb-err-t" : ""}">${col ? "in C<sub>obs</sub> — a collision" : "in C<sub>free</sub>"}</b></p>${rbVals([["share of C that is blocked", `${rbN((100 * nHit) / (N * N), 1)} %`]])}
      <p class="small">The whole arm is <b>one point</b> on the right. A square in the workspace turns into an odd shape in the configuration space. Both axes wrap around: 180° and −180° are the same angle. Click into the right picture.</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 6.4 Three ways to a graph */

function rbVisGraph({ obs, start, goal }) {
  const V = [start, goal, ...obs.flat()], E = [], adj = V.map(() => []);
  for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) if (rbSegFree(V[i], V[j], obs)) { const c = rbLen2(V[i], V[j]); E.push([V[i], V[j]]); adj[i].push([j, c]); adj[j].push([i, c]); }
  const p = rbDijkstra(adj, 0, 1);
  return { E, V, path: p && p.map((i) => V[i]) };
}
function rbQuad({ obs, start, goal, S }, depth) {
  const out = [];
  // 1 occupied, 0 free, −1 mixed: separating axes between the cell and each convex obstacle.
  const kind = (x, y, s) => {
    const c = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
    if (obs.some((o) => c.every((p) => rbInPoly(p, o)))) return 1;
    const apart = (A, B) => A.some((a, i) => B.every((p) => rbSide(a, A[(i + 1) % A.length], p) <= 1e-9));
    return obs.every((o) => apart(c, o) || apart(o, c)) ? 0 : -1;
  };
  const go = (x, y, s, d) => {
    const k = kind(x, y, s);
    if (k >= 0 || d === 0) { out.push({ x, y, s, k }); return; }
    const h = s / 2;
    [[0, 0], [h, 0], [0, h], [h, h]].forEach(([a, b]) => go(x + a, y + b, h, d - 1));
  };
  go(0, 0, S, depth);
  const F = out.filter((c) => c.k === 0), mid = (c) => [c.x + c.s / 2, c.y + c.s / 2], adj = F.map(() => []);
  // Neighbours share a piece of an edge (not just a corner); the way leads over the middle of that piece.
  const door = (a, b) => {
    const x0 = Math.max(a.x, b.x), x1 = Math.min(a.x + a.s, b.x + b.s), y0 = Math.max(a.y, b.y), y1 = Math.min(a.y + a.s, b.y + b.s);
    return (x1 - x0 > 1e-9 && Math.abs(y1 - y0) < 1e-9) || (y1 - y0 > 1e-9 && Math.abs(x1 - x0) < 1e-9) ? [(x0 + x1) / 2, (y0 + y1) / 2] : null;
  };
  for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) { const d = door(F[i], F[j]); if (d) { const c = rbLen2(mid(F[i]), d) + rbLen2(d, mid(F[j])); adj[i].push([j, c]); adj[j].push([i, c]); } }
  const find = (p) => F.findIndex((c) => p[0] >= c.x && p[0] <= c.x + c.s && p[1] >= c.y && p[1] <= c.y + c.s);
  const s = find(start), g = find(goal), p = s >= 0 && g >= 0 ? rbDijkstra(adj, s, g) : null;
  return { cells: out, free: F.length, path: p && [start, ...p.flatMap((v, i) => (i ? [door(F[p[i - 1]], F[v]), ...(i < p.length - 1 ? [mid(F[v])] : [])] : [])), goal] };
}
function rbVoronoi({ obs, start, goal, S }, n = 80) {
  const h = S / n, at = (i, j) => [(i + 0.5) * h, (j + 0.5) * h];
  const sites = (p) => [...obs.map((o) => (rbInPoly(p, o) ? 0 : Math.min(...o.map((a, i) => rbSegDist(p, a, o[(i + 1) % o.length]))))), p[0], S - p[0], p[1], S - p[1]];
  const own = Array.from({ length: n }, (_, j) => Array.from({ length: n }, (_, i) => { const d = sites(at(i, j)), m = Math.min(...d); return m <= 0 ? -1 : d.indexOf(m); }));
  const V = [], id = new Map();
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = own[j][i], b = own[j][i + 1], c = own[j + 1][i];
    if (a >= 0 && ((b >= 0 && b !== a) || (c >= 0 && c !== a))) { id.set(j * n + i, V.length); V.push(at(i, j)); }
  }
  const adj = V.map(() => []);
  id.forEach((v, k) => { const i = k % n, j = (k - i) / n; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const u = id.get((j + dj) * n + i + di); if ((di || dj) && u !== undefined) adj[v].push([u, h * Math.hypot(di, dj)]); } });
  const near = (p) => V.reduce((b, v, i) => (rbLen2(v, p) < rbLen2(V[b], p) && rbSegFree(v, p, obs) ? i : b), 0);
  const p = rbDijkstra(adj, near(start), near(goal));
  return { V, h, path: p && [start, ...p.map((i) => V[i]), goal] };
}
function rbWGraph(root) {
  const { w, fig, read } = ppW(root, "graph");
  const st = { m: "vis", d: 5 };
  const P = rbMapFrame(), u = P.X(1) - P.X(0), memo = {};
  const get = (k, f) => (memo[k] ??= f());
  const draw = () => {
    lenOut(w, "d", st.d); $(".rb-qd", w).hidden = st.m !== "quad";
    const best = get("vis", () => rbVisGraph(RB_MAP));
    const R = st.m === "vis" ? best : st.m === "vor" ? get("vor", () => rbVoronoi(RB_MAP)) : get("q" + st.d, () => rbQuad(RB_MAP, st.d));
    let inner = "", over = "";
    if (st.m === "vis") inner = R.E.map(([a, b]) => rbEdge(P, a, b)).join("");
    if (st.m === "vor") inner = `<path d="${R.V.map(([x, y]) => `M${(P.X(x) - 1.6).toFixed(1)},${(P.Y(y) - 1.6).toFixed(1)}h3.2v3.2h-3.2Z`).join("")}" class="rb-vor"/>`;
    if (st.m === "quad") inner = R.cells.map((c) => `<rect x="${P.X(c.x).toFixed(1)}" y="${P.Y(c.y + c.s).toFixed(1)}" width="${(c.s * u).toFixed(1)}" height="${(c.s * u).toFixed(1)}" class="rb-qcell ${c.k === 0 ? "" : c.k === 1 ? "occ" : "mix"}"/>`).join("");
    fig.innerHTML = rbMapSVG(P, inner + (R.path ? rbRoute(P, R.path) : ""), "Map with a graph and the path found in it", { over });
    read.innerHTML = `${rbVals([["path length", R.path ? rbN(rbPathLen(R.path), 2) : "no path"], ["shortest possible", rbN(rbPathLen(best.path), 2)], st.m === "quad" ? ["free cells", R.free] : st.m === "vis" ? ["edges", R.E.length] : ["", ""]].filter(([k]) => k))}
      <p class="small">${{ vis: "All corners that can see each other are joined. The shortest path is in the graph — but it <b>scrapes along the obstacles</b>.",
        vor: "Points equally far from the two nearest obstacles (walls count too). The path keeps the <b>largest distance</b> but is longer.",
        quad: R.path ? "Mixed cells are split until the smallest size. Finer cells fit the free space better but are more." : "The cells are still too coarse: a mixed cell counts as blocked, so a path that exists is not found." }[st.m]}</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 6.5 A* on the slides' grid */

// 3 columns × 5 rows, v1 … v15 row by row; entering a cell costs 1, a yellow one 4.
const RB_ASTAR_HARD = [5, 7, 8, 10, 11];
const rbAxy = (v) => [(v - 1) % 3, Math.floor((v - 1) / 3)];
const rbANb = (v) => { const [x, y] = rbAxy(v); return [[x, y - 1], [x - 1, y], [x + 1, y], [x, y + 1]].filter(([a, b]) => a >= 0 && a < 3 && b >= 0 && b < 5).map(([a, b]) => b * 3 + a + 1); };
// The run as snapshots: { cur, open, closed, g, par, done }.
function rbAstar(hard, s, t, heur) {
  const h = (v) => { const [a, b] = rbAxy(v), [c, d] = rbAxy(t); return heur === "eucl" ? Math.hypot(a - c, b - d) : heur === "man" ? Math.abs(a - c) + Math.abs(b - d) : 0; };
  const cost = (v) => (hard.has(v) ? 4 : 1);
  let open = [s], closed = [], g = { [s]: 0 }, par = {};
  const steps = [{ cur: 0, open: [...open], closed: [], g: { ...g }, par: {} }];
  while (open.length) {
    const cur = open.reduce((b, v) => (g[v] + h(v) < g[b] + h(b) - 1e-9 ? v : b));
    open = open.filter((v) => v !== cur); closed = [...closed, cur];
    if (cur === t) { steps.push({ cur, open, closed, g: { ...g }, par: { ...par }, done: true }); break; }
    for (const v of rbANb(cur)) {
      if (closed.includes(v)) continue;
      const n = g[cur] + cost(v);
      if (!open.includes(v)) open = [...open, v]; else if (n >= g[v]) continue;
      g[v] = n; par[v] = cur;
    }
    steps.push({ cur, open: [...open], closed: [...closed], g: { ...g }, par: { ...par } });
  }
  return { steps, h };
}
const rbBack = (par, v) => { const p = [v]; while (par[p[0]]) p.unshift(par[p[0]]); return p; };
function rbWAstar(root) {
  const { w, fig, read, on } = ppW(root, "astar");
  const st = { h: "eucl", i: 0 }, hard = new Set(RB_ASTAR_HARD);
  const draw = () => {
    const { steps, h } = rbAstar(hard, 2, 13, st.h);
    st.i = Math.min(st.i, steps.length - 1);
    const s = steps[st.i], path = s.done ? rbBack(s.par, 13) : [], C = 62;
    fig.innerHTML = `<svg class="lw-svg rb-astar" viewBox="0 0 200 324" role="img" aria-label="Grid with the values of A star">${Array.from({ length: 15 }, (_, i) => i + 1).map((v) => {
      const [x, y] = rbAxy(v), X = 7 + x * C, Y = 7 + y * C, cls = v === s.cur && !s.done ? "cur" : path.includes(v) ? "path" : s.closed.includes(v) ? "closed" : s.open.includes(v) ? "open" : "";
      const f = s.g[v] === undefined ? "" : rbN(s.g[v] + h(v), 2);
      return `<g data-v="${v}" class="rb-ag ${cls} ${hard.has(v) ? "hard" : ""}"><rect x="${X}" y="${Y}" width="${C - 3}" height="${C - 3}" rx="6"/><text x="${X + 6}" y="${Y + 14}" class="tick-t">v${v}</text>
        ${f ? `<text x="${X + C / 2}" y="${Y + 35}" text-anchor="middle" class="rb-jl">f ${f}</text><text x="${X + C / 2}" y="${Y + 51}" text-anchor="middle" class="tick-t">g ${s.g[v]} · h ${rbN(h(v), 1)}</text>` : ""}</g>`;
    }).join("")}</svg>`;
    $$("[data-v]", fig).forEach((c) => (c.onclick = () => { const v = +c.dataset.v; if (v === 2 || v === 13) return; hard.has(v) ? hard.delete(v) : hard.add(v); st.i = 0; draw(); }));
    const last = steps.at(-1);
    read.innerHTML = `<p><b>Step ${st.i} of ${steps.length - 1}</b>${s.cur ? `: expanded v${s.cur}` : ": only the start v2 is open"}</p>
      <p class="small"><b>Open:</b> ${s.open.map((v) => "v" + v).join(", ") || "—"}<br><b>Closed:</b> ${s.closed.map((v) => "v" + v).join(", ") || "—"}</p>
      ${s.done ? `<p><b>Goal reached:</b> ${path.map((v) => "v" + v).join(" → ")}, cost ${s.g[13]}.</p>` : ""}
      <p class="small">With this heuristic A* closes ${last.closed.length} of 15 cells. Start v2, goal v13; yellow cells cost 4 to enter, others 1 — click a cell to change it.</p>`;
  };
  on("next", () => { st.i++; draw(); }); on("back", () => { st.i = Math.max(0, st.i - 1); draw(); });
  on("end", () => { st.i = 1e9; draw(); }); on("reset", () => { st.i = 0; hard.clear(); RB_ASTAR_HARD.forEach((v) => hard.add(v)); draw(); });
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 6.6 Potential fields */

const RB_POT = {
  one: [[3.6, 3.4, 0.7]],
  many: [[2.6, 2, 0.6], [4.2, 4.6, 0.7], [5.6, 2.4, 0.6]],
  trap: [[4.6, 4.9, 0.55], [5, 4, 0.55], [4.6, 3.1, 0.55], [3.7, 5.3, 0.55], [3.7, 2.7, 0.55]],
};
function rbPotForce(q, goal, circles, { k, nu, r0 }) {
  const F = [-k * (q[0] - goal[0]), -k * (q[1] - goal[1])];
  for (const [cx, cy, R] of circles) {
    const d = rbLen2(q, [cx, cy]), rho = Math.max(d - R, 0.02);
    if (rho > r0) continue;
    const m = (nu * (1 / rho - 1 / r0)) / (rho * rho);
    F[0] += (m * (q[0] - cx)) / d; F[1] += (m * (q[1] - cy)) / d;
  }
  return F;
}
function rbWPot(root) {
  const { w, fig, read } = ppW(root, "pot");
  const st = { s: "one", k: 1, nu: 0.5, r0: 1, start: [0.8, 3.7] };
  const goal = [7.2, 4];
  const draw = () => {
    lenOut(w, "k", rbN(st.k, 2)); lenOut(w, "nu", rbN(st.nu, 2)); lenOut(w, "r0", rbN(st.r0, 1));
    const cs = RB_POT[st.s], P = rbMapFrame(), u = P.X(1) - P.X(0), F = (q) => rbPotForce(q, goal, cs, st);
    let arrows = "";
    for (let x = 0.4; x < 8; x += 0.6) for (let y = 0.4; y < 8; y += 0.6) {
      if (cs.some(([a, b, r]) => rbLen2([x, y], [a, b]) < r + 0.05) || rbLen2([x, y], goal) < 0.3) continue;
      const f = F([x, y]), n = Math.hypot(...f) || 1;
      arrows += arrowSVG(P.X(x) - (6 * f[0]) / n, P.Y(y) + (6 * f[1]) / n, P.X(x) + (6 * f[0]) / n, P.Y(y) - (6 * f[1]) / n, "gk-arr", 1.1, 5);
    }
    // Follow the force in small steps of bounded length until the goal or until nothing moves on.
    const path = [st.start]; let q = st.start, state = "stuck", L = 0.04;
    for (let i = 0; i < 3000; i++) {
      if (rbLen2(q, goal) < 0.08) { state = "goal"; break; }
      const f = F(q), n = Math.hypot(...f);
      if (n < 1e-3 || L < 1e-4) break;
      const p = [q[0] + (L * f[0]) / n, q[1] + (L * f[1]) / n], g = F(p);
      if (g[0] * f[0] + g[1] * f[1] < 0) { L /= 2; continue; }
      L = Math.min(0.04, L * 1.3); q = p; path.push(q);
    }
    fig.innerHTML = rbMapSVG(P, `${cs.map(([x, y, r]) => `<circle cx="${P.X(x)}" cy="${P.Y(y)}" r="${(r + st.r0) * u}" class="rb-ws"/>`).join("")}${cs.map(([x, y, r]) => `<circle cx="${P.X(x)}" cy="${P.Y(y)}" r="${r * u}" class="rb-obst"/>`).join("")}
      <g opacity=".75">${arrows}</g>${rbRoute(P, path)}${state === "stuck" ? `<circle cx="${P.X(q[0])}" cy="${P.Y(q[1])}" r="6" class="rb-hitpt"/>` : ""}`, "Force field, obstacles and the robot's path", { obs: [], start: st.start, goal });
    const svg = $("svg", fig); svg.classList.add("rb-heat");
    svg.onclick = (e) => { const r = svg.getBoundingClientRect(), v = (p, lo, len) => (((p - lo) / len) * 300 - 6) / u, x = v(e.clientX, r.left, r.width), y = 8 - v(e.clientY, r.top, r.height); if (x > 0 && x < 8 && y > 0 && y < 8 && !cs.some(([a, b, c]) => rbLen2([x, y], [a, b]) < c + 0.05)) { st.start = [x, y]; draw(); } };
    read.innerHTML = `<p><b class="${state === "goal" ? "" : "rb-err-t"}">${state === "goal" ? "Goal reached" : "Stuck in a local minimum"}</b></p>${rbVals([["path length", rbN(rbPathLen(path), 2)], ["distance to the goal", rbN(rbLen2(q, goal), 2)]])}
      <p class="small">${state === "goal" ? "The robot follows $F = -\\nabla U$ downhill." : "Attraction and repulsion cancel: $F = 0$, but this is not the goal."} Only the <b>ratio</b> $\\nu : k$ changes the path. Dashed: reach $\\rho_0$ of the repulsion. Click to move the start.</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 6.7 PRM */

function rbPrm({ obs, start, goal, S }, n, k, seed) {
  const rnd = rbRng(seed), V = [start, goal];
  while (V.length < n + 2) { const p = [rnd() * S, rnd() * S]; if (rbFree(p, obs)) V.push(p); }
  const adj = V.map(() => []), E = [], have = new Set();
  V.forEach((v, i) => V.map((u, j) => [rbLen2(u, v), j]).filter(([, j]) => j !== i).sort((a, b) => a[0] - b[0]).slice(0, k).forEach(([c, j]) => {
    const id = i < j ? `${i},${j}` : `${j},${i}`;
    if (have.has(id) || !rbSegFree(v, V[j], obs)) return;
    have.add(id); E.push([v, V[j]]); adj[i].push([j, c]); adj[j].push([i, c]);
  }));
  const p = rbDijkstra(adj, 0, 1);
  return { V, E, path: p && p.map((i) => V[i]) };
}
function rbWPrm(root) {
  const { w, fig, read, on } = ppW(root, "prm");
  const st = { n: 60, k: 5, seed: 4 };
  const draw = () => {
    lenOut(w, "n", st.n); lenOut(w, "k", st.k);
    const R = rbPrm(RB_MAP, st.n, st.k, st.seed), P = rbMapFrame();
    fig.innerHTML = rbMapSVG(P, R.E.map(([a, b]) => rbEdge(P, a, b)).join("") + R.V.slice(2).map((v) => `<circle cx="${P.X(v[0]).toFixed(1)}" cy="${P.Y(v[1]).toFixed(1)}" r="2.4" class="rb-node"/>`).join("") + (R.path ? rbRoute(P, R.path) : ""), "Probabilistic roadmap");
    read.innerHTML = `${rbVals([["vertices", R.V.length], ["edges", R.E.length], ["path length", R.path ? rbN(rbPathLen(R.path), 2) : "—"], ["shortest possible", rbN(rbPathLen(rbVisGraph(RB_MAP).path), 2)]])}
      <p class="small">${R.path ? "Start and goal are joined to the roadmap, then A* searches it. The roadmap stays and serves the next query as well." : "<b class=\"rb-err-t\">Start and goal are in different parts of the graph.</b> That says nothing about whether a path exists: PRM is not complete. Take more samples or neighbours."}</p>`;
  };
  on("new", () => { st.seed++; draw(); });
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 6.8 RRT */

const rbSteer = (a, b, d) => { const L = rbLen2(a, b); return L <= d ? b : [a[0] + ((b[0] - a[0]) * d) / L, a[1] + ((b[1] - a[1]) * d) / L]; };
const rbNearest = (V, q) => V.reduce((b, v, i) => (rbLen2(v, q) < rbLen2(V[b], q) ? i : b), 0);
function rbTreePath(T, i) { const p = []; for (; i >= 0; i = T.par[i]) p.unshift(T.V[i]); return p; }
// Shortcuts: join two random points of the path if the straight line between them is free.
function rbSmooth(path, obs, rnd, tries = 60) {
  let p = path;
  const at = (s) => { for (let i = 1; i < p.length; i++) { const L = rbLen2(p[i - 1], p[i]); if (s <= L) return [i, rbSteer(p[i - 1], p[i], s)]; s -= L; } return [p.length - 1, p.at(-1)]; };
  for (let k = 0; k < tries; k++) {
    const L = rbPathLen(p), [s, t] = [rnd() * L, rnd() * L].sort((a, b) => a - b), [i, a] = at(s), [j, b] = at(t);
    if (i !== j && rbSegFree(a, b, obs)) p = [...p.slice(0, i), a, b, ...p.slice(j)];
  }
  return p;
}
function rbWRrt(root) {
  const { w, fig, read, on } = ppW(root, "rrt");
  const st = { d: 0.5, k: 10, seed: 1 };
  const { obs, start, goal, S } = RB_MAP;
  let T, rnd, it, last, end, smooth;
  const reset = () => { T = { V: [start], par: [-1] }; rnd = rbRng(st.seed * 97); it = 0; last = null; end = -1; smooth = null; };
  const step = () => {
    if (end >= 0) return;
    it++;
    const q = it % st.k === 0 ? goal : [rnd() * S, rnd() * S], i = rbNearest(T.V, q), v = rbSteer(T.V[i], q, st.d), ok = rbSegFree(T.V[i], v, obs);
    last = { q, near: T.V[i], v, ok };
    if (ok && rbLen2(v, T.V[i]) > 1e-6) { T.V.push(v); T.par.push(i); if (rbLen2(v, goal) < 1e-6) end = T.V.length - 1; }
  };
  const draw = () => {
    lenOut(w, "d", rbN(st.d, 2)); lenOut(w, "k", st.k);
    const P = rbMapFrame(), path = end >= 0 ? rbTreePath(T, end) : null;
    const mark = last && end < 0 ? `${rbEdge(P, last.near, last.q, "guide")}${rbEdge(P, last.near, last.v, last.ok ? "rb-new" : "rb-bad")}<circle cx="${P.X(last.q[0])}" cy="${P.Y(last.q[1])}" r="4" class="rb-node"/><text x="${P.X(last.q[0]) + 6}" y="${P.Y(last.q[1]) + 4}" class="rb-jl">q<tspan dy="3" font-size="9">s</tspan></text>` : "";
    fig.innerHTML = rbMapSVG(P, T.V.map((v, i) => (i ? rbEdge(P, T.V[T.par[i]], v) : "")).join("") + (path ? rbRoute(P, path) : "") + (smooth ? `<polyline points="${rbPts(P, smooth)}" class="rb-route smooth"/>` : "") + mark, "Rapidly-exploring random tree");
    $$('[data-a="one"],[data-a="many"],[data-a="run"]', w).forEach((b) => (b.disabled = end >= 0)); $('[data-a="smooth"]', w).disabled = end < 0;
    read.innerHTML = `${rbVals([["samples", it], ["vertices in the tree", T.V.length], ...(path ? [["path length", rbN(rbPathLen(path), 2)]] : []), ...(smooth ? [["after smoothing", rbN(rbPathLen(smooth), 2)]] : [])])}
      <p class="small">${end >= 0 ? (smooth ? "Shortcuts between random points of the path remove most detours." : "<b>Goal reached.</b> The path is jagged and not optimal: smooth it.") : !last ? "The tree holds only the start. Take a sample." : last.ok ? "The nearest vertex was extended by one step towards $q_s$." : "<b class=\"rb-err-t\">Collision:</b> the new edge is thrown away."}</p>`;
  };
  on("one", () => { step(); draw(); }); on("many", () => { for (let i = 0; i < 25; i++) step(); draw(); }); on("run", () => { for (let i = 0; i < 5000 && end < 0; i++) step(); draw(); });
  on("new", () => { st.seed++; reset(); draw(); });
  on("smooth", () => { smooth = rbSmooth(smooth || rbTreePath(T, end), obs, rnd); draw(); });
  lenWire(w, st, () => { reset(); draw(); });
  reset(); draw();
}

/* ---------------------------------------------------------------- 6.9 RRT and RRT* side by side */

// n samples; star: best parent among the neighbours within r, then rewiring. Reads out the cheapest
// vertex from which the goal is one free step away.
function rbGrow({ obs, start, goal, S }, n, r, star, seed, d = 0.5) {
  const rnd = rbRng(seed), V = [start], par = [-1], cost = [0], kids = [[]];
  let rewired = 0;
  const shift = (i, dc) => { cost[i] += dc; kids[i].forEach((c) => shift(c, dc)); };
  for (let it = 0; it < n; it++) {
    const q = [rnd() * S, rnd() * S], nn = rbNearest(V, q), v = rbSteer(V[nn], q, d);
    if (!rbSegFree(V[nn], v, obs)) continue;
    let p = nn, c = cost[nn] + rbLen2(V[nn], v);
    const N = star ? V.map((_, i) => i).filter((i) => rbLen2(V[i], v) <= r && rbSegFree(V[i], v, obs)) : [];
    for (const i of N) { const ci = cost[i] + rbLen2(V[i], v); if (ci < c - 1e-12) { p = i; c = ci; } }
    const id = V.length; V.push(v); par.push(p); cost.push(c); kids.push([]); kids[p].push(id);
    for (const i of N) { const ci = c + rbLen2(V[i], v); if (ci < cost[i] - 1e-9) { kids[par[i]] = kids[par[i]].filter((x) => x !== i); par[i] = id; kids[id].push(i); shift(i, ci - cost[i]); rewired++; } }
  }
  let best = -1, bc = Infinity;
  V.forEach((v, i) => { const L = rbLen2(v, goal); if (L <= d && cost[i] + L < bc && rbSegFree(v, goal, obs)) { best = i; bc = cost[i] + L; } });
  return { V, par, cost, rewired, best, len: bc };
}
function rbWStar(root) {
  const { w, fig, read, on } = ppW(root, "star");
  const st = { n: 400, r: 1, seed: 3 };
  const draw = () => {
    lenOut(w, "n", st.n); lenOut(w, "r", rbN(st.r, 1));
    const P = rbMapFrame(), A = rbGrow(RB_MAP, st.n, st.r, false, st.seed), B = rbGrow(RB_MAP, st.n, st.r, true, st.seed);
    const pic = (T, name) => `<div><p class="small cap2"><b>${name}</b></p>${rbMapSVG(P, T.V.map((v, i) => (i ? rbEdge(P, T.V[T.par[i]], v) : "")).join("") + (T.best >= 0 ? rbRoute(P, [...rbTreePath(T, T.best), RB_MAP.goal]) : ""), name)}</div>`;
    fig.innerHTML = `<div class="gk-two rb-even">${pic(A, "RRT")}${pic(B, "RRT*")}</div>`;
    read.innerHTML = `${rbVals([["cost with RRT", A.best >= 0 ? rbN(A.len, 2) : "no path yet"], ["cost with RRT*", B.best >= 0 ? rbN(B.len, 2) : "no path yet"], ["shortest possible", rbN(rbPathLen(rbVisGraph(RB_MAP).path), 2)], ["vertices rewired", B.rewired]])}
      <p class="small">Both get the same samples. More samples do not improve RRT's path systematically; RRT*'s approaches the optimum. Its branches run away from the start like rays.</p>`;
  };
  on("new", () => { st.seed++; draw(); });
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 6.10 Projection on a constraint; bridge samples */

function rbWProj(root) {
  const { w, fig, read, on } = ppW(root, "proj");
  const st = { c: 0.8, tr: [] };
  const L = [1, 0.8], y = ([a, b]) => L[0] * Math.sin(a) + L[1] * Math.sin(a + b);
  const project = (q) => {
    const tr = [q];
    for (let i = 0; i < 30 && Math.abs(y(q) - st.c) > 1e-3; i++) {
      const J = [L[0] * Math.cos(q[0]) + L[1] * Math.cos(q[0] + q[1]), L[1] * Math.cos(q[0] + q[1])], n = J[0] ** 2 + J[1] ** 2;
      if (n < 1e-6) break;
      let dq = J.map((x) => (x * (y(q) - st.c)) / n); const m = Math.hypot(...dq); if (m > 0.4) dq = dq.map((x) => (x * 0.4) / m);
      q = [q[0] - dq[0], q[1] - dq[1]]; tr.push(q);
    }
    return tr;
  };
  const sample = () => project([(Math.random() - 0.5) * 5.6, (Math.random() - 0.5) * 5.6]);
  const draw = () => {
    lenOut(w, "c", rbN(st.c, 2));
    const PI = Math.PI, C = rbFrame(230, 230, [-PI, PI], [-PI, PI], { l: 8, r: 8, t: 8, b: 8 }), P = rbFrame(220, 220, [-2, 2], [-2, 2], { l: 4, r: 4, t: 4, b: 4 });
    // The curve y(q) = c: solved for θ₁ at each θ₁ + θ₂ and for θ₂ at each θ₁ (two solutions each), so
    // that it has no gaps where one of the two turns back.
    let m = "";
    const dot = (x, z) => { m += `M${C.X(rbWrap(x)).toFixed(1)},${C.Y(rbWrap(z)).toFixed(1)}h.01`; };
    for (let i = 0; i < 720; i++) {
      const s = -PI + (i * PI) / 360, v = st.c - L[1] * Math.sin(s), u = (st.c - L[0] * Math.sin(s)) / L[1];
      if (Math.abs(v) <= 1) for (const a of [Math.asin(v), PI - Math.asin(v)]) dot(a, s - a);
      if (Math.abs(u) <= 1) for (const a of [Math.asin(u), PI - Math.asin(u)]) dot(s, a - s);
    }
    const lastT = st.tr.at(-1), q = lastT && lastT.at(-1);
    fig.innerHTML = `<div class="gk-two rb-even"><svg class="lw-svg" viewBox="0 0 230 230" role="img" aria-label="Configuration space with the constraint"><rect x="8" y="8" width="214" height="214" class="rb-cspace"/>${C.axes()}<path d="${m}" class="rb-manif"/>
        ${st.tr.map((t) => t.map((q) => q.map(rbWrap))).map((t) => `${t.slice(1).map((q, i) => (Math.max(Math.abs(q[0] - t[i][0]), Math.abs(q[1] - t[i][1])) < PI ? rbEdge(C, t[i], q, "rb-trail") : "")).join("")}<circle cx="${C.X(t[0][0])}" cy="${C.Y(t[0][1])}" r="3" class="rb-orig"/><circle cx="${C.X(t.at(-1)[0])}" cy="${C.Y(t.at(-1)[1])}" r="4" class="rb-th"/>`).join("")}<text x="216" y="${C.Y(0) - 5}" text-anchor="end" class="ax-t">θ₁</text><text x="${C.X(0) + 5}" y="20" class="ax-t">θ₂</text></svg>
      <svg class="lw-svg" viewBox="0 0 220 220" role="img" aria-label="Arm with its hand on the line"><rect x="4" y="4" width="212" height="212" class="rb-cspace"/><line x1="4" y1="${P.Y(st.c)}" x2="216" y2="${P.Y(st.c)}" class="rb-goal-ring"/>
        ${q ? rbArmSVG(P, rbPlanar(lastT[0], L), { ghost: true }) + rbArmSVG(P, rbPlanar(q, L)) : ""}</svg></div>`;
    read.innerHTML = `${lastT ? rbVals([["error of the sample", rbN(y(lastT[0]) - st.c, 3)], ["steps", lastT.length - 1], ["error after projection", rbN(y(q) - st.c, 4)]]) : "<p class=\"small\">Take a random configuration.</p>"}
      <p class="small">Constraint: the hand stays at height $y = c$ (a tray, a table edge). The valid configurations form a <b>curve</b> in the plane — a random sample has probability 0 of lying on it. So each sample is pulled onto it with $J^+$.</p>`;
  };
  on("one", () => { st.tr = [sample()]; draw(); }); on("many", () => { st.tr = Array.from({ length: 30 }, sample); draw(); });
  lenWire(w, st, () => { st.tr = []; draw(); });
  st.tr = [project([2, 0.8])]; draw();
}

function rbWBridge(root) {
  const { w, fig, read, on } = ppW(root, "bridge");
  const st = { g: 0.5, m: "bridge", seed: 5 };
  const draw = () => {
    lenOut(w, "g", rbN(st.g, 2));
    const obs = [[[3, 0], [5, 0], [5, 4 - st.g / 2], [3, 4 - st.g / 2]], [[3, 4 + st.g / 2], [5, 4 + st.g / 2], [5, 8], [3, 8]]];
    const rnd = rbRng(st.seed), pts = [], pairs = []; let tried = 0;
    const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
    const inside = (p) => p[0] >= 0 && p[0] <= 8 && p[1] >= 0 && p[1] <= 8;
    while (tried < (st.m === "uni" ? 1500 : 10000)) {
      tried++;
      const a = [rnd() * 8, rnd() * 8];
      if (st.m === "uni") { if (rbFree(a, obs)) pts.push(a); continue; }
      if (rbFree(a, obs)) continue;
      const b = [a[0] + 0.9 * gauss(), a[1] + 0.9 * gauss()], c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (inside(b) && !rbFree(b, obs) && rbFree(c, obs)) { pts.push(c); pairs.push([a, b]); }
    }
    const inP = pts.filter((p) => p[0] > 3 && p[0] < 5).length, P = rbMapFrame();
    fig.innerHTML = rbMapSVG(P, pairs.slice(0, 25).map(([a, b]) => rbEdge(P, a, b, "rb-bridge")).join("") + pts.map((p) => `<circle cx="${P.X(p[0]).toFixed(1)}" cy="${P.Y(p[1]).toFixed(1)}" r="${st.m === "uni" ? 1.6 : 2.6}" class="rb-node"/>`).join(""), "Samples around a narrow passage", { obs, start: null, goal: null });
    read.innerHTML = `${rbVals([["tries", tried], ["samples kept", pts.length], ["of these in the passage", `${inP} (${pts.length ? rbN((100 * inP) / pts.length, 0) : 0} %)`]])}
      <p class="small">${st.m === "uni" ? `Uniform samples: the passage covers only ${rbN((100 * 2 * st.g) / (64 - 2 * (8 - st.g)), 1)} % of the free space and gets as few points.` : "Bridge samples: both ends in an obstacle, the middle free (at most 25 bridges drawn). They land almost only in the passage."}</p>`;
  };
  on("new", () => { st.seed++; draw(); });
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- Chapter */

ROB_CHAPTERS.push({
  n: 6, title: "Motion Planning",
  headline: "Find a way through the <span class=\"accent\">configuration space</span>",
  intro: "Getting from start to goal without touching anything: the whole robot becomes one point, the obstacles become regions, and planning becomes the search for a curve through free space. Mobile robots build a graph and run A*; arms with many joints explore by random sampling.",
  sections: [
    {
      id: "6.1", title: "Trajectories", short: "Trajectories", about: "Path (where) plus time scaling (when); joint and Cartesian space; ramp and sinusoidal profiles",
      html: () => `
        ${ppGist([
          "<b>Path</b>: the curve, without time ($q(s)$, $s \\in [0, 1]$). <b>Time scaling</b> $s(t)$ says when each point is reached. <b>Trajectory</b> = path + time scaling, $q(s(t))$.",
          "<b>Joint space</b>: plan each joint's course — simple, no singularities, but the hand's course in space is hard to foresee. <b>Cartesian space</b>: plan the hand's course — predictable, but needs inverse kinematics all along.",
          "<b>Point-to-point (PTP)</b>: only start and end matter. <b>Asynchronous</b>: each joint moves as fast as it can. <b>Synchronous</b>: all joints start and stop together, the slowest one sets the time.",
          "<b>Profiles</b>: ramp (constant acceleration, jumps in $\\ddot q$ $\\to$ vibration) or sinusoidal (smooth, but slower for the same $\\ddot q_{max}$).",
        ])}
        ${pw("traj", `${pseg("p", Object.entries(RB_SCALES).map(([k, v]) => [k, v[0]]), "cubic")}${pslider("T", "duration T", 1, 6, 0.5, 3)}${pslider("t", "time t", 0, 3, 0.1, 1.5)}`)}
        <div class="card">
          <h3>Worked: a cubic from 15° to 75° in 3 s</h3>
          <p class="small">Four conditions — $q(0) = 15$, $q(3) = 75$, $\\dot q(0) = \\dot q(3) = 0$ — fix the four coefficients of $q(t) = a_3t^3 + a_2t^2 + a_1t + a_0$:</p>
          ${tx(`a_0 = 15,\\quad a_1 = 0,\\qquad 27a_3 + 9a_2 = 60,\\quad 27a_3 + 6a_2 = 0\\ \\Rightarrow\\ a_2 = 20,\\ a_3 = -\\tfrac{40}9`)}
          ${tx(`q(t) = -\\tfrac{40}9t^3 + 20t^2 + 15,\\qquad \\dot q(t) = -\\tfrac{40}3t^2 + 40t,\\qquad \\ddot q(t) = -\\tfrac{80}3t + 40`)}
          <p class="small">Highest speed in the middle: $\\dot q(1.5) = 30$ °/s. The acceleration falls from $40$ to $-40$ °/s².</p>
        </div>
        <div class="card">
          <h3>Several points on the way</h3>
          ${ppFacts([
            ["Splines", "one cubic per piece, joined so that position, velocity and acceleration are continuous"],
            ["Blending", "do not stop at the via point: start the next motion before the current one is finished and round the corner off"],
            ["Bézier curves", "a curve shaped by control points; it stays within their convex hull and in general only passes through the first and last"],
          ])}
          <p class="small">PTP: spot welding, handling. Following a path: seam welding, painting, assembly.</p>
        </div>
        ${ppTraps([
          "A path has no times. Two trajectories with different speeds can share the same path.",
          "A straight line in joint space is in general <b>not</b> a straight line of the hand.",
        ])}`,
      setup: (root) => rbWTraj(root),
      check: [
        { q: "What does a trajectory have that a path has not?", opts: ["Time: when each point is reached", "Collision checks", "The end point", "The joint limits"], why: "Path + time scaling $s(t)$." },
        { q: "How many conditions does a cubic polynomial meet?", opts: ["4", "3", "2", "6"], why: "Four coefficients: position and velocity at start and end." },
        { q: "The drawback of a ramp profile?", opts: ["Jumps in the acceleration can cause vibrations", "It needs more time than a sinusoidal one", "It never reaches the target", "It needs inverse kinematics"], why: "The sinusoidal profile avoids the jumps but takes longer." },
        { q: "Synchronous PTP motion means …", opts: ["all joints start and stop together", "every joint moves at its maximum speed", "the hand moves on a straight line", "two robots move alike"], why: "The joint that needs longest sets the duration." },
      ],
    },
    {
      id: "6.2", title: "Configuration space", short: "C-space", about: "The robot becomes a point; $C = C_{free} \\cup C_{obs}$",
      html: () => `
        ${ppGist([
          "A <b>configuration</b> $q \\in C$ describes the robot's state completely — for an arm its joint angles, for a mobile robot $(x, y, \\alpha)$. The <b>configuration space</b> $C$ is the set of all of them; its dimension is the number of degrees of freedom.",
          "The obstacles map to <b>C-obstacles</b>; their union is $C_{obs}$. What is left is <b>free space</b> $C_{free} = C \\setminus C_{obs}$.",
          "Planning = finding a continuous curve in $C_{free}$ from $q_{start}$ to $q_{goal}$.",
          "Computing $C_{free}$ explicitly is far too expensive for many joints: the effort grows <b>exponentially</b> with the degrees of freedom $n$ ($O(m^n)$ for $m$ polynomials describing the obstacles).",
        ])}
        ${pw("cspace", `${pslider("a", "θ₁", -180, 180, 5, 60)}${pslider("b", "θ₂", -180, 180, 5, -120)}${pslider("ox", "obstacle x", -1.6, 1.6, 0.1, 1.1)}${pslider("oy", "obstacle y", -1.6, 1.6, 0.1, 0.6)}`, { wide: true })}
        <div class="card">
          <h3>Why not simply store it?</h3>
          <p class="small">Seven joints at a resolution of 1°, one bit per configuration:</p>
          ${tx(`360^7\\text{ bit} \\approx 7.8\\cdot10^{17}\\text{ bit} \\approx 98\\text{ PB}`)}
          <p class="small">Storing only the most important 0.1 % as lists of seven 4-byte numbers does not save it: $7.8\\cdot10^{14}\\cdot28$ bytes $\\approx 22$ PB. So the planners of the second half never build $C_{free}$; they only ask for single configurations: <b>collision or not?</b></p>
          <h3>Environment models</h3>
          ${ppFacts([
            ["Exact", "for example constructive solid geometry (CSG): primitives combined with set operations"],
            ["Approximate", `boxes, generalised cylinders, polyhedra — faster to test (${rbSee("2.6", "chapter 2")})`],
          ])}
          <p class="small">The free space itself can be approximated too: test sample points and mark regions as free, colliding or mixed; mixed ones are split further.</p>
        </div>
        ${ppTraps([
          "The hand being outside the obstacle is not enough: <b>every</b> link has to be free.",
          "A mobile robot treated as a point needs its obstacles <b>expanded</b> by the robot's shape first.",
        ])}`,
      setup: (root) => rbWCspace(root),
      check: [
        { q: "What is a configuration?", opts: ["A complete description of the robot's state, e.g. all joint angles", "The pose of the hand", "A set of obstacles", "The path to the goal"], why: "One point of $C$." },
        { q: "$C_{free} = $ …", opts: ["$C \\setminus C_{obs}$", "$C \\cap C_{obs}$", "$C_{obs} \\setminus C$", "the workspace without obstacles"], why: "All configurations without collision." },
        { q: "The configuration space of a 7-DoF arm has dimension …", opts: ["7", "3", "6", "$360^7$"], why: "One per degree of freedom." },
        { q: "Why do sampling-based planners not compute $C_{free}$?", opts: ["The effort grows exponentially with the degrees of freedom", "It is always empty", "Obstacles are unknown", "It is only defined for mobile robots"], why: "They test single configurations for collision instead." },
      ],
    },
    {
      id: "6.3", title: "Terms and problem classes", short: "Terms", about: "Path and motion planning, constraints, complexity, what \"complete\" means",
      html: () => `
        ${ppGist([
          "<b>Path planning</b>: a rigid body, few dimensions (2-D position, or $x, y, \\alpha$: the <b>piano mover's problem</b>). <b>Motion planning</b>: multi-body systems, many dimensions.",
          "<b>Global constraints</b> restrict which configurations are valid (hand upright, maximum currents). <b>Local constraints</b> restrict which directions of motion are possible (a car cannot move sideways: non-holonomic).",
          "Motion planning is <b>PSPACE-complete</b>, and NP $\\subseteq$ PSPACE $\\subseteq$ EXPTIME — so at least NP-hard.",
          "<b>Complete</b>: finds a solution or reports in finite time that none exists. Random planners offer less.",
        ])}
        <div class="card">
          <h3>Kinds of algorithms</h3>
          <table class="len-terms"><thead><tr><th>Property</th><th>Promise</th><th>Example</th></tr></thead><tbody>
            <tr><td><b>Complete</b></td><td>a solution, or in finite time the answer that there is none</td><td>visibility graph, exact cells</td></tr>
            <tr><td><b>Resolution complete</b></td><td>complete for the chosen discretisation</td><td>approximate cells, A* on a grid</td></tr>
            <tr><td><b>Probabilistically complete</b></td><td>if a solution exists, the probability of finding it tends to 1 with time; it <b>cannot</b> tell that none exists</td><td>RRT</td></tr>
            <tr><td><b>Randomised</b></td><td>uses random values to be faster — says nothing about completeness</td><td>PRM, RRT</td></tr>
          </tbody></table>
        </div>
        <div class="card">
          <h3>Problem classes</h3>
          <table class="len-terms"><thead><tr><th>Class</th><th>Given</th><th>Looked for</th></tr></thead><tbody>
            <tr><td>a</td><td>complete model of the world and all constraints, start, goal</td><td>a collision-free path</td></tr>
            <tr><td>b</td><td>an <b>incomplete</b> model</td><td>a path, handling collisions with unknown objects</td></tr>
            <tr><td>c</td><td><b>moving</b> obstacles (known course)</td><td>a path in space <b>and</b> time</td></tr>
            <tr><td>d</td><td>a <b>moving goal</b></td><td>a rendezvous</td></tr>
            <tr><td>e</td><td><b>no model</b></td><td>build one: mapping</td></tr>
          </tbody></table>
          <p class="small">The rest of the chapter is about class <b>a</b>.</p>
        </div>
        ${rbThink([
          ["A probabilistically complete planner has run for an hour without a result. What do you know?", "Nothing certain. If a path exists, a longer run finds it with a probability closer to 1; whether one exists stays open."],
          ["Is \"the gripper carries a full glass\" a global or a local constraint?", "Global: it limits the valid configurations — those with the hand upright."],
        ])}
        ${ppTraps(["\"Probabilistically complete\" does not mean \"complete with high probability after a fixed time\". It is a limit statement."])}`,
      check: [
        { q: "What can a complete algorithm do that a probabilistically complete one cannot?", opts: ["Report in finite time that no solution exists", "Find a path at all", "Work in many dimensions", "Use heuristics"], why: "RRT simply keeps searching." },
        { q: "The piano mover's problem is about …", opts: ["a rigid body with position and orientation", "an arm with seven joints", "several robots", "moving obstacles"], why: "Free position and rotation of one body." },
        { q: "A car cannot drive sideways. That is a …", opts: ["local (non-holonomic) constraint", "global constraint", "collision", "resolution problem"], why: "It limits directions of motion, not positions." },
        { q: "Resolution complete means …", opts: ["complete with respect to a discretisation", "complete with probability 1", "optimal", "always complete"], why: "With a finer grid, a path may appear that the coarse one misses." },
      ],
    },
    {
      id: "6.4", title: "Graphs for mobile robots", short: "Graphs", about: "Voronoi diagram, visibility graph, exact and approximate cells",
      html: () => `
        ${ppGist([
          "Two steps: <b>build a graph</b> that covers the free space, then <b>search</b> it (A*, Dijkstra).",
          "<b>Voronoi diagram</b>: the points equally far from their two nearest obstacles. Largest distance to everything, but not the shortest path.",
          "<b>Visibility graph</b>: join all corners that see each other, plus start and goal. Contains the shortest path in 2-D among polygons — which touches the obstacles.",
          "<b>Cell decomposition</b>: cut the free space into cells and search their adjacency graph; <b>exact</b> (line sweep) or <b>approximate</b> (quadtree, octree).",
        ])}
        ${pw("graph", `${pseg("m", [["vis", "visibility"], ["vor", "Voronoi"], ["quad", "quadtree"]], "vis")}<div class="rb-qd">${pslider("d", "levels", 2, 6, 1, 5)}</div>`)}
        <div class="card">
          <h3>Compared</h3>
          <div class="nm-scroll"><table class="len-terms"><thead><tr><th>Method</th><th>Good</th><th>Bad</th></tr></thead><tbody>
            <tr><td><b>Voronoi</b></td><td>largest safety distance; the robot can check with distance sensors whether it is on the path</td><td>path usually not the shortest; with few obstacles only few paths</td></tr>
            <tr><td><b>Visibility graph</b></td><td>shortest path (2-D, polygons), complete</td><td>path runs along the obstacles: expand them first; not optimal in 3-D</td></tr>
            <tr><td><b>Exact cells</b></td><td>$\\bigcup c_i = C_{free}$, cells do not overlap: complete</td><td>laborious for complex shapes</td></tr>
            <tr><td><b>Approximate cells</b></td><td>simple decomposition, simple search</td><td>free space only approximated: resolution complete</td></tr>
          </tbody></table></div>
          <h3>How they are built</h3>
          <p class="small"><b>Voronoi:</b> between points the borders are perpendicular bisectors (straight); a point against an edge gives a parabola. Divide and conquer: split the points, solve both halves, merge along the border.
            <b>Line sweep:</b> a vertical line moves over the map; at every obstacle corner it closes cells and opens new ones. <b>Quadtree:</b> a cell that is neither all free nor all occupied is split into four, down to a minimum size.</p>
        </div>
        ${ppTraps([
          "In the quadtree, neighbouring in space is not the same as joined by an edge of the <b>tree</b>. The path goes over neighbouring free leaves.",
          "The visibility graph plans for a <b>point</b>. Expand the obstacles by the robot's shape before.",
        ])}`,
      setup: (root) => rbWGraph(root),
      check: [
        { q: "Which graph keeps the largest distance to the obstacles?", opts: ["Voronoi diagram", "Visibility graph", "Quadtree", "Exact cells"], why: "Its points are equally far from the nearest two." },
        { q: "Which contains the shortest path among polygons in 2-D?", opts: ["Visibility graph", "Voronoi diagram", "Approximate cells", "None"], why: "Shortest paths bend only at obstacle corners." },
        { q: "What happens to a mixed cell in a quadtree?", opts: ["It is split into four, until the minimum size", "It counts as free", "It is deleted", "It is merged with its neighbour"], why: "Mixed = partly free, partly occupied." },
        { q: "How do you use a visibility graph for a robot with a real size?", opts: ["Expand the obstacles by the robot's shape", "Shrink the map", "Use Dijkstra instead of A*", "It cannot be done"], why: "Then the robot is a point again." },
        { q: "What is the drawback of approximate cell decomposition?", opts: ["The free space is only represented approximately", "Its cells overlap", "It needs random numbers", "The search becomes impossible"], why: "A narrow gap can be lost in mixed cells." },
      ],
    },
    {
      id: "6.5", title: "A* search", short: "A*", about: "$f(v) = g(v) + h(v)$, open and closed set, admissible heuristics",
      html: () => `
        ${ppGist([
          "A* always expands the open vertex with the smallest $f(v) = g(v) + h(v)$: <b>cost so far</b> plus <b>estimated cost to the goal</b>.",
          "<b>Admissible</b> heuristic: $h$ never overestimates the true remaining cost. Then the path found is <b>optimal</b>. The Euclidean distance is admissible if a step costs at least its length.",
          "$h = 0$ gives <b>Dijkstra</b>: also optimal, but it searches in all directions.",
          "A* is <b>optimally efficient</b>: no other optimal algorithm with the same heuristic is guaranteed to expand fewer vertices.",
        ])}
        ${pw("astar", `${pseg("h", [["eucl", "Euclidean"], ["zero", "h = 0 (Dijkstra)"]], "eucl")}<div class="lw-btns">${pbtn("back", "← Back")}${pbtn("next", "Next step", "primary")}${pbtn("end", "To the end")}${pbtn("reset", "Reset")}</div>`)}
        <div class="card">
          <h3>The algorithm</h3>
          <ol class="small">
            <li>Open set $O = \\{v_{start}\\}$ with $g = 0$, closed set $C = \\emptyset$.</li>
            <li>While $O$ is not empty: take $v_i \\in O$ with the smallest $f(v_i)$; move it from $O$ to $C$.</li>
            <li>If $v_i = v_{goal}$: follow the predecessors back. Done.</li>
            <li>For every neighbour $v_j \\notin C$: if $v_j \\notin O$ or $g(v_i) + cost(v_i, v_j) \\lt g(v_j)$, set $g(v_j)$ to it, the predecessor to $v_i$, and add $v_j$ to $O$.</li>
            <li>$O$ empty and no goal: there is no path.</li>
          </ol>
          <h3>The first two steps by hand</h3>
          <p class="small">Start $v_2$: $f = 0 + \\sqrt{1^2 + 4^2} = 4.12$. Its neighbours: $f(v_1) = 1 + 4 = 5$, $f(v_3) = 1 + \\sqrt{20} = 5.47$, $f(v_5) = 4 + \\sqrt{10} = 7.16$. Smallest: $v_1$. It brings $v_4$: $f = 2 + 3 = 5$. Smallest again: $v_4$, and so on.</p>
        </div>
        ${ppTraps([
          "Stop when the goal is <b>taken out</b> of the open set, not when it is first put in: a cheaper way may still come.",
          "Do not forget to <b>update</b> an open vertex when a cheaper way to it is found.",
        ])}`,
      setup: (root) => rbWAstar(root),
      check: [
        { q: "Which vertex does A* expand next?", opts: ["The open one with the smallest $g + h$", "The open one with the smallest $h$", "The open one with the smallest $g$", "The one added last"], why: "Only $h$ would be greedy search, only $g$ is Dijkstra." },
        { q: "When is a heuristic admissible?", opts: ["If it never overestimates the remaining cost", "If it never underestimates it", "If it is always 0", "If it equals the true cost"], why: "$h(v) \\le h^*(v)$; then A* is optimal." },
        { q: "$g(v) = 3$; $v$ is 3 cells right and 4 cells below the goal. Euclidean $f(v)$?", opts: ["8", "10", "5", "7"], why: "$3 + \\sqrt{9 + 16} = 8$." },
        { q: "A* with $h = 0$ is …", opts: ["Dijkstra's algorithm", "greedy search", "depth-first search", "RRT"], why: "Only the cost so far counts." },
        { q: "When may A* stop?", opts: ["When the goal is taken from the open set", "When the goal is first seen", "When all vertices are closed", "After as many steps as vertices"], why: "Then no open vertex can lead to a cheaper path." },
      ],
    },
    {
      id: "6.6", title: "Potential fields", short: "Potential fields", about: "The goal attracts, obstacles repel, the robot follows $F = -\\nabla U$ — and may get stuck",
      html: () => `
        ${ppGist([
          "The robot moves like a particle in a <b>potential field</b> $U(q) = U_{attr}(q) + U_{rep}(q)$, along the force $F(q) = -\\nabla U(q)$.",
          "The goal <b>attracts</b>; its potential has the only minimum there. Every obstacle <b>repels</b>, but only within a distance $\\rho_0$, and infinitely strongly at its surface.",
          "Fast, local, usable in <b>real time</b> — but the sum can have <b>local minima</b> in which the robot gets stuck.",
        ])}
        ${pw("pot", `${pseg("s", [["one", "one obstacle"], ["many", "three"], ["trap", "a pocket"]], "one")}${pslider("nu", "repulsion ν", 0.05, 3, 0.05, 0.5)}${pslider("k", "attraction k", 0.2, 3, 0.1, 1)}${pslider("r0", "reach ρ₀", 0.2, 2, 0.1, 1)}`)}
        <div class="card">
          <h3>The formulas</h3>
          <p class="small"><b>Repulsion</b> (Khatib's FIRAS function), $\\rho$ the shortest distance to the obstacle, $q_{obs}$ its nearest point:</p>
          ${tx(`U_{rep}(q) = \\begin{cases}\\frac12\\nu\\Big(\\frac1{\\rho(q)} - \\frac1{\\rho_0}\\Big)^2 & \\rho(q) \\le \\rho_0\\\\ 0 & \\text{otherwise}\\end{cases}\\qquad F_{rep}(q) = \\nu\\Big(\\frac1\\rho - \\frac1{\\rho_0}\\Big)\\frac1{\\rho^2}\\,\\frac{q - q_{obs}}{\\rho}`)}
          <p class="small"><b>Attraction</b>, linear or quadratic in the distance:</p>
          ${tx(`U_{attr} = k\\,\\lVert q - q_{goal}\\rVert\\ \\text{(constant force)},\\qquad U_{attr} = \\tfrac12k\\,\\lVert q - q_{goal}\\rVert^2\\ \\Rightarrow\\ F_{attr} = -k\\,(q - q_{goal})`)}
          <p class="small">The quadratic one gets very strong far away, the linear one jumps at the goal. So combine: linear far away, quadratic close by.</p>
          <h3>For an arm</h3>
          <p class="small">Compute forces at points of the arm in the workspace and turn them into joint torques with $\\tau = J^\\top F$ — the relation from ${rbSee("2.4")}.</p>
        </div>
        ${ppTraps([
          "The repulsion is 0 beyond $\\rho_0$. Exactly there the formula also gives 0, so the force has no jump.",
          "A goal closer than $\\rho_0$ to an obstacle may no longer be the minimum: the repulsion pushes the robot off it.",
        ])}`,
      setup: (root) => rbWPot(root),
      check: [
        { q: "Which force acts on the robot in a potential field?", opts: ["$F = -\\nabla U$", "$F = \\nabla U$", "$F = U$", "$F = J^\\top U$"], why: "Downhill." },
        { q: "The main problem of potential fields?", opts: ["Local minima", "Too much memory", "They need random samples", "They only work offline"], why: "Attraction and repulsion can cancel away from the goal." },
        { q: "What happens beyond the distance $\\rho_0$?", opts: ["The obstacle has no influence", "The repulsion is at its strongest", "The attraction vanishes", "The robot stops"], why: "$U_{rep} = 0$ there." },
        { q: "The quadratic attractive potential gives which force?", opts: ["$-k(q - q_{goal})$, growing with the distance", "A constant force", "$k/\\rho^2$", "None at a large distance"], why: "A linear spring. The linear potential gives a constant force." },
      ],
    },
    {
      id: "6.7", title: "Probabilistic and dynamic roadmaps", short: "PRM", about: "Sample, connect neighbours, query with A*; sampling strategies; DRM for changing scenes",
      html: () => `
        ${ppGist([
          "<b>PRM</b> approximates $C_{free}$ by a <b>roadmap</b>, a graph of random collision-free configurations. For static scenes and <b>many queries</b>.",
          "<b>1. Preprocessing:</b> draw $n$ free samples; connect each with its $k$ nearest neighbours if the local planner finds the way between them free.",
          "<b>2. Query:</b> connect start and goal to the roadmap and search it with A*.",
          "Efficient in many dimensions, but <b>not complete</b>; narrow passages get few samples.",
        ])}
        ${pw("prm", `${pslider("n", "samples n", 10, 200, 5, 60)}${pslider("k", "neighbours k", 1, 10, 1, 5)}<div class="lw-btns">${pbtn("new", "New samples", "primary")}</div>`)}
        <div class="card">
          <h3>Sampling strategies</h3>
          <table class="len-terms"><thead><tr><th>Strategy</th><th>How</th></tr></thead><tbody>
            <tr><td><b>Random</b></td><td>uniform; simple, leaves clusters and gaps</td></tr>
            <tr><td><b>Grid</b></td><td>regular points, made finer step by step</td></tr>
            <tr><td><b>Halton</b></td><td>a deterministic sequence that covers the space more evenly than random points</td></tr>
            <tr><td><b>Cell-based</b></td><td>sample within cells that get smaller and smaller</td></tr>
          </tbody></table>
        </div>
        <div class="card">
          <h3>When the scene changes: dynamic roadmaps</h3>
          <p class="small">A <b>DRM</b> is built once for a robot, not for a scene. <b>Offline</b>: a roadmap without obstacles, the workspace split into <b>voxels</b>, and a mapping $\\Phi$ that says for each voxel which vertices and edges of the roadmap pass through it.
            <b>Online</b>: find the voxels an obstacle covers, switch off their vertices and edges through $\\Phi$, and search what is left — no collision checks at query time.</p>
          <p class="small"><b>DA-DRM</b> (distance-aware) also weights the edges by their distance to the obstacles, so the path keeps away from them.</p>
        </div>
        ${ppTraps([
          "PRM: \"no path in the roadmap\" is not \"no path\".",
          "PRM is multi-query (roadmap stays), RRT single-query (tree is grown for one start and goal).",
        ])}`,
      setup: (root) => rbWPrm(root),
      check: [
        { q: "When is PRM the right choice?", opts: ["Many queries in a static environment", "A single query", "An environment that changes all the time", "Only in 2-D"], why: "The expensive roadmap is reused." },
        { q: "Which vertices does PRM try to connect?", opts: ["Each sample with its $k$ nearest neighbours", "Every pair", "Each sample with the start", "Only samples on obstacles"], why: "If the local path between them is collision-free." },
        { q: "What does the mapping $\\Phi$ of a DRM do?", opts: ["Assigns to each voxel the vertices and edges of the roadmap that pass through it", "Maps joint angles to the pose of the hand", "Smooths the path", "Draws the samples"], why: "So blocked parts can be switched off quickly." },
        { q: "What advantage has the Halton sequence over random samples?", opts: ["It covers the space more evenly", "It avoids obstacles", "It is random", "It finds narrow passages with certainty"], why: "Low discrepancy, no clusters." },
      ],
    },
    {
      id: "6.8", title: "Rapidly-exploring random trees", short: "RRT", about: "Sample, nearest vertex, extend; collision checks, RRT-Connect, smoothing",
      html: () => `
        ${ppGist([
          "<b>RRT</b> grows a tree from the start: sample $q_s$, take its nearest vertex $q_{nn}$, extend by at most a step $d$ towards $q_s$, keep the new vertex if the way is free. Every $k$-th time the sample is the <b>goal</b>.",
          "<b>Single query</b>, no preprocessing, no parameters that depend on the scene; <b>probabilistically complete</b>.",
          "It explores quickly because vertices with a large <b>Voronoi region</b> are most likely to be nearest — the tree grows into the unexplored.",
          "The result is <b>not optimal</b> and jagged: smooth it afterwards.",
        ])}
        ${pw("rrt", `<div class="lw-btns">${pbtn("one", "One sample", "primary")}${pbtn("many", "+25")}${pbtn("run", "Until the goal")}${pbtn("smooth", "Smooth")}${pbtn("new", "Start over")}</div>
          ${pslider("d", "step d", 0.2, 1.5, 0.1, 0.5)}${pslider("k", "goal every k-th", 2, 30, 1, 10)}`)}
        <div class="card">
          <h3>Is an edge free?</h3>
          <p class="small">A configuration is tested in the <b>workspace</b>: place the robot model, check it against the obstacles and itself. For the way between two configurations:</p>
          ${ppFacts([
            ["Sampled (discrete)", "test configurations in small steps along the edge — simple and fast, but can miss a thin obstacle"],
            ["Continuous (CCD)", "test the swept volume or use distance bounds — certain, but slow"],
          ])}
          <h3>Variants</h3>
          ${ppFacts([
            ["Bidirectional RRT", "two trees, one from the start and one from the goal; join them when they meet"],
            ["RRT-Connect", "one tree is extended by a step; the other then tries to reach the new vertex with as many steps as needed; then they swap roles"],
          ])}
          <h3>Smoothing</h3>
          <p class="small">Pick two random points of the path. If the straight way between them is free, it replaces the piece in between. Repeat.</p>
        </div>
        ${ppTraps([
          "The new vertex is at distance $d$ from $q_{nn}$ (or $q_s$ itself, if closer) — $q_s$ is only the direction.",
          "Without the goal samples the tree would hit the goal exactly with probability 0.",
        ])}`,
      setup: (root) => rbWRrt(root),
      check: [
        { q: "What does RRT do with a random sample $q_s$?", opts: ["Extends the nearest vertex by a step towards it", "Adds it to the tree directly", "Connects it to the $k$ nearest vertices", "Connects it to the start"], why: "$k$ nearest neighbours is PRM." },
        { q: "Why does RRT explore new regions quickly?", opts: ["Vertices at the border have large Voronoi regions and are often the nearest", "It uses an admissible heuristic", "It stores the free space", "It starts at the obstacles"], why: "The Voronoi bias." },
        { q: "What does RRT-Connect do?", opts: ["Grows two trees towards each other", "Connects all vertices", "Rewires the tree for lower cost", "Samples only near obstacles"], why: "Rewiring is RRT*." },
        { q: "Is the path of an RRT optimal?", opts: ["No, therefore it is smoothed", "Yes, always", "Yes, if $d$ is small", "Yes, with goal sampling"], why: "The first way found is never improved." },
        { q: "The drawback of checking an edge only at sampled configurations?", opts: ["It can miss a thin obstacle between two samples", "It is slower than CCD", "It reports collisions that do not exist", "It needs a voxel grid"], why: "The step has to be small enough." },
      ],
    },
    {
      id: "6.9", title: "RRT*: optimal trees", short: "RRT*", about: "Choose the cheapest parent, then rewire the neighbours",
      html: () => `
        ${ppGist([
          "<b>RRT*</b> improves the tree as it grows and is <b>asymptotically optimal</b>: with more samples the path tends to the shortest one.",
          "New vertex $q_{new}$ (Steer). Look at all vertices within the radius $r$ (Near). <b>1. Choose as parent</b> the one with the cheapest total way to $q_{new}$, not simply the nearest.",
          "<b>2. Rewire:</b> for every neighbour, if the way over $q_{new}$ is cheaper than its present one, make $q_{new}$ its parent.",
          "Price: 10 to 30 times slower than RRT, and grown from one side only.",
        ])}
        ${pw("star", `${pslider("n", "samples", 50, 1000, 50, 400)}${pslider("r", "radius r", 0.5, 2, 0.1, 1)}<div class="lw-btns">${pbtn("new", "New samples", "primary")}</div>`, { wide: true })}
        <div class="card">
          <h3>One step by hand</h3>
          <p class="small">The tree starts at $q_1$ with the edges $q_1q_2$ (2), $q_2q_3$ (1), $q_2q_4$ (10), $q_2q_5$ (3), $q_5q_6$ (1). A new vertex $q_{new}$ has $q_4$, $q_5$ and $q_6$ within the radius, at the distances 3, 5 and 2.</p>
          <table class="len-terms"><thead><tr><th>Neighbour</th><th>Its cost</th><th>As parent of $q_{new}$</th><th>Over $q_{new}$ instead</th><th></th></tr></thead><tbody>
            <tr><td>$q_4$</td><td>$2 + 10 = 12$</td><td>$12 + 3 = 15$</td><td>$8 + 3 = 11 \\lt 12$</td><td><b>rewire</b></td></tr>
            <tr><td>$q_5$</td><td>$2 + 3 = 5$</td><td>$5 + 5 = 10$</td><td>$8 + 5 = 13 > 5$</td><td>keep</td></tr>
            <tr><td>$q_6$</td><td>$5 + 1 = 6$</td><td>$6 + 2 = \\mathbf 8$</td><td>—</td><td><b>parent</b></td></tr>
          </tbody></table>
          <p class="small">$q_{new}$ gets the parent $q_6$ and the cost 8. Then the edge $q_2q_4$ is replaced by $q_{new}q_4$; $q_4$ now costs 11.</p>
        </div>
        ${ppTraps([
          "The nearest neighbour only decides <b>where</b> the new vertex goes. Its parent is the one with the smallest <b>total cost</b> from the start.",
          "Rewiring compares cost($q_{new}$) + edge with the neighbour's present cost — with the <b>new</b> cost of $q_{new}$, after its parent is chosen.",
          "The tree stays a tree: rewiring <b>removes</b> the old parent edge.",
        ])}`,
      setup: (root) => rbWStar(root),
      check: [
        { q: "Which vertex becomes the parent of $q_{new}$ in RRT*?", opts: ["The one within $r$ that gives the smallest cost from the start", "Always the nearest one", "The start", "The one with the most children"], why: "MinCostPath." },
        { q: "cost($q_{new}$) = 7, a neighbour has cost 12 and is 4 away. Rewire?", opts: ["Yes, $11 \\lt 12$", "No, $11 \\lt 12$", "Yes, because $4 \\lt 7$", "No, because it already has a parent"], why: "The way over $q_{new}$ is cheaper; the old parent edge goes." },
        { q: "What does \"asymptotically optimal\" mean?", opts: ["The cost tends to the optimum as the number of samples grows", "The first path is optimal", "It stops at the optimum", "The path is at most twice as long"], why: "RRT does not have this property." },
        { q: "What is the price of RRT* against RRT?", opts: ["Clearly longer computing time", "It is not probabilistically complete", "It needs a voxel grid", "It only works in 2-D"], why: "About 10–30 times slower, by the neighbour searches and extra collision checks." },
      ],
    },
    {
      id: "6.10", title: "Constraints and narrow passages", short: "Constraints", about: "Projecting samples with $J^+$; Dynamic Domain RRT; bridge sampling",
      html: () => `
        ${ppGist([
          "<b>Constraints</b> (keep the tray level) leave only a lower-dimensional part of $C$ valid. Random samples practically never hit it — they have to be <b>projected</b> onto it.",
          "<b>Randomised gradient descent</b>: try random neighbours, keep one if its error is smaller. <b>First-order retraction</b>: $q_s \\leftarrow q_s - J^+(q_s)\\,\\Delta x_{err}$ until the error is small.",
          "<b>Narrow passages</b> are the weak spot of all sampling-based planners: their share of the volume is tiny.",
          "Remedies: <b>Dynamic Domain RRT</b> (do not waste samples beyond walls) and <b>bridge sampling</b> (look for free points between two blocked ones).",
        ])}
        ${pw("proj", `${pslider("c", "height c", -1.4, 1.4, 0.1, 0.8)}<div class="lw-btns">${pbtn("one", "Sample and project", "primary")}${pbtn("many", "30 samples")}</div>`, { wide: true })}
        <div class="card">
          <h3>The two projections</h3>
          <table class="len-terms"><thead><tr><th>Method</th><th>Step</th><th>Needs</th></tr></thead><tbody>
            <tr><td><b>Randomised gradient descent</b></td><td>random $q'$ near $q_s$; take it if its error is smaller; give up after a maximum number of tries</td><td>only the forward kinematics</td></tr>
            <tr><td><b>First-order retraction</b></td><td>error $\\Delta x_{err}$ in the constrained coordinates, back with the pseudoinverse</td><td>the Jacobian — the same step as numerical IK in ${rbSee("3.4")}</td></tr>
          </tbody></table>
        </div>
        ${pw("bridge", `${pseg("m", [["uni", "uniform"], ["bridge", "bridge"]], "bridge")}${pslider("g", "width of the gap", 0.2, 2, 0.1, 0.5)}<div class="lw-btns">${pbtn("new", "New samples")}</div>`)}
        <div class="card">
          <h3>Two answers to narrow passages</h3>
          ${ppFacts([
            ["Dynamic Domain RRT", "In a normal RRT, vertices at a wall have large Voronoi regions behind it and are chosen again and again, always colliding. So each vertex gets a radius, at first $\\infty$; after a failed extension it shrinks to $R$. A sample farther from its nearest vertex than that radius is rejected."],
            ["Bridge sampling", "Draw $q_1$ in $C_{obs}$, then $q_2$ close to it, also in $C_{obs}$. If the middle $q_3 = \\frac12(q_1 + q_2)$ is free, keep it: it lies between two obstacles."],
          ])}
          <p class="small">Combine bridge samples with uniform ones; alone they would leave open areas empty. Libraries with these planners: OMPL, Simox.</p>
        </div>
        ${ppTraps([
          "A bridge needs both ends in <b>obstacles</b> and the middle <b>free</b> — not the other way round.",
          "After projecting, the configuration still has to be checked for collisions.",
        ])}`,
      setup: (root) => { rbWProj(root); rbWBridge(root); },
      check: [
        { q: "Why must samples be projected under an equality constraint?", opts: ["The valid configurations have lower dimension, so random samples practically never hit them", "They are always in collision", "The tree would get too large", "The goal is unknown"], why: "Volume 0 in $C$." },
        { q: "The step of first-order retraction?", opts: ["$q_s \\leftarrow q_s - J^+(q_s)\\Delta x_{err}$", "$q_s \\leftarrow q_s + \\Delta x_{err}$", "$q_s \\leftarrow J\\,\\Delta x_{err}$", "$q_s \\leftarrow \\frac12(q_1 + q_2)$"], why: "The error in the workspace is mapped to the joints." },
        { q: "When does bridge sampling keep a sample?", opts: ["Both end points in $C_{obs}$, the middle in $C_{free}$", "Both end points free, the middle in $C_{obs}$", "All three free", "When it is close to the goal"], why: "Typical of a narrow passage." },
        { q: "What does Dynamic Domain RRT limit?", opts: ["How far from a boundary vertex samples are accepted", "The number of vertices", "The step width $d$", "The number of neighbours"], why: "The radius is $\\infty$ at first and $R$ after a failed extension." },
      ],
    },
  ],
});
