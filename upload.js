/**
 * upload.js — Olah folder dataset (EEGLAB .set + _events.tsv) langsung di browser.
 * Versi sederhana dari pipeline: filter 1–40 Hz, referensi rata-rata, 250 Hz,
 * jendela 2 s, PSD Welch. TANPA interpolasi kanal, ICA, dan deteksi otot.
 */
(function () {
  const PITA = [["delta", 1, 4, "Delta"], ["theta", 4, 8, "Theta"], ["alpha", 8, 13, "Alfa"], ["beta", 13, 30, "Beta"]];
  const FREQ = Array.from({ length: 79 }, (_, i) => 1 + i * 0.5);
  const fmt = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d).replace(".", ",") : "–");
  const jeda = () => new Promise((r) => setTimeout(r, 20));
  // Posisi 91 elektroda (x ke kanan, y ke depan) untuk peta topografi
  const POSISI = {"E2":[0.0481,0.0635],"E3":[0.0319,0.0675],"E4":[0.0223,0.0613],"E5":[0.0109,0.0486],"E6":[0.0,0.0344],"E7":[-0.0085,0.0185],"E9":[0.0242,0.0829],"E10":[0.0152,0.0769],"E11":[0.0,0.0681],"E12":[-0.0109,0.0486],"E13":[-0.0173,0.0304],"E15":[0.0,0.0839],"E16":[0.0,0.0804],"E18":[-0.0152,0.0769],"E19":[-0.0223,0.0613],"E20":[-0.0286,0.0445],"E22":[-0.0242,0.0829],"E23":[-0.0319,0.0675],"E24":[-0.0348,0.0523],"E26":[-0.0481,0.0635],"E27":[-0.0462,0.0487],"E28":[-0.0424,0.0373],"E29":[-0.0347,0.0261],"E30":[-0.0261,0.014],"E31":[-0.0135,0.003],"E33":[-0.0584,0.0397],"E34":[-0.0551,0.028],"E35":[-0.0482,0.0168],"E36":[-0.0396,0.0086],"E37":[-0.0275,-0.0033],"E39":[-0.0658,0.0095],"E40":[-0.0594,0.0042],"E41":[-0.052,-0.0005],"E42":[-0.0434,-0.0106],"E45":[-0.0652,-0.0146],"E46":[-0.0581,-0.0141],"E47":[-0.0511,-0.0175],"E50":[-0.0591,-0.0326],"E51":[-0.0516,-0.0322],"E52":[-0.0434,-0.0276],"E53":[-0.0299,-0.0218],"E54":[-0.0158,-0.0161],"E55":[0.0,-0.0068],"E58":[-0.0519,-0.0468],"E59":[-0.0406,-0.0455],"E60":[-0.0303,-0.0385],"E61":[-0.0167,-0.0319],"E62":[0.0,-0.0412],"E65":[-0.0398,-0.0595],"E66":[-0.028,-0.0547],"E67":[-0.0136,-0.0482],"E70":[-0.0234,-0.0706],"E71":[-0.0109,-0.0603],"E72":[0.0,-0.0526],"E75":[0.0,-0.0728],"E76":[0.0109,-0.0603],"E77":[0.0136,-0.0482],"E78":[0.0167,-0.0319],"E79":[0.0158,-0.0161],"E80":[0.0135,0.003],"E83":[0.0234,-0.0706],"E84":[0.028,-0.0547],"E85":[0.0303,-0.0385],"E86":[0.0299,-0.0218],"E87":[0.0275,-0.0033],"E90":[0.0398,-0.0595],"E91":[0.0406,-0.0455],"E92":[0.0434,-0.0276],"E93":[0.0434,-0.0106],"E96":[0.0519,-0.0468],"E97":[0.0516,-0.0322],"E98":[0.0511,-0.0175],"E101":[0.0591,-0.0326],"E102":[0.0581,-0.0141],"E103":[0.052,-0.0005],"E104":[0.0396,0.0086],"E105":[0.0261,0.014],"E106":[0.0085,0.0185],"E108":[0.0652,-0.0146],"E109":[0.0594,0.0042],"E110":[0.0482,0.0168],"E111":[0.0347,0.0261],"E112":[0.0173,0.0304],"E115":[0.0658,0.0095],"E116":[0.0551,0.028],"E117":[0.0424,0.0373],"E118":[0.0286,0.0445],"E122":[0.0584,0.0397],"E123":[0.0462,0.0487],"E124":[0.0348,0.0523],"Cz":[0.0,0.008]};

  // ---------- pembaca MAT v5 ----------
  async function inflate(bytes) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  function element(u8, pos) {
    const dv = new DataView(u8.buffer, u8.byteOffset);
    let type = dv.getUint32(pos, true);
    if (type >>> 16) return { type: type & 0xffff, data: u8.subarray(pos + 4, pos + 4 + (type >>> 16)), next: pos + 8 };
    const len = dv.getUint32(pos + 4, true);
    return { type, data: u8.subarray(pos + 8, pos + 8 + len), next: pos + 8 + (type === 15 ? len : Math.ceil(len / 8) * 8) };
  }

  const TYPES = { 1: Int8Array, 2: Uint8Array, 3: Int16Array, 4: Uint16Array, 5: Int32Array, 6: Uint32Array, 7: Float32Array, 9: Float64Array, 16: Uint8Array, 17: Uint16Array };
  function numbers(el) {
    const T = TYPES[el.type];
    if (!T) return [];
    const d = el.data.byteOffset % T.BYTES_PER_ELEMENT ? el.data.slice() : el.data;
    return new T(d.buffer, d.byteOffset, d.byteLength / T.BYTES_PER_ELEMENT);
  }
  const text = (a) => { let s = ""; for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return s; };

  function matrix(u8) {
    if (!u8.length) return { name: "", value: [] };
    const flags = element(u8, 0), dimEl = element(u8, flags.next), nameEl = element(u8, dimEl.next);
    const cls = numbers(flags)[0] & 0xff;
    const dims = Array.from(numbers(dimEl));
    const count = dims.reduce((a, b) => a * b, 1);
    const name = text(nameEl.data);
    let pos = nameEl.next;
    if (cls === 2) { // struct
      const lenEl = element(u8, pos), namesEl = element(u8, lenEl.next);
      const L = numbers(lenEl)[0], fields = [];
      for (let i = 0; i < namesEl.data.length; i += L) fields.push(text(namesEl.data.subarray(i, i + L)).replace(/\0.*$/, ""));
      pos = namesEl.next;
      const list = [];
      for (let k = 0; k < count; k++) {
        const obj = {};
        for (const f of fields) { const e = element(u8, pos); obj[f] = matrix(e.data).value; pos = e.next; }
        list.push(obj);
      }
      return { name, value: list };
    }
    if (cls === 1) { // cell
      const list = [];
      for (let k = 0; k < count; k++) { const e = element(u8, pos); list.push(matrix(e.data).value); pos = e.next; }
      return { name, value: list };
    }
    if (cls === 3 || cls === 5 || cls > 15) return { name, value: [] };
    const real = element(u8, pos);
    const arr = numbers(real);
    return { name, value: cls === 4 ? text(arr) : arr, dims };
  }

  async function readSet(file, allFiles) {
    const u8 = new Uint8Array(await file.arrayBuffer());
    const header = text(u8.subarray(0, 20));
    if (header.startsWith("MATLAB 7.3")) throw new Error(`${file.name} berformat MATLAB v7.3 (HDF5) yang belum bisa dibaca di browser. Simpan ulang dari EEGLAB sebagai v7.`);
    if (!header.startsWith("MATLAB 5.0")) throw new Error(`${file.name} bukan berkas EEGLAB .set yang dikenali.`);
    let vars = {}, pos = 128;
    while (pos + 8 <= u8.length) {
      let e = element(u8, pos);
      pos = e.next;
      if (e.type === 15) e = element(await inflate(e.data), 0);
      if (e.type !== 14) continue;
      const m = matrix(e.data);
      vars[m.name] = m.value;
    }
    if (vars.EEG) vars = vars.EEG[0];
    const one = (v) => (v && v.length !== undefined ? v[0] : v);
    const fs = Number(one(vars.srate)), nch = Number(one(vars.nbchan)), n = Number(one(vars.pnts));
    let data = vars.data;
    if (typeof data === "string") {
      const fdt = allFiles.find((f) => f.name === data.split(/[\\/]/).pop()) || allFiles.find((f) => f.name === file.name.replace(/\.set$/i, ".fdt"));
      if (!fdt) throw new Error(`${file.name} memerlukan berkas ${data}; pilih juga berkas .fdt itu.`);
      data = new Float32Array(await fdt.arrayBuffer());
    }
    if (!fs || !nch || !n || !data || data.length < nch * n) throw new Error(`${file.name}: data sinyal tidak lengkap.`);
    const labels = (vars.chanlocs || []).map((c, i) => String(c.labels || `E${i + 1}`));
    return { fs, nch, n, data, labels };
  }

  // ---------- pemrosesan ----------
  function biquad(type, fc, fs, q) {
    const w = (2 * Math.PI * fc) / fs, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
    const b = type === "hp" ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : [(1 - c) / 2, 1 - c, (1 - c) / 2];
    return [b[0] / a0, b[1] / a0, b[2] / a0, (-2 * c) / a0, (1 - al) / a0];
  }
  function pass(x, [b0, b1, b2, a1, a2]) {
    let z1 = 0, z2 = 0;
    for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + z1; z1 = b1 * v - a1 * y + z2; z2 = b2 * v - a2 * y; x[i] = y; }
  }
  function filtfilt(x, fs, lo, hi) {
    let mean = 0;
    for (const v of x) mean += v;
    mean /= x.length;
    const y = Float32Array.from(x, (v) => v - mean);
    const sos = [0.5412, 1.3066].flatMap((q) => [biquad("hp", lo, fs, q), biquad("lp", hi, fs, q)]);
    for (let d = 0; d < 2; d++) { sos.forEach((s) => pass(y, s)); y.reverse(); }
    return y;
  }
  const down = (x, k) => {
    const y = new Float32Array(Math.floor(x.length / k));
    for (let i = 0; i < y.length; i++) { let s = 0; for (let j = 0; j < k; j++) s += x[i * k + j]; y[i] = s / k; }
    return y;
  };
  const meanOf = (list) => { const y = new Float32Array(list[0].length); list.forEach((x) => x.forEach((v, i) => (y[i] += v / list.length))); return y; };
  const median = (a) => { const s = [...a].sort((x, y) => x - y); const h = (s.length - 1) / 2; return (s[Math.floor(h)] + s[Math.ceil(h)]) / 2; };

  function parseEvents(textTsv) {
    const lines = textTsv.trim().split(/\r?\n/);
    const head = lines[0].split("\t");
    const io = head.indexOf("onset"), iv = head.indexOf("value") >= 0 ? head.indexOf("value") : head.indexOf("trial_type");
    return lines.slice(1).map((l) => l.split("\t")).map((c) => ({ t: Number(c[io]), v: String(c[iv] || "").trim() })).filter((e) => Number.isFinite(e.t)).sort((a, b) => a.t - b.t);
  }

  function segments(role, events, dur) {
    const out = [];
    if (role === "rest") {
      const marks = events.filter((e) => /instructed_to(Open|Close)Eyes/i.test(e.v));
      marks.forEach((e, i) => {
        const k = /Open/i.test(e.v) ? "EO" : "EC";
        const a = e.t + 1, b = Math.min(marks[i + 1]?.t ?? dur, e.t + (k === "EO" ? 20 : 40), dur);
        if (b - a >= 2) out.push({ k, a, b });
      });
      if (!out.some((s) => s.k === "EO") || !out.some((s) => s.k === "EC")) throw new Error("Penanda instructed_toOpenEyes / instructed_toCloseEyes tidak ditemukan di events RestingState.");
      return out;
    }
    const start = events.find((e) => /video_start/i.test(e.v)), stop = events.find((e) => /video_stop/i.test(e.v));
    const trials = events.filter((e) => /trial_start|Target/i.test(e.v));
    let a = 1, b = dur;
    if (role === "video" && start) { a = start.t + 1; b = stop ? stop.t : dur; }
    if (role === "task" && trials.length > 1) { a = trials[0].t + 1; b = Math.min(dur, trials[trials.length - 1].t + 3); }
    return [{ k: role === "video" ? "VID" : "TASK", a, b: Math.min(b, dur) }];
  }

  const TABLE = FREQ.map(() => null);
  function psd(x, start, L, fs) {
    const w = new Float64Array(L);
    let sw = 0, mean = 0;
    for (let n = 0; n < L; n++) { w[n] = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / L); sw += w[n] * w[n]; mean += x[start + n] / L; }
    for (let n = 0; n < L; n++) w[n] *= x[start + n] - mean;
    return FREQ.map((f, k) => {
      let t = TABLE[k];
      if (!t || t.L !== L || t.fs !== fs) {
        t = TABLE[k] = { L, fs, c: new Float64Array(L), s: new Float64Array(L) };
        for (let n = 0; n < L; n++) { t.c[n] = Math.cos((2 * Math.PI * f * n) / fs); t.s[n] = Math.sin((2 * Math.PI * f * n) / fs); }
      }
      let re = 0, im = 0;
      for (let n = 0; n < L; n++) { re += w[n] * t.c[n]; im += w[n] * t.s[n]; }
      return (2 * (re * re + im * im)) / (fs * sw);
    });
  }

  async function processRecording(eeg, role, events, say) {
    const { fs, nch, n, data, labels } = eeg;
    const find = (names) => names.map((nm) => labels.findIndex((l) => l.toLowerCase() === nm.toLowerCase())).filter((i) => i >= 0);
    let front = find(["E11", "E24", "E124"]);
    if (!front.length) front = find(["Fz", "F3", "F4"]);
    let occ = find(["E70", "E75", "E83"]);
    if (!occ.length) occ = find(["O1", "Oz", "O2"]);
    if (!front.length) throw new Error("Kanal frontal (E11/E24/E124 atau Fz/F3/F4) tidak ditemukan.");
    const channel = (c) => { const y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = data[i * nch + c]; return y; };

    // kanal buruk: tidak ikut rata-rata referensi
    const sd = [];
    for (let c = 0; c < nch; c++) {
      let s = 0, ss = 0, m = 0;
      for (let i = 0; i < n; i += 25) { const v = data[i * nch + c]; s += v; ss += v * v; m++; }
      sd.push(Math.sqrt(Math.max(0, ss / m - (s / m) ** 2)));
    }
    const logs = sd.map((v) => Math.log10(Math.max(v, 1e-3)));
    const med = median(logs), mad = median(logs.map((v) => Math.abs(v - med))) || 1;
    const good = logs.map((v, c) => sd[c] >= 0.5 && Math.abs(v - med) / (1.4826 * mad) <= 3);
    const nGood = good.filter(Boolean).length;
    const ref = new Float32Array(n);
    for (let i = 0; i < n; i++) { let s = 0; for (let c = 0; c < nch; c++) if (good[c]) s += data[i * nch + c]; ref[i] = s / nGood; }
    await jeda();

    const factor = Math.max(1, Math.round(fs / 250)), fs2 = fs / factor;
    const refF = filtfilt(ref, fs, 1, 40);
    const prep = (c) => { const f = filtfilt(channel(c), fs, 1, 40); const r = f.map((v, i) => v - refF[i]); return { filt: down(f, factor), clean: down(r, factor) }; };
    const use = (list) => { const ok = list.filter((c) => good[c]); return ok.length ? ok : list; };
    const frontCh = use(front).map(prep);
    const occCh = occ.length ? use(occ).map(prep) : [];
    say(`Menghitung spektrum ${role} …`);
    await jeda();

    const roiRaw = meanOf(use(front).map(channel));
    const roiClean = meanOf(frontCh.map((c) => c.clean));
    const roiFilt = meanOf(frontCh.map((c) => c.filt));
    const alpha = filtfilt(roiClean, fs2, 8, 13);
    const segs = segments(role, events, n / fs);
    const L = Math.round(2 * fs2), hop = Math.round(fs2);
    const wins = [];
    segs.forEach((s) => {
      for (let i = Math.round(s.a * fs2); i + L <= Math.min(roiClean.length, Math.round(s.b * fs2)); i += hop) {
        let ptp = 0;
        frontCh.forEach((c) => { let lo = Infinity, hi = -Infinity; for (let k = i; k < i + L; k++) { lo = Math.min(lo, c.clean[k]); hi = Math.max(hi, c.clean[k]); } ptp = Math.max(ptp, hi - lo); });
        wins.push({ i, ptp, seg: s });
      }
    });
    if (!wins.length) throw new Error(`Tidak ada jendela 2 detik yang bisa dipakai pada rekaman ${role}.`);
    const p = wins.map((w) => w.ptp), mp = median(p);
    const T = Math.min(200, mp + 5 * 1.4826 * median(p.map((v) => Math.abs(v - mp))));
    wins.forEach((w) => (w.ok = w.ptp <= T));

    const used = use(front);
    const blok = segs.find((s) => s.k === "EC") || segs[0];
    const si = Math.min(n - 1, Math.round(blok.a * fs));
    const bad = good.findIndex((g) => !g);
    const zOf = (c) => ({ nm: labels[c], sd: sd[c], lg: logs[c], z: (logs[c] - med) / (1.4826 * mad) });
    const info = {
      dur: n / fs, n, nch, nGood, events, med, mad: 1.4826 * mad,
      baik: zOf(used[0]), buruk: bad >= 0 ? zOf(bad) : null,
      nama: used.map((c) => labels[c]),
      si, ref: ref[si], nilai: used.map((c) => data[si * nch + c]),
      medPtp: mp, madPtp: median(p.map((v) => Math.abs(v - mp))),
    };
    say(`Menghitung peta kepala ${role} …`);
    const peta = {};
    const jumlah = (p, lo, hi) => FREQ.reduce((s, f, i) => (f >= lo && f < hi ? s + p[i] : s), 0);
    let hitung = 0;
    for (let c = 0; c < nch; c++) {
      const nm = labels[c];
      if (!POSISI[nm] || !good[c]) continue;
      const x = prep(c).clean;
      peta[nm] = wins.map((w) => {
        if (!w.ok) return null;
        const p = psd(x, w.i, L, fs2);
        return [jumlah(p, 4, 8), jumlah(p, 8, 13), jumlah(p, 13, 30), jumlah(p, 1, 40)];
      });
      if (++hitung % 6 === 0) await jeda();
    }

    return { peta, role, fs, fs2, segs, wins, L, T, roiRaw, roiClean, roiFilt, alpha, frontCh, occCh, nBad: nch - nGood, info };
  }

  // spektrum rata-rata satu kondisi, memakai N jendela bersih pertama
  async function spectrum(rec, k, N) {
    const list = rec.wins.filter((w) => w.ok && w.seg.k === k).slice(0, N);
    const avg = async (channels) => {
      const out = new Array(FREQ.length).fill(0);
      for (const ch of channels) {
        for (const w of list) psd(ch.clean, w.i, rec.L, rec.fs2).forEach((v, f) => (out[f] += v / list.length / channels.length));
        await jeda();
      }
      return out;
    };
    const per = [];
    for (const ch of rec.frontCh) per.push(await avg([ch]));
    return { p: await avg(rec.frontCh), per, list, occ: rec.occCh.length ? await avg(rec.occCh) : null };
  }

  function build(sid, roi, recs, specs, N) {
    const cond = { EC: recs.rest, EO: recs.rest, VID: recs.video, TASK: recs.task };
    const signals = {}, spectra = {}, occAlpha = {}, segsByKey = {};
    Object.entries(cond).forEach(([k, r]) => {
      const segs = r.segs.filter((s) => s.k === k);
      const half = Math.max(1, Math.round(r.fs2 / 125)), fsOut = r.fs2 / half;
      const y = [], al = [], rej = [], bnd = [];
      let off = 0;
      segs.forEach((s, idx) => {
        const a = Math.round(s.a * r.fs2), b = Math.min(r.roiClean.length, Math.round(s.b * r.fs2));
        for (let i = a; i < b; i += half) { y.push(+r.roiClean[i].toFixed(2)); al.push(+r.alpha[i].toFixed(2)); }
        r.wins.filter((w) => w.seg === s && !w.ok).forEach((w) => rej.push([off + (w.i - a) / r.fs2, off + (w.i - a + r.L) / r.fs2]));
        if (idx) bnd.push(off);
        off += (b - a) / r.fs2;
      });
      const p = specs[k].p;
      const sum = (lo, hi) => FREQ.reduce((s, f, i) => (f >= lo && f < hi ? s + p[i] * 0.5 : s), 0);
      const total = sum(1, 40);
      const bands = {};
      PITA.forEach(([b, lo, hi]) => { const abs = sum(lo, hi); bands[b] = { abs: +abs.toFixed(3), rel: +((abs / total) * 100).toFixed(1), diff_abs: null }; });
      spectra[k] = { p, bands, TBR: +(bands.theta.abs / bands.beta.abs).toFixed(3), TBR_diff: null, ann: null };
      occAlpha[k] = specs[k].occ ? FREQ.reduce((s, f, i) => (f >= 8 && f < 13 ? s + specs[k].occ[i] * 0.5 : s), 0) : null;
      const peak = FREQ[p.indexOf(Math.max(...p.slice(4)))];
      const wins = r.wins.filter((w) => w.seg.k === k);
      signals[k] = {
        fs: fsOut, dur: y.length / fsOut, y, alpha: al, rej, bnd, rms: Math.sqrt(y.reduce((s, v) => s + v * v, 0) / y.length), rms_diff: null,
        puncak: peak, puncak_pita: peak < 4 ? "Delta" : peak < 8 ? "Theta" : peak < 13 ? "Alfa" : peak < 30 ? "Beta" : "Gamma rendah",
        n_bersih: wins.filter((w) => w.ok).length, n_total: wins.length,
      };
      segsByKey[k] = segs.map((s) => [s.a, s.b]);
    });

    const keys = ["EC", "EO", "VID", "TASK"];
    const row = (label, fn) => ({ label, vals: Object.fromEntries(keys.map((k) => [k, fn(k)])) });
    const hasOcc = occAlpha.EC !== null && occAlpha.EO !== null;
    const drop = hasOcc ? ((occAlpha.EC - occAlpha.EO) / occAlpha.EC) * 100 : NaN;
    const rows = [
      ...PITA.map(([b, , , nm]) => row(`${nm} relatif (%)`, (k) => fmt(spectra[k].bands[b].rel))),
      row("TBR", (k) => fmt(spectra[k].TBR, 2)),
      row("Alfa oksipital (µV²)", (k) => fmt(occAlpha[k], 2)),
      row("RMS (µV)", (k) => fmt(signals[k].rms)),
      row("Jendela bersih", (k) => `${signals[k].n_bersih}/${signals[k].n_total}`),
    ];
    const issues = [];
    if (!hasOcc) issues.push("kanal oksipital tidak ada");
    keys.forEach((k) => { if (signals[k].n_bersih < 20) issues.push(`jendela bersih ${k} sedikit`); });

    const sample = (r, k, label) => {
      const s = r.segs.find((x) => x.k === k);
      const rawStep = r.fs / 125, cleanStep = r.fs2 / 125;
      const take = (x, rate, step) => Array.from({ length: 1000 }, (_, i) => Math.floor(s.a * rate + i * step)).filter((i) => i < x.length).map((i) => +x[i].toFixed(2));
      const withDc = take(r.roiRaw, r.fs, rawStep);
      const mean = withDc.reduce((a, b) => a + b, 0) / withDc.length;
      const clean = take(r.roiClean, r.fs2, cleanStep);
      return { fs: 125, kondisi: label, mulai: +s.a.toFixed(2), raw_with_dc: withDc, raw: withDc.map((v) => +(v - mean).toFixed(2)), filt: take(r.roiFilt, r.fs2, cleanStep), pre_ica: clean, clean };
    };
    const byCond = { EC: sample(recs.rest, "EC", "Mata tertutup"), EO: sample(recs.rest, "EO", "Mata terbuka"), VID: sample(recs.video, "VID", "Video"), TASK: sample(recs.task, "TASK", "Tugas kognitif") };
    const tl = (r, ks) => ({ tmax: r.roiClean.length / r.fs2, segs: Object.fromEntries(ks.map((k) => [k, segsByKey[k]])) });

    const { contoh, steps } = langkah(sid, recs, specs, spectra, occAlpha, N);

    return {
      contoh,
      ok: true, sid, demo: false, uploaded: true, roi, f: FREQ, signals, spectra,
      topo_channels: petaKanal(recs, N),
      summary: {
        berger_ok: drop > 20, berger_drop: drop, qc_ok: !issues.length, qc_issues: issues, rows, N_equal: N,
        interpretasi: [
          `TBR frontal: mata tertutup ${fmt(spectra.EC.TBR, 2)}, mata terbuka ${fmt(spectra.EO.TBR, 2)}, video ${fmt(spectra.VID.TBR, 2)}, tugas ${fmt(spectra.TASK.TBR, 2)}.`,
          "Diolah di browser tanpa ICA, interpolasi, dan deteksi otot, jadi angkanya bisa berbeda dari pipeline Python.",
        ],
      },
      alur: {
        compare_samples: byCond.EC, compare_samples_by_condition: byCond,
        kontinu: Object.fromEntries([["EC", recs.rest], ["VID", recs.video], ["TASK", recs.task]].map(([k, r]) => {
          const step = Math.max(1, Math.round(r.fs2 / 125));
          return [k, { fs: r.fs2 / step, y: Array.from({ length: Math.floor(r.roiClean.length / step) }, (_, i) => +r.roiClean[i * step].toFixed(2)) }];
        })),
        steps: {
          ...steps,
          "1.4": { ...steps["1.4"], timeline: { rest: tl(recs.rest, ["EO", "EC"]), VID: tl(recs.video, ["VID"]), TASK: tl(recs.task, ["TASK"]) } },
        },
      },
    };
  }

  // Alfa relatif dan TBR tiap kanal, memakai N jendela bersih pertama
  function petaKanal(recs, N) {
    const keys = ["EC", "EO", "VID", "TASK"];
    const rec = (k) => (k === "VID" ? recs.video : k === "TASK" ? recs.task : recs.rest);
    const pilih = Object.fromEntries(keys.map((k) => [k, rec(k).wins.map((w, i) => [w, i]).filter(([w]) => w.ok && w.seg.k === k).slice(0, N).map(([, i]) => i)]));
    const NM10 = { E11: "Fz", E24: "F3", E124: "F4", E36: "C3", E104: "C4", E52: "P3", E62: "Pz", E92: "P4", E70: "O1", E75: "Oz", E83: "O2", E45: "T7", E108: "T8" };
    return Object.keys(POSISI).filter((ch) => keys.every((k) => rec(k).peta[ch])).map((ch) => {
      const v = keys.map((k) => {
        const s = [0, 0, 0, 0];
        pilih[k].forEach((i) => rec(k).peta[ch][i].forEach((x, j) => (s[j] += x)));
        return { a: (s[1] / s[3]) * 100, t: s[0] / s[2] };
      });
      return { ch, nm10: NM10[ch] || "", x: POSISI[ch][0], y: POSISI[ch][1], alpha_rel: Object.fromEntries(keys.map((k, i) => [k, v[i].a])), tbr: Object.fromEntries(keys.map((k, i) => [k, v[i].t])) };
    });
  }

  // Contoh hitung dan data grafik dari rekaman yang diupload
  function langkah(sid, recs, specs, spectra, occAlpha, N) {
    const a = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d).replace(".", ",") : "–");
    const rest = recs.rest, info = rest.info, fs = rest.fs, fs2 = rest.fs2;
    const nama = { EC: "Mata tertutup", EO: "Mata terbuka", VID: "Video", TASK: "Tugas kognitif" };
    const keys = ["EC", "EO", "VID", "TASK"];
    const rec = (k) => (k === "VID" ? recs.video : k === "TASK" ? recs.task : rest);
    const ec = rest.segs.find((s) => s.k === "EC");
    const marks = info.events.filter((e) => /instructed_to(Open|Close)Eyes/i.test(e.v));
    const on = marks.find((e) => Math.abs(e.t + 1 - ec.a) < 1e-6) || { t: ec.a - 1 };
    const next = marks.find((e) => e.t > on.t)?.t ?? info.dur;
    const contoh = {};
    contoh["2.1"] = { ex: [["Awal potongan", `t₀ = ${a(on.t)} + 1 = ${a(ec.a)} s`], ["Akhir potongan", `t₁ = min(${a(next)} ; ${a(on.t + 40)} ; ${a(info.dur)}) = ${a(ec.b)} s`], ["Durasi", `${a(ec.b)} − ${a(ec.a)} = ${a(ec.b - ec.a)} s`], [`Jumlah sampel (${a(fs, 0)} Hz)`, `${a(ec.b - ec.a)} × ${a(fs, 0)} ≈ ${Math.round((ec.b - ec.a) * fs)} sampel`]], hasil: `Blok mata tertutup pertama dipakai dari detik ${a(ec.a)} sampai ${a(ec.b)}.` };

    const potong = (x, rate) => Array.from(x.slice(Math.round(ec.a * rate), Math.round((ec.a + 10) * rate)));
    const stat = (x) => { const m = x.reduce((s, v) => s + v, 0) / x.length; return { m, sd: Math.sqrt(x.reduce((s, v) => s + (v - m) ** 2, 0) / x.length) }; };
    const b0 = stat(potong(rest.roiRaw, fs)), b1 = stat(potong(rest.roiFilt, fs2));
    contoh["2.3"] = { ex: [["Cuplikan", "10 detik pertama mata tertutup, rata-rata Fz, F3, F4"], ["Rata-rata (offset)", `sebelum ${a(b0.m, 1)} µV → sesudah ${a(b1.m)} µV`], ["Simpangan baku", `sebelum ${a(b0.sd)} µV → sesudah ${a(b1.sd)} µV`]], hasil: "Garis dasar kembali ke sekitar 0; yang tersisa getaran 1–40 Hz." };

    const q = info.buruk;
    contoh["2.4"] = { ex: [["Kanal diperiksa", `${info.nch} kanal, median(log₁₀ SD) = ${a(info.med, 3)}, 1,4826 × MAD = ${a(info.mad, 3)}`], [`${info.baik.nm} (frontal)`, `SD ${a(info.baik.sd)} µV → z = (${a(info.baik.lg, 3)} − ${a(info.med, 3)}) / ${a(info.mad, 3)} = ${a(info.baik.z)}`], q ? [`${q.nm} (buruk)`, `SD ${a(q.sd)} µV → z = ${a(q.z)} → dikeluarkan`] : ["Kanal buruk", "tidak ada"], ["Jumlah kanal buruk", `${info.nch - info.nGood} kanal`]], hasil: "Versi browser hanya memakai SD (tanpa korelasi) dan tidak menginterpolasi; kanal buruk tidak ikut rata-rata referensi." };

    const t = info.si / fs;
    contoh["2.5"] = { ex: [["Rata-rata kanal baik", `pada t = ${a(t)} s, ${info.nGood} kanal: ${a(info.ref)} µV`], ...info.nama.map((nm, j) => [`Kanal ${nm}`, `${a(info.nilai[j])} − (${a(info.ref)}) = ${a(info.nilai[j] - info.ref)} µV`]), ["Resample", `${info.n} × ${a(fs2, 0)} / ${a(fs, 0)} = ${Math.round((info.n * fs2) / fs)} sampel`]], hasil: "Semua kanal memakai acuan yang sama." };

    const nb = Math.round(ec.b * fs2) - Math.round(ec.a * fs2), hop = Math.round(fs2);
    const hit = (k) => { const w = rec(k).wins.filter((x) => x.seg.k === k); return `${w.length} − ${w.filter((x) => !x.ok).length} = ${w.filter((x) => x.ok).length} jendela bersih`; };
    contoh["2.7"] = { ex: [["Jumlah jendela blok pertama", `⌊(${nb} − ${rest.L}) / ${hop}⌋ + 1 = ${Math.floor((nb - rest.L) / hop) + 1}`], ["Ambang RestingState", `T = min(200 ; ${a(info.medPtp, 1)} + 5 × 1,4826 × ${a(info.madPtp, 1)}) = ${a(rest.T, 1)} µV`], ...keys.map((k) => [nama[k], hit(k)]), ["Dipakai per kondisi", `N = ${N} jendela`]], hasil: "Hanya jendela bersih yang dipakai di Tahap 3." };

    // 3.1: satu jendela, satu kanal
    const ch = rest.frontCh[0].clean, list = specs.EC.list, L = rest.L, i0 = list[0].i;
    const x = Array.from(ch.slice(i0, i0 + L)), mean = x.reduce((s, v) => s + v, 0) / L;
    const w = x.map((_, n) => 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / L));
    const xw = x.map((v, n) => (v - mean) * w[n]);
    const dft = (f) => { let re = 0, im = 0; for (let n = 0; n < L; n++) { const th = (2 * Math.PI * f * n) / fs2; re += xw[n] * Math.cos(th); im -= xw[n] * Math.sin(th); } return { re, im }; };
    const sw = w.reduce((s, v) => s + v * v, 0), X = dft(10), m2 = X.re ** 2 + X.im ** 2, p10 = (2 * m2) / (fs2 * sw);
    contoh["3.1"] = { ex: [["Data", `kanal ${info.nama[0]}, jendela bersih pertama, ${L} sampel, rata-rata ${a(mean, 3)} µV`], ["Pilih frekuensi", `f = 10 Hz (alfa), k = ${Math.round((10 * L) / fs2)}`], ["Hasil jumlahan", `X = ${a(X.re)} ${X.im < 0 ? "−" : "+"} j${a(Math.abs(X.im))}`], ["Kuadrat besarnya", `|X|² = ${a(m2, 1)}`], ["Daya", `P = 2 × ${a(m2, 1)} / (${a(fs2, 0)} × ${a(sw, 1)}) = ${a(p10, 3)} µV²/Hz`]], hasil: `Satu jendela kanal ${info.nama[0]} punya daya ${a(p10, 3)} µV²/Hz di 10 Hz.` };
    const wins25 = list.slice(0, 25).map((wn) => psd(ch, wn.i, L, fs2));
    const k10 = FREQ.indexOf(10), per = specs.EC.per;
    contoh["3.2"] = { ex: [["P₁ … P₅ di 10 Hz", wins25.slice(0, 5).map((v) => a(v[k10], 3)).join(" ; ")], [`Rata-rata ${N} jendela (${info.nama[0]})`, `${a(per[0][k10], 3)} µV²/Hz`], ["Rata-rata kanal", `(${per.map((v) => a(v[k10], 3)).join(" + ")}) / ${per.length} = ${a(specs.EC.p[k10], 3)} µV²/Hz`]], hasil: "Satu spektrum untuk daerah frontal." };

    const sp = spectra.EC.bands, sumHz = (lo, hi) => FREQ.reduce((s, f, i) => (f >= lo && f < hi ? s + specs.EC.p[i] : s), 0), total = sumHz(1, 40) * 0.5;
    contoh["3.3"] = { ex: [["Jumlah 8 titik theta (4–7,5 Hz)", `Σ = ${a(sumHz(4, 8), 3)}`], ["Daya theta", `${a(sumHz(4, 8), 3)} × 0,5 = ${a(sp.theta.abs, 3)} µV²`], ["Daya total 1–40 Hz", `${a(total, 3)} µV²`], ["Theta relatif", `${a(sp.theta.abs, 3)} / ${a(total, 3)} × 100 = ${a(sp.theta.rel, 1)}%`]], hasil: `Saat mata tertutup, theta mengisi ${a(sp.theta.rel, 1)}% daya frontal.` };

    const tbr = (k) => spectra[k].TBR, ubah = (k) => ((tbr(k) - tbr("EC")) / tbr("EC")) * 100;
    contoh["3.4"] = { ex: keys.map((k) => [nama[k], `${a(spectra[k].bands.theta.abs, 3)} / ${a(spectra[k].bands.beta.abs, 3)} = ${a(tbr(k), 3)}${k === "EC" ? " (acuan)" : `, berubah ${a(ubah(k), 1)}%`}`]), hasil: `TBR ${tbr("TASK") < tbr("EC") ? "lebih rendah" : "lebih tinggi"} saat tugas kognitif dibanding mata tertutup.` };

    const f35 = FREQ.filter((f) => f >= 2 && f <= 40), p35 = f35.map((f) => specs.EC.p[FREQ.indexOf(f)]);
    const lx = f35.map(Math.log10), ly = p35.map((v) => Math.log10(Math.max(v, 1e-9)));
    const mx = lx.reduce((s, v) => s + v, 0) / lx.length, my = ly.reduce((s, v) => s + v, 0) / ly.length;
    const slope = lx.reduce((s, v, i) => s + (v - mx) * (ly[i] - my), 0) / lx.reduce((s, v) => s + (v - mx) ** 2, 0), cut = my - slope * mx;
    let peak = 7, best = -Infinity;
    f35.forEach((f, i) => { const r = ly[i] - (slope * lx[i] + cut); if (f >= 7 && f <= 13 && r > best) { best = r; peak = f; } });
    const ac = occAlpha.EC ?? 0, ao = occAlpha.EO ?? 0, drop = ac ? ((ac - ao) / ac) * 100 : 0;
    contoh["3.5"] = { ex: [["Garis tren", `a = ${a(slope, 3)} ; b = ${a(cut, 3)}`], ["Puncak alfa", `selisih terbesar di ${a(peak, 1)} Hz`], ["Penurunan alfa oksipital", ac ? `(${a(ac, 3)} − ${a(ao, 3)}) / ${a(ac, 3)} × 100 = ${a(drop, 1)}%` : "kanal oksipital tidak ada"]], hasil: drop > 20 ? "Penurunan lebih dari 20%: efek Berger muncul." : "Penurunan tidak lebih dari 20%: efek Berger tidak jelas pada rekaman ini." };

    const segsRest = Object.fromEntries(["EO", "EC"].map((k) => [k, rest.segs.filter((s) => s.k === k).map((s) => [s.a, s.b])]));
    const arti = {
      resting_start: "rekaman istirahat dimulai", instructed_toopeneyes: "instruksi BUKA mata", instructed_tocloseeyes: "instruksi TUTUP mata",
    };
    const total_s = (k) => rec(k).segs.filter((s) => s.k === k).reduce((s, x) => s + x.b - x.a, 0);
    const steps = {
      "1.3": { hit: `Anak ${sid}, file RestingState:\n  n_kanal = ${info.nch}, fs = ${a(fs, 0)} Hz, durasi = ${a(info.dur, 1)} s\n  ukuran ≈ ${info.nch} × ${a(fs, 0)} × ${a(info.dur, 1)} × 4 byte = ${a((info.nch * fs * info.dur * 4) / 1e6, 1)} MB` },
      "1.4": {
        events: info.events.slice(0, 16).map((e) => ({ onset: a(e.t), value: e.v, arti: arti[e.v.toLowerCase()] || "penanda lain" })),
        arti: `Batang berwarna adalah bagian rekaman yang dipakai. Anak ${sid} menyumbang: ${keys.map((k) => `${nama[k].toLowerCase()} ${a(total_s(k), 0)} s`).join(", ")}.`,
      },
      "2.0": { rows: [["RestingState", rest, `Tutup ${hit("EC").split("= ")[1]} · Buka ${hit("EO").split("= ")[1]}`], ["Video", recs.video, hit("VID").split("= ")[1]], ["Tugas", recs.task, hit("TASK").split("= ")[1]]].map(([file, r, jendela]) => ({ file, kanal_buruk: r.nBad, n_ica: "tidak dijalankan", ambang: r.T.toFixed(1), jendela })) },
      "2.1": { segs_rest: segsRest, tmax_rest: info.dur, ev_markers: marks.map((e) => ({ t: e.t, k: /Open/i.test(e.v) ? "EO" : "EC" })), arti: "Garis tegak = penanda di file events. Batang berwarna = bagian yang dipakai." },
      "3.1": { plot: { ch: info.nama[0], x_dc: x.map((v) => v - mean), xw, f: FREQ, Pm: FREQ.map((f) => { const y = dft(f); return (2 * (y.re ** 2 + y.im ** 2)) / (fs2 * sw); }) }, arti: ["Kiri: sinyal 2 detik (abu-abu) dan sesudah dikali jendela Hann (ungu). Kanan: periodogram jendela ini."] },
      "3.2": { plot: { ch: info.nama[0], f: FREQ, windows: wins25, mean_ch: per[0] }, arti: ["Garis tipis = periodogram tiap jendela; garis tebal = rata-ratanya. Kanan: PSD keempat kondisi."] },
      "3.3": { arti: ["Kiri: luas di bawah kurva mata tertutup = daya tiap pita. Kanan: porsi tiap pita di keempat kondisi."] },
      "3.4": { arti: `TBR anak ${sid}: ${keys.map((k) => `${nama[k].toLowerCase()} ${a(tbr(k))}`).join(", ")}.` },
      "3.5": { plot: { f: f35, p_ec: p35, fit_1f: f35.map((f) => 10 ** (slope * Math.log10(f) + cut)), puncak_alfa: peak, alfa_ec: ac, alfa_eo: ao, drop_pct: drop }, arti: ["Kiri: spektrum mata tertutup dan garis tren 1/f. Kanan: alfa oksipital mata tertutup vs terbuka."] },
    };
    return { contoh, steps };
  }

  async function processFolder(fileList, say, roi) {
    const files = Array.from(fileList);
    const sets = files.filter((f) => /\.set$/i.test(f.name));
    if (!sets.length) {
      const results = files.filter((f) => /\.(xlsx|csv)$/i.test(f.name));
      if (!results.length) throw new Error("Tidak ada berkas .set (EEG) atau .xlsx/.csv (hasil) yang terpilih.");
      const group = await Promise.all(results.map((f) => new Promise((res, rej) => {
        const rd = new FileReader();
        rd.onload = () => res({ name: f.name, b64: rd.result.split(",")[1] });
        rd.onerror = rej;
        rd.readAsDataURL(f);
      })));
      return { group };
    }
    const roleOf = (name) => (/restingstate/i.test(name) ? "rest" : /contrastchange|surroundsupp|seqLearning|symbolSearch/i.test(name) ? "task" : "video");
    const bySub = {};
    sets.forEach((f) => {
      const sid = f.name.match(/sub-[A-Za-z0-9]+/)?.[0] || "sub-unggahan";
      const slot = (bySub[sid] = bySub[sid] || {});
      const role = roleOf(f.name);
      if (!slot[role] || /DespicableMe|contrastChangeDetection_run-1/i.test(f.name)) slot[role] = f;
    });
    const sid = Object.keys(bySub).find((s) => bySub[s].rest && bySub[s].video && bySub[s].task);
    if (!sid) throw new Error("Belum lengkap: satu anak perlu 3 berkas .set (RestingState, video, tugas contrastChangeDetection).");

    const recs = {};
    const names = { rest: "RestingState", video: "video", task: "tugas" };
    let pct = 5;
    for (const role of ["rest", "video", "task"]) {
      const file = bySub[sid][role];
      const evName = file.name.replace(/_eeg\.set$/i, "_events.tsv");
      const evFile = files.find((f) => f.name === evName);
      if (!evFile && role === "rest") throw new Error(`Berkas ${evName} belum dipilih. Penanda waktu diperlukan untuk memotong RestingState.`);
      say(`Membaca ${names[role]} (${Math.round(file.size / 1e6)} MB) …`, pct);
      await jeda();
      const eeg = await readSet(file, files);
      say(`Menyaring sinyal ${names[role]} …`, pct + 10);
      await jeda();
      recs[role] = await processRecording(eeg, role, evFile ? parseEvents(await evFile.text()) : [], say);
      pct += 28;
    }
    const cond = { EC: recs.rest, EO: recs.rest, VID: recs.video, TASK: recs.task };
    const N = Math.min(...Object.entries(cond).map(([k, r]) => r.wins.filter((w) => w.ok && w.seg.k === k).length));
    if (!N) throw new Error("Salah satu kondisi tidak punya jendela bersih.");
    const specs = {};
    for (const [k, r] of Object.entries(cond)) { say(`PSD Welch kondisi ${k} …`, 92); specs[k] = await spectrum(r, k, N); }
    const payload = build(sid, roi, recs, specs, N);
    const others = Object.keys(bySub).length - 1;
    return {
      payload, byRoi: { [roi]: payload },
      notes: [
        `✓ ${sid} diproses di browser (berkas tidak dikirim ke mana pun).`,
        "Pengolahan sederhana: filter 1–40 Hz, referensi rata-rata, 250 Hz, buang jendela di atas ambang, PSD Welch. Tanpa ICA, interpolasi, dan deteksi otot.",
        ...(others > 0 ? [`Ada ${others} anak lain di folder; pilih berkas satu anak saja untuk memproses yang lain.`] : []),
      ],
    };
  }

  window.EEGUpload = { processFolder };
})();
