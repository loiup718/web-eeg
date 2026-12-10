/**
 * animations.js — Animasi Edukatif Pengolahan Sinyal EEG (60fps Canvas)
 * Membantu mahasiswa memahami apa yang terjadi di balik setiap tahap pengolahan data.
 */
(function () {
  const activeLoops = new Map();

  function registerLoop(key, canvas, drawFn) {
    if (activeLoops.has(key)) {
      cancelAnimationFrame(activeLoops.get(key).raf);
    }
    const state = { raf: 0, start: performance.now(), paused: false };
    function tick(now) {
      if (!document.body.contains(canvas)) {
        activeLoops.delete(key);
        return;
      }
      if (!state.paused) {
        const dt = (now - state.start) / 1000;
        drawFn(dt, canvas);
      }
      state.raf = requestAnimationFrame(tick);
    }
    state.raf = requestAnimationFrame(tick);
    activeLoops.set(key, state);
    return state;
  }

  function setupCanvas(canvas, heightPx) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(300, canvas.clientWidth || canvas.parentElement?.clientWidth || 640);
    const h = heightPx;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.height = h + "px";
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  // 1. Mini gelombang kondisi (Beranda)
  function mountWavePreview(canvas, cond, color) {
    registerLoop("wave_" + cond + "_" + Math.random().toString(36).slice(2, 6), canvas, (t, cv) => {
      const { ctx, w, h } = setupCanvas(cv, 46);
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 2) {
        const s = x / w * 2.5 - t * 0.9;
        let y = 0;
        if (cond === "EC") {
          y = 11 * Math.sin(2 * Math.PI * 3.8 * s) + 2.5 * Math.sin(2 * Math.PI * 1.4 * s);
        } else if (cond === "EO") {
          y = 4.5 * Math.sin(2 * Math.PI * 4.2 * s) + 4 * Math.sin(2 * Math.PI * 7.5 * s);
        } else if (cond === "VID") {
          y = 9.5 * Math.sin(2 * Math.PI * 2.2 * s) + 3.5 * Math.sin(2 * Math.PI * 5.2 * s);
        } else {
          y = 3.2 * Math.sin(2 * Math.PI * 2.1 * s) + 7.5 * Math.sin(2 * Math.PI * 9.5 * s);
        }
        const py = h / 2 + y;
        if (x === 0) ctx.moveTo(x, py);
        else ctx.lineTo(x, py);
      }
      ctx.stroke();
    });
  }

  // 2. Prisma Spektrum: 1 sinyal campuran -> 4 pita gelombang (Beranda)
  function mountConceptPrism(canvas) {
    registerLoop("prism", canvas, (t, cv) => {
      const { ctx, w, h } = setupCanvas(cv, 175);
      ctx.clearRect(0, 0, w, h);
      const midX = w * 0.36;
      const prismW = 46;

      // Sinyal campuran kiri
      ctx.fillStyle = "#1B2559";
      ctx.font = "700 11px Inter, sans-serif";
      ctx.fillText("Sinyal EEG Campuran (Domain Waktu)", 12, 18);
      ctx.strokeStyle = "#3B4FC4";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 12; x < midX - 24; x += 2) {
        const u = (x - 12) / 90 - t * 0.7;
        const y =
          9 * Math.sin(2 * Math.PI * 1.1 * u) +
          8 * Math.sin(2 * Math.PI * 2.4 * u) +
          10 * Math.sin(2 * Math.PI * 4.2 * u) +
          5 * Math.sin(2 * Math.PI * 8.0 * u);
        const py = h * 0.54 + y;
        if (x === 12) ctx.moveTo(x, py);
        else ctx.lineTo(x, py);
      }
      ctx.stroke();

      // Prisma FFT
      const px = midX;
      const pyTop = 28;
      const pyBot = h - 22;
      ctx.fillStyle = "rgba(59, 79, 196, 0.12)";
      ctx.strokeStyle = "#3B4FC4";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px - prismW / 2, pyBot);
      ctx.lineTo(px, pyTop);
      ctx.lineTo(px + prismW / 2, pyBot);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#1B2559";
      ctx.textAlign = "center";
      ctx.font = "800 11px Inter, sans-serif";
      ctx.fillText("FFT", px, h * 0.62);
      ctx.font = "600 9.5px Inter, sans-serif";
      ctx.fillText("Prisma", px, h * 0.73);
      ctx.textAlign = "left";

      // 4 Pita kanan
      const bands = [
        { name: "Delta (1–4 Hz)", freq: 1.1, amp: 8, color: "#7B8794" },
        { name: "Theta (4–8 Hz)", freq: 2.3, amp: 9, color: "#D99B16" },
        { name: "Alfa (8–13 Hz)", freq: 4.3, amp: 10, color: "#1E8E5A" },
        { name: "Beta (13–30 Hz)", freq: 8.0, amp: 6, color: "#D94848" },
      ];
      const rx0 = midX + prismW / 2 + 24;
      const rw = w - rx0 - 16;
      bands.forEach((b, idx) => {
        const cy = 28 + idx * 36;
        ctx.fillStyle = b.color;
        ctx.font = "700 10.5px Inter, sans-serif";
        ctx.fillText(b.name, rx0, cy - 8);
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let dx = 0; dx <= rw; dx += 2) {
          const u = dx / 95 - t * 0.8;
          const y = cy + 6 + b.amp * Math.sin(2 * Math.PI * b.freq * u);
          if (dx === 0) ctx.moveTo(rx0 + dx, y);
          else ctx.lineTo(rx0 + dx, y);
        }
        ctx.stroke();
      });
    });
  }

  // 3. Simulator Filter Band-pass 1-40 Hz (Langkah 2.3 & Lab)
  function mountBandpassLab(container) {
    container.innerHTML = `
      <div class="anim-box">
        <div class="anim-header">
          <div class="anim-title">🎛️ Simulasi Interaktif: Band-pass Filter 1–40 Hz <span class="anim-tag">Animasi Live</span></div>
          <div class="anim-controls">
            <label style="font-size:12px;display:flex;align-items:center;gap:4px;cursor:pointer">
              <input type="checkbox" class="bp-drift" checked /> Drift (&lt;1 Hz)
            </label>
            <label style="font-size:12px;display:flex;align-items:center;gap:4px;cursor:pointer">
              <input type="checkbox" class="bp-60hz" checked /> Listrik 60 Hz
            </label>
            <label style="font-size:12px;display:flex;align-items:center;gap:4px;cursor:pointer">
              <input type="checkbox" class="bp-emg" checked /> Otot (&gt;65 Hz)
            </label>
            <label style="font-size:12px;font-weight:700;color:#1E8E5A;display:flex;align-items:center;gap:4px;cursor:pointer">
              <input type="checkbox" class="bp-active" checked /> Aktifkan Filter 1–40 Hz
            </label>
          </div>
        </div>
        <canvas class="anim-canvas" data-role="cv"></canvas>
        <div class="anim-caption">
          Coba centang/hapus centang noise di atas dan matikan/nyalakan <b>Filter 1–40 Hz</b>: lihat bagaimana drift lambat yang membuat garis melayang dan derau cepat 60 Hz/otot langsung diredam, menyisakan gelombang otak 1–40 Hz.
        </div>
      </div>
    `;
    const cv = container.querySelector('[data-role="cv"]');
    const cDrift = container.querySelector(".bp-drift");
    const c60 = container.querySelector(".bp-60hz");
    const cEmg = container.querySelector(".bp-emg");
    const cFilt = container.querySelector(".bp-active");

    registerLoop("bp_" + Math.random().toString(36).slice(2, 6), cv, (t, canvas) => {
      const { ctx, w, h } = setupCanvas(canvas, 170);
      ctx.clearRect(0, 0, w, h);
      const splitX = w * 0.62;

      // Kiri: domain waktu (sebelum vs sesudah)
      ctx.fillStyle = "#5B6472";
      ctx.font = "700 11px Inter, sans-serif";
      ctx.fillText("Domain Waktu: Sinyal Mentah (abu-abu) vs Terfilter (biru)", 10, 16);

      const nPts = 220;
      const rawArr = [], cleanArr = [];
      for (let i = 0; i < nPts; i++) {
        const u = i / 70 - t * 0.65;
        const brain = 11 * Math.sin(2 * Math.PI * 3.1 * u) + 6 * Math.sin(2 * Math.PI * 5.8 * u);
        const drift = cDrift.checked ? 26 * Math.sin(2 * Math.PI * 0.22 * u) + 12 : 0;
        const hum = c60.checked ? 7 * Math.sin(2 * Math.PI * 19.0 * u) : 0;
        const emg = cEmg.checked ? 8 * Math.sin(2 * Math.PI * 29.0 * u + Math.cos(u * 9)) : 0;
        const raw = brain + drift + hum + emg;
        const out = cFilt.checked ? brain : raw;
        rawArr.push(raw);
        cleanArr.push(out);
      }
      const midY = h * 0.56;
      ctx.strokeStyle = "#B4BAC6";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      rawArr.forEach((v, i) => {
        const x = 10 + (i / (nPts - 1)) * (splitX - 24);
        const y = midY - v * 1.1;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.stroke();

      ctx.strokeStyle = cFilt.checked ? "#2F7DE1" : "#C62828";
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      cleanArr.forEach((v, i) => {
        const x = 10 + (i / (nPts - 1)) * (splitX - 24);
        const y = midY - v * 1.1;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.stroke();

      // Kanan: spektrum lolos 1-40 Hz
      const sx0 = splitX + 12;
      const sw = w - sx0 - 14;
      ctx.fillStyle = "#1B2559";
      ctx.font = "700 11px Inter, sans-serif";
      ctx.fillText("Spektrum Frekuensi (0–80 Hz)", sx0, 16);

      // Area lolos 1-40 Hz
      const x1Hz = sx0 + (1 / 80) * sw;
      const x40Hz = sx0 + (40 / 80) * sw;
      ctx.fillStyle = "rgba(30, 142, 90, 0.12)";
      ctx.fillRect(x1Hz, 24, x40Hz - x1Hz, h - 46);
      ctx.strokeStyle = "#1E8E5A";
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(x40Hz, 24); ctx.lineTo(x40Hz, h - 22);
      ctx.stroke();
      ctx.setLineDash([]);

      const peaks = [
        { f: 0.4, label: "Drift", val: cDrift.checked ? (cFilt.checked ? 0.05 : 0.9) : 0, col: "#B86E00" },
        { f: 6, label: "θ", val: 0.65, col: "#E8912D" },
        { f: 10, label: "α", val: 0.85, col: "#1E8E5A" },
        { f: 20, label: "β", val: 0.45, col: "#2F7DE1" },
        { f: 60, label: "60Hz", val: c60.checked ? (cFilt.checked ? 0.04 : 0.75) : 0, col: "#C62828" },
        { f: 72, label: "EMG", val: cEmg.checked ? (cFilt.checked ? 0.04 : 0.68) : 0, col: "#C62828" },
      ];
      peaks.forEach((pk) => {
        const bx = sx0 + (pk.f / 80) * sw;
        const bh = pk.val * (h - 58);
        ctx.fillStyle = pk.col;
        ctx.fillRect(bx - 5, h - 22 - bh, 10, bh);
        ctx.font = "600 9px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(pk.label, bx, h - 9);
      });
      ctx.textAlign = "left";
      ctx.fillStyle = "#1E8E5A";
      ctx.font = "700 10px Inter, sans-serif";
      ctx.fillText("Lolos 1–40 Hz", x1Hz + 6, 36);
    });
  }

  // 4. Animasi Pemotongan Segmen & Buang 1 detik pertama (Langkah 2.1)
  function mountEventSlicerAnim(canvas) {
    registerLoop("slicer_" + Math.random().toString(36).slice(2, 6), canvas, (t, cv) => {
      const { ctx, w, h } = setupCanvas(cv, 118);
      ctx.clearRect(0, 0, w, h);
      const padL = 16, padR = 16, bw = w - padL - padR;
      const phase = (t * 0.22) % 1;
      const curX = padL + phase * bw;

      ctx.fillStyle = "#1B2559";
      ctx.font = "700 11px Inter, sans-serif";
      ctx.fillText("Simulasi Pemotongan RestingState: Buang 1 detik transisi tiap ganti instruksi", padL, 17);

      const blocks = [
        { s: 0.02, e: 0.22, k: "EO", label: "Buka (20s)", col: "#2F7DE1" },
        { s: 0.24, e: 0.54, k: "EC", label: "Tutup (40s)", col: "#7C5CD6" },
        { s: 0.56, e: 0.76, k: "EO", label: "Buka (20s)", col: "#2F7DE1" },
        { s: 0.78, e: 0.98, k: "EC", label: "Tutup (40s)", col: "#7C5CD6" },
      ];
      const yBar = 32, hBar = 44;
      ctx.fillStyle = "#EAECEF";
      ctx.fillRect(padL, yBar, bw, hBar);

      blocks.forEach((b) => {
        const x0 = padL + b.s * bw;
        const x1 = padL + b.e * bw;
        const bufW = Math.min(18, (x1 - x0) * 0.14);
        // 1s buffer dibuang
        ctx.fillStyle = "#FDECEC";
        ctx.fillRect(x0, yBar, bufW, hBar);
        ctx.strokeStyle = "#C62828";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x0, yBar - 4); ctx.lineTo(x0, yBar + hBar + 4); ctx.stroke();

        // Bagian dipakai
        const fillProgress = Math.max(0, Math.min(1, (curX - (x0 + bufW)) / (x1 - x0 - bufW)));
        ctx.fillStyle = b.col + "33";
        ctx.fillRect(x0 + bufW, yBar, x1 - x0 - bufW, hBar);
        ctx.fillStyle = b.col;
        ctx.fillRect(x0 + bufW, yBar, (x1 - x0 - bufW) * fillProgress, hBar);

        ctx.fillStyle = fillProgress > 0.45 ? "#fff" : "#1D2330";
        ctx.font = "700 10.5px Inter, sans-serif";
        ctx.fillText(b.label, x0 + bufW + 6, yBar + 26);
      });

      // Playhead
      ctx.strokeStyle = "#1B2559";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(curX, yBar - 6); ctx.lineTo(curX, yBar + hBar + 10); ctx.stroke();

      ctx.fillStyle = "#5B6472";
      ctx.font = "600 10.5px Inter, sans-serif";
      ctx.fillText("Merah muda = 1 detik pertama setelah instruksi (dibuang karena anak baru berkedip/menyesuaikan diri)", padL, h - 10);
    });
  }

  // 5. Animasi Deteksi Noise Otot EMG 65-115 Hz (Langkah 2.2)
  function mountMuscleEMGAnim(canvas) {
    registerLoop("emg_" + Math.random().toString(36).slice(2, 6), canvas, (t, cv) => {
      const { ctx, w, h } = setupCanvas(cv, 130);
      ctx.clearRect(0, 0, w, h);
      const pad = 14, gw = w - 2 * pad;
      const burstCenter = 0.56;
      const scan = (t * 0.25) % 1;

      ctx.fillStyle = "#1B2559";
      ctx.font = "700 11px Inter, sans-serif";
      ctx.fillText("Animasi Deteksi Otot: Semburan Rahang/Dahi (65–115 Hz) → z-score > 4 di ≥10% kanal", pad, 16);

      // Baris atas: sinyal high-freq 65-115 Hz
      ctx.strokeStyle = "#5B6472";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i <= 240; i++) {
        const u = i / 240;
        const burst = Math.exp(-Math.pow((u - burstCenter) / 0.06, 2));
        const y = 44 + (3 + 18 * burst) * Math.sin(u * 210 + t * 14);
        const x = pad + u * gw;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Baris bawah: fraksi kanal z > 4
      const yBase = h - 18;
      const threshY = yBase - 22;
      ctx.fillStyle = "rgba(198, 40, 40, 0.22)";
      ctx.beginPath();
      ctx.moveTo(pad, yBase);
      for (let i = 0; i <= 160; i++) {
        const u = i / 160;
        const burst = Math.exp(-Math.pow((u - burstCenter) / 0.065, 2));
        const frac = 0.03 + 0.26 * burst;
        const py = yBase - frac * 140;
        ctx.lineTo(pad + u * gw, py);
      }
      ctx.lineTo(pad + gw, yBase);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#C62828";
      ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(pad, threshY); ctx.lineTo(pad + gw, threshY); ctx.stroke();
      ctx.setLineDash([]);

      // Moving detector window
      const sx = pad + scan * gw;
      const isMuscle = Math.abs(scan - burstCenter) < 0.07;
      ctx.fillStyle = isMuscle ? "rgba(198, 40, 40, 0.16)" : "rgba(59, 79, 196, 0.10)";
      ctx.fillRect(sx - 18, 22, 36, h - 36);
      ctx.fillStyle = isMuscle ? "#C62828" : "#1E8E5A";
      ctx.font = "800 10.5px Inter, sans-serif";
      ctx.fillText(isMuscle ? "⚠ OTOT TERDETEKSI (≥10% kanal)" : "✓ Normal (<10%)", Math.min(w - 205, Math.max(pad, sx - 18)), h - 4);
    });
  }

  // 6. Animasi Kanal Buruk & Interpolasi Tetangga (Langkah 2.4)
  function mountBadChannelAnim(container) {
    container.innerHTML = `
      <div class="anim-box">
        <div class="anim-header">
          <div class="anim-title">🧠 Simulasi Kanal Buruk & Interpolasi Spline Tetangga <span class="anim-tag">Interaktif</span></div>
          <div class="anim-controls">
            <button class="btn btn-sm btn-soft" data-mode="bad">1. Kanal Rusak (Datar)</button>
            <button class="btn btn-sm btn-primary" data-mode="interp">2. Interpolasi dari 6 Tetangga</button>
          </div>
        </div>
        <canvas class="anim-canvas" data-role="cv"></canvas>
      </div>
    `;
    let mode = "interp";
    const cv = container.querySelector('[data-role="cv"]');
    container.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        mode = btn.dataset.mode;
        container.querySelectorAll("[data-mode]").forEach((b) => {
          b.className = "btn btn-sm " + (b === btn ? "btn-primary" : "btn-soft");
        });
      });
    });

    registerLoop("kb_" + Math.random().toString(36).slice(2, 6), cv, (t, canvas) => {
      const { ctx, w, h } = setupCanvas(canvas, 150);
      ctx.clearRect(0, 0, w, h);
      const cx = 85, cy = h / 2 + 4, rad = 54;
      // Kepala skematik
      ctx.strokeStyle = "#8B95A5";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 8, cy - rad + 1); ctx.lineTo(cx, cy - rad - 9); ctx.lineTo(cx + 8, cy - rad + 1); ctx.stroke();

      const nbrs = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        nbrs.push({ x: cx + Math.cos(a) * 28, y: cy + Math.sin(a) * 28 });
      }
      if (mode === "interp") {
        nbrs.forEach((n, idx) => {
          const pulse = 0.35 + 0.65 * Math.abs(Math.sin(t * 3 - idx * 0.4));
          ctx.strokeStyle = `rgba(59, 79, 196, ${pulse.toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(cx, cy); ctx.stroke();
        });
        ctx.setLineDash([]);
      }
      nbrs.forEach((n) => {
        ctx.fillStyle = "#1E8E5A";
        ctx.beginPath(); ctx.arc(n.x, n.y, 5, 0, Math.PI * 2); ctx.fill();
      });
      // Kanal target di tengah
      ctx.fillStyle = mode === "bad" ? "#C62828" : "#3B4FC4";
      ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill();

      // Kanan: gelombang tetangga & hasil kanal target
      const gx = 175, gw = w - gx - 16;
      ctx.fillStyle = "#1B2559";
      ctx.font = "700 11px Inter, sans-serif";
      ctx.fillText(
        mode === "bad"
          ? "Kanal rusak: SD < 0,5 µV (datar) atau korelasi tetangga r < 0,4"
          : "Hasil interpolasi: V_pulih(t) = Σ w_j · V_tetangga_j(t)",
        gx, 20
      );
      // Sinyal tetangga (hijau tipis)
      ctx.strokeStyle = "#7FC8A9";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i <= 160; i++) {
        const u = i / 50 - t * 0.8;
        const y = 55 + 14 * Math.sin(2 * Math.PI * 3.1 * u) + 5 * Math.cos(2 * Math.PI * 5.2 * u);
        const x = gx + (i / 160) * gw;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = "#1E8E5A";
      ctx.font = "600 10px Inter, sans-serif";
      ctx.fillText("Rata-rata 6 tetangga sehat", gx, 38);

      // Sinyal kanal target
      ctx.strokeStyle = mode === "bad" ? "#C62828" : "#3B4FC4";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i <= 160; i++) {
        const u = i / 50 - t * 0.8;
        const y = mode === "bad"
          ? 110 + 0.7 * Math.sin(i * 1.7)
          : 110 + 14 * Math.sin(2 * Math.PI * 3.1 * u) + 5 * Math.cos(2 * Math.PI * 5.2 * u);
        const x = gx + (i / 160) * gw;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = mode === "bad" ? "#C62828" : "#3B4FC4";
      ctx.fillText(mode === "bad" ? "Kanal rusak (datar / lepas)" : "Kanal setelah diinterpolasi ✓", gx, 90);
    });
  }

  // 7. Animasi Referensi Rata-Rata & Resample 500 -> 250 Hz (Langkah 2.5)
  function mountAvgRefResampleAnim(canvas) {
    registerLoop("ref_" + Math.random().toString(36).slice(2, 6), canvas, (t, cv) => {
      const { ctx, w, h } = setupCanvas(cv, 132);
      ctx.clearRect(0, 0, w, h);
      const blend = 0.5 - 0.5 * Math.cos(t * 1.4); // 0 = ref Cz, 1 = avg ref
      const split = w * 0.5;
      const chNames = ["Fz", "F3", "Cz", "Pz", "O1"];
      const rawV = [12, 9, 0, -5, -11];
      const mu = rawV.reduce((a, b) => a + b, 0) / rawV.length; // +1

      ctx.fillStyle = "#1B2559";
      ctx.font = "700 11px Inter, sans-serif";
      ctx.fillText(`Referensi Rata-rata (t = ${(blend * 100).toFixed(0)}%)`, 12, 16);
      const y0 = h * 0.58;
      ctx.strokeStyle = "#888"; ctx.beginPath(); ctx.moveTo(12, y0); ctx.lineTo(split - 18, y0); ctx.stroke();

      chNames.forEach((nm, idx) => {
        const val = rawV[idx] - blend * mu * 3.5; // visual exaggerate shift
        const bx = 26 + idx * ((split - 60) / chNames.length);
        const bh = val * 2.5;
        ctx.fillStyle = nm === "Cz" ? "#7C5CD6" : "#3B4FC4";
        ctx.fillRect(bx, bh >= 0 ? y0 - bh : y0, 26, Math.abs(bh));
        ctx.fillStyle = "#1D2330";
        ctx.font = "700 10px Inter, sans-serif";
        ctx.fillText(nm, bx + 5, h - 8);
      });

      // Kanan: resample 500 -> 250 Hz
      const rx = split + 14, rw = w - rx - 14;
      ctx.fillStyle = "#1B2559";
      ctx.font = "700 11px Inter, sans-serif";
      ctx.fillText("Resample 500 Hz → 250 Hz (ambil tiap 2 sampel)", rx, 16);
      ctx.strokeStyle = "#CFD6E6";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const x = rx + (i / 40) * rw;
        const y = h * 0.56 + 24 * Math.sin(i * 0.32 - t * 2);
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
      for (let i = 0; i <= 40; i++) {
        const x = rx + (i / 40) * rw;
        const y = h * 0.56 + 24 * Math.sin(i * 0.32 - t * 2);
        const kept = i % 2 === 0;
        ctx.fillStyle = kept ? "#1E8E5A" : "#D1D6E0";
        ctx.beginPath(); ctx.arc(x, y, kept ? 4 : 2.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = "#1E8E5A";
      ctx.font = "600 10px Inter, sans-serif";
      ctx.fillText("Titik hijau = sampel disimpan (Nyquist 125 Hz > 40 Hz ✓)", rx, h - 8);
    });
  }

  // 8. Simulator ICA Memisahkan Kedipan Mata (Langkah 2.6 & Lab)
  function mountICALab(container) {
    container.innerHTML = `
      <div class="anim-box">
        <div class="anim-header">
          <div class="anim-title">👁️ Simulasi ICA: Memisahkan & Membuang Komponen Kedipan Mata <span class="anim-tag">Animasi Live</span></div>
          <div class="anim-controls">
            <label style="font-size:12px;font-weight:700;color:#C62828;display:flex;align-items:center;gap:5px;cursor:pointer">
              <input type="checkbox" class="ica-drop" checked /> Buang IC0 (Kedipan Mata)
            </label>
          </div>
        </div>
        <canvas class="anim-canvas" data-role="cv"></canvas>
        <div class="anim-caption">
          ICA mengurai sinyal frontal (kiri) menjadi komponen independen (tengah). Komponen <b>IC0</b> berkorelasi tinggi dengan sinyal mata (EOG), sehingga saat dicentang <b>Buang IC0</b>, lonjakan kedipan hilang dari sinyal bersih (kanan) tanpa merusak ritme otak!
        </div>
      </div>
    `;
    const cv = container.querySelector('[data-role="cv"]');
    const chk = container.querySelector(".ica-drop");
    registerLoop("ica_" + Math.random().toString(36).slice(2, 6), cv, (t, canvas) => {
      const { ctx, w, h } = setupCanvas(canvas, 155);
      ctx.clearRect(0, 0, w, h);
      const colW = (w - 40) / 3;
      const n = 110;
      const blink = (u) => {
        const p = ((u % 1) + 1) % 1;
        return 34 * Math.exp(-Math.pow((p - 0.35) / 0.055, 2)) + 30 * Math.exp(-Math.pow((p - 0.78) / 0.055, 2));
      };
      const brain = (u) => 8 * Math.sin(2 * Math.PI * 5.2 * u) + 5 * Math.sin(2 * Math.PI * 2.1 * u);

      // Panel 1: Campuran Frontal
      ctx.fillStyle = "#1B2559"; ctx.font = "700 10.5px Inter, sans-serif";
      ctx.fillText("1. Sinyal Frontal (Campur)", 10, 16);
      ctx.strokeStyle = "#5B6472"; ctx.lineWidth = 1.6; ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const u = i / n - t * 0.22;
        const x = 10 + (i / (n - 1)) * colW;
        const y = h * 0.62 - (blink(u) + brain(u));
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Panah
      ctx.fillStyle = "#3B4FC4"; ctx.font = "800 13px Inter, sans-serif";
      ctx.fillText("→", colW + 13, h * 0.55);

      // Panel 2: IC0 (Kedipan) & IC1 (Otak)
      const x2 = colW + 30;
      ctx.fillStyle = "#1B2559"; ctx.font = "700 10.5px Inter, sans-serif";
      ctx.fillText("2. Komponen ICA (W·x)", x2, 16);
      // IC0
      ctx.strokeStyle = chk.checked ? "#C62828" : "#E8912D";
      ctx.lineWidth = 1.6; ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const u = i / n - t * 0.22;
        const x = x2 + (i / (n - 1)) * colW;
        const y = 58 - blink(u) * 0.85;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = "#C62828"; ctx.font = "700 9.5px Inter, sans-serif";
      ctx.fillText(chk.checked ? "IC0 (Kedipan) → DINOLKAN ✕" : "IC0 (Kedipan) → Dipertahankan", x2, 74);

      // IC1
      ctx.strokeStyle = "#1E8E5A"; ctx.lineWidth = 1.6; ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const u = i / n - t * 0.22;
        const x = x2 + (i / (n - 1)) * colW;
        const y = 114 - brain(u);
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = "#1E8E5A"; ctx.fillText("IC1 (Aktivitas Otak) ✓", x2, 138);

      ctx.fillStyle = "#3B4FC4"; ctx.font = "800 13px Inter, sans-serif";
      ctx.fillText("→", x2 + colW + 4, h * 0.55);

      // Panel 3: Rekonstruksi bersih
      const x3 = x2 + colW + 20;
      ctx.fillStyle = "#1B2559"; ctx.font = "700 10.5px Inter, sans-serif";
      ctx.fillText("3. Hasil Rekonstruksi", x3, 16);
      ctx.strokeStyle = chk.checked ? "#2F7DE1" : "#C62828";
      ctx.lineWidth = 1.8; ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const u = i / n - t * 0.22;
        const x = x3 + (i / (n - 1)) * colW;
        const sig = brain(u) + (chk.checked ? 0 : blink(u));
        const y = h * 0.62 - sig;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = chk.checked ? "#1E8E5A" : "#C62828";
      ctx.font = "700 10px Inter, sans-serif";
      ctx.fillText(chk.checked ? "Lonjakan kedipan hilang ✓" : "Masih ada kedipan palsu!", x3, h - 10);
    });
  }

  // 9. Animasi Jendela Geser 2 Detik Overlap 50% (Langkah 2.7)
  function mountWindowSlideAnim(canvas) {
    registerLoop("win_" + Math.random().toString(36).slice(2, 6), canvas, (t, cv) => {
      const { ctx, w, h } = setupCanvas(cv, 128);
      ctx.clearRect(0, 0, w, h);
      const pad = 14, gw = w - 2 * pad;
      ctx.fillStyle = "#1B2559"; ctx.font = "700 11px Inter, sans-serif";
      ctx.fillText("Animasi Jendela 2 Detik (Overlap 50%): Tolak jendela amplitudo > T atau otot", pad, 16);

      const totalWins = 9;
      const activeWin = Math.floor(t * 1.4) % totalWins;
      const winW = gw / (totalWins * 0.5 + 0.5);
      const stepW = winW * 0.5;

      // Sinyal dengan 1 spike amplitudo di win 4
      ctx.strokeStyle = "#6C7689"; ctx.lineWidth = 1.4; ctx.beginPath();
      for (let i = 0; i <= 220; i++) {
        const u = i / 220;
        const spike = Math.exp(-Math.pow((u - 0.50) / 0.018, 2)) * 34;
        const y = 62 + 10 * Math.sin(u * 45) - spike;
        const x = pad + u * gw;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();

      for (let k = 0; k < totalWins; k++) {
        const x0 = pad + k * stepW;
        const bad = (k === 4 || k === 5);
        const isCur = (k === activeWin);
        ctx.fillStyle = bad ? "rgba(198,40,40,0.18)" : "rgba(30,142,90,0.14)";
        ctx.strokeStyle = isCur ? "#1B2559" : (bad ? "#C62828" : "#1E8E5A");
        ctx.lineWidth = isCur ? 2.4 : 1;
        const rowY = (k % 2 === 0) ? 26 : 64;
        ctx.fillRect(x0, rowY, winW, 34);
        ctx.strokeRect(x0, rowY, winW, 34);
        ctx.fillStyle = bad ? "#C62828" : "#1E8E5A";
        ctx.font = "700 9.5px Inter, sans-serif";
        ctx.fillText(bad ? "✕ Tolak" : "✓ Bersih", x0 + 6, rowY + 21);
      }
      ctx.fillStyle = "#5B6472"; ctx.font = "600 10px Inter, sans-serif";
      ctx.fillText("Jendela bergeser 1 detik (50% overlap): jendela kotor dibuang lokal tanpa membuang seluruh rekaman.", pad, h - 6);
    });
  }

  // 10. Simulator Hann Window + FFT (Langkah 3.1 & Lab)
  function mountHannFFTLab(container) {
    container.innerHTML = `
      <div class="anim-box">
        <div class="anim-header">
          <div class="anim-title">🔔 Simulasi Jendela Hann + FFT: Mencegah Kebocoran Spektrum <span class="anim-tag">Interaktif</span></div>
          <div class="anim-controls">
            <label style="font-size:12px;font-weight:700;color:#7C5CD6;display:flex;align-items:center;gap:5px;cursor:pointer">
              <input type="checkbox" class="hann-on" checked /> Kalikan Jendela Hann
            </label>
          </div>
        </div>
        <canvas class="anim-canvas" data-role="cv"></canvas>
        <div class="anim-caption">
          Bandingkan saat <b>Jendela Hann</b> dimatikan vs dinyalakan: ujung sinyal yang terputus mendadak menimbulkan pita samping (<i>spectral leakage</i>) pada FFT. Jendela Hann meruncingkan ujung ke nol sehingga puncak 10 Hz jauh lebih bersih!
        </div>
      </div>
    `;
    const cv = container.querySelector('[data-role="cv"]');
    const chk = container.querySelector(".hann-on");
    registerLoop("hann_" + Math.random().toString(36).slice(2, 6), cv, (t, canvas) => {
      const { ctx, w, h } = setupCanvas(canvas, 155);
      ctx.clearRect(0, 0, w, h);
      const mid = w * 0.52;
      const useH = chk.checked;
      const n = 128;

      ctx.fillStyle = "#1B2559"; ctx.font = "700 11px Inter, sans-serif";
      ctx.fillText("1. Jendela 2 detik (500 sampel) × w[n]", 10, 16);

      // Kurva envelope Hann
      if (useH) {
        ctx.strokeStyle = "rgba(124, 92, 214, 0.35)";
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const x = 10 + (i / (n - 1)) * (mid - 26);
          const hann = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
          const y = h * 0.56 - hann * 44;
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Sinyal
      ctx.strokeStyle = useH ? "#7C5CD6" : "#B86E00";
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const u = i / n;
        const hann = useH ? (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1))) : 1;
        const val = Math.sin(2 * Math.PI * 10.3 * u + t * 2.5) * hann;
        const x = 10 + u * (mid - 26);
        const y = h * 0.56 - val * 40;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Kanan: Spektrum FFT
      const sx = mid + 14, sw = w - sx - 14;
      ctx.fillStyle = "#1B2559"; ctx.font = "700 11px Inter, sans-serif";
      ctx.fillText("2. Periodogram FFT (Δf = 0,5 Hz)", sx, 16);

      const bins = 28;
      for (let k = 1; k <= bins; k++) {
        const f = k * 0.75;
        const dist = Math.abs(f - 10.3);
        const amp = useH
          ? Math.exp(-Math.pow(dist / 0.9, 2))
          : Math.min(1, 0.95 / (1 + Math.pow(dist / 0.7, 1.4)) + 0.16 / (0.6 + dist));
        const bx = sx + ((k - 1) / bins) * sw;
        const bw = Math.max(3, sw / bins - 2);
        const bh = amp * (h - 54);
        ctx.fillStyle = dist < 1.2 ? "#7C5CD6" : (useH ? "#B8C2E0" : "#E8912D");
        ctx.fillRect(bx, h - 22 - bh, bw, bh);
      }
      ctx.fillStyle = "#5B6472"; ctx.font = "600 10px Inter, sans-serif";
      ctx.fillText(useH ? "Energi terfokus di 10 Hz (kebocoran minimal ✓)" : "Energi bocor ke frekuensi tetangga!", sx, h - 6);
    });
  }

  // 11. Simulator Welch Averaging K=1..25 (Langkah 3.2 & Lab)
  function mountWelchAvgLab(container) {
    container.innerHTML = `
      <div class="anim-box">
        <div class="anim-header">
          <div class="anim-title">📊 Simulasi Metode Welch: Merata-ratakan <span class="w-k">15</span> Jendela <span class="anim-tag">Interaktif</span></div>
          <div class="anim-controls">
            <input type="range" class="slider w-slider" min="1" max="25" value="1" />
            <button class="btn btn-sm btn-primary w-play">▶ Animasi Otomatis</button>
          </div>
        </div>
        <canvas class="anim-canvas" data-role="cv"></canvas>
        <div class="anim-caption">
          Satu periodogram (K = 1) sangat bergerigi karena fluktuasi acak. Geser slider <b>atau tekan Animasi Otomatis</b> untuk melihat bagaimana rata-rata Welch semakin halus seiring bertambahnya jendela K!
        </div>
      </div>
    `;
    const cv = container.querySelector('[data-role="cv"]');
    const slider = container.querySelector(".w-slider");
    const kSpan = container.querySelector(".w-k");
    const btnPlay = container.querySelector(".w-play");
    let autoPlay = true;

    // Precompute deterministic noisy spectra
    const freqs = [];
    for (let f = 1; f <= 35; f += 0.5) freqs.push(f);
    const specs = [];
    for (let j = 0; j < 25; j++) {
      specs.push(freqs.map((f, fi) => {
        const base = 18 / Math.pow(f, 0.9) + 12 * Math.exp(-Math.pow((f - 10.2) / 1.4, 2));
        const noise = 0.55 + 0.9 * Math.abs(Math.sin((j + 1) * 12.9898 + (fi + 1) * 78.233));
        return base * noise;
      }));
    }

    btnPlay.addEventListener("click", () => {
      autoPlay = !autoPlay;
      btnPlay.textContent = autoPlay ? "⏸ Jeda" : "▶ Animasi Otomatis";
    });
    slider.addEventListener("input", () => {
      autoPlay = false;
      btnPlay.textContent = "▶ Animasi Otomatis";
    });

    registerLoop("welch_" + Math.random().toString(36).slice(2, 6), cv, (t, canvas) => {
      if (autoPlay) {
        const kAuto = 1 + (Math.floor(t * 3.5) % 25);
        slider.value = String(kAuto);
      }
      const K = parseInt(slider.value, 10);
      kSpan.textContent = K;

      const { ctx, w, h } = setupCanvas(canvas, 160);
      ctx.clearRect(0, 0, w, h);
      const padL = 36, padR = 16, padT = 22, padB = 22;
      const gw = w - padL - padR, gh = h - padT - padB;
      const maxY = 26;

      // Grid
      ctx.strokeStyle = "#ECEFF6"; ctx.lineWidth = 1;
      [5, 10, 15, 20].forEach((v) => {
        const y = padT + gh - (v / maxY) * gh;
        ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      });

      // Individual jendela
      for (let j = 0; j < K; j++) {
        ctx.strokeStyle = j === K - 1 ? "rgba(232,145,45,0.65)" : "rgba(170,178,195,0.4)";
        ctx.lineWidth = j === K - 1 ? 1.4 : 0.8;
        ctx.beginPath();
        freqs.forEach((f, i) => {
          const x = padL + ((f - 1) / 34) * gw;
          const y = padT + gh - Math.min(1, specs[j][i] / maxY) * gh;
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        });
        ctx.stroke();
      }

      // Mean Welch
      ctx.strokeStyle = "#3B4FC4";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      freqs.forEach((f, i) => {
        let sum = 0;
        for (let j = 0; j < K; j++) sum += specs[j][i];
        const avg = sum / K;
        const x = padL + ((f - 1) / 34) * gw;
        const y = padT + gh - Math.min(1, avg / maxY) * gh;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.stroke();

      ctx.fillStyle = "#1B2559"; ctx.font = "700 11px Inter, sans-serif";
      ctx.fillText(`Biru tebal = Rata-rata ${K} jendela (varians turun ~ 1/${K})`, padL, 14);
      ctx.fillStyle = "#5B6472"; ctx.font = "600 10px Inter, sans-serif";
      ctx.fillText("1 Hz", padL, h - 6);
      ctx.fillText("10 Hz (Puncak Alfa)", padL + (9 / 34) * gw - 35, h - 6);
      ctx.fillText("35 Hz", w - padR - 28, h - 6);
    });
  }

  // 12. Simulator Interaktif Subband, TBR & Efek Berger (Langkah 3.4 & Lab)
  function mountSubbandTBRSim(container) {
    container.innerHTML = `
      <div class="anim-box">
        <div class="anim-header">
          <div class="anim-title">⚖️ Laboratorium TBR & Pita Gelombang (Theta / Beta Ratio) <span class="anim-tag">Interaktif</span></div>
          <div class="anim-controls">
            <button class="btn btn-sm btn-soft" data-preset="EC">Preset: Mata Tertutup</button>
            <button class="btn btn-sm btn-soft" data-preset="VID">Preset: Video</button>
            <button class="btn btn-sm btn-soft" data-preset="TASK">Preset: Tugas Kognitif</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:10px">
          <div>
            <label style="font-size:12px;font-weight:700;color:#B86E00">Theta (4–8 Hz): <span class="v-th">8,0</span> µV²</label>
            <input type="range" class="slider s-th" min="2" max="20" step="0.5" value="8" style="width:100%" />
          </div>
          <div>
            <label style="font-size:12px;font-weight:700;color:#1E8E5A">Alfa (8–13 Hz): <span class="v-al">12,0</span> µV²</label>
            <input type="range" class="slider s-al" min="2" max="25" step="0.5" value="12" style="width:100%" />
          </div>
          <div>
            <label style="font-size:12px;font-weight:700;color:#C62828">Beta (13–30 Hz): <span class="v-be">5,0</span> µV²</label>
            <input type="range" class="slider s-be" min="2" max="20" step="0.5" value="5" style="width:100%" />
          </div>
        </div>
        <canvas class="anim-canvas" data-role="cv"></canvas>
        <div class="anim-caption" data-role="cap"></div>
      </div>
    `;
    const cv = container.querySelector('[data-role="cv"]');
    const sTh = container.querySelector(".s-th"), sAl = container.querySelector(".s-al"), sBe = container.querySelector(".s-be");
    const vTh = container.querySelector(".v-th"), vAl = container.querySelector(".v-al"), vBe = container.querySelector(".v-be");
    const cap = container.querySelector('[data-role="cap"]');

    const presets = { EC: [9, 19, 4.5], VID: [11, 8, 5.5], TASK: [6.5, 5.5, 9.5] };
    container.querySelectorAll("[data-preset]").forEach((b) => {
      b.addEventListener("click", () => {
        const p = presets[b.dataset.preset];
        sTh.value = p[0]; sAl.value = p[1]; sBe.value = p[2];
      });
    });

    registerLoop("tbrsim_" + Math.random().toString(36).slice(2, 6), cv, (t, canvas) => {
      const th = parseFloat(sTh.value), al = parseFloat(sAl.value), be = parseFloat(sBe.value);
      vTh.textContent = th.toFixed(1).replace(".", ",");
      vAl.textContent = al.toFixed(1).replace(".", ",");
      vBe.textContent = be.toFixed(1).replace(".", ",");
      const tbr = th / be;
      cap.innerHTML = `<b>TBR = ${th.toFixed(1).replace(".", ",")} ÷ ${be.toFixed(1).replace(".", ",")} = ${tbr.toFixed(2).replace(".", ",")}</b> · ` +
        (tbr > 1.8 ? "Theta dominan (kondisi lebih santai / melamun)." : tbr < 1.0 ? "Beta dominan (kondisi siaga / fokus kognitif)." : "Keseimbangan sedang antara theta dan beta.");

      const { ctx, w, h } = setupCanvas(canvas, 155);
      ctx.clearRect(0, 0, w, h);
      const midX = w * 0.54;

      // Kiri: Sinyal gabungan
      ctx.fillStyle = "#1B2559"; ctx.font = "700 11px Inter, sans-serif";
      ctx.fillText("Gelombang Otak Hasil Campuran", 10, 16);
      ctx.strokeStyle = "#3B4FC4"; ctx.lineWidth = 1.9; ctx.beginPath();
      for (let i = 0; i <= 150; i++) {
        const u = i / 60 - t * 0.6;
        const y = Math.sqrt(th) * 4.5 * Math.sin(2 * Math.PI * 2.2 * u) +
                  Math.sqrt(al) * 4.2 * Math.sin(2 * Math.PI * 4.1 * u) +
                  Math.sqrt(be) * 3.5 * Math.sin(2 * Math.PI * 7.8 * u);
        const x = 10 + (i / 150) * (midX - 24);
        const py = h * 0.56 - y;
        i === 0 ? ctx.moveTo(x, py) : ctx.lineTo(x, py);
      }
      ctx.stroke();

      // Kanan: Spektrum & Meter TBR
      const rx = midX + 12, rw = w - rx - 14;
      ctx.fillStyle = "#1B2559"; ctx.font = "700 11px Inter, sans-serif";
      ctx.fillText("Spektrum Pita & Rasio TBR", rx, 16);
      const bars = [
        { name: "Theta", val: th, col: "#F2C14E" },
        { name: "Alfa", val: al, col: "#7FC8A9" },
        { name: "Beta", val: be, col: "#F28B82" },
      ];
      bars.forEach((b, i) => {
        const bx = rx + i * 62;
        const bh = (b.val / 25) * 86;
        ctx.fillStyle = b.col;
        ctx.fillRect(bx, h - 26 - bh, 42, bh);
        ctx.fillStyle = "#1D2330"; ctx.font = "700 10.5px Inter, sans-serif";
        ctx.fillText(b.name, bx + 4, h - 10);
      });

      // Gauge TBR
      const gx = rx + 205;
      if (w - gx > 70) {
        ctx.fillStyle = "#F4F6FB";
        ctx.fillRect(gx, 36, w - gx - 18, 92);
        ctx.strokeStyle = "#D2DAF7";
        ctx.strokeRect(gx, 36, w - gx - 18, 92);
        ctx.fillStyle = "#5B6472"; ctx.font = "700 10.5px Inter, sans-serif";
        ctx.fillText("TBR (θ/β)", gx + 10, 56);
        ctx.fillStyle = tbr > 1.8 ? "#E8912D" : (tbr < 1.0 ? "#2BA66B" : "#3B4FC4");
        ctx.font = "800 24px Inter, sans-serif";
        ctx.fillText(tbr.toFixed(2).replace(".", ","), gx + 10, 88);
        ctx.fillStyle = "#5B6472"; ctx.font = "600 10px Inter, sans-serif";
        ctx.fillText(tbr > 1.8 ? "Santai" : (tbr < 1.0 ? "Fokus" : "Sedang"), gx + 10, 112);
      }
    });
  }

  // 13. Animasi Efek Berger (Langkah 3.5)
  function mountBergerAnim(canvas) {
    registerLoop("berger_" + Math.random().toString(36).slice(2, 6), canvas, (t, cv) => {
      const { ctx, w, h } = setupCanvas(cv, 128);
      ctx.clearRect(0, 0, w, h);
      const isClosed = Math.floor(t / 3.0) % 2 === 0;
      const pad = 14, gw = w * 0.56;
      ctx.fillStyle = isClosed ? "#7C5CD6" : "#2F7DE1";
      ctx.font = "800 11.5px Inter, sans-serif";
      ctx.fillText(
        isClosed ? "FASE 1: MATA TERTUTUP → Ritme Alfa (8–13 Hz) Oksipital KUAT" : "FASE 2: MATA TERBUKA → Alfa Langsung Turun (Efek Berger!)",
        pad, 17
      );

      ctx.strokeStyle = isClosed ? "#7C5CD6" : "#2F7DE1";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 160; i++) {
        const u = i / 50 - t * 0.85;
        const amp = isClosed ? 24 : 7;
        const y = h * 0.58 + amp * Math.sin(2 * Math.PI * 4.2 * u) + 3 * Math.sin(2 * Math.PI * 8.1 * u);
        const x = pad + (i / 160) * gw;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Kanan: Bar perbandingan daya alfa
      const rx = pad + gw + 24;
      ctx.fillStyle = "#7C5CD6";
      ctx.fillRect(rx, h - 22 - 72, 46, 72);
      ctx.fillStyle = "#2F7DE1";
      ctx.fillRect(rx + 64, h - 22 - 26, 46, 26);
      ctx.fillStyle = "#1D2330"; ctx.font = "700 10px Inter, sans-serif";
      ctx.fillText("Tutup", rx + 8, h - 7);
      ctx.fillText("Buka", rx + 73, h - 7);
      ctx.fillStyle = "#1E8E5A"; ctx.font = "800 11px Inter, sans-serif";
      ctx.fillText("▼ Turun > 20%", rx + 124, h * 0.58);
    });
  }

  // 14. Animasi Peringkat Friedman (Langkah 4.3)
  function mountFriedmanRankAnim(canvas) {
    registerLoop("fried_" + Math.random().toString(36).slice(2, 6), canvas, (t, cv) => {
      const { ctx, w, h } = setupCanvas(cv, 134);
      ctx.clearRect(0, 0, w, h);
      const pad = 14;
      ctx.fillStyle = "#1B2559"; ctx.font = "700 11px Inter, sans-serif";
      ctx.fillText("Animasi Uji Friedman: Tiap anak memberi peringkat 1–4 pada 4 kondisi", pad, 16);

      const cols = ["Tutup", "Buka", "Video", "Tugas"];
      const colCols = ["#7C5CD6", "#2F7DE1", "#E8912D", "#2BA66B"];
      const sampleRanks = [
        [3, 2, 4, 1],
        [3, 2, 4, 1],
        [2, 3, 4, 1],
        [4, 2, 3, 1],
      ];
      const step = Math.floor(t * 1.1) % 5; // 0..4 rows highlighted
      const cw = Math.min(82, (w - 130) / 4);

      cols.forEach((c, j) => {
        ctx.fillStyle = colCols[j];
        ctx.font = "700 10.5px Inter, sans-serif";
        ctx.fillText(c, pad + 68 + j * cw, 34);
      });

      const sums = [0, 0, 0, 0];
      sampleRanks.forEach((row, r) => {
        const y = 48 + r * 20;
        const lit = r < step;
        ctx.fillStyle = lit ? "#1B2559" : "#9AA5B1";
        ctx.font = "600 10.5px Inter, sans-serif";
        ctx.fillText(`Anak ${r + 1}`, pad, y + 6);
        row.forEach((rk, j) => {
          if (lit) sums[j] += rk;
          ctx.fillStyle = lit ? colCols[j] + "28" : "#F2F4F8";
          ctx.fillRect(pad + 64 + j * cw, y - 6, cw - 8, 16);
          ctx.fillStyle = lit ? "#1D2330" : "#B0B7C3";
          ctx.fillText(lit ? `Rank ${rk}` : "…", pad + 72 + j * cw, y + 6);
        });
      });

      ctx.fillStyle = "#1B2559"; ctx.font = "800 10.5px Inter, sans-serif";
      ctx.fillText("Jumlah R_j:", pad, h - 8);
      sums.forEach((s, j) => {
        ctx.fillStyle = colCols[j];
        ctx.fillText(String(s), pad + 82 + j * cw, h - 8);
      });
    });
  }

  // 15. Perbandingan Sinyal Bergerak: EEG Mentah (Raw) vs Hasil Olahan Tiap Tahap
  function mountRawVsProcessedComparison(container, opts = {}) {
    const stepsList = [
      ["1.1","1.1 Berkas"],["1.2","1.2 Seleksi"],["1.3","1.3 Rekaman"],["1.4","1.4 Events"],
      ["2.1","2.1 Potong"],["2.2","2.2 Otot EMG"],["2.3","2.3 Filter"],["2.4","2.4 Kanal"],["2.5","2.5 Referensi"],["2.6","2.6 ICA"],["2.7","2.7 Jendela"],
      ["3.1","3.1 PSD Welch"],["3.2","3.2 Daerah"],["3.3","3.3 Subband"],["3.4","3.4 TBR"],["3.5","3.5 Alfa"],["3.6","3.6 Ringkasan"],
      ["4.1","4.1 Deskripsi"],["4.2","4.2 Asumsi"],["4.3","4.3 Friedman"],["4.4","4.4 Pasangan"],["4.5","4.5 Koreksi"],["4.6","4.6 Efek"],["4.7","4.7 Laporan"],
    ].map(([code,label])=>({code,label}));
    let activeCode = opts.initialStep || "2.3";
    let speed = 1.0;
    let paused = false;
    let simTime = 0;
    let lastTs = performance.now();

    const descriptions = {
      "1.1":"Kenali berkas EEG .set, metadata _eeg.json, kanal _channels.tsv, dan penanda _events.tsv.",
      "1.2":"Periksa apakah satu peserta memiliki tiga rekaman yang dipakai pada contoh ini.",
      "1.3":"Lihat asal rekaman EEG sebelum pembersihan. Sinyal yang tampil berasal dari dataset peserta ini.",
      "1.4":"Penanda events menentukan bagian waktu yang dipilih untuk tiap kondisi.",
      "2.1":opts.cutMode === "resting" ? "RestingState: bagian setelah instruksi dibagi menjadi segmen; satu detik transisi pertama dibuang. Garis vertikal menunjukkan batas potongan pada sinyal." : "Sinyal video/tugas dipilih berdasarkan penanda events; garis vertikal menunjukkan awal dan akhir segmen yang dipakai.",
      "2.2":"Pemeriksaan artefak otot menandai jendela yang terkontaminasi.",
      "2.3":"Band-pass membatasi sinyal pada 1–40 Hz untuk analisis ini.",
      "2.4":"Kanal bermasalah diperiksa sebelum analisis; penanganannya dijelaskan pada kartu langkah.",
      "2.5":"Sinyal direferensikan ulang dan disampling ulang menjadi 250 Hz.",
      "2.6":"ICA digunakan untuk mengenali komponen artefak mata; cek ringkasan proses sebelum menafsirkan.",
      "2.7":"Sinyal dibagi menjadi jendela 2 detik dengan overlap 50%; jendela kotor dikeluarkan.",
      "3.1":"Grafik menunjukkan sinyal bersih dari peserta. PSD Welch menghitung distribusi dayanya terhadap frekuensi.",
      "3.2":"Pilih daerah kanal pada kontrol untuk melihat bagaimana nilai diringkas per ROI.",
      "3.3":"Subband adalah rentang frekuensi yang dihitung dari PSD, bukan kanal tambahan di file mentah.",
      "3.4":"TBR dihitung sebagai daya theta dibagi daya beta; nilainya bukan diagnosis klinis.",
      "3.5":"Pemeriksaan alfa Berger membutuhkan kanal oksipital; jangan simpulkan dari ROI frontal saja.",
      "3.6":"Ringkasan fitur hanya menggambarkan peserta contoh ini.",
      "4.1":"Statistik kelompok memerlukan beberapa peserta dengan empat kondisi lengkap.",
      "4.2":"Periksa asumsi dan kelengkapan pasangan sebelum memilih uji statistik.",
      "4.3":"Uji Friedman membandingkan empat kondisi berpasangan pada kelompok yang sama.",
      "4.4":"Uji Wilcoxon membandingkan pasangan kondisi.",
      "4.5":"Koreksi multipel diperlukan saat menguji banyak pasangan.",
      "4.6":"Ukuran efek membantu menilai besar perbedaan, bukan hanya nilai p.",
      "4.7":"Contoh web ini satu peserta; hasil uji kelompok tidak tersedia sampai data nyata kelompok dimasukkan."
    };

    container.innerHTML = `
      <div class="anim-box compare-live-box">
        <div class="anim-header">
          <div class="anim-title">⚡ Perbandingan Sinyal EEG Bergerak: Mentah (Raw) vs Hasil Olahan <span class="anim-tag">${opts.dataLabel || (opts.samples ? "Data " + (opts.sid || "Aktif") : "Simulasi Real-time")}</span></div>
          <div class="anim-controls">
            <button class="btn btn-sm btn-primary cmp-play">⏸ Jeda</button>
            <select class="select cmp-speed" style="padding:4px 8px;font-size:12px">
              <option value="0.5">0.5×</option>
              <option value="1" selected>1×</option>
              <option value="2">2×</option>
            </select>
          </div>
        </div>
        <div class="cmp-grid">
          <div class="cmp-col">
            <div class="cmp-col-head raw">🔴 Sinyal EEG Benar-Benar Mentah (Raw)</div>
            <canvas class="anim-canvas" data-role="cv-raw"></canvas>
          </div>
          <div class="cmp-col">
            <div class="cmp-col-head proc" data-role="proc-head">🟢 Hasil Olahan · Tahap ${activeCode}</div>
            <canvas class="anim-canvas" data-role="cv-proc"></canvas>
          </div>
        </div>
        <div class="anim-caption" data-role="cmp-cap">${descriptions[activeCode] || ""}</div>
      </div>
    `;

    const cvRaw = container.querySelector('[data-role="cv-raw"]');
    const cvProc = container.querySelector('[data-role="cv-proc"]');
    const procHead = container.querySelector('[data-role="proc-head"]');
    const capEl = container.querySelector('[data-role="cmp-cap"]');
    const btnPlay = container.querySelector(".cmp-play");
    const selSpeed = container.querySelector(".cmp-speed");

    function setStep(code, notify = true) {
      const normalized = stepsList.find((s) => s.code === code) ? code : "2.3";
      activeCode = normalized;
      if (activeCode === "2.1" && opts.cutMode === "resting" && smp?.cut_preview?.length) simTime = 0;
      const found = stepsList.find((s) => s.code === activeCode);
      procHead.textContent = `🟢 Hasil Olahan · ${found ? found.label : activeCode}`;
      capEl.textContent = descriptions[activeCode] || "";
      if (notify && typeof opts.onStep === "function") opts.onStep(activeCode);
    }

    btnPlay.addEventListener("click", () => {
      paused = !paused;
      btnPlay.textContent = paused ? "▶ Putar" : "⏸ Jeda";
    });
    selSpeed.addEventListener("change", () => { speed = parseFloat(selSpeed.value); });

    // Sintesis / sampling deterministik sinyal mentah & olahan pada waktu kontinu tau (detik)
    const smp = opts.samples;
    function sampleAt(tau, kind, useCutPreview = false) {
      const series = useCutPreview && kind === "raw" && smp?.cut_preview?.length ? smp.cut_preview : smp?.raw;
      const len = series?.length || 0;
      if (len > 200) {
        const idx = ((Math.floor(tau * smp.fs) % len) + len) % len;
        if (kind === "raw") return useCutPreview && smp.cut_preview?.length ? smp.cut_preview[idx] : (smp.raw_with_dc || smp.raw)[idx];
        if (kind === "filt") return smp.filt[idx];
        if (kind === "pre_ica") return smp.pre_ica[idx];
        return smp.clean[idx];
      }
      const brain = 9 * Math.sin(2 * Math.PI * 10.2 * tau) + 6 * Math.sin(2 * Math.PI * 5.8 * tau) + 3.5 * Math.sin(2 * Math.PI * 19.5 * tau);
      const drift = 24 * Math.sin(2 * Math.PI * 0.25 * tau) + 12;
      const hum = 6 * Math.sin(2 * Math.PI * 58 * tau);
      const phase = ((tau % 4.0) + 4.0) % 4.0;
      const blink = 42 * Math.exp(-Math.pow((phase - 1.3) / 0.11, 2));
      const emg = (phase > 2.6 && phase < 3.1) ? 16 * Math.sin(2 * Math.PI * 74 * tau) : 0;
      if (kind === "raw") return brain + drift + hum + blink + emg;
      if (kind === "filt") return brain + blink + (phase > 2.6 && phase < 3.1 ? 3 * Math.sin(2 * Math.PI * 28 * tau) : 0);
      if (kind === "pre_ica") return brain + blink;
      return brain;
    }

    registerLoop("cmp_" + Math.random().toString(36).slice(2, 6), cvRaw, (_dt, _c) => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const winSec = 4.0;
      const nPts = 240;
      if (!paused) {
        const duration = smp?.fs && smp?.raw?.length ? smp.raw.length / smp.fs : 60;
        if (activeCode === "2.1" && opts.cutMode === "resting" && smp?.cut_preview?.length) simTime = 0;
        else simTime = (simTime + dt * speed) % Math.max(0.1, duration - winSec);
      }

      // 1. Kiri: Sinyal EEG Benar-Benar Mentah (selalu bergerak)
      {
        const { ctx, w, h } = setupCanvas(cvRaw, 280);
        ctx.clearRect(0, 0, w, h);
        const padL = 48, padR = 14, padT = 30, padB = 26;
        const gw = w - padL - padR, gh = h - padT - padB;
        const cutStep = activeCode === "2.1" && opts.cutMode === "resting" && !!smp?.cut_preview?.length;
        const tStart = simTime;
        const values = Array.from({length:nPts},(_,i)=>sampleAt(tStart+(i/(nPts-1))*winSec,"raw",cutStep));
        const vmax = Math.max(10,...values.map(Math.abs))*1.18;
        const yOf = v => padT + gh/2 - (v/vmax)*(gh/2);

        ctx.strokeStyle = "#F0F2F7"; ctx.lineWidth = 1;
        const midY = padT + gh / 2;
        ctx.beginPath(); ctx.moveTo(padL, midY); ctx.lineTo(w - padR, midY); ctx.stroke();

        // Garis drift DC
        ctx.fillStyle = "#B86E00"; ctx.font = "600 10px Inter, sans-serif";
        ctx.fillText(cutStep ? "Awal instruksi: transisi masih tercampur" : "Raw: drift, listrik, kedipan, dan otot masih ada", padL, 18);
        ctx.fillStyle = "rgba(198,40,40,0.13)";
        if (cutStep) ctx.fillRect(padL,padT,gw/winSec,gh);
        ctx.fillStyle = "#5B6472";
        ctx.fillText(`+${vmax.toFixed(0)} µV`, 2, padT + 10);
        ctx.fillText(`−${vmax.toFixed(0)} µV`, 2, padT + gh);

        ctx.strokeStyle = "#C62828"; ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i < nPts; i++) {
          const v = values[i];
          const x = padL + (i / (nPts - 1)) * gw;
          const y = yOf(v);
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();

        ctx.fillStyle = "#5B6472"; ctx.font = "600 10px Inter, sans-serif";
        if (cutStep) {
          const xb = padL + gw / winSec;
          ctx.strokeStyle="#B42318"; ctx.setLineDash([5,4]); ctx.lineWidth=1.5;
          ctx.beginPath(); ctx.moveTo(xb,padT); ctx.lineTo(xb,padT+gh); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle="#B42318"; ctx.fillText("transisi 1 s dibuang",padL+5,padT+17);
        }
        ctx.fillText(`t = ${simTime.toFixed(1)} s → ${(simTime + winSec).toFixed(1)} s`, padL, h - 7);
      }

      // 2. Kanan: Sinyal Hasil Olahan sesuai tahap aktif
      {
        const { ctx, w, h } = setupCanvas(cvProc, 280);
        ctx.clearRect(0, 0, w, h);
        const padL = 48, padR = 14, padT = 30, padB = 26;
        const gw = w - padL - padR, gh = h - padT - padB;



        if (activeCode.startsWith("4.")) {
          ctx.fillStyle = "#1B2559"; ctx.font = "700 13px Inter, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("Statistik kelompok belum dihitung", w / 2, h / 2 - 8);
          ctx.font = "12px Inter, sans-serif";
          ctx.fillText("Contoh ini hanya memuat satu peserta", w / 2, h / 2 + 14);
          ctx.textAlign = "left";
          return;
        }

        // Waveform stages (1, 2.1 - 2.7)
        const cutStep = activeCode === "2.1" && opts.cutMode === "resting" && !!smp?.cut_preview?.length;
        const kind = activeCode.startsWith("1.") || activeCode === "2.1" || activeCode === "2.2" ? "raw" : ["2.3","2.4","2.5"].includes(activeCode) ? "filt" : "clean";
        const offset = 0;
        const values = Array.from({length:nPts},(_,i)=>sampleAt(simTime+offset+(i/(nPts-1))*winSec,kind,cutStep));
        const vmax = Math.max(10,...values.map(Math.abs))*1.18;
        const yOf = v => padT + gh/2 - (v/vmax)*(gh/2);
        const midY=padT+gh/2;
        ctx.strokeStyle = "#F0F2F7"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(padL, midY); ctx.lineTo(w - padR, midY); ctx.stroke();

        // Highlight regions per step
        if (activeCode === "2.1" && opts.samples) {
          ctx.fillStyle = cutStep ? "rgba(198,40,40,0.12)" : "rgba(30,142,90,0.10)";
          ctx.fillRect(padL,padT,cutStep ? gw/winSec : gw,gh);
          if (cutStep) { ctx.fillStyle = "rgba(30,142,90,0.08)"; ctx.fillRect(padL+gw/winSec,padT,gw-gw/winSec,gh); }
          ctx.fillStyle = cutStep ? "#B42318" : "#1E8E5A"; ctx.font = "700 10px Inter, sans-serif";
          ctx.fillText(cutStep ? "0–1 s: transisi dibuang" : "Rentang segmen terpilih dari events",padL+4,padT+16);
          ctx.strokeStyle = cutStep ? "#B42318" : "#1E8E5A"; ctx.setLineDash([5,4]); ctx.lineWidth=1.4;
          ctx.beginPath();
          if (cutStep) { const xb=padL+gw/winSec; ctx.moveTo(xb,padT); ctx.lineTo(xb,padT+gh); }
          else { ctx.moveTo(padL,padT); ctx.lineTo(padL,padT+gh); ctx.moveTo(padL+gw,padT); ctx.lineTo(padL+gw,padT+gh); }
          ctx.stroke(); ctx.setLineDash([]);
        }
        if (!smp && (activeCode === "2.2" || activeCode === "2.7")) {
          for (let i = 0; i < nPts; i += 6) {
            const tau = simTime + (i / nPts) * winSec;
            const ph = ((tau % 4.0) + 4.0) % 4.0;
            if ((activeCode === "2.2" && ph > 2.6 && ph < 3.1) || (activeCode === "2.7" && ph > 1.0 && ph < 1.6)) {
              const x = padL + (i / nPts) * gw;
              ctx.fillStyle = activeCode === "2.2" ? "rgba(232,145,45,0.22)" : "rgba(198,40,40,0.18)";
              ctx.fillRect(x, padT, (6 / nPts) * gw + 1, gh);
            }
          }
        }

        const color =
          kind === "raw" ? "#7C5CD6" : kind === "filt" ? "#2F7DE1" : "#1E8E5A";

        if (activeCode === "2.4") {
          // Tunjukkan garis datar kanal rusak (abu putus) lalu hasil interpolasi biru
          ctx.strokeStyle = "#C62828"; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(padL, midY); ctx.lineTo(w - padR, midY); ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.strokeStyle = color; ctx.lineWidth = 1.8;
        ctx.beginPath();
        let hasPoint = false;
        for (let i = 0; i < nPts; i++) {
          if (cutStep && i < Math.ceil(nPts / winSec)) continue;
          const tau = simTime + offset + (i / nPts) * winSec;
          const v = sampleAt(tau, kind, cutStep);
          const x = padL + (i / (nPts - 1)) * gw;
          const y = yOf(v);
          if (!hasPoint) { ctx.moveTo(x, y); hasPoint = true; } else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Resample dots on 2.5
        if (activeCode === "2.5") {
          ctx.fillStyle = "#1E8E5A";
          for (let i = 0; i < nPts; i += 8) {
            const tau = simTime + (i / nPts) * winSec;
            const v = sampleAt(tau, kind);
            const x = padL + (i / (nPts - 1)) * gw;
            const y = yOf(v);
            ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill();
          }
        }

        ctx.fillStyle = "#1E8E5A"; ctx.font = "700 10px Inter, sans-serif";
        const tagMsg = {
          "1": "Penanda waktu (events) siap dipotong",
          "2.1": cutStep ? "Segmen RestingState · detik transisi dibuang" : "Segmen terpilih dari penanda events",
          "2.2": "Area otot 65–115 Hz ditandai",
          "2.3": "Drift <1 Hz & 60 Hz hilang ✓",
          "2.4": "Kanal datar diinterpolasi dari tetangga ✓",
          "2.5": "Average Ref + titik 250 Hz ✓",
          "2.6": "Lonjakan kedipan mata (IC0) dibuang ✓",
          "2.7": "Jendela kotor ditolak · sinyal bersih ✓",
        }[activeCode];
        ctx.fillText(tagMsg || "", padL, 14);
        ctx.fillStyle = "#5B6472"; ctx.font = "600 10px Inter, sans-serif";
        ctx.fillText(`+${vmax.toFixed(0)} µV`, 2, padT + 10);
        ctx.fillText(`−${vmax.toFixed(0)} µV`, 2, padT + gh);
        ctx.fillText(`t = ${(simTime+offset).toFixed(1)} s → ${(simTime + offset + winSec).toFixed(1)} s`, padL, h - 7);
      }
    });

    return { setStep };
  }

  window.EEGAnim = {
    mountWavePreview,
    mountConceptPrism,
    mountBandpassLab,
    mountEventSlicerAnim,
    mountMuscleEMGAnim,
    mountBadChannelAnim,
    mountAvgRefResampleAnim,
    mountICALab,
    mountWindowSlideAnim,
    mountHannFFTLab,
    mountWelchAvgLab,
    mountSubbandTBRSim,
    mountBergerAnim,
    mountFriedmanRankAnim,
    mountRawVsProcessedComparison,
  };
})();
