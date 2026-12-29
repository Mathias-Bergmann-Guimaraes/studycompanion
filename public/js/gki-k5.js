// GKI chapter 5: Neuronale Netze II (VL 5, 23.11.2026, Benjamin Schäfer) — backpropagation with layer
// errors, one complete learning step of the net from chapter 4, batch gradients and L2, optimisers
// (momentum, RMSProp, Adam, AdamW), initialisation and the training loop.

/* ---------------------------------------------------------------- 5.2 Ein Lernschritt */

function gkWStep(root) {
  const { w, fig, read } = ppW(root, "bstep");
  const st = { s: 0, eta: 0.1, x: "a" };
  const X = { a: [1, 1], b: [1, -1] }, y = 2;
  const names = ["Forward Pass", "Fehler am Ausgang", "Gradienten der Ausgabeschicht", "Fehler der verdeckten Schicht", "Gradienten der ersten Schicht", "Gemeinsames Update", "Neuer Forward Pass"];
  const draw = () => {
    lenOut(w, "eta", nmD(st.eta, 2));
    const x = X[st.x], P = GK_NET0, F = gkForward(P, x, y), B = gkBackward(P, x, y, F), e = st.eta;
    const N = {
      W1: P.W1.map((r, i) => r.map((v, j) => v - e * B.gW1[i][j])), b1: P.b1.map((v, i) => v - e * B.gb1[i]),
      W2: P.W2.map((v, i) => v - e * B.gW2[i]), b2: P.b2 - e * B.gb2,
    };
    const F2 = gkForward(N, x, y), s = st.s;
    const deltas = s === 0 || s > 4 ? null : { d2: B.d2, d1: s >= 3 ? B.d1 : null };
    fig.innerHTML = s >= 5 ? gkNet(N, x, y, F2) : gkNet(P, x, y, F, { deltas, on: s === 1 ? ["out"] : s === 2 ? ["v0", "v1"] : s === 3 ? ["v0", "v1"] : s === 4 ? ["w00", "w01", "w10", "w11"] : [] });
    const T = [
      tx(`z^1 = ${gkV(F.z1)},\\quad h = ${gkV(F.h)},\\quad \\hat y = ${gt(F.yh)},\\quad l = \\tfrac12(${gt(F.yh)} - 2)^2 = ${gt(F.L)}`),
      tx(`\\delta^2 = \\hat y - y = ${gt(F.yh)} - 2 = ${gt(B.d2)}`),
      tx(`\\nabla_{W^2}l = \\delta^2h^\\top = ${gt(B.d2)}\\cdot ${gkM([F.h])} = ${gkM([B.gW2])},\\qquad \\nabla_{b^2}l = \\delta^2 = ${gt(B.gb2)}`),
      tx(`\\delta^1 = (W^2)^\\top\\delta^2\\odot\\mathrm{ReLU}'(z^1) = ${gkV(B.e)}\\odot ${gkV(F.z1.map((z) => +(z > 0)))} = ${gkV(B.d1)}`),
      tx(`\\nabla_{W^1}l = \\delta^1x^\\top = ${gkV(B.d1)}${gkM([x])} = ${gkM(B.gW1)},\\qquad \\nabla_{b^1}l = ${gkV(B.gb1)}`),
      tx(`W^1 \\leftarrow ${gkM(N.W1)},\\ b^1 \\leftarrow ${gkV(N.b1)},\\ W^2 \\leftarrow ${gkM([N.W2])},\\ b^2 \\leftarrow ${gt(N.b2)}`),
      tx(`\\hat y_{\\text{neu}} = ${gt(F2.yh)},\\qquad l:\\ ${gt(F.L)} \\to ${gt(F2.L, 4)}`),
    ];
    const notes = [
      "Alle Zwischenwerte merken: der Rückweg braucht sie.",
      "Bei linearer Ausgabe und halbem quadratischen Loss ist der Startfehler einfach Vorhersage minus Ziel.",
      "Fehler des Zielneurons mal Aktivierung des Eingangs. Das negative Gewicht −1 hat trotzdem einen Gradienten desselben Vorzeichens wie δ².",
      st.x === "b" ? "Das zweite ReLU ist inaktiv ($z^1_2 < 0$), sein Fehler wird 0: Gewichte und Bias dieses Neurons bekommen kein Update." : "Über die ausgehenden Gewichte zurück, dann mit der lokalen Ableitung multiplizieren.",
      "Spalte mal Zeile: die Form ist dieselbe wie die von $W^1$.",
      "Alle neun Parameter gleichzeitig, mit Gradienten vom <b>alten</b> Stand.",
      F2.L < F.L ? "Der Einzelverlust sinkt. Das garantiert nichts für andere Batches oder den Testloss." : "<b class=\"nm-err\">Der Loss ist gestiegen</b>: der Schritt war zu groß.",
    ];
    read.innerHTML = `<p class="small"><b>${s + 1} / 7 · ${names[s]}</b></p>${T[s]}<p class="small">${notes[s]}</p>`;
    $('[data-a="prev"]', w).disabled = s === 0;
    $('[data-a="next"]', w).disabled = s === 6;
  };
  lenWire(w, st, draw);
  $('[data-a="prev"]', w).onclick = () => { st.s--; draw(); };
  $('[data-a="next"]', w).onclick = () => { st.s++; draw(); };
  draw();
}

