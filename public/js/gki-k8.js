// GKI chapter 8: Dichteschätzung, GMM und EM, VAE (VL 8, 14.12.2026, Gerhard Neumann) — densities and
// Gaussians, mixture models, the EM algorithm with the lecture's two-point example, the evidence
// lower bound behind both EM and the variational autoencoder.
// Cluster colours (GK_CL) come from chapter 7.

const gkN = (x, m, s) => Math.exp(-(((x - m) / s) ** 2) / 2) / (s * Math.sqrt(2 * Math.PI));

/* ---------------------------------------------------------------- 8.1 Drei Wege zu einer Dichte */

// Two peaks, like the "ink" of the digits 1 and 0 in the lecture (made-up data).
const GK_DENS = (() => {
  const rnd = gkRng(41);
  return Array.from({ length: 80 }, (_, i) => (i % 2 ? 0.32 + 0.07 * gkGauss(rnd) : 0.7 + 0.1 * gkGauss(rnd)));
})();
function gkWDens(root) {
  const { w, fig, read } = ppW(root, "dens");
  const st = { m: "hist", h: 0.08 };
  const P = nmFrame(520, 230, [0, 1.1], [0, 4], { l: 34, r: 12, t: 14, b: 34 });
  const truth = (x) => 0.5 * gkN(x, 0.32, 0.07) + 0.5 * gkN(x, 0.7, 0.1);
  const N = GK_DENS.length, mu = GK_DENS.reduce((s, x) => s + x, 0) / N, sd = Math.sqrt(GK_DENS.reduce((s, x) => s + (x - mu) ** 2, 0) / N);
  const draw = () => {
    lenOut(w, "h", nmD(st.h, 3));
    $(".gk-bw", w).hidden = st.m === "gauss";
    let shape = "";
    if (st.m === "hist") {
      for (let i = 0; i * st.h < 1.1; i++) {
        const a = i * st.h, b = Math.min(1.1, a + st.h), d = GK_DENS.filter((x) => x >= a && x < a + st.h).length / (N * st.h), top = Math.min(d, 4);
        shape += `<rect x="${P.X(a)}" y="${P.Y(top)}" width="${P.X(b) - P.X(a)}" height="${P.Y(0) - P.Y(top)}" class="nm-area"/>`;
      }
    } else {
      const f = st.m === "kde" ? (x) => GK_DENS.reduce((s, c) => s + gkN(x, c, st.h / 2), 0) / N : (x) => gkN(x, mu, sd);
      shape = `<path d="${P.path(f, 260)}" class="curve nm-approx-c"/>`;
    }
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 520 230" role="img" aria-label="Dichteschätzung">${shape}
      <path d="${P.path(truth, 260)}" class="curve nm-exact-c gk-thin" stroke-dasharray="6 5"/>${P.axes({ xl: "x", yl: "p(x)", xt: [0, 0.2, 0.4, 0.6, 0.8, 1], yt: [0, 1, 2, 3] })}
      ${GK_DENS.map((x) => `<line x1="${P.X(x)}" y1="${P.Y(0) + 20}" x2="${P.X(x)}" y2="${P.Y(0) + 30}" class="tick"/>`).join("")}</svg>`;
    read.innerHTML = `<p class="small">${{
      hist: `<b>Histogramm</b>: $p(x) \\approx \\frac{K}{N\\,V}$ mit $K$ Punkten in einer Klasse der Breite $V$. ${st.h > 0.18 ? "Zu breite Klassen verwischen die zwei Gipfel." : st.h < 0.035 ? "Zu schmale Klassen folgen jedem Zufall." : "Das Bild hängt auch davon ab, wo die Klassengrenzen liegen."}`,
      kde: `<b>Kerndichteschätzung</b>: auf jeden Punkt eine kleine Glocke, dann mitteln. ${st.h > 0.18 ? "Zu breit: die Gipfel verschmelzen." : st.h < 0.035 ? "Zu schmal: zackig, überangepasst." : "Muss alle Punkte speichern; die Breite ist zu wählen."}`,
      gauss: "<b>Eine Gauß-Glocke</b>: nur Mittelwert und Varianz. Die Form ist festgelegt, der Gipfel landet zwischen den beiden Gruppen.",
    }[st.m]} Grün: die Dichte, aus der die 80 Punkte gezogen sind.</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 8.2 Mischung und Anteile */

function gkWGmm(root) {
  const { w, fig, read } = ppW(root, "gmm");
  const st = { pi: 0.5, m1: -1, m2: 1.5, s1: 0.6, s2: 1, x: 0 };
  const P = nmFrame(520, 220, [-4, 5], [0, 0.6], { l: 34, r: 12, t: 12, b: 26 });
  const draw = () => {
    Object.keys(st).forEach((k) => lenOut(w, k, nmD(st[k], 2)));
    const a = (x) => st.pi * gkN(x, st.m1, st.s1), b = (x) => (1 - st.pi) * gkN(x, st.m2, st.s2), p = a(st.x) + b(st.x), r = a(st.x) / p;
    const cap = (y) => P.Y(Math.min(y, 0.6));
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 520 220" role="img" aria-label="Mischung aus zwei Glocken">${P.axes({ xl: "x", yt: [] })}
      <path d="${P.path((x) => a(x) + b(x), 300)}" class="curve nm-exact-c"/>
      <path d="${P.path(a, 300)}" class="curve gk-thin" style="color:${GK_CL[0]}"/><path d="${P.path(b, 300)}" class="curve gk-thin" style="color:${GK_CL[1]}"/>
      <line x1="${P.X(st.x)}" y1="12" x2="${P.X(st.x)}" y2="${P.Y(0)}" class="gk-tau"/>
      <circle cx="${P.X(st.x)}" cy="${cap(a(st.x))}" r="5.5" class="pt" style="color:${GK_CL[0]}"/><circle cx="${P.X(st.x)}" cy="${cap(b(st.x))}" r="5.5" class="pt" style="color:${GK_CL[1]}"/></svg>`;
    read.innerHTML = `<div class="gk-stackbar" aria-hidden="true"><span style="width:${r * 100}%;background:${GK_CL[0]}"></span><span style="width:${(1 - r) * 100}%;background:${GK_CL[1]}"></span></div>
      ${tx(`r_1 = \\frac{\\pi_1\\,\\mathcal N(x \\mid \\mu_1, \\sigma_1^2)}{p(x)} = \\frac{${gt(a(st.x), 4)}}{${gt(p, 4)}} \\approx ${gt(r)}`)}${tx(`r_2 = 1 - r_1 \\approx ${gt(1 - r)}`)}
      <p class="small">Grün: die Mischdichte $p(x)$, die Summe der gewichteten Glocken. Die Anteile $r_k$ vergleichen ihre Höhen am goldenen Strich.</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 8.3 EM in 2D */

const GK_EM = (() => {
  const rnd = gkRng(19), g = () => gkGauss(rnd);
  const blob = (n, mx, my, a, sx, sy) => Array.from({ length: n }, () => { const u = sx * g(), v = sy * g(); return [mx + u * Math.cos(a) - v * Math.sin(a), my + u * Math.sin(a) + v * Math.cos(a)]; });
  return [...blob(50, -2.3, 0.2, 1.3, 1, 0.25), ...blob(50, 1.6, 1.3, 0.3, 0.9, 0.35), ...blob(50, 1.2, -1.4, -0.2, 0.7, 0.45)];
})();
const gkN2d = ([x, y], { mu, S }) => {
  const [[a, b], [, d]] = S, det = a * d - b * b, dx = x - mu[0], dy = y - mu[1];
  return Math.exp(-(d * dx * dx - 2 * b * dx * dy + a * dy * dy) / det / 2) / (2 * Math.PI * Math.sqrt(det));
};
const GK_EM_START = {
  A: [[-0.8, 0.2], [0.7, 0.7], [0.5, -0.6]],
  B: [[-2.3, 1.2], [-2.3, -1], [1.4, 0]],
};
const gkEmStart = (k) => GK_EM_START[k].map((mu) => ({ pi: 1 / 3, mu, S: [[0.8, 0], [0, 0.8]] }));
const gkEmE = (D, M) => D.map((p) => { const h = M.map((c) => c.pi * gkN2d(p, c)), s = h.reduce((a, b) => a + b, 0); return { r: h.map((v) => v / s), l: Math.log(s) }; });
const gkEmLL = (D, M) => gkEmE(D, M).reduce((s, e) => s + e.l, 0);
function gkEmM(D, R) {
  return R[0].r.map((_, k) => {
    const n = R.reduce((s, e) => s + e.r[k], 0), mu = [0, 1].map((j) => D.reduce((s, p, i) => s + R[i].r[k] * p[j], 0) / n);
    const c = (i, j) => D.reduce((s, p, q) => s + R[q].r[k] * (p[i] - mu[i]) * (p[j] - mu[j]), 0) / n;
    const off = c(0, 1);
    return { pi: n / D.length, mu, S: [[c(0, 0) + 1e-4, off], [off, c(1, 1) + 1e-4]] };
  });
}
function gkWEM(root) {
  const { w, fig, read } = ppW(root, "em");
  const st = { start: "A" };
  let M, hist;
  const P = nmFrame(520, 280, [-5.72, 5.72], [-3.08, 3.08], { l: 0, r: 0, t: 0, b: 0 });
  const mix = (r) => { // the three component colours, mixed by the shares
    const ab = r[0] + r[1];
    const p = ab > 1e-9 ? `color-mix(in srgb, ${GK_CL[0]} ${((r[0] / ab) * 100).toFixed(1)}%, ${GK_CL[1]})` : GK_CL[1];
    return `color-mix(in srgb, ${p} ${(ab * 100).toFixed(1)}%, ${GK_CL[2]})`;
  };
  const ell = (c, k) => {
    const E = nmEigSym(c.S), a = Math.atan2(E.vecs[0][1], E.vecs[0][0]), sc = P.X(1) - P.X(0);
    return [1, 2].map((t) => `<ellipse cx="${P.X(c.mu[0])}" cy="${P.Y(c.mu[1])}" rx="${t * Math.sqrt(E.vals[0]) * sc}" ry="${t * Math.sqrt(E.vals[1]) * sc}" transform="rotate(${(-a * 180) / Math.PI} ${P.X(c.mu[0])} ${P.Y(c.mu[1])})" fill="none" style="stroke:${GK_CL[k]}" stroke-width="${t === 1 ? 3 : 1.5}"/>`).join("") + `<path d="${gkStar(P.X(c.mu[0]), P.Y(c.mu[1]), 9)}" class="gk-star" style="fill:${GK_CL[k]}"/>`;
  };
  const draw = () => {
    const R = gkEmE(GK_EM, M);
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 520 280" role="img" aria-label="Gauß-Mischmodell mit drei Komponenten"><rect x="1" y="1" width="518" height="278" rx="8" class="gk-sq"/>
      ${GK_EM.map((p, i) => `<circle cx="${P.X(p[0])}" cy="${P.Y(p[1])}" r="4.5" style="fill:${mix(R[i].r)}"/>`).join("")}${M.map(ell).join("")}</svg>`;
    const up = hist.length > 1 ? hist.at(-1) - hist.at(-2) : null;
    read.innerHTML = `<div class="lw-vals"><span>EM-Schritte</span><b>${hist.length - 1}</b><span>Log-Likelihood ℓ</span><b class="nm-exact">${nmD(hist.at(-1), 1)}</b><span>Zuwachs im letzten Schritt</span><b>${up === null ? "" : "+" + nmD(Math.max(0, up), 2)}</b>
      <span>Gewichte π</span><b>${M.map((c, k) => `<span style="color:${GK_CL[k]}">${nmD(c.pi, 2)}</span>`).join(" · ")}</b></div>
      <p class="small">Die Farbe jedes Punkts mischt seine Anteile. ${up !== null && up < 0.01 ? (st.start === "B" ? "ℓ steigt kaum noch, bleibt aber weit unter Start A: EM steckt in der Nähe eines schlechteren <b>lokalen Optimums</b> fest." : "Fertig: ℓ steigt kaum noch.") : "Ein Schritt = Anteile berechnen (E), dann Glocken anpassen (M). ℓ fällt nie."}</p>`;
  };
  const step = () => { M = gkEmM(GK_EM, gkEmE(GK_EM, M)); hist.push(gkEmLL(GK_EM, M)); };
  const reset = () => { M = gkEmStart(st.start); hist = [gkEmLL(GK_EM, M)]; draw(); };
  lenWire(w, st, reset);
  $('[data-a="step"]', w).onclick = () => { step(); draw(); };
  $('[data-a="ten"]', w).onclick = () => { for (let i = 0; i < 10; i++) step(); draw(); };
  $('[data-a="reset"]', w).onclick = reset;
  reset();
}

/* ---------------------------------------------------------------- 8.4 Schranke und Lücke */

function gkWElbo(root) {
  const { w, fig, read } = ppW(root, "elbo");
  const st = { q: 0.3 };
  // The point x₁ = 0 of the two-point example: joint p(x, z = k) = 0.5 · N(0 | μ_k, 2/ln 3).
  const s = Math.sqrt(2 / Math.log(3)), j = [0.5 * gkN(0, 0, s), 0.5 * gkN(0, 2, s)], lp = Math.log(j[0] + j[1]);
  const xl = (a, b) => (a > 0 ? a * Math.log(b / a) : 0);
  const E = (q) => xl(q, j[0]) + xl(1 - q, j[1]);
  const P = nmFrame(520, 220, [0, 1], [-3.2, -1.3], { l: 44, r: 12, t: 14, b: 30 });
  const draw = () => {
    lenOut(w, "q", nmD(st.q, 2));
    const e = E(st.q);
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 520 220" role="img" aria-label="ELBO über q">
      ${P.axes({ yt: [-3, -2.5, -2, -1.5], xt: [0, 0.25, 0.5, 0.75, 1] })}
      <line x1="${P.X(0)}" y1="${P.Y(lp)}" x2="${P.X(1)}" y2="${P.Y(lp)}" class="curve nm-exact-c gk-thin"/><text x="${P.X(0.02)}" y="${P.Y(lp) - 6}" class="tick-t nm-exact-t">ln p(x₁) = ${nmD(lp, 3)}</text>
      <path d="${P.path(E, 200)}" class="curve nm-approx-c gk-thin"/><text x="${P.X(0.4)}" y="${P.Y(-2.35)}" class="tick-t nm-approx-t">untere Schranke (ELBO)</text>
      <line x1="${P.X(st.q)}" y1="${P.Y(e)}" x2="${P.X(st.q)}" y2="${P.Y(lp)}" class="nm-err-g" stroke-width="4"/><circle cx="${P.X(st.q)}" cy="${P.Y(e)}" r="6.5" class="pt nm-piv-pt"/>
      <text x="508" y="216" text-anchor="end" class="ax-t">q(z = 1)</text></svg>`;
    read.innerHTML = `<div class="lw-vals"><span>ELBO</span><b class="nm-approx">${nmD(e, 3)}</b><span>Lücke KL(q ‖ Posterior)</span><b class="nm-err">${nmD(Math.max(0, lp - e), 3)}</b><span>Summe</span><b class="nm-exact">${nmD(lp, 3)}</b></div>
      <p class="small">${Math.abs(st.q - 0.75) < 0.006 ? "<b>q ist der Posterior</b> (0,75; 0,25): die Lücke ist 0, die Schranke berührt. Genau das macht der E-Schritt." : "Schieb q auf 0,75, den Anteil aus dem Handbeispiel."}</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 8.5 VAE: Code und KL-Term */

function gkWVae(root) {
  const { w, fig, read } = ppW(root, "vae");
  const st = { mu: 1, sg: 1, eps: 1 };
  const P = nmFrame(520, 210, [-4, 4], [0, 1.4], { l: 12, r: 12, t: 12, b: 28 });
  const draw = () => {
    ["mu", "sg", "eps"].forEach((k) => lenOut(w, k, nmD(st[k], 2)));
    const z = st.mu + st.sg * st.eps, kl = (st.sg ** 2 + st.mu ** 2 - 2 * Math.log(st.sg) - 1) / 2;
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 520 210" role="img" aria-label="Encoder-Verteilung und Prior">
      ${P.axes({ xl: "z", xt: [-4, -2, 0, 2, 4], yt: [] })}<path d="${P.path((x) => gkN(x, 0, 1), 200)}" class="curve gk-thin" style="color:var(--muted)" stroke-dasharray="6 5"/>
      <path d="${P.path((x) => gkN(x, st.mu, st.sg), 400)}" class="curve nm-approx-c gk-thin"/>
      ${Math.abs(z) <= 4 ? `<line x1="${P.X(z)}" y1="60" x2="${P.X(z)}" y2="${P.Y(0)}" class="gk-tau"/><circle cx="${P.X(z)}" cy="${P.Y(0)}" r="6.5" class="pt nm-piv-pt"/>` : ""}
      <text x="24" y="24" class="tick-t">- - Prior N(0, 1)</text><text x="24" y="42" class="tick-t nm-approx-t">— Encoder q(z | x)</text></svg>`;
    read.innerHTML = `${tx(`z = \\mu + \\sigma\\varepsilon = ${gt(st.mu, 2)} + ${gt(st.sg, 2)}\\cdot ${st.eps < 0 ? `(${gt(st.eps, 2)})` : gt(st.eps, 2)} = ${gt(z, 2)}`)}
      ${tx(`\\mathrm{KL} = \\tfrac12\\big(\\sigma^2 + \\mu^2 - \\ln\\sigma^2 - 1\\big) = ${gt(kl, 3)}`)}
      <p class="small">${kl < 0.005 ? "<b>KL = 0</b>: die Wolke gleicht dem Prior. Machen das alle Bilder, sagt der Code nichts mehr aus." : "Der KL-Term kostet, sobald μ vom Ursprung wegrückt oder σ von 1 abweicht."}</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- Chapter */

GKI_CHAPTERS.push({
  n: 8, vl: "VL 8", lectures: [8], title: "GMM, EM und VAE", next: "CNNs und Computer Vision",
  headline: "Dichteschätzung, <span class=\"accent\">GMM und EM</span>, Variational Autoencoder",
  intro: "Ein Modell p(x) sagt, welche Daten wahrscheinlich sind: für Ausreißer, zum Erzeugen neuer Daten und für weiche Gruppen. Gauß-Mischmodelle lernt man mit EM, einem weichen k-Means. Dieselbe untere Schranke trainiert auch den VAE.",
  sections: [
    {
      id: "8.1", title: "Dichten und Gauß-Verteilungen", short: "Dichten", about: "Fläche statt Höhe, Histogramm, KDE, Gauß in 1D und mehreren Dimensionen",
      html: () => `
        ${nmGist([
          "Eine <b>Dichte</b> ist nie negativ und hat Gesamtfläche 1. <b>Wahrscheinlichkeit ist Fläche</b>: $P(a \\le X \\le b) = \\int_a^bp(x)\\,dx$. Ein einzelner Wert hat Wahrscheinlichkeit 0, ein Dichtewert darf größer als 1 sein.",
          "Drei Wege: <b>Histogramm</b> (Zählungen, hängt an Klassengrenzen), <b>Kerndichteschätzung</b> (speichert alle Punkte), <b>Gauß-Dichte</b> (nur $\\mu$ und $\\sigma^2$, feste Form).",
          `Mehrdimensional bestimmt $\\Sigma$ die Form: $\\sigma^2I$ Kreise, diagonal achsenparallele Ellipsen, voll gedrehte Ellipsen. Die Hauptachsen sind die Eigenvektoren von $\\Sigma$ (${gkSee("7.1", "wie bei der PCA")}).`,
        ])}
        ${pw("dens", `${pseg("m", [["hist", "Histogramm"], ["kde", "KDE"], ["gauss", "eine Glocke"]], "hist")}<div class="gk-bw">${pslider("h", "Breite", 0.02, 0.3, 0.005, 0.08)}</div>`, { wide: true })}
        <div class="card">
          <h3>Die Gauß-Dichte</h3>
          ${tx(`\\mathcal N(x \\mid \\mu, \\sigma^2) = \\frac{1}{\\sqrt{2\\pi\\sigma^2}}\\exp\\Big(-\\frac{(x - \\mu)^2}{2\\sigma^2}\\Big),\\qquad \\mathcal N(x \\mid \\mu, \\Sigma) = \\frac{1}{\\sqrt{(2\\pi)^D\\det\\Sigma}}\\exp\\Big(-\\tfrac12(x - \\mu)^\\top\\Sigma^{-1}(x - \\mu)\\Big)`)}
          <p>Maximum Likelihood gibt Mittelwert und Varianz der Daten (${gkSee("2.8")}). Eine schmale Glocke ist hoch, weil ihre Fläche 1 bleiben muss.</p>
          <h3>Wozu Dichten?</h3>
          <p>Ungewöhnliches erkennen (kleine Dichte), Neues erzeugen (aus $p$ ziehen), Gruppen mit Unsicherheit (70 % zur einen, 30 % zur anderen).</p>
          <p class="small">WS 22/23, Aufgabe 5: Histogramm $p(x) \\approx \\frac{K}{NV}$ und KDE-Bilder nach Bandbreite ordnen. In vielen Dimensionen bleiben fast alle Zellen eines Histogramms leer (Curse of Dimensionality).</p>
        </div>
        ${gkSelf([
          ["$p(x) = 2$ für $0 \\le x \\le 0{,}5$, sonst 0. Ist das eine gültige Dichte? Wie groß ist $P(0 \\le X \\le 0{,}25)$?", "Ja: nicht negativ, Fläche $2\\cdot0{,}5 = 1$. Die Wahrscheinlichkeit ist $2\\cdot0{,}25 = 0{,}5$."],
        ])}
        ${nmTraps([
          "$p(x) = 2$ heißt nicht „200 %“. Erst Fläche ist Wahrscheinlichkeit.",
          "Zu kleine Bandbreite ist Überanpassung, zu große Unteranpassung.",
        ])}`,
      setup: (root) => gkWDens(root),
      check: [
        { q: "Kann eine Dichte größer als 1 sein?", opts: ["Ja, nur die Gesamtfläche muss 1 sein", "Nein, nie", "Nur bei diskreten Größen", "Nur, wenn sie irgendwo negativ ist"], why: "Zum Beispiel $p(x) = 2$ auf $[0;\\, 0{,}5]$." },
        { q: "$p(x) = 2$ auf $[0;\\, 0{,}5]$. $P(0{,}1 \\le X \\le 0{,}4)$?", opts: ["$0{,}6$", "$0{,}3$", "$2$", "$0{,}8$"], why: "$2\\cdot0{,}3$." },
        { q: "Histogramm: 6 von 60 Punkten in einer Klasse der Breite 0,2. Geschätzte Dichte dort?", opts: ["$0{,}5$", "$0{,}1$", "$0{,}02$", "$5$"], why: "$\\frac{K}{NV} = \\frac{6}{60\\cdot0{,}2}$." },
        { q: "Welche Form haben die Höhenlinien bei diagonalem $\\Sigma$ mit verschiedenen Einträgen?", opts: ["Achsenparallele Ellipsen", "Kreise", "Gedrehte Ellipsen", "Quadrate"], why: "Erst Einträge neben der Diagonale drehen sie." },
      ],
    },
    {
      id: "8.2", title: "Gauß-Mischmodelle", short: "GMM", about: "gewichtete Glocken, latente Variable, Daten erzeugen, weiche Zuordnung",
      html: () => `
        ${nmGist([
          "$p(x) = \\sum_{k=1}^K\\pi_k\\,\\mathcal N(x \\mid \\mu_k, \\Sigma_k)$ mit $\\pi_k \\ge 0$ und $\\sum_k\\pi_k = 1$: Gewicht, Lage und Form jeder Glocke.",
          "<b>Erzeugen</b> in zwei Schritten: Komponente $z \\sim \\mathrm{Cat}(\\pi)$ würfeln, dann $x \\sim \\mathcal N(\\mu_z, \\Sigma_z)$ ziehen. $z$ ist <b>latent</b>: wir sehen nur $x$.",
          "<b>Weiche Zuordnung</b>: jeder Punkt gehört anteilig zu allen Komponenten. Der Anteil (responsibility) $r_{ik} = p(z_i = k \\mid x_i)$ folgt aus dem Satz von Bayes.",
        ])}
        ${pw("gmm", `${pslider("pi", "Gewicht π₁", 0.05, 0.95, 0.05, 0.5)}${pslider("m1", "μ₁", -3, 3, 0.1, -1)}${pslider("s1", "σ₁", 0.3, 2, 0.1, 0.6)}${pslider("m2", "μ₂", -3, 4, 0.1, 1.5)}${pslider("s2", "σ₂", 0.3, 2, 0.1, 1)}${pslider("x", "Punkt x", -4, 5, 0.1, 0)}`, { wide: true })}
        <div class="card">
          <h3>Warum eine Glocke nicht reicht</h3>
          <p>Zwei Gruppen haben zwei Gipfel. Eine einzige Glocke legt ihren Gipfel dazwischen, wo gar keine Daten sind. Anschaulich: ein Roboter kann ein Hindernis links oder rechts umfahren, der Mittelwert führt hindurch.</p>
          <h3>Parameter zählen</h3>
          <p>$K = 3$ Komponenten in $D = 2$: $K - 1 = 2$ freie Gewichte (Summe 1), $K\\cdot D = 6$ Mittelwerte, $K\\cdot\\frac{D(D + 1)}{2} = 9$ Kovarianzeinträge (symmetrisch). Zusammen <b>17</b>.</p>
          <h3>Gegen k-Means</h3>
          <p>k-Means ordnet hart zu und zieht gerade Grenzen. Das GMM kennt Form, Größe und Gewicht jeder Gruppe und gibt Wahrscheinlichkeiten. Danach fragen WS 24/25, 1.6 und SS 26, 1-4. Außerdem ist es <b>generativ</b>: aus einem GMM mit 100 Glocken über PCA-Koordinaten lassen sich neue Ziffernbilder ziehen.</p>
        </div>
        ${nmTraps([
          "Gewichtete Glocken <b>addieren</b>, nicht multiplizieren.",
          "$\\pi_k$ ist das Mischgewicht, das $\\pi$ in $\\sqrt{2\\pi\\sigma^2}$ die Kreiszahl.",
          "Die Zufallsgröße „Summe zweier Gauß-Variablen“ ist wieder normalverteilt. Eine Mischung ist etwas anderes.",
        ])}`,
      setup: (root) => gkWGmm(root),
      check: [
        { q: "Was gilt für die Mischgewichte $\\pi_k$?", opts: ["Nicht negativ, Summe 1", "Beliebige reelle Zahlen", "Alle gleich", "Summe $K$"], why: "Dann ist die Summe der Dichten wieder eine Dichte." },
        { q: "Wie viele freie Parameter hat ein GMM mit $K = 3$, $D = 2$ und vollen Kovarianzen?", opts: ["17", "18", "21", "12"], why: "$2 + 6 + 9$." },
        { q: "Was ist im GMM latent?", opts: ["Aus welcher Komponente ein Punkt stammt", "Der Punkt $x_i$ selbst", "Die Zahl der Punkte", "Die Dimension"], why: "Wir beobachten $x_i$, nicht $z_i$." },
        { q: "Am Punkt $x$ sind die gewichteten Höhen 0,3 und 0,1. Anteil der ersten Komponente?", opts: ["$0{,}75$", "$0{,}3$", "$0{,}4$", "$0{,}25$"], why: "$\\frac{0{,}3}{0{,}3 + 0{,}1}$." },
      ],
    },
    {
      id: "8.3", title: "Der EM-Algorithmus", short: "EM", about: "E-Schritt, M-Schritt, Handbeispiel, Garantien, Wahl von K",
      html: () => `
        ${nmGist([
          "Henne und Ei: mit Zuordnung wären die Glocken leicht, mit Glocken die Zuordnung. EM rät und wechselt ab.",
          "<b>E-Schritt</b> (Parameter fest): $r_{ik} = \\frac{\\pi_k\\mathcal N(x_i \\mid \\mu_k, \\Sigma_k)}{\\sum_j\\pi_j\\mathcal N(x_i \\mid \\mu_j, \\Sigma_j)}$.",
          "<b>M-Schritt</b> (Anteile fest): $N_k = \\sum_ir_{ik}$, $\\pi_k = \\frac{N_k}{N}$, $\\mu_k = \\frac{1}{N_k}\\sum_ir_{ik}x_i$, $\\Sigma_k = \\frac{1}{N_k}\\sum_ir_{ik}(x_i - \\mu_k)(x_i - \\mu_k)^\\top$.",
          "Die Log-Likelihood <b>fällt nie</b>. Garantiert ist aber nur ein lokales Optimum: mehrere Starts.",
        ])}
        ${pw("em", `${pseg("start", [["A", "Start A"], ["B", "Start B"]], "A")}<div class="lw-btns">${pbtn("step", "Ein EM-Schritt", "primary")}${pbtn("ten", "10 Schritte")}${pbtn("reset", "Zurück auf Start")}</div>`, { wide: true })}
        <div class="card">
          <h3>Von Hand: zwei Punkte, zwei Glocken</h3>
          <p>$x_1 = 0$, $x_2 = 2$, Start $\\mu_1 = 0$, $\\mu_2 = 2$, $\\pi_1 = \\pi_2 = 0{,}5$, $\\sigma_1^2 = \\sigma_2^2 = \\frac{2}{\\ln3} \\approx 1{,}82$. Die Varianz ist so gewählt, dass jede Glocke am eigenen Punkt <b>dreimal so hoch</b> ist wie am anderen.</p>
          <p><b>E-Schritt</b>: gleiche Gewichte kürzen sich, nur das Verhältnis zählt.</p>
          ${tx(`r_{11} = \\frac{3}{3 + 1} = 0{,}75,\\quad r_{12} = 0{,}25,\\qquad r_{21} = 0{,}25,\\quad r_{22} = 0{,}75`)}
          <p><b>M-Schritt</b>:</p>
          ${tx(`N_1 = N_2 = 1,\\quad \\pi_1 = \\pi_2 = 0{,}5,\\quad \\mu_1 = 0{,}75\\cdot0 + 0{,}25\\cdot2 = 0{,}5,\\quad \\mu_2 = 1{,}5`)}
          ${tx(`\\sigma_1^2 = 0{,}75\\cdot0{,}5^2 + 0{,}25\\cdot1{,}5^2 = 0{,}75 = \\sigma_2^2`)}
          <p>Die Glocken rücken zusammen und werden schmaler. Log-Likelihood: vorher $-3{,}25$, nachher $-2{,}80$.</p>
          <h3>EM und k-Means</h3>
          <table class="len-terms nm-tab"><thead><tr><th></th><th>k-Means</th><th>EM für GMM</th></tr></thead><tbody>
            <tr><td>Zuordnen</td><td>nächstes Zentrum (hart)</td><td>Anteile $r_{ik}$ (weich)</td></tr>
            <tr><td>Anpassen</td><td>Mittelwert</td><td>$\\pi_k, \\mu_k, \\Sigma_k$ gewichtet</td></tr>
            <tr><td>Garantie</td><td>SSD steigt nie</td><td>Log-Likelihood fällt nie</td></tr></tbody></table>
          <p>Beide Schritte sind geschlossene Formeln: keine Lernrate, kein Gradient.</p>
          <h3>Wie viele Glocken?</h3>
          ${tx(`\\mathrm{BIC} = -2\\,\\ell(\\hat\\theta) + N_{\\text{param}}\\ln N\\qquad\\text{(kleiner ist besser)}`)}
          <p>Auf den Trainingsdaten steigt die Likelihood mit jeder weiteren Glocke, sie taugt also nicht zur Wahl von $K$. Auswege: neue Daten (held-out) oder das BIC. WS 23/24, 6.4 fragt genau danach.</p>
        </div>
        ${nmTraps([
          "Im M-Schritt durch $N_k$ teilen, nicht durch $N$.",
          "Die neue Kovarianz verwendet den <b>neuen</b> Mittelwert.",
          "Die Anteile summieren sich je <b>Punkt</b> zu 1, nicht je Komponente.",
          "Warum nicht direkt ableiten? In $\\ln\\sum_k\\dots$ steht die Summe im Logarithmus, es gibt keine geschlossene Lösung.",
        ])}`,
      setup: (root) => gkWEM(root),
      check: [
        { q: "Was berechnet der E-Schritt?", opts: ["Die Anteile $r_{ik}$ bei festen Parametern", "Neue Mittelwerte", "Den Gradienten der Likelihood", "Die Zahl der Komponenten"], why: "Der Posterior der latenten Variable." },
        { q: "$r_{11} = 0{,}75$, $r_{21} = 0{,}25$, $x_1 = 0$, $x_2 = 2$. Neues $\\mu_1$?", opts: ["$0{,}5$", "$1$", "$0{,}25$", "$1{,}5$"], why: "$\\frac{0{,}75\\cdot0 + 0{,}25\\cdot2}{1}$." },
        { q: "Anteile einer Komponente an vier Punkten: 1; 0,5; 0,5; 0. Neues Gewicht $\\pi_k$?", opts: ["$0{,}5$", "$2$", "$0{,}25$", "$1$"], why: "$N_k = 2$, geteilt durch $N = 4$." },
        { q: "Was garantiert EM?", opts: ["Die Log-Likelihood fällt in keinem Schritt", "Das globale Optimum", "Das richtige $K$", "Konvergenz in $K$ Schritten"], why: "Nur ein lokales Optimum." },
        { q: "Warum wählt man $K$ nicht nach der Trainings-Likelihood?", opts: ["Sie steigt mit jeder weiteren Glocke", "Sie ist immer 0", "Sie sinkt mit $K$", "Man kann sie nicht berechnen"], why: "Besser held-out-Daten oder BIC." },
      ],
    },
    {
      id: "8.4", title: "Die untere Schranke (ELBO)", short: "ELBO", about: "Jensen, KL-Divergenz, Schranke + Lücke, warum EM nie schlechter wird",
      html: () => `
        ${nmGist([
          "Problem: $\\ln p_\\theta(x) = \\ln\\sum_zp_\\theta(x, z)$, ein Logarithmus vor einer Summe (beim VAE vor einem unlösbaren Integral). Ausweg: eine <b>untere Schranke</b> maximieren.",
          "$\\mathcal L(q, \\theta) = \\mathbb E_q[\\ln p_\\theta(x, z) - \\ln q(z)] \\le \\ln p_\\theta(x)$ für <b>jede</b> Verteilung $q$: die evidence lower bound (<b>ELBO</b>).",
          "$\\ln p_\\theta(x) = \\mathcal L(q, \\theta) + \\mathrm{KL}\\big(q(z)\\,\\|\\,p_\\theta(z \\mid x)\\big)$. Die Lücke ist die KL-Divergenz zum Posterior und nie negativ.",
        ])}
        ${pw("elbo", pslider("q", "q(z = 1)", 0.01, 0.99, 0.01, 0.3), { wide: true })}
        <div class="card">
          <h3>Herleitung mit der Jensen-Ungleichung</h3>
          ${tx(`\\ln\\sum_iw_ia_i \\ge \\sum_iw_i\\ln a_i\\qquad\\text{für } w_i \\ge 0,\\ \\sum_iw_i = 1,\\ a_i > 0`)}
          <p>Der Logarithmus ist nach unten gekrümmt (konkav): Logarithmus des Mittelwerts ≥ Mittelwert der Logarithmen. Gleichheit nur, wenn alle Werte gleich sind.</p>
          ${tx(`\\ln p_\\theta(x) = \\ln\\sum_zq(z)\\,\\frac{p_\\theta(x, z)}{q(z)}\\ \\ge\\ \\sum_zq(z)\\ln\\frac{p_\\theta(x, z)}{q(z)} = \\mathcal L(q, \\theta)`)}
          <h3>KL-Divergenz</h3>
          ${tx(`\\mathrm{KL}(q\\,\\|\\,p) = \\mathbb E_q\\Big[\\ln\\frac{q(z)}{p(z)}\\Big] \\ge 0`)}
          <p>Null genau dann, wenn $q = p$. <b>Nicht symmetrisch</b>, also kein Abstand im mathematischen Sinn.</p>
          <h3>Warum EM funktioniert</h3>
          <ol>
            <li><b>E-Schritt</b>: $q$ auf den Posterior setzen. Die Lücke ist 0, die Schranke berührt $\\ell(\\theta_{\\text{alt}})$.</li>
            <li><b>M-Schritt</b>: $\\theta$ so wählen, dass diese Schranke maximal wird.</li>
            <li>$\\ell(\\theta_{\\text{neu}}) \\ge \\mathcal L(q_{\\text{alt}}, \\theta_{\\text{neu}}) \\ge \\mathcal L(q_{\\text{alt}}, \\theta_{\\text{alt}}) = \\ell(\\theta_{\\text{alt}})$.</li>
          </ol>
        </div>
        ${nmTraps([
          "Die Schranke gilt für jedes $q$. Gut ist sie nur, wenn $q$ nah am Posterior liegt.",
          "$\\mathrm{KL}(q\\,\\|\\,p) \\ne \\mathrm{KL}(p\\,\\|\\,q)$ im Allgemeinen.",
        ])}`,
      setup: (root) => gkWElbo(root),
      check: [
        { q: "Was ist die Lücke zwischen $\\ln p_\\theta(x)$ und der ELBO?", opts: ["$\\mathrm{KL}(q\\,\\|\\,p_\\theta(z \\mid x))$", "$\\mathrm{KL}(q\\,\\|\\,p(x))$", "Der Rekonstruktionsfehler", "Immer 1"], why: "Null, wenn $q$ der Posterior ist." },
        { q: "Was sagt Jensen für den Logarithmus?", opts: ["$\\ln\\mathbb E[a] \\ge \\mathbb E[\\ln a]$", "$\\ln\\mathbb E[a] \\le \\mathbb E[\\ln a]$", "$\\ln\\mathbb E[a] = \\mathbb E[\\ln a]$", "$\\ln\\mathbb E[a] = 0$"], why: "Der Logarithmus ist konkav." },
        { q: "Welche Aussage über die KL-Divergenz stimmt?", opts: ["Sie ist nie negativ und nicht symmetrisch", "Sie ist symmetrisch", "Sie kann negativ sein", "Sie ist höchstens 1"], why: "Null nur bei gleichen Verteilungen." },
        { q: "Was macht der E-Schritt mit der Schranke?", opts: ["Er setzt $q$ auf den Posterior, so dass sie die Log-Likelihood berührt", "Er senkt sie", "Er ändert $\\theta$", "Er berechnet das Integral"], why: "Danach hebt der M-Schritt sie an." },
      ],
    },
    {
      id: "8.5", title: "Variational Autoencoder", short: "VAE", about: "Prior, Encoder als Wolke, Rekonstruktion + KL, Reparametrisierung, PyTorch",
      html: () => `
        ${nmGist([
          "<b>Generatives Modell</b>: $z \\sim \\mathcal N(0, I)$ ziehen, der <b>Decoder</b> $p_\\theta(x \\mid z)$ macht daraus Daten. Zum Erzeugen genügen Prior und Decoder.",
          "Der <b>Encoder</b> liefert eine Wolke statt eines Punkts: $q_\\phi(z \\mid x) = \\mathcal N\\big(\\mu_\\phi(x), \\diag\\sigma_\\phi^2(x)\\big)$. Er nähert den nicht berechenbaren Posterior an, die Rolle des E-Schritts.",
          "Loss = negative ELBO = <b>Rekonstruktion + KL zum Prior</b>. Nur Rekonstruktion: gewöhnlicher Autoencoder, ungeordnete Codes. Nur KL: der Code sagt nichts mehr.",
        ])}
        ${tx(`\\mathcal L_{\\text{VAE}}(x) = \\underbrace{\\mathbb E_{q_\\phi(z \\mid x)}\\big[-\\ln p_\\theta(x \\mid z)\\big]}_{\\text{Rekonstruktion}} + \\underbrace{\\mathrm{KL}\\big(q_\\phi(z \\mid x)\\,\\|\\,p(z)\\big)}_{\\text{Ordnung im Coderaum}}`)}
        ${pw("vae", `${pslider("mu", "μ", -3, 3, 0.1, 1)}${pslider("sg", "σ", 0.3, 2, 0.1, 1)}${pslider("eps", "ε (Zufall)", -2, 2, 0.1, 1)}`, { wide: true })}
        <div class="card">
          <h3>Reparametrisierung</h3>
          ${tx(`z = \\mu_\\phi(x) + \\sigma_\\phi(x)\\odot\\varepsilon,\\qquad \\varepsilon \\sim \\mathcal N(0, I)`)}
          <p>Durch „ziehe $z$ zufällig“ kann man nicht ableiten. So kommt der Zufall von außen: für festes $\\varepsilon$ hängt $z$ differenzierbar von $\\mu$ und $\\sigma$ ab, und Backpropagation reicht bis in den Encoder.</p>
          <h3>Rechenbeispiel</h3>
          ${tx(`\\mu = \\begin{pmatrix}1\\\\0\\end{pmatrix},\\ \\sigma = \\begin{pmatrix}1\\\\1\\end{pmatrix},\\ \\varepsilon = \\begin{pmatrix}1\\\\-1\\end{pmatrix}:\\quad z = \\begin{pmatrix}2\\\\-1\\end{pmatrix},\\qquad \\mathrm{KL} = \\tfrac12\\sum_j(\\sigma_j^2 + \\mu_j^2 - \\ln\\sigma_j^2 - 1) = \\tfrac12(1 + 0) = 0{,}5`)}
          <h3>Mit Gauß-Decoder</h3>
          <p>Bei fester Varianz ist $-\\ln p_\\theta(x \\mid z) = \\frac{1}{2\\sigma_{\\text{dec}}^2}\\|x - \\mu_\\theta(z)\\|^2 + C$, ein gewichteter quadratischer Fehler. $\\sigma^2_{\\text{dec}}$ stellt das Verhältnis der beiden Terme ein.</p>
          ${pycode(`
            mu, logvar = encoder(x)
            std = (0.5 * logvar).exp()               # Streuung, immer positiv
            z = mu + std * torch.randn_like(std)     # Reparametrisierung
            x_mean = decoder(z)
            rec = ((x - x_mean) ** 2).sum(dim=1) / (2 * var_dec)
            kl = 0.5 * (mu**2 + logvar.exp() - 1 - logvar).sum(dim=1)
            loss = (rec + kl).mean()                 # erst pro Bild summieren, dann mitteln
          `)}
          <h3>GMM und VAE</h3>
          <table class="len-terms nm-tab"><thead><tr><th></th><th>GMM</th><th>VAE</th></tr></thead><tbody>
            <tr><td>latente Variable</td><td>diskrete Komponente</td><td>kontinuierlicher Code</td></tr>
            <tr><td>Rückschluss auf $z$</td><td>exakt (Anteile)</td><td>genähert durch den Encoder</td></tr>
            <tr><td>Lernen</td><td>EM, geschlossene Formeln</td><td>Gradienten auf der Schranke</td></tr>
            <tr><td>Dichte $p(x)$</td><td>direkt auswertbar</td><td>nur untere Schranke</td></tr>
            <tr><td>geeignet für</td><td>wenige Dimensionen</td><td>Bilder und Ähnliches</td></tr></tbody></table>
        </div>
        ${gkSelf([
          ["Drei Coderäume: A alle Codes auf einem Punkt, B weit verstreut, C geordnet um den Ursprung. Welches Training?", "A: fast nur KL, der Decoder gibt immer dasselbe Bild aus. B: fast nur Rekonstruktion, scharf, aber Codes aus dem Prior treffen selten etwas. C: ausgewogen."],
        ])}
        ${nmTraps([
          "Zum Erzeugen $z$ aus dem <b>Prior</b> ziehen, nicht aus dem Encoder.",
          "Das Netz gibt meist $\\ln\\sigma^2$ aus (<code>logvar</code>), nicht $\\sigma$.",
          "Der VAE hat keine exakte Likelihood, nur die Schranke. Eine Lücke bleibt.",
        ])}`,
      setup: (root) => gkWVae(root),
      check: [
        { q: "Aus welchen zwei Termen besteht der VAE-Loss?", opts: ["Rekonstruktion und KL-Divergenz zum Prior", "Kreuzentropie und L1", "Rekonstruktion und Trainingszeit", "SSD und BIC"], why: "Die negative ELBO." },
        { q: "Wozu die Reparametrisierung $z = \\mu + \\sigma\\odot\\varepsilon$?", opts: ["Damit Gradienten durch das Ziehen bis in den Encoder fließen", "Damit $z$ immer positiv ist", "Damit man keinen Decoder braucht", "Damit der KL-Term verschwindet"], why: "Der Zufall steckt nur noch in $\\varepsilon$." },
        { q: "$\\mu = 2$, $\\sigma = 1$, Prior $\\mathcal N(0, 1)$. KL-Term?", opts: ["$2$", "$1$", "$4$", "$0$"], why: "$\\frac12(1 + 4 - 0 - 1)$." },
        { q: "Alle Wolken gleichen dem Prior genau. Was bedeutet das?", opts: ["KL ist 0, aber der Code sagt nichts über das Bild", "Perfekte Rekonstruktion", "Der Decoder ist linear", "Überanpassung"], why: "Der Fall „fast nur KL-Term“." },
        { q: "Wie erzeugt man mit einem trainierten VAE ein neues Bild?", opts: ["$z$ aus dem Prior ziehen und dekodieren", "Ein Bild kodieren", "Den Mittelwert der Daten nehmen", "Den E-Schritt ausführen"], why: "Den Encoder braucht man nur für das Training." },
      ],
    },
  ],
});
