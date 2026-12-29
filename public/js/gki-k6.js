// GKI chapter 6: Generalisierung und Modellwahl (VL 6, 30.11.2026, Benjamin Schäfer) — training and
// generalisation error, bias and variance, validation and leakage, L1/L2 and early stopping,
// ensembles (averaging, bagging, trees, boosting), double descent.

/* ---------------------------------------------------------------- 6.2 Bias und Varianz */

// 30 training sets of 12 noisy points each from the same quadratic; the noise is fixed.
const GK_BV = (() => {
  const rnd = gkRng(21), f = (x) => 0.9 - 1.6 * x * x + 0.4 * x;
  const xs = Array.from({ length: 12 }, (_, i) => -1 + (2 * i) / 11);
  return { f, xs, s: 0.3, sets: Array.from({ length: 30 }, () => xs.map((x) => f(x) + 0.3 * gkGauss(rnd))) };
})();
const gkPoly = (w, x) => w.reduceRight((s, a) => s * x + a, 0);
function gkWBV(root) {
  const { w, fig, read } = ppW(root, "bv");
  const st = { M: 1, all: 1 };
  const P = nmFrame(520, 250, [-1, 1], [-1.8, 1.9]);
  const grid = Array.from({ length: 41 }, (_, i) => -1 + i / 20);
  const cache = {};
  const fits = (M) => (cache[M] ||= (() => {
    const Phi = GK_BV.xs.map((x) => Array.from({ length: M + 1 }, (_, j) => x ** j));
    const W = GK_BV.sets.map((ys) => gkLstsq(Phi, ys));
    const mean = W[0].map((_, j) => W.reduce((s, v) => s + v[j], 0) / W.length);
    const avg = (g) => grid.reduce((s, x) => s + g(x), 0) / grid.length;
    const tr = W.reduce((s, v, k) => s + GK_BV.xs.reduce((t, x, i) => t + (gkPoly(v, x) - GK_BV.sets[k][i]) ** 2, 0) / 12, 0) / W.length;
    return { W, mean, tr, b2: avg((x) => (gkPoly(mean, x) - GK_BV.f(x)) ** 2), v: avg((x) => W.reduce((s, u) => s + (gkPoly(u, x) - gkPoly(mean, x)) ** 2, 0) / W.length) };
  })());
  const draw = () => {
    lenOut(w, "M", st.M);
    const F = fits(st.M);
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 520 250" role="img" aria-label="Polynomfits vom Grad ${st.M}">
      <defs><clipPath id="gkBVClip"><rect x="34" y="12" width="474" height="212"/></clipPath></defs>${P.axes({ xl: "x" })}
      <g clip-path="url(#gkBVClip)">${(st.all ? F.W : F.W.slice(0, 1)).map((v) => `<path d="${P.path((x) => gkPoly(v, x), 80)}" class="curve nm-approx-c gk-faint"/>`).join("")}
      ${st.all ? `<path d="${P.path((x) => gkPoly(F.mean, x), 80)}" class="curve nm-approx-c"/>` : GK_BV.xs.map((x, i) => `<circle cx="${P.X(x)}" cy="${P.Y(GK_BV.sets[0][i])}" r="4.5" class="pt gk-data"/>`).join("")}
      <path d="${P.path(GK_BV.f, 80)}" class="curve nm-exact-c" stroke-dasharray="7 6"/></g></svg>`;
    const tot = F.b2 + F.v + GK_BV.s ** 2;
    const bar = (v, c) => `<span style="width:${(v / 0.7) * 100}%;background:${c}"></span>`;
    read.innerHTML = `<div class="gk-stackbar" aria-hidden="true">${bar(F.b2, "var(--nm-err)")}${bar(F.v, "var(--nm-approx)")}${bar(GK_BV.s ** 2, "var(--muted)")}</div>
      <div class="lw-vals"><span>Bias² (rot)</span><b class="nm-err">${nmD(F.b2, 3)}</b><span>Varianz (blau)</span><b class="nm-approx">${nmD(F.v, 3)}</b><span>Rauschen σ² (grau)</span><b>${nmD(GK_BV.s ** 2, 3)}</b><span>erwarteter Testfehler</span><b>${nmD(tot, 3)}</b><span>mittlerer Trainingsfehler</span><b>${nmD(F.tr, 3)}</b></div>
      <p class="small">Grün: die wahre Funktion (quadratisch). Dünn: ein Fit je Trainingsdatensatz, dick: ihr Mittel. ${st.M < 2 ? "<b>Hoher Bias, kleine Varianz</b>: alle Fits ähnlich, alle daneben. Unteranpassung." : st.M <= 3 ? "<b>Bias und Varianz klein</b>: die Modellklasse passt." : "<b>Kleiner Bias, hohe Varianz</b>: im Mittel richtig, einzeln weit gestreut. Überanpassung."}</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 6.3 Grid und Random Search */

function gkWSearch(root) {
  const { w, fig, read } = ppW(root, "hps");
  const st = { mode: "grid", seed: 3 };
  const score = (a) => Math.exp(-(((a - 0.68) / 0.13) ** 2));
  const draw = () => {
    const rnd = gkRng(st.seed * 977), X = (v) => 40 + v * 260, Y = (v) => 250 - v * 170;
    for (let i = 0; i < 5; i++) rnd();
    const pts = st.mode === "grid" ? [1, 3, 5].flatMap((i) => [1, 3, 5].map((j) => [i / 6, j / 6])) : Array.from({ length: 9 }, () => [rnd(), rnd()]);
    const best = Math.max(...pts.map(([a]) => score(a)));
    let d = "";
    for (let i = 0; i <= 100; i++) d += `${i ? "L" : "M"}${X(i / 100)},${70 - score(i / 100) * 50}`;
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 340 280" role="img" aria-label="Suche über zwei Hyperparameter">
      <rect x="40" y="80" width="260" height="170" class="gk-sq"/><path d="${d}" class="curve nm-exact-c gk-thin"/>
      ${pts.map(([a, b]) => `<line x1="${X(a)}" y1="${Y(b)}" x2="${X(a)}" y2="${70 - score(a) * 50}" class="guide"/><circle cx="${X(a)}" cy="${Y(b)}" r="6" class="pt ${score(a) === best ? "nm-piv-pt" : "nm-approx-pt"}"/>`).join("")}
      <text x="170" y="270" text-anchor="middle" class="ax-t">wichtig (z. B. Lernrate)</text><text x="28" y="165" text-anchor="middle" class="ax-t" transform="rotate(-90 28 165)">unwichtig</text></svg>`;
    read.innerHTML = `<div class="lw-vals"><span>Versuche</span><b>9</b><span>verschiedene Werte des wichtigen Parameters</span><b>${st.mode === "grid" ? 3 : 9}</b><span>beste gefundene Güte (Maximum 1)</span><b class="nm-piv">${nmD(best, 2)}</b></div>
      <p class="small">Die grüne Kurve hängt nur vom wichtigen Parameter ab. Das Gitter verschwendet Versuche auf den unwichtigen. Zufall gewinnt oft, aber nicht immer: zieh ein paarmal neu.</p>`;
  };
  lenWire(w, st, draw);
  $('[data-a="new"]', w).onclick = () => { st.seed++; st.mode = "rand"; lenSetSeg($('[data-seg="mode"]', w), "rand"); draw(); };
  draw();
}

/* ---------------------------------------------------------------- 6.4 L1 und L2 */

function gkWReg(root) {
  const { w, fig, read } = ppW(root, "reg12");
  const st = { lam: 1 };
  const P = nmFrame(520, 230, [-1, 3], [0, 6]);
  const draw = () => {
    lenOut(w, "lam", nmD(st.lam, 1));
    const D = (v) => (v - 2) ** 2 / 2, l = st.lam;
    const w2 = 2 / (1 + l), w1 = Math.max(0, 2 - l), J2 = (v) => D(v) + (l / 2) * v * v, J1 = (v) => D(v) + l * Math.abs(v);
    const min = (x, y, c) => `<circle cx="${P.X(x)}" cy="${P.Y(Math.min(y, 6))}" r="6.5" class="pt" style="color:${c}"/>`;
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 520 230" role="img" aria-label="Zielfunktionen mit L1 und L2">
      ${P.axes({ xl: "w" })}<path d="${P.path(D)}" class="curve gk-thin" style="color:var(--muted)" stroke-dasharray="5 5"/>
      <path d="${P.path(J2)}" class="curve gk-thin" style="color:var(--nm-approx)"/><path d="${P.path(J1)}" class="curve gk-thin" style="color:var(--c-time)"/>
      ${min(w2, J2(w2), "var(--nm-approx)")}${min(w1, J1(w1), "var(--c-time)")}
      <text x="400" y="24" class="tick-t">- - nur Daten</text><text x="400" y="40" class="tick-t" style="fill:var(--nm-approx)">— mit L2</text><text x="400" y="56" class="tick-t" style="fill:var(--c-time)">— mit L1</text></svg>`;
    read.innerHTML = `<div class="lw-vals"><span>L2: $w^\\star = \\frac{2}{1 + \\lambda}$</span><b class="nm-approx">${nmD(w2, 3)}</b><span>L1: $w^\\star = \\max(0,\\, 2 - \\lambda)$</span><b style="color:var(--c-time)">${nmD(w1, 3)}</b></div>
      <p class="small">Datenloss $\\frac12(w - 2)^2$. ${l >= 2 ? "<b>L1 setzt das Gewicht genau auf 0</b>, L2 macht es nur klein." : l === 0 ? "Ohne Strafe liegen beide bei 2." : "Beide ziehen zur 0. Erhöhe λ auf 2: L1 landet genau auf 0, L2 nie."}</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 6.5 Ensembles */

function gkWEns(root) {
  const { w, fig, read } = ppW(root, "ens");
  const st = { m: 5, rho: 0 };
  const P = nmFrame(520, 210, [1, 30], [0, 1.05]);
  const V = (m, r) => r + (1 - r) / m;
  const draw = () => {
    lenOut(w, "m", st.m); lenOut(w, "rho", nmD(st.rho, 2));
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 520 210" role="img" aria-label="Varianz des Ensembles">
      ${P.axes({ xt: [1, 5, 10, 15, 20, 25, 30], yt: [0, 0.5, 1] })}
      <line x1="${P.X(1)}" y1="${P.Y(st.rho)}" x2="${P.X(30)}" y2="${P.Y(st.rho)}" class="guide"/><text x="${P.X(30)}" y="${P.Y(st.rho) - 5}" text-anchor="end" class="tick-t">Grenze ρσ²</text>
      <path d="${P.path((m) => V(m, st.rho))}" class="curve nm-approx-c gk-thin"/><circle cx="${P.X(st.m)}" cy="${P.Y(V(st.m, st.rho))}" r="7" class="pt nm-piv-pt"/></svg>`;
    read.innerHTML = `${tx(`\\mathrm{Var}[f_{\\text{ens}}] = \\sigma^2\\Big(\\rho + \\frac{1 - \\rho}{m}\\Big) = ${gt(st.rho, 2)} + \\frac{${gt(1 - st.rho, 2)}}{${st.m}} = ${gt(V(st.m, st.rho))}\\quad(\\sigma^2 = 1)`)}
      <p class="small">${st.rho === 1 ? "Identische Modelle: Mitteln bringt gar nichts." : st.rho === 0 ? "Unkorreliert: die Varianz fällt wie σ²/m." : "Mehr Modelle helfen nur bis zur gestrichelten Grenze. Danach muss man die Modelle unähnlicher machen."}</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

const GK_BOOST = (() => {
  const rnd = gkRng(8);
  return Array.from({ length: 24 }, (_, i) => { const x = i / 23; return [x, Math.sin(6 * x) + 0.12 * gkGauss(rnd)]; });
})();
// The stump (one split) with the smallest squared error on [x, r] pairs sorted by x.
function gkStump(D) {
  let best = null;
  for (let i = 1; i < D.length; i++) {
    const mean = (A) => A.reduce((s, p) => s + p[1], 0) / A.length, L = D.slice(0, i), R = D.slice(i), a = mean(L), b = mean(R);
    const sse = L.reduce((s, p) => s + (p[1] - a) ** 2, 0) + R.reduce((s, p) => s + (p[1] - b) ** 2, 0);
    if (!best || sse < best.sse) best = { sse, t: (D[i - 1][0] + D[i][0]) / 2, a, b };
  }
  return best;
}
function gkWBoost(root) {
  const { w, fig, read } = ppW(root, "boost");
  const st = { B: 1, eta: 0.5 };
  const A = nmFrame(520, 170, [0, 1], [-1.5, 1.5], { l: 34, r: 12, t: 18, b: 8 }), R = nmFrame(520, 130, [0, 1], [-1.5, 1.5], { l: 34, r: 12, t: 18, b: 8 });
  const draw = () => {
    lenOut(w, "B", st.B);
    const mean = GK_BOOST.reduce((s, p) => s + p[1], 0) / GK_BOOST.length, S = [];
    const F = (x) => S.reduce((s, h) => s + st.eta * (x <= h.t ? h.a : h.b), mean);
    const res = () => GK_BOOST.map(([x, y]) => [x, y - F(x)]);
    for (let b = 0; b < st.B; b++) S.push(gkStump(res()));
    const r = res(), next = gkStump(r), sse = r.reduce((s, p) => s + p[1] ** 2, 0);
    const steps = (P, f) => { let d = ""; for (let i = 0; i <= 480; i++) d += `${i ? "L" : "M"}${P.X(i / 480).toFixed(1)},${P.Y(f(i / 480)).toFixed(1)}`; return d; };
    fig.innerHTML = `<div class="gk-stack gk-wide"><svg class="lw-svg" viewBox="0 0 520 170" role="img" aria-label="Ensemblevorhersage"><text x="40" y="12" class="tick-t">Ensemble F(x) nach ${st.B} Stufen</text>
        ${A.axes({ xt: [], yt: [-1, 0, 1] })}${GK_BOOST.map(([x, y]) => `<circle cx="${A.X(x)}" cy="${A.Y(y)}" r="4" class="pt nm-exact-pt"/>`).join("")}<path d="${steps(A, F)}" class="curve nm-approx-c gk-thin"/></svg>
      <svg class="lw-svg" viewBox="0 0 520 130" role="img" aria-label="Residuen"><text x="40" y="12" class="tick-t">Residuen y − F(x) und der nächste Baum h</text>
        ${R.axes({ xt: [], yt: [-1, 0, 1] })}${r.map(([x, y]) => `<circle cx="${R.X(x)}" cy="${R.Y(y)}" r="4" class="pt nm-err-pt"/>`).join("")}<path d="${steps(R, (x) => (x <= next.t ? next.a : next.b))}" class="curve gk-thin" style="color:var(--nm-piv)"/></svg></div>`;
    read.innerHTML = `<div class="lw-vals"><span>Stufen</span><b>${st.B}</b><span>SSE auf den Trainingsdaten</span><b class="nm-err">${nmD(sse, 3)}</b></div>
      <p class="small">Jeder neue Baum hat nur einen Split und passt sich an die roten Residuen an: $F \\leftarrow F + \\eta h_b$. Der Trainingsfehler sinkt immer weiter; wann man aufhört, entscheidet die Validierung.</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 6.6 Double Descent */

// Computed once and written down: minimum-norm least squares on p random cosine features, 20 training
// points in 5 dimensions, target sin(x₁) + 0.6 x₂ + noise; medians over 25 training sets.
// [p, train, test] with noise 0.2, then train, test with noise 0.4.
const GK_DD = [
  [1, 0.795, 0.886, 0.92, 0.882], [2, 0.718, 0.893, 0.865, 0.878], [4, 0.623, 0.832, 0.669, 0.851], [6, 0.465, 0.822, 0.616, 0.839], [8, 0.321, 0.829, 0.427, 1.042],
  [10, 0.229, 0.822, 0.301, 1.013], [12, 0.142, 0.937, 0.209, 1.075], [14, 0.081, 1.561, 0.125, 1.646], [16, 0.042, 1.729, 0.063, 2.711], [18, 0.013, 2.63, 0.026, 3.602],
  [20, 0, 16.176, 0, 31.281], [22, 0, 1.854, 0, 4.822], [24, 0, 1.224, 0, 2.338], [28, 0, 0.795, 0, 1.293], [34, 0, 0.514, 0, 0.811], [40, 0, 0.458, 0, 0.684],
  [55, 0, 0.38, 0, 0.538], [80, 0, 0.34, 0, 0.491], [120, 0, 0.329, 0, 0.448], [200, 0, 0.304, 0, 0.356],
];
function gkWDD(root) {
  const { w, fig, read } = ppW(root, "dd");
  const st = { i: 5, s: 0 };
  const P = nmFrame(520, 250, [0, Math.log10(200)], [-2, 1.6], { l: 40, r: 12, t: 14, b: 30 });
  const X = (p) => P.X(Math.log10(p)), Y = (v) => P.Y(Math.log10(Math.max(v, 0.01)));
  const draw = () => {
    const [p] = GK_DD[st.i], tr = 1 + 2 * st.s, te = 2 + 2 * st.s, row = GK_DD[st.i];
    lenOut(w, "i", p);
    const line = (k, cls) => `<polyline points="${GK_DD.map((r) => `${X(r[0]).toFixed(1)},${Y(r[k]).toFixed(1)}`).join(" ")}" fill="none" class="curve ${cls} gk-thin"/>`;
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 520 250" role="img" aria-label="Double Descent">
      <line x1="40" y1="220" x2="508" y2="220" class="tick"/><line x1="40" y1="14" x2="40" y2="220" class="tick"/>
      ${[1, 2, 5, 10, 20, 50, 100, 200].map((t) => `<text x="${X(t)}" y="236" text-anchor="middle" class="tick-t">${t}</text>`).join("")}${[0.01, 0.1, 1, 10].map((t) => `<text x="35" y="${Y(t) + 4}" text-anchor="end" class="tick-t">${nmD(t, 2)}</text>`).join("")}
      <line x1="${X(20)}" y1="14" x2="${X(20)}" y2="220" class="gk-tau"/><text x="${X(20) + 6}" y="26" class="tick-t">Interpolationsschwelle p = N = 20</text>
      ${line(tr, "nm-approx-c")}${line(te, "nm-err-c")}
      <circle cx="${X(p)}" cy="${Y(row[tr])}" r="5.5" class="pt nm-approx-pt"/><circle cx="${X(p)}" cy="${Y(row[te])}" r="6.5" class="pt nm-err-pt"/>
      <text x="506" y="248" text-anchor="end" class="ax-t">Parameter p (log)</text><text x="48" y="150" class="tick-t nm-approx-t">— Training</text><text x="48" y="166" class="tick-t gk-va-t">— Test</text></svg>`;
    read.innerHTML = `<div class="lw-vals"><span>Trainingsfehler</span><b class="nm-approx">${row[tr] ? nmD(row[tr], 3) : "≈ 0"}</b><span>Testfehler</span><b class="nm-err">${nmD(row[te], 3)}</b></div>
      <p class="small">${p < 20 ? "<b>Unterparametrisiert</b>: die klassische U-Kurve, der Testfehler steigt zur Schwelle hin an." : p === 20 ? "<b>Genau an der Schwelle</b> gibt es nur eine Lösung durch alle Punkte, und die ist wild." : "<b>Überparametrisiert</b>: viele Lösungen treffen alle Punkte, genommen wird die mit der kleinsten Norm. Der Testfehler sinkt wieder."} Wirklich gerechnet, nicht skizziert: 20 Trainingspunkte, zufällige Kosinus-Merkmale, Median über 25 Datensätze.</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- Chapter */

GKI_CHAPTERS.push({
  n: 6, vl: "VL 6", lectures: [6], title: "Generalisierung", next: "PCA, Autoencoder, k-Means",
  headline: "Generalisierung und <span class=\"accent\">Modellwahl</span>",
  intro: "Welche Modelle funktionieren auf neuen Daten? Der Testfehler zerfällt in Rauschen, Bias² und Varianz. Validierung wählt aus, Regularisierung und Ensembles senken die Varianz, und Double Descent zeigt, dass die klassische U-Kurve kein Naturgesetz ist.",
  sections: [
    {
      id: "6.1", title: "Unter- und Überanpassung", short: "Generalisierung", about: "Generalisierungsfehler und -lücke, Kapazität, empirisches Risiko, U-Kurve",
      html: () => `
        ${nmGist([
          "<b>Generalisierungsfehler</b>: erwarteter Fehler auf neuen Daten derselben Verteilung, geschätzt auf Validierungs- oder Testdaten. <b>Generalisierungslücke</b>: Testfehler minus Trainingsfehler.",
          "<b>Kapazität</b>: wie viele verschiedene Funktionen die Modellklasse darstellen kann. Zu wenig führt zu <b>Unteranpassung</b>, viel erlaubt <b>Überanpassung</b>.",
          "Eine kleine Lücke reicht nicht: ein schlechtes Modell ist auf Training und Test gleich schlecht.",
        ])}
        <div class="card">
          <h3>Zwei verschiedene Größen</h3>
          ${tx(`\\underbrace{R_{\\text{train}}(\\theta) = \\frac1N\\sum_{i=1}^Nl(f_\\theta(x_i), y_i)}_{\\text{empirisches Risiko: wird minimiert}}\\qquad\\qquad \\underbrace{R(\\theta) = \\mathbb E_{(x, y)\\sim p_{\\text{Einsatz}}}\\big[l(f_\\theta(x), y)\\big]}_{\\text{Risiko auf der Datenverteilung: ist gemeint}}`)}
          <h3>Diagnose</h3>
          <table class="len-terms nm-tab"><thead><tr><th></th><th>Training</th><th>Validierung</th><th>Abhilfe</th></tr></thead><tbody>
            <tr><td><b>Unteranpassung</b></td><td>hoch</td><td>ähnlich hoch</td><td>mehr Kapazität, bessere Merkmale, länger trainieren, weniger Regularisierung</td></tr>
            <tr><td><b>Überanpassung</b></td><td>niedrig</td><td>deutlich höher</td><td>mehr Daten, Augmentation, Regularisierung, Early Stopping, Ensemble</td></tr>
            <tr><td><b>passt</b></td><td>niedrig</td><td>niedrig</td><td></td></tr></tbody></table>
          <p>Klassisches Bild: über der Kapazität (Polynomgrad, Netzbreite) sinkt der Trainingsfehler immer weiter, der Fehler auf neuen Daten beschreibt ein <b>U</b>. Warum das nicht immer stimmt: ${gkSee("6.6")}. Fast jede Altklausur fragt danach, zuletzt SS 26, 1-1 (99 % Training, 72 % Test).</p>
        </div>
        ${gkSelf([
          ["Modell A: Training 1,4, Validierung 1,5. Modell B: Training 0,1, Validierung 0,4 (MSE). Welches wählen?", "B. Es zählt der Validierungsfehler (0,4 gegen 1,5), nicht die kleinere Lücke."],
          ["Die Rauschvarianz ist 0,3. Wie viel kann ein besseres Modell als B höchstens noch einsparen?", "$0{,}4 - 0{,}3 = 0{,}1$. Das Rauschen kann kein Modell vorhersagen, es bleibt im erwarteten Fehler."],
          ["Warum kann ein unterangepasstes Modell eine kleine Lücke haben?", "Es verfehlt die Struktur überall gleich: Training und Validierung sind beide schlecht."],
        ])}
        ${nmTraps([
          "Die Lücke ist eine Differenz, kein Gütemaß. Ausgewählt wird nach dem Validierungsfehler.",
          "Overfitting erkennt man nie am Trainingsfehler allein.",
        ])}`,
      check: [
        { q: "A: Training 1,4, Validierung 1,5. B: Training 0,1, Validierung 0,4. Welches Modell?", opts: ["B, es hat den kleineren Validierungsfehler", "A, es hat die kleinere Lücke", "A, es überanpasst nicht", "Keines, der Test fehlt"], why: "Die Lücke allein sagt nichts über die Güte." },
        { q: "99 % Genauigkeit auf Training, 72 % auf Test. Was liegt vor?", opts: ["Überanpassung", "Unteranpassung", "Zu wenig Kapazität", "Perfekte Generalisierung"], why: "Große Generalisierungslücke." },
        { q: "Training und Validierung sind beide schlecht und fast gleich. Was hilft eher?", opts: ["Mehr Kapazität", "Stärkere Regularisierung", "Kleineres Netz", "Früher aufhören"], why: "Unteranpassung." },
        { q: "Was minimiert das Training direkt?", opts: ["Das empirische Risiko auf den Trainingsdaten", "Den Generalisierungsfehler", "Die Generalisierungslücke", "Den Testfehler"], why: "Gemeint ist das Risiko auf neuen Daten, aber das ist unbekannt." },
      ],
    },
    {
      id: "6.2", title: "Bias und Varianz", short: "Bias & Varianz", about: "viele Trainingsdatensätze, Zerlegung des quadratischen Fehlers, Herleitung",
      html: () => `
        ${nmGist([
          "Gedankenexperiment: dasselbe Verfahren auf <b>vielen Trainingsdatensätzen</b> $S$, an einem festen $x$. $\\bar f(x) = \\mathbb E_S[f_S(x)]$ ist der mittlere Fit.",
          "<b>Bias</b> $= \\bar f(x) - f(x)$: wie weit liegt der mittlere Fit daneben? <b>Varianz</b> $= \\mathbb E_S\\big[(f_S(x) - \\bar f(x))^2\\big]$: wie stark streuen die Fits?",
          "Erwarteter quadratischer Fehler $=$ <b>Rauschen + Bias² + Varianz</b>. Hoher Bias: Unteranpassung. Hohe Varianz: Überanpassung.",
        ])}
        ${pw("bv", `${pslider("M", "Polynomgrad", 0, 9, 1, 1)}${pseg("all", [[0, "ein Datensatz"], [1, "30 Datensätze"]], 1)}`, { wide: true })}
        <div class="card">
          <h3>Die Zerlegung</h3>
          ${tx(`y = f(x) + \\varepsilon,\\ \\mathbb E[\\varepsilon \\mid x] = 0:\\qquad \\mathbb E\\big[(y - f_S(x))^2\\big] = \\sigma^2_\\varepsilon + \\mathrm{Bias}[f_S(x)]^2 + \\mathrm{Var}_S[f_S(x)]`)}
          <h3>Herleitung in zwei Schritten</h3>
          <ol>
            <li>Rauschen abspalten: $y - f_S = \\varepsilon + (f - f_S)$. Der Kreuzterm $2\\,\\mathbb E[\\varepsilon(f - f_S)]$ ist 0, weil neues Rauschen Mittelwert 0 hat und unabhängig von $S$ ist.</li>
            <li>Den mittleren Fit einschieben: $f_S - f = (f_S - \\bar f) + (\\bar f - f)$. Quadrieren und mitteln; der Kreuzterm $2(\\bar f - f)\\,\\mathbb E_S[f_S - \\bar f]$ ist 0.</li>
          </ol>
          <p>In der Praxis ist $f$ unbekannt, Bias und Varianz berechnet man selten direkt. Die Zerlegung erklärt aber, was hilft: mehr Daten und Mitteln senken die Varianz, mehr Kapazität senkt den Bias. SS 25, 3.2 fragt nach Bias und Varianz eines Polynoms 12. Grades.</p>
        </div>
        ${nmTraps([
          "Aussagen über Bias und Varianz betreffen <b>viele</b> Trainingsdatensätze, nicht eine einzelne Kurve.",
          "Der statistische Bias ist nicht der gelernte Parameter $b$ eines Neurons.",
          "In der Summe steht Bias zum <b>Quadrat</b>. Das Rauschen bleibt immer übrig.",
        ])}`,
      setup: (root) => gkWBV(root),
      check: [
        { q: "Woraus besteht der erwartete quadratische Fehler?", opts: ["Rauschvarianz + Bias² + Varianz", "Bias + Varianz", "Trainingsfehler + Varianz", "Bias² − Varianz"], why: "Die beiden Kreuzterme fallen weg." },
        { q: "Geraden an gekrümmten Daten, für viele Datensätze fast gleich. Bias und Varianz?", opts: ["Bias hoch, Varianz niedrig", "Bias niedrig, Varianz hoch", "Beide hoch", "Beide niedrig"], why: "Sie streuen wenig, liegen aber systematisch daneben." },
        { q: "Polynom 12. Grades mit wenigen Punkten: Validierungsfehler ≫ Trainingsfehler?", opts: ["Bias niedrig, Varianz hoch", "Bias hoch, Varianz niedrig", "Beide null", "Nur Rauschen"], why: "Typische Überanpassung." },
        { q: "Worüber wird bei der Varianz gemittelt?", opts: ["Über zufällig gezogene Trainingsdatensätze", "Über die Testpunkte", "Über die Epochen", "Über die Gewichte"], why: "$\\mathbb E_S$, bei festem $x$." },
        { q: "Welchen Teil kann kein Modell beseitigen?", opts: ["Die Rauschvarianz $\\sigma^2_\\varepsilon$", "Den Bias", "Die Varianz", "Die Generalisierungslücke"], why: "Neues Rauschen ist nicht vorhersagbar." },
      ],
    },
    {
      id: "6.3", title: "Modelle auswählen", short: "Modellwahl", about: "Parameter und Hyperparameter, Kreuzvalidierung, Datenlecks, Grid und Random Search",
      html: () => `
        ${nmGist([
          "<b>Parameter</b> ($W$, $b$) lernt das Training. <b>Hyperparameter</b> ($\\eta$, $B$, $\\lambda$, Epochen, Breite, Tiefe) legt man vorher fest und wählt sie auf der <b>Validierung</b>. Der <b>Test</b> bewertet am Ende einmal.",
          "<b>$K$-fache Kreuzvalidierung</b>: jeder Fold ist einmal Validierung, die übrigen sind Training. Das Mittel schätzt die Güte einer <b>Konfiguration</b>.",
          "<b>Datenleck</b>: Information aus Validierung oder Test beeinflusst die Anpassung. Jede Vorverarbeitung nur auf dem Trainingsanteil fitten, dann überall anwenden.",
        ])}
        <div class="card">
          <h3>Fünffache Kreuzvalidierung</h3>
          <div class="gk-folds" role="img" aria-label="Fünf Läufe, jeder Fold ist einmal Validierung">${Array.from({ length: 5 }, (_, i) => `<span class="small muted">Lauf ${i + 1}</span>${Array.from({ length: 5 }, (_, j) => `<span class="${i === j ? "va" : ""}">${i === j ? "Val" : "Train"}</span>`).join("")}`).join("")}</div>
          <p>Fünf Trainings pro Konfiguration. Die Testdaten liegen die ganze Zeit außerhalb.</p>
          <h3>Wo ist das Leck?</h3>
          ${pycode(`
            X_scaled = scaler.fit_transform(X_all)      # Leck: Mittelwert und Streuung aus ALLEN Daten
            scores = cross_val_score(model, X_scaled, y, cv=person_folds)
          `)}
          <p>Die Folds sind sauber nach Personen getrennt, aber der Scaler hat die Validierungsdaten schon gesehen. Richtig: den Scaler <b>in jedem Lauf</b> nur auf den Trainingsfolds fitten, etwa mit einer Pipeline aus Scaler und Modell.</p>
          <p>Der Test muss den Einsatz abbilden. Bei anderer Klinik, Kamera oder späterer Zeit (<b>Verteilungsverschiebung</b>) nach Gruppen oder zeitlich teilen. Dieselbe Person in Training und Test macht das Ergebnis zu optimistisch.</p>
        </div>
        ${pw("hps", `${pseg("mode", [["grid", "Grid Search"], ["rand", "Random Search"]], "grid")}<div class="lw-btns">${pbtn("new", "Neu ziehen")}</div>`)}
        ${nmTraps([
          "Hyperparameter auf dem Trainingsloss zu optimieren, gibt immer $\\lambda = 0$, größte Breite, längstes Training.",
          "Hyperparameter auf dem Test zu wählen, macht den Test zur Validierung: die Schätzung ist danach zu gut.",
          "Validieren heißt messen: Auswertemodus, kein Update.",
        ])}`,
      setup: (root) => gkWSearch(root),
      check: [
        { q: "Welche Größe ist ein Parameter, kein Hyperparameter?", opts: ["Ein Biaswert $b^l$", "Die Lernrate", "Die Netztiefe", "Die Batchgröße"], why: "Er wird im Training per Gradient gelernt." },
        { q: "Der Scaler wurde vor der Kreuzvalidierung auf allen Daten gefittet. Was ist das?", opts: ["Ein Datenleck: die Schätzung wird zu optimistisch", "Richtig, so ist es fair", "Regularisierung", "Data Augmentation"], why: "Mittelwert und Streuung enthalten Information aus dem Validierungsfold." },
        { q: "Wie viele Trainings braucht 5-fache Kreuzvalidierung für 4 Konfigurationen?", opts: ["20", "5", "4", "9"], why: "Fünf je Konfiguration." },
        { q: "Warum ist Random Search oft besser als Grid Search?", opts: ["Von einem wichtigen Hyperparameter werden mehr verschiedene Werte probiert", "Sie findet immer das Optimum", "Sie braucht keine Validierung", "Sie ist deterministisch"], why: "Ein 3×3-Gitter probiert nur drei Werte je Achse." },
        { q: "Mehrere Bilder pro Patientin. Wie teilt man?", opts: ["Nach Patientinnen, damit niemand in zwei Teilen vorkommt", "Zufällig nach Bildern", "Nach Bildgröße", "Gar nicht"], why: "Sonst überlappen Training und Test." },
      ],
    },
    {
      id: "6.4", title: "Regularisierung", short: "Regularisierung", about: "L2 und L1, Geometrie, Datenerweiterung, Early Stopping",
      html: () => `
        ${nmGist([
          "<b>L2</b>: $L = L_{\\text{Daten}} + \\frac\\lambda2\\|w\\|^2$, Gradient $+\\lambda w$. Ein GD-Schritt schrumpft zuerst: $w_{\\text{neu}} = (1 - \\eta\\lambda)w - \\eta\\nabla L_{\\text{Daten}}$.",
          "<b>L1</b>: $L = L_{\\text{Daten}} + \\lambda\\sum_j|w_j|$. Viele Gewichte werden <b>genau 0</b> (dünnbesetzt, sparse): das wählt Merkmale aus.",
          "Auch <b>Datenerweiterung</b> und <b>Early Stopping</b> regularisieren. Wie stark, entscheidet die Validierung.",
        ])}
        ${pw("reg12", pslider("lam", "λ", 0, 3, 0.1, 1), { wide: true })}
        <div class="card">
          <h3>Ein Beispiel von Hand</h3>
          ${tx(`x = 1,\\ y = 2,\\ \\hat y = wx:\\quad J_\\lambda(w) = \\tfrac12(w - 2)^2 + \\tfrac\\lambda2w^2,\\quad J_\\lambda'(w) = (w - 2) + \\lambda w = 0\\ \\Rightarrow\\ w^\\star = \\frac{2}{1 + \\lambda}`)}
          <p>$\\lambda = 0$: $w^\\star = 2$. $\\lambda = 1$: $w^\\star = 1$. Die Strafe ist ein Kompromiss zwischen kleinen Gewichten und passenden Daten, kein zweiter Datenloss.</p>
          <h3>Warum L1 Nullen erzeugt</h3>
          <p>Statt der Strafe kann man eine Schranke $\\|w\\| \\le t$ denken (großes $t$ entspricht kleinem $\\lambda$). Die L1-Menge ist eine Raute mit <b>Ecken auf den Achsen</b>, die L2-Menge ein Kreis. Die Höhenlinien des Datenloss berühren die Raute oft an einer Ecke, und dort ist eine Koordinate 0.</p>
          <h3>Datenerweiterung</h3>
          <p>Veränderte Varianten vorhandener Beispiele, ohne neue Labels zu sammeln. Erlaubt nur, wenn die <b>Klasse gleich bleibt</b>: eine Katze darf man spiegeln, ein Verkehrsschild „rechts abbiegen“ oder ein „b“ nicht (WS 25/26, 6-3).</p>
          <h3>Early Stopping</h3>
          <p>Ein früher Zustand unteranpasst, ein später überanpasst. Den Zeitpunkt wählt die Validierung, nie der Test (${gkSee("5.5")}).</p>
        </div>
        ${nmTraps([
          "Den Bias $b$ nicht bestrafen.",
          "Zu großes $\\lambda$ führt wieder zur Unteranpassung.",
          "L2 macht Gewichte klein, aber fast nie genau 0.",
          "Welche Gewichte L1 auf 0 setzt, hängt auch von der Skalierung der Merkmale ab.",
        ])}`,
      setup: (root) => gkWReg(root),
      check: [
        { q: "$J(w) = \\frac12(w - 2)^2 + \\frac\\lambda2w^2$ mit $\\lambda = 3$. Was ist $w^\\star$?", opts: ["$0{,}5$", "$2$", "$0$", "$\\frac23$"], why: "$\\frac{2}{1 + 3}$." },
        { q: "Welche Strafe gibt dünnbesetzte Gewichte?", opts: ["L1", "L2", "Beide gleich", "Keine"], why: "Ecken der L1-Kugel liegen auf den Achsen." },
        { q: "Womit multipliziert ein GD-Schritt mit L2 die Gewichte zuerst?", opts: ["$1 - \\eta\\lambda$", "$1 + \\eta\\lambda$", "$\\lambda$", "$\\frac1\\lambda$"], why: "Daher „weight decay“." },
        { q: "Wann ist Spiegeln eine sinnvolle Augmentation?", opts: ["Wenn sich das Label dadurch nicht ändert", "Immer", "Nur bei Text", "Wenn die Klasse wechselt"], why: "Bei Schildern oder Buchstaben ändert Spiegeln oft die Bedeutung." },
      ],
    },
    {
      id: "6.5", title: "Ensembles", short: "Ensembles", about: "Mitteln, Korrelation, Bagging, Random Forest, Boosting, Dropout",
      html: () => `
        ${nmGist([
          "<b>Mitteln</b>: $f_{\\text{ens}}(x) = \\frac1m\\sum_kf_k(x)$. Der quadratische Fehler ist nie größer als der <b>durchschnittliche</b> Fehler der Modelle, aber vielleicht größer als der des besten.",
          "$\\mathrm{Var}[f_{\\text{ens}}] = \\sigma^2\\big(\\rho + \\frac{1 - \\rho}{m}\\big)$: Mitteln senkt die Varianz, begrenzt durch die <b>Korrelation</b> $\\rho$. Gemeinsamer Bias bleibt.",
          "<b>Bagging</b>: parallel auf Bootstrap-Stichproben. <b>Random Forest</b>: Bagging mit Bäumen plus zufällige Merkmalsauswahl je Split. <b>Boosting</b>: nacheinander, jeder Lerner auf die Residuen des bisherigen Ensembles.",
        ])}
        ${pw("ens", `${pslider("m", "Modelle m", 1, 30, 1, 5)}${pslider("rho", "Korrelation ρ", 0, 1, 0.05, 0)}`, { wide: true })}
        <div class="card">
          <h3>Warum das Mittel nie schlechter als der Durchschnitt ist</h3>
          ${tx(`\\frac1m\\sum_k(y - f_k)^2 = (y - f_{\\text{ens}})^2 + \\underbrace{\\frac1m\\sum_k(f_k - f_{\\text{ens}})^2}_{\\ge 0:\\ \\text{Streuung der Modelle}}`)}
          <p>Der Kreuzterm fällt weg, weil $\\sum_k(f_k - f_{\\text{ens}}) = 0$. Je verschiedener die Modelle, desto größer der Gewinn.</p>
          <h3>Ein Baum-Split von Hand</h3>
          <p>Daten $(1, 2), (2, 4), (3, 6)$, ein Blatt sagt den Mittelwert vorher. Ohne Split: Mittel 4, SSE $= 4 + 0 + 4 = 8$. Split $x \\le 2$: links Mittel 3, rechts 6, SSE $= 1 + 1 + 0 = 2$. Gewählt wird der Split mit der kleinsten SSE. Ein Baum gibt eine <b>stückweise konstante</b> Vorhersage.</p>
        </div>
        ${pw("boost", `${pslider("B", "Boostingstufen", 0, 40, 1, 1)}${pseg("eta", [[0.1, "η = 0,1"], [0.5, "0,5"], [1, "1"]], 0.5)}`, { wide: true })}
        <div class="card">
          <h3>Bagging gegen Boosting</h3>
          <table class="len-terms nm-tab"><thead><tr><th></th><th>Bagging</th><th>Boosting</th></tr></thead><tbody>
            <tr><td>Training</td><td>unabhängig, parallel</td><td>nacheinander</td></tr>
            <tr><td>Daten je Lerner</td><td>Bootstrap: ziehen mit Zurücklegen</td><td>Residuen des bisherigen Ensembles</td></tr>
            <tr><td>Basislerner</td><td>flexibel (kleiner Bias)</td><td>schwach (z. B. kleine Bäume)</td></tr>
            <tr><td>senkt vor allem</td><td>die Varianz</td><td>den Bias</td></tr></tbody></table>
          <h3>Dropout</h3>
          <p>Im Training werden zufällig Einheiten ausgeblendet: viele Teilnetze mit geteilten Gewichten. Bei der Vorhersage läuft das ganze Netz ohne Maske. Das nähert die Mittelung über die Teilnetze nur an.</p>
        </div>
        ${gkSelf([
          ["Warum hilft das Mitteln vieler nahezu identischer Modelle wenig?", "Ihre Fehler sind stark korreliert ($\\rho \\approx 1$), die Varianz bleibt bei etwa $\\sigma^2$."],
          ["Auf welche Zielwerte wird ein Boostingbaum beim quadratischen Loss angepasst?", "Auf die Residuen $y_i - F(x_i)$ des bisherigen Ensembles."],
          ["Gilt beim Bagging $\\mathrm{Var} = \\sigma^2/m$ (WS 23/24, 3.4)?", "Nur bei unkorrelierten Modellen. Bootstrap-Stichproben stammen aus demselben Datensatz, die Modelle sind korreliert, also ist die Varianz größer."],
        ])}
        ${nmTraps([
          "Bootstrap erzeugt keine neuen Messungen: manche Punkte kommen mehrfach vor, andere gar nicht.",
          "Das Ensemble kann schlechter sein als das <b>beste</b> Einzelmodell.",
          "Klassifikation: Mehrheitsentscheidung oder Mittel der Klassenwahrscheinlichkeiten.",
        ])}`,
      setup: (root) => { gkWEns(root); gkWBoost(root); },
      check: [
        { q: "$m = 5$, $\\sigma^2 = 1$, $\\rho = 0{,}5$. Varianz des Mittels?", opts: ["$0{,}6$", "$0{,}2$", "$0{,}5$", "$1$"], why: "$0{,}5 + \\frac{0{,}5}{5}$." },
        { q: "Was unterscheidet Random Forest von einfachem Bagging mit Bäumen?", opts: ["Zufällige Merkmalsauswahl je Split", "Die Bäume werden nacheinander trainiert", "Es gibt nur einen Baum", "Es braucht keine Labels"], why: "Das macht die Bäume weniger ähnlich." },
        { q: "Woran passt sich beim Boosting der nächste Lerner an?", opts: ["An die Residuen des bisherigen Ensembles", "An eine Bootstrap-Stichprobe", "An die Testdaten", "An die Gewichte des ersten Modells"], why: "$F \\leftarrow F + \\eta h_b$." },
        { q: "Daten $(1, 2), (2, 4), (3, 6)$, Split $x \\le 2$. Welche SSE?", opts: ["$2$", "$8$", "$0$", "$3$"], why: "Links Mittel 3: $1 + 1$, rechts 0." },
        { q: "Wogegen hilft Mitteln nicht?", opts: ["Gegen einen gemeinsamen systematischen Fehler", "Gegen Varianz", "Gegen unkorrelierte Fehler", "Gegen zufällige Schwankungen der Fits"], why: "Gemeinsamer Bias überlebt das Mittel." },
      ],
    },
    {
      id: "6.6", title: "Interpolation und Double Descent", short: "Double Descent", about: "Interpolationsschwelle, unter- und überparametrisiert, was die Theorie nicht sagt",
      html: () => `
        ${nmGist([
          "<b>Interpolationsschwelle</b>: die Kapazität reicht gerade, um den Trainingsfehler auf etwa 0 zu bringen. Im einfachen linearen Beispiel bei $N_{\\text{param}} \\approx N$.",
          "<b>Double Descent</b>: der Testfehler fällt, steigt zur Schwelle hin an und fällt im <b>überparametrisierten</b> Bereich ein zweites Mal.",
          "Die Bias-Varianz-Zerlegung bleibt gültig. Aus ihr folgt nur keine allgemeine U-Form.",
        ])}
        ${pw("dd", `${pslider("i", "Parameter p", 0, 19, 1, 5)}${pseg("s", [[0, "wenig Rauschen"], [1, "mehr Rauschen"]], 0)}`, { wide: true })}
        <div class="card">
          <h3>Was man daraus schließen darf</h3>
          <p>Trainingsfehler 0 legt den Fehler auf neuen Daten nicht fest: durch dieselben Punkte gehen sehr verschiedene Funktionen. Belkin et al. (2019) zeigen den zweiten Abfall auf MNIST mit einem Modell aus Random Fourier Features. $N_{\\text{param}} \\approx N$ ist aber keine allgemeine Regel für tiefe Netze.</p>
          <p>Mehr Trainingsdaten helfen meistens. In der Nähe der Schwelle können sie den Fehler aber auch erhöhen, weil sie die Schwelle verschieben.</p>
        </div>
        ${gkSelf([
          ["Warum legt Trainingsfehler null den Fehler auf neuen Daten nicht fest?", "Zwischen den Trainingspunkten ist die Funktion frei. Eine glatte und eine wild schwingende Lösung haben beide Trainingsfehler 0, generalisieren aber ganz verschieden."],
        ])}
        ${nmTraps([
          "Double Descent heißt nicht „größer ist immer besser“. Ob er auftritt, hängt von Daten, Modell und Verfahren ab.",
          "Der Gipfel liegt <b>an</b> der Schwelle, nicht im überparametrisierten Bereich.",
        ])}`,
      setup: (root) => gkWDD(root),
      check: [
        { q: "Was passiert an der Interpolationsschwelle?", opts: ["Das Modell kann die Trainingsdaten gerade so exakt treffen", "Der Testfehler wird 0", "Das Training bricht ab", "Bias und Varianz sind gleich"], why: "$f(x_i) = y_i$ für alle Trainingspunkte." },
        { q: "Was heißt überparametrisiert?", opts: ["Mehr Parameter als Trainingsgleichungen", "Zu große Gewichte", "Zu viele Hyperparameter", "Mehr Daten als Parameter"], why: "Dann gibt es viele Lösungen mit Trainingsfehler 0." },
        { q: "Widerspricht Double Descent der Bias-Varianz-Zerlegung?", opts: ["Nein, die Zerlegung gilt weiter; nur die U-Form ist nicht allgemein", "Ja, sie ist widerlegt", "Ja, der Bias wird negativ", "Nur bei linearen Modellen"], why: "Die Zerlegung ist eine Identität." },
        { q: "Wo ist der Testfehler beim Double Descent typischerweise am größten?", opts: ["Nahe der Interpolationsschwelle", "Bei sehr vielen Parametern", "Bei null Parametern", "Überall gleich"], why: "Dahinter fällt er wieder." },
      ],
    },
  ],
});
