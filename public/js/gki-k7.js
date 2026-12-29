// GKI chapter 7: Unüberwachtes Lernen (VL 7, 07.12.2026, Gerhard Neumann) — PCA (directions of
// largest variance, the four-point example, how many components), autoencoders and k-means.

// Colours of clusters and mixture components (chapters 7 and 8).
const GK_CL = ["var(--nm-approx)", "var(--c-subject)", "var(--nm-exact)", "var(--c-time)", "var(--c-point)", "var(--c-with)", "var(--c-owner)", "var(--muted)"];

/* ---------------------------------------------------------------- 7.1 Hauptrichtungen */

const GK_PCA = (() => {
  const rnd = gkRng(33), g = () => gkGauss(rnd);
  const mk = (n, f) => Array.from({ length: n }, f);
  const A = mk(40, () => { const t = 1.5 * g(), s = 0.25 * g(); return [0.85 * t - 0.53 * s, 0.53 * t + 0.85 * s]; });
  const B = mk(40, () => [1.05 * g(), 1.05 * g()]);
  const C = mk(40, (_, i) => { const a = Math.PI * (0.05 + (0.9 * i) / 39); return [2.3 * Math.cos(a) + 0.08 * g(), 2.3 * Math.sin(a) + 0.08 * g()]; });
  const center = (P) => { const m = [0, 1].map((k) => P.reduce((s, p) => s + p[k], 0) / P.length); return P.map((p) => [p[0] - m[0], p[1] - m[1]]); };
  return { v: { name: "Vier Punkte (VL)", pts: [[2, 2], [-2, -2], [1, -1], [-1, 1]] }, a: { name: "A: länglich", pts: center(A) }, b: { name: "B: rund", pts: center(B) }, c: { name: "C: Bogen", pts: center(C) } };
})();
function gkWPca(root) {
  const { w, fig, read } = ppW(root, "pca");
  const st = { set: "v", ang: 15 };
  const P = nmFrame(280, 280, [-3.4, 3.4], [-3.4, 3.4], { l: 8, r: 8, t: 8, b: 8 });
  const varAt = (pts, deg) => { const a = (deg * Math.PI) / 180; return pts.reduce((s, p) => s + (p[0] * Math.cos(a) + p[1] * Math.sin(a)) ** 2, 0) / pts.length; };
  const best = (pts) => { let b = 0; for (let d = 0; d < 180; d++) if (varAt(pts, d) > varAt(pts, b) + 1e-9) b = d; return b; };
  const draw = () => {
    lenOut(w, "ang", `${st.ang}°`);
    const { pts } = GK_PCA[st.set], a = (st.ang * Math.PI) / 180, u = [Math.cos(a), Math.sin(a)];
    const V = varAt(pts, st.ang), tot = pts.reduce((s, p) => s + p[0] ** 2 + p[1] ** 2, 0) / pts.length, bd = best(pts), l1 = varAt(pts, bd);
    const Q = nmFrame(240, 280, [0, 180], [0, Math.max(4.4, l1 * 1.15)], { l: 28, r: 10, t: 24, b: 30 });
    fig.innerHTML = `<div class="gk-pair"><svg class="lw-svg" viewBox="0 0 280 280" role="img" aria-label="Punkte und Projektionsrichtung">
        ${P.axes({ xt: [], yt: [] })}<line x1="${P.X(-3.3 * u[0])}" y1="${P.Y(-3.3 * u[1])}" x2="${P.X(3.3 * u[0])}" y2="${P.Y(3.3 * u[1])}" class="gk-bline"/>
        ${pts.map((p) => { const z = p[0] * u[0] + p[1] * u[1]; return `<line x1="${P.X(p[0])}" y1="${P.Y(p[1])}" x2="${P.X(z * u[0])}" y2="${P.Y(z * u[1])}" class="nm-err-g" stroke-width="1.5"/><circle cx="${P.X(z * u[0])}" cy="${P.Y(z * u[1])}" r="3.5" class="pt nm-approx-pt"/>`; }).join("")}
        ${pts.map((p) => `<circle cx="${P.X(p[0])}" cy="${P.Y(p[1])}" r="5" class="pt nm-exact-pt"/>`).join("")}</svg>
      <svg class="lw-svg" viewBox="0 0 240 280" role="img" aria-label="Varianz über dem Winkel"><text x="28" y="14" class="tick-t">Varianz uᵀΣu</text>
        ${Q.axes({ xt: [0, 45, 90, 135, 180] })}<path d="${Q.path((d) => varAt(pts, d), 90)}" class="curve nm-approx-c gk-thin"/>
        <circle cx="${Q.X(st.ang)}" cy="${Q.Y(V)}" r="6.5" class="pt nm-piv-pt"/><text x="230" y="276" text-anchor="end" class="ax-t">Winkel in Grad</text></svg></div>`;
    read.innerHTML = `<div class="lw-vals"><span>Varianz der Projektion</span><b class="nm-approx">${nmD(V, 2)}</b><span>mittlerer Fehler (rot)</span><b class="nm-err">${nmD(tot - V, 2)}</b><span>Summe: Gesamtvarianz, fest</span><b>${nmD(tot, 2)}</b><span>erhaltener Anteil</span><b>${nmD((V / tot) * 100, 0)} %</b></div>
      <p class="small">${Math.abs(st.ang - bd) < 2 ? `<b>Das ist die erste Hauptrichtung</b> mit $\\lambda_1 \\approx ${gt(l1, 2)}$, senkrecht dazu $\\lambda_2 \\approx ${gt(tot - l1, 2)}$. ` : ""}${{ v: "Das Rechenbeispiel aus der Vorlesung, zentriert.", a: "Eine Richtung behält fast alles: $\\lambda_1 \\gg \\lambda_2$.", b: "Keine Richtung ist besonders: $\\lambda_1 \\approx \\lambda_2$. Eine Komponente reicht nicht.", c: "Eigentlich genügt eine Zahl (die Lage auf dem Bogen), aber keine <b>Gerade</b> beschreibt das." }[st.set]}</p>`;
  };
  lenWire(w, st, draw);
  $('[data-a="best"]', w).onclick = () => { st.ang = best(GK_PCA[st.set].pts); $('input[data-k="ang"]', w).value = st.ang; draw(); };
  draw();
}

