// Robotics I, chapter 7: Grasping — contact models and the friction cone, wrenches, equilibrium, force
// and form closure, the grasp wrench space and its ε quality, grasp planning (forward planning, boxes,
// superquadrics, medial axis), taxonomies and grasping with ARMAR.
// The planar grasps are computed, not drawn: convex hull of the contact wrenches (fx, fy, τ) and the
// distance from the origin to its nearest facet. Friction-cone edges are n ± μt with |n| = 1, as on
// the slides (not normalised to length 1).

/* ---------------------------------------------------------------- Planar grasps */

const rbCross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const rbDot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
// The rectangle of the lecture's examples (4 wide, 6 high) and a disc. s runs 0 … 20 counter-clockwise
// from the lower left corner; gives the contact point p and the inward normal n.
const RB_GOBJ = {
  rect: { name: "rectangle", at: (s) => (s < 4 ? [[-2 + s, -3], [0, 1]] : s < 10 ? [[2, -3 + s - 4], [-1, 0]] : s < 14 ? [[2 - (s - 10), 3], [0, -1]] : [[-2, 3 - (s - 14)], [1, 0]]), svg: (P) => `<rect x="${P.X(-2)}" y="${P.Y(3)}" width="${P.X(2) - P.X(-2)}" height="${P.Y(-3) - P.Y(3)}" class="rb-plane"/>` },
  disc: { name: "disc", at: (s) => { const a = (s / 20) * 2 * Math.PI - Math.PI / 2; return [[2.5 * Math.cos(a), 2.5 * Math.sin(a)], [-Math.cos(a), -Math.sin(a)]]; }, svg: (P) => `<circle cx="${P.X(0)}" cy="${P.Y(0)}" r="${P.X(2.5) - P.X(0)}" class="rb-plane"/>` },
};
// The wrenches at a contact: the two edges of the friction cone, or just the normal without friction.
function rbContactWrenches([p, n], mu) {
  const t = [-n[1], n[0]];
  return (mu > 0 ? [-mu, mu] : [0]).map((m) => { const f = [n[0] + m * t[0], n[1] + m * t[1]]; return [f[0], f[1], p[0] * f[1] - p[1] * f[0]]; });
}
// Facets of the convex hull of points in R³ (every plane through three of them with all others on one
// side): { n: outward unit normal, d: distance from the origin (negative: origin outside), pts }.
function rbHull3(W) {
  const out = [];
  for (let i = 0; i < W.length; i++) for (let j = i + 1; j < W.length; j++) for (let k = j + 1; k < W.length; k++) {
    const u = W[j].map((x, a) => x - W[i][a]), v = W[k].map((x, a) => x - W[i][a]);
    let n = rbCross3(u, v); const L = Math.hypot(...n);
    if (L < 1e-9) continue;
    n = n.map((x) => x / L);
    const s = W.map((w) => rbDot(n, w) - rbDot(n, W[i]));
    const lo = Math.min(...s), hi = Math.max(...s);
    if (hi < 1e-9 && lo > -1e-9) return []; // all in one plane: no volume
    if (hi < 1e-9) out.push({ n, d: rbDot(n, W[i]), pts: [W[i], W[j], W[k]] });
    else if (lo > -1e-9) out.push({ n: n.map((x) => -x), d: -rbDot(n, W[i]), pts: [W[i], W[j], W[k]] });
  }
  return out;
}
// ε quality: radius of the largest ball around the origin inside the hull; 0 if the origin is not inside.
const rbEps = (W) => { const F = rbHull3(W); return F.length ? Math.max(0, Math.min(...F.map((f) => f.d))) : 0; };

