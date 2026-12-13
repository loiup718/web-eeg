/**
 * proses.js — Sinyal EEG mentah vs hasil olahan, mengikuti subtahap yang dipilih.
 * Dipakai di Alur Analisis dan Analisis per Anak.
 */
(function () {
  const KONDISI = [["EC", "RestingState (buka + tutup)"], ["VID", "Menonton video"], ["TASK", "Tugas kognitif"]];
  const WARNA = { EC: "#7C5CD6", EO: "#2F7DE1", VID: "#E8912D", TASK: "#2BA66B" };
  const NAMA = { EC: "Mata tertutup", EO: "Mata terbuka", VID: "Video", TASK: "Tugas" };
  const URUTAN = ["raw", "2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7", "3.1", "3.3", "4.0"];
  const LABEL = {
    raw: "Sinyal mentah", "2.1": "Potong per kondisi", "2.2": "Deteksi otot", "2.3": "Filter 1–40 Hz", "2.4": "Cek kanal",
    "2.5": "Referensi rata-rata", "2.6": "ICA buang kedipan", "2.7": "Jendela 2 detik", "3.1": "Jendela Hann & spektrum", "3.2": "Rata-rata spektrum (Welch)", "3.3": "Daya pita", "3.4": "Rasio theta/beta", "3.5": "Gelombang alfa & efek Berger", "3.6": "Peta topografi", "4.0": "Hasil akhir anak ini",
  };
  const KET = {
    raw: "Gelombang di atas adalah cuplikan rekaman mentah. Garis dasar dan noise masih tampak karena sinyal belum melalui preprocessing.",
    "2.1": "Garis tegak = instruksi. Arsir merah = 1 detik transisi yang dibuang. Blok berwarna = bagian yang dipakai.",
    "2.2": "Atas: noise otot (arsir oranye) berupa getaran sangat rapat, tajam, dan tiba-tiba, beda dari gelombang otak di sekitarnya. Bawah: bagian itu terdeteksi lalu dikeluarkan (kosong), sisanya dipakai.",
    "2.3": "Setelah band-pass 1–40 Hz: pergeseran garis dasar dan noise frekuensi tinggi hilang.",
    "2.4": "Kanal rusak diganti dari tetangganya. Di rata-rata frontal ini bentuk sinyal hampir tidak berubah.",
    "2.5": "Referensi rata-rata semua kanal dan resample ke 250 Hz.",
    "2.6": "Komponen kedipan/gerak mata dibuang dengan ICA.",
    "2.7": "Sinyal dibagi jendela 2 detik. Hijau = dipakai, merah = terkena otot atau ptp melewati ambang T.",
    "3.1": "Potongan 2 detik yang dipilih (arsir ungu) maju setiap 1 detik sehingga antarjendela bertumpang tindih 50%. Potongan dikali jendela Hann agar ujungnya mengecil ke nol, lalu diubah ke spektrum frekuensi.",
    "3.2": "Garis tipis = spektrum tiap jendela 2 detik dari sinyal di atas (masih naik-turun). Garis tebal = rata-ratanya, lebih stabil.",
    "3.3": "Sinyal bersih dipisah menjadi gelombang delta, theta, alfa, dan beta. Makin besar ayunannya, makin besar dayanya.",
    "3.4": "Dari sinyal bersih diambil gelombang theta dan beta (skala sama), lalu dayanya dibandingkan: TBR = theta / beta.",
    "3.5": "Gelombang alfa saat mata tertutup lebih besar daripada saat mata terbuka (efek Berger). Dua grafik ini selalu membandingkan tutup vs buka, apa pun kondisi yang dipilih.",
    "3.6": "Daya tiap kanal digambar sesuai posisinya di kepala. Peta ini merangkum seluruh rekaman, jadi tidak berubah saat sinyal berjalan.",
    "4.0": "Ringkasan fitur anak ini di keempat kondisi. Uji statistik butuh banyak anak: lihat menu Hasil Kelompok.",
  };
  const toStep = (code) => (code.startsWith("1.") ? "raw" : code);

  // Semburan otot buatan untuk latihan (detik ke- dalam contoh sinyal).
  const OTOT = [[1.2, 1.9], [5.2, 5.9]];
  const isOtot = (i, fs) => OTOT.some(([a, b]) => i / fs >= a && i / fs < b);
  const acak = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
  function tambahOtot(ys, fs) {
    const out = ys.slice(), amp = Math.max(28, spread(ys) * 0.75);
    OTOT.forEach(([a, b]) => {
      const i0 = Math.round(a * fs), i1 = Math.min(out.length, Math.round(b * fs));
      for (let i = i0; i < i1; i++) {
        const env = Math.pow(Math.sin((Math.PI * (i - i0 + 0.5)) / (i1 - i0)), 0.4);
        out[i] += amp * env * ((i % 2 ? 1 : -1) * (0.35 + 0.55 * Math.abs(acak(i))) + 0.45 * acak(i + 7));
      }
    });
    return out;
  }

  // Ambil satu pita frekuensi dari sinyal (DFT, hanya bin di dalam pita).
  function bandpass(x, fs, lo, hi) {
    const N = x.length, out = new Array(N).fill(0);
    for (let k = Math.ceil((lo * N) / fs); k < (hi * N) / fs; k++) {
      const w = (2 * Math.PI * k) / N;
      let re = 0, im = 0;
      for (let n = 0; n < N; n++) { re += x[n] * Math.cos(w * n); im -= x[n] * Math.sin(w * n); }
      for (let n = 0; n < N; n++) out[n] += (2 / N) * (re * Math.cos(w * n) - im * Math.sin(w * n));
    }
    return out;
  }

  // Periodogram satu jendela 2 detik (Hann), 1–40 Hz tiap 0,5 Hz.
  function periodogram(x, fs) {
    const L = x.length, mean = x.reduce((a, b) => a + b, 0) / L;
    const hann = x.map((_, n) => 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / L));
    const u = hann.reduce((a, b) => a + b * b, 0);
    const out = [];
    for (let f = 1; f <= 40; f += 0.5) {
      let re = 0, im = 0;
      for (let n = 0; n < L; n++) {
        const v = (x[n] - mean) * hann[n], w = (2 * Math.PI * f * n) / fs;
        re += v * Math.cos(w); im -= v * Math.sin(w);
      }
      out.push({ f, p: (2 * (re * re + im * im)) / (fs * u) });
    }
    return out;
  }

  const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] || 0; };
  const spread = (a) => { const med = median(a); const d = a.map((v) => Math.abs(v - med)).sort((x, y) => x - y); return Math.max(4, (d[Math.floor(d.length * 0.99)] || 4) * 1.15); };
  const fmt = (v, d = 1) => Number(v).toFixed(d).replace(".", ",");

  function canvasCtx(cv, h) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(280, cv.clientWidth || cv.parentElement.clientWidth || 640);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.height = h + "px";
    }
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  function sampleFor(D, key) {
    const by = D.alur?.compare_samples_by_condition?.[key];
    if (by) return by;
    const cs = D.alur?.compare_samples;
    if (!cs) return null;
    const asli = { "Mata tertutup": "EC", "Mata terbuka": "EC", Video: "VID", "Tugas kognitif": "TASK" }[cs.kondisi] || "EC";
    return asli === key ? cs : null;
  }

  let instance = 0;

  function mount(container, opts) {
    const D = opts.payload;
    const anak = opts.mode === "anak";
    const my = ++instance;
    const id = container.id || "p";
    mount.owner = mount.owner || {};
    mount.owner[id] = my;
    const st = { key: opts.cond || "EC", step: toStep(opts.step || "raw"), zoom: 1, win: 4, t: 0, tl: 0, paused: false, auto: false, autoT: 0, morph: 1, prev: null, hannT: 0, t2: 0 };

    container.innerHTML = `
      <div class="ps-box">
        <div class="ps-head">
          <div><div class="ps-title">Perbandingan Sinyal EEG: Mentah vs Hasil Olahan</div>
          <div class="ps-src">Sinyal milik: <b>${D.demo ? "data simulasi belajar (bukan anak asli)" : D.sid + (D.uploaded ? " (dari upload)" : " (data asli)")}</b> · ${D.roi}</div></div>
          <div class="ps-seg" role="group" aria-label="Kondisi sinyal">${KONDISI.map(([k, n]) => `<button data-k="${k}">${n}</button>`).join("")}</div>
        </div>
        ${anak ? `<div class="ps-player"><button class="btn btn-sm btn-primary ps-auto">▶ Putar proses dari mentah</button><button class="btn btn-sm btn-soft ps-back">◀ Sebelumnya</button><button class="btn btn-sm btn-soft ps-next">Berikutnya ▶</button><div class="ps-track"><div></div></div></div>` : ""}
        <div class="ps-tools">
          <button class="btn btn-sm btn-soft ps-pause">⏸ Jeda</button>
          <label>Perbesar <select class="select ps-zoom"><option value="1">1×</option><option value="1.5">1,5×</option><option value="2">2×</option><option value="3">3×</option></select></label>
          <label class="ps-winl">Lebar <select class="select ps-win"><option value="2">2 s</option><option value="4" selected>4 s</option><option value="8">8 s</option></select></label>
        </div>
        <div class="ps-label raw">Sinyal mentah (raw)</div>
        <canvas class="anim-canvas ps-raw"></canvas>
        <div class="ps-label proc"></div>
        <div class="card soft-warn ps-input-note hidden" style="margin:0 0 10px">
          <b>Tahap Input belum mengolah sinyal.</b><br>
          Pada subbab 1.1–1.4, aplikasi membaca sumber data, aturan seleksi, berkas, dan penanda waktu. Gelombang masih sama dengan rekaman mentah. Filter dan pembersihan sinyal baru dimulai pada Tahap 2.
        </div>
        <div class="ps-label ps-l1 hidden" style="color:#2F7DE1">Mata terbuka</div>
        <canvas class="anim-canvas ps-proc"></canvas>
        <div class="ps-label ps-l2 hidden" style="color:#7C5CD6">Mata tertutup</div>
        <canvas class="anim-canvas ps-proc2 hidden"></canvas>
        <img class="ps-topo hidden" alt="Peta topografi alfa dan TBR di empat kondisi" style="width:100%;border-radius:10px;border:1px solid var(--line)">
        <div class="ps-overview hidden"><input type="range" class="slider ps-scrub" min="0" max="100" step="0.5" value="0" aria-label="Geser waktu"></div>
        <div class="ps-split hidden"><div class="ps-label" style="color:#1B2559">Sesudah dipotong: mata terbuka vs mata tertutup</div><canvas class="anim-canvas ps-eoec"></canvas></div>
        <div class="ps-cap"></div>
      </div>`;

    const q = (s) => container.querySelector(s);
    const cvSplit = q(".ps-eoec"), cvRaw = q(".ps-raw"), cvProc = q(".ps-proc"), cvProc2 = q(".ps-proc2"), head = q(".ps-label.proc"), cap = q(".ps-cap"), scrub = q(".ps-scrub");

    // ---------- data ----------
    const adaOtot = () => !!D.demo && !!sampleFor(D, st.key);
    const cache = {};
    const memo = (k, fn) => cache[k] || (cache[k] = fn());
    function seriesFor(step) {
      const s = sampleFor(D, st.key);
      if (!s) return D.signals[st.key].y.slice(0, 2000);
      if (["raw", "2.1", "2.2"].includes(step)) {
        const r = s.raw_with_dc || s.raw;
        return step !== "raw" && adaOtot() ? memo(`otot|${st.key}`, () => tambahOtot(r, s.fs)) : r;
      }
      if (["2.3", "2.4"].includes(step)) return s.filt;
      if (step === "2.5") return s.pre_ica;
      return s.clean;
    }
    const fsFor = () => sampleFor(D, st.key)?.fs || D.signals[st.key].fs;

    function timeline() {
      const tl = D.alur?.steps?.["1.4"]?.timeline;
      const group = st.key === "EC" ? tl?.rest : tl?.[st.key];
      if (!group) return null;
      const blocks = [];
      Object.entries(group.segs).forEach(([k, segs]) => {
        let off = 0;
        segs.forEach(([a, b]) => { blocks.push({ k, a, b, off }); off += b - a; });
      });
      blocks.sort((x, y) => x.a - y.a);
      return { blocks, from: Math.max(0, blocks[0].a - 4), to: blocks[blocks.length - 1].b + 2 };
    }

    // ---------- gambar ----------
    function axis(ctx, w, h, center, vmax, padL) {
      ctx.strokeStyle = "#E8EAF1"; ctx.lineWidth = 1;
      [-1, -0.5, 0, 0.5, 1].forEach((f) => {
        const y = h / 2 - f * (h / 2 - 24);
        ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - 8, y); ctx.stroke();
        if (f === 0 || Math.abs(f) === 1) {
          ctx.fillStyle = "#5B6472"; ctx.font = "600 11px Inter, sans-serif";
          ctx.fillText(`${fmt(center + f * vmax, 0)} µV`, 4, y + 4);
        }
      });
    }

    // mark: "noise" = oranye (2.2), "abu" = abu-abu, "cut" = keluarkan bagian otot
    function wave(cv, ys, fs, color, from, mark, opt) {
      const { ctx, w, h } = opt || canvasCtx(cv, 250);
      const padL = 58, gw = w - padL - 8;
      const center = median(ys), vmax = (opt?.vmax || spread(ys)) / st.zoom;
      axis(ctx, w, h, center, vmax, padL);
      const N = Math.floor(st.win * fs);
      const i0 = Math.floor(from * fs);
      const X = (i) => padL + (i / (N - 1)) * gw;
      const Y = (v) => h / 2 - ((v - center) / vmax) * (h / 2 - 24);
      const otot = (i) => !!mark && isOtot((i0 + i) % ys.length, fs);
      ctx.save(); ctx.beginPath(); ctx.rect(padL, 8, gw, h - 28); ctx.clip();
      if (mark) {
        for (let i = 0; i < N; i++) {
          if (!otot(i)) continue;
          let j = i; while (j + 1 < N && otot(j + 1)) j++;
          const x0 = X(i), bw = X(j) - x0;
          ctx.fillStyle = mark === "noise" ? "rgba(232,145,45,.18)" : "rgba(107,114,128,.14)";
          ctx.fillRect(x0, 8, bw, h - 28);
          ctx.fillStyle = mark === "noise" ? "#B45309" : "#4B5563"; ctx.font = "700 11px Inter, sans-serif";
          if (bw > 62) ctx.fillText(mark === "cut" ? "otot dibuang" : "noise otot", x0 + 5, h - 28);
          i = j;
        }
      }
      ctx.lineWidth = 1.8; ctx.lineJoin = "round";
      for (let i = 1; i < N; i++) {
        const o = otot(i) || otot(i - 1);
        if (o && mark === "cut") continue;
        ctx.strokeStyle = o ? (mark === "noise" ? "#D97706" : "#9CA3AF") : color; ctx.beginPath();
        ctx.moveTo(X(i - 1), Y(ys[(i0 + i - 1) % ys.length]));
        ctx.lineTo(X(i), Y(ys[(i0 + i) % ys.length]));
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = "#5B6472"; ctx.font = "600 11px Inter, sans-serif";
      ctx.fillText(`detik ${fmt(from)} – ${fmt(from + st.win)}`, padL, h - 6);
      return { ctx, w, h, padL, gw, center, vmax, N, i0 };
    }

    function windowsOverlay(g, ys, fs, k) {
      const { ctx, padL, gw, h, i0, N } = g;
      const rows = D.alur?.steps?.["2.0"]?.rows;
      const file = (k || st.key) === "VID" ? 1 : (k || st.key) === "TASK" ? 2 : 0;
      const T = parseFloat(String(rows?.[file]?.ambang || (D.demo ? ["167,3", "167,3", "167,3"][file] : "200")).replace(",", "."));
      const L = 2 * fs, hop = fs;
      for (let s = Math.floor(i0 / hop) * hop, j = 0; s < i0 + N; s += hop, j++) {
        let lo = Infinity, hi = -Infinity;
        for (let k = 0; k < L; k++) { const v = ys[(Math.floor(s) + k) % ys.length]; lo = Math.min(lo, v); hi = Math.max(hi, v); }
        const x0 = padL + ((s - i0) / N) * gw, bw = (L / N) * gw;
        let otot = false;
        if (adaOtot()) for (let k = 0; k < L; k++) if (isOtot((Math.floor(s) + k) % ys.length, fs)) { otot = true; break; }
        const bad = otot || hi - lo > T, even = Math.floor(s / hop) % 2;
        const y = even ? 12 : 28;
        ctx.save(); ctx.beginPath(); ctx.rect(padL, 8, gw, h - 28); ctx.clip();
        ctx.fillStyle = bad ? "rgba(198,40,40,.13)" : "rgba(30,142,90,.06)";
        ctx.fillRect(x0, 8, bw, h - 28);
        ctx.strokeStyle = bad ? "#C62828" : "#1E8E5A"; ctx.lineWidth = 1.5;
        ctx.strokeRect(x0 + 2, y, bw - 4, 13);
        ctx.fillStyle = ctx.strokeStyle; ctx.font = "700 10px Inter, sans-serif";
        ctx.fillText(otot ? "otot ✗" : `ptp ${fmt(hi - lo, 0)} ${bad ? "✗" : "✓"}`, x0 + 8, y + 10);
        ctx.restore();
      }
      ctx.fillStyle = "#1B2559"; ctx.font = "700 11px Inter, sans-serif";
      ctx.fillText(`Ambang T = ${fmt(T)} µV`, g.w - 150, h - 6);
    }

    function cutView(cv, cut) {
      const tl = timeline();
      const { ctx, w, h } = canvasCtx(cv, cut ? 300 : 220);
      if (!tl) return;
      const span = 30, padL = 12, gw = w - padL - 12;
      const t0 = st.tl, X = (t) => padL + ((t - t0) / span) * gw;
      const top = cut ? 66 : 14, bot = h - 24, mid = (top + bot) / 2;
      const s = sampleFor(D, st.key) || (D.demo ? sampleFor(D, "EC") : null);
      const clean = {}; tl.blocks.forEach((b) => (clean[b.k] = D.signals[b.k]));
      const vmax = spread(D.signals[tl.blocks[0].k].y.slice(0, 3000)) / st.zoom;
      const rawMed = s ? median(s.raw) : 0;
      const valueAt = (t) => {
        const b = tl.blocks.find((x) => t >= x.a && t < x.b);
        if (b) { const sg = clean[b.k]; return { v: sg.y[Math.floor((b.off + t - b.a) * sg.fs)] ?? 0, b }; }
        const k = D.alur?.kontinu?.[st.key];
        if (k) return { v: k.y[Math.floor(t * k.fs)] ?? null, b: null };
        if (D.demo && s) return { v: s.raw[Math.floor(t * s.fs) % s.raw.length] - rawMed, b: null };
        return { v: null, b: null };
      };

      if (cut) {
        // peta seluruh rekaman
        const O = (t) => padL + ((t - tl.from) / (tl.to - tl.from)) * gw;
        ctx.fillStyle = "#EEF0F5"; ctx.fillRect(padL, 6, gw, 18);
        tl.blocks.forEach((b) => {
          ctx.fillStyle = "#C62828"; ctx.fillRect(O(b.a - 1), 6, Math.max(2, O(b.a) - O(b.a - 1)), 18);
          ctx.fillStyle = WARNA[b.k]; ctx.fillRect(O(b.a), 6, O(b.b) - O(b.a), 18);
        });
        ctx.strokeStyle = "#111827"; ctx.lineWidth = 2; ctx.strokeRect(O(t0), 4, Math.max(8, (span / (tl.to - tl.from)) * gw), 22);
        // blok & sekat
        tl.blocks.forEach((b) => {
          if (b.b < t0 || b.a - 1 > t0 + span) return;
          ctx.save(); ctx.beginPath(); ctx.rect(padL, 30, gw, bot - 30); ctx.clip();
          ctx.fillStyle = WARNA[b.k] + "1F"; ctx.fillRect(X(b.a), top, X(b.b) - X(b.a), bot - top);
          ctx.fillStyle = "rgba(198,40,40,.22)"; ctx.fillRect(X(b.a - 1), top, X(b.a) - X(b.a - 1), bot - top);
          ctx.fillStyle = WARNA[b.k]; ctx.fillRect(X(b.a), 36, X(b.b) - X(b.a) - 2, 24);
          ctx.fillStyle = "#fff"; ctx.font = "700 12px Inter, sans-serif";
          const lx = Math.max(X(b.a) + 6, padL + 4);
          if (X(b.b) - lx > 60) ctx.fillText(`${NAMA[b.k]} · ${fmt(b.a, 0)}–${fmt(b.b, 0)} s`, lx, 52, X(b.b) - lx - 6);
          [[b.a - 1, "#C62828"], [b.a, "#C62828"], [b.b, WARNA[b.k]]].forEach(([t, c]) => {
            ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(X(t), 32); ctx.lineTo(X(t), bot); ctx.stroke(); ctx.setLineDash([]);
          });
          ctx.fillStyle = "#B42318"; ctx.font = "700 10px Inter, sans-serif";
          ctx.fillText("buang 1 s", X(b.a - 1) - 8, bot - 5);
          ctx.restore();
        });
      }

      ctx.save(); ctx.beginPath(); ctx.rect(padL, top, gw, bot - top); ctx.clip();
      const px = Math.floor(gw * 2);
      let prevColor = null, prev = null;
      for (let i = 0; i <= px; i++) {
        const t = t0 + (i / px) * span;
        const { v, b } = valueAt(t);
        if (v === null) { prev = null; continue; }
        const color = !cut ? "#6B7280" : b ? WARNA[b.k] : "#C62828";
        const p = [X(t), mid - (v / vmax) * ((bot - top) / 2)];
        if (color !== prevColor || !prev) {
          if (prevColor) ctx.stroke();
          ctx.beginPath(); ctx.strokeStyle = color; ctx.lineWidth = 1.3; ctx.moveTo(...(prev || p)); prevColor = color;
        }
        ctx.lineTo(...p); prev = p;
      }
      if (prevColor) ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#5B6472"; ctx.font = "600 11px Inter, sans-serif";
      for (let t = Math.ceil(t0 / 5) * 5; t < t0 + span - 1; t += 5) ctx.fillText(`${t} s`, X(t), h - 7);
    }

    // ---------- dua lajur: mata terbuka dan mata tertutup ----------
    const pasangan = () => st.key === "EC" && !["raw", "2.1", "4.0"].includes(st.step);
    const siapa = () => (D.demo ? "simulasi" : D.sid);
    function sampleK(k) {
      const by = D.alur?.compare_samples_by_condition?.[k];
      if (by) return by;
      const cs = D.alur?.compare_samples;
      return cs && cs.kondisi === NAMA[k] ? cs : null;
    }
    const bersihK = (k) => memo(`bersih|${k}`, () => {
      const s = sampleK(k);
      return s ? { y: s.clean, fs: s.fs } : { y: D.signals[k].y.slice(0, 2000), fs: D.signals[k].fs };
    });
    const mulai = (s) => (s && s.mulai !== undefined ? `, mulai detik ${fmt(s.mulai)}` : "");
    function lajurMentah(k) {
      if (st.step.startsWith("3.")) { const c = bersihK(k); return { k, ys: c.y, fs: c.fs, color: WARNA[k], title: `${NAMA[k]} · ${siapa()} · sinyal bersih` }; }
      const s = sampleK(k);
      if (!s) return { k, ys: null, title: `${NAMA[k]} · ${siapa()}` };
      let ys = s.raw_with_dc || s.raw;
      if (st.step !== "2.1" && D.demo) ys = memo(`otot|${k}`, () => tambahOtot(ys, s.fs));
      return { k, ys, fs: s.fs, color: "#C62828", title: `${NAMA[k]} · ${siapa()} · sinyal mentah${mulai(s)}`, mark: D.demo ? (st.step === "2.2" ? "noise" : "abu") : null };
    }
    function lajurHasil(k) {
      const s = sampleK(k), t = st.step;
      if (!s) { const c = bersihK(k); return { k, ys: c.y, fs: c.fs, color: "#1E8E5A", title: `${NAMA[k]} · ${siapa()} · hasil akhir (sudah bersih)`, windows: t === "2.7" }; }
      let ys = t === "2.2" ? (s.raw_with_dc || s.raw) : ["2.3", "2.4"].includes(t) ? s.filt : t === "2.5" ? s.pre_ica : s.clean;
      if (t === "2.2" && D.demo) ys = memo(`otot|${k}`, () => tambahOtot(ys, s.fs));
      const color = ["2.3", "2.4", "2.5"].includes(t) ? "#2F7DE1" : "#1E8E5A";
      return { k, ys, fs: s.fs, color, title: `${NAMA[k]} · ${siapa()} · setelah ${t}`, mark: D.demo ? "cut" : null, windows: t === "2.7" };
    }
    function pairView(cv, items, from, hl) {
      const H = 200;
      const { ctx, w } = canvasCtx(cv, H * items.length);
      const vm = (list) => (list.length ? Math.max(...list.map((it) => spread(it.ys))) : 0);
      const vmax = vm(items.filter((it) => it.ys));
      items.forEach((it, j) => {
        ctx.save(); ctx.translate(0, j * H);
        ctx.fillStyle = WARNA[it.k]; ctx.font = "800 12px Inter, sans-serif"; ctx.fillText(it.title, 58, 14, w - 66);
        ctx.translate(0, 18);
        const h = H - 22;
        if (!it.ys) {
          ctx.fillStyle = "#F4F5F9"; ctx.fillRect(58, 8, w - 66, h - 28);
          ctx.fillStyle = "#5B6472"; ctx.font = "600 12px Inter, sans-serif";
          ctx.fillText("Rekaman mentah tidak tersimpan di data bawaan web.", 70, h / 2 - 14, w - 90);
          ctx.fillText("Klik “Upload data anak” untuk menampilkannya.", 70, h / 2 + 6, w - 90);
        } else {
          const g = wave(cv, it.ys, it.fs, it.color, from, it.mark, { ctx, w, h, vmax });
          if (it.windows) windowsOverlay(g, it.ys, it.fs, it.k);
          if (hl !== undefined) { ctx.fillStyle = "rgba(124,92,214,.13)"; ctx.fillRect(g.padL + g.gw * (hl / st.win), 8, g.gw * Math.min(1, 2 / st.win), h - 28); }
        }
        ctx.restore();
      });
    }

    function tabelKanal() {
      const keys = ["EC", "EO", "VID", "TASK"];
      const baris = (judul, f) => (D.topo_channels || []).map((c) => `<tr><td><b>${c.nm10} (${c.ch})</b></td><td>${judul}</td>${keys.map((k) => `<td>${fmt(c[f][k], 2)}</td>`).join("")}</tr>`).join("");
      return `<div class="table-wrap"><table class="data-table"><thead><tr><th>Kanal</th><th>Ukuran</th>${keys.map((k) => `<th>${NAMA[k]}</th>`).join("")}</tr></thead><tbody>${baris("Alfa relatif (%)", "alpha_rel")}${baris("TBR", "tbr")}</tbody></table></div>`;
    }

    // Dua hasil potongan RestingState berdampingan, skala sama
    function splitView(cv) {
      const { ctx, w } = canvasCtx(cv, 300);
      const keys = ["EO", "EC"], padL = 58, gw = w - padL - 8, win = 8;
      const vmax = spread(keys.flatMap((k) => D.signals[k].y.slice(0, 4000))) / st.zoom;
      const blok = D.alur?.steps?.["1.4"]?.timeline?.rest?.segs || {};
      keys.forEach((k, j) => {
        const sg = D.signals[k], top = j * 150, mid = top + 86, N = Math.floor(win * sg.fs);
        const i0 = Math.floor(st.t2 * sg.fs) % Math.max(1, sg.y.length - N);
        const t0 = i0 / sg.fs;
        let sisa = t0, asli = null;
        (blok[k] || []).some(([a, b], n) => { if (sisa < b - a) { asli = [n + 1, a + sisa]; return true; } sisa -= b - a; return false; });
        ctx.fillStyle = WARNA[k] + "14"; ctx.fillRect(padL, top + 24, gw, 122);
        ctx.fillStyle = WARNA[k]; ctx.font = "800 12px Inter, sans-serif";
        ctx.fillText(`${NAMA[k]} · ${D.demo ? "simulasi" : D.sid}`, padL, top + 16);
        ctx.fillStyle = "#5B6472"; ctx.font = "600 10px Inter, sans-serif";
        if (asli) ctx.fillText(`blok ${asli[0]}, mulai detik ${fmt(asli[1])}`, w - 150, top + 16);
        ctx.fillText(`+${fmt(vmax, 0)} µV`, 4, top + 34); ctx.fillText("0", 4, mid + 3); ctx.fillText(`−${fmt(vmax, 0)} µV`, 4, top + 142);
        ctx.save(); ctx.beginPath(); ctx.rect(padL, top + 24, gw, 122); ctx.clip();
        const gapN = Math.max(2, Math.round(sg.fs * 0.08));
        const batasLokal = (sg.bnd || []).map((b) => Math.round(b * sg.fs) - i0).filter((b) => b >= 0 && b < N);
        // Sisakan celah kecil pada sambungan: segmen memang digabung untuk analisis,
        // tetapi grafik tidak menggambar garis seolah-olah antarblok itu bersambung.
        batasLokal.forEach((b) => {
          const x = padL + (b / (N - 1)) * gw, lebar = (gapN * 2 / N) * gw;
          ctx.fillStyle = "#FFFFFF"; ctx.fillRect(x - lebar / 2, top + 24, lebar, 122);
        });
        ctx.strokeStyle = WARNA[k]; ctx.lineWidth = 1.3; ctx.beginPath();
        let menggambar = false;
        for (let i = 0; i < N; i++) {
          if (batasLokal.some((b) => Math.abs(i - b) <= gapN)) {
            if (menggambar) ctx.stroke();
            ctx.beginPath(); menggambar = false; continue;
          }
          const x = padL + (i / (N - 1)) * gw, y = mid - ((sg.y[i0 + i] || 0) / vmax) * 60;
          if (menggambar) ctx.lineTo(x, y); else { ctx.moveTo(x, y); menggambar = true; }
        }
        ctx.stroke();
        // Penunjuk merah bergerak melintasi cuplikan 8 detik agar aliran waktu mudah diikuti.
        const posisi = (st.t2 % win) / win;
        const ix = Math.min(N - 1, Math.floor(posisi * N));
        const px = padL + posisi * gw;
        const py = mid - ((sg.y[i0 + ix] || 0) / vmax) * 60;
        ctx.strokeStyle = "#E04F39"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px, top + 24); ctx.lineTo(px, top + 146); ctx.stroke();
        ctx.fillStyle = "#E04F39"; ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill();
        (sg.bnd || []).forEach((b) => {
          if (b <= t0 || b >= t0 + win) return;
          const x = padL + ((b - t0) / win) * gw;
          ctx.strokeStyle = "#111827"; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(x, top + 24); ctx.lineTo(x, top + 146); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = "#111827"; ctx.fillText("batas antarblok", x + 4, top + 140);
        });
        ctx.restore();
      });
    }

    // ---------- Tahap 3: setelah diolah ----------
    // Satu lajur grafik sinyal, waktunya sejajar dengan grafik di atas.
    function lane(ctx, w, top, hh, ys, fs, from, vmax, color, title) {
      const padL = 58, gw = w - padL - 8, mid = top + 20 + (hh - 24) / 2, N = Math.floor(st.win * fs), i0 = Math.floor(from * fs);
      ctx.fillStyle = color; ctx.font = "700 12px Inter, sans-serif"; ctx.fillText(title, padL, top + 13);
      ctx.strokeStyle = "#E8EAF1"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(padL, mid); ctx.lineTo(w - 8, mid); ctx.stroke();
      ctx.fillStyle = "#5B6472"; ctx.font = "600 10px Inter, sans-serif";
      ctx.fillText(`+${fmt(vmax, 0)} µV`, 4, top + 28); ctx.fillText("0", 4, mid + 3); ctx.fillText(`−${fmt(vmax, 0)} µV`, 4, top + hh - 4);
      ctx.save(); ctx.beginPath(); ctx.rect(padL, top + 18, gw, hh - 18); ctx.clip();
      ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.beginPath();
      for (let i = 0; i < N; i++) {
        const x = padL + (i / (N - 1)) * gw, y = mid - (ys[(i0 + i) % ys.length] / vmax) * ((hh - 24) / 2);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke(); ctx.restore();
    }
    const pita = (ys, fs, lo, hi, tag) => memo(`${tag}|${lo}`, () => bandpass(ys, fs, lo, hi));
    const peakOf = (arrs) => Math.max(2, ...arrs.map((a) => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0))) / st.zoom;

    // Sumbu spektrum 1–40 Hz
    function specAxis(ctx, w, top, gh, max) {
      const padL = 58, gw = w - padL - 12;
      const X = (f) => padL + ((f - 1) / 39) * gw, Y = (v) => top + gh - (v / max) * gh;
      [[1, 4, "#9AA5B1"], [4, 8, "#F2C14E"], [8, 13, "#7FC8A9"], [13, 30, "#F28B82"]].forEach(([a, b, c]) => { ctx.fillStyle = c + "30"; ctx.fillRect(X(a), top, X(b) - X(a), gh); });
      ctx.fillStyle = "#5B6472"; ctx.font = "600 10px Inter, sans-serif";
      ctx.fillText(`${fmt(max, 0)}`, 4, top + 8); ctx.fillText("µV²/Hz", 4, top + 21); ctx.fillText("0", 4, top + gh);
      [1, 4, 8, 13, 20, 30, 40].forEach((v) => ctx.fillText(`${v}`, X(v) - 5, top + gh + 13));
      ctx.fillText("Hz", w - 20, top + gh + 25);
      return { X, Y };
    }
    function curve(ctx, A, pts, color, lw) {
      ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.beginPath();
      pts.forEach((q, i) => (i ? ctx.lineTo(A.X(q.f), A.Y(q.p)) : ctx.moveTo(A.X(q.f), A.Y(q.p))));
      ctx.stroke();
    }

    function hannView(cv, top, ys, fs, pilih, geser, total) {
      if (top) {
      // tandai potongan 2 detik pada grafik atas
      const { ctx: c0, padL, gw, h: h0 } = top;
      c0.fillStyle = "rgba(124,92,214,.13)"; c0.fillRect(padL + gw * (geser / st.win), 8, gw * Math.min(1, 2 / st.win), h0 - 28);
      }

      const { ctx, w } = canvasCtx(cv, 360);
      const L = Math.round(2 * fs), i0 = Math.floor(pilih * fs);
      const seg = Array.from({ length: L }, (_, n) => ys[(i0 + n) % ys.length]);
      const mean = seg.reduce((a, b) => a + b, 0) / L;
      const hann = seg.map((v, n) => (v - mean) * (0.5 - 0.5 * Math.cos((2 * Math.PI * n) / L)));
      const vmax = peakOf([seg]), x0 = 58, g = w - x0 - 8, mid = 95;
      ctx.fillStyle = "#7C5CD6"; ctx.font = "700 12px Inter, sans-serif"; ctx.fillText(`Potongan ${pilih + 1}/${total} × jendela Hann (abu = sebelum dikali)`, x0, 14);
      ctx.fillStyle = "#5B6472"; ctx.font = "600 10px Inter, sans-serif";
      ctx.fillText(`+${fmt(vmax, 0)} µV`, 4, 34); ctx.fillText("0", 4, mid + 3); ctx.fillText(`−${fmt(vmax, 0)} µV`, 4, 164);
      [[seg.map((v) => v - mean), "#B8BEC9", 1.2], [hann, "#7C5CD6", 1.9]].forEach(([arr, col, lw]) => {
        ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
        arr.forEach((v, i) => { const x = x0 + (i / (L - 1)) * g, y = mid - (v / vmax) * 68; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
        ctx.stroke();
      });
      const sp = periodogram(seg, fs), max = Math.max(...sp.map((q) => q.p)) * 1.1 || 1;
      ctx.fillStyle = "#1B2559"; ctx.font = "700 12px Inter, sans-serif"; ctx.fillText("Spektrum potongan ini", x0, 190);
      const A = specAxis(ctx, w, 200, 132, max);
      curve(ctx, A, sp, "#7C5CD6", 2.2);
    }

    function welchView(cv, ys, fs, k = st.key) {
      const { ctx, w } = canvasCtx(cv, 300);
      const L = Math.round(2 * fs), hop = Math.round(fs);
      const wins = memo(`welch|${k}`, () => {
        const out = [];
        for (let s = 0; s + L <= ys.length; s += hop) out.push(periodogram(ys.slice(s, s + L), fs));
        return out;
      });
      const avg = wins[0].map((q, i) => ({ f: q.f, p: wins.reduce((a, win) => a + win[i].p, 0) / wins.length }));
      const max = Math.max(...wins.flat().map((q) => q.p)) * 1.05 || 1;
      ctx.fillStyle = "#1B2559"; ctx.font = "700 12px Inter, sans-serif";
      ctx.fillText(`Spektrum ${wins.length} jendela (tipis) → rata-rata (tebal)`, 58, 14);
      const A = specAxis(ctx, w, 24, 244, max);
      wins.forEach((win) => curve(ctx, A, win, "#B8BEC9", 1));
      curve(ctx, A, avg.slice(0, Math.max(2, Math.floor(st.morph * avg.length))), WARNA[k], 2.8);
    }

    const PITA = [["delta", "Delta 1–4 Hz", 1, 4, "#6B7686"], ["theta", "Theta 4–8 Hz", 4, 8, "#B7791F"], ["alpha", "Alfa 8–13 Hz", 8, 13, "#2E8B66"], ["beta", "Beta 13–30 Hz", 13, 30, "#C9473F"]];

    function bandWaveView(cv, ys, fs, from, key = st.key) {
      const { ctx, w } = canvasCtx(cv, 400);
      const waves = PITA.map(([, , lo, hi]) => pita(ys, fs, lo, hi, `w|${key}`));
      const vmax = peakOf(waves), sp = D.spectra[key];
      PITA.forEach(([k, nm, , , c], i) => lane(ctx, w, i * 98, 94, waves[i], fs, from, vmax, c, `${nm} · daya relatif ${fmt(sp.bands[k].rel)}%`));
    }

    function tbrView(cv, ys, fs, from, key = st.key, bars = true) {
      const { ctx, w } = canvasCtx(cv, bars ? 380 : 216);
      const th = pita(ys, fs, 4, 8, `w|${key}`), be = pita(ys, fs, 13, 30, `w|${key}`);
      const vmax = peakOf([th, be]), sp = D.spectra[key];
      lane(ctx, w, 0, 104, th, fs, from, vmax, PITA[1][4], `Theta · ${fmt(sp.bands.theta.abs, 2)} µV²`);
      lane(ctx, w, 108, 104, be, fs, from, vmax, PITA[3][4], `Beta · ${fmt(sp.bands.beta.abs, 2)} µV²`);
      if (!bars) return;
      const keys = ["EC", "EO", "VID", "TASK"], max = Math.max(...keys.map((k) => D.spectra[k].TBR)) || 1;
      ctx.fillStyle = "#1B2559"; ctx.font = "700 12px Inter, sans-serif"; ctx.fillText("TBR (theta / beta) per kondisi", 12, 234);
      keys.forEach((k, i) => {
        const y = 244 + i * 33, v = D.spectra[k].TBR, bw = (w - 180) * (v / max) * st.morph;
        ctx.fillStyle = "#1B2559"; ctx.font = `${k === st.key ? 800 : 600} 11.5px Inter, sans-serif`; ctx.fillText(NAMA[k], 12, y + 16);
        ctx.fillStyle = WARNA[k]; ctx.fillRect(108, y, bw, 23);
        ctx.fillStyle = "#1B2559"; ctx.fillText(fmt(v, 2), 114 + bw, y + 16);
      });
    }

    function bergerView(cv, from) {
      const { ctx, w } = canvasCtx(cv, 270);
      const waves = ["EC", "EO"].map((k) => pita(D.signals[k].y.slice(0, Math.round(8 * D.signals[k].fs)), D.signals[k].fs, 8, 13, `a|${k}`));
      const vmax = peakOf(waves);
      ["EC", "EO"].forEach((k, i) => lane(ctx, w, i * 135, 128, waves[i], D.signals[k].fs, from % (waves[i].length / D.signals[k].fs), vmax, WARNA[k], `Alfa · ${NAMA[k]} · ${fmt(D.spectra[k].bands.alpha.abs, 2)} µV²`));
    }

    function table() {
      const keys = ["EC", "EO", "VID", "TASK"];
      return `<div class="table-wrap"><table class="data-table"><thead><tr><th>Ukuran</th>${keys.map((k) => `<th>${NAMA[k]}</th>`).join("")}</tr></thead><tbody>${D.summary.rows.map((r) => `<tr><td><b>${r.label}</b></td>${keys.map((k) => `<td>${r.vals[k]}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    }

    // ---------- keadaan ----------
    function refresh() {
      const s = st.step;
      const cut = s === "2.1";
      const hasSample = !!sampleFor(D, st.key);
      container.querySelectorAll("[data-k]").forEach((b) => b.classList.toggle("active", b.dataset.k === st.key));
      q(".ps-title").textContent = s === "raw" ? "Sinyal EEG pada Tahap Input" : "Perbandingan Sinyal EEG: Mentah vs Hasil Olahan";
      head.textContent = s === "raw" ? "Belum ada hasil olahan pada tahap ini" : `${s.startsWith("3.") ? "Setelah diolah" : "Hasil olahan"} · ${s.match(/^[23]\./) ? s + " " : ""}${LABEL[s] || ""}`;
      let note = KET[s] || "";
      if (!hasSample && s !== "4.0" && !s.startsWith("3.")) note = "Rekaman mentah untuk kondisi ini tidak tersimpan di data web; yang tampil hanya hasil akhirnya (bersih). " + (cut ? note : "");
      if (cut && !D.demo) note += D.alur?.kontinu ? " Grafik ini memakai rekaman anak yang diupload (sudah difilter), termasuk bagian transisinya." : " Data bawaan ini hanya menyimpan potongan bersih, jadi sinyal di jeda transisi dikosongkan.";
      if (cut && st.key === "EC") note += " Di bawahnya: potongan mata terbuka dan mata tertutup ditampilkan terpisah dengan skala yang sama. Penunjuk merah bergerak menelusuri sinyal yang sudah diolah.";
      if (!D.demo && s === "2.2") note = "Data anak asli tidak ditambahi noise buatan. Deteksi otot memakai data 500 Hz sehingga tidak diperagakan di cuplikan ini; pilih sumber Simulasi belajar untuk melihat contoh noise otot.";
      if (cut && D.demo) note += " Sinyal di jeda transisi adalah ilustrasi.";
      if (!D.demo && st.key === "EC" && hasSample && !cut && !s.startsWith("3.") && s !== "4.0") note += ` Contoh 8 detik ini dari blok ${String(sampleFor(D, st.key).kondisi).toLowerCase()}.`;
      if (D.uploaded && ["2.2", "2.4", "2.6"].includes(s)) note = "Pengolahan di browser tidak melakukan langkah ini (deteksi otot, interpolasi kanal, ICA), jadi bentuk sinyal tidak berubah.";
      const pair = pasangan();
      if (pair && !s.startsWith("3.")) {
        note = (!D.demo && s === "2.2" ? "Waktu yang berotot ditandai pada grafik di kartu penjelasan di bawah; sinyalnya tidak diubah di cuplikan ini." : KET[s] || "") + " Lajur atas = mata terbuka, lajur bawah = mata tertutup; keduanya rata-rata kanal Fz, F3, F4 dan berskala sama.";
        if (!D.demo && !sampleK("EC")) note += " Data bawaan hanya menyimpan contoh mentah dan tahap antara untuk mata terbuka. Lajur mata tertutup memakai hasil akhirnya; upload berkas anak untuk melihat semua tahapnya.";
        if (D.uploaded && ["2.2", "2.4", "2.6"].includes(s)) note += " Pengolahan di browser tidak menjalankan langkah ini, jadi bentuk sinyalnya tidak berubah.";
      }
      if (!D.demo && s === "3.6") note = "Nilai alfa relatif dan TBR tiap kanal frontal, dihitung dari seluruh rekaman anak ini.";
      if (adaOtot() && s === "2.2") note += " Noise otot di contoh ini sengaja ditambahkan (buatan) untuk latihan membedakan.";
      if (adaOtot() && ["2.3", "2.4", "2.5", "2.6"].includes(s)) note += " Bagian otot yang ditandai di 2.2 tetap dikeluarkan.";
      cap.textContent = note;
      q(".ps-overview").classList.toggle("hidden", !cut);
      q(".ps-split").classList.toggle("hidden", !(cut && st.key === "EC"));
      q(".ps-winl").classList.toggle("hidden", cut || s === "4.0");
      q(".ps-table")?.remove();
      const kanal = s === "3.6" && !D.demo && (D.topo_channels || []).length > 0;
      const dua = pair && ["3.1", "3.2", "3.3", "3.4"].includes(s);
      q(".ps-l1").classList.toggle("hidden", !dua);
      q(".ps-l2").classList.toggle("hidden", !dua);
      cvProc2.classList.toggle("hidden", !dua);
      if (kanal) head.insertAdjacentHTML("afterend", `<div class="ps-table">${tabelKanal()}</div>`);
      cvProc.classList.toggle("hidden", s === "raw" || s === "4.0" || kanal || (s === "3.6" && D.demo));
      q(".ps-input-note").classList.toggle("hidden", s !== "raw");
      const topo = q(".ps-topo");
      topo.classList.toggle("hidden", !(s === "3.6" && D.demo));
      if (s === "3.6" && D.demo && !topo.getAttribute("src")) topo.src = "./data/topo_demo_alur.png";
      cvRaw.classList.toggle("hidden", s === "4.0");
      q(".ps-label.raw").classList.toggle("hidden", s === "4.0");
      q(".ps-label.raw").style.color = s.startsWith("3.") ? "#1E8E5A" : "";
      q(".ps-label.raw").textContent = s.startsWith("3.") ? "Sebelum diolah: sinyal bersih dari 2.7" : cut ? (D.demo ? "Sebelum dipotong: satu rekaman menyambung" : "Sebelum diberi sekat") : "Sinyal mentah (raw)";
      if (s === "4.0") head.insertAdjacentHTML("afterend", `<div class="ps-table">${table()}</div>`);
      if (anak) {
        const i = URUTAN.indexOf(s);
        q(".ps-track div").style.width = `${(Math.max(0, i) / (URUTAN.length - 1)) * 100}%`;
        q(".ps-auto").textContent = st.auto ? "⏸ Hentikan proses" : "▶ Putar proses dari mentah";
      }
    }

    function setStep(code, notify, fromAuto) {
      if (!fromAuto) st.auto = false;
      const next = toStep(code);
      if (next !== st.step) {
        st.prev = seriesFor(st.step);
        st.step = next; st.morph = 0; st.hannT = 0;
        if (next === "2.1") { const tl = timeline(); st.tl = tl ? tl.from : 0; }
      }
      refresh();
      if (notify && opts.onStep) opts.onStep(next);
    }

    container.querySelectorAll("[data-k]").forEach((b) => b.addEventListener("click", () => {
      st.key = b.dataset.k; st.prev = null; st.t = 0; st.morph = 0; st.hannT = 0;
      const tl = timeline(); st.tl = tl ? tl.from : 0;
      opts.onCond?.(st.key); refresh();
    }));
    q(".ps-pause").addEventListener("click", (e) => { st.paused = !st.paused; e.target.textContent = st.paused ? "▶ Putar" : "⏸ Jeda"; });
    q(".ps-zoom").addEventListener("change", (e) => (st.zoom = +e.target.value));
    q(".ps-win").addEventListener("change", (e) => (st.win = +e.target.value));
    scrub.addEventListener("input", () => {
      const tl = timeline(); if (!tl) return;
      st.tl = tl.from + (scrub.value / 100) * Math.max(0, tl.to - tl.from - 30);
      st.paused = true; q(".ps-pause").textContent = "▶ Putar";
    });
    if (anak) {
      const go = (d, fromAuto) => setStep(URUTAN[Math.min(URUTAN.length - 1, Math.max(0, URUTAN.indexOf(st.step) + d))], true, fromAuto);
      q(".ps-back").addEventListener("click", () => go(-1));
      q(".ps-next").addEventListener("click", () => go(1));
      q(".ps-auto").addEventListener("click", () => {
        st.auto = !st.auto; st.autoT = 0; st.paused = false;
        if (st.auto) setStep("raw", true, true); else refresh();
      });
      st.go = go;
    }

    let last = performance.now();
    function tick(now) {
      if (!document.body.contains(cvProc) || mount.owner[id] !== my) return;
      requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!cvProc.clientWidth && !cvRaw.clientWidth) return;
      st.morph = Math.min(1, st.morph + dt / 1.6);
      if (st.auto && !st.paused) {
        st.autoT += dt;
        if (st.autoT > 6) {
          st.autoT = 0;
          if (st.step === "4.0") { st.auto = false; refresh(); } else st.go(1, true);
        }
      }
      const s = st.step, fs = fsFor();
      if (s === "4.0") return;
      if (s === "2.1") {
        const tl = timeline();
        if (tl && !st.paused) {
          const room = Math.max(0.1, tl.to - tl.from - 30);
          st.tl = tl.from + ((st.tl - tl.from + dt * 3) % room);
          scrub.value = ((st.tl - tl.from) / room) * 100;
        }
        cutView(cvRaw, false); cutView(cvProc, true);
        if (st.key === "EC") { if (!st.paused) st.t2 += dt * 0.8; splitView(cvSplit); }
        return;
      }
      const target = seriesFor(s);
      if (!st.paused) st.t = (st.t + dt * 0.8) % (target.length / fs);
      if (pasangan()) {
        const ks = ["EO", "EC"];
        if (s.startsWith("3.")) {
          if (s === "3.1") {
            if (!st.paused) st.hannT += dt;
            const c = ks.map(bersihK);
            const total = Math.max(1, Math.floor(Math.min(...c.map((x) => x.y.length / x.fs)) - 2) + 1);
            const n = Math.floor(st.hannT) % total, hal = Math.max(1, st.win - 1);
            const from = Math.floor(n / hal) * hal;
            pairView(cvRaw, ks.map(lajurMentah), from, n - from);
            hannView(cvProc, null, c[0].y, c[0].fs, n, 0, total);
            hannView(cvProc2, null, c[1].y, c[1].fs, n, 0, total);
            return;
          }
          pairView(cvRaw, ks.map(lajurMentah), st.t);
          if (s === "3.5") bergerView(cvProc, st.t);
          else if (s !== "3.6") [cvProc, cvProc2].forEach((cv, j) => {
            const k = ks[j], c = bersihK(k);
            if (s === "3.2") welchView(cv, c.y, c.fs, k);
            else if (s === "3.3") bandWaveView(cv, c.y, c.fs, st.t, k);
            else tbrView(cv, c.y, c.fs, st.t, k, j === 1);
          });
          else if (!D.demo && !(D.topo_channels || []).length) {
            const { ctx } = canvasCtx(cvProc, 60);
            ctx.fillStyle = "#5B6472"; ctx.font = "600 12px Inter, sans-serif"; ctx.fillText("Peta topografi belum tersedia untuk data ini.", 12, 34);
          }
          return;
        }
        pairView(cvRaw, ks.map(lajurMentah), st.t);
        pairView(cvProc, ks.map(lajurHasil), st.t);
        return;
      }
      if (s.startsWith("3.")) {
        if (s === "3.1") {
          if (!st.paused) st.hannT += dt;
          const total = Math.max(1, Math.floor(target.length / fs - 2) + 1);
          const k = Math.floor(st.hannT) % total, hal = Math.max(1, st.win - 1);
          const from = Math.floor(k / hal) * hal;
          hannView(cvProc, wave(cvRaw, target, fs, "#1E8E5A", from), target, fs, k, k - from, total);
          return;
        }
        wave(cvRaw, target, fs, "#1E8E5A", st.t);
        if (s === "3.2") welchView(cvProc, target, fs);
        else if (s === "3.3") bandWaveView(cvProc, target, fs, st.t);
        else if (s === "3.4") tbrView(cvProc, target, fs, st.t);
        else if (s === "3.5") bergerView(cvProc, st.t);
        else if (!D.demo) {
          const { ctx } = canvasCtx(cvProc, 60);
          ctx.fillStyle = "#5B6472"; ctx.font = "600 12px Inter, sans-serif"; ctx.fillText("Peta topografi belum tersedia untuk data ini.", 12, 34);
        }
        return;
      }
      if (sampleFor(D, st.key)) wave(cvRaw, seriesFor(s === "raw" ? "raw" : "2.2"), fs, "#C62828", st.t, s !== "raw" && adaOtot() ? (s === "2.2" ? "noise" : "abu") : null);
      else {
        const { ctx, w } = canvasCtx(cvRaw, 90);
        ctx.fillStyle = "#F4F5F9"; ctx.fillRect(8, 8, w - 16, 74);
        ctx.fillStyle = "#5B6472"; ctx.font = "600 12px Inter, sans-serif";
        ctx.fillText(`Rekaman mentah ${NAMA[st.key].toLowerCase()} tidak tersimpan di data bawaan web.`, 20, 40, w - 40);
        ctx.fillText("Klik “Upload data anak” untuk menampilkannya.", 20, 62, w - 40);
      }
      if (s === "raw") return;
      let ys = target;
      if (st.prev && st.morph < 1 && st.prev.length === target.length) {
        const a = st.morph * st.morph * (3 - 2 * st.morph);
        ys = target.map((v, i) => st.prev[i] * (1 - a) + v * a);
      }
      const color = ["raw", "2.2"].includes(s) ? "#C62828" : ["2.3", "2.4", "2.5"].includes(s) ? "#2F7DE1" : "#1E8E5A";
      const g = wave(cvProc, ys, fs, s === "2.2" ? "#1E8E5A" : color, st.t, s !== "raw" && adaOtot() ? "cut" : null);
      if (s === "2.7") windowsOverlay(g, ys, fs, st.key);
    }

    { const tl = timeline(); st.tl = tl ? tl.from : 0; }
    st.morph = 1;
    refresh();
    requestAnimationFrame(tick);
    return { setStep };
  }

  window.EEGProses = { mount };
})();
