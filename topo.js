/**
 * topo.js — Gambar peta topografi kepala dari nilai per kanal data anak.
 * Dengan banyak kanal warnanya diinterpolasi; dengan sedikit kanal hanya titik.
 */
(function () {
  const BARIS = [["alpha_rel", "Alfa relatif (%)"], ["tbr", "TBR (theta / beta)"]];
  const KOLOM = [["EC", "Mata tertutup"], ["EO", "Mata terbuka"], ["VID", "Video"], ["TASK", "Tugas"]];
  const STOP = [[49, 54, 149], [69, 160, 200], [235, 236, 180], [244, 148, 70], [165, 0, 38]];
  const warna = (t) => {
    const x = Math.max(0, Math.min(1, t)) * (STOP.length - 1), i = Math.min(STOP.length - 2, Math.floor(x)), f = x - i;
    return STOP[i].map((v, k) => Math.round(v + (STOP[i + 1][k] - v) * f));
  };
  const fmt = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d).replace(".", ",") : "–");

  function draw(cv, channels, onPick) {
    const ch = (channels || []).filter((c) => Number.isFinite(c.x) && Number.isFinite(c.y));
    if (!cv || !ch.length) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(280, cv.clientWidth || cv.parentElement.clientWidth || 640);
    const cols = w < 560 ? 2 : 4, cw = w / cols, R = Math.min(cw * 0.38, 78);
    const rowH = 2 * R + 40, blok = Math.ceil(4 / cols) * rowH + 46, h = blok * BARIS.length;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.height = h + "px";
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const penuh = ch.length >= 20;
    const jari = Math.max(...ch.map((c) => Math.hypot(c.x, c.y))) * 1.04 || 0.1;
    const kepala = [];

    BARIS.forEach(([key, judul], r) => {
      const semua = ch.flatMap((c) => KOLOM.map(([k]) => c[key][k])).filter(Number.isFinite).sort((a, b) => a - b);
      const lo = semua[Math.floor(semua.length * 0.02)], hi = semua[Math.floor((semua.length - 1) * 0.98)];
      const norm = (v) => (v - lo) / (hi - lo || 1);
      const top = r * blok;
      ctx.textAlign = "left"; ctx.fillStyle = "#1B2559"; ctx.font = "800 12.5px Inter, sans-serif";
      ctx.fillText(judul, 4, top + 14);

      KOLOM.forEach(([k, nama], j) => {
        const cx = (j % cols) * cw + cw / 2, cy = top + 28 + Math.floor(j / cols) * rowH + 14 + R;
        const pos = ch.map((c) => ({ c, px: cx + (c.x / jari) * R, py: cy - (c.y / jari) * R, v: c[key][k] }));
        ctx.textAlign = "center"; ctx.fillStyle = "#1D2330"; ctx.font = "700 11px Inter, sans-serif";
        ctx.fillText(nama, cx, cy - R - 12);
        ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
        if (penuh) {
          const s = 3;
          for (let x = cx - R; x < cx + R; x += s) for (let y = cy - R; y < cy + R; y += s) {
            let a = 0, b = 0;
            for (const p of pos) { const d = (p.px - x - s / 2) ** 2 + (p.py - y - s / 2) ** 2 + 12; const q = 1 / (d * d); a += q * p.v; b += q; }
            ctx.fillStyle = `rgb(${warna(norm(a / b))})`;
            ctx.fillRect(x, y, s + 0.5, s + 0.5);
          }
        } else { ctx.fillStyle = "#F4F5F9"; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R); }
        ctx.restore();
        ctx.strokeStyle = "#1D2330"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - 7, cy - R); ctx.lineTo(cx, cy - R - 8); ctx.lineTo(cx + 7, cy - R); ctx.stroke();
        pos.forEach((p) => {
          ctx.beginPath(); ctx.arc(p.px, p.py, penuh ? 1.2 : 7, 0, Math.PI * 2);
          ctx.fillStyle = penuh ? "#11182799" : `rgb(${warna(norm(p.v))})`; ctx.fill();
          if (!penuh) { ctx.fillStyle = "#1D2330"; ctx.font = "700 10px Inter, sans-serif"; ctx.fillText(`${p.c.nm10 || p.c.ch} ${fmt(p.v, 1)}`, p.px, p.py + 19); }
        });
        kepala.push({ cx, cy, R, key, judul, k, nama, pos });
      });

      const bw = Math.min(220, w - 120), bx = (w - bw) / 2, by = top + blok - 16;
      for (let x = 0; x < bw; x++) { ctx.fillStyle = `rgb(${warna(x / bw)})`; ctx.fillRect(bx + x, by, 1.5, 9); }
      ctx.fillStyle = "#5B6472"; ctx.font = "600 10.5px Inter, sans-serif";
      ctx.textAlign = "right"; ctx.fillText(fmt(lo, 1), bx - 6, by + 8);
      ctx.textAlign = "left"; ctx.fillText(fmt(hi, 1), bx + bw + 6, by + 8);
    });
    ctx.textAlign = "left";

    cv.style.cursor = "crosshair";
    cv.onclick = (ev) => {
      const r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
      const head = kepala.find((q) => Math.hypot(x - q.cx, y - q.cy) <= q.R + 4);
      if (!head || !onPick) return;
      const p = head.pos.reduce((a, b) => (Math.hypot(b.px - x, b.py - y) < Math.hypot(a.px - x, a.py - y) ? b : a));
      onPick(`Kanal ${p.c.ch}${p.c.nm10 ? ` (≈ ${p.c.nm10})` : ""} · ${head.judul} · ${head.nama}: ${fmt(p.v)}`);
    };
  }

  window.EEGTopo = { draw };
})();