/* ---------------------------------------------------------------- 5.4 Optimierer */

// Curvatures 1 and 12: the narrow valley of the slides.
const GK_OPT = {
  gd: { name: "GD", col: "var(--muted)", run: () => (g, eta) => g.map((v) => eta * v) },
  mom: { name: "Momentum", col: "var(--nm-approx)", run: () => { let m = [0, 0]; return (g, eta) => { m = m.map((a, i) => 0.9 * a + g[i]); return m.map((v) => eta * v); }; } },
  rms: { name: "RMSProp", col: "var(--c-time)", run: () => { let v = [0, 0]; return (g, eta) => { v = v.map((a, i) => 0.9 * a + 0.1 * g[i] ** 2); return g.map((x, i) => (eta * x) / (Math.sqrt(v[i]) + 1e-8)); }; } },
  adam: { name: "Adam", col: "var(--nm-exact)", run: () => {
    let m = [0, 0], v = [0, 0], t = 0;
    return (g, eta) => {
      t++;
      m = m.map((a, i) => 0.9 * a + 0.1 * g[i]); v = v.map((a, i) => 0.999 * a + 0.001 * g[i] ** 2);
      return m.map((a, i) => (eta * (a / (1 - 0.9 ** t))) / (Math.sqrt(v[i] / (1 - 0.999 ** t)) + 1e-8));
    };
  } },
};
const gkOptRun = (id, eta, T) => {
  const step = GK_OPT[id].run(), path = [[-3, 1]];
  for (let t = 0; t < T; t++) { const [a, b] = path[t], d = step([a, 12 * b], eta); path.push([a - d[0], b - d[1]]); }
  return path;
};
function gkWOpt(root) {
  const { w, fig, read } = ppW(root, "opt");
  const st = { id: "gd", eta: 0.14, T: 25 };
  const L = ([a, b]) => (a * a + 12 * b * b) / 2;
  const P = nmFrame(520, 240, [-3.6, 2], [-1.4, 1.4]);
  const draw = () => {
    lenOut(w, "eta", nmD(st.eta, 2)); lenOut(w, "T", st.T);
    const path = gkOptRun(st.id, st.eta, st.T), O = GK_OPT[st.id];
    const cl = (v) => Math.max(-50, Math.min(50, v));
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 520 240" role="img" aria-label="Weg des Optimierers im schmalen Tal">
      <defs><clipPath id="gkOptClip"><rect x="34" y="12" width="474" height="202"/></clipPath></defs>${P.axes({ xl: "θ₁", yl: "θ₂" })}
      <g clip-path="url(#gkOptClip)">${[0.25, 1, 2.5, 5, 9].map((c) => `<ellipse cx="${P.X(0)}" cy="${P.Y(0)}" rx="${P.X(Math.sqrt(2 * c)) - P.X(0)}" ry="${P.Y(0) - P.Y(Math.sqrt(c / 6))}" class="nm-level"/>`).join("")}
      <polyline points="${path.map(([a, b]) => `${P.X(cl(a)).toFixed(1)},${P.Y(cl(b)).toFixed(1)}`).join(" ")}" fill="none" style="stroke:${O.col}" stroke-width="2"/>
      ${path.map(([a, b]) => `<circle cx="${P.X(cl(a))}" cy="${P.Y(cl(b))}" r="3.5" style="fill:${O.col}"/>`).join("")}</g></svg>`;
    read.innerHTML = `<table class="len-terms nm-tab"><thead><tr><th>Optimierer</th><th>Loss nach ${st.T} Schritten</th></tr></thead><tbody>${Object.entries(GK_OPT).map(([k, o]) => {
      const l = L(gkOptRun(k, st.eta, st.T).at(-1));
      return `<tr class="${k === st.id ? "gk-row-on" : ""}"><td>${o.name}</td><td class="${l > L([-3, 1]) ? "nm-err" : ""}">${l > 1e4 ? "divergiert" : nmSci(l)}</td></tr>`;
    }).join("")}</tbody></table>
      <p class="small">$L = \\frac12(\\theta_1^2 + 12\\,\\theta_2^2)$, Start $(-3, 1)$. GD divergiert ab $\\eta > \\frac{2}{12} \\approx 0{,}17$, weil eine Lernrate für beide Krümmungen reichen muss. Die Rangfolge gilt nur für dieses Beispiel und diese Lernrate.</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 5.5 Early Stopping */

const GK_LC = (() => {
  const rnd = gkRng(5);
  return Array.from({ length: 41 }, (_, e) => ({ tr: 0.12 + 1.5 * Math.exp(-e / 7), va: 0.45 + 1.25 * Math.exp(-e / 5) + 0.00055 * Math.max(0, e - 8) ** 2 + 0.05 * (rnd() - 0.5) }));
})();
function gkWStop(root) {
  const { w, fig, read } = ppW(root, "stop");
  const st = { pat: 3, md: 0 };
  const P = nmFrame(520, 230, [0, 40], [0, 1.8]);
  const draw = () => {
    lenOut(w, "pat", st.pat); lenOut(w, "md", nmD(st.md, 3));
    let best = Infinity, bestE = 0, bad = 0, stop = 40;
    for (let e = 0; e <= 40; e++) {
      if (GK_LC[e].va < best - st.md) { best = GK_LC[e].va; bestE = e; bad = 0; } else if (++bad >= st.pat) { stop = e; break; }
    }
    const line = (k, to, cls) => `<polyline points="${GK_LC.slice(0, to + 1).map((p, e) => `${P.X(e)},${P.Y(p[k])}`).join(" ")}" fill="none" class="curve ${cls}"/>`;
    const glob = GK_LC.reduce((m, p, e) => (p.va < GK_LC[m].va ? e : m), 0);
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 520 230" role="img" aria-label="Lernkurven">
      ${P.axes({ xl: "Epoche", yl: "Loss" })}<g opacity=".25">${line("tr", 40, "nm-approx-c gk-thin")}${line("va", 40, "nm-err-c gk-thin")}</g>
      ${line("tr", stop, "nm-approx-c gk-thin")}${line("va", stop, "nm-err-c gk-thin")}
      <line x1="${P.X(stop)}" y1="12" x2="${P.X(stop)}" y2="204" class="gk-tau"/><text x="${P.X(stop) + (stop > 32 ? -5 : 5)}" y="24" text-anchor="${stop > 32 ? "end" : "start"}" class="tick-t">Stopp nach Epoche ${stop}</text>
      <circle cx="${P.X(bestE)}" cy="${P.Y(best)}" r="7" class="pt nm-piv-pt"/>
      <text x="300" y="60" class="tick-t nm-approx-t">— Training</text><text x="300" y="78" class="tick-t gk-va-t">— Validierung</text></svg>`;
    read.innerHTML = `<div class="lw-vals"><span>bester Checkpoint</span><b class="nm-piv">Epoche ${bestE}</b><span>Validierungsloss</span><b class="nm-err">${nmD(best, 3)}</b></div>
      <p class="small">${bestE === glob ? "Das ist auch der beste Stand der ganzen Kurve." : `Zu ungeduldig: später (Epoche ${glob}) wäre der Validierungsloss mit ${nmD(GK_LC[glob].va, 3)} noch kleiner gewesen.`} Geladen wird der beste Checkpoint, nicht der letzte Stand.</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- Chapter */

GKI_CHAPTERS.push({
  n: 5, vl: "VL 5", lectures: [5], title: "Neuronale Netze II", next: "Generalisierung",
  headline: "<span class=\"accent\">Backpropagation</span>, Optimierer und Training",
  intro: "Dasselbe Netz wie in VL 4, jetzt rückwärts: Schichtfehler, Gradienten, ein vollständiger Lernschritt mit allen neun Parametern. Danach das Drumherum eines echten Trainings, von Mini-Batches über Adam bis zum Early Stopping.",
  sections: [
    {
      id: "5.1", title: "Schichtfehler und Rückwärtsrekursion", short: "Backpropagation", about: "δ, äußeres Produkt, Wᵀδ ⊙ g′, Startfehler, Aufwand",
      html: () => `
        ${nmGist([
          "Der <b>Schichtfehler</b> $\\delta^l = \\frac{\\partial l}{\\partial z^l}$ ist der Gradient nach der <b>Präaktivierung</b>, ein Spaltenvektor mit einem Eintrag je Neuron.",
          "Am Ausgang $\\delta^L = \\hat y - y$ (linear + halber quadratischer Loss) oder $p - y$ (Sigmoid + BCE, Softmax + CE). Dann rückwärts: $\\delta^l = \\big((W^{l+1})^\\top\\delta^{l+1}\\big)\\odot g'(z^l)$.",
          "Gradienten: $\\nabla_{W^l}l = \\delta^l(h^{l-1})^\\top$ (Spalte mal Zeile, Form wie $W^l$) und $\\nabla_{b^l}l = \\delta^l$.",
        ])}
        <div class="card">
          <h3>Der Algorithmus</h3>
          <ol>
            <li><b>Forward Pass</b>: alle $z^l$ und $h^l$ berechnen und speichern.</li>
            <li><b>Start</b>: $\\delta^L$ aus Ausgabe und Loss.</li>
            <li><b>Backward Pass</b>, Schicht für Schicht: erst die Parametergradienten bilden, dann den Fehler weitergeben.</li>
            <li><b>Danach</b> alle Parameter gemeinsam aktualisieren.</li>
          </ol>
          <h3>Mehrere Pfade in Zahlen</h3>
          ${tx(`W^l = \\begin{pmatrix}1&2\\\\-1&3\\end{pmatrix},\\ \\delta^l = \\begin{pmatrix}2\\\\-1\\end{pmatrix}:\\qquad \\frac{\\partial l}{\\partial h^{l-1}} = (W^l)^\\top\\delta^l = \\begin{pmatrix}1\\cdot2 + (-1)(-1)\\\\2\\cdot2 + 3\\cdot(-1)\\end{pmatrix} = \\begin{pmatrix}3\\\\1\\end{pmatrix}`)}
          <p>Jede Zeile von $(W^l)^\\top\\delta^l$ ist die Pfadsumme einer Eingabe. Hinter der Transponierten steckt die Jacobi-Matrix: für $z^l = W^lh^{l-1} + b^l$ ist $\\frac{\\partial z^l}{\\partial h^{l-1}} = W^l$.</p>
          <h3>Warum das effizient ist</h3>
          <p>$\\delta^l$ wird einmal berechnet und dreimal gebraucht: für $\\nabla_{W^l}$, $\\nabla_{b^l}$ und $\\delta^{l-1}$. Forward und Backward zusammen kosten grob <b>drei Forward Passes</b>, unabhängig davon, wie viele Gewichte es gibt. Der Preis ist Speicher für die Aktivierungen. SS 25, 2.1 fragt genau danach.</p>
        </div>
        ${gkSelf([
          ["Das zweite Ausgangsgewicht im Vorlesungsnetz ist negativ ($-1$). Muss sein Gradient deshalb positiv sein?", "Nein. $\\nabla_{W^2}l = \\delta^2h^\\top$ hängt vom Fehler und der Aktivierung ab, nicht vom Vorzeichen des Gewichts. Hier ist er $-2\\cdot1 = -2$."],
          ["Ist Backpropagation ein Modell des Gehirns?", "Zunächst ist es nur ein effizienter Algorithmus, um einen Berechnungsgraphen abzuleiten. Die biologische Inspiration der Netze beweist weder, dass das Gehirn so lernt, noch dass der Algorithmus unbrauchbar wäre."],
        ])}
        ${nmTraps([
          "$\\delta^l$ ist die Ableitung nach $z^l$, nicht nach $W^l$ und nicht nach $h^l$.",
          "Reihenfolge: erst $(W^{l+1})^\\top\\delta^{l+1}$ (Ableitung nach $h^l$), dann elementweise mal $g'(z^l)$.",
          "$\\odot$ ist elementweise, kein Matrixprodukt.",
        ])}`,
      check: [
        { q: "Was ist $\\delta^l$?", opts: ["Der Gradient des Loss nach der Präaktivierung $z^l$", "Der Gradient nach den Gewichten $W^l$", "Die Änderung der Gewichte", "Der Loss der Schicht $l$"], why: "$\\delta^l = \\partial l/\\partial z^l$." },
        { q: "Wie lautet der Gewichtsgradient?", opts: ["$\\delta^l(h^{l-1})^\\top$", "$(h^{l-1})^\\top\\delta^l$", "$(W^l)^\\top\\delta^l$", "$\\delta^l\\odot h^l$"], why: "Äußeres Produkt mit der Form von $W^l$." },
        { q: "$W = \\begin{pmatrix}1&2\\\\-1&3\\end{pmatrix}$, $\\delta = (2, -1)^\\top$. Was ist $W^\\top\\delta$?", opts: ["$(3, 1)^\\top$", "$(0, -5)^\\top$", "$(2, -3)^\\top$", "$(1, 3)^\\top$"], why: "Spaltenweise: $2 + 1$ und $4 - 3$." },
        { q: "Startfehler bei Softmax + Kreuzentropie?", opts: ["$p - y$", "$y - p$", "$p(1 - p)$", "$-\\ln p$"], why: "Wie bei der logistischen Regression: Vorhersage minus Ziel." },
        { q: "Was kosten Forward und Backward zusammen etwa?", opts: ["Drei Forward Passes", "Einen Forward Pass pro Gewicht", "Zwei Forward Passes pro Neuron", "Quadratisch viel in der Zahl der Gewichte"], why: "Fehler und Aktivierungen werden wiederverwendet." },
      ],
    },
    {
      id: "5.2", title: "Ein vollständiger Lernschritt", short: "Lernschritt", about: "neun Gradienten, ein Update, Kontrolle; inaktives ReLU",
      html: () => `
        ${nmGist([
          "Vorwärts, Fehler, Gradienten rückwärts, <b>ein</b> gemeinsames Update vom alten Stand: im Beispiel sinkt der Loss mit $\\eta = 0{,}1$ von 2 auf 0,02.",
          "Ein <b>inaktives ReLU</b> ($z < 0$) blockiert: Fehler 0, also kein Update für seine eingehenden Gewichte und seinen Bias bei diesem Beispiel.",
        ])}
        ${pw("bstep", `${pseg("x", [["a", "x = (1, 1)"], ["b", "x = (1, −1)"]], "a")}${pslider("eta", "Lernrate η", 0.02, 0.6, 0.02, 0.1)}
          <div class="lw-btns">${pbtn("prev", "← Zurück")}${pbtn("next", "Nächster Schritt →", "primary")}</div>`, { wide: true })}
        <div class="card">
          <h3>Das Ergebnis der Vorlesung</h3>
          ${tx(`W^1_{\\text{neu}} = \\begin{pmatrix}1{,}2&0{,}2\\\\-0{,}2&0{,}8\\end{pmatrix},\\ b^1_{\\text{neu}} = \\begin{pmatrix}0{,}2\\\\-0{,}2\\end{pmatrix},\\ W^2_{\\text{neu}} = \\begin{pmatrix}1{,}2&-0{,}8\\end{pmatrix},\\ b^2_{\\text{neu}} = 0{,}2`)}
          ${tx(`z^1_{\\text{neu}} = \\begin{pmatrix}1{,}6\\\\0{,}4\\end{pmatrix},\\quad \\hat y_{\\text{neu}} = 1{,}2\\cdot1{,}6 - 0{,}8\\cdot0{,}4 + 0{,}2 = 1{,}8,\\quad l_{\\text{neu}} = \\tfrac12(1{,}8 - 2)^2 = 0{,}02`)}
          <p class="small">Backpropagation von Hand kam in SS 25, Aufgabe 2 dran. Zum Üben mit neuen Zahlen: „Backpropagation von Hand“ bei den Übungsaufgaben.</p>
        </div>
        ${nmTraps([
          "Nicht zuerst $W^2$ ändern und dann mit dem neuen $W^2$ den Fehler $\\delta^1$ berechnen. Alle Gradienten gehören zum alten Stand.",
          "Update mit Minus: ein negativer Gradient <b>vergrößert</b> den Parameter.",
          "Dass dieser Loss sinkt, garantiert nichts für andere Beispiele.",
        ])}`,
      setup: (root) => gkWStep(root),
      check: [
        { q: "Gewicht $-1$, Gradient $-2$, $\\eta = 0{,}1$. Neues Gewicht?", opts: ["$-0{,}8$", "$-1{,}2$", "$-3$", "$0{,}8$"], why: "$-1 - 0{,}1\\cdot(-2)$." },
        { q: "$\\delta^2 = -2$, $W^2 = (1, -1)$, beide ReLUs aktiv. Was ist $\\delta^1$?", opts: ["$(-2, 2)^\\top$", "$(2, -2)^\\top$", "$(-2, -2)^\\top$", "$(0, 0)^\\top$"], why: "$(W^2)^\\top\\delta^2\\odot(1, 1)^\\top$." },
        { q: "Was passiert mit den eingehenden Gewichten eines Neurons mit $z < 0$ (ReLU)?", opts: ["Ihr Gradient ist null, kein Update bei diesem Beispiel", "Sie werden auf null gesetzt", "Sie ändern sich doppelt so stark", "Sie wechseln das Vorzeichen"], why: "Die lokale Ableitung ist 0." },
        { q: "Mit welchen Parametern berechnet man die neun Gradienten?", opts: ["Alle mit dem alten Stand", "Hinten mit neuen, vorne mit alten", "Alle mit dem neuen Stand", "Mit dem Mittel aus beiden"], why: "Erst alle Gradienten, dann ein Update." },
      ],
    },
    {
      id: "5.3", title: "Mini-Batches, L2 und Gradienten prüfen", short: "Batch & L2", about: "Beispiele als Zeilen, genau einmal mitteln, Weight-Decay-Gradient, Gradient-Check",
      html: () => `
        ${nmGist([
          "Im Batch sind die Beispiele <b>Zeilen</b>: $Z^l = H^{l-1}(W^l)^\\top + \\mathbf 1(b^l)^\\top$, $H^l = g(Z^l)$, $H^0 = X \\in \\R^{B\\times D}$.",
          "<b>Genau einmal mitteln</b>: $\\nabla_{W^l}L = \\frac1B(\\Delta^l)^\\top H^{l-1}$, $\\nabla_{b^l}L = \\frac1B(\\Delta^l)^\\top\\mathbf 1$. Die Fehlerzeilen $\\Delta^l$ bleiben ungemittelt.",
          "Mit <b>L2</b>, $L = L_{\\text{Daten}} + \\frac\\lambda2\\sum_l\\|W^l\\|_F^2$, kommt zum Gewichtsgradienten $\\lambda W^l$ dazu. Biaswerte bleiben unbestraft.",
        ])}
        <div class="card">
          <h3>Tiefe multipliziert</h3>
          <p>Jede Schicht rückwärts bringt einen Faktor $(W^{l+1})^\\top$ und einen Faktor $g'(z^l)$. Allein zehn Sigmoid-Ableitungen geben höchstens $\\left(\\frac14\\right)^{10} \\approx 9{,}54\\cdot10^{-7}$. ReLU hat für positive Eingaben Ableitung 1 und schwächt dort nicht ab: ein Grund für ReLU in tiefen Netzen (SS 25, 2.6).</p>
          <h3>Gradient-Check</h3>
          ${tx(`g^{\\text{FD}}_j = \\frac{L(\\theta + \\varepsilon e_j) - L(\\theta - \\varepsilon e_j)}{2\\varepsilon}`)}
          <p>Zentrale Differenz, zwei Forward Passes <b>pro Parameter</b>. Darum nur zum Testen der eigenen Backpropagation, nie zum Training. Im ReLU-Beispiel mit $\\varepsilon = 10^{-6}$ weichen beide um weniger als $3\\cdot10^{-10}$ ab. Ein starker Test, aber kein Beweis.</p>
        </div>
        ${gkSelf([
          ["Zwei Einzelgradienten $(-2, -2)^\\top$ und $(2, -2)^\\top$, $B = 2$. Welche Routine mittelt genau einmal: $(0, -4)^\\top$, $(0, -2)^\\top$ oder $(0, -1)^\\top$?", "$(0, -2)^\\top$. $(0, -4)^\\top$ ist die Summe, $(0, -1)^\\top$ wurde zweimal gemittelt."],
        ])}
        ${nmTraps([
          "Die Summe statt des Mittels zu nehmen, wirkt wie eine um den Faktor $B$ größere Lernrate.",
          "$\\Delta^l$ hat Beispiele als Zeilen, darum steht im Gradienten $(\\Delta^l)^\\top H^{l-1}$ und nicht $\\Delta^l(H^{l-1})^\\top$.",
        ])}`,
      check: [
        { q: "Einzelgradienten $(-2, -2)^\\top$ und $(2, -2)^\\top$. Der Gradient des mittleren Loss?", opts: ["$(0, -2)^\\top$", "$(0, -4)^\\top$", "$(0, -1)^\\top$", "$(2, 2)^\\top$"], why: "Summe durch $B = 2$, einmal." },
        { q: "Was trägt $\\frac\\lambda2\\|W\\|_F^2$ zum Gewichtsgradienten bei?", opts: ["$\\lambda W$", "$\\frac\\lambda2W$", "$\\lambda\\|W\\|$", "$2\\lambda W^2$"], why: "Der Faktor $\\frac12$ kürzt sich." },
        { q: "Warum trainiert man nicht mit finiten Differenzen?", opts: ["Zwei Forward Passes pro Parameter sind viel zu teuer", "Sie sind immer falsch", "Sie brauchen Labels", "Sie funktionieren nur für ReLU"], why: "Backpropagation braucht einen Rückwärtslauf für alle." },
        { q: "Höchstens wie groß ist das Produkt von zehn Sigmoid-Ableitungen?", opts: ["Etwa $10^{-6}$", "$0{,}25$", "$1$", "$2{,}5$"], why: "$\\left(\\frac14\\right)^{10} \\approx 9{,}5\\cdot10^{-7}$." },
      ],
    },
    {
      id: "5.4", title: "Optimierer: Momentum, RMSProp, Adam", short: "Optimierer", about: "Richtung sammeln, pro Koordinate skalieren, Bias-Korrektur, AdamW",
      html: () => `
        ${nmGist([
          "<b>Momentum</b> sammelt eine Richtung: $m_t = \\beta m_{t-1} + g_t$, $\\theta_{t+1} = \\theta_t - \\eta m_t$. Gleiche Vorzeichen verstärken sich, wechselnde heben sich teilweise auf.",
          "<b>RMSProp</b> skaliert jede Koordinate: $v_t = \\rho v_{t-1} + (1 - \\rho)g_t^2$, $\\theta_{t+1} = \\theta_t - \\eta\\frac{g_t}{\\sqrt{v_t} + \\varepsilon}$.",
          "<b>Adam</b> kombiniert beides und korrigiert den Start bei null. <b>AdamW</b> zieht den Gewichtszerfall getrennt ab.",
        ])}
        ${pw("opt", `${pseg("id", Object.entries(GK_OPT).map(([k, v]) => [k, v.name]), "gd")}${pslider("eta", "Lernrate η", 0.01, 0.4, 0.01, 0.14)}${pslider("T", "Schritte", 1, 80, 1, 25)}`, { wide: true })}
        <div class="card">
          <h3>Adam</h3>
          ${tx(`m_t = \\beta_1m_{t-1} + (1 - \\beta_1)g_t,\\qquad v_t = \\beta_2v_{t-1} + (1 - \\beta_2)g_t^2`)}
          ${tx(`\\hat m_t = \\frac{m_t}{1 - \\beta_1^t},\\quad \\hat v_t = \\frac{v_t}{1 - \\beta_2^t},\\qquad \\theta_{t+1} = \\theta_t - \\eta\\,\\frac{\\hat m_t}{\\sqrt{\\hat v_t} + \\varepsilon}`)}
          <p>$m$ mittelt Gradienten (Richtung), $v$ ihre Quadrate (Größe pro Koordinate). Weil $m_0 = v_0 = 0$, sind beide am Anfang zu klein; die <b>Bias-Korrektur</b> gleicht das aus. Für $t = 1$ ist $\\hat m_1 = g_1$ und $\\hat v_1 = g_1^2$: der erste Schritt hat pro Koordinate etwa die Länge $\\eta$, egal wie groß der Gradient ist.</p>
          <h3>Adam mit L2 ist nicht AdamW</h3>
          ${tx(`\\text{Adam + L2: } g_t = \\nabla L_{\\text{Daten}} + \\lambda\\theta_t\\qquad\\qquad \\text{AdamW: } \\theta_{t+1} = (1 - \\eta\\lambda)\\theta_t - \\eta\\,\\frac{\\hat m_t}{\\sqrt{\\hat v_t} + \\varepsilon}`)}
          <p>Bei Adam + L2 läuft die Strafe durch die Skalierung mit $\\sqrt{\\hat v}$ und wirkt je Koordinate verschieden. AdamW schrumpft alle Gewichte um denselben Faktor. Biaswerte sind ausgenommen.</p>
        </div>
        ${nmTraps([
          "Momentum in dieser Vorlesung ohne $(1 - \\beta)$ vor dem Gradienten, bei Adam steht es davor.",
          "$g_t^2$, Wurzel und Bruch sind <b>elementweise</b>.",
          "Backpropagation liefert $g_t$. Der Optimierer entscheidet nur, was man damit macht.",
        ])}`,
      setup: (root) => gkWOpt(root),
      check: [
        { q: "Momentum mit $\\beta = 0{,}9$, $m_0 = 0$, $g_1 = 1$, $g_2 = 1$. Was ist $m_2$?", opts: ["$1{,}9$", "$2$", "$0{,}19$", "$1$"], why: "$0{,}9\\cdot1 + 1$." },
        { q: "Was macht RMSProp?", opts: ["Teilt den Gradienten je Koordinate durch die Wurzel des mittleren Gradientenquadrats", "Addiert den Gewichtszerfall", "Mittelt Modelle", "Verdoppelt die Batchgröße"], why: "Steile Koordinaten bekommen kleinere Schritte." },
        { q: "Wozu die Bias-Korrektur in Adam?", opts: ["$m$ und $v$ starten bei 0 und wären am Anfang zu klein", "Sie entfernt den Bias-Parameter $b$", "Sie senkt die statistische Verzerrung des Modells", "Sie verhindert Division durch null"], why: "Dafür ist $\\varepsilon$ da; die Korrektur teilt durch $1 - \\beta^t$." },
        { q: "Was ist der Unterschied von AdamW zu Adam mit L2?", opts: ["Der Zerfall wird getrennt vom adaptiven Schritt abgezogen", "AdamW hat kein Momentum", "AdamW bestraft den Betrag statt des Quadrats", "Es gibt keinen"], why: "Faktor $(1 - \\eta\\lambda)$ direkt auf die Gewichte." },
        { q: "Warum läuft einfacher GD im schmalen Tal im Zickzack?", opts: ["Die Krümmungen sind verschieden, eine Lernrate passt nicht für beide", "Der Gradient ist falsch", "Die Batches sind zu groß", "Es gibt kein Minimum"], why: "In der steilen Richtung schießt er über, in der flachen kriecht er." },
      ],
    },
    {
      id: "5.5", title: "Initialisieren und trainieren", short: "Training", about: "Symmetrie, Xavier/He, Epoche und Update, Lernratenplan, PyTorch, Early Stopping",
      html: () => `
        ${nmGist([
          "Gewichte <b>zufällig und verschieden</b> initialisieren: identische Neuronen bekommen identische Updates und bleiben gleich. Xavier (annähernd linear): $\\mathrm{Var}[W_{ij}] = \\frac{2}{n_{\\text{in}} + n_{\\text{out}}}$; He (ReLU): $\\frac{2}{n_{\\text{in}}}$. Der Bias darf 0 sein.",
          "<b>Epoche</b> = einmal alle Beispiele. <b>Update</b> = eine Parameteränderung. $N = 1000$, $B = 100$: 10 Updates pro Epoche.",
          "<b>Early Stopping</b>: den besten Validierungsstand als Checkpoint kopieren, nach <code>patience</code> erfolglosen Epochen abbrechen und den Checkpoint laden.",
        ])}
        ${pw("stop", `${pslider("pat", "patience", 1, 12, 1, 3)}${pslider("md", "min_delta", 0, 0.1, 0.005, 0)}`, { wide: true })}
        <div class="card">
          <h3>Der Trainingsloop</h3>
          ${pycode(`
            model.train()
            for x, y in train_loader:
                optimizer.zero_grad()                           # Gradientenspeicher leeren
                pred = model(x)                                 # Forward, Form [B, d_out]
                loss = 0.5 * ((pred - y)**2).sum(dim=1).mean()  # Merkmale summieren, Beispiele mitteln
                loss.backward()                                 # Gradienten berechnen
                optimizer.step()                                # Parameter ändern
          `, { note: "Code lesen ist ab WS 26/27 Teil der Klausur." })}
          <p><code>loss.backward()</code> <b>addiert</b> auf den gespeicherten Gradienten. Ohne <code>zero_grad()</code> stünde nach Gradienten 2 und −1 im Speicher 1 statt −1.</p>
          <h3>Validieren heißt messen</h3>
          <p>Auswertemodus (<code>model.eval()</code>), ohne Gradientenspeicherung, ohne Update. Steigt der Validierungsloss, während der Trainingsloss sinkt, spricht das für Überanpassung.</p>
          <h3>Lernrate und Batchgröße</h3>
          <p>Ein <b>Lernratenplan</b> senkt $\\eta$ im Training, zum Beispiel auf $\\frac{\\eta_0}{10}$ ab Update $t_0$. Größere Batches nutzen die Hardware besser und brauchen mehr Speicher, kleinere schwanken stärker. Beides gemeinsam prüfen.</p>
        </div>
        ${gkSelf([
          ["Zwei verborgene Neuronen mit gleichen eingehenden Gewichten, gleichem Bias und gleichen ausgehenden Gewichten. Werden sie durch längeres (deterministisches) Training verschieden?", "Nein. Gleiche Aktivierung und gleiches Fehlersignal geben gleiche Updates. Erst verschiedene Startgewichte brechen die Symmetrie."],
        ])}
        ${nmTraps([
          "Umschaltpunkte eines Lernratenplans in Epochen oder in Updates? Die Einheit muss zum Zähler passen.",
          "Am Ende den <b>besten</b> Checkpoint laden, nicht den letzten Stand. Und eine echte Kopie speichern (<code>deepcopy</code>).",
          "Alle Gewichte 0 ist der häufigste Symmetriefehler. Beim Bias ist 0 in Ordnung.",
        ])}`,
      setup: (root) => gkWStop(root),
      check: [
        { q: "$N = 1000$, $B = 100$, 5 Epochen. Wie viele Updates?", opts: ["50", "10", "500", "5"], why: "10 pro Epoche." },
        { q: "Warum dürfen nicht alle Gewichte gleich starten?", opts: ["Gleiche Neuronen bekommen gleiche Updates und lernen dasselbe", "Der Loss wäre unendlich", "Der Forward Pass ginge nicht", "Adam braucht Zufall"], why: "Zufall bricht die Symmetrie." },
        { q: "Welche Varianz schlägt He für ReLU vor?", opts: ["$\\frac{2}{n_{\\text{in}}}$", "$\\frac{1}{n_{\\text{in}} + n_{\\text{out}}}$", "$2n_{\\text{in}}$", "$1$"], why: "Xavier: $\\frac{2}{n_{\\text{in}} + n_{\\text{out}}}$." },
        { q: "Was passiert ohne <code>optimizer.zero_grad()</code>?", opts: ["Die Gradienten der Batches summieren sich auf", "Die Gewichte werden null", "Der Forward Pass schlägt fehl", "Nichts"], why: "<code>backward()</code> addiert zum Speicher." },
        { q: "Welchen Zustand verwendet man nach Early Stopping?", opts: ["Den Checkpoint mit dem besten Validierungsloss", "Den letzten Stand", "Den mit dem kleinsten Trainingsloss", "Den mit dem besten Testloss"], why: "Der Test bleibt bei der Auswahl außen vor." },
      ],
    },
  ],
});
