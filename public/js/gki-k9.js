// GKI chapter 9: Convolutions und CNNs (VL 9, 21.12.2026, Benjamin Schäfer) — the filter run by hand,
// output sizes and receptive fields, channels and parameters, residual connections, BatchNorm and
// transfer, segmentation, detection (IoU, NMS), and the outlook on ViT, CLIP and SAM.

/* ---------------------------------------------------------------- 9.1 Ein Filterlauf */

const GK_IMG = [[1, 2, 0, 1], [0, 1, 3, 2], [2, 1, 0, 1]];
const GK_KER = { d: { name: "[1 0; 0 −1]", K: [[1, 0], [0, -1]] }, m: { name: "Mittelwert", K: [[0.25, 0.25], [0.25, 0.25]] }, h: { name: "[−1 1; −1 1]", K: [[-1, 1], [-1, 1]] } };
function gkWConv(root) {
  const { w, fig, read } = ppW(root, "conv");
  const st = { k: "d", p: 0, b: 0 };
  const draw = () => {
    lenOut(w, "p", `${st.p + 1} / 6`); lenOut(w, "b", nmD(st.b, 1));
    const K = GK_KER[st.k].K, r = Math.floor(st.p / 3), c = st.p % 3, S = 42;
    const val = (i, j) => K.reduce((s, row, m) => s + row.reduce((t, k, n) => t + k * GK_IMG[i + m][j + n], 0), 0) + st.b;
    const cell = (x, y, v, cls) => `<rect x="${x}" y="${y}" width="${S - 3}" height="${S - 3}" rx="6" class="gk-pix ${cls}"/><text x="${x + (S - 3) / 2}" y="${y + S / 2 + 3}" text-anchor="middle" class="gk-cell-t">${v}</text>`;
    const inW = (i, j) => i >= r && i < r + 2 && j >= c && j < c + 2;
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 560 160" role="img" aria-label="Kernel über dem Bild">
      <text x="10" y="14" class="tick-t">Bild X</text>${GK_IMG.flatMap((row, i) => row.map((v, j) => cell(10 + j * S, 22 + i * S, v, inW(i, j) ? "on" : ""))).join("")}
      <text x="204" y="14" class="tick-t">Kernel K</text>${K.flatMap((row, i) => row.map((v, j) => cell(204 + j * S, 22 + i * S, nmD(v, 2), "ker"))).join("")}
      <text x="314" y="14" class="tick-t">Feature-Map Z</text>${[0, 1].flatMap((i) => [0, 1, 2].map((j) => cell(314 + j * S, 22 + i * S, i * 3 + j <= st.p ? nmD(val(i, j), 2) : "", i === r && j === c ? "on" : "")).join("")).join("")}
      <text x="454" y="14" class="tick-t">nach ReLU</text>${[0, 1].flatMap((i) => [0, 1, 2].map((j) => { const k = i * 3 + j <= st.p; return `<rect x="${454 + j * 34}" y="${22 + i * S}" width="31" height="${S - 3}" rx="6" class="gk-pix ${k && val(i, j) > 0 ? "act" : ""}"/><text x="${469 + j * 34}" y="${22 + i * S + S / 2 + 3}" text-anchor="middle" class="gk-cell-t">${k ? nmD(gkRelu(val(i, j)), 2) : ""}</text>`; })).join("")}</svg>`;
    const terms = K.flatMap((row, m) => row.map((k, n) => `${k < 0 ? `(${gt(k, 2)})` : gt(k, 2)}\\cdot ${GK_IMG[r + m][c + n]}`)).join(" + ");
    read.innerHTML = `${tx(`Z_{${r}${c}} = ${terms}${st.b ? ` ${st.b < 0 ? "-" : "+"} ${gt(Math.abs(st.b), 1)}` : ""} = ${gt(val(r, c), 2)}`)}
      <p class="small">Dieselben ${st.b ? "fünf Zahlen (vier Gewichte, ein Bias)" : "vier Gewichte"} an allen sechs Positionen. 3 × 4 Eingabe, 2 × 2 Kernel, Ausgabe 2 × 3.</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 9.2 Ausgabegröße */

function gkWSize(root) {
  const { w, fig, read } = ppW(root, "size");
  const st = { n: 7, k: 3, p: 1, s: 2, d: 1 };
  const draw = () => {
    Object.keys(st).forEach((k) => lenOut(w, k, st[k]));
    const { n, k, p, s, d } = st, eff = d * (k - 1) + 1, L = n + 2 * p, out = L >= eff ? Math.floor((L - eff) / s) + 1 : 0;
    const S = Math.min(34, 500 / L), x0 = (520 - L * S) / 2;
    const rows = Math.min(out, 6);
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 520 ${66 + rows * 24 + 20}" role="img" aria-label="Fensterpositionen">
      ${Array.from({ length: L }, (_, i) => { const pad = i < p || i >= n + p; return `<rect x="${x0 + i * S}" y="20" width="${S - 2}" height="28" rx="5" class="gk-pix ${pad ? "pad" : ""}"/><text x="${x0 + i * S + S / 2 - 1}" y="39" text-anchor="middle" class="gk-cell-t">${pad ? "0" : i - p + 1}</text>`; }).join("")}
      ${Array.from({ length: rows }, (_, o) => `<g><line x1="${x0 + o * s * S + S / 2}" y1="${68 + o * 24}" x2="${x0 + (o * s + eff - 1) * S + S / 2}" y2="${68 + o * 24}" class="guide"/>${Array.from({ length: k }, (_, j) => `<circle cx="${x0 + (o * s + j * d) * S + S / 2}" cy="${68 + o * 24}" r="6.5" class="pt nm-approx-pt"/>`).join("")}</g>`).join("")}
      ${out > rows ? `<text x="260" y="${70 + rows * 24}" text-anchor="middle" class="tick-t">… und ${out - rows} weitere Positionen</text>` : ""}</svg>`;
    read.innerHTML = out ? `${tx(`k_{\\text{eff}} = d(k - 1) + 1 = ${eff}`)}${tx(`n_{\\text{out}} = \\Big\\lfloor\\frac{${n} + ${2 * p} - ${eff}}{${s}}\\Big\\rfloor + 1 = ${out}`)}
      <p class="small">Jede Zeile blauer Punkte ist eine Fensterposition, also ein Ausgabewert. ${(L - eff) % s ? "Rechts bleiben Werte übrig, das nächste Fenster würde nicht mehr passen: darum abrunden." : ""}</p>`
      : `<p class="small nm-err">Der Kernel ist breiter als die Eingabe mit Rand.</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 9.3 Parameter */

function gkWPar(root) {
  const { w, fig, read } = ppW(root, "cpar");
  const st = { H: 6, k: 3, ci: 3, co: 2 };
  const fmt = (x) => x.toLocaleString("de-DE");
  const draw = () => {
    lenOut(w, "H", `${st.H} × ${st.H}`); lenOut(w, "k", `${st.k} × ${st.k}`); lenOut(w, "ci", st.ci); lenOut(w, "co", st.co);
    const o = st.H - st.k + 1, conv = (st.k * st.k * st.ci + 1) * st.co, flat = o * o * st.co, dense = (st.H * st.H * st.ci + 1) * flat;
    const vol = (x, h, c, cls, t) => { // a stack of channels
      const s = 26 + h * 2.2, n = Math.min(c, 8);
      return `${Array.from({ length: n }, (_, i) => `<rect x="${x + (n - 1 - i) * 5}" y="${95 - s / 2 - (n - 1 - i) * 5 + 10}" width="${s}" height="${s}" rx="4" class="gk-box ${cls}"/>`).join("")}<text x="${x + s / 2 + n * 2}" y="176" text-anchor="middle" class="gk-box-t">${t}</text>`;
    };
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 520 186" role="img" aria-label="Volumen vor und nach der Convolution">
      ${vol(20, st.H, st.ci, "", `${st.H} × ${st.H} × ${st.ci}`)}${arrowSVG(170, 100, 230, 100, "gk-arr")}<text x="200" y="88" text-anchor="middle" class="tick-t">Conv</text>${vol(245, o, st.co, "gk-model", `${o} × ${o} × ${st.co}`)}
      ${arrowSVG(395, 100, 440, 100, "gk-arr")}<text x="417" y="88" text-anchor="middle" class="tick-t">Flatten</text><rect x="455" y="30" width="16" height="140" rx="5" class="gk-box gk-model"/><text x="463" y="20" text-anchor="middle" class="gk-box-t">${fmt(flat)}</text></svg>`;
    read.innerHTML = `${tx(`N_{\\text{param}} = (${st.k}\\cdot ${st.k}\\cdot ${st.ci} + 1)\\cdot ${st.co} = ${conv}`)}
      <div class="lw-vals"><span>Conv-Schicht</span><b class="nm-approx">${fmt(conv)}</b><span>Dense-Schicht mit denselben Ein- und Ausgaben</span><b class="nm-err">${fmt(dense)}</b><span>Dense-Head mit einer Ausgabe auf dem Flatten</span><b>${fmt(flat + 1)}</b></div>
      <p class="small">Schieb die Bildgröße: die Conv-Schicht behält ihre ${conv} Parameter, die Dense-Schichten wachsen. Stride 1, kein Padding, mit Bias.</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 9.4 Residualpfad */

function gkWRes(root) {
  const { w, fig, read } = ppW(root, "res");
  const st = { L: 20, f: 0.3 };
  const P = nmFrame(520, 220, [0, 50], [-30, 10], { l: 48, r: 12, t: 14, b: 30 });
  const draw = () => {
    lenOut(w, "L", st.L); lenOut(w, "f", nmD(st.f, 2));
    const lg = (x) => Math.max(-30, Math.min(10, Math.log10(Math.max(Math.abs(x), 1e-300))));
    const a = Math.abs(st.f) ** st.L, b = (1 + st.f) ** st.L;
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 520 220" role="img" aria-label="Ableitung über der Tiefe">
      <line x1="48" y1="190" x2="508" y2="190" class="tick"/><line x1="48" y1="14" x2="48" y2="190" class="tick"/><line x1="48" y1="${P.Y(0)}" x2="508" y2="${P.Y(0)}" class="guide"/>
      ${[-30, -20, -10, 0, 10].map((t) => `<text x="43" y="${P.Y(t) + 4}" text-anchor="end" class="tick-t">10<tspan dy="-5" font-size="8">${nmD(t)}</tspan></text>`).join("")}${[0, 10, 20, 30, 40, 50].map((t) => `<text x="${P.X(t)}" y="205" text-anchor="middle" class="tick-t">${t}</text>`).join("")}
      <path d="${P.path((l) => lg(Math.abs(st.f) ** l), 100)}" class="curve nm-err-c gk-thin"/><path d="${P.path((l) => lg((1 + st.f) ** l), 100)}" class="curve nm-exact-c gk-thin"/>
      <circle cx="${P.X(st.L)}" cy="${P.Y(lg(a))}" r="6" class="pt nm-err-pt"/><circle cx="${P.X(st.L)}" cy="${P.Y(lg(b))}" r="6" class="pt nm-exact-pt"/>
      <text x="506" y="218" text-anchor="end" class="ax-t">Zahl der Blöcke</text><text x="60" y="162" class="tick-t nm-exact-t">— mit Skip: (1 + F′)ᴸ</text><text x="60" y="180" class="tick-t gk-va-t">— ohne Skip: (F′)ᴸ</text></svg>`;
    read.innerHTML = `<div class="lw-vals"><span>ohne Skip</span><b class="nm-err">${nmSci(a)}</b><span>mit Skip</span><b class="nm-exact">${nmSci(b)}</b></div>
      <p class="small">Vereinfacht: in jedem Block dieselbe eindimensionale Ableitung $F' = ${gt(st.f, 2)}$. Der direkte Pfad trägt immer eine 1 bei, das Signal verschwindet nicht.${st.f > 0.5 ? " Zu groß werden kann es trotzdem, darum zusätzlich Normalisierung." : ""}</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- 9.5 IoU */

function gkWIou(root) {
  const { w, fig, read } = ppW(root, "iou");
  const st = { x: 3, y: 0, tau: 0.5 };
  const A = [0, 0, 6, 4];
  const draw = () => {
    lenOut(w, "x", st.x); lenOut(w, "y", st.y); lenOut(w, "tau", nmD(st.tau, 2));
    const B = [st.x, st.y, st.x + 6, st.y + 4], ix = Math.max(0, Math.min(A[2], B[2]) - Math.max(A[0], B[0])), iy = Math.max(0, Math.min(A[3], B[3]) - Math.max(A[1], B[1]));
    const I = ix * iy, U = 48 - I, v = I / U, S = 32, X = (x) => 24 + x * S, Y = (y) => 16 + y * S;
    fig.innerHTML = `<svg class="lw-svg" viewBox="0 0 460 260" role="img" aria-label="Zwei Boxen">
      ${Array.from({ length: 14 }, (_, i) => Array.from({ length: 8 }, (_, j) => `<circle cx="${X(i)}" cy="${Y(j)}" r="1.3" class="gk-grid"/>`).join("")).join("")}
      ${I ? `<rect x="${X(Math.max(A[0], B[0]))}" y="${Y(Math.max(A[1], B[1]))}" width="${ix * S}" height="${iy * S}" class="gk-isect"/>` : ""}
      <rect x="${X(0)}" y="${Y(0)}" width="${6 * S}" height="${4 * S}" class="gk-bb gk-bb-t"/><rect x="${X(B[0])}" y="${Y(B[1])}" width="${6 * S}" height="${4 * S}" class="gk-bb gk-bb-p"/>
      <text x="${X(0) + 8}" y="${Y(0) + 18}" class="gk-box-t nm-exact-t">A</text><text x="${X(B[2]) - 8}" y="${Y(B[3]) - 8}" text-anchor="end" class="gk-box-t nm-approx-t">B</text></svg>`;
    read.innerHTML = `${tx(`\\mathrm{IoU} = \\frac{|A \\cap B|}{|A \\cup B|} = \\frac{${ix}\\cdot ${iy}}{24 + 24 - ${I}} = \\frac{${I}}{${U}} \\approx ${gt(v, 2)}`)}
      <p class="small">Mit Schwelle ${nmD(st.tau, 2)}: ${v >= st.tau ? `<b class="nm-exact">Treffer</b>` : `<b class="nm-err">kein Treffer</b> (falsch positiv)`}. ${v > 0.99 ? "Deckungsgleich." : "Grün: wahre Box A, blau: vorhergesagte Box B. Schon ein Versatz um die halbe Breite drückt die IoU auf ein Drittel."}</p>`;
  };
  lenWire(w, st, draw);
  draw();
}

/* ---------------------------------------------------------------- Chapter */

GKI_CHAPTERS.push({
  n: 9, vl: "VL 9", lectures: [9], title: "CNNs und Computer Vision", next: null,
  headline: "Convolutions, <span class=\"accent\">CNNs</span> und Computer Vision",
  intro: "Ein Bild ist ein Gitter aus Zahlen, und Muster sollen überall im Bild erkannt werden. Convolutions nutzen das: lokale Fenster, überall dieselben Gewichte. Größen, Parameter und einen Filterlauf von Hand rechnet man in fast jeder Klausur mit CNN-Aufgabe.",
  sections: [
    {
      id: "9.1", title: "Ein Filter wandert über das Bild", short: "Filter", about: "Kernel, Feature-Map, geteilte Gewichte, Kreuzkorrelation, von Hand",
      html: () => `
        ${nmGist([
          "Ein <b>Kernel</b> (Filter) ist eine kleine Gewichtsmatrix. Er wandert über das Bild und gibt an jeder Position eine Zahl aus; zusammen bilden sie die <b>Feature-Map</b>: $Z_{ij} = b + \\sum_m\\sum_nK_{mn}X_{i+m,\\,j+n}$.",
          "Zwei Ideen: <b>lokale Verknüpfung</b> (sparse connectivity, jede Ausgabe sieht nur ein Fenster) und <b>gemeinsame Gewichte</b> (shared weights, überall derselbe Kernel).",
          "Danach eine Nichtlinearität, meist ReLU. Kernel und Bias werden gelernt, nicht von Hand gebaut.",
        ])}
        ${pw("conv", `${pseg("k", Object.entries(GK_KER).map(([k, v]) => [k, v.name]), "d")}${pslider("p", "Position", 0, 5, 1, 0)}${pslider("b", "Bias b", -2, 2, 0.5, 0)}`, { wide: true })}
        <div class="card">
          <h3>Warum nicht einfach dicht verbinden?</h3>
          <p>Ein RGB-Bild mit 1000 × 1000 Pixeln hat $3\\cdot10^6$ Werte. Eine Dense-Schicht mit 1000 Neuronen bräuchte $3\\cdot10^9$ Gewichte und müsste selbst lernen, dass benachbarte Pixel zusammengehören. Im kleinen Beispiel: 12 Eingaben auf 6 Ausgaben sind 72 Dense-Gewichte oder <b>4 geteilte</b>.</p>
          <h3>Das Ergebnis der Vorlesung</h3>
          ${tx(`Z = \\begin{pmatrix}0&-1&-2\\\\-1&1&2\\end{pmatrix},\\qquad \\mathrm{ReLU}(Z) = \\begin{pmatrix}0&0&0\\\\0&1&2\\end{pmatrix}`)}
          <p>Der Kernel $\\begin{pmatrix}1&0\\\\0&-1\\end{pmatrix}$ vergleicht diagonal benachbarte Helligkeiten und reagiert auf Kanten.</p>
          <h3>Convolution oder Kreuzkorrelation?</h3>
          <p>Die mathematische Faltung <b>spiegelt</b> den Kernel: $(x * k)_i = \\sum_jk_jx_{i-j}$. CNNs rechnen ohne Spiegelung ($i + j$), also eine <b>Kreuzkorrelation</b>, und nennen sie trotzdem Convolution. Beim Lernen ist das egal. In Robotics I wird der Unterschied abgefragt.</p>
        </div>
        ${gkSelf([
          ["Links eine Kugel in Graustufen, rechts die Antwort eines 1 × 2-Kernels, die nur an Kanten von 0 abweicht. War es $(\\frac12, \\frac12)$, $(-1, 1)$ oder $(0, 1)$?", "$(-1, 1)$: die Differenz benachbarter Pixel. $(\\frac12, \\frac12)$ glättet, $(0, 1)$ verschiebt nur."],
          ["Warum kann Flatten umkehrbar sein und Dense trotzdem ein ungünstiger Prior für Bilder?", "Flatten verliert keine Werte. Aber Dense behandelt jedes Pixel unabhängig: Nachbarschaft und „gleiches Muster an anderer Stelle“ muss es aus Daten lernen."],
        ])}
        ${nmTraps([
          "Elementweise multiplizieren und <b>aufsummieren</b>, kein Matrixprodukt.",
          "Indizes starten in der Vorlesung bei 0.",
          "Erst Bias addieren, dann ReLU.",
        ])}`,
      setup: (root) => gkWConv(root),
      check: [
        { q: "Fenster $\\begin{pmatrix}1&2\\\\0&1\\end{pmatrix}$, Kernel $\\begin{pmatrix}1&0\\\\0&-1\\end{pmatrix}$, $b = 0$. Ausgabe?", opts: ["$0$", "$2$", "$4$", "$-1$"], why: "$1\\cdot1 + 1\\cdot(-1)$." },
        { q: "Was bedeutet „shared weights“?", opts: ["Derselbe Kernel wird an allen Positionen verwendet", "Alle Kanäle haben denselben Kernel", "Zwei Netze teilen sich Gewichte", "Alle Gewichte sind gleich groß"], why: "Darum hängt die Parameterzahl nicht von der Bildgröße ab." },
        { q: "Was rechnet eine CNN-„Convolution“ genau genommen?", opts: ["Kreuzkorrelation, ohne den Kernel zu spiegeln", "Eine Faltung mit gespiegeltem Kernel", "Eine Fourier-Transformation", "Ein Matrixprodukt mit der Transponierten"], why: "Index $i + m$ statt $i - m$." },
        { q: "12 Eingaben auf 6 Ausgaben ohne Bias: Dense gegen 2 × 2-Conv?", opts: ["72 gegen 4 Gewichte", "18 gegen 4 Gewichte", "72 gegen 24 Gewichte", "72 gegen 72 Gewichte"], why: "$12\\cdot6$ gegen vier geteilte." },
      ],
    },
    {
      id: "9.2", title: "Größe, Padding, Stride, Pooling", short: "Größen", about: "Ausgabeformel, Dilation, Max-Pooling, Äquivarianz, rezeptives Feld",
      html: () => `
        ${nmGist([
          "$n_{\\text{out}} = \\Big\\lfloor\\frac{n + 2p - k_{\\text{eff}}}{s}\\Big\\rfloor + 1$ mit $k_{\\text{eff}} = d(k - 1) + 1$. <b>Padding</b> $p$ je Seite, <b>Stride</b> $s$, <b>Dilation</b> $d$. Für Höhe und Breite getrennt.",
          "<b>Pooling</b> fasst ein Fenster zusammen (Maximum oder Mittel). Es lernt <b>keine</b> Gewichte und behält die Kanalzahl.",
          "<b>Rezeptives Feld</b>: der Eingabebereich, der einen Wert beeinflusst. $r_l = r_{l-1} + (k_l - 1)\\,j_{l-1}$, $j_l = s_lj_{l-1}$, Start $r_0 = j_0 = 1$.",
        ])}
        ${pw("size", `${pslider("n", "Eingabe n", 4, 14, 1, 7)}${pslider("k", "Kernel k", 1, 5, 1, 3)}${pslider("p", "Padding p", 0, 3, 1, 1)}${pslider("s", "Stride s", 1, 3, 1, 2)}${pslider("d", "Dilation d", 1, 3, 1, 1)}`, { wide: true })}
        <div class="card">
          <h3>Beispiele</h3>
          <ul>
            <li>200 × 400, Kernel 5 × 5, Stride 1, ohne Padding: $196\\times396$.</li>
            <li>SS 23, 7.1: 225 × 225, Kernel 5 × 5, Stride 2: $\\lfloor\\frac{220}{2}\\rfloor + 1 = 111$.</li>
            <li>Bei Stride 1 erhält $p = \\frac{k - 1}{2}$ (ungerades $k$) die Größe.</li>
          </ul>
          <h3>Max-Pooling 2 × 2 mit Stride 2</h3>
          ${tx(`\\begin{pmatrix}1&3&0&2\\\\4&2&1&1\\\\0&1&5&6\\\\2&2&7&0\\end{pmatrix}\\ \\longrightarrow\\ \\begin{pmatrix}4&2\\\\2&7\\end{pmatrix}`)}
          <h3>Äquivarianz und Invarianz</h3>
          <p><b>Äquivarianz</b>: die Feature-Map verschiebt sich mit dem Bild, $C(T_\\delta X) = T_\\delta C(X)$. Das leistet die Convolution (bis auf Ränder). <b>Invarianz</b>: die ausgegebene Klasse bleibt gleich, $f(T_\\delta X) = f(X)$. Das ist das Ziel des ganzen Klassifikators. Max-Pooling mit Stride 2 ist nicht exakt das eine oder das andere: $(0, 1, 0, 0) \\to (1, 0)$, um eins verschoben $(0, 0, 1, 0) \\to (0, 1)$.</p>
          <h3>Rezeptives Feld</h3>
          <p>Zwei 3er-Kernel mit Strides 1 und 2: $r_1 = 1 + 2\\cdot1 = 3$, $j_1 = 1$; $r_2 = 3 + 2\\cdot1 = 5$, $j_2 = 2$. Ein Wert der zweiten Schicht sieht also 5 Eingabepixel je Richtung.</p>
        </div>
        ${gkSelf([
          ["Das Tier erscheint weiter rechts im Bild. Was ändert sich an der Ausgabe der Convolution?", "Die Antwort wandert mit nach rechts, ihre Werte bleiben gleich (Äquivarianz)."],
          ["Wann schränkt Subsampling die Äquivarianz ein?", "Wenn die Verschiebung kein Vielfaches des Strides ist: dann fallen andere Positionen ins Raster."],
        ])}
        ${nmTraps([
          "Abrunden, <b>dann</b> $+1$.",
          "Padding zählt je Seite, darum $2p$.",
          "Dilation vergrößert den Abstand, nicht die Zahl der Gewichte.",
          "Beim rezeptiven Feld zählt der Abstand $j$ <b>vor</b> der Schicht, nicht ihr eigener Stride.",
        ])}`,
      setup: (root) => gkWSize(root),
      check: [
        { q: "$n = 7$, $k = 3$, $p = 1$, $s = 2$, $d = 1$. Ausgabegröße?", opts: ["$4$", "$3$", "$5$", "$7$"], why: "$\\lfloor\\frac{7 + 2 - 3}{2}\\rfloor + 1$." },
        { q: "Effektive Breite eines 3er-Kernels mit Dilation 2?", opts: ["$5$", "$6$", "$3$", "$4$"], why: "$2\\cdot2 + 1$." },
        { q: "Wie viele Gewichte lernt 2 × 2-Max-Pooling bei 16 Kanälen?", opts: ["$0$", "$4$", "$64$", "$16$"], why: "Es wählt nur Maxima aus." },
        { q: "Zwei 3 × 3-Convs mit Stride 1. Rezeptives Feld je Richtung?", opts: ["$5$", "$6$", "$3$", "$9$"], why: "$1 + 2 + 2$." },
        { q: "Was heißt Äquivarianz unter Verschiebung?", opts: ["Verschiebt sich das Bild, verschiebt sich die Feature-Map mit", "Die Ausgabe bleibt gleich", "Die Klasse ändert sich", "Der Kernel verschiebt sich"], why: "Gleich bleibende Ausgabe wäre Invarianz." },
      ],
    },
    {
      id: "9.3", title: "Kanäle, Parameter und Baupläne", short: "Parameter", about: "Filter über alle Kanäle, Parameterformel, 1 × 1, Flatten und Head, AlexNet",
      html: () => `
        ${nmGist([
          "Jeder Filter geht über <b>alle</b> Eingabekanäle und addiert ihre Beiträge. $C_{\\text{out}}$ Filter geben $C_{\\text{out}}$ Kanäle.",
          "$N_{\\text{param}} = (k_Hk_WC_{\\text{in}} + 1)\\cdot C_{\\text{out}}$, unabhängig von der <b>Bildgröße</b>. Ein Dense-Head auf dem Flatten hängt dagegen von ihr ab.",
          "Bauplan: [Conv + ReLU, Pooling] mehrmals, dann Flatten + Dense + Softmax, oder <b>global average pooling</b> statt Flatten.",
        ])}
        ${pw("cpar", `${pslider("H", "Bild", 5, 24, 1, 6)}${pslider("k", "Kernel", 1, 5, 1, 3)}${pslider("ci", "Kanäle ein", 1, 8, 1, 3)}${pslider("co", "Kanäle aus", 1, 8, 1, 2)}`, { wide: true })}
        <div class="card">
          <h3>Wie in der Klausur</h3>
          <p>WS 24/25, 4: Eingabe 26 × 26 × 3, Filter „CONV3-8“ heißt 3 × 3 mit 8 Filtern, ohne Padding, Stride 1. Gewichte hier mit Bias; die Aufgabe sagt, ob er zählt.</p>
          <table class="len-terms nm-tab"><thead><tr><th>Ebene</th><th>Ausgabe</th><th>Parameter</th></tr></thead><tbody>
            <tr><td>CONV3-8</td><td>24 × 24 × 8</td><td>$(9\\cdot3 + 1)\\cdot8 = 224$</td></tr>
            <tr><td>POOL-2</td><td>12 × 12 × 8</td><td>0</td></tr>
            <tr><td>CONV3-16</td><td>10 × 10 × 16</td><td>$(9\\cdot8 + 1)\\cdot16 = 1168$</td></tr>
            <tr><td>POOL-2</td><td>5 × 5 × 16</td><td>0</td></tr>
            <tr><td>FC-10</td><td>10</td><td>$(400 + 1)\\cdot10 = 4010$</td></tr></tbody></table>
          <h3>1 × 1-Convolution</h3>
          <p>Mischt an jeder Position nur die <b>Kanäle</b>: dieselbe affine Abbildung überall. Von 3 auf 2 Kanäle: $(1\\cdot1\\cdot3 + 1)\\cdot2 = 8$ Parameter, die räumliche Größe bleibt.</p>
          <h3>AlexNet (2012)</h3>
          <p>Fünf Conv- und drei Dense-Schichten, etwa 1,3 Millionen Bilder in 1000 Klassen. Alle Convs zusammen haben rund 2,3 Millionen Gewichte, allein die erste Dense-Schicht $6\\cdot6\\cdot256\\cdot4096 \\approx 37{,}7$ Millionen: die drei Dense-Schichten tragen etwa 96 % der Gewichte.</p>
          <h3>Was die Filter lernen</h3>
          <p>Typisch: früh Kontraste und Kanten, dann Texturen, dann komplexere Teile. Ein Neuron kann auch auf mehrere ganz verschiedene Dinge reagieren (im Beispiel Katzen, Füchse und Autos).</p>
        </div>
        ${gkSelf([
          ["Die Bildgröße wächst von 6 × 6 auf 10 × 10. Muss die Parameterzahl der Convolution (56) wachsen?", "Nein, derselbe Kernel läuft einfach über mehr Positionen."],
          ["Danach folgen Flatten und ein Dense-Head mit einer Ausgabe. Wächst dessen Parameterzahl?", "Ja: aus $4\\cdot4\\cdot2 + 1 = 33$ werden $8\\cdot8\\cdot2 + 1 = 129$."],
          ["Eine 3 × 3-Convolution mit Bias macht aus RGB 6 Feature-Maps. Parameter?", "$(3\\cdot3\\cdot3 + 1)\\cdot6 = 168$."],
        ])}
        ${nmTraps([
          "$C_{\\text{in}}$ nicht vergessen: ein 3 × 3-Filter auf RGB hat 27 Gewichte.",
          "<b>Ein</b> Bias pro Filter, nicht pro Kanal oder Position.",
          "Der Eingabekanal der nächsten Schicht ist die Filterzahl der vorigen.",
        ])}`,
      setup: (root) => gkWPar(root),
      check: [
        { q: "3 × 3-Conv, 3 Eingabekanäle, 2 Filter, mit Bias. Parameter?", opts: ["56", "54", "20", "18"], why: "$(27 + 1)\\cdot2$." },
        { q: "Dieselbe Schicht auf einem viermal so großen Bild?", opts: ["Immer noch 56", "224", "112", "Hängt vom Padding ab"], why: "Geteilte Gewichte." },
        { q: "1 × 1-Conv von 64 auf 16 Kanäle mit Bias?", opts: ["1040", "1024", "80", "16"], why: "$(64 + 1)\\cdot16$." },
        { q: "26 × 26 × 3, dann CONV3-8 (ohne Padding, Stride 1), dann POOL-2. Form?", opts: ["12 × 12 × 8", "24 × 24 × 8", "12 × 12 × 3", "13 × 13 × 8"], why: "26 → 24 → 12, Pooling behält die Kanäle." },
        { q: "Wo steckten bei AlexNet die meisten Gewichte?", opts: ["In den Dense-Schichten", "In der ersten Conv-Schicht", "Im Pooling", "In den Biaswerten"], why: "Etwa 96 %." },
      ],
    },
    {
      id: "9.4", title: "Tiefe Netze trainieren und anpassen", short: "Tiefe & Transfer", about: "Residualverbindung, BatchNorm, Transfer, Augmentation, Shortcuts",
      html: () => `
        ${nmGist([
          "<b>Residualverbindung</b>: $h_{\\text{neu}} = h + F(h)$. Ableitung $I + \\frac{\\partial F}{\\partial h}$: der direkte Pfad trägt immer etwas bei, sehr tiefe Netze bleiben trainierbar.",
          "<b>BatchNorm</b>: je Kanal mit Mittelwert und Varianz des <b>Batches</b> normieren, dann mit gelerntem $\\gamma$ und $\\beta$ skalieren und verschieben. Bei der Auswertung gelten gespeicherte <b>laufende</b> Statistiken.",
          "<b>Transferlernen</b>: vortrainierten Merkmalsextraktor (Backbone) behalten, neuen Head trainieren. <b>Linear Probe</b>: nur den Head. <b>Fine-Tuning</b>: auch ausgewählte oder alle übrigen Teile.",
        ])}
        ${pw("res", `${pslider("L", "Blöcke", 1, 50, 1, 20)}${pslider("f", "F′", -0.5, 0.9, 0.05, 0.3)}`, { wide: true })}
        <div class="card">
          <h3>Residual-Block</h3>
          <p>Ohne direkten Pfad kann bei sehr tiefen Netzen schon der <b>Trainingsfehler</b> mit mehr Schichten steigen. Mit Skip muss ein Block nur die Korrektur $F(h)$ lernen. $h$ und $F(h)$ brauchen dieselbe Form; sonst bekommt der Skip-Pfad eine Projektion (etwa eine 1 × 1-Conv). WS 24/25, 4.4 und WS 25/26, 6-2.</p>
          <h3>BatchNorm von Hand</h3>
          ${tx(`x = (1, 1, 5, 5):\\quad \\mu_B = 3,\\ \\sigma_B^2 = 4,\\qquad \\hat x_i = \\frac{x_i - \\mu_B}{\\sqrt{\\sigma_B^2 + \\varepsilon}} = (-1, -1, 1, 1)`)}
          ${tx(`y_i = \\gamma\\hat x_i + \\beta\\ \\overset{\\gamma = 2,\\ \\beta = 1}{=}\\ (-1, -1, 3, 3)`)}
          <p>Das stabilisiert die Skalen und erlaubt oft größere Lernraten. Bei sehr kleinen Batches sind die Statistiken unzuverlässig.</p>
          <h3>Augmentation, die das Label erhält</h3>
          <p>Christbaum: spiegeln und zuschneiden ja, auf den Kopf drehen nur, wenn solche Fotos vorkommen, Farbton ändern nur, wenn Farbe für keine Klasse entscheidet (${gkSee("6.4")}).</p>
          <h3>Shortcuts und externe Evaluation</h3>
          <p>Zeigen alle Trainingsbilder „Weihnachtsmann“ auch Rot und Schnee, lernt das Netz vielleicht nur das. Andere Geräte, Kliniken oder Bevölkerungsgruppen liefern andere Daten: deshalb extern prüfen und Fehler nach Gruppen aufschlüsseln. <b>Grad-CAM</b> zeigt, welche Bildregionen die Entscheidung beeinflussen, beweist aber nicht, dass die richtigen Merkmale der Grund sind.</p>
        </div>
        ${gkSelf([
          ["Ein Netz unterscheidet gut Weihnachtsmann und Christbaum. Was hilft für Pinguin gegen Eisbär?", "Die frühen, allgemeinen Merkmale (Kanten, Texturen, Formen). Der Head ist aufgabenspezifisch und wird ersetzt."],
        ])}
        ${nmTraps([
          "Residual <b>addiert</b> (gleiche Form), das U-Net <b>hängt Kanäle an</b> (concatenation).",
          "<code>model.eval()</code> vergessen heißt: BatchNorm rechnet beim Testen mit Batchstatistiken.",
          "Linear Probe und Fine-Tuning brauchen beide in der Regel Labels der Zielaufgabe.",
        ])}`,
      setup: (root) => gkWRes(root),
      check: [
        { q: "$h_{\\text{neu}} = h + F(h)$. Ableitung nach $h$?", opts: ["$I + \\frac{\\partial F}{\\partial h}$", "$\\frac{\\partial F}{\\partial h}$", "$I$", "$h\\cdot\\frac{\\partial F}{\\partial h}$"], why: "Der Skip-Pfad liefert die Einheitsmatrix." },
        { q: "BatchNorm für $(1, 1, 5, 5)$ mit $\\gamma = 2$, $\\beta = 1$?", opts: ["$(-1, -1, 3, 3)$", "$(-1, -1, 1, 1)$", "$(3, 3, 11, 11)$", "$(0, 0, 2, 2)$"], why: "Erst normieren auf $\\pm1$, dann $2\\hat x + 1$." },
        { q: "Welche Statistiken nutzt BatchNorm üblicherweise bei der Auswertung?", opts: ["Gespeicherte laufende Mittelwerte und Varianzen", "Die des Testbatches", "Keine", "Die des ersten Trainingsbatches"], why: "Sonst hinge die Vorhersage von den anderen Bildern im Batch ab." },
        { q: "Was wird bei einer Linear Probe trainiert?", opts: ["Nur ein neuer linearer Head", "Alle Schichten", "Nur die erste Schicht", "Nichts"], why: "Der Backbone bleibt eingefroren." },
        { q: "Was beweist eine Grad-CAM-Heatmap nicht?", opts: ["Dass das Netz aus den richtigen Gründen entscheidet", "Welche Regionen den Score beeinflussen", "Dass es ein CNN ist", "Dass das Bild eine Klasse hat"], why: "Attribution ist kein kausaler Beweis." },
      ],
    },
    {
      id: "9.5", title: "Segmentierung und Detektion", short: "Detektion", about: "Klasse, Pixel, Box, Instanz; FCN, up-conv, U-Net; IoU und NMS",
      html: () => `
        ${nmGist([
          "<b>Klassifikation</b>: ein Label pro Bild. <b>Semantische Segmentierung</b>: eine Klasse je Pixel. <b>Detektion</b>: Klasse + Box je Objekt. <b>Instanzsegmentierung</b>: eine eigene Maske je Objekt.",
          "Für Pixelziele erst verkleinern (Kontext), dann mit <b>Transposed Convolution</b> wieder vergrößern. Das <b>U-Net</b> hängt feine Encoder-Merkmale an die groben an.",
          "<b>IoU</b> = Schnittfläche / Vereinigungsfläche. <b>NMS</b>: beste Box behalten, stark überlappende derselben Klasse streichen.",
        ])}
        ${pw("iou", `${pslider("x", "B nach rechts", 0, 7, 1, 3)}${pslider("y", "B nach unten", 0, 3, 1, 0)}${pslider("tau", "Schwelle", 0.3, 0.9, 0.05, 0.5)}`, { wide: true })}
        <div class="card">
          <h3>Welche Ausgabe passt?</h3>
          <p>Mehrere Pinguine dicht nebeneinander: semantische Segmentierung macht daraus <b>eine</b> Pinguinfläche. Zum Zählen braucht man Boxen oder Instanzmasken.</p>
          <h3>Fully Convolutional Network und U-Net</h3>
          <p>Ein FCN berechnet die Klassenscores für alle Positionen gemeinsam, statt das Bild für jedes Pixel neu zu verarbeiten. Bei der Transposed Convolution legt jeder Eingabewert eine gewichtete Kopie des Kernels in die Ausgabe; wo sich Kopien überlappen, wird addiert. Mit Kernel $(x, y, z)$ und Stride 2 werden aus $(a, b)$ fünf Werte:</p>
          ${tx(`(a, b)\\ \\longrightarrow\\ (ax,\\ ay,\\ az + bx,\\ by,\\ bz)`)}
          <h3>Non-Maximum Suppression</h3>
          <ol>
            <li>Kandidaten einer Klasse nach <b>Score</b> ordnen.</li>
            <li>Die beste Box behalten.</li>
            <li>Alle übrigen mit IoU über der Schwelle zu ihr entfernen.</li>
            <li>Mit der nächsten verbliebenen Box weitermachen.</li>
          </ol>
          <p>Nötig, weil die Zahl der Objekte unbekannt ist und das Netz viele Kandidaten vorschlägt.</p>
        </div>
        ${nmTraps([
          "Vereinigung $= |A| + |B| - |A \\cap B|$. Den Schnitt nicht doppelt zählen.",
          "Der <b>Score</b> ordnet die Kandidaten, die <b>IoU</b> misst nur Überlappung.",
          "NMS läuft je Klasse. Zwei echte Objekte, die sich stark überdecken, können dabei verloren gehen.",
        ])}`,
      setup: (root) => gkWIou(root),
      check: [
        { q: "$A = (0; 0; 6; 4)$, $B = (3; 0; 9; 4)$. IoU?", opts: ["$\\frac13$", "$\\frac12$", "$\\frac14$", "$\\frac23$"], why: "$\\frac{12}{24 + 24 - 12}$." },
        { q: "Ein Netz soll Christbaumkugeln zählen. Welche Ausgabe?", opts: ["Eine Box oder Maske je Kugel", "Ein Bildlabel", "Eine Klasse je Pixel", "Den Mittelwert der Pixel"], why: "Berührende Kugeln wären sonst eine Fläche." },
        { q: "Was unterscheidet semantische von Instanzsegmentierung?", opts: ["Instanzsegmentierung trennt einzelne Objekte derselben Klasse", "Semantische liefert Boxen", "Instanzsegmentierung kennt keine Klassen", "Nichts"], why: "Beide arbeiten auf Pixeln." },
        { q: "Boxen derselben Klasse mit Scores 0,9 und 0,7, IoU 0,6, NMS-Schwelle 0,5. Ergebnis?", opts: ["Nur die Box mit 0,9 bleibt", "Beide bleiben", "Nur die mit 0,7 bleibt", "Beide werden gemittelt"], why: "0,6 > 0,5: die schwächere wird unterdrückt." },
        { q: "Was macht das U-Net mit den Encoder-Merkmalen?", opts: ["Es hängt sie als Kanäle an die Decoder-Merkmale an", "Es addiert sie wie ein ResNet", "Es verwirft sie", "Es pooled sie global"], why: "Concatenation: grober Kontext plus feine Details." },
      ],
    },
    {
      id: "9.6", title: "Ausblick: ViT, CLIP und SAM", short: "Ausblick", about: "Patches als Tokens, Bild und Text im selben Raum, Zero-Shot, Masken per Prompt",
      html: () => `
        ${nmGist([
          "<b>Vision Transformer (ViT)</b>: das Bild in Patches zerlegen, jeden mit derselben Projektion in einen Vektor (<b>Token</b>) mit Positionsinformation verwandeln. Attention verbindet die Tokens (VL 10).",
          "<b>CLIP</b>: ein Bild- und ein Textencoder bilden in denselben Vektorraum ab. Passende Paare sollen ähnlicher sein als alle anderen Paarungen im Batch.",
          "<b>Zero-Shot</b>: die Klassen als Text beschreiben und die ähnlichste Beschreibung wählen, ganz ohne Labels der Zielaufgabe.",
        ])}
        <div class="card">
          <h3>Zero-Shot mit CLIP</h3>
          <table class="len-terms nm-tab"><thead><tr><th>Text</th><th>Ähnlichkeit zum Bild</th></tr></thead><tbody>
            <tr><td>„ein Foto einer Christbaumkugel“</td><td>0,4</td></tr><tr><td>„ein Foto eines Geschenks“</td><td>0,1</td></tr>
            <tr class="gk-row-on"><td>„ein Foto eines Christbaums“</td><td><b>0,8</b></td></tr><tr><td>„ein Foto eines Weihnachtsmanns“</td><td>0,2</td></tr></tbody></table>
          <p class="small">Werte aus der Vorlesung, nur zur Illustration. Formulierung der Texte und Art der Bilder beeinflussen das Ergebnis.</p>
          <h3>Drei Arten der Anpassung</h3>
          <table class="len-terms nm-tab"><thead><tr><th></th><th>Labels der Zielaufgabe?</th><th>was sich ändert</th></tr></thead><tbody>
            <tr><td>Zero-Shot</td><td>nein</td><td>keine Gewichte</td></tr><tr><td>Linear Probe</td><td>ja</td><td>nur ein neuer linearer Head</td></tr><tr><td>Fine-Tuning</td><td>meist ja</td><td>ausgewählte oder alle Teile</td></tr></tbody></table>
          <h3>Segment Anything (SAM)</h3>
          <p>Das Bild wird einmal kodiert, dann gibt ein Prompt an, was maskiert werden soll. SAM 1 (2023) braucht einen räumlichen Prompt wie Punkt oder Box. SAM 3 (2025) versteht auch kurze Texte und maskiert alle passenden Objekte.</p>
        </div>
        ${nmTraps([
          "Zero-Shot heißt ohne Labels <b>der Zielaufgabe</b>, nicht ohne Training.",
          "Ohne Positionsinformation wüsste der ViT nicht, wo ein Patch im Bild lag.",
        ])}`,
      check: [
        { q: "Was ist ein Token beim Vision Transformer?", opts: ["Der gelernte Vektor eines Bildausschnitts mit Positionsinformation", "Ein einzelnes Pixel", "Eine Bildklasse", "Ein Faltungskern"], why: "Ein Patch ist der Ausschnitt, das Token sein Vektor." },
        { q: "Was lernt CLIP?", opts: ["Bilder und Texte in einen gemeinsamen Vektorraum abzubilden", "Bilder zu erzeugen", "Boxen vorherzusagen", "Texte zu übersetzen"], why: "Passende Paare liegen nah beieinander." },
        { q: "Welche Strategie braucht keine Labels der Zielaufgabe und ändert keine Gewichte?", opts: ["Zero-Shot", "Linear Probe", "Fine-Tuning", "Training von null"], why: "Die Klassen werden nur als Text beschrieben." },
        { q: "Was gibt man SAM als Prompt?", opts: ["Einen Punkt oder eine Box, bei SAM 3 auch kurzen Text", "Einen kompletten Trainingsdatensatz", "Die Lernrate", "Die fertige Maske"], why: "Heraus kommt die Maske." },
      ],
    },
  ],
});