function rbWGrasp(root, key, { presets, c, mu, shape = "rect", eps = false }) {
  const { w, fig, read, on } = ppW(root, key);
  const st = { shape, mu, n: c.length, c1: c[0], c2: c[1], c3: c[2] ?? 8, c4: c[3] ?? 17, r: 1 };
  const calc = (cs, r) => cs.flatMap((s) => rbContactWrenches(RB_GOBJ[st.shape].at(s), st.mu)).map(([a, b, t]) => [a, b, t / r]);
  const draw = () => {
    lenOut(w, "mu", rbN(st.mu, 2)); [1, 2, 3, 4].forEach((i) => { lenOut(w, "c" + i, rbN(st["c" + i], 1)); $(`.rb-c${i}`, w).hidden = i > st.n; });
    if (eps) lenOut(w, "r", rbN(st.r, 1));
    const cs = [1, 2, 3, 4].slice(0, st.n).map((i) => st["c" + i]), O = RB_GOBJ[st.shape];
    const W = calc(cs, st.r), F = rbHull3(W), e = rbEps(W), ok = e > 1e-6;
    const P = rbFrame(200, 230, [-3.83, 3.83], [-4.4, 4.4], { l: 0, r: 0, t: 0, b: 0 });
    const pic = cs.map((s, i) => {
      const [p, n] = O.at(s), t = [-n[1], n[0]], q = (m, L) => [P.X(p[0] + L * (n[0] + m * t[0])), P.Y(p[1] + L * (n[1] + m * t[1]))], x = P.X(p[0]), y = P.Y(p[1]);
      return `${st.mu > 0 ? `<polygon points="${x},${y} ${q(st.mu, 1.3)} ${q(-st.mu, 1.3)}" class="rb-cone"/>` : ""}${arrowSVG(P.X(p[0] - 0.95 * n[0]), P.Y(p[1] - 0.95 * n[1]), x, y, "rb-v", 3, 9)}<text x="${P.X(p[0] - 1.2 * n[0])}" y="${P.Y(p[1] - 1.2 * n[1]) + 4}" text-anchor="middle" class="rb-jl">${i + 1}</text>`;
    }).join("");
    const big = Math.max(1, ...W.map((v) => Math.hypot(...v))), V = rbView(110, 118, 88 / big, 35, 20), o = V.p([0, 0, 0]);
    const ax = [[1, 0, 0, "fx"], [0, 1, 0, "fy"], [0, 0, 1, st.r === 1 ? "τ" : "τ/r"]].map(([a, b, c2, l]) => { const q = V.p([a, b, c2].map((x) => x * big * 0.95)); return `${arrowSVG(...o, ...q, "ax", 1.4, 7)}<text x="${q[0] + 5}" y="${q[1] + 3}" class="ax-t">${l}</text>`; }).join("");
    fig.innerHTML = `<div class="gk-two rb-even"><svg class="lw-svg" viewBox="0 0 200 230" role="img" aria-label="Object with contacts and friction cones">${O.svg(P)}<circle cx="${P.X(0)}" cy="${P.Y(0)}" r="3" class="rb-orig"/>${pic}</svg>
      <svg class="lw-svg" viewBox="0 0 220 230" role="img" aria-label="Convex hull of the contact wrenches">${F.map((f) => `<polygon points="${f.pts.map((v) => V.p(v).map((x) => x.toFixed(1))).join(" ")}" class="rb-facet ${ok ? "" : "bad"}"/>`).join("")}${ax}
        ${W.map((v) => { const q = V.p(v); return `<line x1="${o[0]}" y1="${o[1]}" x2="${q[0]}" y2="${q[1]}" class="guide"/><circle cx="${q[0]}" cy="${q[1]}" r="3.5" class="rb-th"/>`; }).join("")}
        ${eps && ok ? `<circle cx="${o[0]}" cy="${o[1]}" r="${(e * 88) / big}" class="rb-ball"/>` : ""}</svg></div>`;
    let rob = "";
    if (eps) { const rnd = rbRng(7); let g = 0; for (let i = 0; i < 200; i++) if (rbEps(calc(cs.map((s) => (s + (rnd() - 0.5) * 2 + 20) % 20), st.r)) > 1e-6) g++; rob = `${rbN(g / 2, 0)} %`; }
    read.innerHTML = `<p><b class="${ok ? "" : "rb-err-t"}">${ok ? (st.mu > 0 ? "Force closure" : "Form closure") : st.mu > 0 ? "No force closure" : "No form closure"}</b></p>
      ${rbVals([["contact wrenches", W.length], ...(eps ? [["quality ε", rbN(e, 3)], ["still closed with contacts ±1 off", rob]] : [])])}
      <p class="small">${ok ? "The origin lies <b>inside</b> the convex hull of the contact wrenches: every direction of wrench can be produced." : !F.length ? "The wrenches lie in one plane (or fewer dimensions): some direction cannot be produced at all." : "The origin is not inside the hull: against some wrench the contacts can do nothing."}
        ${st.shape === "disc" && st.mu === 0 ? "On a disc every normal goes through the centre, so without friction no torque ever arises." : ""}</p>`;
  };
  presets.forEach(([a, , o]) => on(a, () => {
    Object.assign(st, o);
    Object.entries(o).forEach(([k, v]) => { const i = $(`input[data-k="${k}"]`, w), s = $(`[data-seg="${k}"]`, w); if (i) i.value = v; if (s) lenSetSeg(s, v); });
    draw();
  }));
  lenWire(w, st, draw);
  draw();
}
const rbGraspCtl = ({ presets, c, mu, shape = "rect", eps = false }) => `<div class="lw-btns">${presets.map(([a, l]) => pbtn(a, l)).join("")}</div>
  ${pseg("shape", Object.entries(RB_GOBJ).map(([k, o]) => [k, o.name]), shape)}${pseg("n", [[2, "2 contacts"], [3, "3"], [4, "4"]], c.length)}${pslider("mu", "friction μ", 0, 1.2, 0.05, mu)}
  ${[1, 2, 3, 4].map((i) => `<div class="rb-c${i}">${pslider("c" + i, "contact " + i, 0, 19.5, 0.5, c[i - 1] ?? (i === 3 ? 8 : 17))}</div>`).join("")}${eps ? pslider("r", "torque scale r", 1, 5, 0.5, 1) : ""}`;
const RB_G_FORCE = { c: [2, 12], mu: 0.5, presets: [
  ["ex", "lecture example", { shape: "rect", n: 2, c1: 2, c2: 12, mu: 0.5 }], ["side", "shifted", { shape: "rect", n: 2, c1: 0.5, c2: 10.5, mu: 0.5 }], ["none", "no friction", { shape: "rect", n: 2, c1: 2, c2: 12, mu: 0 }]] };
const RB_G_FORM = { c: [13, 3, 15, 5], mu: 0, presets: [
  ["ex", "lecture example", { shape: "rect", n: 4, c1: 13, c2: 3, c3: 15, c4: 5, mu: 0 }], ["mid", "all centred", { shape: "rect", n: 4, c1: 12, c2: 2, c3: 17, c4: 7, mu: 0 }], ["disc", "disc", { shape: "disc", n: 4, c1: 0, c2: 5, c3: 10, c4: 15, mu: 0 }]] };
const RB_G_EPS = { c: [2, 12], mu: 0.5, eps: true, presets: [
  ["mid", "through the centre", { shape: "rect", n: 2, c1: 2, c2: 12, mu: 0.5 }], ["edge", "near the edge", { shape: "rect", n: 2, c1: 0.5, c2: 13.5, mu: 0.5 }], ["three", "three fingers", { shape: "rect", n: 3, c1: 1, c2: 3, c3: 12, mu: 0.5 }]] };

/* ---------------------------------------------------------------- 7.1 Friction cone */

