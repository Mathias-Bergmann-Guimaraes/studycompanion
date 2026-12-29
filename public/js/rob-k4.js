// Robotics I, chapter 4: Dynamics — the equation of motion τ = M(q)q̈ + C(q, q̇)q̇ + g(q), forward and
// inverse dynamics, generalized coordinates, the method of Lagrange (3-D pendulum, two pivot joints),
// the recursive Newton–Euler algorithm, and why models are never exact.
// The two-joint arm has point masses at the ends of its links, as on the slides; a₁ = a₂ = 1 m,
// m₁ = m₂ = 1 kg, so its numbers can be checked by hand.

const RB_G = 9.81;

// Fourth-order Runge–Kutta for y' = f(t, y): n steps of h, all states.
function rbRK4(f, y0, h, n) {
  const add = (a, b, k) => a.map((x, i) => x + k * b[i]);
  const out = [y0];
  for (let i = 0; i < n; i++) {
    const y = out[i], t = i * h;
    const k1 = f(t, y), k2 = f(t + h / 2, add(y, k1, h / 2)), k3 = f(t + h / 2, add(y, k2, h / 2)), k4 = f(t + h, add(y, k3, h));
    out.push(y.map((v, j) => v + (h / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j])));
  }
  return out;
}
// A curve through [[x, y], …] in a frame P, cut off where it leaves [lo, hi].
const rbCurve = (P, pts, lo = -Infinity, hi = Infinity) => {
  let d = "", pen = false;
  for (const [x, y] of pts) {
    if (!(y >= lo && y <= hi)) { pen = false; continue; }
    d += `${pen ? "L" : "M"}${P.X(x).toFixed(1)},${P.Y(y).toFixed(1)}`; pen = true;
  }
  return d;
};
// A legend under a drawing: [[class, text], …].
const rbKey = (rows) => `<div class="rb-key small">${rows.map(([c, t]) => `<span><i class="${c}"></i><em>${t}</em></span>`).join("")}</div>`;

/* ---------------------------------------------------------------- 4.1 Forward and inverse on one mass */

