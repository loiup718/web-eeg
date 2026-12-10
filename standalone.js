/**
 * standalone.js — Engine Fallback Sisi-Klien (100% Jalan di Browser Tanpa Python/.bat)
 * Aktif otomatis saat web dibuka dari hosting statis (Netlify, GitHub Pages, Cloudflare Pages, Vercel).
 */
(function () {
  const KOND = ["EC", "EO", "VID", "TASK"];
  const PENDEK = { EC: "Mata tertutup", EO: "Mata terbuka", VID: "Video", TASK: "Tugas kognitif" };
  const SINGKAT = { EC: "Tutup", EO: "Buka", VID: "Video", TASK: "Tugas" };
  const PITA = [
    ["delta", 1, 4, "Delta", "#9AA5B1"],
    ["theta", 4, 8, "Theta", "#F2C14E"],
    ["alpha", 8, 13, "Alfa", "#7FC8A9"],
    ["beta", 13, 30, "Beta", "#F28B82"],
  ];
  const UKURAN_GRUP = {
    "TBR (theta/beta)": "TBR",
    "Delta relatif (%)": "delta_rel",
    "Theta relatif (%)": "theta_rel",
    "Alfa relatif (%)": "alpha_rel",
    "Beta relatif (%)": "beta_rel",
  };

  let metaCache = null;
  let subjectBundle = null;
  let subjectPrefix = "real";
  let groupRows = null;
  const jobs = {};

  function ang(x, d = 1) {
    if (x === null || x === undefined || !Number.isFinite(Number(x))) return "–";
    const fixed = Number(x).toFixed(d);
    const [ip, dp] = fixed.split(".");
    const iFmt = ip.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return d > 0 ? `${iFmt},${dp}` : iFmt;
  }

  function fp(p) {
    return p < 0.001 ? "< 0,001" : ang(p, 3);
  }

  // ---- Fungsi Matematika Statistik ----
  function erfc(x) {
    const z = Math.abs(x);
    const t = 1 / (1 + 0.5 * z);
    const r =
      t *
      Math.exp(
        -z * z -
          1.26551223 +
          t *
            (1.00002368 +
              t *
                (0.37409196 +
                  t *
                    (0.09678418 +
                      t *
                        (-0.18628806 +
                          t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))
      );
    return x >= 0 ? r : 2 - r;
  }

  function normSf(z) {
    return 0.5 * erfc(z / Math.SQRT2);
  }

  function normIsf(p) {
    // Acklam inverse normal approximation for p in (0, 0.5]
    if (p <= 0) return 8.0;
    if (p >= 1) return -8.0;
    if (p > 0.5) return -normIsf(1 - p);
    const t = Math.sqrt(-2 * Math.log(p));
    const c0 = 2.515517, c1 = 0.802853, c2 = 0.010328;
    const d1 = 1.432788, d2 = 0.189269, d3 = 0.001308;
    return t - (c0 + c1 * t + c2 * t * t) / (1 + d1 * t + d2 * t * t + d3 * t * t * t);
  }

  function chi2Df3Sf(x) {
    // Exact survival function for chi-square df=3: P(X >= x) = erfc(sqrt(x/2)) + sqrt(2*x/pi)*exp(-x/2)
    if (x <= 0) return 1.0;
    return Math.min(1.0, Math.max(0.0, erfc(Math.sqrt(x / 2)) + Math.sqrt((2 * x) / Math.PI) * Math.exp(-x / 2)));
  }

  function chi2Df3Pdf(x) {
    if (x <= 0) return 0;
    return (1 / Math.sqrt(2 * Math.PI)) * Math.sqrt(x) * Math.exp(-x / 2);
  }

  function quantile(sorted, q) {
    const n = sorted.length;
    const h = (n - 1) * q;
    const fl = Math.floor(h);
    return sorted[fl] + (h - fl) * (sorted[Math.min(fl + 1, n - 1)] - sorted[fl]);
  }

  function rankWithTies(arr) {
    const idx = arr.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
    const ranks = new Array(arr.length);
    let i = 0;
    while (i < idx.length) {
      let j = i;
      while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
      const avgRank = (i + j) / 2 + 1;
      for (let k = i; k <= j; k++) ranks[idx[k][1]] = avgRank;
      i = j + 1;
    }
    return ranks;
  }

  function friedmanTest(matrix) {
    const N = matrix.length;
    const k = 4;
    const ranks = matrix.map((row) => rankWithTies(row));
    const Rj = [0, 0, 0, 0];
    ranks.forEach((rk) => rk.forEach((r, j) => (Rj[j] += r)));
    const sumSq = Rj.reduce((a, v) => a + v * v, 0);
    const chi = (12 / (N * k * (k + 1))) * sumSq - 3 * N * (k + 1);
    const p = chi2Df3Sf(chi);
    const W = chi / (N * (k - 1));
    return { chi, p, W, Rj, ranks };
  }

  function wilcoxonPair(aVals, bVals) {
    const diffs = [];
    for (let i = 0; i < aVals.length; i++) {
      const d = bVals[i] - aVals[i];
      if (d !== 0) diffs.push(d);
    }
    const n = diffs.length;
    if (n === 0) return { T: 0, Z: 0, p: 1, wp: 0, wm: 0, n: 0, diffs, ranks: [] };
    const absD = diffs.map(Math.abs);
    const rks = rankWithTies(absD);
    let wp = 0, wm = 0;
    diffs.forEach((d, i) => (d > 0 ? (wp += rks[i]) : (wm += rks[i])));
    const T = Math.min(wp, wm);
    const mu = (n * (n + 1)) / 4;
    const sg = Math.sqrt((n * (n + 1) * (2 * n + 1)) / 24) || 1e-9;
    const Z = (T - mu) / sg;
    const p = Math.min(1, 2 * normSf(Math.abs(Z)));
    return { T, Z, p, wp, wm, n, diffs, ranks: rks, rksAll: rks };
  }

  function computeGroupStats(rows, roiNama, metNama) {
    const met = UKURAN_GRUP[metNama] || metNama;
    const bySub = {};
    rows.forEach((r) => {
      if (r.daerah !== roiNama) return;
      if (!bySub[r.subjek]) bySub[r.subjek] = {};
      const v = Number(r[met]);
      if (Number.isFinite(v)) bySub[r.subjek][r.kondisi] = v;
    });
    const subjects = Object.entries(bySub)
      .filter(([, m]) => KOND.every((k) => Number.isFinite(m[k])))
      .sort((a, b) => a[0].localeCompare(b[0]));

    if (!subjects.length) {
      return { ok: false, reason: "Tidak ada data lengkap pada keempat kondisi.", n: 0 };
    }
    const N = subjects.length;
    const matrix = subjects.map(([, m]) => KOND.map((k) => m[k]));
    const desc = KOND.map((k, j) => {
      const col = matrix.map((r) => r[j]).slice().sort((a, b) => a - b);
      const q1 = quantile(col, 0.25), q2 = quantile(col, 0.5), q3 = quantile(col, 0.75);
      return {
        k, label: PENDEK[k],
        median: q2, q1, q3, iqr: q3 - q1, min: col[0], max: col[col.length - 1],
        median_s: ang(q2, 3), iqr_s: `${ang(q1, 3)} – ${ang(q3, 3)}`,
      };
    });

    if (N < 3) {
      return {
        ok: true, stat_ready: false, n: N, roi: roiNama, met_nama: metNama, met,
        reason: `Baru ada ${N} anak. Minimal 3 anak lengkap diperlukan untuk uji statistik Friedman & Wilcoxon.`,
        subjects: subjects.map(([sid, m]) => ({ sid, vals: KOND.map((k) => m[k]), ranks: [1, 2, 3, 4] })),
        desc, shapiro: [], friedman: null, wilcoxon: [],
        report_text: `Baru dimuat ${N} anak. Tambahkan minimal 3 anak untuk menjalankan uji Friedman & Wilcoxon.`,
      };
    }

    const fr = friedmanTest(matrix);
    const wLabel = fr.W < 0.3 ? "kecil" : fr.W < 0.5 ? "sedang" : "besar";
    const sigF = fr.p < 0.05;
    const ecSorted = matrix.map((r) => r[0]).slice().sort((a, b) => a - b);
    const s1_hit = `${metNama} · ${roiNama.split(" (")[0]} · N = ${N} anak\nMata tertutup: Q₁ = ${ang(quantile(ecSorted, 0.25), 3)}, Median = ${ang(quantile(ecSorted, 0.5), 3)}`;
    const s3_hit = `${metNama} · ${roiNama.split(" (")[0]} · N = ${N} anak\n  R = [${fr.Rj.map((x) => ang(x, 1)).join(", ")}]   χ²_F = ${ang(fr.chi, 3)}, p = ${fp(fr.p)}, W = ${ang(fr.W, 3)} (${wLabel})`;

    const wilcoxon = [];
    for (let i = 0; i < KOND.length; i++) {
      for (let j = i + 1; j < KOND.length; j++) {
        const a = KOND[i], b = KOND[j];
        const aV = matrix.map((r) => r[i]), bV = matrix.map((r) => r[j]);
        const wres = wilcoxonPair(aV, bV);
        const rawDiffs = matrix.map((r) => r[j] - r[i]);
        const dSorted = rawDiffs.slice().sort((x, y) => x - y);
        const medD = quantile(dSorted, 0.5);
        const zSigned = normIsf(wres.p / 2) * (medD >= 0 ? 1 : -1);
        const pb = Math.min(1, wres.p * 6);
        const rEff = Math.abs(zSigned) / Math.sqrt(N);
        wilcoxon.push({
          a, b, pair_short: `${SINGKAT[a]} vs ${SINGKAT[b]}`, pair_label: `${PENDEK[a]} – ${PENDEK[b]}`,
          med_d: medD, med_d_s: ang(medD, 3), T: wres.T, T_s: ang(wres.T, 1),
          Z: zSigned, Z_s: ang(zSigned, 2), p: wres.p, p_s: wres.p.toFixed(4).replace(".", ","), p_fp: fp(wres.p),
          p_bonf: pb, p_bonf_s: pb.toFixed(4).replace(".", ","), p_bonf_fp: fp(pb),
          r: rEff, r_s: ang(rEff, 2), sig: pb < 0.05,
          efek_label: rEff >= 0.5 ? "besar" : rEff >= 0.3 ? "sedang" : "kecil",
          diffs: rawDiffs,
          _wres: wres,
        });
      }
    }

    const bestPair = wilcoxon.slice().sort((x, y) => x.p - y.p)[0];
    const ia = KOND.indexOf(bestPair.a), ib = KOND.indexOf(bestPair.b);
    const s4_rows = subjects
      .map(([sid, m], idx) => {
        const d = m[bestPair.b] - m[bestPair.a];
        return { sid, a: m[bestPair.a], b: m[bestPair.b], d, ad: Math.abs(d), idx };
      })
      .filter((x) => x.d !== 0)
      .sort((x, y) => x.ad - y.ad);
    const rksS4 = rankWithTies(s4_rows.map((x) => x.ad));
    const s4_example = {
      a: PENDEK[bestPair.a], b: PENDEK[bestPair.b],
      rows: s4_rows.slice(0, 14).map((x, idx) => [
        x.sid.slice(-8), ang(x.a, 3), ang(x.b, 3), ang(x.d, 3), ang(x.ad, 3), ang(rksS4[idx], 1), x.d > 0 ? "+" : "−",
      ]),
      hit: `Pasangan ${PENDEK[bestPair.a]} vs ${PENDEK[bestPair.b]}: n = ${s4_rows.length}, T = ${bestPair.T_s}, Z = ${bestPair.Z_s}, p = ${bestPair.p_fp}`,
    };

    const pfEq = (p) => (p < 0.001 ? "< 0,001" : "= " + ang(p, 3));
    const bm = wilcoxon.filter((w) => w.sig);
    let kal = `Uji Friedman pada ${N} anak menunjukkan ${sigF ? "adanya" : "tidak adanya"} perbedaan ${metNama.split(" (")[0]} daerah ${roiNama.split(" (")[0].toLowerCase()} yang bermakna di antara keempat kondisi, χ²(3) = ${ang(fr.chi, 2)}, p ${pfEq(fr.p)}, W = ${ang(fr.W, 2)}. `;
    if (sigF) {
      kal += bm.length
        ? "Uji lanjut Wilcoxon dengan koreksi Bonferroni menunjukkan perbedaan bermakna pada pasangan " +
          bm.map((w) => `${PENDEK[w.a].toLowerCase()} – ${PENDEK[w.b].toLowerCase()} (p-Bonferroni ${pfEq(w.p_bonf)}; r = ${w.r_s})`).join("; ") + "."
        : "Namun, setelah koreksi Bonferroni tidak ada pasangan kondisi yang berbeda bermakna.";
    }

    // RM 1-3 for Step 5.2
    const rm = {};
    const tbrM = getMatrixFor(rows, "Frontal (Fz, F3, F4)", "TBR");
    if (tbrM.length >= 3) {
      const f1 = friedmanTest(tbrM);
      rm.rm1_bars = KOND.map((k, j) => {
        const col = tbrM.map((r) => r[j]).slice().sort((a, b) => a - b);
        return { k, label: PENDEK[k], med: quantile(col, 0.5), q1: quantile(col, 0.25), q3: quantile(col, 0.75) };
      });
      rm.rm1 = `Median TBR frontal: ${rm.rm1_bars.map((b) => `${b.label.toLowerCase()} ${ang(b.med, 2)}`).join(", ")}. Uji Friedman (N=${tbrM.length}): χ²(3) = ${ang(f1.chi, 2)}, p ${fp(f1.p)}, W = ${ang(f1.W, 2)}.`;
    }
    rm.rm2_rows = [];
    rm.rm2_lines = {};
    PITA.forEach(([bb, _lo, _hi, nm, col]) => {
      const m2 = getMatrixFor(rows, "Rata-rata semua kanal", bb + "_rel");
      if (m2.length >= 3) {
        const f2 = friedmanTest(m2);
        const meds = KOND.map((_, j) => quantile(m2.map((r) => r[j]).slice().sort((a, b) => a - b), 0.5));
        rm.rm2_rows.push([nm + " relatif (%)", ...meds.map((v) => ang(v, 1)), fp(f2.p), f2.p < 0.05 ? "berbeda" : "sama"]);
        rm.rm2_lines[bb] = { label: nm, color: col, vals: meds.map((v) => Number(v.toFixed(2))) };
      }
    });
    const occM = getMatrixFor(rows, "Oksipital (O1, Oz, O2)", "alpha_abs");
    if (occM.length >= 3) {
      const drops = occM.map((r) => ((r[0] - r[1]) / Math.max(r[0], 1e-9)) * 100).sort((a, b) => a - b);
      const wOcc = wilcoxonPair(occM.map((r) => r[0]), occM.map((r) => r[1]));
      rm.rm3 = `Alfa oksipital turun pada ${drops.filter((d) => d > 0).length} dari ${drops.length} anak; median penurunan ${ang(quantile(drops, 0.5), 1)}%; Wilcoxon tutup vs buka: p ${fp(wOcc.p)}.`;
    }

    const maxX = Math.max(16, fr.chi * 1.25);
    const chi_curve_x = [], chi_curve_y = [];
    for (let s = 0; s <= 100; s++) {
      const xv = (s / 100) * maxX;
      chi_curve_x.push(Number(xv.toFixed(2)));
      chi_curve_y.push(Number(chi2Df3Pdf(xv).toFixed(4)));
    }

    return {
      ok: true, stat_ready: true, n: N, roi: roiNama, met_nama: metNama, met,
      subjects: subjects.map(([sid, m], idx) => ({ sid, vals: KOND.map((k) => m[k]), ranks: fr.ranks[idx] })),
      desc,
      shapiro: KOND.map((k) => ({ k, label: PENDEK[k], W: "–", p: "nonparametrik", normal: false, kesimpulan: "uji nonparametrik" })),
      friedman: {
        chi: Number(fr.chi.toFixed(3)), p: fr.p, p_fp: fp(fr.p), p_s: fr.p.toFixed(4).replace(".", ","),
        W: Number(fr.W.toFixed(3)), w_label: wLabel, sig: sigF,
        R: Object.fromEntries(KOND.map((k, j) => [k, fr.Rj[j]])),
        chi_curve_x, chi_curve_y,
      },
      wilcoxon, report_text: kal, s1_hit, s3_hit, s4_example, rm,
    };
  }

  function getMatrixFor(rows, roiNama, met) {
    const bySub = {};
    rows.forEach((r) => {
      if (r.daerah !== roiNama) return;
      if (!bySub[r.subjek]) bySub[r.subjek] = {};
      const v = Number(r[met]);
      if (Number.isFinite(v)) bySub[r.subjek][r.kondisi] = v;
    });
    return Object.values(bySub).filter((m) => KOND.every((k) => Number.isFinite(m[k]))).map((m) => KOND.map((k) => m[k]));
  }

  function parseCsvRows(text) {
    const lines = text.trim().split(/\r?\n/);
    if (lines.length < 2) return [];
    const sep = lines[0].includes("\t") ? "\t" : ",";
    const headers = lines[0].split(sep).map((h) => h.trim().replace(/^"|"$/g, ""));
    return lines.slice(1).map((ln) => {
      const vals = ln.split(sep).map((v) => v.trim().replace(/^"|"$/g, ""));
      const obj = {};
      headers.forEach((h, i) => {
        const num = Number(vals[i]);
        obj[h] = vals[i] !== "" && !isNaN(num) && h !== "subjek" && h !== "kondisi" && h !== "daerah" ? num : vals[i];
      });
      return obj;
    });
  }

  function inspectSignalClient(payload, k, tSec) {
    const sig = payload.signals[k];
    const fs = sig.fs;
    const idx = Math.floor(tSec * fs);
    if (idx < 0 || idx >= sig.y.length) return { ok: false };
    const half = Math.floor(fs);
    const a = Math.max(0, idx - half), b = Math.min(sig.y.length, idx + half);
    const seg = sig.y.slice(a, b);
    const mean = seg.reduce((s, v) => s + v, 0) / Math.max(1, seg.length);
    const N = seg.length;
    // DFT 3..35 Hz in 0.5 Hz steps
    let bestF = 10, bestP = -1;
    for (let f = 3; f <= 35; f += 0.5) {
      let re = 0, im = 0;
      for (let n = 0; n < N; n++) {
        const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / Math.max(1, N - 1));
        const val = (seg[n] - mean) * w;
        const angRad = (2 * Math.PI * f * n) / fs;
        re += val * Math.cos(angRad);
        im -= val * Math.sin(angRad);
      }
      const pwr = re * re + im * im;
      if (pwr > bestP) { bestP = pwr; bestF = f; }
    }
    const band = bestF < 4 ? "delta" : bestF < 8 ? "theta" : bestF < 13 ? "alpha" : "beta";
    const rej = sig.rej.some(([ra, rb]) => tSec >= ra && tSec <= rb);
    const shares = KOND.map((kk) => `${PENDEK[kk]} ${ang(payload.spectra[kk].bands[band].rel, 1)}%`).join("  |  ");
    let text = `${PENDEK[k]} · detik ke-${ang(tSec, 2)}: gelombang menonjol ≈ ${ang(bestF, 1)} Hz → pita ${band.toUpperCase()}.\nPorsi pita di keempat kondisi: ${shares}`;
    if (rej) text += "\n⚠ Bagian ini DIBUANG dari perhitungan (artefak gerak/kedip atau noise otot).";
    return { ok: true, text, peak_hz: bestF, band, rejected: rej };
  }

  async function handle(url, opts = {}) {
    const u = new URL(url, location.href);
    const path = u.pathname.replace(/^.*\/api\//, "/api/");
    const body = opts.body ? JSON.parse(opts.body) : {};

    if (path === "/api/meta") {
      if (!metaCache) {
        const r = await fetch("./data/meta.json");
        metaCache = await r.json();
      }
      return metaCache;
    }

    if (path === "/api/load-demo-subject") {
      const r = await fetch("./data/demo.json");
      subjectBundle = await r.json();
      subjectPrefix = "demo";
      const roi = body.roi || Object.keys(subjectBundle.by_roi)[0];
      return { ok: true, ...subjectBundle.by_roi[roi] };
    }

    if (path === "/api/process-subject") {
      const sid = body.sid || "sub-NDARZT957CWG";
      subjectPrefix = sid.includes("SIMULASI") ? "demo" : "real";
      const file = subjectPrefix === "demo" ? "./data/demo.json" : "./data/real.json";
      const r = await fetch(file);
      subjectBundle = await r.json();
      const jid = "local_" + Date.now();
      jobs[jid] = { sid, stage: 7, pct: 100, status: "done", message: `Hasil olahan tersimpan untuk ${sid}; file EEG mentah tidak diproses di browser.` };
      return { ok: true, job_id: jid };
    }

    if (path === "/api/job-status") {
      const jid = u.searchParams.get("id");
      return { ok: true, ...(jobs[jid] || { status: "done", pct: 100, stage: 7, message: "Selesai" }) };
    }

    if (path === "/api/subject-view") {
      if (!subjectBundle) {
        const r = await fetch("./data/real.json");
        subjectBundle = await r.json();
        subjectPrefix = "real";
      }
      const roi = u.searchParams.get("roi") || Object.keys(subjectBundle.by_roi)[0];
      return { ok: true, ...(subjectBundle.by_roi[roi] || Object.values(subjectBundle.by_roi)[0]) };
    }

    if (path === "/api/subject-signal-inspect") {
      const k = u.searchParams.get("k") || "EC";
      const t = parseFloat(u.searchParams.get("t") || "0");
      const roi = u.searchParams.get("roi") || Object.keys(subjectBundle.by_roi)[0];
      const pl = subjectBundle.by_roi[roi] || Object.values(subjectBundle.by_roi)[0];
      return inspectSignalClient(pl, k, t);
    }

    if (path === "/api/load-demo-group") {
      const r = await fetch("./data/group_demo.json");
      groupRows = await r.json();
      return { ok: true, n: new Set(groupRows.map((x) => x.subjek)).size, demo: true };
    }

    if (path === "/api/upload-group") {
      const files = body.files || [];
      const all = [];
      for (const f of files) {
        const bin = atob(f.b64);
        if (f.name.toLowerCase().endsWith(".csv")) {
          all.push(...parseCsvRows(bin));
        } else if (window.XLSX) {
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          const wb = window.XLSX.read(bytes, { type: "array" });
          const sheet = wb.Sheets["hasil"] || wb.Sheets[wb.SheetNames[0]];
          all.push(...window.XLSX.utils.sheet_to_json(sheet));
        } else {
          throw new Error("Untuk membaca .xlsx di mode statis tanpa server Python, sambungkan internet atau unggah file .csv.");
        }
      }
      if (!all.length) throw new Error("File hasil kosong atau format tidak sesuai.");
      groupRows = all;
      return { ok: true, n: new Set(all.map((x) => x.subjek)).size, files_count: files.length, warnings: [] };
    }

    if (path === "/api/group-stats") {
      if (!groupRows) return { ok: false, reason: "Belum ada data kelompok.", n: 0 };
      const roi = u.searchParams.get("roi") || "Frontal (Fz, F3, F4)";
      const met = u.searchParams.get("met") || "TBR (theta/beta)";
      return computeGroupStats(groupRows, roi, met);
    }

    throw new Error("Fitur ini (memproses file .set mentah) memerlukan backend Python cloud/lokal. Di mode web statis, gunakan hasil olahan bawaan (sub-NDARZT957CWG) atau unggah file .xlsx/.csv pada Hasil Kelompok.");
  }

  function getTopoUrl(kind) {
    return `./data/topo_${subjectPrefix}_${kind}.png`;
  }

  window.EEGStandalone = { handle, getTopoUrl };
})();
