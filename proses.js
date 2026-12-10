/**
 * proses.js — Sinyal EEG mentah vs hasil olahan, mengikuti subtahap yang dipilih.
 * Dipakai di Alur Analisis dan Analisis per Anak.
 */
(function () {
  const KONDISI = [["EC", "RestingState"], ["VID", "Menonton video"], ["TASK", "Tugas kognitif"]];
  const WARNA = { EC: "#7C5CD6", EO: "#2F7DE1", VID: "#E8912D", TASK: "#2BA66B" };
  const NAMA = { EC: "Mata tertutup", EO: "Mata terbuka", VID: "Video", TASK: "Tugas" };
  const URUTAN = ["raw", "2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7", "3.1", "3.3", "4.0"];
  const LABEL = {
    raw: "Sinyal mentah", "2.1": "Potong per kondisi", "2.2": "Deteksi otot", "2.3": "Filter 1–40 Hz", "2.4": "Cek kanal",
    "2.5": "Referensi rata-rata", "2.6": "ICA buang kedipan", "2.7": "Jendela 2 detik", "3.1": "Spektrum (PSD)", "3.3": "Hasil: daya pita & TBR", "4.0": "Hasil akhir anak ini",
  };
  const KET = {
    raw: "Rekaman apa adanya: garis dasar masih bergeser jauh dari 0 µV, bercampur drift, listrik, kedipan, dan otot.",
    "2.1": "Garis tegak = instruksi. Arsir merah = 1 detik transisi yang dibuang. Blok berwarna = bagian yang dipakai.",
    "2.2": "Bentuk sinyal belum diubah. Bagian berotot hanya ditandai; deteksinya memakai data 500 Hz (lihat grafik di kartu bawah).",
    "2.3": "Setelah band-pass 1–40 Hz: pergeseran garis dasar dan noise frekuensi tinggi hilang.",
    "2.4": "Kanal rusak diganti dari tetangganya. Di rata-rata frontal ini bentuk sinyal hampir tidak berubah.",
    "2.5": "Referensi rata-rata semua kanal dan resample ke 250 Hz.",
    "2.6": "Komponen kedipan/gerak mata dibuang dengan ICA.",
    "2.7": "Sinyal dibagi jendela 2 detik. Hijau = dipakai, merah = ptp melewati ambang T. (Jendela otot dibuang terpisah.)",
    "3.1": "Sinyal bersih (atas) diubah ke domain frekuensi (bawah).",
    "3.3": "Daya tiap pita dan rasio theta/beta untuk daerah yang dipilih.",
    "4.0": "Ringkasan fitur anak ini di keempat kondisi. Uji statistik butuh banyak anak: lihat menu Hasil Kelompok.",
  };
  const toStep = (code) => (code.startsWith("1.") ? "raw" : code === "3.2" ? "3.1" : ["3.4", "3.5", "3.6"].includes(code) ? "3.3" : code);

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
    const st = { key: opts.cond || "EC", step: toStep(opts.step || "raw"), zoom: 1, win: 4, t: 0, tl: 0, paused: false, auto: false, autoT: 0, morph: 1, prev: null };

    container.innerHTML = `
      <div class="ps-box">
        <div class="ps-head">
          <div><div class="ps-title">Perbandingan Sinyal EEG: Mentah vs Hasil Olahan</div>
          <div class="ps-src">${D.demo ? "Data simulasi belajar" : "Data " + D.sid} · ${D.roi}</div></div>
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
        <canvas class="anim-canvas ps-proc"></canvas>
        <div class="ps-overview hidden"><input type="range" class="slider ps-scrub" min="0" max="100" step="0.5" value="0" aria-label="Geser waktu"></div>
        <div class="ps-cap"></div>
      </div>`;

    const q = (s) => container.querySelector(s);
    const cvRaw = q(".ps-raw"), cvProc = q(".ps-proc"), head = q(".ps-label.proc"), cap = q(".ps-cap"), scrub = q(".ps-scrub");

    // ---------- data ----------
    function seriesFor(step) {
      const s = sampleFor(D, st.key);
      if (!s) return D.signals[st.key].y.slice(0, 2000);
      if (["raw", "2.1", "2.2"].includes(step)) return s.raw_with_dc || s.raw;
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

    function wave(cv, ys, fs, color, from) {
      const { ctx, w, h } = canvasCtx(cv, 250);
      const padL = 58, gw = w - padL - 8;
      const center = median(ys), vmax = spread(ys) / st.zoom;
      axis(ctx, w, h, center, vmax, padL);
      const N = Math.floor(st.win * fs);
      const i0 = Math.floor(from * fs);
      ctx.save(); ctx.beginPath(); ctx.rect(padL, 8, gw, h - 28); ctx.clip();
      ctx.strokeStyle = color; ctx.lineWidth = 1.8; ctx.lineJoin = "round"; ctx.beginPath();
      for (let i = 0; i < N; i++) {
        const idx = (i0 + i) % ys.length;
        const y = h / 2 - ((ys[idx] - center) / vmax) * (h / 2 - 24);
        i ? ctx.lineTo(padL + (i / (N - 1)) * gw, y) : ctx.moveTo(padL, y);
      }
      ctx.stroke(); ctx.restore();
      ctx.fillStyle = "#5B6472"; ctx.font = "600 11px Inter, sans-serif";
      ctx.fillText(`detik ${fmt(from)} – ${fmt(from + st.win)}`, padL, h - 6);
      return { ctx, w, h, padL, gw, center, vmax, N, i0 };
    }

    function windowsOverlay(g, ys, fs) {
      const { ctx, padL, gw, h, i0, N } = g;
      const rows = D.alur?.steps?.["2.0"]?.rows;
      const file = st.key === "EC" ? 0 : st.key === "VID" ? 1 : 2;
      const T = parseFloat(String(rows?.[file]?.ambang || (D.demo ? ["167,3", "167,3", "167,3"][file] : "200")).replace(",", "."));
      const L = 2 * fs, hop = fs;
      for (let s = Math.floor(i0 / hop) * hop, j = 0; s < i0 + N; s += hop, j++) {
        let lo = Infinity, hi = -Infinity;
        for (let k = 0; k < L; k++) { const v = ys[(Math.floor(s) + k) % ys.length]; lo = Math.min(lo, v); hi = Math.max(hi, v); }
        const x0 = padL + ((s - i0) / N) * gw, bw = (L / N) * gw;
        const bad = hi - lo > T, even = Math.floor(s / hop) % 2;
        const y = even ? 12 : 28;
        ctx.save(); ctx.beginPath(); ctx.rect(padL, 8, gw, h - 28); ctx.clip();
        ctx.fillStyle = bad ? "rgba(198,40,40,.13)" : "rgba(30,142,90,.06)";
        ctx.fillRect(x0, 8, bw, h - 28);
        ctx.strokeStyle = bad ? "#C62828" : "#1E8E5A"; ctx.lineWidth = 1.5;
        ctx.strokeRect(x0 + 2, y, bw - 4, 13);
        ctx.fillStyle = ctx.strokeStyle; ctx.font = "700 10px Inter, sans-serif";
        ctx.fillText(`ptp ${fmt(hi - lo, 0)} ${bad ? "✗" : "✓"}`, x0 + 8, y + 10);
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

    function psdView(cv) {
      const { ctx, w, h } = canvasCtx(cv, 270);
      const p = D.spectra[st.key].p, f = D.f, padL = 58, gw = w - padL - 12, gh = h - 58;
      const max = Math.max(...p) * 1.1;
      const X = (v) => padL + ((v - 1) / 39) * gw, Y = (v) => 30 + gh - (v / max) * gh;
      [[1, 4, "Delta", "#9AA5B1"], [4, 8, "Theta", "#F2C14E"], [8, 13, "Alfa", "#7FC8A9"], [13, 30, "Beta", "#F28B82"]].forEach(([a, b, nm, c]) => {
        ctx.fillStyle = c + "3A"; ctx.fillRect(X(a), 30, X(b) - X(a), gh);
        ctx.fillStyle = "#374151"; ctx.font = "700 11px Inter, sans-serif"; ctx.fillText(nm, X(a) + 4, 22);
      });
      const upto = Math.floor(st.morph * p.length);
      ctx.strokeStyle = WARNA[st.key]; ctx.lineWidth = 2.4; ctx.beginPath();
      for (let i = 0; i < upto; i++) i ? ctx.lineTo(X(f[i]), Y(p[i])) : ctx.moveTo(X(f[i]), Y(p[i]));
      ctx.stroke();
      ctx.fillStyle = "#5B6472"; ctx.font = "600 11px Inter, sans-serif";
      ctx.fillText(`${fmt(max)} µV²/Hz`, 2, 34); ctx.fillText("0", 40, 30 + gh);
      [1, 4, 8, 13, 20, 30, 40].forEach((v) => ctx.fillText(`${v}`, X(v) - 5, h - 14));
      ctx.fillText("Hz", w - 20, h - 2);
    }

    function bandView(cv) {
      const { ctx, w } = canvasCtx(cv, 270);
      const sp = D.spectra[st.key];
      const list = [["delta", "Delta", "#9AA5B1"], ["theta", "Theta", "#E0A82E"], ["alpha", "Alfa", "#3FA37C"], ["beta", "Beta", "#E0625A"]];
      list.forEach(([k, nm, c], i) => {
        const y = 18 + i * 52, v = sp.bands[k], bw = (w - 220) * (v.rel / 100) * st.morph;
        ctx.fillStyle = "#1B2559"; ctx.font = "700 13px Inter, sans-serif"; ctx.fillText(nm, 12, y + 20);
        ctx.fillStyle = "#EEF0F5"; ctx.fillRect(80, y, w - 220, 30);
        ctx.fillStyle = c; ctx.fillRect(80, y, bw, 30);
        ctx.fillStyle = "#1B2559"; ctx.fillText(`${fmt(v.rel)}% · ${fmt(v.abs)} µV²`, w - 132, y + 20);
      });
      ctx.font = "800 15px Inter, sans-serif";
      ctx.fillText(`TBR = ${fmt(sp.bands.theta.abs, 2)} / ${fmt(sp.bands.beta.abs, 2)} = ${fmt(sp.TBR, 2)}`, 12, 250);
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
      head.textContent = s === "raw" ? "Titik awal (belum diolah)" : `Hasil olahan · ${s.match(/^[23]\./) ? s + " " : ""}${LABEL[s] || ""}`;
      let note = KET[s] || "";
      if (!hasSample && s !== "4.0" && !s.startsWith("3.")) note = "Rekaman mentah untuk kondisi ini tidak tersimpan di data web; yang tampil hanya hasil akhirnya (bersih). " + (cut ? note : "");
      if (cut && !D.demo) note += " Data ini hanya menyimpan potongan bersih, jadi sinyal di jeda transisi dikosongkan.";
      if (cut && D.demo) note += " Sinyal di jeda transisi adalah ilustrasi.";
      if (!D.demo && st.key === "EC" && hasSample && !cut && !s.startsWith("3.") && s !== "4.0") note += ` Contoh 8 detik ini dari blok ${String(sampleFor(D, st.key).kondisi).toLowerCase()}.`;
      if (D.uploaded && ["2.2", "2.4", "2.6"].includes(s)) note = "Pengolahan di browser tidak melakukan langkah ini (deteksi otot, interpolasi kanal, ICA), jadi bentuk sinyal tidak berubah.";
      cap.textContent = note;
      q(".ps-overview").classList.toggle("hidden", !cut);
      q(".ps-winl").classList.toggle("hidden", cut || s === "3.3" || s === "4.0");
      q(".ps-table")?.remove();
      cvProc.classList.toggle("hidden", s === "4.0");
      cvRaw.classList.toggle("hidden", s === "4.0");
      q(".ps-label.raw").classList.toggle("hidden", s === "4.0");
      q(".ps-label.raw").textContent = s.startsWith("3.") ? "Sinyal bersih yang dianalisis" : cut ? (D.demo ? "Sebelum dipotong: satu rekaman menyambung" : "Sebelum diberi sekat") : hasSample ? "Sinyal mentah (raw)" : "Sinyal bersih";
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
        st.step = next; st.morph = 0;
        if (next === "2.1") { const tl = timeline(); st.tl = tl ? tl.from : 0; }
      }
      refresh();
      if (notify && opts.onStep) opts.onStep(next);
    }

    container.querySelectorAll("[data-k]").forEach((b) => b.addEventListener("click", () => {
      st.key = b.dataset.k; st.prev = null; st.t = 0; st.morph = 0;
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
        cutView(cvRaw, false); cutView(cvProc, true); return;
      }
      const target = seriesFor(s);
      if (!st.paused) st.t = (st.t + dt * 0.8) % (target.length / fs);
      if (s.startsWith("3.")) {
        wave(cvRaw, target, fs, "#1E8E5A", st.t);
        s === "3.1" ? psdView(cvProc) : bandView(cvProc);
        return;
      }
      wave(cvRaw, seriesFor("raw"), fs, "#C62828", st.t);
      let ys = target;
      if (st.prev && st.morph < 1 && st.prev.length === target.length) {
        const a = st.morph * st.morph * (3 - 2 * st.morph);
        ys = target.map((v, i) => st.prev[i] * (1 - a) + v * a);
      }
      const color = ["raw", "2.2"].includes(s) ? "#C62828" : ["2.3", "2.4", "2.5"].includes(s) ? "#2F7DE1" : "#1E8E5A";
      const g = wave(cvProc, ys, fs, color, st.t);
      if (s === "2.7") windowsOverlay(g, ys, fs);
    }

    { const tl = timeline(); st.tl = tl ? tl.from : 0; }
    st.morph = 1;
    refresh();
    requestAnimationFrame(tick);
    return { setStep };
  }

  window.EEGProses = { mount };
})();