/* ---------------------------------------------------------------- 7.3 PCA gegen Autoencoder */

function gkWAE(root) {
  const { w, fig, read } = ppW(root, "ae");
  const st = { m: "pca", z: 0.5 };
  const pts = GK_PCA.c.pts, P = nmFrame(520, 250, [-3.6, 3.6], [-2, 1.6], { l: 10, r: 10, t: 10, b: 10 });
  const cy = -(pts.reduce((s, p) => Math.max(s, p[1]), -9) - 2.3); // the arc's centre lies this far below the mean
  const l1 = Math.max(...pts.map((p) => Math.abs(p[0])));
  const dec = (z) => (st.m === "pca" ? [(z * 2 - 1) * l1, 0] : [2.3 * Math.cos(Math.PI * (1 - z)), 2.3 * Math.sin(Math.PI * (1 - z)) - cy]);
  const enc = (p) => (st.m === "pca" ? (p[0] / l1 + 1) / 2 : 1 - Math.max(0, Math.min(1, Math.atan2(p[1] + cy, p[0]) / Math.PI)));
  const draw = () => {
    lenOut(w, "z", nmD(st.z, 2));
    const rec = pts.map((p) => dec(enc(p))), err = pts.reduce((s, p, i) => s + (p[0] - rec[i][0]) ** 2 + (p[1] - rec[i][1]) ** 2, 0) / pts.length;
    let d = "";
    for (let i = 0; i <= 60; i++) { const [a, b] = dec(i / 60); d += `${i ? "L" : "M"}${P.X(a).toFixed(1)},${P.Y(b).toFixed(1)}`; }
    const [zx, zy] = dec(st.z);
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 520 250" role="img" aria-label="Rekonstruktion eines Bogens"><path d="${d}" class="curve nm-approx-c gk-thin"/>
      ${pts.map((p, i) => `<line x1="${P.X(p[0])}" y1="${P.Y(p[1])}" x2="${P.X(rec[i][0])}" y2="${P.Y(rec[i][1])}" class="nm-err-g" stroke-width="1.5"/><circle cx="${P.X(p[0])}" cy="${P.Y(p[1])}" r="4.5" class="pt nm-exact-pt"/>`).join("")}
      <circle cx="${P.X(zx)}" cy="${P.Y(zy)}" r="8" class="pt nm-piv-pt"/><text x="${P.X(zx) + 12}" y="${P.Y(zy) + 18}" class="tick-t">Decoder(z)</text></svg>`;
    read.innerHTML = `<div class="lw-vals"><span>mittlerer Rekonstruktionsfehler</span><b class="nm-err">${nmD(err, 3)}</b></div>
      <p class="small">Beide benutzen <b>eine</b> Zahl z als Code. ${st.m === "pca" ? "Die PCA kann daraus nur eine Gerade machen." : "Ein nichtlinearer Decoder kann eine Kurve beschreiben. (Der Bogen ist hier vorgegeben: so sähe ein gut trainierter Autoencoder aus.)"} Schieb z und sieh, was der Decoder erzeugt.</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 7.4/7.5 k-Means */

const GK_KM = (() => {
  const rnd = gkRng(12), g = () => gkGauss(rnd);
  return [[-2, 1.3], [1.9, 1.5], [0.3, -1.5]].flatMap(([a, b]) => Array.from({ length: 22 }, () => [a + 0.6 * g(), b + 0.5 * g()]));
})();
const gkD2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
const gkNear = (p, C) => C.reduce((m, c, k) => (gkD2(p, c) < gkD2(p, C[m]) ? k : m), 0);
const gkSSD = (D, C, z) => D.reduce((s, p, i) => s + gkD2(p, C[z[i]]), 0);
// An empty cluster keeps its centre.
const gkMeans = (D, C, z) => C.map((c, k) => { const Q = D.filter((_, i) => z[i] === k); return Q.length ? [0, 1].map((j) => Q.reduce((s, p) => s + p[j], 0) / Q.length) : c; });
function gkKMeans(D, C) {
  let z = D.map((p) => gkNear(p, C));
  for (let t = 0; t < 100; t++) {
    C = gkMeans(D, C, z);
    const z2 = D.map((p) => gkNear(p, C));
    if (z2.every((v, i) => v === z[i])) break;
    z = z2;
  }
  return { C, z, ssd: gkSSD(D, C, z) };
}
const gkKmSvg = (D, C, z, note = "") => {
  const P = nmFrame(520, 280, [-4.4, 4.4], [-3.1, 3.1], { l: 6, r: 6, t: 6, b: 6 });
  return `<svg class="lw-svg" viewBox="0 0 520 280" role="img" aria-label="Punkte und Zentren"><rect x="6" y="6" width="508" height="268" rx="8" class="gk-sq"/>
    ${z ? D.map((p, i) => `<line x1="${P.X(p[0])}" y1="${P.Y(p[1])}" x2="${P.X(C[z[i]][0])}" y2="${P.Y(C[z[i]][1])}" style="stroke:${GK_CL[z[i]]}" stroke-width="1" opacity=".35"/>`).join("") : ""}
    ${D.map((p, i) => `<circle cx="${P.X(p[0])}" cy="${P.Y(p[1])}" r="4.5" style="fill:${z ? GK_CL[z[i]] : "var(--muted)"}"/>`).join("")}
    ${C.map((c, k) => `<path d="${gkStar(P.X(c[0]), P.Y(c[1]), 12)}" style="fill:${GK_CL[k]}" class="gk-star"/>`).join("")}<text x="16" y="24" class="tick-t">${note}</text></svg>`;
};
function gkStar(x, y, r) {
  let d = "";
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r; d += `${i ? "L" : "M"}${(x + q * Math.cos(a)).toFixed(1)},${(y + q * Math.sin(a)).toFixed(1)}`; }
  return d + "Z";
}
const GK_KM_START = { good: [[-3, 0], [3, 0], [0, -2.6]], bad: [[-2.6, 1.9], [-1.4, 0.8], [1, 0]] };
function gkWKm(root) {
  const { w, fig, read } = ppW(root, "km");
  const st = { start: "good" };
  let C, z, hist, phase;
  const draw = () => {
    fig.innerHTML = gkKmSvg(GK_KM, C, z, phase === "assign" ? "als Nächstes: zuordnen" : phase === "mean" ? "als Nächstes: mitteln" : "fertig: die Zuordnung bleibt gleich");
    read.innerHTML = `<div class="gk-chips">${hist.map(([k, v], i) => `<span class="len-topic" style="--tc:${k === "Z" ? "var(--nm-approx)" : "var(--nm-piv)"}">${k === "Z" ? "zuordnen" : "mitteln"} ${nmD(v, 1)}${i === hist.length - 1 ? " ←" : ""}</span>`).join("") || `<span class="small muted">Noch kein Schritt.</span>`}</div>
      <p class="small">Die Zahl ist die SSD nach dem Schritt: sie steigt nie. ${phase === "end" ? (hist.at(-1)[1] > 60 ? "<b>Nur ein lokales Optimum</b>: zwei Zentren teilen sich eine Gruppe, eines muss zwei bedienen." : "Hier wurden die drei Gruppen gefunden.") : ""}</p>`;
    $('[data-a="step"]', w).disabled = $('[data-a="run"]', w).disabled = phase === "end";
  };
  const step = () => {
    if (phase === "assign") {
      const n = GK_KM.map((p) => gkNear(p, C));
      if (z && n.every((v, i) => v === z[i])) { phase = "end"; return; }
      z = n; hist.push(["Z", gkSSD(GK_KM, C, z)]); phase = "mean";
    } else { C = gkMeans(GK_KM, C, z); hist.push(["M", gkSSD(GK_KM, C, z)]); phase = "assign"; }
  };
  const reset = () => { C = GK_KM_START[st.start]; z = null; hist = []; phase = "assign"; draw(); };
  lenWire(w, st, reset);
  $('[data-a="step"]', w).onclick = () => { step(); draw(); };
  $('[data-a="run"]', w).onclick = () => { while (phase !== "end") step(); draw(); };
  $('[data-a="reset"]', w).onclick = reset;
  reset();
}

function gkWElbow(root) {
  const { w, fig, read } = ppW(root, "elbow");
  const st = { K: 3 };
  const rnd = gkRng(77);
  // For each K the best of 12 random starts.
  const best = Array.from({ length: 8 }, (_, k) => {
    let b = null;
    for (let t = 0; t < 12; t++) {
      const idx = gkShuffle(GK_KM.map((_, i) => i), rnd).slice(0, k + 1), r = gkKMeans(GK_KM, idx.map((i) => GK_KM[i]));
      if (!b || r.ssd < b.ssd) b = r;
    }
    return b;
  });
  const P = nmFrame(520, 170, [0.5, 8.5], [0, best[0].ssd * 1.08], { l: 40, r: 12, t: 12, b: 28 });
  const draw = () => {
    lenOut(w, "K", st.K);
    const R = best[st.K - 1];
    fig.innerHTML = `<div class="gk-stack gk-wide">${gkKmSvg(GK_KM, R.C, R.z, `K = ${st.K}`)}<svg class="lw-svg" viewBox="0 0 520 170" role="img" aria-label="SSD über K">
      ${P.axes({ xl: "K", yl: "SSD", xt: [1, 2, 3, 4, 5, 6, 7, 8] })}<polyline points="${best.map((b, i) => `${P.X(i + 1)},${P.Y(b.ssd)}`).join(" ")}" fill="none" class="curve nm-err-c gk-thin"/>
      ${best.map((b, i) => `<circle cx="${P.X(i + 1)}" cy="${P.Y(b.ssd)}" r="${i + 1 === st.K ? 7 : 4}" class="pt ${i + 1 === st.K ? "nm-piv-pt" : "nm-err-pt"}"/>`).join("")}</svg></div>`;
    read.innerHTML = `<div class="lw-vals"><span>SSD (bester von 12 Starts)</span><b class="nm-err">${nmD(R.ssd, 1)}</b></div>
      <p class="small">Mit jedem Zentrum sinkt die erreichbare SSD, bis sie bei $K = N$ null ist. Darum taugt die kleinste SSD nicht zur Wahl von $K$. Ein <b>Knick</b> („Ellbogen“, hier bei 3) ist eine Hilfe, kein Beweis.</p>`;
  };
  lenWire(w, st, draw);
  draw();
}
function gkShuffle(xs, rnd) {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* ---------------------------------------------------------------- Chapter */

GKI_CHAPTERS.push({
  n: 7, vl: "VL 7", lectures: [7], title: "PCA, Autoencoder, k-Means", next: "GMM, EM und VAE",
  headline: "Struktur ohne Labels: <span class=\"accent\">PCA</span>, Autoencoder und k-Means",
  intro: "Nur Punkte, keine Labels. Zwei Arten von Struktur: eine kompakte Darstellung finden (PCA linear, Autoencoder nichtlinear) oder Gruppen entdecken (k-Means). PCA und k-Means kommen in fast jeder Altklausur zum Rechnen dran.",
  sections: [
    {
      id: "7.1", title: "PCA: Richtungen größter Varianz", short: "PCA-Idee", about: "Projektion, Rekonstruktion, Varianz gegen Fehler, Kovarianz, Eigenvektoren",
      html: () => `
        ${nmGist([
          "<b>Projizieren</b>: $z = U_M^\\top(x - \\mu) \\in \\R^M$. <b>Rekonstruieren</b>: $\\hat x = \\mu + U_Mz \\in \\R^D$. Die Spalten von $U_M$ haben Länge 1 und stehen senkrecht: $U_M^\\top U_M = I$.",
          "<b>Varianz der Projektion maximieren = Rekonstruktionsfehler minimieren</b>, denn beide zusammen sind die feste Gesamtvarianz (Pythagoras).",
          "Lösung: die <b>Eigenvektoren</b> der Kovarianzmatrix $\\Sigma = \\frac1N\\sum_i(x_i - \\mu)(x_i - \\mu)^\\top$ mit den größten <b>Eigenwerten</b>. $\\lambda_k$ ist die Varianz entlang $u_k$.",
        ])}
        ${pw("pca", `${pseg("set", Object.entries(GK_PCA).map(([k, v]) => [k, v.name]), "v")}${pslider("ang", "Richtung u", 0, 179, 1, 15)}<div class="lw-btns">${pbtn("best", "Beste Richtung", "primary")}</div>`, { wide: true })}
        <div class="card">
          <h3>Varianz und Fehler</h3>
          ${tx(`\\underbrace{\\frac1N\\sum_i\\|x_{c,i}\\|^2}_{\\text{Gesamtvarianz, fest}} = \\underbrace{\\frac1N\\sum_iz_i^2}_{\\text{Varianz der Projektion}} + \\underbrace{\\frac1N\\sum_i\\|x_{c,i} - z_iu\\|^2}_{\\text{mittlerer Fehler}},\\qquad x_{c,i} = x_i - \\mu`)}
          <h3>Das Optimierungsproblem</h3>
          ${tx(`u_1 = \\argmax_u\\ u^\\top\\Sigma u\\quad\\text{mit } u^\\top u = 1\\qquad\\Rightarrow\\qquad \\Sigma u_1 = \\lambda_1u_1`)}
          <p>$u^\\top\\Sigma u$ ist die Varianz entlang $u$. Ohne die Nebenbedingung könnte man $u$ einfach beliebig lang machen. $\\Sigma$ ist symmetrisch, darum stehen die Eigenvektoren senkrecht aufeinander: ein gedrehtes Koordinatensystem. SS 24, 3.2 bis 3.3 und WS 22/23, 4 fragen genau das. Eigenwerte ausrechnen: NuMa, Kapitel 6.</p>
        </div>
        ${gkSelf([
          ["Drei Wolken: A länglich, B rund, C ein Bogen. Bei welcher geht mit $M = 1$ am wenigsten verloren?", "Bei A, denn dort ist $\\lambda_1 \\gg \\lambda_2$. Bei B sind beide etwa gleich, die Hälfte geht verloren. Bei C liegen die Punkte auf einer Kurve, die PCA kennt aber nur Geraden."],
        ])}
        ${nmTraps([
          "Zentrieren nicht vergessen, weder bei $\\Sigma$ noch bei $z$. Beim Rekonstruieren $\\mu$ wieder <b>addieren</b>.",
          "Der Fehler ist der <b>senkrechte</b> Abstand zur Geraden, nicht der vertikale wie bei der Regression.",
          "$u$ und $-u$ sind dieselbe Hauptrichtung.",
        ])}`,
      setup: (root) => gkWPca(root),
      check: [
        { q: "Was maximiert die erste Hauptkomponente?", opts: ["Die Varianz der projizierten Daten", "Den Rekonstruktionsfehler", "Den Abstand der Klassen", "Die Zahl der Merkmale"], why: "Unter $\\|u\\| = 1$." },
        { q: "Wie rekonstruiert man aus $z$?", opts: ["$\\hat x = \\mu + U_Mz$", "$\\hat x = U_M^\\top z$", "$\\hat x = U_Mz - \\mu$", "$\\hat x = \\Sigma z$"], why: "Zurück in den Datenraum und den Mittelwert addieren." },
        { q: "Was bedeutet der Eigenwert $\\lambda_k$ von $\\Sigma$?", opts: ["Die Varianz der Daten entlang $u_k$", "Die Länge von $u_k$", "Der Mittelwert entlang $u_k$", "Der Fehler mit $k$ Komponenten"], why: "$\\lambda_k = u_k^\\top\\Sigma u_k$." },
        { q: "Warum ist maximale Varianz dasselbe wie minimaler Fehler?", opts: ["Die Summe aus beiden ist die feste Gesamtvarianz", "Beide sind immer 0", "Der Fehler ist die Wurzel der Varianz", "Das gilt nur für $D = 2$"], why: "Pythagoras für jeden zentrierten Punkt." },
        { q: "$u_i^\\top u_j$ für zwei verschiedene Hauptrichtungen?", opts: ["$0$", "$1$", "$\\lambda_i\\lambda_j$", "$-1$"], why: "Orthonormal: 1 nur für $i = j$." },
      ],
    },
    {
      id: "7.2", title: "PCA von Hand und wie viele Komponenten", short: "PCA rechnen", about: "vier Schritte am Vierpunktebeispiel, erklärte Varianz, Grenzen",
      html: () => `
        ${nmGist([
          "Vier Schritte: <b>zentrieren, Kovarianz, Eigenvektoren, projizieren</b>.",
          "Erklärter Varianzanteil: $v_M = \\frac{\\lambda_1 + \\dots + \\lambda_M}{\\lambda_1 + \\dots + \\lambda_D}$. Regel: das kleinste $M$ mit $v_M \\ge \\tau$, zum Beispiel $\\tau = 0{,}9$. Der mittlere Fehler ist die Summe der <b>weggelassenen</b> Eigenwerte.",
          "Grenzen: skalenabhängig, nur linear, empfindlich gegen Ausreißer. Große Varianz heißt nicht „wichtig für die Aufgabe“.",
        ])}
        <div class="card">
          <h3>Das Beispiel der Vorlesung</h3>
          <p><b>1. Zentrieren.</b></p>
          ${tx(`x_1 = \\begin{pmatrix}5\\\\4\\end{pmatrix},\\ x_2 = \\begin{pmatrix}1\\\\0\\end{pmatrix},\\ x_3 = \\begin{pmatrix}4\\\\1\\end{pmatrix},\\ x_4 = \\begin{pmatrix}2\\\\3\\end{pmatrix},\\quad \\mu = \\begin{pmatrix}3\\\\2\\end{pmatrix}`)}
          ${tx(`x_{c,1} = \\begin{pmatrix}2\\\\2\\end{pmatrix},\\ x_{c,2} = \\begin{pmatrix}-2\\\\-2\\end{pmatrix},\\ x_{c,3} = \\begin{pmatrix}1\\\\-1\\end{pmatrix},\\ x_{c,4} = \\begin{pmatrix}-1\\\\1\\end{pmatrix}`)}
          <p><b>2. Kovarianz.</b> Je Punkt ein äußeres Produkt, summieren, durch $N$ teilen.</p>
          ${tx(`\\Sigma = \\frac14\\begin{pmatrix}10&6\\\\6&10\\end{pmatrix} = \\begin{pmatrix}2{,}5&1{,}5\\\\1{,}5&2{,}5\\end{pmatrix}`)}
          <p><b>3. Eigenwerte und Eigenvektoren.</b></p>
          ${tx(`(2{,}5 - \\lambda)^2 - 1{,}5^2 = 0\\ \\Rightarrow\\ \\lambda_1 = 4,\\ \\lambda_2 = 1,\\qquad u_1 = \\tfrac{1}{\\sqrt2}\\begin{pmatrix}1\\\\1\\end{pmatrix},\\ u_2 = \\tfrac{1}{\\sqrt2}\\begin{pmatrix}1\\\\-1\\end{pmatrix}`)}
          <p><b>4. Projizieren und zurück.</b></p>
          ${tx(`z = u_1^\\top x_c:\\quad z_1 = 2\\sqrt2,\\ z_2 = -2\\sqrt2,\\ z_3 = z_4 = 0,\\qquad \\hat x_1 = x_1,\\ \\hat x_2 = x_2,\\ \\hat x_3 = \\hat x_4 = \\mu`)}
          <p>Kontrolle: Varianz der $z$ ist $\\frac{8 + 8}{4} = 4 = \\lambda_1$, mittlerer Fehler $\\frac{2 + 2}{4} = 1 = \\lambda_2$, zusammen die Spur von $\\Sigma$, 5. Erklärt sind $\\frac45 = 80\\,\\%$.</p>
          <h3>Wie viele Komponenten?</h3>
          <p>Ziffernbilder haben 784 Pixel. 87 Richtungen erklären 90 % der Varianz, 154 schon 95 %. Eine Hauptrichtung ist hier selbst ein Bild aus 784 Koeffizienten.</p>
          <h3>Wozu heute</h3>
          <p>Sichtbar machen (784 Pixel auf 2 Achsen), vorverarbeiten (rund 20 000 Genwerte je Zelle auf etwa 50 Komponenten), verstehen (Richtungen für Konzepte in Sprachmodellen).</p>
        </div>
        ${gkSelf([
          ["Warum ändert ein Einheitenwechsel ohne Standardisierung das Ergebnis?", "In kleineren Einheiten werden die Zahlen und damit die Varianz des Merkmals größer. Die Hauptrichtung dreht sich zu ihm hin."],
          ["Was bedeutet der verworfene Eigenwert im Vierpunktebeispiel?", "$\\lambda_2 = 1$ ist genau der mittlere quadratische Rekonstruktionsfehler mit einer Komponente."],
          ["Was, wenn zwei Eigenwerte gleich sind?", "Dann ist die Richtung nicht eindeutig: jede Drehung innerhalb des Eigenraums ist gleich gut."],
        ])}
        ${nmTraps([
          "Eigenvektoren auf Länge 1 bringen, sonst stimmen $z$ und $\\hat x$ nicht.",
          "Die Vorlesung teilt durch $N$, nicht durch $N - 1$.",
          "Erklärte Varianz ist keine Klassifikationsgüte.",
        ])}`,
      check: [
        { q: "$\\Sigma = \\begin{pmatrix}2{,}5&1{,}5\\\\1{,}5&2{,}5\\end{pmatrix}$. Eigenwerte?", opts: ["$4$ und $1$", "$2{,}5$ und $1{,}5$", "$5$ und $0$", "$3$ und $2$"], why: "$2{,}5 \\pm 1{,}5$." },
        { q: "Eigenwerte 6, 3, 1. Wie viele Komponenten für mindestens 90 % Varianz?", opts: ["2", "1", "3", "9"], why: "$\\frac{6 + 3}{10} = 0{,}9$." },
        { q: "Eigenwerte 6, 3, 1, zwei Komponenten. Mittlerer quadratischer Rekonstruktionsfehler?", opts: ["$1$", "$9$", "$0{,}1$", "$3$"], why: "Die Summe der weggelassenen Eigenwerte." },
        { q: "$\\mu = (3, 2)^\\top$, $u_1 = \\frac{1}{\\sqrt2}(1, 1)^\\top$. Rekonstruktion von $x = (4, 1)^\\top$ mit $M = 1$?", opts: ["$(3, 2)^\\top$", "$(4, 1)^\\top$", "$(0, 0)^\\top$", "$(2{,}5, 2{,}5)^\\top$"], why: "$z = \\frac{1}{\\sqrt2}(1 - 1) = 0$, also $\\hat x = \\mu$." },
        { q: "Merkmale in Metern und in Kilogramm. Was tut man vor der PCA?", opts: ["Standardisieren", "Nichts", "Labels hinzufügen", "Die Merkmale multiplizieren"], why: "PCA ist skalenabhängig." },
      ],
    },
    {
      id: "7.3", title: "Autoencoder", short: "Autoencoder", about: "Encoder, Code, Decoder, Engstelle, Denoising, Maskieren, Anomalien, VAE-Idee",
      html: () => `
        ${nmGist([
          "Ein <b>Encoder</b> $z = e_\\phi(x)$ verdichtet auf einen Code mit $M < D$ Zahlen, ein <b>Decoder</b> $\\hat x = d_\\theta(z)$ baut die Eingabe wieder auf. Loss: $\\frac1N\\sum_i\\frac12\\|x_i - \\hat x_i\\|^2$. Das Ziel ist die Eingabe selbst: <b>selbstüberwacht</b>, keine Labels.",
          "<b>Ohne Nichtlinearität</b> lernt er nur den Unterraum der PCA. Erst nichtlineare Schichten erlauben gekrümmte Strukturen.",
          "<b>Denoising</b>: gestörte Eingabe, sauberes Ziel. Damit lohnt sich bloßes Kopieren nicht mehr.",
        ])}
        ${pw("ae", `${pseg("m", [["pca", "PCA, M = 1"], ["ae", "Autoencoder, M = 1"]], "pca")}${pslider("z", "Code z", 0, 1, 0.01, 0.5)}`, { wide: true })}
        <div class="card">
          <h3>PCA und Autoencoder im Vergleich</h3>
          <table class="len-terms nm-tab"><thead><tr><th></th><th>PCA</th><th>Autoencoder</th></tr></thead><tbody>
            <tr><td>Abbildung</td><td>linear</td><td>nichtlinear</td></tr>
            <tr><td>Lösung</td><td>geschlossen (Eigenvektoren)</td><td>Gradientenverfahren, lokale Optima</td></tr>
            <tr><td>Code</td><td>orthogonal, nach Varianz geordnet</td><td>ohne Ordnung</td></tr></tbody></table>
          <p>Ein <b>linearer</b> Autoencoder erreicht dieselbe Rekonstruktion wie die PCA, seine Codeachsen sind aber nur bis auf eine invertierbare Matrix $R$ festgelegt: $W_1 = RU^\\top$, $W_2 = UR^{-1}$.</p>
          <h3>Stören als Aufgabe</h3>
          <p><b>Denoising</b>: $\\tilde x_i = x_i + \\varepsilon_i$ hinein, $x_i$ als Ziel. <b>Maskieren</b>: Teile verdecken (bei Masked Autoencodern für Bilder 75 %), das Netz schließt sie aus dem Kontext. Diffusionsmodelle lernen, Rauschen Schritt für Schritt zu entfernen.</p>
          <h3>Ähnlichkeit und Anomalien</h3>
          <p>Ähnliche Eingaben haben ähnliche Codes: so funktioniert Bildersuche. Ein großer Rekonstruktionsfehler <b>kann</b> eine Anomalie anzeigen. Eine Garantie ist das nicht: im Beispiel der Vorlesung werden fremde Balken so gut rekonstruiert wie Ziffern.</p>
          <h3>Neue Bilder erzeugen?</h3>
          <p>Beim gewöhnlichen Autoencoder liegen die Codes unregelmäßig, ein zufälliger Code ergibt meist nichts Sinnvolles. Der <b>Variational Autoencoder</b> kodiert jede Eingabe als Verteilung und zieht die Codes zum Prior $\\mathcal N(0, I)$. Dann kann man $z$ ziehen und dekodieren. Training: ${gkSee("8.5")}.</p>
        </div>
        ${gkSelf([
          ["Ein Autoencoder für 784 Pixel hat einen Code mit 784 Zahlen und Fehler fast 0. Hat er etwas über Ziffern gelernt?", "Nicht unbedingt: er kann einfach kopieren. Ohne Engstelle fehlt der Zwang, Struktur zu finden."],
          ["Was ändert sich, wenn die Eingabe verrauscht wird und das saubere Bild Ziel bleibt?", "Kopieren gibt das Rauschen weiter und wird bestraft. Das Netz muss lernen, wie Ziffern aussehen."],
          ["Warum eignet er sich schlecht zum Erzeugen?", "Der Coderaum ist nicht geordnet, man weiß nicht, welche Codes zu Ziffern gehören."],
        ])}
        ${nmTraps([
          "Denoising: das Ziel ist das <b>saubere</b> Original, nicht die gestörte Eingabe.",
          "Ein kleiner Rekonstruktionsfehler allein beweist keine gute Darstellung.",
        ])}`,
      setup: (root) => gkWAE(root),
      check: [
        { q: "Was ist das Trainingsziel eines Autoencoders?", opts: ["Die Eingabe selbst", "Ein Klassenlabel", "Der Mittelwert der Daten", "Der Code"], why: "Selbstüberwachtes Lernen." },
        { q: "Was lernt ein Autoencoder ohne Nichtlinearität?", opts: ["Den Unterraum der PCA", "Beliebige Kurven", "Eine Klassifikation", "Nichts"], why: "Seine Achsen sind aber nicht eindeutig." },
        { q: "Was ist beim Denoising Autoencoder Eingabe und Ziel?", opts: ["Gestörte Eingabe, sauberes Ziel", "Saubere Eingabe, gestörtes Ziel", "Beides gestört", "Eingabe Label, Ziel Bild"], why: "So lohnt sich Kopieren nicht." },
        { q: "Wozu die Engstelle $M < D$?", opts: ["Sie zwingt das Netz, das Wesentliche zu behalten", "Sie beschleunigt die Backpropagation", "Sie macht das Netz linear", "Sie ersetzt den Loss"], why: "Sonst könnte es die Eingabe einfach kopieren." },
        { q: "Was macht den VAE zum Erzeugen geeignet?", opts: ["Seine Codes folgen ungefähr dem Prior $\\mathcal N(0, I)$, aus dem man ziehen kann", "Er hat keinen Encoder", "Er ist linear", "Er braucht Labels"], why: "Mehr dazu in VL 8." },
      ],
    },
    {
      id: "7.4", title: "k-Means", short: "k-Means", about: "Zielfunktion SSD, zuordnen und mitteln, von Hand, warum es endet",
      html: () => `
        ${nmGist([
          "Ziel: $K$ Zentren mit kleiner <b>Summe der quadrierten Abstände</b> $\\mathrm{SSD} = \\sum_{i=1}^N\\|x_i - c_{z_i}\\|^2$, wobei $z_i = \\argmin_k\\|x_i - c_k\\|^2$.",
          "Abwechselnd: <b>zuordnen</b> (Zentren fest, jeder Punkt zum nächsten) und <b>mitteln</b> (Zuordnung fest, $c_k = \\frac{1}{N_k}\\sum_{i: z_i = k}x_i$), bis sich die Zuordnung nicht mehr ändert.",
          "Jeder Schritt lässt die SSD sinken oder gleich. Das Verfahren <b>endet</b> also, aber nur in einem lokalen Optimum.",
        ])}
        ${pw("km", `${pseg("start", [["good", "guter Start"], ["bad", "schlechter Start"]], "good")}<div class="lw-btns">${pbtn("step", "Nächster Schritt", "primary")}${pbtn("run", "Bis zum Ende")}${pbtn("reset", "Zurück auf Start")}</div>`, { wide: true })}
        <div class="card">
          <h3>Von Hand: Daten 0, 2, 6, 10 mit $c_1 = 0$, $c_2 = 2$</h3>
          <table class="len-terms nm-tab"><thead><tr><th>Schritt</th><th>Gruppen</th><th>Zentren</th><th>SSD</th></tr></thead><tbody>
            <tr><td>zuordnen</td><td>{0}, {2, 6, 10}</td><td>0; 2</td><td>$0 + 0 + 16 + 64 = 80$</td></tr>
            <tr><td>mitteln</td><td>{0}, {2, 6, 10}</td><td>0; 6</td><td>$0 + 16 + 0 + 16 = 32$</td></tr>
            <tr><td>zuordnen: die 2 wechselt</td><td>{0, 2}, {6, 10}</td><td>0; 6</td><td>$0 + 4 + 0 + 16 = 20$</td></tr>
            <tr><td>mitteln</td><td>{0, 2}, {6, 10}</td><td>1; 8</td><td>$1 + 1 + 4 + 4 = 10$</td></tr></tbody></table>
          <p>Danach ändert sich nichts mehr. Der Mittelwert ist optimal, weil er die Summe der quadrierten Abstände zu einer festen Gruppe minimiert.</p>
        </div>
        ${gkSelf([
          ["Welche Größen bleiben in den beiden Schritten jeweils fest?", "Beim Zuordnen die Zentren, beim Mitteln die Zuordnung."],
        ])}
        ${nmTraps([
          "<b>Quadrierte</b> Abstände summieren, nicht die Abstände.",
          "Beim Zuordnen alle Punkte mit den alten Zentren prüfen, erst danach mitteln.",
          "$z_i$ ist hier ein Clusterindex, kein Code wie beim Autoencoder.",
          "Gleichstände brauchen eine feste Regel, zum Beispiel den kleinsten Index.",
        ])}`,
      setup: (root) => gkWKm(root),
      check: [
        { q: "Daten 0, 2, 6, 10, Zentren 0 und 2. Welche SSD nach dem Zuordnen?", opts: ["80", "32", "10", "12"], why: "$16 + 64$: 6 und 10 gehören zur 2." },
        { q: "Neues Zentrum der Gruppe {2, 6, 10}?", opts: ["6", "8", "2", "18"], why: "Der Mittelwert." },
        { q: "Was gilt für die SSD während k-Means?", opts: ["Sie steigt in keinem Schritt", "Sie sinkt nur beim Mitteln", "Sie wird immer 0", "Sie kann schwanken"], why: "Beide Schritte sind optimal bei festem Rest." },
        { q: "Wann hört k-Means auf?", opts: ["Wenn sich keine Zuordnung mehr ändert", "Wenn die SSD 0 ist", "Nach $K$ Schritten", "Wenn alle Cluster gleich groß sind"], why: "Dann ändern sich auch die Zentren nicht mehr." },
        { q: "Findet k-Means immer das globale Optimum?", opts: ["Nein, das Ergebnis hängt von den Startzentren ab", "Ja, immer", "Ja, wenn $K$ stimmt", "Ja, weil die SSD konvex ist"], why: "Darum mehrere Starts." },
      ],
    },
    {
      id: "7.5", title: "Startzentren, K und Grenzen", short: "K & Grenzen", about: "k-means++, Ellbogen, Skalierung, welche Formen scheitern",
      html: () => `
        ${nmGist([
          "<b>k-means++</b>: das nächste Startzentrum zufällig ziehen, mit $p(x_i) = \\frac{d(x_i)^2}{\\sum_jd(x_j)^2}$. $d$ ist der Abstand zum nächsten schon gewählten Zentrum. Zusätzlich mehrere Starts, kleinste SSD behalten.",
          "Mehr Zentren verkleinern die erreichbare SSD <b>immer</b>. Der „Ellbogen“ ist nur eine Hilfe bei der Wahl von $K$.",
          "k-Means mag runde, etwa gleich große Gruppen. Schlecht: gekrümmte Formen, ungleiche Breiten, Ausreißer. Jede Zuordnung ist hart.",
        ])}
        ${pw("elbow", pslider("K", "K", 1, 8, 1, 3), { wide: true })}
        <div class="card">
          <h3>Distanz ist eine Modellentscheidung</h3>
          <p>Bei der euklidischen Distanz bestimmt das Merkmal mit den größten Zahlen das Ergebnis: Gewicht in kg überdeckt Größe in m. <b>Standardisieren</b> ($\\frac{x - \\mu}{\\sigma}$ je Merkmal) lässt beide zählen. Ohne Aufgabenziel kann mehr als eine Gruppierung sinnvoll sein. SS 24, 4 gruppiert dieselben Punkte nach $|\\Delta x|$, euklidisch und nach Kosinus-Distanz.</p>
          <h3>Wozu Clustering</h3>
          <p>Ordnen (Kundengruppen, Zelltypen), schnell suchen (Vektordatenbanken vergleichen nur mit den Punkten des nächsten Zentrums), komprimieren (jeden Punkt durch sein Zentrum ersetzen, etwa Farbpaletten).</p>
          <h3>Weiter zu VL 8</h3>
          <p>Das Gauß-Mischmodell ersetzt die harte Zuordnung durch Wahrscheinlichkeiten und lernt zusätzlich Form und Gewicht jeder Gruppe (${gkSee("8.2")}).</p>
        </div>
        ${nmTraps([
          "„Kleinste SSD“ wählt immer das größte $K$. So darf man $K$ nicht bestimmen.",
          "k-means++ verbessert nur den Start. Eine Garantie für das globale Optimum gibt es weiterhin nicht.",
          "Leere Cluster brauchen eine Regel, zum Beispiel neu initialisieren.",
        ])}`,
      setup: (root) => gkWElbow(root),
      check: [
        { q: "Wie wählt k-means++ das nächste Startzentrum?", opts: ["Zufällig, mit Wahrscheinlichkeit proportional zum quadrierten Abstand zum nächsten Zentrum", "Immer den entferntesten Punkt", "Gleichverteilt", "Den Mittelwert aller Punkte"], why: "Entfernte Punkte werden eher gewählt." },
        { q: "Was passiert mit der optimalen SSD, wenn $K$ wächst?", opts: ["Sie sinkt oder bleibt gleich", "Sie steigt", "Sie hat ein Minimum beim richtigen $K$", "Sie bleibt konstant"], why: "Bei $K = N$ ist sie 0." },
        { q: "Zwei ineinanderliegende Ringe. Was macht k-Means mit $K = 2$?", opts: ["Es teilt mit einer Geraden, also falsch", "Es findet die Ringe", "Es bricht ab", "Es wählt $K = 1$"], why: "Die Grenze zwischen zwei Zentren ist immer gerade." },
        { q: "Größe in m und Gewicht in kg. Was hilft?", opts: ["Standardisieren", "Mehr Zentren", "Die Distanz quadrieren", "Größe weglassen"], why: "Sonst bestimmt das Gewicht allein die Gruppen." },
      ],
    },
  ],
});