function rbWCone(root) {
  const { w, fig, read } = ppW(root, "cone");
  const st = { mu: 0.5, a: 15, f: 10 };
  const draw = () => {
    lenOut(w, "mu", rbN(st.mu, 2)); lenOut(w, "a", `${st.a}°`); lenOut(w, "f", `${st.f} N`);
    const fn = st.f * Math.cos(rbRad(st.a)), ft = st.f * Math.sin(rbRad(st.a)), al = Math.atan(st.mu), ok = Math.abs(ft) <= st.mu * fn + 1e-9;
    const cx = 150, cy = 80, H = 110, x = Math.tan(al) * H, L = 40 + st.f * 4;
    const tx1 = cx + L * Math.sin(rbRad(st.a)), ty = cy + L * Math.cos(rbRad(st.a));
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 300 220" role="img" aria-label="Friction cone and contact force"><rect x="20" y="${cy}" width="260" height="134" rx="6" class="rb-plane"/>
      <path d="M${cx},${cy}L${cx - x},${cy + H}L${cx + x},${cy + H}Z" class="rb-cone"/><line x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy + H}" class="guide"/><path d="M${cx - 34},22 Q${cx},16 ${cx + 34},22 L${cx + 20},62 Q${cx},100 ${cx - 20},62 Z" class="rb-finger"/>
      ${arrowSVG(cx, cy, tx1, ty, ok ? "rb-v" : "rb-force", 3.5, 11)}<text x="${tx1 + 8}" y="${ty}" class="rb-jl">f</text><text x="${cx - 8}" y="${cy + H + 14}" text-anchor="end" class="cap">f<tspan dy="3" font-size="9">n</tspan></text></svg>`;
    read.innerHTML = `${rbVals([["normal part f<sub>n</sub>", `${rbN(fn, 2)} N`], ["tangential part f<sub>t</sub>", `${rbN(Math.abs(ft), 2)} N`], ["allowed: μ·f<sub>n</sub>", `${rbN(st.mu * fn, 2)} N`], ["opening angle α = arctan μ", `${rbN(rbDeg(al), 1)}°`]])}
      <p><b class="${ok ? "" : "rb-err-t"}">${ok ? "The contact holds" : "The finger slips"}</b></p><p class="small">Only the <b>angle</b> decides: pressing harder in the same direction changes $f_t$ and $\\mu f_n$ alike.</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 7.7 Medial axis of a silhouette */

const RB_SIL = {
  box: [[1, 2], [7, 2], [7, 6], [1, 6]],
  ell: [[1, 1], [7, 1], [7, 3], [3, 3], [3, 7], [1, 7]],
  bottle: [[2.4, 0.6], [5.6, 0.6], [5.6, 4.6], [4.6, 5.6], [4.6, 7.4], [3.4, 7.4], [3.4, 5.6], [2.4, 4.6]],
};
function rbInside(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c; }
  return c;
}
// Grid points whose largest inscribed disc touches the outline at two places seen under ≥ ang degrees.
function rbMedial(poly, ang, h = 0.08) {
  const out = [];
  for (let x = h / 2; x < 8; x += h) for (let y = h / 2; y < 8; y += h) {
    const p = [x, y];
    if (!rbInside(p, poly)) continue;
    const near = poly.map((a, i) => { const b = poly[(i + 1) % poly.length], d = [b[0] - a[0], b[1] - a[1]], t = Math.max(0, Math.min(1, ((x - a[0]) * d[0] + (y - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2))); const q = [a[0] + t * d[0], a[1] + t * d[1]]; return { q, r: rbLen2(p, q) }; });
    const r = Math.min(...near.map((c) => c.r)), T = near.filter((c) => c.r < r + h * 1.05);
    let best = 0, pair = null;
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const u = [T[i].q[0] - x, T[i].q[1] - y], v = [T[j].q[0] - x, T[j].q[1] - y], g = rbDeg(Math.acos(Math.max(-1, Math.min(1, rbDot(u, v) / (T[i].r * T[j].r))))); if (g > best) { best = g; pair = [T[i].q, T[j].q]; } }
    if (best >= ang && r > 0.15) out.push({ p, r, ang: best, pair });
  }
  return out;
}
function rbWMedial(root) {
  const { w, fig, read } = ppW(root, "medial");
  const st = { s: "bottle", ang: 60, at: [4, 6.6] };
  const draw = () => {
    lenOut(w, "ang", `${st.ang}°`);
    const poly = RB_SIL[st.s], P = rbMapFrame(), M = rbMedial(poly, st.ang), m = M.length ? M.reduce((b, c) => (rbLen2(c.p, st.at) < rbLen2(b.p, st.at) ? c : b)) : null, opp = m && m.ang > 150;
    const arrow = (q) => { const L = rbLen2(q, m.p), o = [(q[0] - m.p[0]) / L, (q[1] - m.p[1]) / L]; return arrowSVG(P.X(q[0] + 0.9 * o[0]), P.Y(q[1] + 0.9 * o[1]), P.X(q[0]), P.Y(q[1]), opp ? "rb-v" : "rb-force", 3.5, 10); };
    fig.innerHTML = `<svg class="lw-svg rb-heat" viewBox="0 0 300 300" role="img" aria-label="Medial axis of a silhouette"><rect x="6" y="6" width="288" height="288" class="rb-cspace"/><polygon points="${rbPts(P, poly)}" class="rb-plane"/>
      <path d="${M.map(({ p }) => `M${(P.X(p[0]) - 1.6).toFixed(1)},${(P.Y(p[1]) - 1.6).toFixed(1)}h3.2v3.2h-3.2Z`).join("")}" class="rb-vor"/>
      ${m ? `<circle cx="${P.X(m.p[0])}" cy="${P.Y(m.p[1])}" r="${m.r * (P.X(1) - P.X(0))}" class="rb-ball"/>${m.pair.map(arrow).join("")}<circle cx="${P.X(m.p[0])}" cy="${P.Y(m.p[1])}" r="4" class="rb-th"/>` : ""}</svg>`;
    const svg = $("svg", fig);
    svg.onclick = (e) => { const r = svg.getBoundingClientRect(); st.at = [(((e.clientX - r.left) / r.width) * 300 - 6) / 36, 8 - (((e.clientY - r.top) / r.height) * 300 - 6) / 36]; draw(); };
    read.innerHTML = `${m ? rbVals([["radius of the disc", rbN(m.r, 2)], ["angle between the contacts", `${rbN(m.ang, 0)}°`]]) : ""}
      <p class="small">${opp ? "The two contacts lie <b>opposite</b> each other: a good place for a parallel jaw, if the opening of $2r$ fits." : "The contacts are not opposite each other; two fingers would slip off here."} Click near another point of the axis. A larger minimum angle drops the branches into the corners and leaves the useful middle parts.</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- Chapter */

ROB_CHAPTERS.push({
  n: 7, title: "Grasping",
  headline: "When does an object stay <span class=\"accent\">in the hand</span>?",
  intro: "A grasp is a set of contacts. Each contact can only push, within its friction cone; together they have to balance gravity and every disturbance. The convex hull of the contact wrenches answers whether they can, and how well. Then: how to find good grasps in the first place.",
  sections: [
    {
      id: "7.1", title: "Contacts and friction", short: "Contacts", about: "Fingertip model, three contact models, Coulomb friction and the friction cone",
      html: () => `
        ${ppGist([
          "<b>Fingertip model</b>: a grasp is described only by its <b>contact points</b> with the object, not by the hand's kinematics. Simple and hand-independent — but the grasp may turn out unreachable for a real hand.",
          "<b>Analysis</b>: given object and contacts, is the grasp stable? <b>Synthesis</b>: given the object (and task), find contacts.",
          "Three contact models: <b>point without friction</b> (normal force only), <b>point with friction</b> (hard finger: normal and tangential force), <b>soft contact</b> (additionally a torque about the normal).",
          "<b>Coulomb</b>: no slipping as long as $\\lVert f_t\\rVert \\le \\mu f_n$ — the force stays in the <b>friction cone</b> with the half-angle $\\alpha = \\arctan\\mu$.",
        ])}
        ${pw("cone", `${pslider("mu", "friction μ", 0.1, 1.2, 0.05, 0.5)}${pslider("a", "angle of the force", -60, 60, 1, 15)}${pslider("f", "force", 2, 20, 1, 10)}`)}
        <div class="card">
          <h3>The three models</h3>
          <table class="len-terms"><thead><tr><th>Model</th><th>Forces</th><th>In 3-D</th></tr></thead><tbody>
            <tr><td>Point contact <b>without</b> friction</td><td>along the inward normal only, $f_n \\ge 0$</td><td>1 component</td></tr>
            <tr><td>Point contact <b>with</b> friction (hard)</td><td>any force in the friction cone</td><td>3 components</td></tr>
            <tr><td><b>Soft</b> contact</td><td>the same plus a limited torque about the normal</td><td>4 components</td></tr>
          </tbody></table>
          <p class="small">All of them can only <b>push</b>. Static friction (nothing moves yet) is greater than kinetic friction (already sliding); grasps rely on the static coefficient $\\mu$, which depends on the pair of materials.</p>
        </div>
        ${ppTraps([
          "$\\alpha = \\arctan\\mu$ is the angle from the <b>normal</b> to the edge; the whole cone opens by $2\\alpha$.",
          "Pressing harder does not help if the force points out of the cone.",
        ])}`,
      setup: (root) => rbWCone(root),
      check: [
        { q: "When does a contact not slip?", opts: ["$\\lVert f_t\\rVert \\le \\mu f_n$", "$f_n \\le \\mu\\lVert f_t\\rVert$", "$\\lVert f_t\\rVert \\ge \\mu f_n$", "$f_n = f_t$"], why: "Coulomb friction." },
        { q: "$\\mu = 1$. What is the half-angle of the friction cone?", opts: ["45°", "90°", "30°", "57.3°"], why: "$\\arctan1 = 45^\\circ$." },
        { q: "What can a soft contact transmit beyond a hard one with friction?", opts: ["A torque about the contact normal", "Pulling forces", "A torque about every axis", "Nothing"], why: "Because of its contact area." },
        { q: "The fingertip model describes a grasp by …", opts: ["its contact points on the object", "the joint angles of the hand", "the pose of the wrist", "the grasp type"], why: "The hand's kinematics is left out." },
      ],
    },
    {
      id: "7.2", title: "Wrenches", short: "Wrenches", about: "Force and torque in one vector; wrench cones and the grasp matrix",
      html: () => `
        ${ppGist([
          "A <b>wrench</b> joins force and torque: planar $w = (f_x, f_y, \\tau)^\\top \\in \\mathbb R^3$, spatial $w = (f, \\tau)^\\top \\in \\mathbb R^6$ with $\\tau = p \\times f$.",
          "In the plane: $\\tau = p_xf_y - p_yf_x$.",
          "A 3-D friction cone is approximated by a <b>pyramid</b> with $k$ edges $f_1, \\dots, f_k$. Each edge gives a wrench; all wrenches a contact can produce are their <b>positive combinations</b> (the wrench cone).",
          "The columns of the <b>grasp matrix</b> $G$ are these wrenches: $w = G\\,k$ with $k \\ge 0$.",
        ])}
        <div class="card">
          <h3>Positive combinations</h3>
          ${tx(`\\operatorname{pos}\\{w_1, \\dots, w_m\\} = \\Big\\{\\sum_i k_iw_i \\;\\Big|\\; k_i \\ge 0\\Big\\},\\qquad \\operatorname{conv}\\{w_1, \\dots, w_m\\} = \\Big\\{\\sum_i k_iw_i \\;\\Big|\\; k_i \\ge 0,\\ \\sum_i k_i = 1\\Big\\}`)}
          <p class="small">pos: contacts may press as hard as they like. conv: the total force is limited. The first answers <b>whether</b> a grasp holds, the second <b>how well</b>.</p>
          <h3>How many columns has $G$?</h3>
          <table class="len-terms"><thead><tr><th>$n$ contacts</th><th>Columns</th></tr></thead><tbody>
            <tr><td>without friction</td><td>$n$ (one normal each)</td></tr>
            <tr><td>planar, with friction</td><td>$2n$ (two edges each)</td></tr>
            <tr><td>spatial, with friction</td><td>$k\\,n$ ($k$ edges of the pyramid)</td></tr>
          </tbody></table>
        </div>
        <div class="card">
          <h3>Worked: two contacts with friction</h3>
          <p class="small">$p_1 = (0, 3)$ presses down, $p_2 = (0, -3)$ presses up. Edges of the cones: normal $\\pm\\mu$ · tangent. For $p_1$ and the edge $f = (-\\mu, -1)$: $\\tau = 0\\cdot(-1) - 3\\cdot(-\\mu) = 3\\mu$.</p>
          ${tx(`G = \\begin{pmatrix}w_{11} & w_{12} & w_{21} & w_{22}\\end{pmatrix} = \\begin{pmatrix}-\\mu & \\mu & -\\mu & \\mu\\\\ -1 & -1 & 1 & 1\\\\ 3\\mu & -3\\mu & -3\\mu & 3\\mu\\end{pmatrix}`)}
        </div>
        ${ppTraps([
          "The torque depends on the <b>reference point</b>. The centre of mass is the usual choice.",
          "Order in the cross product: $p \\times f$, not $f \\times p$ — else every torque has the wrong sign.",
        ])}`,
      check: [
        { q: "Planar contact $p = (2, 1)$, force $f = (0, 3)$. The wrench?", opts: ["$(0, 3, 6)^\\top$", "$(0, 3, -6)^\\top$", "$(0, 3, 3)^\\top$", "$(2, 1, 6)^\\top$"], why: "$\\tau = p_xf_y - p_yf_x = 2\\cdot3 - 1\\cdot0 = 6$." },
        { q: "The dimension of a wrench in space?", opts: ["6", "3", "4", "12"], why: "Three forces and three torques." },
        { q: "Three planar contacts with friction: how many columns has $G$?", opts: ["6", "3", "9", "12"], why: "Two cone edges per contact." },
        { q: "What distinguishes the convex hull from the positive hull?", opts: ["The weights sum to 1", "The weights may be negative", "It only holds in the plane", "Nothing"], why: "So the total force is limited." },
      ],
    },
    {
      id: "7.3", title: "Equilibrium and force closure", short: "Force closure", about: "Balance one wrench or all of them; positive spanning; the test with $G$",
      html: () => `
        ${ppGist([
          "<b>Equilibrium</b>: the contact wrenches balance <b>one</b> external wrench: $\\sum w_i + w_{ext} = 0$, i.e. there is $k \\ge 0$ with $Gk + w_{ext} = 0$.",
          "<b>Force closure</b>: they can balance <b>every</b> external wrench — the wrenches <b>positively span</b> the whole wrench space, $\\operatorname{pos}\\{w_i\\} = \\mathbb R^d$.",
          "Test: $\\operatorname{rank}G = d$ <b>and</b> there is $k > 0$ (all strictly positive) with $Gk = 0$. Equivalent: the origin lies strictly <b>inside</b> the convex hull of the $w_i$.",
          "To span $\\mathbb R^d$ positively at least $d + 1$ vectors are needed: 4 in the plane, 7 in space.",
        ])}
        ${pw("grasp", rbGraspCtl(RB_G_FORCE), { wide: true })}
        <div class="card">
          <h3>Worked: is the two-contact grasp force closed?</h3>
          <p class="small">With $G$ of ${rbSee("7.2")} and $\\mu > 0$: the rank is 3 (the determinant of the first three columns is $-12\\mu^2 \\ne 0$). And $k = (1, 1, 1, 1)^\\top$ gives $Gk = 0$: all four entries positive. So <b>yes</b>, for every $\\mu > 0$.</p>
          <p class="small">For $\\mu = 0$ only $(0, -1, 0)$ and $(0, 1, 0)$ are left: rank 1, no force closure. The object can be pulled out sideways.</p>
          <p class="small">For two planar contacts with friction there is a geometric test: the line joining them has to lie strictly <b>inside both friction cones</b>.</p>
        </div>
        ${ppTraps([
          "A grasp that holds the object against gravity is in equilibrium, not automatically force closed.",
          "$k \\ge 0$ with some zeros is not enough for $Gk = 0$ in the test; $k = 0$ always solves it.",
        ])}`,
      setup: (root) => { rbWGrasp(root, "grasp", RB_G_FORCE); },
      check: [
        { q: "What does force closure mean?", opts: ["Every external wrench can be balanced", "Gravity is balanced", "The object cannot move even without friction", "The fingers are closed"], why: "The third answer is form closure." },
        { q: "How many wrenches are needed at least to span $\\mathbb R^3$ positively?", opts: ["4", "3", "6", "2"], why: "$d + 1$." },
        { q: "The algebraic test for force closure?", opts: ["Full rank of $G$ and some $k > 0$ with $Gk = 0$", "$\\det G = 0$", "$Gk = 0$ only for $k = 0$", "$G$ is orthogonal"], why: "Full rank to span everything, positive $k$ because contacts only push." },
        { q: "Where does the origin lie for a force-closed grasp?", opts: ["Strictly inside the convex hull of the contact wrenches", "On its boundary", "Outside it", "Nothing can be said"], why: "On the boundary there is a direction without resistance." },
      ],
    },
    {
      id: "7.4", title: "Form closure and the number of contacts", short: "Form closure", about: "Closure by geometry alone; 4 or 7 contacts; exceptional objects",
      html: () => `
        ${ppGist([
          "<b>Form closure</b>: the object is immobilised by the <b>geometry</b> of the contacts alone — force closure with <b>frictionless</b> contacts.",
          "It is stricter: form closure $\\Rightarrow$ force closure $\\Rightarrow$ equilibrium, not the other way round.",
          "Contacts needed for form closure: <b>4</b> in the plane, at least <b>7</b> in space.",
          "<b>Exceptional objects</b> can never be form closed: circle, sphere, all surfaces of revolution — they can always turn.",
        ])}
        ${pw("form", rbGraspCtl(RB_G_FORM), { wide: true })}
        <div class="card">
          <h3>How many contacts?</h3>
          <div class="nm-scroll"><table class="len-terms"><thead><tr><th></th><th>Plane</th><th>Space</th></tr></thead><tbody>
            <tr><td><b>Form closure</b> (no friction)</td><td>4 necessary and sufficient</td><td>7 necessary; sufficient: 7 for polyhedra, 12 in general</td></tr>
            <tr><td><b>Force closure</b> (friction)</td><td>2 necessary, 3 sufficient</td><td>necessary: 3 hard or 2 soft; 4 sufficient</td></tr>
          </tbody></table></div>
          <p class="small">All for non-exceptional objects. "Sufficient" means: with so many, a suitable placement <b>exists</b> — not that every placement works.</p>
          <h3>Worked: four contacts without friction</h3>
          <p class="small">$p_1 = (-1, 3)$ and $p_3 = (-2, 2)$ push down and to the right, $p_2 = (1, -3)$ and $p_4 = (2, -2)$ up and to the left:</p>
          ${tx(`w_1 = \\begin{pmatrix}0\\\\-1\\\\1\\end{pmatrix},\\ w_2 = \\begin{pmatrix}0\\\\1\\\\1\\end{pmatrix},\\ w_3 = \\begin{pmatrix}1\\\\0\\\\-2\\end{pmatrix},\\ w_4 = \\begin{pmatrix}-1\\\\0\\\\-2\\end{pmatrix}:\\qquad 2w_1 + 2w_2 + w_3 + w_4 = 0`)}
          <p class="small">Rank 3 and all weights positive: <b>form closure</b>. The first pair turns one way, the second the other. Centre all four, and no torque is left: the object can turn.</p>
          <h3>Power and precision</h3>
          <p class="small"><b>Power grasps</b> enclose the object with many contacts, also at the palm: close to form closure, strong. <b>Precision grasps</b> hold it with the fingertips and live from friction: force closure, but nimble.</p>
        </div>
        ${ppTraps([
          "Form closure is <b>force closure without friction</b>, not \"without forces\".",
          "Four contacts anywhere are not enough: they have to resist both directions of rotation.",
        ])}`,
      setup: (root) => { rbWGrasp(root, "form", RB_G_FORM); },
      check: [
        { q: "Which implication is right?", opts: ["Form closure ⇒ force closure ⇒ equilibrium", "Force closure ⇒ form closure", "Equilibrium ⇒ force closure", "None"], why: "Form closure is the strictest." },
        { q: "How many frictionless contacts does form closure in the plane need?", opts: ["4", "3", "2", "7"], why: "$d + 1$ with $d = 3$; 7 is for space." },
        { q: "Which object can never be form closed?", opts: ["A sphere", "A cube", "A book", "A tetrahedron"], why: "It can always turn: exceptional object." },
        { q: "A pen held between two fingertips is …", opts: ["held by friction: at best force closed", "form closed", "always in form closure if one presses harder", "a power grasp"], why: "Far too few contacts for form closure." },
      ],
    },
    {
      id: "7.5", title: "Grasp quality", short: "Quality", about: "Grasp wrench space, the $\\varepsilon$ metric, volume; problems and robustness",
      html: () => `
        ${ppGist([
          "<b>Grasp wrench space (GWS)</b>: all wrenches the grasp can produce with a limited total force: $\\text{GWS} = \\operatorname{conv}\\{w_1, \\dots, w_m\\}$.",
          "<b>$\\varepsilon$ quality</b>: the radius of the largest ball around the <b>origin</b> that fits into the GWS — the smallest disturbance, in the worst direction, that overcomes the grasp.",
          "$\\varepsilon > 0 \\Leftrightarrow$ force closure. The larger $\\varepsilon$, the less force is needed.",
          "The <b>volume</b> $V$ of the GWS is an average-case measure: it does not depend on the reference point, but does not see one weak direction.",
        ])}
        ${pw("eps", rbGraspCtl(RB_G_EPS), { wide: true })}
        <div class="card">
          <h3>Two grasps compared</h3>
          <p class="small">Both with $\\mu = 1.1$. <b>A</b> touches two slanted faces (45°) at $(\\mp4, 1)$; <b>B</b> presses from above and below at $(0, 2)$ and $(0, -1)$. How much is needed to make the wrench $(0, 1, 0)^\\top$, that is to push up with 1?</p>
          <table class="len-terms"><thead><tr><th></th><th>Best cone edge upwards</th><th>Weights needed</th><th>$\\varepsilon$ in the force plane</th></tr></thead><tbody>
            <tr><td><b>A</b></td><td>$f_y = \\frac{1.1 - 1}{\\sqrt2} = 0.0707$</td><td>$7.07 + 7.07$</td><td>$0.0707$</td></tr>
            <tr><td><b>B</b></td><td>$f_y = 1$</td><td>$0.5 + 0.5$</td><td>$1$</td></tr>
          </tbody></table>
          <p class="small">Both are force closed, but A has to press about 14 times as hard. That is what $\\varepsilon$ measures.</p>
          <h3>Where the metric is weak</h3>
          ${ppFacts([
            ["Units", "N and Nm are mixed in one ball. Remedy: scale the torque, $\\tau/r$, with $r$ the largest distance of the object from the reference point"],
            ["Reference point", "it changes $\\varepsilon$; take the centre of mass or close to it"],
            ["Inexact poses", "the real contacts are never where they were planned. Remedy: disturb the pose many times and take the mean, minimum or a percentile of $\\varepsilon$ — or the share of poses with $\\varepsilon > 0$"],
            ["The task", "not all directions matter equally: a <b>task wrench space</b> replaces the ball"],
          ])}
        </div>
        ${ppTraps([
          "The ball is centred at the <b>origin</b>, not in the middle of the GWS.",
          "Without force closure the origin is not inside: $\\varepsilon = 0$, however large the volume.",
        ])}`,
      setup: (root) => { rbWGrasp(root, "eps", RB_G_EPS); },
      check: [
        { q: "What is the $\\varepsilon$ quality?", opts: ["The radius of the largest origin-centred ball in the GWS", "The volume of the GWS", "The friction coefficient", "The number of contacts"], why: "The worst-case disturbance." },
        { q: "$\\varepsilon = 0$ means …", opts: ["no force closure", "an especially good grasp", "form closure", "no friction"], why: "The origin is on the boundary or outside." },
        { q: "Why is the torque divided by $r$?", opts: ["To make forces and torques comparable", "To enlarge the friction cone", "To save a dimension", "To get form closure"], why: "Else the choice of units changes the quality." },
        { q: "Which advantage has the volume over $\\varepsilon$?", opts: ["It does not depend on the reference point", "It shows the worst direction", "It needs no contacts", "It is always larger"], why: "But one weak direction stays hidden." },
        { q: "How can one judge robustness against inexact poses?", opts: ["Disturb the pose many times and look at the share of force-closed grasps", "Increase $\\mu$", "Take the largest $\\varepsilon$ found", "Use fewer contacts"], why: "A slightly worse but robust grasp is better in practice." },
      ],
    },
    {
      id: "7.6", title: "Grasp planning", short: "Planning", about: "Known, familiar, unknown objects; forward planning; primitives, boxes, superquadrics",
      html: () => `
        ${ppGist([
          "The search space is large: 6 dimensions for the hand's pose plus $n$ for its joints — <b>7</b> for a parallel jaw, 14 for ARMAR-III's hand, about 27 for the human hand.",
          "Objects are <b>known</b> (model available: compute grasps offline, then only recognise the object), <b>familiar</b> (similar to known ones: transfer) or <b>unknown</b> (heuristics on sensor data).",
          "A grasp is stored as <b>grasp centre point</b>, <b>approach direction</b>, <b>wrist orientation</b> and <b>preshape</b> of the fingers.",
          "<b>Forward planning</b>: simulate closing the hand and evaluate. Better candidates come from the <b>object's shape</b>.",
        ])}
        <div class="card">
          <h3>Forward grasp planning</h3>
          <ol class="small">
            <li>Choose an approach direction and wrist orientation.</li>
            <li>Move the hand towards the object until it touches (or to a set distance).</li>
            <li>Close the fingers until every one touches or is at its limit.</li>
            <li>Read off the contacts and compute the quality ($\\varepsilon$, force closure).</li>
            <li>Keep good grasps, repeat.</li>
          </ol>
          <p class="small">In the <b>randomised</b> version the approach starts from random points on the surface along the (disturbed) normal. Easy and general, but many candidates are useless.</p>
        </div>
        <div class="card">
          <h3>Using the shape</h3>
          <div class="nm-scroll"><table class="len-terms"><thead><tr><th>Method</th><th>Idea</th><th>Remarks</th></tr></thead><tbody>
            <tr><td><b>Shape primitives</b></td><td>build the object from boxes, cylinders, spheres and cones; fixed grasp strategies for each</td><td>the decomposition is done by hand</td></tr>
            <tr><td><b>Box decomposition</b></td><td>smallest enclosing box (MVBB); split it where the parts fit more tightly; repeat. Per box 6 faces × 4 orientations as candidates</td><td>automatic; MVBB approximation in $O(n\\log n + n/\\varepsilon^3)$; fewer but better candidates</td></tr>
            <tr><td><b>Superquadrics</b></td><td>fit bodies with few parameters (size, roundness, tapering, bending) and split where they fit badly: a decomposition tree</td><td>closer to round shapes; grasps for whole and parts</td></tr>
            <tr><td><b>Medial axis</b></td><td>use the centres of the largest inscribed balls</td><td>${rbSee("7.7")}</td></tr>
          </tbody></table></div>
        </div>
        ${ppTraps([
          "The $\\varepsilon$ in $O(n\\log n + n/\\varepsilon^3)$ is the accuracy of the box, not the grasp quality.",
          "A grasp that is good for the object still has to be <b>reachable</b> for the arm and free of collisions with the table.",
        ])}`,
      check: [
        { q: "How many dimensions has the search space of a parallel jaw?", opts: ["7", "6", "1", "27"], why: "6 for the pose and 1 for the opening." },
        { q: "For which objects can grasps be computed offline?", opts: ["Known ones", "Unknown ones", "Familiar ones only", "None"], why: "Their model is available beforehand." },
        { q: "What happens in forward grasp planning?", opts: ["Approach, close the fingers in simulation, evaluate the contacts", "Compute contacts first, then the hand", "Solve the inverse dynamics", "Grow a tree from the object"], why: "Generate and test." },
        { q: "How many grasp candidates does box decomposition give per box, before filtering?", opts: ["24", "6", "4", "8"], why: "6 faces × 4 orientations of the hand." },
        { q: "What does the approach direction belong to?", opts: ["The definition of a grasp, with centre point, wrist orientation and preshape", "The friction cone", "The GWS", "The object's model"], why: "The four parts of a stored grasp." },
      ],
    },
    {
      id: "7.7", title: "Grasping with the medial axis", short: "Medial axis", about: "Largest inscribed balls show where an object is symmetric and graspable",
      html: () => `
        ${ppGist([
          "<b>Medial axis</b> (Blum, 1967): the centres of all <b>maximal inscribed balls</b> — balls that touch the surface at two or more points.",
          "It describes the shape completely (with the radii), shows its <b>symmetry</b> and thickness, and can be computed from surface points alone.",
          "Grasps towards the axis put the fingers on <b>opposite</b> sides: far more of the candidates are stable, natural looking and quickly found.",
          "The <b>grid of medial spheres</b> keeps only spheres whose contact points are seen under a large <b>object angle</b>, about 120° or more.",
        ])}
        ${pw("medial", `${pseg("s", [["bottle", "bottle"], ["box", "box"], ["ell", "L-shape"]], "bottle")}${pslider("ang", "minimum angle", 40, 170, 5, 60)}`)}
        <div class="card">
          <h3>From the axis to grasps</h3>
          <ol class="small">
            <li><b>Sample</b> the object's surface and compute the medial axis.</li>
            <li>Cut it into <b>slices</b> across its main direction.</li>
            <li>Analyse each slice: join its points with a minimum spanning tree, <b>cluster</b> them, take the convex hull; tell the type (circle, star, ring, …) apart.</li>
            <li><b>Generate candidates</b> by type: for a circle, approach the centre from several directions; for longer clusters, approach their ends and sides.</li>
            <li><b>Test</b> them for collisions and force closure.</li>
          </ol>
          <p class="small">In the lecture's comparison for a bread box, 86.2 % of the medial-axis candidates were stable, against 15.5 % with candidates around the surface. The grid of medial spheres finds local directions of symmetry with a principal component analysis (PCA) of the sphere centres nearby.</p>
        </div>
        ${ppTraps([
          "A ball inside the object that touches only one point is not maximal: it could still grow.",
          "In 3-D the medial \"axis\" is in general a <b>surface</b> with curves, not a line.",
        ])}`,
      setup: (root) => rbWMedial(root),
      check: [
        { q: "What is the medial axis?", opts: ["The centres of the maximal inscribed balls", "The line through the centre of mass", "The shortest path through the object", "The axis of the hand"], why: "Each touches the surface at two points or more." },
        { q: "Why does it give good grasp candidates?", opts: ["Contacts found with it lie on opposite sides", "It increases friction", "It needs no model of the object", "It has only one point"], why: "Opposing contacts, normals towards each other." },
        { q: "What does the object angle of a medial sphere tell?", opts: ["Under which angle its contact points are seen from the centre", "The angle of the wrist", "The friction angle", "The tilt of the object"], why: "Near 180° the contacts are opposite." },
        { q: "What does the medial axis of a circle look like?", opts: ["A single point", "The circle itself", "A line through the centre", "It has none"], why: "Only one maximal disc: the circle itself." },
      ],
    },
    {
      id: "7.8", title: "Taxonomies and grasping with ARMAR", short: "Taxonomies, ARMAR", about: "The human hand, Cutkosky's 16 grasps, the pipeline from object to grasp",
      html: () => `
        ${ppGist([
          "The human hand: 27 bones, <b>21 degrees of freedom</b> (four fingers with 4, the thumb with 5); with the pose of the wrist $21 + 6 = 27$.",
          "A <b>taxonomy</b> sorts the ways humans grasp. <b>Cutkosky</b> (1989) watched machinists: <b>16</b> grasp types, first split into <b>power</b> and <b>precision</b>.",
          "ARMAR's pipeline for known objects: grasps are planned <b>offline</b> and stored; <b>online</b> the robot localises the object, picks a reachable grasp, plans the motion and corrects itself by vision.",
        ])}
        <div class="card">
          <h3>Cutkosky's tree</h3>
          <div class="nm-scroll"><table class="len-terms"><thead><tr><th>Branch</th><th>Object</th><th>Grasps</th></tr></thead><tbody>
            <tr><td rowspan="4"><b>Power</b> (9)<br><span class="small muted">safety, stability</span></td><td>non-prehensile</td><td>platform (open palm)</td></tr>
            <tr><td>thin</td><td>lateral pinch (a key)</td></tr>
            <tr><td>compact: circular</td><td>disk, sphere</td></tr>
            <tr><td>long: prismatic</td><td>large diameter, small diameter, medium wrap, adducted thumb, light tool</td></tr>
            <tr><td rowspan="2"><b>Precision</b> (7)<br><span class="small muted">dexterity, sensitivity</span></td><td>compact: circular</td><td>disk, sphere, tripod</td></tr>
            <tr><td>long: prismatic</td><td>thumb with 4, 3, 2 fingers; thumb and index finger</td></tr>
          </tbody></table></div>
          <p class="small">Towards the power side force and object size grow, towards the precision side dexterity. Further taxonomies: Kamakura, Feix, Bullock and Dollar, KIT's whole-body grasps.</p>
        </div>
        <div class="card">
          <h3>ARMAR-III: from object to grasp</h3>
          ${ppFacts([
            ["Offline", "object database with 3-D models (KIT and YCB object sets) $\\to$ grasp planning $\\to$ stored grasps; a representation of the reachable workspace"],
            ["Online: perceive", "localise the object and the robot's own hand, build the scene"],
            ["Online: decide", "select a stored grasp that is reachable, solve the inverse kinematics, plan a collision-free motion"],
            ["Online: act", "execute, adapting the motion with visual servoing (" + rbSee("5.7") + ") and force feedback"],
          ])}
          <h3>Phases of a human grasp</h3>
          <p class="small">Reach → load (grip force builds up) → lift → hold → replace → unload. The touch sensors of the skin signal the change from one phase to the next — a model for controllers of robot hands.</p>
        </div>
        ${rbThink([
          ["Holding a hammer, a needle, a tray: which branch?", "Hammer: power, prismatic. Needle: precision, prismatic (thumb and index finger). Tray on the open palm: power, non-prehensile (platform)."],
          ["Why does ARMAR not plan its grasps when it stands in front of the object?", "Planning with simulation is slow. For known objects it can be done once, offline; online only selecting, checking reachability and planning the motion is left."],
        ])}`,
      check: [
        { q: "Cutkosky's first distinction is between …", opts: ["power and precision grasps", "form and force closure", "known and unknown objects", "left and right hand"], why: "Stability against dexterity." },
        { q: "How many grasp types has Cutkosky's taxonomy?", opts: ["16", "27", "33", "7"], why: "9 power and 7 precision." },
        { q: "The degrees of freedom of the human hand without the wrist's pose?", opts: ["21", "27", "14", "20"], why: "$4\\cdot4 + 5 = 21$." },
        { q: "Which step does ARMAR-III do offline for known objects?", opts: ["Planning the grasps on the object model", "Localising the object", "Visual servoing", "Selecting a reachable grasp"], why: "The others depend on the present scene." },
      ],
    },
  ],
});
