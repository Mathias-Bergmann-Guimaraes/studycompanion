// Robotics I, chapter 5: Control of Robot Systems — the closed loop, signals and the Laplace transform,
// transfer elements and block diagrams, the DC motor's speed loop, PID, stability of the PD-controlled
// joint (damping ratio ζ), and control concepts for manipulators (cascade, joint vs Cartesian space,
// hybrid force/position, impedance).
// Letters as on the slides: w reference, x_d control error, y control input, z disturbance, x output,
// r feedback; for a joint θ_v is the target and θ_d the control ERROR (d = Differenz, not "desired").

/* ---------------------------------------------------------------- Drawing: blocks */

// A block with a label (one or two lines) centred at (x, y).
const rbBlock = (x, y, bw, bh, label, cls = "") => {
  const ls = String(label).split("\n");
  return `<rect x="${x - bw / 2}" y="${y - bh / 2}" width="${bw}" height="${bh}" rx="5" class="rb-block ${cls}"/>` +
    ls.map((t, i) => `<text x="${x}" y="${y + 4 + (i - (ls.length - 1) / 2) * 14}" text-anchor="middle" class="rb-blk-t">${t}</text>`).join("");
};
const rbSum = (x, y, sign = "−") => `<circle cx="${x}" cy="${y}" r="9" class="rb-block"/><text x="${x + 11}" y="${y + 21}" class="rb-blk-t">${sign}</text>`;
const rbWire = (...pts) => `${pts.length > 2 ? `<path d="M${pts.slice(0, -1).map((p) => p.join(",")).join("L")}" class="w"/>` : ""}${arrowSVG(...pts.at(-2), ...pts.at(-1), "rb-wire", 2, 8)}`;
const rbLoopSVG = () => `<svg class="lw-svg rb-diagram" viewBox="0 0 600 190" role="img" aria-label="Block diagram of a closed control loop">
  ${rbWire([10, 70], [61, 70])}${rbSum(70, 70)}${rbWire([79, 70], [130, 70])}${rbBlock(180, 70, 100, 42, "Controller")}${rbWire([230, 70], [260, 70])}${rbBlock(305, 70, 90, 42, "Actuator")}
  ${rbWire([350, 70], [410, 70])}${rbBlock(455, 70, 90, 42, "Plant", "hot")}${rbWire([500, 70], [590, 70])}${rbWire([455, 14], [455, 49])}
  ${rbWire([545, 70], [545, 155], [395, 155])}${rbBlock(345, 155, 100, 38, "Sensor")}${rbWire([295, 155], [70, 155], [70, 79])}
  <text x="16" y="60" class="rb-jl">w</text><text x="96" y="60" class="rb-jl rb-err-t">x<tspan dy="3" font-size="9">d</tspan></text><text x="374" y="60" class="rb-jl">y</text><text x="570" y="60" class="rb-jl">x</text><text x="463" y="26" class="rb-jl">z</text><text x="52" y="130" class="rb-jl">r</text></svg>`;

/* ---------------------------------------------------------------- 5.1 Open against closed loop */

