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

    return { role, fs, fs2, segs, wins, L, T, roiRaw, roiClean, roiFilt, alpha, frontCh, occCh, nBad: nch - nGood };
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
    return { p: await avg(rec.frontCh), occ: rec.occCh.length ? await avg(rec.occCh) : null };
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
      return { fs: 125, kondisi: label, raw_with_dc: withDc, raw: withDc.map((v) => +(v - mean).toFixed(2)), filt: take(r.roiFilt, r.fs2, cleanStep), pre_ica: clean, clean };
    };
    const byCond = { EC: sample(recs.rest, "EC", "Mata tertutup"), VID: sample(recs.video, "VID", "Video"), TASK: sample(recs.task, "TASK", "Tugas kognitif") };
    const tl = (r, ks) => ({ tmax: r.roiClean.length / r.fs2, segs: Object.fromEntries(ks.map((k) => [k, segsByKey[k]])) });

    return {
      ok: true, sid, demo: false, uploaded: true, roi, f: FREQ, signals, spectra, topo_channels: [],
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
          "1.4": { timeline: { rest: tl(recs.rest, ["EO", "EC"]), VID: tl(recs.video, ["VID"]), TASK: tl(recs.task, ["TASK"]) } },
          "2.0": { rows: [recs.rest, recs.video, recs.task].map((r) => ({ ambang: r.T.toFixed(1) })) },
        },
      },
    };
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
