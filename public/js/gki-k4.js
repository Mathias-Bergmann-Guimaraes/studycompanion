// GKI chapter 4: Neuronale Netze I (VL 4, 16.11.2026, Benjamin Schäfer) — from the neuron to the
// MLP, activations and outputs, the forward pass of the lecture's 2-2-1 net, XOR and learned
// features, the chain rule on the computation graph.
// gkNet (the drawn 2-2-1 net) and gkM (a TeX matrix of numbers) are used by chapter 5 too.

const gkM = (rows, d = 3) => tmx(rows.map((r) => r.map((v) => gt(v, d))));
const gkV = (xs, d = 3) => gkM(xs.map((x) => [x]), d);
const gkRelu = (z) => Math.max(0, z);

// The lecture's regression net: two inputs, two ReLU neurons, one linear output.
const GK_NET0 = { W1: [[1, 0], [0, 1]], b1: [0, 0], W2: [1, -1], b2: 0 };
function gkForward(P, x, y) {
  const z1 = P.W1.map((r, i) => r[0] * x[0] + r[1] * x[1] + P.b1[i]);
  const h = z1.map(gkRelu);
  const yh = P.W2[0] * h[0] + P.W2[1] * h[1] + P.b2;
  return { z1, h, yh, L: (yh - y) ** 2 / 2 };
}
function gkBackward(P, x, y, F = gkForward(P, x, y)) {
  const d2 = F.yh - y;
  const e = P.W2.map((w) => w * d2);
  const d1 = e.map((v, i) => (F.z1[i] > 0 ? v : 0));
  return { d2, e, d1, gW2: F.h.map((h) => d2 * h), gb2: d2, gW1: d1.map((d) => x.map((v) => d * v)), gb1: d1 };
}
// The net as a drawing. `on`: keys of highlighted edges (w00, w01, w10, w11, v0, v1, out);
// `deltas`: errors written under the neurons.
function gkNet(P, x, y, F, { on = [], deltas = null } = {}) {
  const I = [[56, 56], [56, 176]], H = [[236, 56], [236, 176]], O = [390, 116], T = [490, 116];
  const r = 25;
  const edge = (a, b, w, key, at) => {
    const X = a[0] + at * (b[0] - a[0]), Y = a[1] + at * (b[1] - a[1]);
    return `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" class="gk-edge ${on.includes(key) ? "on" : "thin"}"/>
      <rect x="${X - 19}" y="${Y - 10}" width="38" height="20" rx="6" class="gk-elab"/><text x="${X}" y="${Y + 4}" text-anchor="middle" class="gk-elab-t">${nmD(w, 2)}</text>`;
  };
  const node = ([cx, cy], v, name, cls = "") => `<circle cx="${cx}" cy="${cy}" r="${r}" class="gk-node ${cls}"/><text x="${cx}" y="${cy + 5}" text-anchor="middle" class="gk-node-t">${nmD(v, 2)}</text>
    <text x="${cx}" y="${cy - r - 7}" text-anchor="middle" class="tick-t">${name}</text>`;
  const delta = ([cx, cy], d, name) => `<text x="${cx}" y="${cy + r + 17}" text-anchor="middle" class="gk-delta">${name} = ${nmD(d, 2)}</text>`;
  return `<svg class="lw-svg" viewBox="0 0 540 232" role="img" aria-label="Netz mit zwei Eingaben, zwei ReLU-Neuronen und einem Ausgang">
    ${edge(I[0], H[0], P.W1[0][0], "w00", 0.5)}${edge(I[1], H[0], P.W1[0][1], "w01", 0.3)}${edge(I[0], H[1], P.W1[1][0], "w10", 0.3)}${edge(I[1], H[1], P.W1[1][1], "w11", 0.5)}
    ${edge(H[0], O, P.W2[0], "v0", 0.5)}${edge(H[1], O, P.W2[1], "v1", 0.5)}
    <line x1="${O[0]}" y1="${O[1]}" x2="${T[0]}" y2="${T[1]}" class="gk-edge ${on.includes("out") ? "on" : "thin"}"/>
    ${node(I[0], x[0], "x₁")}${node(I[1], x[1], "x₂")}
    ${H.map((p, i) => node(p, F.h[i], `h${"₁₂"[i]} = ReLU(${nmD(F.z1[i], 2)})`, F.z1[i] > 0 ? "gk-act-on" : "gk-act-off")).join("")}
    ${node(O, F.yh, "ŷ (linear)", "gk-pred")}
    <rect x="${T[0] - 26}" y="${T[1] - 22}" width="62" height="44" rx="10" class="gk-lossbox"/><text x="${T[0] + 5}" y="${T[1] + 5}" text-anchor="middle" class="gk-node-t">${nmD(F.L, 2)}</text>
    <text x="${T[0] + 5}" y="${T[1] - 30}" text-anchor="middle" class="tick-t">Loss, y = ${nmD(y, 2)}</text>
    ${deltas ? (deltas.d2 !== undefined ? delta(O, deltas.d2, "δ²") : "") + (deltas.d1 ? H.map((p, i) => delta(p, deltas.d1[i], `δ¹${"₁₂"[i]}`)).join("") : "") : ""}
  </svg>`;
}

/* ---------------------------------------------------------------- 4.1 Schichten und Parameter */