function rbWLoop(root) {
  const { w, fig, read } = ppW(root, "loop");
  const st = { K: 4, z: 0.6 };
  const draw = () => {
    lenOut(w, "K", rbN(st.K, 1)); lenOut(w, "z", rbN(st.z, 1));
    // Plant T·ẋ = −x + y − z with T = 1; z sets in at t = 6. Open: y = w. Closed: y = w + K(w − x).
    const sim = (K) => rbRK4((t, [x]) => [-x + 1 + K * (1 - x) - (t >= 6 ? st.z : 0)], [0], 0.05, 240).map(([x], i) => [i * 0.05, x]);
    const P = rbFrame(300, 210, [0, 12], [0, 1.25], { l: 30, r: 10, t: 12, b: 24 });
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 300 210" role="img" aria-label="Output with and without feedback">
      ${P.axes({ xt: [3, 6, 9, 12], yt: [0.5, 1], xl: "t", yl: "x" })}
      <line x1="${P.X(0)}" y1="${P.Y(1)}" x2="${P.X(12)}" y2="${P.Y(1)}" class="guide"/><line x1="${P.X(6)}" y1="12" x2="${P.X(6)}" y2="186" class="guide"/>
      <text x="${P.X(6) + 5}" y="${P.Y(0.12)}" class="cap">disturbance z</text>
      <path d="${rbCurve(P, sim(0))}" class="curve rb-c-c"/><path d="${rbCurve(P, sim(st.K))}" class="curve rb-c-a"/></svg>${rbKey([["rb-k-c", "open loop"], ["rb-k-a", "closed loop"]])}`;
    read.innerHTML = `${rbVals([["open loop, after z", rbN(1 - st.z, 3)], ["closed loop, after z", rbN(1 - st.z / (1 + st.K), 3)], ["desired value", 1]])}
      <p class="small">The open loop cannot see the disturbance; it stays off by the full $z$. Feedback shrinks the deviation to $\\frac{z}{1 + K}$ — without anybody having measured $z$. A purely proportional controller does not get rid of it completely: ${rbSee("5.5")}.</p>`;
    $$("[data-sec]", read).forEach((b) => (b.onclick = () => openRobSection(b.dataset.sec)));
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 5.2 The Laplace integral as an area */

const RB_LAP = {
  one: { f: () => 1, F: (s) => 1 / s, tex: "1", Ft: "\\frac1s" },
  ramp: { f: (t) => t, F: (s) => 1 / (s * s), tex: "t", Ft: "\\frac1{s^2}" },
  exp: { f: (t) => Math.exp(-0.5 * t), F: (s) => 1 / (s + 0.5), tex: "e^{-0.5t}", Ft: "\\frac1{s + 0.5}" },
  sin: { f: (t) => Math.sin(2 * t), F: (s) => 2 / (s * s + 4), tex: "\\sin(2t)", Ft: "\\frac2{s^2 + 4}" },
};
function rbWLap(root) {
  const { w, fig, read } = ppW(root, "lap");
  const st = { f: "one", s: 1 };
  const draw = () => {
    lenOut(w, "s", rbN(st.s, 2));
    const L = RB_LAP[st.f], P = rbFrame(300, 210, [0, 8], [-1.1, 2], { l: 28, r: 10, t: 12, b: 14 });
    const ts = Array.from({ length: 161 }, (_, i) => i / 20), g = ts.map((t) => [t, L.f(t) * Math.exp(-st.s * t)]);
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 300 210" role="img" aria-label="f(t) and f(t) times e to the minus s t">
      ${P.axes({ xt: [2, 4, 6, 8], yt: [-1, 1, 2], xl: "t" })}
      <path d="M${P.X(0)},${P.Y(0)}${rbCurve(P, g).replace("M", "L")}L${P.X(8)},${P.Y(0)}Z" class="rb-area"/>
      <path d="${rbCurve(P, ts.map((t) => [t, L.f(t)]), -1.1, 2)}" class="curve rb-c-c"/><path d="${rbCurve(P, g)}" class="curve rb-c-a"/></svg>
      ${rbKey([["rb-k-c", "f(t)"], ["rb-k-a", "f(t)·e<sup>−st</sup>, its area is F(s)"]])}`;
    read.innerHTML = `${tx(`f(t) = ${L.tex}`)}${tx(`F(s) = \\int_0^\\infty\\! e^{-st}f(t)\\,dt = ${L.Ft}`)}
      ${rbVals([[`F(${rbN(st.s, 2)}) = the area`, rbN(L.F(st.s), 4)]])}<p class="small">For real $s$ the transform is an area: the larger $s$, the faster $e^{-st}$ damps $f$. For too small $\\operatorname{Re}(s)$ the integral does not converge — here for ${st.f === "exp" ? "$s \\le -0.5$" : "$s \\le 0$"}.</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 5.3 Step responses */

const RB_ELS = {
  P: ["P", "y(t) = K\\,u(t)", "G(s) = K", (t, K) => K],
  I: ["I", "y(t) = K\\int_0^t u(\\tau)\\,d\\tau", "G(s) = \\frac Ks", (t, K) => K * t],
  D: ["D", "y(t) = K\\,\\dot u(t)", "G(s) = K\\,s", () => 0],
  Tt: ["T_t", "y(t) = K\\,u(t - T_t)", "G(s) = K\\,e^{-T_ts}", (t, K, T) => (t >= T ? K : 0)],
  PT1: ["PT1", "T\\dot y(t) + y(t) = K\\,u(t)", "G(s) = \\frac K{1 + Ts}", (t, K, T) => K * (1 - Math.exp(-t / T))],
};
function rbWStep(root) {
  const { w, fig, read } = ppW(root, "step");
  const st = { el: "I", K: 1, T: 1 };
  const draw = () => {
    lenOut(w, "K", rbN(st.K, 2)); lenOut(w, "T", rbN(st.T, 2));
    $$(".rb-T", w).forEach((e) => (e.hidden = st.el !== "Tt" && st.el !== "PT1"));
    const [, tf, G, f] = RB_ELS[st.el], P = rbFrame(300, 210, [-0.6, 5], [0, 3], { l: 28, r: 10, t: 12, b: 24 });
    const pts = [[-0.6, 0], [0, 0], ...Array.from({ length: 251 }, (_, i) => [i / 50, f(i / 50, st.K, st.T)])];
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 300 210" role="img" aria-label="Step response">
      ${P.axes({ xt: [1, 2, 3, 4, 5], yt: [1, 2, 3], xl: "t" })}
      <path d="${rbCurve(P, [[-0.6, 0], [0, 0], [0, 1], [5, 1]])}" class="rb-t" fill="none"/><path d="${rbCurve(P, pts, 0, 3)}" class="curve rb-c-a"/>
      ${st.el === "D" ? arrowSVG(P.X(0), P.Y(0), P.X(0), P.Y(2.8), "rb-v", 3, 10) + `<text x="${P.X(0) + 8}" y="${P.Y(2.6)}" class="cap">impulse K·δ(t)</text>` : ""}</svg>${rbKey([["rb-k-dash", "input u(t) = σ(t)"], ["rb-k-a", "output y(t)"]])}`;
    read.innerHTML = `${tx(tf)}${tx(G)}<p class="small">${{ P: "Follows at once, scaled by $K$.", I: "Adds up: a constant input gives a ramp $Kt$ — from $Y(s) = \\frac Ks\\cdot\\frac1s = \\frac K{s^2}$.", D: "Reacts only to <b>change</b>: an impulse at the step, nothing afterwards.",
      Tt: "The same signal, only later by the dead time $T_t$ — like a conveyor belt.", PT1: "First-order delay (motor windings, power converter): 63 % of $K$ after $t = T$." }[st.el]}</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 5.4 Speed control of the DC motor */

function rbWMotor(root) {
  const { w, fig, read } = ppW(root, "motor");
  const st = { KV: 5, ML: 0.4 };
  const RA = 1, LA = 0.1, KF = 1, J = 0.5, KST = 1, TST = 0.02, KJ = 1, US = 1, H = 0.005, T = 5;
  const draw = () => {
    lenOut(w, "KV", rbN(st.KV, 1)); lenOut(w, "ML", rbN(st.ML, 1));
    const y = rbRK4((t, [uA, iA, om]) => [(KST * st.KV * (US - KJ * om) - uA) / TST, (uA - KF * om - RA * iA) / LA, (KF * iA - (t >= 2.5 ? st.ML : 0)) / J], [0, 0, 0], H, T / H);
    const P = rbFrame(300, 210, [0, T], [0, 1.6], { l: 30, r: 10, t: 12, b: 24 });
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 300 210" role="img" aria-label="Motor speed over time">
      ${P.axes({ xt: [1, 2, 3, 4, 5], yt: [0.5, 1, 1.5], xl: "t [s]", yl: "ω" })}
      <line x1="${P.X(0)}" y1="${P.Y(1)}" x2="${P.X(T)}" y2="${P.Y(1)}" class="guide"/><line x1="${P.X(2.5)}" y1="12" x2="${P.X(2.5)}" y2="186" class="guide"/><text x="${P.X(2.5) + 5}" y="${P.Y(0.08)}" class="cap">load M<tspan dy="3" font-size="9">L</tspan></text>
      <path d="${rbCurve(P, y.map((s, i) => [i * H, s[2]]).filter((_, i) => i % 4 === 0), 0, 1.6)}" class="curve rb-c-a"/></svg>`;
    // Steady state: KV(US − ω) = KF ω + RA iA, KF iA = M_L.
    const ss = (M) => (st.KV * KST * US - (RA * M) / KF) / (KF + st.KV * KST * KJ);
    read.innerHTML = `${rbVals([["target speed", 1], ["steady speed without load", rbN(ss(0), 3)], ["steady speed with load", rbN(ss(st.ML), 3)]])}
      <p class="small">Normalised values ($R_A = K_F = K_{ST} = K_J = 1$). The amplifier $K_V$ is a P controller: a larger $K_V$ comes closer to the target and holds it better under load — but an offset stays, and the motor starts to oscillate.</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 5.5 PID on a second-order plant */

function rbWPid(root) {
  const { w, fig, read, on } = ppW(root, "pid");
  const st = { P: 4, I: 0, D: 0 };
  const dz = 0.4, H = 0.02, T = 15;
  const draw = () => {
    ["P", "I", "D"].forEach((k) => lenOut(w, k, rbN(st[k], 1)));
    // Plant ÿ + 2·0.4·ẏ + y = u. The step of the reference makes the D part an impulse: ẏ(0⁺) = K_d.
    const sim = rbRK4((_, [y, v, q]) => { const e = 1 - y; return [v, st.P * e + st.I * q - st.D * v - 2 * dz * v - y, e]; }, [0, st.D, 0], H, T / H);
    const stable = (2 * dz + st.D) * (1 + st.P) > st.I + 1e-9;
    const ss = st.I > 0 ? (stable ? 1 : NaN) : st.P / (1 + st.P);
    const peak = Math.max(...sim.map((s) => s[0]));
    const G = rbFrame(300, 220, [0, T], [-0.1, 2], { l: 30, r: 10, t: 12, b: 24 });
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 300 220" role="img" aria-label="Step response of the PID loop">
      ${G.axes({ xt: [5, 10, 15], yt: [0.5, 1, 1.5, 2], xl: "t", yl: "x" })}
      <line x1="${G.X(0)}" y1="${G.Y(1)}" x2="${G.X(T)}" y2="${G.Y(1)}" class="guide"/><path d="${rbCurve(G, sim.map((s, i) => [i * H, s[0]]).filter((_, i) => i % 3 === 0), -0.1, 2)}" class="curve rb-c-a"/></svg>`;
    read.innerHTML = `${rbVals([["K(s)", `${rbN(st.P, 1)}${st.I ? ` + ${rbN(st.I, 1)}/s` : ""}${st.D ? ` + ${rbN(st.D, 1)}·s` : ""}`], ["remaining error", stable ? rbN(1 - ss, 3) : "—"], ["overshoot over the target", stable ? `${rbN(Math.max(0, (peak - 1) * 100), 0)} %` : "—"]])}
      <p class="small">${!stable ? "<b class=\"rb-err-t\">Unstable:</b> too much I for this P and D — it swings up." : st.I ? "The I part keeps adding up while an error is left, so the error goes to 0." : st.P ? "Without I an offset $\\frac1{1 + K_p}$ remains: with no error, P gives no output." : "No P and no I: nothing pulls towards the target."}</p>`;
  };
  const set = (P, I, D) => () => { Object.assign(st, { P, I, D }); ["P", "I", "D"].forEach((k) => ($(`input[data-k="${k}"]`, w).value = st[k])); draw(); };
  on("p", set(4, 0, 0)); on("i", set(0, 0.4, 0)); on("pd", set(4, 0, 2.5)); on("pi", set(2, 1, 0)); on("pid", set(6, 3, 3.5));
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 5.6 PD on one joint: ζ and the poles */

function rbWZeta(root) {
  const { w, fig, read, on } = ppW(root, "zeta");
  const st = { Kp: 4, Kd: 0, M: 1, b: 1 };
  const draw = () => {
    ["Kp", "Kd", "M", "b"].forEach((k) => lenOut(w, k, rbN(st[k], 2)));
    const wn = Math.sqrt(st.Kp / st.M), z = (st.b + st.Kd) / (2 * Math.sqrt(st.Kp * st.M)), T = 8, H = 0.02;
    const y = rbRK4((_, [e, v]) => [v, -2 * z * wn * v - wn * wn * e], [1, 0], H, T / H);
    const G = rbFrame(200, 200, [0, T], [-1, 1], { l: 28, r: 6, t: 12, b: 12 }), S = rbFrame(170, 200, [-8, 2], [-5, 5], { l: 6, r: 6, t: 12, b: 12 });
    const crit = Math.abs(z - 1) < 0.005, real = -z * wn, d = wn * Math.sqrt(Math.abs(z * z - 1));
    const poles = crit ? [[real, 0]] : z > 1 ? [[real + d, 0], [real - d, 0]] : [[real, d], [real, -d]];
    fig.innerHTML = `<div class="gk-two rb-even"><svg class="lw-svg" viewBox="0 0 200 200" role="img" aria-label="Control error over time">
        ${G.axes({ xt: [2, 4, 6, 8], yt: [-1, 1], xl: "t", yl: "error" })}<path d="${rbCurve(G, y.map((s, i) => [i * H, s[0]]).filter((_, i) => i % 3 === 0))}" class="curve rb-c-a"/></svg>
      <svg class="lw-svg" viewBox="0 0 170 200" role="img" aria-label="Poles in the s-plane"><rect x="${S.X(-8)}" y="12" width="${S.X(0) - S.X(-8)}" height="176" class="rb-half"/>
        ${S.axes({ xl: "Re s", yl: "Im s" })}${poles.map(([a, b]) => { const x = S.X(Math.max(-8, a)), yy = S.Y(Math.max(-5, Math.min(5, b))); return `<path d="M${x - 5},${yy - 5}L${x + 5},${yy + 5}M${x - 5},${yy + 5}L${x + 5},${yy - 5}" class="rb-pole"/>`; }).join("")}</svg></div>`;
    read.innerHTML = `${tx(`\\omega_n = \\sqrt{\\tfrac{K_p}M} = ${rt(wn, 2)},\\qquad \\zeta = \\frac{b + K_d}{2\\sqrt{K_pM}} = ${rt(z, 2)}`)}
      <p><b>${crit ? "ζ = 1: critically damped" : z > 1 ? "ζ > 1: aperiodic" : "ζ < 1: damped oscillation"}</b></p>
      <p class="small">Poles: ${poles.map(([a, b]) => `$${rt(a, 2)}${b ? ` ${b > 0 ? "+" : "-"} ${rt(Math.abs(b), 2)}j` : ""}$`).join(", ")}. ${crit ? "One double real root — as fast as possible without overshoot." : z > 1 ? "Two real roots; the one closer to 0 makes it slow." : "A complex pair: the imaginary part is the oscillation, the real part its decay."}
        Critical damping needs $K_d = 2\\sqrt{K_pM} - b = ${rt(2 * Math.sqrt(st.Kp * st.M) - st.b, 2)}$.</p>`;
  };
  on("crit", () => { st.Kd = Math.max(0, 2 * Math.sqrt(st.Kp * st.M) - st.b); $('input[data-k="Kd"]', w).value = st.Kd; draw(); });
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 5.7 Impedance */

function rbWImp(root) {
  const { w, fig, read, on } = ppW(root, "imp");
  const st = { k: 100, d: 20, m: 2, F: 10 };
  const draw = () => {
    ["k", "d", "m", "F"].forEach((k) => lenOut(w, k, rbN(st[k], 1)));
    const H = 0.005, T = 2, y = rbRK4((_, [x, v]) => [v, (st.F - st.d * v - st.k * x) / st.m], [0, 0], H, T / H), end = (100 * st.F) / st.k;
    const top = Math.max(4, 1.15 * Math.max(...y.map((s) => 100 * s[0]))), P = rbFrame(300, 210, [0, T], [0, top], { l: 34, r: 10, t: 12, b: 24 });
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 300 210" role="img" aria-label="Displacement of the hand under a constant push">
      ${P.axes({ xt: [0.5, 1, 1.5, 2], yt: [Math.round(top / 2), Math.floor(top)], xl: "t [s]", yl: "x [cm]" })}
      <line x1="${P.X(0)}" y1="${P.Y(end)}" x2="${P.X(T)}" y2="${P.Y(end)}" class="guide"/><path d="${rbCurve(P, y.map((s, i) => [i * H, 100 * s[0]]).filter((_, i) => i % 3 === 0))}" class="curve rb-c-a"/></svg>`;
    const z = st.d / (2 * Math.sqrt(st.k * st.m));
    read.innerHTML = `${tx(`F(s) = (k + d\\,s + m\\,s^2)\\,X(s)`)}${rbVals([["yields by F/k", `${rbN(end, 2)} cm`], ["damping ratio", rbN(z, 2)]])}
      <p class="small">Somebody pushes the hand with ${rbN(st.F, 1)} N. ${st.k >= 300 ? "Stiff: it hardly gives way — good for precise positioning, rough in contact." : "Compliant: it gives way — good for wiping, opening doors, people nearby."} ${z < 0.4 ? "Too little damping: it bounces." : ""}</p>`;
  };
  const set = (o) => () => { Object.assign(st, o); Object.entries(o).forEach(([k, v]) => ($(`input[data-k="${k}"]`, w).value = v)); draw(); };
  on("soft", set({ k: 50, d: 20 })); on("stiff", set({ k: 500, d: 60 })); on("bounce", set({ k: 300, d: 5 }));
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- Chapter */

ROB_CHAPTERS.push({
  n: 5, title: "Control",
  headline: "Measure, compare, correct — <span class=\"accent\">control</span>",
  intro: "No model is exact and disturbances come unannounced. A closed loop measures the output, compares it with the reference and corrects. The Laplace transform turns its differential equations into algebra; PID is the workhorse; for contact, position and force have to be controlled together.",
  sections: [
    {
      id: "5.1", title: "The closed loop", short: "Closed loop", about: "Reference, error, control input, plant, disturbance, feedback — and why the minus sign matters",
      html: () => `
        ${ppGist([
          "<b>Control theory</b>: automatic, goal-oriented influencing of dynamic processes at run time — with <b>incomplete system knowledge</b>, in particular under disturbances.",
          "A <b>control system</b> continuously observes the plant's output, computes the deviation from a reference value and uses this error to adjust the output.",
          "<b>Closed loop</b> (Regelung): the output is fed back. <b>Open loop</b> (Steuerung): it is not, so disturbances go unnoticed.",
          "Essential: the feedback is <b>subtracted</b> from the reference.",
        ])}
        <div class="card">
          <h3>The standard loop</h3>
          <div class="nm-scroll">${rbLoopSVG()}</div>
          ${ppFacts([
            ["$w$", "reference (Führungsgröße)"], ["$x_d = w - r$", "control error (Regeldifferenz)"], ["$y$", "control input (Stellgröße)"],
            ["$z$", "disturbance (Störgröße)"], ["$x$", "system output (Ausgangsgröße)"], ["$r$", "feedback (Rückführgröße)"],
          ])}
          <p class="small">With a sensor $r = K_jx$ and the reference chosen as $w = K_jx_s$ for the desired value $x_s$: $x_d = K_j(x_s - x)$.
            The chain when a disturbance grows: $z\\uparrow,\\ x\\downarrow,\\ r\\downarrow,\\ x_d\\uparrow,\\ y\\uparrow,\\ x\\uparrow$ — the disturbance is regulated.</p>
        </div>
        ${pw("loop", `${pslider("K", "gain K", 0.5, 20, 0.5, 4)}${pslider("z", "disturbance z", 0, 1, 0.1, 0.6)}`)}
        <div class="card">
          <h3>Loops everywhere</h3>
          ${ppFacts([
            ["Steering a car", "eye = sensor, brain = comparison and controller, hand and steering wheel = actuator, car = plant; desired path = reference"],
            ["DC motor", `amplifier, power converter, motor with load, tachometer: ${rbSee("5.4")}`],
            ["ARMAR-6", "high level: a computer controls the joints' position, velocity and torque over EtherCAT at 1000 Hz; low level: motor controllers for PWM and current at up to 20 kHz, measuring position, torque and current"],
          ])}
        </div>
        ${ppTraps([
          "The slides use two sets of letters: first $u$ = control input and $y$ = output of the plant, then in the loop $y$ = <b>control input</b> and $x$ = output. Look at the drawing, not at the letter.",
          "With a plus at the comparison the error grows instead of shrinking.",
        ])}`,
      setup: (root) => rbWLoop(root),
      check: [
        { q: "What makes a loop <b>closed</b>?", opts: ["The output is measured and fed back", "The plant is enclosed", "The disturbance is known", "There is no reference"], why: "Without feedback it is open-loop control (Steuerung)." },
        { q: "What is the control error?", opts: ["Reference minus feedback, $x_d = w - r$", "Feedback plus reference", "The disturbance", "The output of the actuator"], why: "The feedback is subtracted." },
        { q: "Steering a car: what is the actuator?", opts: ["Hand and steering wheel", "The eye", "The brain", "The desired path"], why: "The eye is the sensor, the brain the controller, the car the plant." },
        { q: "What does the controller need to know about the disturbance?", opts: ["Nothing exact — it reacts to its effect on the output", "Its full course over time", "Its Laplace transform", "Its cause"], why: "Control works with incomplete knowledge of plant and disturbance." },
        { q: "What does the plant do in the block diagram?", opts: ["It is the process to be influenced: control input and disturbance in, system output out", "It compares reference and feedback", "It measures the output", "It computes the control law"], why: "Strecke in German." },
      ],
    },
    {
      id: "5.2", title: "Signals and the Laplace transform", short: "Laplace", about: "Sampling, quantisation; $F(s) = \\int_0^\\infty e^{-st}f(t)\\,dt$ turns derivatives into factors",
      html: () => `
        ${ppGist([
          "<b>Analog</b> signals are continuous in time and value. <b>Sampling</b> makes time discrete, <b>quantisation</b> the values: a digital signal.",
          "<b>Laplace transform:</b> $F(s) = \\mathcal L\\{f(t)\\} = \\int_0^\\infty e^{-st}f(t)\\,dt$ with $s = \\sigma + j\\omega$.",
          "Derivatives and integrals become <b>algebra</b>: $\\mathcal L\\{\\dot f\\} = sF(s) - f(0)$, $\\ \\mathcal L\\{\\int_0^tf\\,d\\tau\\} = \\frac1sF(s)$.",
          "It converges if $|f(t)| \\le Me^{\\alpha t}$ (at most exponential growth) and $\\operatorname{Re}(s) > \\alpha$. Discrete-time signals use the <b>Z-transform</b> instead.",
        ])}
        ${pw("lap", `${pseg("f", [["one", "1"], ["ramp", "t"], ["exp", "e<sup>−0.5t</sup>"], ["sin", "sin 2t"]], "one")}${pslider("s", "s (real)", 0.2, 3, 0.05, 1)}`)}
        <div class="card">
          <h3>Table</h3>
          <div class="nm-scroll"><table class="len-terms"><thead><tr><th>$f(t)$, $t \\ge 0$</th><th>$F(s)$</th><th>$f(t)$</th><th>$F(s)$</th></tr></thead><tbody>
            <tr><td>$\\delta(t)$ (impulse)</td><td>$1$</td><td>$\\sin(\\alpha t)$</td><td>$\\dfrac\\alpha{s^2 + \\alpha^2}$</td></tr>
            <tr><td>$\\sigma(t)$ (step), $1$</td><td>$\\dfrac1s$</td><td>$\\cos(\\alpha t)$</td><td>$\\dfrac s{s^2 + \\alpha^2}$</td></tr>
            <tr><td>$t^n$</td><td>$\\dfrac{n!}{s^{n+1}}$</td><td>$\\sinh(kt)$</td><td>$\\dfrac k{s^2 - k^2}$</td></tr>
            <tr><td>$e^{\\alpha t}$</td><td>$\\dfrac1{s - \\alpha}$</td><td>$\\cosh(kt)$</td><td>$\\dfrac s{s^2 - k^2}$</td></tr>
            <tr><td>$t^ne^{\\alpha t}$</td><td>$\\dfrac{n!}{(s - \\alpha)^{n+1}}$</td><td></td><td></td></tr>
          </tbody></table></div>
          <h3>Rules</h3>
          ${ppFacts([
            ["Linearity", "$\\mathcal L\\{af_1 + bf_2\\} = aF_1(s) + bF_2(s)$"],
            ["Differentiation", "$\\mathcal L\\{\\dot f\\} = sF(s) - f(0)$, twice: $s^2F(s) - sf(0) - \\dot f(0)$"],
            ["Integration", "$\\mathcal L\\big\\{\\int_0^tf(\\tau)d\\tau\\big\\} = \\frac1sF(s)$"],
            ["Convolution", "$\\mathcal L\\{f_1 * f_2\\} = F_1(s)\\cdot F_2(s)$"],
            ["Shift in time", "$\\mathcal L\\{f(t - T)\\} = e^{-sT}F(s)$"],
            ["Final value", "$\\lim_{t\\to\\infty}f(t) = \\lim_{s\\to0}sF(s)$, if the limit in time exists"],
          ])}
          <h3>Two derivations</h3>
          ${tx(`\\mathcal L\\{1\\} = \\int_0^\\infty e^{-st}dt = \\Big[-\\frac1se^{-st}\\Big]_0^\\infty = \\frac1s,\\qquad \\mathcal L\\{\\dot f\\} = \\big[e^{-st}f(t)\\big]_0^\\infty + s\\int_0^\\infty e^{-st}f(t)dt = sF(s) - f(0)`)}
          <p class="small">The second is integration by parts, assuming $e^{-st}f(t) \\to 0$. $\\mathcal L\\{t\\} = \\frac1{s^2}$ works the same way.</p>
        </div>
        <details class="len-aside"><summary>From sensor to processor and back</summary><div><p class="small">Sensor → input amplifier with <b>anti-aliasing filter</b> (removes high interference frequencies) → <b>sample-and-hold</b> (keeps the value constant within a sampling period) → <b>A/D converter</b> → digital signal processor → <b>D/A converter</b> → output amplifier, which smooths the signal (<b>reconstruction filter</b>) → actuator.</p></div></details>
        ${ppTraps([
          "$-f(0)$: the initial value belongs to the derivative rule. It only disappears if the system starts at rest.",
          "$e^{\\alpha t} \\to \\frac1{s - \\alpha}$: a decaying $e^{-\\alpha t}$ gives $\\frac1{s + \\alpha}$.",
        ])}`,
      setup: (root) => rbWLap(root),
      check: [
        { q: "$\\mathcal L\\{\\dot f(t)\\} = $ …", opts: ["$sF(s) - f(0)$", "$\\frac1sF(s)$", "$\\dot F(s)$", "$F(s) - sf(0)$"], why: "Integration by parts." },
        { q: "The Laplace transform of the unit step?", opts: ["$\\frac1s$", "$1$", "$s$", "$\\frac1{s^2}$"], why: "$1$ belongs to the impulse, $\\frac1{s^2}$ to the ramp $t$." },
        { q: "$\\mathcal L\\{e^{-3t}\\} = $ …", opts: ["$\\frac1{s + 3}$", "$\\frac1{s - 3}$", "$\\frac3{s^2 + 9}$", "$e^{-3s}$"], why: "$\\alpha = -3$ in $\\frac1{s - \\alpha}$." },
        { q: "Why use the Laplace transform in control?", opts: ["Differential equations become algebraic equations", "It removes disturbances", "It discretises the signals", "It makes the plant linear"], why: "Solve in $s$, then transform back or read off the poles." },
        { q: "What does sampling do to an analog signal?", opts: ["It makes time discrete; the values stay continuous", "It makes the values discrete", "It removes noise", "It integrates the signal"], why: "Discrete values come from amplitude quantisation." },
      ],
    },
    {
      id: "5.3", title: "Transfer elements and block diagrams", short: "Transfer elements", about: "$Y(s) = G(s)U(s)$; P, I, D, dead time; how to simplify a block diagram",
      html: () => `
        ${ppGist([
          "A <b>linear time-invariant (LTI)</b> element is described by its <b>transfer function</b> $G(s) = \\frac{Y(s)}{U(s)}$ = output / input.",
          "In the time domain it is a <b>convolution</b>: $y(t) = g(t) * u(t) = \\int_0^tg(\\tau)u(t - \\tau)d\\tau$; in the $s$ domain a product $Y = G\\cdot U$.",
          "Elementary: <b>P</b> $K$, <b>I</b> $\\frac Ks$, <b>D</b> $Ks$, <b>dead time</b> $Ke^{-T_ts}$. Each symbol shows the element's <b>step response</b>.",
          "Blocks in <b>series multiply</b>, in <b>parallel add</b>, <b>negative unity feedback</b> gives $\\frac{F}{1 + F}$.",
        ])}
        ${pw("step", `${pseg("el", Object.entries(RB_ELS).map(([k, v]) => [k, k === "Tt" ? "dead time" : v[0]]), "I")}${pslider("K", "K", 0.2, 2.5, 0.1, 1)}<div class="rb-T">${pslider("T", "T", 0.2, 3, 0.1, 1)}</div>`)}
        <div class="card">
          <h3>Rules for block diagrams</h3>
          <div class="nm-scroll"><table class="len-terms"><thead><tr><th>Diagram</th><th>One block</th></tr></thead><tbody>
            <tr><td>$F_1$, $F_2$ in <b>parallel</b></td><td>$Y = (F_1 \\pm F_2)\\,U$</td></tr>
            <tr><td>$F_1$, $F_2$ in <b>series</b></td><td>$Y = F_1F_2\\,U$</td></tr>
            <tr><td>$F$ with output <b>fed back</b> (minus)</td><td>$Y = \\dfrac F{1 + F}\\,U$</td></tr>
            <tr><td>the same, disturbance $Z$ entering through $F_2$ behind $F_1$</td><td>$Y = \\dfrac{F_1}{1 + F_1}\\,U + \\dfrac{F_2}{1 + F_1}\\,Z$</td></tr>
          </tbody></table></div>
          <p class="small">Why $\\frac F{1 + F}$: the block sees $U - Y$, so $Y = F(U - Y)$, $\\ Y(1 + F) = FU$. With something in the feedback path, $F$ forward and $H$ back, the same steps give $\\frac F{1 + FH}$.</p>
          <h3>Three more elements</h3>
          ${ppFacts([
            ["S-element", "summing: $y = \\pm u_1 \\pm u_2$"],
            ["Ch-element", "characteristic curve: $y = K\\cdot f(u)$ — not linear"],
            ["M-element", "multiplication: $y = K\\cdot u_1u_2$ — not linear"],
          ])}
        </div>
        <div class="card">
          <h3>Test functions</h3>
          <p class="small">To get to know a system, feed it an <b>impulse</b>, a <b>step</b>, a <b>ramp</b> or a <b>harmonic</b> function. The response to a step $u(t) = x_{e_0}\\sigma(t)$, divided by its height $x_{e_0}$, is the (normalised) <b>step response</b></p>
          ${tx(`h(t) = \\mathcal L^{-1}\\Big\\{\\frac{G(s)}s\\Big\\}`)}
        </div>
        ${ppTraps([
          "$\\frac F{1 + F}$ has a <b>plus</b> because of the minus at the summing point.",
          "The I-element's step response is a ramp; the D-element's is an impulse. The symbols in the blocks show exactly these curves.",
        ])}`,
      setup: (root) => rbWStep(root),
      check: [
        { q: "What is a transfer function?", opts: ["$G(s) = Y(s)/U(s)$, output over input in the Laplace domain", "$y(t)/u(t)$", "$U(s)\\cdot Y(s)$", "The step response"], why: "For an LTI element, starting at rest." },
        { q: "The transfer function of an I-element?", opts: ["$K/s$", "$Ks$", "$K$", "$Ke^{-sT}$"], why: "Integration is division by $s$." },
        { q: "Which element answers a step with a ramp?", opts: ["I", "P", "D", "Dead time"], why: "$\\frac Ks\\cdot\\frac1s = \\frac K{s^2} \\to Kt$." },
        { q: "$F(s)$ with negative unity feedback becomes …", opts: ["$\\frac F{1 + F}$", "$\\frac F{1 - F}$", "$\\frac1{1 + F}$", "$F^2$"], why: "$Y = F(U - Y)$." },
        { q: "Two blocks in series: the common transfer function is …", opts: ["$F_1F_2$", "$F_1 + F_2$", "$\\frac{F_1}{F_2}$", "$\\frac{F_1}{1 + F_2}$"], why: "In parallel they add." },
      ],
    },
    {
      id: "5.4", title: "Example: speed control of a DC motor", short: "DC motor", about: "From physical laws to a block diagram, step by step",
      html: () => `
        ${ppGist([
          "Recipe: write down the <b>physical laws</b> $\\to$ <b>Laplace</b> transform them (starting at rest) $\\to$ read each as output = $G(s)$ · input $\\to$ connect the <b>blocks</b>.",
          "Windings: first-order delay. Mechanics $J\\dot\\omega = M_E$: an integrator. Power converter: first-order delay. Amplifier and tachometer: P elements.",
          "Two loops: the outer <b>control loop</b> through the tachometer, and an inner one the motor brings itself — the <b>back EMF</b>.",
        ])}
        <div class="card">
          <h3>From law to block</h3>
          <div class="nm-scroll"><table class="len-terms"><thead><tr><th>Part</th><th>Law</th><th>In the $s$ domain</th></tr></thead><tbody>
            <tr><td>Armature circuit</td><td>$u_R = u_A - e_M = R_Ai_A + L_A\\dot i_A$</td><td>$I_A = \\dfrac{1/R_A}{1 + \\frac{L_A}{R_A}s}\\,U_R$</td></tr>
            <tr><td>Back EMF</td><td>$e_M = K_F\\,\\omega$</td><td>$E_M = K_F\\,\\Omega$</td></tr>
            <tr><td>Armature torque</td><td>$M_A = K_F\\,i_A$</td><td>$M_A = K_F\\,I_A$</td></tr>
            <tr><td>Mechanics</td><td>$J\\dot\\omega = M_E = M_A - M_L$</td><td>$\\Omega = \\dfrac1{Js}\\,M_E$</td></tr>
            <tr><td>Power converter</td><td>$T_{ST}\\dot u_A + u_A = K_{ST}u_G$</td><td>$U_A = \\dfrac{K_{ST}}{1 + T_{ST}s}\\,U_G$</td></tr>
            <tr><td>Amplifier (controller)</td><td>$u_G = K_Vu_D$</td><td>$U_G = K_VU_D$</td></tr>
            <tr><td>Tachometer (sensor)</td><td>$u_J = K_J\\,\\omega$</td><td>$U_J = K_J\\,\\Omega$, $\\ U_D = U_S - U_J$</td></tr>
          </tbody></table></div>
          <p class="small">The load torque $M_L$ is the disturbance: it enters with a minus just before the integrator $\\frac1{Js}$.</p>
          <h3>One of them in detail</h3>
          ${tx(`\\tfrac{L_A}{R_A}\\dot i_A + i_A = \\tfrac1{R_A}u_R\\ \\xrightarrow{\\ \\mathcal L,\\ i_A(0) = 0\\ }\\ \\Big(\\tfrac{L_A}{R_A}s + 1\\Big)I_A = \\tfrac1{R_A}U_R\\ \\Rightarrow\\ I_A = \\underbrace{\\frac{1/R_A}{1 + \\frac{L_A}{R_A}s}}_{G_1(s)}U_R`)}
        </div>
        ${pw("motor", `${pslider("KV", "amplifier K<sub>V</sub>", 0.5, 20, 0.5, 5)}${pslider("ML", "load M<sub>L</sub>", 0, 1, 0.1, 0.4)}`)}
        ${ppTraps([
          "The back EMF $e_M = K_F\\omega$ is feedback inside the plant — not part of the controller.",
          "$M_E = M_A - M_L$: only the difference accelerates the motor.",
        ])}`,
      setup: (root) => rbWMotor(root),
      check: [
        { q: "$T\\dot u_A + u_A = K u_G$, starting at rest. Transfer function from $u_G$ to $u_A$?", opts: ["$\\frac K{1 + Ts}$", "$\\frac{1 + Ts}K$", "$K(1 + Ts)$", "$\\frac K{Ts}$"], why: "$(Ts + 1)U_A = KU_G$." },
        { q: "$J\\dot\\omega = M_E$ becomes which block?", opts: ["$\\frac1{Js}$, an integrator", "$Js$, a differentiator", "$J$, a P element", "$\\frac1{1 + Js}$"], why: "$Js\\,\\Omega = M_E$." },
        { q: "What is the disturbance in the motor example?", opts: ["The load torque $M_L$", "The back EMF $e_M$", "The tachometer voltage $u_J$", "The set voltage $u_S$"], why: "It enters before the mechanical integrator." },
        { q: "Which part is the sensor?", opts: ["The tachometer generator", "The power converter", "The amplifier", "The armature"], why: "It turns the speed into a voltage $u_J = K_J\\omega$." },
      ],
    },
    {
      id: "5.5", title: "P, feedforward and PID controllers", short: "PID", about: "What the P, I and D parts do; steady-state error; the standard form",
      html: () => `
        ${ppGist([
          "<b>P control</b> of a joint's velocity: $\\dot\\theta_r(t) = K_p(\\theta_v(t) - \\theta(t))$. If the error is 0, the joint does not move — so it always lags behind a moving target.",
          "<b>Feedforward</b>: add the known target velocity, $\\dot\\theta_r = K_p(\\theta_v - \\theta) + \\dot\\theta_d$ — the joint moves even when the error is 0.",
          "<b>PID:</b> $\\tau(t) = K_p\\theta_d(t) + K_i\\int_0^t\\theta_d(t')dt' + K_d\\dot\\theta_d(t)$, transfer function $K_p + K_i\\frac1s + K_ds$.",
          "<b>P</b>: virtual spring, reduces the position error. <b>D</b>: virtual damper, reduces the velocity error. <b>I</b>: removes the remaining offset.",
        ])}
        ${pw("pid", `<div class="lw-btns">${pbtn("p", "P")}${pbtn("i", "I")}${pbtn("pd", "PD")}${pbtn("pi", "PI")}${pbtn("pid", "PID")}</div>
          ${pslider("P", "K<sub>p</sub>", 0, 10, 0.5, 4)}${pslider("I", "K<sub>i</sub>", 0, 6, 0.2, 0)}${pslider("D", "K<sub>d</sub>", 0, 6, 0.5, 0)}<p class="small muted">Plant: PT2 (second-order delay) with gain 1 and damping 0.4.</p>`)}
        <div class="card">
          <h3>Standard form</h3>
          ${tx(`y(t) = K_p\\Big(x_d(t) + \\frac1{T_N}\\int_0^tx_d(\\tau)d\\tau + T_V\\,\\dot x_d(t)\\Big),\\qquad K_i = \\frac{K_p}{T_N},\\quad K_d = K_pT_V`)}
          <p class="small">$T_N$: integral time, $T_V$: derivative time. PID controllers are so common because they suit almost all kinds of processes, are robust and easy to realise.</p>
          <table class="len-terms"><thead><tr><th>Part</th><th>Gives</th><th>Costs</th></tr></thead><tbody>
            <tr><td><b>P</b></td><td>a prompt reaction, favourable control behaviour</td><td>leaves an offset (on a plant without integrator)</td></tr>
            <tr><td><b>I</b></td><td><b>steady-state accuracy</b></td><td>slow, tends to overshoot, can destabilise</td></tr>
            <tr><td><b>D</b></td><td><b>fast</b> regulation, damping</td><td>amplifies measurement noise</td></tr>
          </tbody></table>
        </div>
        ${ppTraps([
          "On the slides $\\theta_d$ is the <b>control error</b> $\\theta_v - \\theta$, not the desired angle; $\\theta_v$ is the target. On the feedforward slide, though, $\\dot\\theta_d$ stands for the target velocity fed in from outside.",
          "Without an I part an error remains. A larger $K_p$ makes it smaller, never 0.",
          "In the Laplace domain: I is $\\frac1s$, D is $s$ — not the other way round.",
        ])}`,
      setup: (root) => rbWPid(root),
      check: [
        { q: "Which part removes the steady-state error?", opts: ["I", "P", "D", "Feedforward gravity"], why: "It keeps adding up as long as an error is left." },
        { q: "The transfer function of a PID controller?", opts: ["$K_p + \\frac{K_i}s + K_ds$", "$K_p + K_is + \\frac{K_d}s$", "$K_pK_iK_d$", "$\\frac{K_p}{1 + K_is + K_ds^2}$"], why: "Integration $\\to\\frac1s$, differentiation $\\to s$." },
        { q: "Which part acts like a virtual damper?", opts: ["D", "P", "I", "None"], why: "P is the virtual spring." },
        { q: "What does feedforward add to P control of a joint?", opts: ["The known target velocity, so the joint moves even without an error", "An integral of the error", "A second sensor", "Damping"], why: "Pure P control only moves when there is an error." },
        { q: "Standard form: what is $K_d$?", opts: ["$K_pT_V$", "$K_p/T_N$", "$K_p/T_V$", "$T_VT_N$"], why: "And $K_i = K_p/T_N$." },
      ],
    },
    {
      id: "5.6", title: "Stability: torque control of one joint", short: "Stability", about: "PD on $\\tau = M\\ddot\\theta + b\\dot\\theta$ is a damped oscillator; $\\zeta$, $\\omega_n$, poles",
      html: () => `
        ${ppGist([
          "One joint without gravity: $\\tau = M\\ddot\\theta + b\\dot\\theta$ ($M$ moment of inertia, $b$ viscous friction). PD controller: $\\tau = K_p\\theta_d + K_d\\dot\\theta_d$ with a constant target $\\theta_v$.",
          "The error obeys the <b>damped harmonic oscillator</b> $\\ddot\\theta_d + 2\\zeta\\omega_n\\dot\\theta_d + \\omega_n^2\\theta_d = 0$ with $\\zeta = \\frac{b + K_d}{2\\sqrt{K_pM}}$, $\\omega_n = \\sqrt{\\frac{K_p}M}$.",
          "Its behaviour is decided by the <b>poles</b> $s_{1,2} = -\\zeta\\omega_n \\pm \\omega_n\\sqrt{\\zeta^2 - 1}$.",
          "No overshoot, as fast as possible: $\\zeta = 1$, i.e. $K_d = 2\\sqrt{K_pM} - b$.",
        ])}
        ${pw("zeta", `${pslider("Kp", "K<sub>p</sub>", 0.5, 16, 0.5, 4)}${pslider("Kd", "K<sub>d</sub>", 0, 12, 0.05, 0)}${pslider("M", "inertia M", 0.5, 3, 0.1, 1)}${pslider("b", "friction b", 0, 3, 0.1, 1)}<div class="lw-btns">${pbtn("crit", "Set ζ = 1", "primary")}</div>`, { wide: true })}
        <div class="card">
          <h3>Derivation</h3>
          <p class="small">$\\theta_v$ constant, so $\\dot\\theta = -\\dot\\theta_d$ and $\\ddot\\theta = -\\ddot\\theta_d$. Set plant = controller:</p>
          ${tx(`M\\ddot\\theta + b\\dot\\theta = K_p\\theta_d + K_d\\dot\\theta_d\\ \\Rightarrow\\ -M\\ddot\\theta_d - b\\dot\\theta_d = K_p\\theta_d + K_d\\dot\\theta_d\\ \\Rightarrow\\ \\ddot\\theta_d + \\frac{K_d + b}M\\dot\\theta_d + \\frac{K_p}M\\theta_d = 0`)}
          <p class="small">Laplace with initial values; the denominator is the characteristic polynomial:</p>
          ${tx(`\\Theta_d(s) = \\frac{(s + 2\\zeta\\omega_n)\\theta_d(0) + \\dot\\theta_d(0)}{s^2 + 2\\zeta\\omega_ns + \\omega_n^2}`)}
          <h3>The three cases</h3>
          <div class="nm-scroll"><table class="len-terms"><thead><tr><th></th><th>Roots</th><th>Error $\\theta_d(t)$</th><th>Behaviour</th></tr></thead><tbody>
            <tr><td>$\\zeta > 1$</td><td>two different real ones</td><td>$c_1e^{s_1t} + c_2e^{s_2t}$</td><td><b>aperiodic</b>: slow, no overshoot</td></tr>
            <tr><td>$\\zeta = 1$</td><td>one double, $-\\zeta\\omega_n$</td><td>$(c_1 + c_2t)e^{-\\zeta\\omega_nt}$</td><td><b>critically damped</b>: fast, just no overshoot</td></tr>
            <tr><td>$\\zeta < 1$</td><td>complex pair $-\\zeta\\omega_n \\pm j\\omega_d$</td><td>$(c_1\\cos\\omega_dt + c_2\\sin\\omega_dt)e^{-\\zeta\\omega_nt}$</td><td><b>damped oscillation</b>: overshoots; $\\omega_d = \\omega_n\\sqrt{1 - \\zeta^2}$</td></tr>
          </tbody></table></div>
          <p class="small">Stable means: all poles in the <b>left</b> half-plane, $\\operatorname{Re}(s) < 0$, so every exponential decays. At $\\zeta = 0$ the poles lie on the imaginary axis and the joint oscillates for ever.</p>
        </div>
        ${ppTraps([
          "$\\zeta$ contains $b + K_d$: the controller's D part adds to the natural friction.",
          "Raising only $K_p$ makes the joint faster but <b>less</b> damped ($\\zeta \\propto 1/\\sqrt{K_p}$).",
        ])}`,
      setup: (root) => rbWZeta(root),
      check: [
        { q: "$M = 1$, $b = 1$, $K_p = 4$. Which $K_d$ gives critical damping?", opts: ["3", "4", "2", "5"], why: "$K_d = 2\\sqrt{4\\cdot1} - 1 = 3$." },
        { q: "What happens for $\\zeta < 1$?", opts: ["Damped oscillation — it overshoots", "It creeps to the target without overshooting", "It is unstable", "It does not move"], why: "Complex conjugate poles." },
        { q: "The natural frequency $\\omega_n$ of the PD-controlled joint is …", opts: ["$\\sqrt{K_p/M}$", "$\\sqrt{M/K_p}$", "$K_d/M$", "$(b + K_d)/(2\\sqrt{K_pM})$"], why: "The last one is $\\zeta$." },
        { q: "Where must the poles lie for stability?", opts: ["In the left half of the $s$-plane", "In the right half", "On the imaginary axis", "At the origin"], why: "Negative real parts: the exponentials decay." },
        { q: "You double $K_p$ and leave $K_d$. What happens to $\\zeta$?", opts: ["It gets smaller, by a factor $1/\\sqrt2$", "It doubles", "It stays", "It halves"], why: "$\\zeta = \\frac{b + K_d}{2\\sqrt{K_pM}}$." },
      ],
    },
    {
      id: "5.7", title: "Control concepts for manipulators", short: "Manipulators", about: "Cascade, joint vs Cartesian space, hybrid force/position control, impedance control",
      html: () => `
        ${ppGist([
          "<b>Cascade</b> per joint: position (e.g. P) outside, speed (e.g. PID) in the middle, current (e.g. PI) inside — each loop sets the reference of the next.",
          "<b>Joint space</b>: inverse kinematics first, then control the angles. <b>Cartesian space</b>: control the pose itself and map with the inverse Jacobian — more complex, but each spatial direction can be influenced directly.",
          "In <b>contact</b>, position and force are coupled: every change of one changes the other.",
          "<b>Hybrid force/position control</b>: each Cartesian direction is controlled <b>either</b> in force <b>or</b> in position. <b>Impedance control</b>: control the <b>relation</b> between them, $f = kx + d\\dot x + m\\ddot x$.",
        ])}
        ${pw("imp", `<div class="lw-btns">${pbtn("soft", "compliant")}${pbtn("stiff", "stiff")}${pbtn("bounce", "underdamped")}</div>
          ${pslider("k", "stiffness k [N/m]", 20, 600, 10, 100)}${pslider("d", "damping d [Ns/m]", 0, 80, 1, 20)}${pslider("m", "inertia m [kg]", 0.5, 5, 0.5, 2)}${pslider("F", "push F [N]", 0, 30, 1, 10)}`)}
        <div class="card">
          <h3>Starting point: the dynamic model</h3>
          ${tx(`\\tau = M(q)\\ddot q + C(\\dot q, q)\\dot q + g(q) + R\\dot q`)}
          <p class="small">— the equation of motion of ${rbSee("4.1")} with a diagonal friction matrix $R$. A joint-level cascade treats each joint as an independent linear loop and leaves all coupling to the controllers as a disturbance.
            Concepts with a <b>precise system model</b> instead assume exact knowledge of the dynamics and the environment in advance.</p>
          <h3>Structure of a robot controller</h3>
          <p class="small">Path planning → <b>external control</b> (task space, using force, tactile and camera signals) → <b>coordinate transformation</b> → <b>internal control</b> of the joints (using the measured joint variables).</p>
        </div>
        <div class="card">
          <h3>Hybrid or impedance?</h3>
          <table class="len-terms"><thead><tr><th></th><th>Hybrid force/position</th><th>Impedance</th></tr></thead><tbody>
            <tr><td><b>Controls</b></td><td>force in some directions, position in the others</td><td>the dynamic relation between force and motion</td></tr>
            <tr><td><b>Set by</b></td><td>selection matrices, from the task's natural boundary conditions</td><td>stiffness $k$, damping $d$, inertia $m$</td></tr>
            <tr><td><b>Example</b></td><td>wiping a table: press down with a force, move in the plane by position</td><td>opening a fridge or dishwasher (ARMAR)</td></tr>
          </tbody></table>
          ${tx(`f(t) = k\\,x(t) + d\\,\\dot x(t) + m\\,\\ddot x(t)\\ \\xrightarrow{\\ \\mathcal L\\ }\\ F(s) = \\underbrace{(k + d\\,s + m\\,s^2)}_{\\text{impedance}}X(s)`)}
          <p class="small">$x$: displacement from the rest position. Speed-based simplifications: <b>stiffness control</b> and <b>damping control</b>.</p>
        </div>
        <div class="card">
          <h3>Position-based visual servoing</h3>
          <p class="small">ARMAR grasps with a camera in the loop: estimate the poses of object and hand, take the difference $\\Delta x$ between target pose and hand pose, and turn it into joint velocities:</p>
          ${tx(`\\dot x = \\alpha\\,\\Delta x,\\qquad \\dot\\theta = J^+(\\theta)\\,\\dot x`)}
          <p class="small">The hand's orientation comes from the kinematics, its position from vision. If tracking the hand fails, the last offset $\\delta^t = x^t_{vision} - x^t_{kinematic}$ is kept: $x^{t+1}_{tcp} = x^{t+1}_{kinematic} + \\delta^t$.</p>
        </div>
        ${ppTraps([
          "Impedance control does not control the force <b>or</b> the position but how the two relate.",
          "In the cascade the <b>inner</b> loop (current) must be the fastest.",
        ])}`,
      setup: (root) => rbWImp(root),
      check: [
        { q: "What does impedance control regulate?", opts: ["The dynamic relation between force and position in contact", "Only the contact force", "Only the position", "The motor current"], why: "Like a spring–damper–mass system." },
        { q: "How does hybrid force/position control work?", opts: ["Pure force or pure position control for each Cartesian direction", "Force and position in every direction at once", "First position, then force", "It switches at random"], why: "Selection matrices choose per direction." },
        { q: "The order of the joint cascade from outside to inside?", opts: ["Position → speed → current", "Current → speed → position", "Speed → position → current", "Position → current → speed"], why: "Each loop provides the next one's reference." },
        { q: "What does Cartesian space control need to reach the joints?", opts: ["A mapping with the inverse Jacobian", "No kinematics at all", "The Laplace transform", "A friction cone"], why: "$\\dot\\theta = J^{-1}\\dot x$ (or $J^+$)." },
        { q: "The impedance of the spring–damper–mass system in the $s$ domain?", opts: ["$k + ds + ms^2$", "$\\frac1{k + ds + ms^2}$", "$k + \\frac ds + \\frac m{s^2}$", "$m + ds + ks^2$"], why: "$F(s) = (k + ds + ms^2)X(s)$." },
      ],
    },
  ],
});