function rbWMass(root) {
  const { w, fig, read } = ppW(root, "mass");
  const st = { dir: "fwd", m: 2, R: 1, F: 6, a: 1, v: 2 };
  const draw = () => {
    ["m", "R", "F", "a", "v"].forEach((k) => lenOut(w, k, rbN(st[k], 1)));
    $$("[data-only]", w).forEach((e) => (e.hidden = e.dataset.only !== st.dir));
    const { m, R, F, a, v } = st;
    if (st.dir === "fwd") {
      const f = (t) => (R > 0 ? (F / R) * (1 - Math.exp((-R * t) / m)) : (F / m) * t);
      const P = rbFrame(300, 220, [0, 8], [0, 12], { l: 28, r: 10, t: 12, b: 24 });
      const pts = Array.from({ length: 161 }, (_, i) => [i / 20, f(i / 20)]);
      fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 300 220" role="img" aria-label="Velocity over time">
        ${P.axes({ xt: [2, 4, 6, 8], yt: [4, 8, 12], xl: "t [s]", yl: "ẋ [m/s]" })}
        ${R > 0 && F / R <= 12 ? `<line x1="${P.X(0)}" y1="${P.Y(F / R)}" x2="${P.X(8)}" y2="${P.Y(F / R)}" class="guide"/>` : ""}
        <path d="${rbCurve(P, pts, 0, 12)}" class="curve rb-c-a"/></svg>`;
      read.innerHTML = `<div class="nm-tex">$$\\ddot x = \\frac{F - R\\dot x}{m} = \\frac{${rt(F)} - ${rt(R)}\\,\\dot x}{${rt(m)}}$$</div>
        <p class="small"><b>Forward dynamics:</b> force given, motion wanted — a <b>differential equation</b> to integrate from the start state $\\dot x(0) = 0$.
        ${R > 0 ? `The body settles at $\\dot x = F / R = ${rt(F / R, 2)}$ m/s, where friction eats up the whole force.` : "Without friction it never stops accelerating."}</p>`;
    } else {
      const Fi = m * a, Fr = R * v, F2 = Fi + Fr, s = 9;
      fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 300 170" role="img" aria-label="Forces on the body">
        <line x1="20" y1="120" x2="280" y2="120" class="rb-ground"/><rect x="120" y="70" width="60" height="50" rx="6" class="rb-plane"/>
        <text x="150" y="101" text-anchor="middle">m</text>
        ${F2 > 0.05 ? arrowSVG(180, 95, 180 + F2 * s / 2 + 12, 95, "rb-v", 3, 10) : ""}
        ${Fr > 0.05 ? arrowSVG(120, 105, 120 - Fr * s / 2 - 12, 105, "rb-force", 3, 10) : ""}
        <text x="190" y="84" class="rb-jl">F = ${rbN(F2, 1)} N</text>${Fr > 0.05 ? `<text x="112" y="96" text-anchor="end" class="rb-jl rb-err-t">Rẋ = ${rbN(Fr, 1)} N</text>` : ""}</svg>`;
      read.innerHTML = `<div class="nm-tex">$$F = m\\ddot x + R\\dot x = ${rt(m)}\\cdot${rt(a)} + ${rt(R)}\\cdot${rt(v)} = ${rt(F2)}\\text{ N}$$</div>
        <p class="small"><b>Inverse dynamics:</b> motion given, force wanted — just <b>insert</b> into the right-hand side. No differential equation to solve.</p>`;
    }
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 4.2 Generalized coordinates */

function rbWGen(root) {
  const { w, fig, read } = ppW(root, "gen");
  const st = { d: 3, th: 40, ph: 50 };
  const draw = () => {
    lenOut(w, "th", `${st.th}°`); lenOut(w, "ph", `${st.ph}°`);
    $$(".rb-ph", w).forEach((e) => (e.hidden = st.d !== 3));
    const t = rbRad(st.th), f = st.d === 3 ? rbRad(st.ph) : Math.PI / 2;
    const p = [Math.sin(t) * Math.cos(f), Math.sin(t) * Math.sin(f), -Math.cos(t)];
    const V = rbView(150, 85, 120, 30, 16), P = V.p;
    const l = (a, b, c) => { const [x1, y1] = P(a), [x2, y2] = P(b); return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${c}"/>`; };
    const [mx, my] = P(p), circle = Array.from({ length: 49 }, (_, i) => P([Math.sin(t) * Math.cos((i * Math.PI) / 24), Math.sin(t) * Math.sin((i * Math.PI) / 24), -Math.cos(t)]));
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 300 250" role="img" aria-label="Pendulum">
      ${V.frame(rbH(rbI(3)), 0.55, "", { dim: true })}
      ${st.d === 3 ? `<path d="M${circle.map((c) => c.map((x) => x.toFixed(1)).join(",")).join("L")}" class="rb-trail"/>` : ""}
      ${l([0, 0, 0], [0, 0, -1.15], "guide")}${l([0, 0, p[2]], p, "guide")}
      ${l([0, 0, 0], p, "rb-link")}<circle cx="${mx}" cy="${my}" r="10" class="rb-eef"/><text x="${mx + 14}" y="${my + 5}" class="rb-jl">m</text></svg>`;
    read.innerHTML = st.d === 3
      ? `${tx(`p = f(q) = l\\begin{pmatrix}\\sin\\theta\\cos\\varphi\\\\ \\sin\\theta\\sin\\varphi\\\\ -\\cos\\theta\\end{pmatrix} = ${rbTexV(p, 2)}`)}
        ${rbVals([["particles N", 1], ["coordinates 3N", 3], ["constraints k", "1: ‖p‖ − l = 0"], ["n = 3N − k", "<b>2</b>: q = (θ, φ)"], ["‖p‖² − l² (l = 1)", rbN(p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - 1, 6)]])}`
      : `${tx(`\\begin{pmatrix}x\\\\ y\\end{pmatrix} = l\\begin{pmatrix}\\sin\\theta\\\\ -\\cos\\theta\\end{pmatrix} = ${rbTexV([p[1], p[2]], 2)}`)}
        ${rbVals([["particles N", 1], ["coordinates 2N (plane)", 2], ["constraints k", "1: x² + y² − l² = 0"], ["n = 2N − k", "<b>1</b>: q = θ"], ["x² + y² − l² (l = 1)", rbN(p[1] ** 2 + p[2] ** 2 - 1, 6)]])}`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 4.3 The 3-D pendulum, integrated */

function rbWPend(root) {
  const { w, fig, read } = ppW(root, "pend");
  const st = { th: 60, dph: 2, t: 0 };
  const l = 1, m = 1, T = 6, H = 0.01;
  // θ̈ = sinθ cosθ φ̇² − (g/l) sinθ;  φ̈ = −2 cotθ θ̇ φ̇ (from the equation of motion with τ = 0).
  const f = (_, [th, dth, , dph]) => [dth, Math.sin(th) * Math.cos(th) * dph * dph - (RB_G / l) * Math.sin(th), dph, Math.abs(Math.sin(th)) < 1e-6 ? 0 : (-2 * Math.cos(th) * dth * dph) / Math.sin(th)];
  let key = "", path = [];
  const draw = () => {
    lenOut(w, "th", `${st.th}°`); lenOut(w, "dph", rbN(st.dph, 1)); lenOut(w, "t", `${rbN(st.t, 2)} s`);
    if (key !== `${st.th},${st.dph}`) { key = `${st.th},${st.dph}`; path = rbRK4(f, [rbRad(st.th), 0, 0, st.dph], H, T / H); }
    const E = ([th, dth, , dph]) => [0.5 * m * l * l * (dth * dth + (dph * Math.sin(th)) ** 2), -m * RB_G * l * Math.cos(th)];
    const k = Math.min(path.length - 1, Math.round(st.t / H)), y = path[k], [K, U] = E(y);
    const V = rbView(85, 70, 85, 30, 30), P = V.p, pos = ([th, , ph]) => [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), -Math.cos(th)];
    const tr = path.slice(0, k + 1).filter((_, i) => i % 3 === 0).map((s) => P(pos(s)).map((x) => x.toFixed(1)).join(",")), [mx, my] = P(pos(y)), [ox, oy] = P([0, 0, 0]);
    const G = rbFrame(190, 190, [0, T], [-10.5, 16], { l: 30, r: 6, t: 10, b: 10 });
    const each = path.filter((_, i) => i % 5 === 0).map((s, i) => [i * 5 * H, ...E(s)]);
    fig.innerHTML = `<div class="gk-two"><svg class="lw-svg" viewBox="0 0 170 190" role="img" aria-label="The pendulum">
        ${V.frame(rbH(rbI(3)), 0.4, "", { dim: true })}${tr.length > 1 ? `<path d="M${tr.join("L")}" class="rb-trail"/>` : ""}
        <line x1="${ox}" y1="${oy}" x2="${mx}" y2="${my}" class="w"/><circle cx="${mx}" cy="${my}" r="8" class="rb-eef"/></svg>
      <svg class="lw-svg" viewBox="0 0 190 190" role="img" aria-label="Energies over time">${G.axes({ yt: [-10, 10], xl: "t" })}
        <path d="${rbCurve(G, each.map((e) => [e[0], e[1]]), -10.5, 16)}" class="curve rb-c-a"/><path d="${rbCurve(G, each.map((e) => [e[0], e[2]]), -10.5, 16)}" class="curve rb-c-b"/>
        <path d="${rbCurve(G, each.map((e) => [e[0], e[1] + e[2]]), -10.5, 16)}" class="curve rb-c-c"/>
        <line x1="${G.X(st.t)}" y1="10" x2="${G.X(st.t)}" y2="180" class="guide"/></svg></div>
      ${rbKey([["rb-k-a", "E<sub>kin</sub>"], ["rb-k-b", "E<sub>pot</sub>"], ["rb-k-c", "E<sub>kin</sub> + E<sub>pot</sub>"]])}`;
    read.innerHTML = `${rbVals([["θ, θ̇", `${rbN(rbDeg(y[0]), 1)}°, ${rbN(y[1], 2)} rad/s`], ["φ̇", `${rbN(y[3], 2)} rad/s`], ["L = E<sub>kin</sub> − E<sub>pot</sub>", `${rbN(K, 2)} − (${rbN(U, 2)}) = ${rbN(K - U, 2)} J`],
      ["E<sub>kin</sub> + E<sub>pot</sub>", `${rbN(K + U, 2)} J`], ["∂L/∂φ̇ = ml² sin²θ · φ̇", rbN(m * l * l * Math.sin(y[0]) ** 2 * y[3], 3)]])}
      <p class="small">$m = 1$ kg, $l = 1$ m, $\\tau = 0$. The total energy stays constant, and because $\\frac{\\partial L}{\\partial\\varphi} = 0$ so does $\\frac{\\partial L}{\\partial\\dot\\varphi}$.
        With $\\dot\\varphi(0) = 0$ it swings in a plane.</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 4.4 Two pivot joints: M, C q̇ and g */

// The slides' equation of motion for point masses m1, m2 at the ends of links a1, a2 (angles from the x axis).
function rbDyn2(q, dq, ddq, { a1 = 1, a2 = 1, m1 = 1, m2 = 1, g = RB_G } = {}) {
  const c2 = Math.cos(q[1]), s2 = Math.sin(q[1]), c1 = Math.cos(q[0]), c12 = Math.cos(q[0] + q[1]);
  const m12 = m2 * a2 * a2 + m2 * a1 * a2 * c2;
  const M = [[(m1 + m2) * a1 * a1 + m2 * a2 * a2 + 2 * m2 * a1 * a2 * c2, m12], [m12, m2 * a2 * a2]];
  const C = [-m2 * a1 * a2 * (2 * dq[0] * dq[1] + dq[1] * dq[1]) * s2, m2 * a1 * a2 * dq[0] * dq[0] * s2];
  const G = [(m1 + m2) * g * a1 * c1 + m2 * g * a2 * c12, m2 * g * a2 * c12];
  const Mq = rbMv(M, ddq);
  return { M, C, G, Mq, tau: [0, 1].map((i) => Mq[i] + C[i] + G[i]) };
}
const RB_DYN_CTL = `${pslider("q1", "q₁", -90, 180, 5, 30)}${pslider("q2", "q₂", -150, 150, 5, 45)}
  ${pslider("d1", "q̇₁", -3, 3, 0.5, 0)}${pslider("d2", "q̇₂", -3, 3, 0.5, 0)}${pslider("e1", "q̈₁", -3, 3, 0.5, 0)}${pslider("e2", "q̈₂", -3, 3, 0.5, 0)}`;
const rbDynOut = (w, st) => { ["q1", "q2"].forEach((k) => lenOut(w, k, `${st[k]}°`)); ["d1", "d2", "e1", "e2"].forEach((k) => lenOut(w, k, rbN(st[k], 1))); };

function rbWTwo(root) {
  const { w, fig, read, on } = ppW(root, "two");
  const st = { q1: 30, q2: 45, d1: 0, d2: 0, e1: 0, e2: 0 };
  const draw = () => {
    rbDynOut(w, st);
    const q = [rbRad(st.q1), rbRad(st.q2)], D = rbDyn2(q, [st.d1, st.d2], [st.e1, st.e2]);
    const P = rbFrame(300, 280, [-2.3, 2.3], [-2.2, 2.1], { l: 10, r: 10, t: 10, b: 10 }), pts = rbPlanar(q, [1, 1]);
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 300 280" role="img" aria-label="Two-joint arm with gravity">${P.axes({ xl: "x", yl: "y" })}
      ${rbArmSVG(P, pts)}${pts.slice(1).map(([x, y], i) => `${arrowSVG(P.X(x), P.Y(y), P.X(x), P.Y(y) + 38, "rb-force", 2.5, 9)}<text x="${P.X(x) + 8}" y="${P.Y(y) + 36}" class="rb-jl rb-err-t">m${"₁₂"[i]}g</text>`).join("")}</svg>`;
    read.innerHTML = `${tx(`\\tau = ${rbTex(D.M, 2)}${rbTexV([st.e1, st.e2], 1)} + ${rbTexV(D.C, 2)} + ${rbTexV(D.G, 2)} = ${rbTexV(D.tau, 2)}`)}
      ${rbVals([["M(q) q̈ — inertia", `(${D.Mq.map((x) => rbN(x, 2)).join(", ")}) N·m`], ["C(q, q̇) q̇ — centripetal, Coriolis", `(${D.C.map((x) => rbN(x, 2)).join(", ")}) N·m`], ["g(q) — gravity", `(${D.G.map((x) => rbN(x, 2)).join(", ")}) N·m`]])}
      <p class="small">$a_1 = a_2 = 1$ m, $m_1 = m_2 = 1$ kg. Even at rest the motors work: $\\tau = g(q)$. $M(q)$ depends on $q_2$ only — a stretched arm is harder to turn.</p>`;
  };
  const set = (o) => { Object.assign(st, o); Object.entries(o).forEach(([k, v]) => ($(`input[data-k="${k}"]`, w).value = v)); draw(); };
  on("up", () => set({ q1: 90, q2: 0, d1: 0, d2: 0, e1: 0, e2: 0 }));
  on("out", () => set({ q1: 0, q2: 0, d1: 0, d2: 0, e1: 0, e2: 0 }));
  on("spin", () => set({ q1: 90, q2: 90, d1: 2, d2: 0, e1: 0, e2: 0 }));
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 4.5 The recursion, step by step */

function rbWRnea(root) {
  const { w, fig, read, on } = ppW(root, "rnea");
  const st = { q1: 30, q2: 45, d1: 1, d2: 1, e1: 1, e2: 0, k: 0 };
  const NAMES = ["Start: the base", "Forward: link 1", "Forward: link 2", "Newton–Euler: forces", "Backward: joint 2", "Backward: joint 1"];
  const draw = () => {
    rbDynOut(w, st);
    const q = [rbRad(st.q1), rbRad(st.q2)], pts = rbPlanar(q, [1, 1]);
    const r1 = pts[1], r2 = [pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]];
    const w1 = st.d1, w2 = st.d1 + st.d2, al1 = st.e1, al2 = st.e1 + st.e2;
    const acc = (a, al, om, r) => [a[0] - al * r[1] - om * om * r[0], a[1] + al * r[0] - om * om * r[1]];
    const a0 = [0, RB_G], a1 = acc(a0, al1, w1, r1), a2 = acc(a1, al2, w2, r2);
    const f2 = a2, f1 = [a1[0] + f2[0], a1[1] + f2[1]], X = (r, f) => r[0] * f[1] - r[1] * f[0];
    const t2 = X(r2, f2), t1 = t2 + X(r1, f1), v = (x) => `(${x.map((c) => rbN(c, 2)).join(", ")})`;
    const P = rbFrame(300, 270, [-2.4, 2.4], [-2.1, 2.2], { l: 10, r: 10, t: 10, b: 10 }), s = 0.055;
    const arr = (p, f, c, lab) => { const x = p[0] + f[0] * s, y = p[1] + f[1] * s; return `${arrowSVG(P.X(p[0]), P.Y(p[1]), P.X(x), P.Y(y), c, 3, 9)}<text x="${P.X(x) + 6}" y="${P.Y(y)}" class="rb-jl">${lab}</text>`; };
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 300 270" role="img" aria-label="Recursive Newton–Euler on a two-joint arm">
      ${rbArmSVG(P, pts)}
      ${st.k === 0 ? arr(pts[0], a0, "rb-v", "a₀ = −g") : ""}${st.k >= 1 && st.k <= 2 ? arr(pts[1], a1, "rb-v", "a₁") : ""}${st.k === 2 ? arr(pts[2], a2, "rb-v", "a₂") : ""}
      ${st.k === 3 ? arr(pts[1], a1, "rb-force", "f₁ᵃ") + arr(pts[2], a2, "rb-force", "f₂ᵃ") : ""}${st.k === 4 ? arr(pts[2], f2, "rb-force", "f₂") : ""}${st.k === 5 ? arr(pts[1], f1, "rb-force", "f₁") : ""}</svg>
      <div class="lw-btns">${pbtn("back", "← Back")}${pbtn("next", "Next step →", "primary")}</div>`;
    const rows = [
      [["v₀", "0"], ["a₀ = −a<sub>g</sub>", v(a0)]],
      [["ω₁ = ω₀ + q̇₁", rbN(w1, 2)], ["ω̇₁ = ω̇₀ + q̈₁", rbN(al1, 2)], ["acceleration of m₁", v(a1)]],
      [["ω₂ = ω₁ + q̇₂", rbN(w2, 2)], ["ω̇₂ = ω̇₁ + q̈₂", rbN(al2, 2)], ["acceleration of m₂", v(a2)]],
      [["f₁ᵃ = m₁ a₁", v(a1)], ["f₂ᵃ = m₂ a₂", v(a2)]],
      [["f₂ = f₂ᵃ (no link after it)", v(f2)], ["τ₂ = r₂ × f₂", `<b>${rbN(t2, 2)}</b> N·m`]],
      [["f₁ = f₁ᵃ + f₂", v(f1)], ["τ₁ = τ₂ + r₁ × f₁", `<b>${rbN(t1, 2)}</b> N·m`], ["Lagrange (4.4) gives", `(${rbDyn2(q, [st.d1, st.d2], [st.e1, st.e2]).tau.map((x) => rbN(x, 2)).join(", ")})`]],
    ][st.k];
    const why = ["Gravity is put in once, as an acceleration of the base <b>upwards</b>. After that no link needs to know about it.",
      "Each link takes the velocity and acceleration of the link before it and adds its own joint.", "Link 2 builds on link 1: from the base to the end effector.",
      "Now every link's acceleration is known, so its forces are too: $f = ma$ (point masses here, so no $I\\dot\\omega + \\omega\\times I\\omega$).",
      "The last link carries only itself.", "Joint 1 carries link 1 <b>and</b> everything behind it: from the end effector back to the base."][st.k];
    read.innerHTML = `<p><b>${st.k + 1} / 6 · ${NAMES[st.k]}</b></p>${rbVals(rows)}<p class="small">${why}</p>`;
    on("next", () => { st.k = (st.k + 1) % 6; draw(); });
    on("back", () => { st.k = (st.k + 5) % 6; draw(); });
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- Chapter */

ROB_CHAPTERS.push({
  n: 4, title: "Dynamics",
  headline: "Which torque makes the arm move like that? — <span class=\"accent\">dynamics</span>",
  intro: "Kinematics only knows geometry. Dynamics adds masses and forces: the equation of motion $\\tau = M(q)\\ddot q + C(q, \\dot q)\\dot q + g(q)$. Two ways lead to it — energies (Lagrange) and forces link by link (Newton–Euler).",
  sections: [
    {
      id: "4.1", title: "The equation of motion", short: "Equation of motion", about: "$\\tau = M(q)\\ddot q + C(q, \\dot q)\\dot q + g(q)$; forward and inverse dynamics",
      html: () => `
        ${ppGist([
          "The <b>dynamic model</b> relates the actuator and contact forces and torques on a robot to the accelerations and motions they produce.",
          "<b>General equation of motion:</b> $\\tau = M(q)\\,\\ddot q + C(q, \\dot q)\\,\\dot q + g(q) + \\varepsilon(q, \\dot q, \\ddot q)$.",
          "<b>Forward dynamics</b> (simulation): $\\tau$ given, motion wanted — solve a differential equation from $q(0), \\dot q(0)$.",
          "<b>Inverse dynamics</b> (control): motion $q, \\dot q, \\ddot q$ given, $\\tau$ wanted — insert into the right-hand side.",
        ])}
        <div class="card">
          <h3>The terms</h3>
          ${ppFacts([
            ["$q, \\dot q, \\ddot q$", "$n \\times 1$ generalized coordinates: position, velocity, acceleration; $n$ = degrees of freedom"],
            ["$\\tau$", "$n \\times 1$ vector of generalized forces: torques for revolute, forces for prismatic joints"],
            ["$M(q)$", "$n \\times n$ mass inertia matrix — <b>symmetric, positive definite</b>"],
            ["$C(q, \\dot q)\\dot q$", "$n \\times 1$ vector of <b>centripetal and Coriolis</b> components"],
            ["$g(q)$", "$n \\times 1$ vector of <b>gravitational</b> components"],
            ["$\\varepsilon(q, \\dot q, \\ddot q)$", "non-linear effects such as friction — often neglected"],
          ])}
          <p class="small">What the model is for: analysing the dynamics, designing the mechanical structure, controller design (inverse dynamics), and simulation (forward dynamics).</p>
        </div>
        ${pw("mass", `${pseg("dir", [["fwd", "forward: force → motion"], ["inv", "inverse: motion → force"]], "fwd")}
          ${pslider("m", "mass m [kg]", 0.5, 5, 0.5, 2)}${pslider("R", "friction R", 0, 3, 0.5, 1)}
          <div data-only="fwd">${pslider("F", "force F [N]", 0, 12, 0.5, 6)}</div>
          <div data-only="inv" hidden>${pslider("a", "wanted ẍ", 0, 4, 0.5, 1)}${pslider("v", "current ẋ", 0, 4, 0.5, 2)}</div>`)}
        <p class="small muted">The slides' example: inertia $F_T = -m\\ddot x$, sliding friction $F_R = -R\\dot x$, an external force $F$; the balance $F_T + F_R + F = 0$ gives $F = m\\ddot x + R\\dot x$.</p>
        ${ppTraps([
          "Forward vs inverse: <b>forward</b> ends in motion (integrate), <b>inverse</b> ends in torques (insert). Don't mix it up with forward and inverse <b>kinematics</b>.",
          "$M$ depends on $q$ — the inertia an actuator feels changes with the arm's pose.",
        ])}`,
      setup: (root) => rbWMass(root),
      check: [
        { q: "Which quantities are given in <b>inverse</b> dynamics?", opts: ["$q(t), \\dot q(t), \\ddot q(t)$ — the torques $\\tau$ are wanted", "$\\tau(t)$ — the motion is wanted", "The end-effector pose — the joint angles are wanted", "Only the masses"], why: "Insert the motion into the right-hand side of the equation of motion." },
        { q: "What does forward dynamics require?", opts: ["Solving a differential equation (an initial value problem)", "Inverting the Jacobian", "Only inserting numbers", "Minimising a distance"], why: "$\\ddot q$ follows from $\\tau$, then integrate from $q(0), \\dot q(0)$." },
        { q: "Which properties does $M(q)$ always have?", opts: ["Symmetric and positive definite", "Orthogonal", "Diagonal", "Constant"], why: "The kinetic energy $\\frac12\\dot q^\\top M\\dot q$ is positive for every motion." },
        { q: "What does $C(q, \\dot q)\\dot q$ describe?", opts: ["Centripetal and Coriolis components", "Gravity", "Friction", "The motor torques"], why: "It vanishes when the robot stands still." },
        { q: "The robot stands still, without external forces. What is $\\tau$?", opts: ["$g(q)$", "$0$", "$M(q)$", "$C(q, \\dot q)\\dot q$"], why: "$\\dot q = \\ddot q = 0$ leaves only gravity." },
      ],
    },
    {
      id: "4.2", title: "Generalized coordinates", short: "Generalized coordinates", about: "The minimum set of independent coordinates; $n = 3N - k$",
      html: () => `
        ${ppGist([
          "<b>Generalized coordinates</b>: a minimum set of independent coordinates that completely describe the system state.",
          "$N$ particles in space need $3N$ coordinates — but joints and links tie them together. Each <b>holonomic constraint</b> $f_j(x_1, \\dots, x_{3N}) = 0$ removes one.",
          "With $k$ independent constraints, $n = 3N - k$ generalized coordinates $q$ remain (in the plane: $n = 2N - k$).",
          "Written as $x_i = x_i(q_1, \\dots, q_n)$, the positions satisfy the constraints <b>automatically</b>.",
        ])}
        ${pw("gen", `${pseg("d", [[2, "2-D pendulum"], [3, "3-D pendulum"]], 3)}${pslider("th", "θ", 0, 90, 5, 40)}<div class="rb-ph">${pslider("ph", "φ", 0, 360, 5, 50)}</div>`)}
        <div class="card">
          <h3>Checking the constraint</h3>
          <p class="small">For the 3-D pendulum, $\\|p\\|^2 = l^2(\\sin^2\\theta\\cos^2\\varphi + \\sin^2\\theta\\sin^2\\varphi + \\cos^2\\theta) = l^2(\\sin^2\\theta + \\cos^2\\theta) = l^2$ — for <b>every</b> $\\theta$ and $\\varphi$.
            The rod's length can no longer be violated, so no constraint has to be carried along.</p>
          <h3>For a robot arm</h3>
          <p class="small">The generalized coordinates are usually the joint variables: angles for revolute, displacements for prismatic joints. An exam favourite: choose $q$ for a given arm, then write the mass positions as $f(q)$.</p>
        </div>
        ${ppTraps([
          "Count in the right space: $3N - k$ in 3-D, $2N - k$ in the plane.",
          "They are not unique: $\\theta$ from the vertical or from the $x$ axis both work, but sin and cos swap — read off the drawing where the angle starts.",
        ])}`,
      setup: (root) => rbWGen(root),
      check: [
        { q: "What are generalized coordinates?", opts: ["A minimum set of independent coordinates that completely describe the system state", "The Cartesian coordinates of all particles", "Homogeneous coordinates", "The coordinates of the end effector"], why: "Independent and minimal: $n = 3N - k$." },
        { q: "A point mass on a rigid rod swings in space. How many generalized coordinates?", opts: ["2", "1", "3", "6"], why: "$3\\cdot1 - 1 = 2$: $\\theta$ and $\\varphi$." },
        { q: "Two point masses in the plane, joined to the base and to each other by two rods. $n = $ …", opts: ["2", "4", "3", "1"], why: "$2N - k = 4 - 2 = 2$." },
        { q: "What form does a holonomic constraint have?", opts: ["An equation in the coordinates: $f(x_1, \\dots, x_{3N}) = 0$", "An inequality in the velocities", "A probability", "A force"], why: "E.g. $x^2 + y^2 - l^2 = 0$." },
      ],
    },
    {
      id: "4.3", title: "The method of Lagrange", short: "Lagrange", about: "$L = E_{kin} - E_{pot}$ and $\\tau_i = \\frac{d}{dt}\\frac{\\partial L}{\\partial\\dot q_i} - \\frac{\\partial L}{\\partial q_i}$; the 3-D pendulum",
      html: () => `
        ${ppGist([
          "<b>Lagrange function</b> = kinetic <b>minus</b> potential energy: $L(q, \\dot q) = E_{kin}(q, \\dot q) - E_{pot}(q)$.",
          "One equation of motion per generalized coordinate: $\\tau_i = \\frac{d}{dt}\\Big(\\frac{\\partial L}{\\partial\\dot q_i}\\Big) - \\frac{\\partial L}{\\partial q_i}$.",
          "<b>Procedure:</b> 1. compute $E_{kin}$ and $E_{pot}$; 2. express them in $q$, $\\dot q$ and form $L$; 3. differentiate; then sort by $\\ddot q$, $\\dot q$ and the rest.",
        ])}
        <div class="card">
          <h3>Worked example: the 3-D pendulum</h3>
          <p class="small">1. Energies, with $p = l(\\sin\\theta\\cos\\varphi, \\sin\\theta\\sin\\varphi, -\\cos\\theta)^\\top$ and $\\dot p$ from the product rule:</p>
          ${tx(`E_{kin} = \\tfrac12m\\|\\dot p\\|^2 = \\tfrac12ml^2\\big(\\dot\\theta^2 + \\dot\\varphi^2\\sin^2\\theta\\big),\\qquad E_{pot} = mgh = -mgl\\cos\\theta`)}
          <p class="small">2. Lagrange function, $q = (\\theta, \\varphi)$:</p>
          ${tx(`L = \\tfrac12ml^2\\big(\\dot\\theta^2 + \\dot\\varphi^2\\sin^2\\theta\\big) + mgl\\cos\\theta`)}
          <p class="small">3. Derivatives:</p>
          ${tx(`\\begin{aligned}\\frac{\\partial L}{\\partial\\theta} &= ml^2\\sin\\theta\\cos\\theta\\,\\dot\\varphi^2 - mgl\\sin\\theta, & \\frac{d}{dt}\\frac{\\partial L}{\\partial\\dot\\theta} &= ml^2\\ddot\\theta\\\\ \\frac{\\partial L}{\\partial\\varphi} &= 0, & \\frac{d}{dt}\\frac{\\partial L}{\\partial\\dot\\varphi} &= ml^2\\sin^2\\theta\\,\\ddot\\varphi + 2ml^2\\sin\\theta\\cos\\theta\\,\\dot\\theta\\dot\\varphi\\end{aligned}`)}
          <p class="small">4. Sorted into the general form (no external forces, $\\tau = 0$):</p>
          ${tx(`0 = \\underbrace{\\begin{pmatrix}ml^2 & 0\\\\ 0 & ml^2\\sin^2\\theta\\end{pmatrix}}_{M(q)}\\begin{pmatrix}\\ddot\\theta\\\\ \\ddot\\varphi\\end{pmatrix} + \\underbrace{\\begin{pmatrix}-ml^2\\sin\\theta\\cos\\theta\\,\\dot\\varphi^2\\\\ 2ml^2\\sin\\theta\\cos\\theta\\,\\dot\\theta\\dot\\varphi\\end{pmatrix}}_{C(q, \\dot q)\\dot q} + \\underbrace{\\begin{pmatrix}mgl\\sin\\theta\\\\ 0\\end{pmatrix}}_{g(q)}`)}
        </div>
        ${pw("pend", `${pslider("th", "start θ", 10, 150, 5, 60)}${pslider("dph", "start φ̇ [rad/s]", 0, 5, 0.5, 2)}${pslider("t", "time t", 0, 6, 0.02, 0)}`, { wide: true })}
        <div class="card">
          <h3>In scalar form</h3>
          ${tx(`\\tau_i = \\sum_{j=1}^n m_{ij}\\,\\ddot q_j + \\sum_{j=1}^n\\sum_{k=1}^n c_{ijk}\\,\\dot q_j\\dot q_k + g_i(q),\\qquad c_{ijk} = \\frac12\\Big(\\frac{\\partial m_{ij}}{\\partial q_k} + \\frac{\\partial m_{ik}}{\\partial q_j} - \\frac{\\partial m_{jk}}{\\partial q_i}\\Big)`)}
          <p class="small">The $c_{ijk}$ are the <b>Christoffel symbols of the first kind</b>: the Coriolis and centripetal terms follow from the inertia matrix alone. Properties of the method: simple formulation, a closed model that can be evaluated analytically —
            but very extensive calculations, $O(n^3)$ in the number of joints, and it gives <b>only the driving torques</b>, not the loads inside the links.</p>
        </div>
        ${ppTraps([
          "$L = E_{kin} - E_{pot}$, not the sum (that would be the total energy).",
          "$\\frac{d}{dt}$ is a <b>total</b> derivative: in $\\dot\\varphi\\sin^2\\theta$ both factors depend on time — product rule and chain rule.",
          "The sign of $E_{pot}$ follows from the height: below the joint it is negative.",
        ])}`,
      setup: (root) => rbWPend(root),
      check: [
        { q: "What is the Lagrange function?", opts: ["$L = E_{kin} - E_{pot}$", "$L = E_{kin} + E_{pot}$", "$L = E_{pot} - E_{kin}$", "$L = \\tau^\\top\\dot q$"], why: "The sum is the total energy." },
        { q: "Which formula gives the generalized force $\\tau_i$?", opts: ["$\\frac{d}{dt}\\frac{\\partial L}{\\partial\\dot q_i} - \\frac{\\partial L}{\\partial q_i}$", "$\\frac{d}{dt}\\frac{\\partial L}{\\partial q_i} - \\frac{\\partial L}{\\partial\\dot q_i}$", "$\\frac{\\partial L}{\\partial\\dot q_i} + \\frac{\\partial L}{\\partial q_i}$", "$\\frac{dL}{dt}$"], why: "First by the velocity, then by time; minus the derivative by the coordinate." },
        { q: "$\\frac{d}{dt}(ml^2\\sin^2\\theta\\,\\dot\\varphi) = $ …", opts: ["$ml^2\\sin^2\\theta\\,\\ddot\\varphi + 2ml^2\\sin\\theta\\cos\\theta\\,\\dot\\theta\\dot\\varphi$", "$ml^2\\sin^2\\theta\\,\\ddot\\varphi$", "$2ml^2\\sin\\theta\\cos\\theta\\,\\dot\\varphi$", "$ml^2\\cos^2\\theta\\,\\ddot\\varphi$"], why: "Product rule, with the chain rule for $\\sin^2\\theta(t)$." },
        { q: "Planar pendulum (point mass, $\\theta$ from the downward vertical): the equation of motion is …", opts: ["$\\tau = ml^2\\ddot\\theta + mgl\\sin\\theta$", "$\\tau = ml^2\\ddot\\theta - mgl\\cos\\theta$", "$\\tau = ml\\ddot\\theta + mg$", "$\\tau = \\frac12ml^2\\dot\\theta^2 - mgl\\cos\\theta$"], why: "The 3-D pendulum with $\\dot\\varphi = 0$." },
        { q: "What is the effort of the Lagrange method for $n$ joints, and what does it give?", opts: ["$O(n^3)$; only the driving torques", "$O(n)$; also the loads on the links", "$O(1)$; only positions", "$O(2^n)$; all contact forces"], why: "Closed form, but costly." },
      ],
    },
    {
      id: "4.4", title: "Lagrange: two pivot joints", short: "Two joints", about: "The full derivation for a planar arm with two point masses, with numbers",
      html: () => `
        ${ppGist([
          "Idealised: the links' masses are <b>point masses</b> $m_1$, $m_2$ at their ends, no friction. Two constraints, so $n = 2\\cdot2 - 2 = 2$: $q = (q_1, q_2)$.",
          "Recipe per mass: position $\\to$ differentiate $\\to$ $v^2$ $\\to$ $E_{kin} = \\frac12mv^2$; the height gives $E_{pot} = mgh$.",
          "The result has the general form, and $M$ is symmetric — a good check of your calculation.",
        ])}
        <div class="card">
          <h3>Energies</h3>
          <p class="small">Mass 1: $E_{kin,1} = \\frac12m_1a_1^2\\dot q_1^2$, $E_{pot,1} = m_1ga_1\\sin q_1$. Mass 2:</p>
          ${tx(`\\begin{pmatrix}x_2\\\\ y_2\\end{pmatrix} = \\begin{pmatrix}a_1\\cos q_1 + a_2\\cos(q_1 + q_2)\\\\ a_1\\sin q_1 + a_2\\sin(q_1 + q_2)\\end{pmatrix},\\quad v_2^2 = \\dot x_2^2 + \\dot y_2^2 = a_1^2\\dot q_1^2 + a_2^2(\\dot q_1 + \\dot q_2)^2 + 2a_1a_2(\\dot q_1^2 + \\dot q_1\\dot q_2)\\cos q_2`)}
          <h3>Lagrange function</h3>
          ${tx(`\\begin{aligned}L = {}&\\tfrac12(m_1 + m_2)a_1^2\\dot q_1^2 + \\tfrac12m_2a_2^2(\\dot q_1 + \\dot q_2)^2 + m_2a_1a_2(\\dot q_1^2 + \\dot q_1\\dot q_2)\\cos q_2\\\\ &- (m_1 + m_2)ga_1\\sin q_1 - m_2ga_2\\sin(q_1 + q_2)\\end{aligned}`)}
          <h3>Equation of motion</h3>
          ${tx(`\\begin{aligned}\\begin{pmatrix}\\tau_1\\\\ \\tau_2\\end{pmatrix} = {}&\\begin{pmatrix}(m_1 + m_2)a_1^2 + m_2a_2^2 + 2m_2a_1a_2\\cos q_2 & m_2a_2^2 + m_2a_1a_2\\cos q_2\\\\ m_2a_2^2 + m_2a_1a_2\\cos q_2 & m_2a_2^2\\end{pmatrix}\\begin{pmatrix}\\ddot q_1\\\\ \\ddot q_2\\end{pmatrix}\\\\ &+ \\begin{pmatrix}-m_2a_1a_2(2\\dot q_1\\dot q_2 + \\dot q_2^2)\\sin q_2\\\\ m_2a_1a_2\\dot q_1^2\\sin q_2\\end{pmatrix} + \\begin{pmatrix}(m_1 + m_2)ga_1\\cos q_1 + m_2ga_2\\cos(q_1 + q_2)\\\\ m_2ga_2\\cos(q_1 + q_2)\\end{pmatrix}\\end{aligned}`)}
          <details class="len-aside"><summary>The derivatives in between</summary><div>
            ${tx(`\\begin{aligned}\\frac{\\partial L}{\\partial\\dot q_1} &= (m_1 + m_2)a_1^2\\dot q_1 + m_2a_2^2(\\dot q_1 + \\dot q_2) + m_2a_1a_2(2\\dot q_1 + \\dot q_2)\\cos q_2\\\\ \\frac{\\partial L}{\\partial q_1} &= -(m_1 + m_2)ga_1\\cos q_1 - m_2ga_2\\cos(q_1 + q_2)\\\\ \\frac{\\partial L}{\\partial\\dot q_2} &= m_2a_2^2(\\dot q_1 + \\dot q_2) + m_2a_1a_2\\dot q_1\\cos q_2\\\\ \\frac{\\partial L}{\\partial q_2} &= -m_2a_1a_2(\\dot q_1^2 + \\dot q_1\\dot q_2)\\sin q_2 - m_2ga_2\\cos(q_1 + q_2)\\end{aligned}`)}
            <p class="small">In $\\tau_2$ the term $m_2a_1a_2\\dot q_1\\dot q_2\\sin q_2$ appears once with minus (from $\\frac{d}{dt}$) and once with plus (from $-\\frac{\\partial L}{\\partial q_2}$) and cancels; only $\\dot q_1^2$ stays.</p></div></details>
        </div>
        ${pw("two", `${RB_DYN_CTL}<div class="lw-btns">${pbtn("up", "straight up")}${pbtn("out", "stretched out")}${pbtn("spin", "only q̇₁ = 2")}</div>`, { wide: true })}
        ${ppTraps([
          "$\\dot q_1 + \\dot q_2$ is the absolute angular velocity of link 2 — $q_2$ is measured from link 1.",
          "Here the angles start at the horizontal $x$ axis, so gravity comes with $\\cos$; for the pendulum of 4.3 (from the vertical) with $\\sin$.",
          "If your $M$ is not symmetric, there is a mistake in the derivatives.",
        ])}`,
      setup: (root) => rbWTwo(root),
      check: [
        { q: "How do you get $E_{kin,2}$ of the second mass?", opts: ["Differentiate its position $(x_2, y_2)$, then $\\frac12m_2(\\dot x_2^2 + \\dot y_2^2)$", "$\\frac12m_2a_2^2\\dot q_2^2$", "$m_2gy_2$", "$\\frac12m_2(\\dot q_1^2 + \\dot q_2^2)$"], why: "Mass 2 moves with both joints." },
        { q: "$a_1 = a_2 = 1$, $m_1 = m_2 = 1$, $q_2 = 90°$: $M(q) = $ …", opts: ["$\\begin{pmatrix}3 & 1\\\\ 1 & 1\\end{pmatrix}$", "$\\begin{pmatrix}5 & 2\\\\ 2 & 1\\end{pmatrix}$", "$\\begin{pmatrix}1 & 0\\\\ 0 & 1\\end{pmatrix}$", "$\\begin{pmatrix}2 & 1\\\\ 1 & 2\\end{pmatrix}$"], why: "$\\cos q_2 = 0$: $m_{11} = 2 + 1$, $m_{12} = m_{22} = 1$." },
        { q: "The arm points straight up ($q_1 = 90°$, $q_2 = 0$) and rests. Which torques are needed?", opts: ["None: both cosines are 0", "The maximum", "Only $\\tau_1$", "Only $\\tau_2$"], why: "The masses are right above the joints: no lever arm." },
        { q: "Which term is a Coriolis term?", opts: ["$-2m_2a_1a_2\\dot q_1\\dot q_2\\sin q_2$", "$m_2a_1a_2\\dot q_1^2\\sin q_2$", "$m_2a_2^2\\ddot q_2$", "$m_2ga_2\\cos(q_1 + q_2)$"], why: "Coriolis: a product of two different joint velocities. Squares are centripetal/centrifugal." },
      ],
    },
    {
      id: "4.5", title: "Newton–Euler and the recursive algorithm", short: "Newton–Euler", about: "Force = $m\\ddot c$, torque = $I\\dot\\omega + \\omega\\times I\\omega$; RNEA out and back in $O(n)$",
      html: () => `
        ${ppGist([
          "Look at each link on its own. <b>Newton:</b> $f = \\frac{d}{dt}(mv_C) = m\\ddot c$. <b>Euler:</b> $n_{CoM} = \\frac{d}{dt}(\\bar I\\omega) = \\bar I\\dot\\omega + \\omega\\times\\bar I\\omega$, about the centre of mass.",
          "Accelerations depend on the <b>preceding</b> links: compute them from the base to the end effector (<b>forward recursion</b>).",
          "Forces depend on the <b>subsequent</b> links: compute them from the end effector to the base (<b>backward recursion</b>).",
          "The <b>recursive Newton–Euler algorithm (RNEA)</b> solves inverse dynamics, $q, \\dot q, \\ddot q \\to \\tau$, in $O(n)$ — fast enough for real time.",
        ])}
        ${pw("rnea", RB_DYN_CTL, { wide: true })}
        <div class="card">
          <h3>In spatial (6-D) notation</h3>
          ${tx(`\\begin{pmatrix}n_{CoM}\\\\ f\\end{pmatrix} = \\begin{pmatrix}\\bar I\\dot\\omega + \\omega\\times\\bar I\\omega\\\\ m\\ddot c\\end{pmatrix}\\quad\\text{in short}\\quad \\mathbf f = I\\mathbf a + \\mathbf v\\times I\\mathbf v,\\qquad \\mathbf v = \\begin{pmatrix}\\omega\\\\ v_C\\end{pmatrix},\\ \\mathbf a = \\begin{pmatrix}\\dot\\omega\\\\ \\dot v_C\\end{pmatrix}`)}
          <ol class="small">
            <li><b>Forward</b>, for $i = 1 \\dots n$, with $\\mathbf v_0 = 0$ and $\\mathbf a_0 = -\\mathbf a_g$: $\\ \\mathbf v_i = \\mathbf v_{p(i)} + \\phi_i\\dot q_i$, $\\ \\mathbf a_i = \\mathbf a_{p(i)} + \\phi_i\\ddot q_i + \\dot\\phi_i\\dot q_i$.</li>
            <li><b>Newton–Euler</b> per link: $\\ \\mathbf f_i^a = I_i\\mathbf a_i + \\mathbf v_i\\times I_i\\mathbf v_i$.</li>
            <li><b>Backward</b>, for $i = n \\dots 1$: $\\ \\mathbf f_i = \\mathbf f_i^a - \\mathbf f_i^e + \\sum_{j \\in c(i)}\\mathbf f_j$, $\\ \\tau_i = \\phi_i^\\top\\mathbf f_i$.</li>
          </ol>
          ${ppFacts([
            ["$p(i)$, $c(i)$", "the link before $i$; the set of links directly after $i$ (several, if the chain branches)"],
            ["$\\phi_i$", "$6 \\times n_i$ motion matrix of joint $i$ ($n_i$: its DoF) — depends on the joint type"],
            ["$\\mathbf f_i^a$, $\\mathbf f_i^e$", "force due to the acceleration; sum of the external forces on link $i$, without gravity"],
            ["$\\mathbf a_0 = -\\mathbf a_g$", "gravity as an upward acceleration of the base — then no link needs it separately"],
          ])}
        </div>
        <div class="card">
          <h3>A single body in the plane</h3>
          <p class="small">For a drone or a platform with forces $f_i$ at points $r_i$ (from the centre of mass), Newton–Euler is just</p>
          ${tx(`\\ddot c = \\frac1m\\Big(\\sum_i f_i + mg\\Big),\\qquad \\dot\\omega = \\frac1{I_{zz}}\\sum_i (r_{i,x}f_{i,y} - r_{i,y}f_{i,x})`)}
          <p class="small">— a regular first task in recent exams. Rotation about a fixed axis is the analogue of straight motion: torque = moment of inertia · angular acceleration.</p>
        </div>
        ${ppTraps([
          "Motion goes <b>out</b> (base $\\to$ end effector), forces come <b>back</b> (end effector $\\to$ base).",
          "$\\mathbf a_0 = -\\mathbf a_g$: with gravity pointing down, the base accelerates <b>up</b>.",
          "$\\omega\\times\\bar I\\omega$ is the gyroscopic term; in the plane it is zero.",
        ])}`,
      setup: (root) => rbWRnea(root),
      check: [
        { q: "In which direction does RNEA compute velocities and accelerations?", opts: ["From the base to the end effector", "From the end effector to the base", "In any order", "Only at the end effector"], why: "They depend on the preceding links." },
        { q: "And the forces between the links?", opts: ["From the end effector to the base", "From the base to the end effector", "Before the accelerations", "They are not computed"], why: "A joint carries everything behind it." },
        { q: "How does RNEA take gravity into account?", opts: ["By setting $\\mathbf a_0 = -\\mathbf a_g$ at the base", "As an external force $\\mathbf f_i^e$ on each link", "It neglects gravity", "By changing the inertia tensors"], why: "The forward recursion hands it on to every link." },
        { q: "What is Euler's equation for a rigid body?", opts: ["$n_{CoM} = \\bar I\\dot\\omega + \\omega\\times\\bar I\\omega$", "$n_{CoM} = m\\ddot c$", "$n_{CoM} = \\bar I\\omega$", "$n_{CoM} = \\frac12\\omega^\\top\\bar I\\omega$"], why: "Time derivative of the angular momentum $\\bar I\\omega$." },
        { q: "How does the effort of RNEA grow with the number of joints $n$?", opts: ["$O(n)$", "$O(n^3)$", "$O(\\log n)$", "$O(2^n)$"], why: "One pass out, one pass back." },
      ],
    },
    {
      id: "4.6", title: "Lagrange or Newton–Euler? And reality", short: "Comparison, learning", about: "The two methods compared; friction, wear, tools and learning the dynamics",
      html: () => `
        ${ppGist([
          "Both methods give the <b>same</b> equation of motion; they differ in effort and in what else you learn.",
          "Both are only <b>approximations</b>: non-linear forces such as friction are hard to model but matter a lot.",
          "The dynamics also <b>change</b>: wear and tear, stretching materials — and with the task: contact, a grasped object, a tool.",
          "So the model has to be <b>adapted or learned</b> during the task.",
        ])}
        <div class="card">
          <table class="len-terms"><thead><tr><th></th><th>Lagrange</th><th>Newton–Euler (RNEA)</th></tr></thead><tbody>
            <tr><td><b>Starts from</b></td><td>energies of the <b>whole</b> system</td><td>forces and torques on <b>each link</b></td></tr>
            <tr><td><b>Then</b></td><td>formal differentiation</td><td>recursion out and back</td></tr>
            <tr><td><b>Result</b></td><td>closed model, analytically evaluable</td><td>numbers for given $q, \\dot q, \\ddot q$</td></tr>
            <tr><td><b>Effort</b></td><td>$O(n^3)$, very extensive</td><td>$O(n)$, real time</td></tr>
            <tr><td><b>Loads on the links</b></td><td>no — only driving torques</td><td>yes</td></tr>
          </tbody></table>
        </div>
        <div class="card">
          <h3>Learning the dynamics</h3>
          <p class="small">The slides show the joint torques of a pick-and-place task with and without an object of 851 g. The task has four phases — <b>approaching, grasping, placing, withdrawing</b> — and the torques with and without the object differ greatly.
            A model fitted to the empty hand is therefore wrong as soon as the object is in it.</p>
        </div>
        ${rbThink([
          ["You simulate a robot in a physics engine. Forward or inverse dynamics? And a controller that should follow a trajectory?", "<p>Simulation: forward dynamics (torques in, motion out). The controller: inverse dynamics — which torques produce the desired $q, \\dot q, \\ddot q$?</p>"],
          ["Why does the arm need torque at all when it stands still?", "<p>$\\tau = g(q)$: the motors hold the weight of the links. Brakes or springs can take over this part.</p>"],
        ])}
        ${ppTraps([
          "“Newton–Euler is more exact” is wrong — both describe the same rigid-body model and both miss friction and wear.",
        ])}`,
      check: [
        { q: "Which method also gives the loads on the individual links?", opts: ["Newton–Euler", "Lagrange", "Both", "Neither"], why: "It considers each link in isolation; Lagrange only yields the driving torques." },
        { q: "An advantage of Lagrange?", opts: ["Simple formulation and a closed, analytically evaluable model", "Linear effort in the number of joints", "It models friction exactly", "It needs no masses"], why: "The price is $O(n^3)$ and long calculations." },
        { q: "Why do both methods only approximate reality?", opts: ["Non-linear effects such as friction are hard to model", "They ignore gravity", "They only hold for prismatic joints", "They ignore the mass of the links"], why: "$\\varepsilon(q, \\dot q, \\ddot q)$ is usually neglected." },
        { q: "The robot picks up an object. What changes?", opts: ["Its dynamics — the torques for the same motion differ", "Its kinematics", "The number of joints", "Nothing"], why: "Hence learning or adapting the dynamics during the task." },
      ],
    },
  ],
});