function gkWArch(root) {
  const { w, fig, read } = ppW(root, "arch");
  const st = { d: 5, n1: 3, n2: 0, k: 2 };
  const draw = () => {
    lenOut(w, "d", st.d); lenOut(w, "n1", st.n1); lenOut(w, "n2", st.n2 || "keine"); lenOut(w, "k", st.k);
    const L = [st.d, st.n1, ...(st.n2 ? [st.n2] : []), st.k];
    const X = (l) => 50 + (l * 420) / (L.length - 1), Y = (n, i) => 118 + (i - (n - 1) / 2) * 30;
    let edges = "", nodes = "";
    L.forEach((n, l) => {
      for (let i = 0; i < n; i++) {
        if (l) for (let j = 0; j < L[l - 1]; j++) edges += `<line x1="${X(l - 1)}" y1="${Y(L[l - 1], j)}" x2="${X(l)}" y2="${Y(n, i)}" class="gk-edge thin"/>`;
        nodes += `<circle cx="${X(l)}" cy="${Y(n, i)}" r="10" class="gk-node ${l === 0 ? "" : l === L.length - 1 ? "gk-pred" : "gk-act-on"}"/>`;
      }
      nodes += `<text x="${X(l)}" y="228" text-anchor="middle" class="tick-t">${l === 0 ? "Eingabe" : l === L.length - 1 ? "Ausgabe" : `verdeckt ${l}`} · ${n}</text>`;
    });
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 520 236" role="img" aria-label="Architektur">${edges}${nodes}</svg>`;
    const rows = L.slice(1).map((n, i) => [i + 1, n, L[i], n * L[i], n]);
    const W = rows.reduce((s, r) => s + r[3], 0), B = rows.reduce((s, r) => s + r[4], 0);
    read.innerHTML = `<table class="len-terms nm-tab"><thead><tr><th>Schicht</th><th>Form von W</th><th>Gewichte</th><th>Bias</th></tr></thead><tbody>
      ${rows.map(([l, a, b, ww, bb]) => `<tr><td>${l}</td><td>${a} × ${b}</td><td>${ww}</td><td>${bb}</td></tr>`).join("")}
      <tr><td><b>Summe</b></td><td></td><td><b>${W}</b></td><td><b>${B}</b></td></tr></tbody></table>
      <p class="small">Zusammen <b>${W + B} Parameter</b>, Tiefe ${L.length - 1} (Eingaben zählen nicht als parametrierte Schicht). Jedes Zielneuron hat ein Gewicht pro Eingabe und einen Bias.</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 4.2 Aktivierungen */

const GK_ACTF = {
  sig: { name: "Sigmoid", f: gkSig, d: (z) => gkSig(z) * (1 - gkSig(z)), note: "Ableitung höchstens ¼, bei großen Beträgen fast 0 (Sättigung)." },
  relu: { name: "ReLU", f: gkRelu, d: (z) => (z > 0 ? 1 : 0), note: "Für z > 0 ist die Ableitung 1: das Signal wird nicht abgeschwächt. Für z < 0 ist sie 0: der Pfad ist gesperrt. Bei z = 0 nicht differenzierbar." },
  tanh: { name: "tanh", f: Math.tanh, d: (z) => 1 - Math.tanh(z) ** 2, note: "Um 0 zentriert, Ableitung höchstens 1, sättigt ebenfalls bei großen Beträgen." },
};
function gkWAct(root) {
  const { w, fig, read } = ppW(root, "act");
  const st = { fn: "sig", z: 1, n: 3 };
  const P = nmFrame(520, 230, [-5, 5], [-1.2, 2.2]);
  const draw = () => {
    lenOut(w, "z", nmD(st.z, 1)); lenOut(w, "n", st.n);
    const A = GK_ACTF[st.fn], v = A.f(st.z), d = A.d(st.z);
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 520 230" role="img" aria-label="${A.name} und Ableitung">
      ${P.axes({ xl: "z", yt: [-1, 0, 1, 2] })}
      <path d="${P.path(A.f, 400)}" class="curve nm-approx-c"/>
      ${st.fn === "relu" ? `<line x1="${P.X(-5)}" y1="${P.Y(0)}" x2="${P.X(0)}" y2="${P.Y(0)}" class="gk-dline"/><line x1="${P.X(0)}" y1="${P.Y(1)}" x2="${P.X(5)}" y2="${P.Y(1)}" class="gk-dline"/>` : `<path d="${P.path(A.d, 400)}" class="gk-dline"/>`}
      <line x1="${P.X(st.z)}" y1="12" x2="${P.X(st.z)}" y2="204" class="guide"/>
      ${v <= 2.2 ? `<circle cx="${P.X(st.z)}" cy="${P.Y(v)}" r="6" class="pt nm-approx-pt"/>` : ""}<circle cx="${P.X(st.z)}" cy="${P.Y(d)}" r="6" class="pt nm-piv-pt"/>
      <text x="44" y="24" class="tick-t nm-approx-t">— ${A.name}(z)</text><text x="44" y="42" class="tick-t" style="fill:var(--nm-piv)">- - Ableitung</text></svg>`;
    read.innerHTML = `<div class="lw-vals"><span>Aktivierung</span><b class="nm-approx">${nmD(v, 4)}</b><span>lokale Ableitung</span><b class="nm-piv">${nmD(d, 4)}</b>
      <span>${st.n} solche Faktoren hintereinander</span><b class="nm-piv">${nmSci(d ** st.n)}</b></div><p class="small">${A.note}</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 4.3 Forward Pass */

function gkWFwd(root) {
  const { w, fig, read } = ppW(root, "fwd");
  const st = { x1: 1, x2: 1, y: 2 };
  const draw = () => {
    ["x1", "x2", "y"].forEach((k) => lenOut(w, k, nmD(st[k], 1)));
    const x = [st.x1, st.x2], F = gkForward(GK_NET0, x, st.y);
    fig.innerHTML = gkNet(GK_NET0, x, st.y, F);
    read.innerHTML = `${tx(`z^{1} = W^{1}x + b^{1} = ${gkV(F.z1)},\\quad h = \\mathrm{ReLU}(z^{1}) = ${gkV(F.h)}`)}
      ${tx(`\\hat y = 1\\cdot ${gt(F.h[0])} - 1\\cdot ${gt(F.h[1])} + 0 = ${gt(F.yh)},\\qquad l = \\tfrac12(${gt(F.yh)} - ${st.y < 0 ? `(${gt(st.y)})` : gt(st.y)})^2 = ${gt(F.L)}`)}
      <p class="small">Das Ziel y verschieben ändert nur den Loss, nie ŷ. ${F.yh < 0 ? "<b>ŷ ist negativ</b>, weil h₂ mit Gewicht −1 überwiegt." : "Erhöhe x₂ auf 2, um eine negative Vorhersage zu bekommen."}</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 4.4 XOR */

function gkWXor(root) {
  const { w, fig, read } = ppW(root, "xor");
  const st = { p: 3 };
  const pts = [[0, 0], [0, 1], [1, 0], [1, 1]];
  const step = (z) => +(z >= 0);
  const draw = () => {
    const A = nmFrame(250, 230, [-0.4, 1.7], [-0.4, 1.7], { l: 26, r: 8, t: 22, b: 24 });
    const [a, b] = pts[st.p], z1 = a + b - 0.5, z2 = a + b - 1.5, h1 = step(z1), h2 = step(z2), z = h1 - h2 - 0.5;
    const line = (x1, y1, x2, y2, cls) => `<line x1="${A.X(x1)}" y1="${A.Y(y1)}" x2="${A.X(x2)}" y2="${A.Y(y2)}" class="${cls}"/>`;
    fig.innerHTML = `<div class="gk-pair"><svg class="lw-svg" viewBox="0 0 250 230" role="img" aria-label="Eingaberaum">
        <text x="26" y="14" class="tick-t">Eingaberaum (x₁, x₂)</text>${A.axes({ xt: [0, 1], yt: [0, 1] })}
        ${line(-0.4, 0.9, 0.9, -0.4, "gk-bline")}${line(-0.2, 1.7, 1.7, -0.2, "gk-bline")}
        <text x="${A.X(-0.32)}" y="${A.Y(0.98)}" class="tick-t">OR</text><text x="${A.X(1.24)}" y="${A.Y(0.44)}" class="tick-t">AND</text>
        ${pts.map(([p, q], i) => gkDot(A.X(p), A.Y(q), p ^ q, i === st.p ? "gk-sel gk-pick" : "")).join("")}</svg>
      <svg class="lw-svg" viewBox="0 0 250 230" role="img" aria-label="Merkmalsraum">
        <text x="26" y="14" class="tick-t">Merkmalsraum (h₁, h₂)</text>${A.axes({ xt: [0, 1], yt: [0, 1] })}
        ${line(0.1, -0.4, 1.7, 1.2, "gk-bline")}<text x="${A.X(0.98)}" y="${A.Y(0.24)}" class="tick-t">h₁ − h₂ = 0,5</text>
        ${[[0, 0, 0], [1, 0, 1], [1, 1, 0]].map(([p, q, c]) => gkDot(A.X(p), A.Y(q), c, p === h1 && q === h2 ? "gk-sel gk-pick" : "")).join("")}</svg></div>`;
    read.innerHTML = `${tx(`z^1 = \\begin{pmatrix}${a} + ${b} - 0{,}5\\\\${a} + ${b} - 1{,}5\\end{pmatrix} = ${gkV([z1, z2])}\\ \\Rightarrow\\ h = ${gkV([h1, h2])}`)}
      ${tx(`z^2 = ${h1} - ${h2} - 0{,}5 = ${gt(z)}\\ \\Rightarrow\\ p = \\mathrm{step}(z^2) = ${step(z)}`)}
      <table class="len-terms nm-tab"><thead><tr><th>x₁</th><th>x₂</th><th>OR</th><th>AND</th><th>XOR</th></tr></thead><tbody>${pts.map(([p, q], i) =>
        `<tr class="${i === st.p ? "gk-row-on" : ""}"><td>${p}</td><td>${q}</td><td>${p | q}</td><td>${p & q}</td><td><b>${p ^ q}</b></td></tr>`).join("")}</tbody></table>
      <p class="small">(0, 1) und (1, 0) landen im Merkmalsraum auf demselben Punkt (1, 0). Dort trennt eine Gerade.</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 4.5 Kettenregel */

function gkWChain(root) {
  const { w, fig, read } = ppW(root, "chain");
  const st = { k: "w00" };
  const x = [1, 1], y = 2, P = GK_NET0;
  const draw = () => {
    const F = gkForward(P, x, y), d = F.yh - y;
    const out = st.k[0] === "v", i = +st.k[1], j = +st.k[2];
    fig.innerHTML = gkNet(P, x, y, F, { on: out ? [st.k, "out"] : [st.k, "v" + i, "out"] });
    const h = `h_{${i + 1}}`, wn = `W^1_{${i + 1}${j + 1}}`;
    read.innerHTML = out
      ? `${tx(`\\frac{\\partial l}{\\partial W^2_{1${i + 1}}} = \\underbrace{\\frac{\\partial l}{\\partial\\hat y}}_{\\hat y - y}\\cdot\\underbrace{\\frac{\\partial\\hat y}{\\partial W^2_{1${i + 1}}}}_{${h}} = ${gt(d)}\\cdot ${gt(F.h[i])} = ${gt(d * F.h[i])}`)}`
      : `${tx(`\\frac{\\partial l}{\\partial ${wn}} = \\frac{\\partial l}{\\partial\\hat y}\\cdot\\frac{\\partial\\hat y}{\\partial ${h}}\\cdot\\frac{\\partial ${h}}{\\partial z^1_{${i + 1}}}\\cdot\\frac{\\partial z^1_{${i + 1}}}{\\partial ${wn}} = ${gt(d)}\\cdot ${P.W2[i] < 0 ? `(${gt(P.W2[i])})` : gt(P.W2[i])}\\cdot 1\\cdot ${gt(x[j])} = ${gt(d * P.W2[i] * x[j])}`)}`;
    read.innerHTML += `<p class="small">${out ? "Zwei Faktoren: Ableitung des Loss und der Wert, der am Gewicht anliegt." : "Vier Faktoren entlang des goldenen Pfads: Lossableitung, Ausgangsgewicht, ReLU-Steigung, Eingabewert."} Das ist nur eine Ableitung, noch kein Update.</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- Chapter */

GKI_CHAPTERS.push({
  n: 4, vl: "VL 4", lectures: [4], title: "Neuronale Netze I", next: "Neuronale Netze II",
  headline: "Neuronale Netze: <span class=\"accent\">Forward Pass</span> und gelernte Merkmale",
  intro: "Bisher war die Merkmalsabbildung φ von Hand gewählt. Ein MLP lernt sie mit: Schichten aus affiner Abbildung und Nichtlinearität, am Ende die bekannte Regression oder Klassifikation. Hier: aufbauen, Parameter zählen, vorwärts rechnen und verstehen, woher das Lernsignal kommt.",
  sections: [
    {
      id: "4.1", title: "Vom Neuron zum MLP", short: "Neuron & MLP", about: "affin + Aktivierung, Schichten, Dimensionen, Parameter zählen, Breite und Tiefe",
      html: () => `
        ${nmGist([
          "Ein <b>Neuron</b> rechnet erst affin, $z = w^\\top x + b$ (<b>Präaktivierung</b>), dann nichtlinear, $h = g(z)$ (<b>Aktivierung</b>). Das <b>Rosenblatt-Perzeptron</b> nimmt als $g$ eine Stufenfunktion, die logistische Regression die Sigmoid: gleicher Score, andere Ausgabewerte.",
          "Eine <b>dichte Schicht</b>: $z^l = W^l h^{l-1} + b^l$, $h^l = g(z^l)$ mit $h^0 = x$. $W^l \\in \\R^{n_l\\times n_{l-1}}$: <b>Zeilen = Zielneuronen, Spalten = Eingaben</b>. $W^l_{ij}$ verbindet Eingang $j$ mit Zielneuron $i$.",
          "Parameter pro Schicht: $n_l\\cdot n_{l-1}$ Gewichte $+\\ n_l$ Biaswerte. <b>Breite</b> = Neuronen je Schicht, <b>Tiefe</b> = Zahl der parametrierten Schichten.",
        ])}
        ${pw("arch", `${pslider("d", "Eingaben", 1, 6, 1, 5)}${pslider("n1", "verdeckt 1", 1, 6, 1, 3)}${pslider("n2", "verdeckt 2", 0, 6, 1, 0)}${pslider("k", "Ausgaben", 1, 4, 1, 2)}`, { wide: true })}
        <div class="card">
          <h3>Das MLP: gelernte Merkmale plus bekannte Ausgabe</h3>
          ${tx(`h = g\\big(W^1x + b^1\\big),\\qquad p = \\sigma\\big(W^2h + b^2\\big)`)}
          <p>Das ist die logistische Regression (${gkSee("3.4")}) auf der <b>gelernten Darstellung</b> $h$ statt auf einem festen $\\phi(x)$. Darstellung und Ausgabe werden gemeinsam gelernt. Vorwärtsgerichtet (feed-forward) heißt: der Graph ist gerichtet und hat keine Kreise.</p>
          <h3>Ohne Nichtlinearität bringt Breite nichts</h3>
          ${tx(`z = W^2(W^1x + b^1) + b^2 = \\underbrace{W^2W^1}_{\\text{eine Matrix}}x + \\underbrace{W^2b^1 + b^2}_{\\text{ein Bias}}`)}
          <p>Eine Verkettung affiner Abbildungen ist wieder affin. So ein Netz trennt die Kreispunkte nicht, egal wie breit es ist. Eine Sigmoid am Ausgang krümmt die Entscheidungsgrenze auch nicht.</p>
        </div>
        ${gkSelf([
          ["Welche Form hat $W$ für 5 Eingaben und 3 Ausgaben?", "$3\\times5$: eine Zeile pro Zielneuron."],
          ["Wie viele Gewichte und Biaswerte hat ein 5–3–2-Netz?", "$5\\cdot3 + 3\\cdot2 = 21$ Gewichte und $3 + 2 = 5$ Biaswerte, zusammen 26."],
          ["Ein Netz mit $g(z) = z$ in der verdeckten Schicht und Sigmoid am Ausgang: Kann es die Kreispunkte mit mehr Neuronen trennen?", "Nein. Der Score bleibt affin in $x$, die Grenze also eine Gerade."],
        ])}
        ${nmTraps([
          "Die Form ist (Ziel × Quelle), nicht (Quelle × Ziel).",
          "Bias nicht vergessen: einer pro Zielneuron, keiner für die Eingabeschicht.",
          "„Bias“ heißt hier der Parameter $b$, nicht die statistische Verzerrung aus Kapitel 6.",
        ])}`,
      setup: (root) => gkWArch(root),
      check: [
        { q: "Welche Form hat die Gewichtsmatrix einer Schicht mit 5 Eingaben und 3 Neuronen?", opts: ["$3\\times5$", "$5\\times3$", "$3\\times3$", "$5\\times5$"], why: "Zeilen sind Zielneuronen, Spalten Eingaben." },
        { q: "Wie viele Parameter (mit Bias) hat ein 5–3–2-Netz?", opts: ["26", "21", "25", "30"], why: "$(5 + 1)\\cdot3 + (3 + 1)\\cdot2 = 18 + 8$." },
        { q: "Was kann ein MLP mit $g(z) = z$ in allen verdeckten Schichten darstellen?", opts: ["Nur affine Abbildungen", "Jede stetige Funktion", "XOR, aber keinen Kreis", "Mehr, je breiter es ist"], why: "Die Verkettung affiner Abbildungen ist affin." },
        { q: "Was verbindet $W^l_{21}$?", opts: ["Den ersten Eingang mit dem zweiten Zielneuron", "Den zweiten Eingang mit dem ersten Zielneuron", "Schicht 2 mit Schicht 1", "Den Bias mit Neuron 2"], why: "Erst die Zeile (Ziel), dann die Spalte (Eingang)." },
        { q: "Worin unterscheiden sich Perzeptron und logistische Regression?", opts: ["Stufenfunktion statt Sigmoid auf demselben affinen Score", "Das Perzeptron hat keinen Bias", "Die logistische Regression hat eine verdeckte Schicht", "Sie entscheiden bei Schwelle 0,5 verschieden"], why: "Bei Schwelle 0,5 geben beide dieselbe Klasse aus." },
      ],
    },
    {
      id: "4.2", title: "Aktivierungen und Ausgaben", short: "Aktivierungen", about: "Sigmoid, ReLU, tanh, Sättigung, Ausgabe und Loss je Aufgabe, stabile Softmax",
      html: () => `
        ${nmGist([
          "<b>Sigmoid</b>: Werte in $(0, 1)$, Ableitung $\\sigma(1 - \\sigma) \\le \\frac14$. <b>tanh</b>: Werte in $(-1, 1)$, Ableitung $1 - \\tanh^2 z$. <b>ReLU</b>: $\\max(0, z)$, Ableitung 1 für $z > 0$ und 0 für $z < 0$.",
          "<b>Sättigung</b>: bei großem $|z|$ sind Sigmoid und tanh flach. Viele kleine Faktoren hintereinander ergeben <b>verschwindende Gradienten</b>: frühe Schichten lernen kaum noch.",
          "Die Aufgabe bestimmt Ausgabe und Loss: binär Sigmoid + BCE, mehrere Klassen Softmax + CE, Regression linear + quadratischer Loss.",
        ])}
        ${pw("act", `${pseg("fn", Object.entries(GK_ACTF).map(([k, v]) => [k, v.name]), "sig")}${pslider("z", "z", -5, 5, 0.1, 1)}${pslider("n", "Schichten", 1, 10, 1, 3)}`, { wide: true })}
        <div class="card">
          <h3>Ausgabe und Loss</h3>
          <table class="len-terms nm-tab"><thead><tr><th>Aufgabe</th><th>Ausgabe</th><th>Loss</th></tr></thead><tbody>
            <tr><td>Binäre Klassifikation</td><td>$p = \\sigma(z^L)$</td><td>binäre Kreuzentropie (BCE)</td></tr>
            <tr><td>$K$ Klassen</td><td>$p_k = \\frac{\\exp z^L_k}{\\sum_j\\exp z^L_j}$</td><td>Kreuzentropie (CE)</td></tr>
            <tr><td>Regression</td><td>$\\hat y = z^L$ (linear)</td><td>quadratischer Loss</td></tr></tbody></table>
          <h3>Softmax stabil berechnen</h3>
          <p>Alle Scores um dasselbe verschieben ändert nichts. Also vorher das <b>Maximum abziehen</b>: jeder Exponent ist dann höchstens 0, nichts läuft über.</p>
          ${tx(`z = \\begin{pmatrix}1002\\\\1001\\\\1000\\end{pmatrix}\\ \\to\\ z - \\max z = \\begin{pmatrix}0\\\\-1\\\\-2\\end{pmatrix}\\ \\to\\ p \\approx \\begin{pmatrix}0{,}67\\\\0{,}24\\\\0{,}09\\end{pmatrix}`)}
        </div>
        ${nmTraps([
          "$\\sigma'(0) = 0{,}25$ ist schon das Maximum. Jede Sigmoid-Schicht schwächt das Signal also mindestens auf ein Viertel (dazu kommen die Gewichte).",
          "ReLU hat auf der negativen Seite Ableitung <b>null</b>: dort fließt gar kein Gradient.",
          "Bei Regression keine Sigmoid am Ausgang: die Vorhersage wäre auf $(0, 1)$ beschränkt.",
        ])}`,
      setup: (root) => gkWAct(root),
      check: [
        { q: "Wie groß ist $\\sigma'(z)$ höchstens?", opts: ["$\\frac14$", "$1$", "$\\frac12$", "unbeschränkt"], why: "Bei $z = 0$: $0{,}5\\cdot0{,}5$." },
        { q: "Was ist die Ableitung von ReLU für $z < 0$?", opts: ["$0$", "$1$", "$z$", "$-1$"], why: "Der negative Teil ist konstant 0." },
        { q: "Welche Ausgabe und welcher Loss passen zu Regression?", opts: ["Linear und quadratischer Loss", "Sigmoid und BCE", "Softmax und CE", "ReLU und Accuracy"], why: "Der Zielwert ist eine beliebige reelle Zahl." },
        { q: "Warum zieht man vor der Softmax das Maximum der Scores ab?", opts: ["Damit die Exponentialfunktion nicht überläuft; das Ergebnis bleibt gleich", "Damit die Wahrscheinlichkeiten größer werden", "Damit der Gradient null wird", "Damit die größte Klasse verschwindet"], why: "Nur Differenzen der Scores zählen." },
        { q: "Was bedeutet Sättigung?", opts: ["$|z|$ ist groß, die Aktivierung flach und ihre Ableitung fast 0", "Alle Neuronen sind aktiv", "Der Loss ist minimal", "Die Gewichte sind zu klein"], why: "Darum verschwinden Gradienten bei Sigmoid und tanh." },
      ],
    },
    {
      id: "4.3", title: "Forward Pass von Hand", short: "Forward Pass", about: "das 2–2–1-Netz der Vorlesung, Präaktivierung, ReLU, Ausgabe, Loss",
      html: () => `
        ${nmGist([
          "Schicht für Schicht: affin, Aktivierung, affin, Ausgabe. Die Zwischenwerte $z^l$ und $h^l$ aufheben, der Backward Pass braucht sie.",
          "Der Zielwert $y$ geht erst in den <b>Loss</b> ein, nie in die Vorhersage.",
          "Einzelverlust $l = \\frac12(\\hat y - y)^2$ mit $\\frac{\\partial l}{\\partial\\hat y} = \\hat y - y$. Der Faktor $\\frac12$ sorgt nur für die glatte Ableitung.",
        ])}
        ${pw("fwd", `${pslider("x1", "x₁", -2, 3, 0.5, 1)}${pslider("x2", "x₂", -2, 3, 0.5, 1)}${pslider("y", "Ziel y", -2, 3, 0.5, 2)}`, { wide: true })}
        <div class="card">
          <h3>Das Beispiel der Vorlesung</h3>
          ${tx(`x = \\begin{pmatrix}1\\\\1\\end{pmatrix},\\ W^1 = \\begin{pmatrix}1&0\\\\0&1\\end{pmatrix},\\ b^1 = \\begin{pmatrix}0\\\\0\\end{pmatrix},\\ W^2 = \\begin{pmatrix}1&-1\\end{pmatrix},\\ b^2 = 0,\\ y = 2`)}
          <ol>
            <li>Präaktivierung: $z^1 = W^1x + b^1 = (1, 1)^\\top$</li>
            <li>ReLU: $h = (1, 1)^\\top$</li>
            <li>Ausgabe: $\\hat y = 1\\cdot1 - 1\\cdot1 + 0 = 0$</li>
            <li>Loss: $l = \\frac12(0 - 2)^2 = 2$, Ableitung $\\hat y - y = -2$: eine größere Vorhersage würde den Loss senken.</li>
          </ol>
          <p>Neun Parameter: 4 + 2 in der ersten Schicht, 2 + 1 in der zweiten. In VL 5 wird genau dieses Netz trainiert (${gkSee("5.2")}).</p>
          <h3>Quadratischer Loss und MSE</h3>
          ${tx(`\\mathrm{MSE} = \\frac1N\\sum_{i=1}^N(\\hat y_i - y_i)^2,\\qquad L = \\frac1N\\sum_{i=1}^N\\tfrac12(\\hat y_i - y_i)^2 = \\tfrac12\\mathrm{MSE}`)}
        </div>
        ${gkSelf([
          ["Welche Änderung macht die Vorhersage negativ: das Ziel auf −2, die erste Eingabe auf 2 oder die zweite Eingabe auf 2?", "Die zweite Eingabe: $\\hat y = \\mathrm{ReLU}(1) - \\mathrm{ReLU}(2) = -1$. Das Ziel ändert nur den Loss, die erste Eingabe gibt $+1$."],
          ["Was bewirkt das negative Ausgangsgewicht?", "Die Aktivierung $h_2 \\ge 0$ zieht die Vorhersage nach unten. Nur so kann das Netz mit ReLU-Neuronen negative Werte ausgeben (bei $b^2 = 0$)."],
        ])}
        ${nmTraps([
          "Erst affin, dann ReLU. Nicht ReLU auf jede Eingabe einzeln.",
          "Am linearen Ausgang <b>keine</b> ReLU anwenden: $\\hat y$ darf negativ sein.",
          "$\\hat y = 0$ ist hier ein reeller Regressionswert, keine Wahrscheinlichkeit.",
        ])}`,
      setup: (root) => gkWFwd(root),
      check: [
        { q: "Vorlesungsnetz mit $x = (1, 1)^\\top$: was ist $\\hat y$?", opts: ["$0$", "$1$", "$2$", "$-1$"], why: "$h = (1, 1)^\\top$, $\\hat y = 1 - 1$." },
        { q: "Dasselbe Netz mit $x = (1, 2)^\\top$?", opts: ["$-1$", "$1$", "$3$", "$0$"], why: "$h = (1, 2)^\\top$, $1 - 2$." },
        { q: "Dasselbe Netz mit $x = (2, -3)^\\top$?", opts: ["$2$", "$5$", "$-1$", "$0$"], why: "$h = (2, 0)^\\top$: die ReLU macht aus $-3$ eine 0." },
        { q: "Das Ziel wechselt von 2 auf −2. Was ändert sich im Forward Pass bis $\\hat y$?", opts: ["Nichts, nur der Loss", "$\\hat y$ wird negativ", "Die Aktivierungen", "Die Gewichte"], why: "$y$ kommt erst im Loss vor." },
        { q: "$\\hat y = 0$, $y = 2$, $l = \\frac12(\\hat y - y)^2$. Was ist $\\frac{\\partial l}{\\partial\\hat y}$?", opts: ["$-2$", "$2$", "$4$", "$-4$"], why: "$\\hat y - y$." },
      ],
    },
    {
      id: "4.4", title: "XOR, gelernte Merkmale und Tiefe", short: "XOR & Tiefe", about: "OR und AND als Merkmale, Merkmalsraum, warum tief, Universalapproximation",
      html: () => `
        ${nmGist([
          "<b>XOR</b> ist im Eingaberaum nicht linear trennbar. Zwei verdeckte Neuronen berechnen <b>OR</b> und <b>AND</b>; im Merkmalsraum $(h_1, h_2)$ genügt die Gerade $h_1 - h_2 = 0{,}5$.",
          "Das Netz lernt also nicht nur die Grenze, sondern auch die <b>Merkmale davor</b>, beides über denselben Loss.",
          "<b>Universalapproximation</b>: eine hinreichend breite verdeckte Schicht kann jede stetige Funktion auf einem kompakten Bereich beliebig genau annähern. Das ist eine Existenzaussage: nichts über nötige Breite, Datenmenge oder ob das Training die Gewichte findet.",
        ])}
        ${pw("xor", pseg("p", [[0, "(0, 0)"], [1, "(0, 1)"], [2, "(1, 0)"], [3, "(1, 1)"]], 3), { wide: true })}
        <div class="card">
          <h3>Die Parameter</h3>
          ${tx(`W^1 = \\begin{pmatrix}1&1\\\\1&1\\end{pmatrix},\\ b^1 = \\begin{pmatrix}-0{,}5\\\\-1{,}5\\end{pmatrix},\\quad W^2 = \\begin{pmatrix}1&-1\\end{pmatrix},\\ b^2 = -0{,}5,\\qquad \\mathrm{step}(z) = \\mathbb 1[z \\ge 0]`)}
          <p>Die Stufenfunktion macht die Rechnung einfach. Zum Lernen taugt sie nicht (Ableitung fast überall 0), in der Praxis nimmt man eher ReLU.</p>
          <h3>Warum mehr als eine verdeckte Schicht?</h3>
          <p>Tiefe erlaubt es, Zwischenrechnungen <b>wiederzuverwenden und zusammenzusetzen</b>: einfache Muster, dann Kombinationen, dann die Gesamtfunktion. Manche Funktionen brauchen so viel weniger Einheiten. Bei fotografierten Hausnummern stieg die Erkennungsrate mit der Netztiefe (Goodfellow et al. 2013). Eine kompakte Darstellung garantiert aber weder einfaches Training noch gute Generalisierung.</p>
          <p class="small">SS 24, 2.5 fragt, wie viele verdeckte Schichten für beliebige stetige Funktionen genügen: <b>eine</b>. WS 25/26, 2-2: 3 × 10 gegen 1 × 100 Neuronen.</p>
        </div>
        ${gkSelf([
          ["Wie machen die OR- und AND-Aktivierungen die XOR-Klassen trennbar?", "Klasse 1 landet auf $(1, 0)$, Klasse 0 auf $(0, 0)$ und $(1, 1)$. Die Gerade $h_1 - h_2 = 0{,}5$ trennt sie."],
        ])}
        ${nmTraps([
          "Aus dem Approximationssatz folgt <b>nicht</b>, dass eine Schicht praktisch reicht: die nötige Breite kann riesig sein.",
          "Der Satz braucht eine Nichtlinearität (hier Sigmoid) und einen kompakten Eingabebereich.",
        ])}`,
      setup: (root) => gkWXor(root),
      check: [
        { q: "Welche zwei Merkmale berechnet die verdeckte Schicht im XOR-Beispiel?", opts: ["OR und AND", "OR und XOR", "NOT und AND", "$x_1$ und $x_2$"], why: "XOR = OR, aber nicht AND." },
        { q: "Auf welchen Punkt im Merkmalsraum fallen $(0, 1)$ und $(1, 0)$?", opts: ["$(1, 0)$", "$(0, 1)$", "$(1, 1)$", "$(0, 0)$"], why: "OR ist aktiv, AND nicht." },
        { q: "Was sagt der Universalapproximationssatz?", opts: ["Eine genügend breite verdeckte Schicht kann jede stetige Funktion auf einem kompakten Bereich beliebig genau annähern", "Gradientenabstieg findet immer die besten Gewichte", "Tiefe Netze generalisieren immer besser", "Zehn Neuronen genügen"], why: "Eine reine Existenzaussage." },
        { q: "Was ist ein Vorteil von Tiefe?", opts: ["Zwischenergebnisse werden wiederverwendet; manche Funktionen brauchen weniger Einheiten", "Sie garantiert gute Generalisierung", "Der Loss wird konvex", "Man braucht keine Aktivierung"], why: "Weder Training noch Generalisierung sind damit garantiert." },
      ],
    },
    {
      id: "4.5", title: "Kettenregel am Berechnungsgraphen", short: "Kettenregel", about: "ein Gewicht, ein Pfad; mehrere Pfade addieren; was Backpropagation ist",
      html: () => `
        ${nmGist([
          "Der <b>Berechnungsgraph</b> zeigt, über welche Zwischenwerte ein Gewicht auf den Loss wirkt. <b>Entlang eines Pfads multiplizieren, über mehrere Pfade addieren.</b>",
          "<b>Backpropagation</b> organisiert diese Kettenregel rückwärts durch das Netz und berechnet alle Gradienten auf einmal.",
          "Backpropagation ändert <b>keine</b> Parameter. Das macht erst der Optimierer.",
        ])}
        ${pw("chain", pseg("k", [["w00", "W¹₁₁"], ["w01", "W¹₁₂"], ["w10", "W¹₂₁"], ["w11", "W¹₂₂"], ["v0", "W²₁₁"], ["v1", "W²₁₂"]], "w00"), { wide: true })}
        <div class="card">
          <h3>Mehrere Pfade</h3>
          ${tx(`a = 2w,\\quad b = 3w,\\quad s = a + b:\\qquad \\frac{\\partial s}{\\partial w} = \\underbrace{1\\cdot2}_{\\text{über }a} + \\underbrace{1\\cdot3}_{\\text{über }b} = 5`)}
          <h3>Eine Million Gewichte</h3>
          <p>Jedes Gewicht einzeln zu verändern und neu zu messen, bräuchte eine Million Forward Passes. Weil die Pfade sich Teilstücke teilen, reicht <b>ein</b> Durchlauf rückwärts: jede Ableitung wird einmal berechnet und wiederverwendet. Mehr dazu in ${gkSee("5.1")}.</p>
        </div>
        ${nmTraps([
          "Bei der ReLU die Steigung an der <b>Präaktivierung</b> $z$ auswerten: 1 für $z > 0$, 0 für $z < 0$.",
          "Der letzte Faktor ist der Wert, der am Gewicht <b>hereinkommt</b> (Eingabe oder Aktivierung davor).",
        ])}`,
      setup: (root) => gkWChain(root),
      check: [
        { q: "Was macht man mit den Beiträgen verschiedener Pfade?", opts: ["Addieren", "Multiplizieren", "Den größten nehmen", "Mitteln"], why: "Multipliziert wird nur entlang eines Pfads." },
        { q: "$a = 2w$, $b = 3w$, $s = a + b$. Was ist $\\frac{\\partial s}{\\partial w}$?", opts: ["$5$", "$6$", "$2$", "$1$"], why: "$2 + 3$." },
        { q: "Vorlesungsnetz: $\\frac{\\partial l}{\\partial\\hat y} = -2$, Ausgangsgewicht 1, ReLU aktiv, Eingabe 1. Was ist $\\frac{\\partial l}{\\partial W^1_{11}}$?", opts: ["$-2$", "$2$", "$0$", "$-1$"], why: "$-2\\cdot1\\cdot1\\cdot1$." },
        { q: "Was tut Backpropagation?", opts: ["Es berechnet die Gradienten des Loss nach allen Parametern", "Es ändert die Gewichte", "Es wählt die Lernrate", "Es berechnet die Vorhersage"], why: "Das Update macht der Optimierer." },
      ],
    },
  ],
});
