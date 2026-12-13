/**
 * app.js — Aplikasi Web EEG 4 Kondisi (Kelompok 3)
 */
(function () {
  const S = {
    meta: null,
    page: "beranda",
    alurStage: 0,
    alurTarget: null,
    alurRoi: null,
    alurMet: null,
    alurKondisi: "EC",
    subjectData: null,
    groupData: null,
    sigWinStart: 0,
    sigWinWidth: 10,
    sigShowAlpha: true,
    sigPlayRaf: 0,
    sigPlaying: false,
    activeJobId: null,
    batchJobId: null,
    staticMode: false,
  };

  // ==================== HELPERS ====================
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function ang(x, d = 1) {
    if (x === null || x === undefined || !Number.isFinite(Number(x))) return "–";
    const num = Number(x);
    const fixed = num.toFixed(d);
    const [intP, decP] = fixed.split(".");
    const intFmt = intP.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return d > 0 ? `${intFmt},${decP}` : intFmt;
  }

  function setStatus(text, type = "ok") {
    $("#status-text").textContent = text;
    const dot = $("#status-dot");
    dot.className = "status-dot" + (type === "ok" ? "" : " " + type);
  }

  function updateSidebarState() {
    const sc = $("#sb-active-child");
    const sg = $("#sb-active-group");
    if (S.subjectData) {
      sc.textContent = S.subjectData.sid + (S.subjectData.demo ? " (Simulasi)" : "");
      sc.style.color = "#1E8E5A";
    } else {
      sc.textContent = "Belum dipilih";
      sc.style.color = "";
    }
    if (S.groupData && S.groupData.ok) {
      sg.textContent = `${S.groupData.n} anak`;
      sg.style.color = "#1E8E5A";
    } else if (S.meta?.state?.group_n > 0) {
      sg.textContent = `${S.meta.state.group_n} anak`;
      sg.style.color = "#1E8E5A";
    } else {
      sg.textContent = "Belum dimuat";
      sg.style.color = "";
    }
  }

  async function api(url, opts = {}) {
    const relUrl = url.startsWith("/") ? "." + url : url;
    if (S.staticMode && window.EEGStandalone) {
      return window.EEGStandalone.handle(relUrl, opts);
    }
    try {
      const res = await fetch(relUrl, {
        headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
        ...opts,
      });
      const ctype = res.headers.get("content-type") || "";
      if (!ctype.includes("application/json")) {
        throw new Error("Non-JSON response");
      }
      const data = await res.json();
      if (!res.ok && !data.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      return data;
    } catch (err) {
      if (!S.staticMode && relUrl.includes("/api/meta") && window.EEGStandalone) {
        S.staticMode = true;
        return window.EEGStandalone.handle(relUrl, opts);
      }
      throw err;
    }
  }

  function getTopoSrc(roi, kind) {
    if (S.staticMode && window.EEGStandalone) {
      return window.EEGStandalone.getTopoUrl(kind);
    }
    return `./api/subject-topo.png?roi=${encodeURIComponent(roi)}&kind=${kind}&t=${Date.now()}`;
  }

  function bindGlossary(root) {
    const pop = $("#glossary-popover");
    $$(".glossary-chip", root).forEach((el) => {
      el.addEventListener("mouseenter", () => {
        const key = el.dataset.term;
        const txt = S.meta?.glosarium?.[key];
        if (!txt) return;
        pop.textContent = txt;
        pop.classList.remove("hidden");
        const rect = el.getBoundingClientRect();
        pop.style.left = Math.min(window.innerWidth - 360, Math.max(10, rect.left)) + "px";
        pop.style.top = Math.min(window.innerHeight - 100, rect.bottom + 8) + "px";
      });
      el.addEventListener("mouseleave", () => pop.classList.add("hidden"));
    });
  }

  function glossaryHtml(terms) {
    return `<div class="glossary-row"><span style="font-size:12px;color:var(--muted);font-weight:600">Istilah:</span>${terms
      .map((t) => `<span class="glossary-chip" data-term="${esc(t)}">${esc(t)} ⓘ</span>`)
      .join("")}</div>`;
  }

  function tabelPitaHtml() {
    const colorMap = Object.fromEntries(S.meta.pita.map((p) => [p[0], p[4]]));
    const rows = S.meta.pita_tabel
      .map(([k, nm, rg, saat, guna]) => {
        const bg = colorMap[k] || "#D9DCE3";
        return `<tr>
          <td><span class="band-pill" style="background:${bg}">${esc(nm)}</span></td>
          <td><b>${esc(rg)}</b></td>
          <td>${esc(saat)}</td>
          <td style="font-weight:${k === "theta" || k === "beta" ? "700" : "400"};color:${k ? "inherit" : "var(--muted)"}">${esc(guna)}</td>
        </tr>`;
      })
      .join("");
    return `
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Pita</th><th>Rentang</th><th>Biasanya muncul saat</th><th>Dipakai untuk</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <div class="hit-box" style="margin-top:8px">🧮 Contoh data asli sub-NDARZT957CWG (mata tertutup, frontal, Δf = 0,5 Hz): theta berisi 8 titik (4,0–7,5 Hz), jumlahnya 6,463 → 6,463 × 0,5 = 3,231 µV². Daya total 1–40 Hz = 26,741 µV² → theta relatif = 3,231 / 26,741 × 100 = 12,1%. Beta = 2,309 µV² → TBR = 3,231 / 2,309 = 1,40. Batas bawah pita ikut dihitung, batas atas tidak (8 Hz masuk alfa).</div>
    `;
  }

  function setupHiResCanvas(cv, heightPx) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, cv.clientWidth || cv.parentElement?.clientWidth || 720);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(heightPx * dpr);
    cv.style.height = heightPx + "px";
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, heightPx);
    return { ctx, w, h: heightPx };
  }

  // ==================== NAVIGATION ====================
  function openPage(page) {
    S.page = page;
    $$(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.page === page));
    $$(".page").forEach((p) => p.classList.toggle("active", p.id === "page-" + page));
    if (page === "alur") renderAlur();
    if (page === "lab") renderLab();
    if (page === "anak" && S.subjectData) renderSubjectCharts();
    if (page === "grup") { if (S.groupData?.ok) renderGroupCharts(); else loadSimGroup(); }
  }

  // ==================== PAGE 1: BERANDA ====================
  function renderBeranda() {
    const M = S.meta;
    const host = $("#page-beranda");
    host.innerHTML = `
      <div class="card hero-card">
        <div class="hero-eyebrow">PROYEK PENGOLAHAN SINYAL BIOMEDIK</div>
        <h1 class="hero-title">${esc(M.judul)}</h1>
        <div class="hero-meta">
          <b>${esc(M.kelompok)}</b> · ${esc(M.matkul)}<br/>
          Dosen pengampu: ${esc(M.dosen)}
        </div>
      </div>

      <div class="card">
        <h2 class="card-title">Tentang proyek</h2>
        <p style="margin:0;color:#363E4D">${esc(M.deskripsi)}</p>
        <p class="home-note">Gunakan menu <b>Alur Analisis</b> untuk mengikuti tahapan dari berkas EEG sampai hasil statistik. Istilah dan konsep dijelaskan pada langkah yang menggunakannya.</p>
      </div>

      <div class="sec-title">Empat Kondisi yang Dibandingkan</div>
      <div class="grid-4">
        ${M.kond
          .map((k) => {
            const col = M.warna[k];
            const [sub, desc] = M.kartu_kond[k];
            return `
            <div class="card accent-top" style="--accent:${col}">
              <div style="font-size:15px;font-weight:800;color:${col}">${esc(M.nama[k].split(" (")[0])}</div>
              <div style="font-size:12px;font-weight:700;color:var(--muted);margin:2px 0 8px">${esc(sub)}</div>
              <p style="font-size:12.5px;color:#363E4D;margin:0 0 10px">${esc(desc)}</p>
              <canvas class="anim-canvas" data-wave-cond="${k}" style="background:#FAFBFD"></canvas>
            </div>`;
          })
          .join("")}
      </div>

      <div class="card">
        <h2 class="card-title">Flow Pengolahan Data (Klik tahap untuk membuka di Alur Analisis)</h2>
        <div class="hflow-bar" id="home-stepper">
          ${M.bagian
            .map(
              (b, i) => `
            ${i > 0 ? `<div class="hflow-arrow">→</div>` : ""}
            <button class="hflow-box ${i === 0 ? "active" : ""}" style="--fc:${b.warna}" data-stage-idx="${i}">
              <div class="hflow-num">TAHAP ${i + 1}</div>
              <div class="hflow-title">${esc(b.judul)}</div>
              <div class="hflow-sub">${esc(b.sub || "")}</div>
            </button>`
            )
            .join("")}
        </div>
      </div>
    `;

    bindGlossary(host);
    EEGAnim.mountConceptPrism($("#cv-home-prism", host));
    $$("[data-wave-cond]", host).forEach((cv) => {
      const k = cv.dataset.waveCond;
      EEGAnim.mountWavePreview(cv, k, M.warna[k]);
    });
    $("#btn-go-lab-from-home", host)?.addEventListener("click", () => openPage("lab"));

    // Animasi highlight berurutan pada flow 4 tahap + klik menuju Alur Analisis
    const steps = $$(".hflow-box", host);
    let idxLit = 0;
    setInterval(() => {
      if (!document.body.contains(host)) return;
      idxLit = (idxLit + 1) % steps.length;
      steps.forEach((s, j) => s.classList.toggle("active", j === idxLit));
    }, 1800);
    steps.forEach((s) => {
      s.addEventListener("click", () => {
        S.alurStage = Number(s.dataset.stageIdx) || 0;
        S.alurTarget = null;
        openPage("alur");
      });
    });
  }

  function applyFolderScanResult(snap) {
    S.meta.state = { ...S.meta.state, ...snap };
    populateSubjectDropdown(snap.subjects || []);
    if ($("#inp-folder")) $("#inp-folder").value = snap.folder || "";
    updateFolderExcelButtons();
    if (S.page === "alur") renderAlur();
  }

  // ==================== DESKRIPSI DATASET (DIGABUNG DI TAHAP 1 ALUR ANALISIS) ====================
  function buildDatasetSectionHtml() {
    const M = S.meta;
    const st = M.state || {};
    const part = st.participants;
    const subs = st.subjects || [];
    const excels = st.excel_files || [];
    const zips = st.zip_files || [];

    const partSummaryHtml = part
      ? `<div class="arti-box" style="margin-top:10px">
          <div class="arti-box-title">✓ ${esc(part.filename)} terbaca langsung dari folder dataset</div>
          Total di file: <b>${part.total}</b> subjek · Usia 12–17 tahun: <b>${part.age_12_17}</b> anak · Memenuhi usia &amp; lengkap 3 tugas acuan: <b>${part.eligible}</b> anak (${part.male} L, ${part.female} P).
         </div>`
      : `<div class="card soft-warn" style="margin-top:10px;padding:10px 14px;font-size:13px">File <code>participants.tsv</code> belum ditemukan di folder saat ini.</div>`;

    const subsRowsHtml = subs.length
      ? subs
          .map(
            (s) => `
          <tr class="${s.lengkap ? "" : "row-warn"}">
            <td><b>${esc(s.sid)}</b></td>
            <td>${s.age ? ang(s.age, 1) + " thn" : "–"} ${s.sex ? `(${esc(s.sex)})` : ""}</td>
            <td>${s.rest ? "✓" : "✗"}</td>
            <td>${s.vid ? "✓" : "✗"}</td>
            <td>${s.task ? "✓" : "✗"}</td>
            <td>${s.all_tasks_count} file tugas · ${ang(s.size_mb, 1)} MB</td>
            <td><button class="btn btn-sm btn-primary ds-run-sub" data-sid="${esc(s.sid)}" ${s.lengkap ? "" : "disabled"}>▶ Proses &amp; Buka</button></td>
          </tr>`
          )
          .join("")
      : `<tr><td colspan="7" style="text-align:center;color:var(--muted)">Belum ada file <code>*_eeg.set</code> terdeteksi di folder ini.</td></tr>`;

    const partPreviewRows = (part?.preview || []).slice(0, 25)
      .map(
        (r) => `
      <tr class="${r.in_folder ? "row-sig" : ""}">
        <td><b>${esc(r.sid)}</b></td>
        <td>${r.age !== null ? ang(r.age, 2) : "–"}</td>
        <td>${esc(r.sex || "–")}</td>
        <td>${r.release || "–"}</td>
        <td>${r.eligible ? "✓ Memenuhi" : "Tidak"}</td>
        <td>${r.in_folder ? '<span class="chip-status chip-ok" style="padding:2px 8px;font-size:11px">Ada di folder ✓</span>' : '<span style="color:var(--muted)">Belum diunduh</span>'}</td>
      </tr>`
      )
      .join("");

    return `
      <div class="card accent-top" style="--accent:var(--acc)">
        <h2 class="card-title">${S.staticMode ? "🌐 Deskripsi Data &amp; Dataset Bawaan Web" : "📁 Deskripsi Data &amp; Folder Dataset Aktif"}</h2>
        ${
          S.staticMode
            ? `<div class="arti-box" style="margin-bottom:10px"><div class="arti-box-title">✓ Mode Web Online Aktif</div>Berkas ini memuat hasil olahan ringkas dari peserta <b>sub-NDARZT957CWG</b> untuk RestingState, DespicableMe, dan tugas Contrast Change Detection. EEG mentah (sekitar 417 MB) tidak ikut diunduh; contoh ini hanya satu peserta dan bukan kesimpulan kelompok.</div>`
            : `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px">
          <button class="btn btn-soft" id="ds-btn-pick">📂 Pilih Folder Dataset</button>
          <input class="input" id="ds-inp-folder" style="min-width:240px;flex:1" placeholder="Contoh: C:\\KULIAH\\semester 3\\PSB\\1" value="${esc(st.folder || "")}" />
          <button class="btn btn-primary" id="ds-btn-scan">🔍 Scan Folder</button>
          ${M.default_dataset_path ? `<button class="btn btn-soft" id="ds-btn-default">📌 Folder Acuan (${esc(M.default_dataset_path)})</button>` : ""}
          <label class="btn btn-soft" style="cursor:pointer">
            📤 Unggah .set / .tsv
            <input type="file" id="ds-inp-upload" multiple accept=".set,.tsv,.csv" style="display:none" />
          </label>
        </div>`
        }

        <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin:8px 0">
          <b>Healthy Brain Network EEG (HBN-EEG) Release 4</b>
          <a href="${esc(M.tautan)}" target="_blank" rel="noopener" style="color:var(--acc);font-weight:700;text-decoration:none">↗ ${esc(M.tautan)}</a>
          <span style="font-size:12px;color:var(--muted)">${esc(M.rujukan)}</span>
        </div>

        <div class="grid-5" style="margin:10px 0">
          ${[
            [part ? String(part.total) : "324", "subjek Release 4"],
            ["128 + Cz", "kanal EGI HydroCel"],
            ["500 Hz", "frekuensi sampling"],
            ["BIDS", "format data mentah"],
            [".set + .tsv", "sinyal + penanda waktu"],
          ]
            .map(([a, b]) => `<div class="fact-tile"><div class="fact-val">${esc(a)}</div><div class="fact-lbl">${esc(b)}</div></div>`)
            .join("")}
        </div>

        ${partSummaryHtml}

        <div class="sub-label">Subjek EEG di Folder (${subs.length} ditemukan)</div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>ID Subjek</th><th>Usia / JK</th><th>RestingState</th><th>Video</th><th>Tugas</th><th>Kelengkapan</th><th>Aksi</th></tr></thead>
            <tbody>${subsRowsHtml}</tbody>
          </table>
        </div>

        ${
          excels.length || zips.length
            ? `<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px">
                ${excels.map((ex) => `<button class="btn btn-sm btn-ok ds-load-excel" data-path="${esc(ex.path)}">📊 Muat Excel: ${esc(ex.name)}</button>`).join("")}
                ${zips.map((zp) => `<button class="btn btn-sm btn-soft ds-extract-zip" data-path="${esc(zp.path)}">📦 Ekstrak: ${esc(zp.name)}</button>`).join("")}
              </div>`
            : ""
        }

        ${
          part
            ? `<details style="margin-top:10px">
                <summary style="cursor:pointer;font-weight:700;color:var(--acc);font-size:12.5px">
                  Lihat Daftar Subjek ${esc(part.filename)} (${part.eligible} memenuhi kriteria)
                </summary>
                <div class="table-wrap" style="margin-top:8px">
                  <table class="data-table">
                    <thead><tr><th>participant_id</th><th>Usia (thn)</th><th>JK</th><th>Release</th><th>Kriteria</th><th>Status Lokal</th></tr></thead>
                    <tbody>${partPreviewRows}</tbody>
                  </table>
                </div>
              </details>`
            : ""
        }

        <div class="card soft-warn accent-left" style="--accent:var(--warn);margin-top:12px;margin-bottom:0;padding:12px 14px">
          <div style="font-weight:800;color:var(--warn);margin-bottom:4px">⚠ Catatan Data Mentah &amp; Keterbatasan</div>
          <div style="font-size:12.5px;color:#5A4210">Data HBN-EEG dibagikan <b>MENTAH</b> (masih mengandung offset DC, drift &lt;1 Hz, listrik 60 Hz, kedipan mata, &amp; EMG). Keterbatasan: ${M.keterbatasan.map((s, i) => `(${"abc"[i]}) ${esc(s)}`).join(" ")}</div>
        </div>
      </div>
    `;
  }

  function bindDatasetSectionEvents(root) {
    const M = S.meta;
    $("#ds-btn-pick", root)?.addEventListener("click", async () => {
      try {
        setStatus("Membuka dialog folder dataset …", "busy");
        const r = await api("/api/pick-folder", { method: "POST", body: "{}" });
        if (r.cancelled) { setStatus("Pemilihan folder dibatalkan."); return; }
        applyFolderScanResult(r);
        setStatus(`Folder dataset dimuat: ${(r.subjects || []).length} anak EEG ditemukan.`, "ok");
      } catch (e) { setStatus(e.message, "err"); }
    });
    $("#ds-btn-scan", root)?.addEventListener("click", async () => {
      const f = $("#ds-inp-folder", root).value.trim();
      if (!f) return setStatus("Masukkan path folder dataset.", "warn");
      try {
        setStatus("Memindai folder dataset …", "busy");
        const r = await api("/api/scan-folder", { method: "POST", body: JSON.stringify({ folder: f }) });
        applyFolderScanResult(r);
        setStatus(`Folder dipindai: ${(r.subjects || []).length} anak ditemukan.`, "ok");
      } catch (e) { setStatus(e.message, "err"); }
    });
    $("#ds-btn-default", root)?.addEventListener("click", async () => {
      try {
        setStatus(`Memindai ${M.default_dataset_path} …`, "busy");
        const r = await api("/api/scan-folder", { method: "POST", body: JSON.stringify({ folder: M.default_dataset_path }) });
        applyFolderScanResult(r);
        setStatus(`Folder acuan dimuat: ${(r.subjects || []).length} anak ditemukan.`, "ok");
      } catch (e) { setStatus(e.message, "err"); }
    });
    $("#ds-inp-upload", root)?.addEventListener("change", (e) => uploadSubjectFilesFromInput(e.target.files));
    $$(".ds-run-sub", root).forEach((b) => {
      b.addEventListener("click", () => {
        const sid = b.dataset.sid;
        openPage("anak");
        if ($("#sel-anak")) $("#sel-anak").value = sid;
        updateTaskSelectorsForSubject(sid);
        $("#btn-proses-anak")?.click();
      });
    });
    $$(".ds-load-excel", root).forEach((b) => {
      b.addEventListener("click", async () => {
        try {
          setStatus("Memuat file Excel hasil …", "busy");
          const r = await api("/api/load-folder-excel", { method: "POST", body: JSON.stringify({ paths: [b.dataset.path] }) });
          openPage("grup");
          await refreshGroupStats();
          setStatus(`Berhasil memuat ${r.n} anak dari Excel di folder.`, "ok");
        } catch (e) { setStatus(e.message, "err"); }
      });
    });
    $$(".ds-extract-zip", root).forEach((b) => {
      b.addEventListener("click", async () => {
        try {
          setStatus("Mengekstrak arsip .zip …", "busy");
          const r = await api("/api/extract-zip", { method: "POST", body: JSON.stringify({ path: b.dataset.path }) });
          applyFolderScanResult(r);
          setStatus("Arsip .zip selesai diekstrak dan dipindai.", "ok");
        } catch (e) { setStatus(e.message, "err"); }
      });
    });
  }

  let alurCmpCtrl = null;

  const otakHtml = () => `
    <div class="sub-label">Bagian otak dan kanalnya</div>
    <div class="table-wrap"><table class="data-table"><thead><tr><th>Bagian</th><th>Kanal contoh</th><th>Antara lain berkaitan dengan</th></tr></thead><tbody>${[
      ["Depan (frontal)", "Fz, F3, F4", "perhatian, perencanaan, memori kerja, kendali diri, emosi"],
      ["Tengah (sentral)", "C3, Cz, C4", "gerakan dan sentuhan"],
      ["Samping (temporal)", "T7, T8", "pendengaran, bahasa, ingatan"],
      ["Atas-belakang (parietal)", "P3, Pz, P4", "sensasi tubuh, posisi ruang, perhatian"],
      ["Belakang (oksipital)", "O1, Oz, O2", "penglihatan"],
    ].map((r) => `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join("")}</tbody></table></div>
    <p style="font-size:12.5px;color:var(--muted)">Satu bagian otak mengurus banyak fungsi, dan elektroda di kulit kepala menangkap campuran sinyal dari sekitarnya.</p>`;

  // ==================== PAGE 2: ALUR ANALISIS ====================
  function renderAlur() {
    const M = S.meta;
    if (!S.alurRoi) S.alurRoi = M.roi[0];
    if (!S.alurMet) S.alurMet = M.ukuran_grup[0];

    const host = $("#page-alur");
    const anakData = S.subjectData && !S.subjectData.demo ? S.subjectData : null;
    const alurData = alurSd();
    const pakaiAnak = !!anakData && alurData === anakData;
    const alurKondisi = ["EC", "VID", "TASK"].includes(S.alurKondisi) ? S.alurKondisi : "EC";
    S.alurKondisi = alurKondisi;
    const subTag = pakaiAnak ? `Sinyal: <b>${esc(anakData.sid)}</b>` : `Sinyal: <b>data simulasi belajar</b>`;
    const grpTag = S.groupData?.ok
      ? `Data kelompok: <b>${S.groupData.n} anak${isSimGroup(S.groupData) ? " (simulasi)" : ""}</b>`
      : `Data kelompok: belum ada (buka <b>Hasil Kelompok</b>)`;

    host.innerHTML = `
      <div class="card" style="padding:14px 18px">
        <div class="alur-toolbar">
          <div>
            <h2 style="margin:0;font-size:18px;font-weight:800;color:var(--navy)">Alur Analisis EEG 4 Tahap (Non-AI · Berbasis Statistika)</h2>
            <div style="font-size:12.5px;color:var(--muted);margin-top:2px">${subTag} · ${grpTag}</div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
            <label style="font-size:12px;font-weight:700;color:var(--muted)">Sumber sinyal</label>
            <select class="select" id="alur-src-sel">${anakData ? `<option value="anak" ${pakaiAnak ? "selected" : ""}>Anak: ${esc(anakData.sid)}${anakData.uploaded ? " (upload)" : ""}</option>` : ""}<option value="sim" ${pakaiAnak ? "" : "selected"}>Simulasi belajar</option></select>
            <label class="btn btn-soft btn-sm" style="cursor:pointer">📂 Pilih Folder Dataset Anak<input type="file" id="alur-files" webkitdirectory directory multiple style="display:none" /></label>
            <label style="font-size:12px;font-weight:700;color:var(--muted)">Daerah otak</label>
            <select class="select" id="alur-roi-sel">${M.roi.map((r) => `<option ${r === S.alurRoi ? "selected" : ""}>${esc(r)}</option>`).join("")}</select>
            <label style="font-size:12px;font-weight:700;color:var(--muted)">Ukuran (statistik)</label>
            <select class="select" id="alur-met-sel">${M.ukuran_grup.map((m) => `<option ${m === S.alurMet ? "selected" : ""}>${esc(m)}</option>`).join("")}</select>
            <button class="btn btn-soft btn-sm" id="alur-refresh-btn">⟳ Perbarui</button>
          </div>
        </div>

        <div class="hflow-bar" id="alur-hflow" style="margin-top:12px;margin-bottom:0">
          ${M.bagian
            .map(
              (b, i) => `
            ${i > 0 ? `<div class="hflow-arrow">→</div>` : ""}
            <button class="hflow-box ${i === S.alurStage ? "active" : ""}" style="--fc:${b.warna}" data-stage="${i}">
              <div class="hflow-num">TAHAP ${i + 1}</div>
              <div class="hflow-title">${esc(b.judul)}</div>
              <div class="hflow-sub">${esc(b.sub || "")}</div>
            </button>`
            )
            .join("")}
        </div>
      </div>

      <div class="card alur-substeps-card">
        <div class="substeps-heading"><div><h3>Subtahap yang dipelajari</h3><p>Pilih satu langkah; grafik dan penjelasan di bawah akan mengikuti pilihan ini.</p></div></div>
        <div id="alur-substeps" class="alur-substeps" role="group" aria-label="Pilih subtahap"></div>
      </div>
      <div id="alur-upload-msg" class="card soft-warn hidden" style="padding:10px 14px"></div>
      <div id="alur-live-compare"></div>

      <div class="alur-layout">
        <div class="alur-diagram" id="alur-diagram"></div>
        <div id="alur-detail"></div>
      </div>
    `;

    $("#alur-src-sel", host).addEventListener("change", (e) => { S.alurSumber = e.target.value; renderAlur(); });
    $("#alur-files", host).addEventListener("change", async (e) => {
      const files = Array.from(e.target.files);
      e.target.value = "";
      if (!files.length) return;
      const msg = $("#alur-upload-msg", host);
      msg.textContent = `Membaca ${files.length} berkas dari folder dataset … tunggu sebentar.`;
      msg.classList.remove("hidden");
      const hasil = await processLocalFolder(files);
      if (hasil?.payload && S.subjectData?.uploaded) {
        S.alurSumber = "anak";
        renderAlur();
        setStatus(`Data folder ${S.subjectData.sid} siap dipakai di Alur Analisis.`, "ok");
      } else if (!hasil?.group && $("#alur-upload-msg")) {
        $("#alur-upload-msg").textContent = hasil?.error || "Pilih folder yang berisi rekaman EEG dan penanda waktunya.";
      }
    });

    if (!S.alurTarget || !M.bagian[S.alurStage].langkah.some((x) => x[1] === S.alurTarget)) S.alurTarget = M.bagian[S.alurStage].langkah[0][1];
    alurCmpCtrl = alurData ? EEGProses.mount($("#alur-live-compare", host), {
      payload: alurData, mode: "alur", step: S.alurTarget, cond: S.alurKondisi,
      onCond: (k) => { S.alurKondisi = k; },
    }) : null;
    $("#alur-live-compare", host).classList.toggle("hidden", S.alurTarget.startsWith("4."));

    // Subtahap dipilih dari selector di atas animasi; penjelasan lengkap tampil di bawah.
    const diag = $("#alur-diagram", host);
    diag.innerHTML = M.bagian
      .map((b, i) => {
        if (i !== S.alurStage) return "";
        const isStageActive = true;
        const nodesHtml = b.langkah
          .map(
            (a) => `
          <div class="flow-arrow-v" style="color:${b.warna}">↓</div>
          <button class="step-node-btn ${S.alurTarget === a[1] ? "active" : ""}" data-step="${esc(a[1])}" data-stage="${i}">
            <div class="step-node-code" style="background:${b.warna}">${esc(a[1])}</div>
            <div class="step-node-body">
              <div class="step-node-title">${esc(a[2])}</div>
            </div>
          </button>`
          )
          .join("");
        return `
          ${i > 0 ? `<div class="flow-arrow-v" style="color:var(--navy)">▼</div>` : ""}
          <button class="stage-head-btn ${isStageActive ? "active" : ""}" style="background:${b.warna}" data-stage="${i}">
            <div class="stage-head-sub">TAHAP ${i + 1} · ${esc(b.sub || "")}</div>
            <div class="stage-head-title">${esc(b.judul)}</div>
          </button>
          ${nodesHtml}
        `;
      })
      .join("") +
      `<div class="flow-arrow-v" style="color:var(--navy)">▼</div>
       <div class="card soft-ok" style="padding:10px 14px;font-weight:700;font-size:12.5px;color:var(--ok)">
         SELESAI: hasil uji statistika &amp; laporan
       </div>`;

    function selectStage(stageIdx, stepCode = null) {
      S.alurStage = stageIdx;
      S.alurTarget = stepCode || M.bagian[stageIdx].langkah[0][1];
      renderAlurStageDetail();
      renderAlurSubsteps();
      updateAlurActiveNodes();
      $("#alur-live-compare", host).classList.toggle("hidden", S.alurTarget.startsWith("4."));
      if (alurCmpCtrl && !S.alurTarget.startsWith("4.")) alurCmpCtrl.setStep(S.alurTarget, false);
    }

    $$("#alur-hflow .hflow-box", host).forEach((btn) => {
      btn.addEventListener("click", () => selectStage(Number(btn.dataset.stage), null));
    });
    function renderAlurSubsteps() {
      const box = $("#alur-substeps", host);
      const stage = M.bagian[S.alurStage];
      box.innerHTML = stage.langkah.map((a, idx) => `<button class="substep-chip ${a[1] === S.alurTarget ? "active" : ""}" data-step="${esc(a[1])}" aria-pressed="${a[1] === S.alurTarget}"><span>${esc(a[1])}</span>${esc(a[2])}</button>`).join("");
      $$(".substep-chip", box).forEach((btn) => btn.addEventListener("click", () => selectStage(S.alurStage, btn.dataset.step)));
    }
    renderAlurSubsteps();

    $$(".stage-head-btn", diag).forEach((btn) => {
      btn.addEventListener("click", () => selectStage(Number(btn.dataset.stage), null));
    });
    $$(".step-node-btn", diag).forEach((btn) => {
      btn.addEventListener("click", () => selectStage(Number(btn.dataset.stage), btn.dataset.step));
    });

    $("#alur-roi-sel", host)?.addEventListener("change", async (e) => {
      S.alurRoi = e.target.value;
      await refreshSubjectAndGroupForAlur();
    });
    $("#alur-met-sel", host)?.addEventListener("change", async (e) => {
      S.alurMet = e.target.value;
      await refreshSubjectAndGroupForAlur();
    });
    $("#alur-refresh-btn", host)?.addEventListener("click", refreshSubjectAndGroupForAlur);

    renderAlurStageDetail();
  }

  function updateAlurActiveNodes() {
    $$("#alur-hflow .hflow-box").forEach((b) => b.classList.toggle("active", Number(b.dataset.stage) === S.alurStage));
    $$("#alur-diagram .stage-head-btn").forEach((b) => b.classList.toggle("active", Number(b.dataset.stage) === S.alurStage));
    $$("#alur-diagram .step-node-btn").forEach((b) => b.classList.toggle("active", b.dataset.step === S.alurTarget));
  }

  async function refreshSubjectAndGroupForAlur() {
    try {
      if (S.subjectData && !S.subjectData.uploaded) {
        const res = await api(`/api/subject-view?roi=${encodeURIComponent(S.alurRoi)}`);
        if (res.ok) S.subjectData = res;
      }
      if (S.groupData || S.meta?.state?.group_n > 0) {
        const g = await api(`/api/group-stats?roi=${encodeURIComponent(S.alurRoi)}&met=${encodeURIComponent(S.alurMet)}`);
        if (g.ok) S.groupData = g;
      }
      renderAlurStageDetail();
    } catch (e) {
      setStatus("Gagal memperbarui Alur: " + e.message, "err");
    }
  }

  function alurSd() {
    const anakData = S.subjectData && !S.subjectData.demo ? S.subjectData : null;
    return (S.alurSumber !== "sim" && anakData) || S.alurDemoData || S.subjectData;
  }

  // Langkah yang tidak dihitung browser memakai grafik anak contoh bawaan (data asli).
  const LANGKAH_BAWAAN = ["2.2", "2.3", "2.4", "2.5", "2.6", "2.7"];
  function sdUntukKartu() {
    const d = alurSd();
    if (!d?.uploaded || !S.realData) return d;
    const steps = { ...d.alur.steps };
    LANGKAH_BAWAAN.forEach((k) => { steps[k] = S.realData.alur.steps[k]; });
    return { ...d, alur: { ...d.alur, steps } };
  }

  function renderAlurStageDetail() {
    const M = S.meta;
    const i = S.alurStage;
    const b = M.bagian[i];
    const det = $("#alur-detail");
    if (!det) return;
    const ls = b.langkah;
    const sd = sdUntukKartu();
    const gd = S.groupData?.ok && S.groupData?.stat_ready !== false ? S.groupData : null;
    const stepsMap = sd?.alur?.steps || {};

    let html = `
      <div class="alur-stage-banner">
        <div style="font-size:11px;font-weight:800;letter-spacing:0.8px;color:#9FB0FF">
          TAHAP ${i + 1} DARI ${M.bagian.length} · ${esc(b.sub || "")} · LANGKAH ${ls[0][1]} – ${ls[ls.length - 1][1]}
        </div>
        <h2 style="margin:4px 0 6px;font-size:21px">${esc(b.judul)}</h2>
        <div style="font-size:13px;color:#D6DEFC"><b>Tujuan:</b> ${esc(b.tujuan)}</div>
      </div>
    `;

    // Satu subtahap ditampilkan pada satu waktu agar penjelasan fokus.
    function stepShell(code, extraBodyHtml) {
      if (code !== S.alurTarget) return "";
      const a = M.alur.find((x) => x[1] === code);
      return `
        <div class="alur-step-card" id="alur-card-${code.replace(".", "-")}" style="--step-c:${b.warna}">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">
            <span style="background:${b.warna};color:#fff;font-weight:800;padding:3px 10px;border-radius:7px;font-size:13px">${esc(code)}</span>
            <h3 style="margin:0;font-size:16.5px;color:var(--navy)">${esc(a[2])}</h3>
          </div>
          <p class="step-readable">${esc(a[3] || "Ikuti penjelasan dan contoh data pada langkah ini.")}</p>
          ${extraBodyHtml}
        </div>
      `;
    }

    if (b.kode === "input") {
      html += stepShell("1.1", `${buildDatasetSectionHtml()}
        <div class="formula-box">participants.tsv                                   ← usia, jenis kelamin setiap anak
sub-&lt;ID&gt;/eeg/sub-&lt;ID&gt;_task-&lt;TUGAS&gt;_eeg.set          ← sinyal EEG (format EEGLAB)
sub-&lt;ID&gt;/eeg/sub-&lt;ID&gt;_task-&lt;TUGAS&gt;_events.tsv       ← penanda waktu: onset (detik) dan value</div>
        <div class="card" style="margin-top:14px">
          <h3 class="card-title">Urutan umum sesi EEG HBN</h3>
          <p class="step-readable">Urutan ini menjelaskan kapan tugas direkam dalam sesi, berbeda dari 4 tahap pengolahan di web.</p>
          <div class="table-wrap"><table class="data-table"><thead><tr><th>Urutan</th><th>Rekaman / kegiatan</th></tr></thead><tbody>
            <tr><td>1</td><td><b>Resting State</b> — mata terbuka dan mata tertutup</td></tr>
            <tr><td>2–3</td><td>Sequence Learning, lalu Symbol Search</td></tr>
            <tr><td>4</td><td>Surround Suppression run 1</td></tr>
            <tr><td>5</td><td>Contrast Change Detection run 1</td></tr>
            <tr><td>6</td><td>Video 1</td></tr>
            <tr><td>7</td><td>Contrast Change Detection run 2</td></tr>
            <tr><td>8</td><td>Video 2</td></tr>
            <tr><td>9</td><td>Contrast Change Detection run 3</td></tr>
            <tr><td>10</td><td>Video 3</td></tr>
            <tr><td>11</td><td>Surround Suppression run 2</td></tr>
            <tr><td>12</td><td>Video 4 — selalu menjadi video terakhir</td></tr>
          </tbody></table></div>
          <div class="arti-box"><div class="arti-box-title">Catatan urutan peserta</div>
            Tiga video pertama diputar dalam urutan acak antar peserta. Karena itu, urutan umum ini tidak memastikan apakah video tertentu menjadi Video 1, 2, atau 3 untuk seorang peserta. Periksa berkas <code>block_perm</code> jika tersedia; berkas tersebut tidak ditemukan pada dua folder dataset yang diperiksa untuk proyek ini.
          </div>
          <p class="muted" style="font-size:12px">Sumber urutan: <a href="https://fcon_1000.projects.nitrc.org/indi/cmi_healthy_brain/EEG_Eyetracking_Protocol.html" target="_blank" rel="noopener">Protokol EEG HBN</a>.</p>
        </div>
      `);
      const part = M.state?.participants;
      const folderSubs = M.state?.subjects || [];
      html += stepShell("1.2", `
        ${S.staticMode ? `
          <div class="formula-box">Syarat analisis proyek: usia 12–17 tahun dan tiga rekaman tersedia. Folder contoh ini memastikan ketiga rekaman ada, tetapi tidak menyertakan participants.tsv untuk memverifikasi usia.</div>
          <div class="hit-box">Contoh statis: 1 peserta · RestingState, DespicableMe, dan contrastChangeDetection_run-1 tersedia · usia/kelayakan umur belum terverifikasi dari folder ini.</div>
        ` : `
          <div class="formula-box">Usia peserta: 12 ≤ usia &lt; 18 tahun. Rekaman lengkap: RestingState, DespicableMe, dan contrastChangeDetection_run-1. Peserta dipilih jika syarat usia dan kelengkapan terpenuhi.</div>
          <div class="hit-box">Release 4 berisi 324 peserta. Jumlah yang memenuhi kriteria dihitung dari participants.tsv pada folder aktif. ${part ? `\nDari ${esc(part.filename)}: total ${part.total} · usia 12–17 = ${part.age_12_17} · lengkap = ${part.eligible} (${part.male} laki-laki, ${part.female} perempuan)` : "participants.tsv belum tersedia untuk menghitung kelayakan."}</div>
          <canvas class="anim-canvas" id="cv-alur-funnel"></canvas>
        `}
      `);
      const s13 = stepsMap["1.3"];
      html += stepShell("1.3", `
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Kondisi</th><th>File</th><th>Cara memotong</th></tr></thead>
          <tbody>${M.tabel_file.map(([k, f, c]) => `<tr><td><b>${esc(M.pendek[k])}</b></td><td><code>${esc(f)}</code></td><td>${esc(c)}</td></tr>`).join("")}</tbody>
        </table></div>
        <div class="formula-box">Ukuran file ≈ n_kanal × fs × durasi × 4 byte  (setiap sampel float32 = 4 byte)</div>
        ${s13 ? `<div class="hit-box">${esc(s13.hit)}</div>` : ""}
      `);
      const s14 = stepsMap["1.4"];
      html += stepShell("1.4", s14 ? `
        <div class="table-wrap"><table class="data-table"><thead><tr><th>onset (detik)</th><th>value</th><th>artinya</th></tr></thead>
          <tbody>${s14.events.map((e) => `<tr><td>${esc(e.onset)}</td><td><code>${esc(e.value)}</code></td><td>${esc(e.arti)}</td></tr>`).join("")}</tbody>
        </table></div>
        <canvas class="anim-canvas" id="cv-alur-14"></canvas>
      ` : `<div class="card soft-warn">Belum ada data anak. Tekan <b>✨ Muat Data Simulasi Belajar</b> atau proses anak di <b>Analisis per Anak</b>.</div>`);
    }

    if (b.kode === "preproc") {
      if (stepsMap["2.0"] && S.alurTarget === "2.1") {
        html += `<div class="card"><h3 class="card-title">Ringkasan Hasil Pengolahan untuk ${esc(sd.sid)}</h3>
          <div class="table-wrap"><table class="data-table">
            <thead><tr><th>File</th><th>Kanal buruk</th><th>ICA dibuang</th><th>Ambang T (µV)</th><th>Jendela bersih/total</th></tr></thead>
            <tbody>${stepsMap["2.0"].rows.map((r) => `<tr><td><b>${esc(r.file)}</b></td><td>${r.kanal_buruk}</td><td>${r.n_ica}</td><td>${esc(r.ambang)}</td><td>${esc(r.jendela)}</td></tr>`).join("")}</tbody>
          </table></div></div>`;
      }
      const s21 = stepsMap["2.1"];
      html += stepShell("2.1", `
        <div class="formula-box"><b>Aturan pemotongan:</b><br>Mulai = waktu instruksi + 1 detik (detik penyesuaian dibuang).<br>Selesai = batas yang tercapai lebih dahulu: penanda berikutnya, batas durasi kondisi, atau akhir rekaman.<br><b>Contoh:</b> pada RestingState, blok mata tertutup berlangsung paling lama 40 detik; blok mata terbuka paling lama 20 detik.</div>
        <div class="anim-box">
          <div class="anim-header"><div class="anim-title">🎬 Animasi Pemotongan Kondisi &amp; Pembuangan 1 Detik Transisi <span class="anim-tag">Animasi Live</span></div></div>
          <canvas class="anim-canvas" id="cv-anim-21"></canvas>
        </div>
        ${s21 ? `<div class="hit-box">${esc(s21.hit)}</div><canvas class="anim-canvas" id="cv-alur-21"></canvas><div class="arti-box"><div class="arti-box-title">🔎 Arti Gambar</div>${esc(s21.arti)}</div>` : ""}
      `);
      const s22 = stepsMap["2.2"];
      html += stepShell("2.2", `
        <div class="formula-box">y_c(t) = [ x_c(t) disaring 65–115 Hz ]²       L_c(t) = log10( rata-rata y_c selama 0,2 s )
z_c(t) = ( L_c(t) − median(L_c) ) / ( 1,4826 × MAD_c )
otot(t) = rata-rata frac(z_c &gt; 4) selama 0,25 s ≥ 0,10</div>
        <div class="anim-box">
          <div class="anim-header"><div class="anim-title">💪 Animasi Deteksi Semburan Otot EMG (65–115 Hz) <span class="anim-tag">Animasi Live</span></div></div>
          <canvas class="anim-canvas" id="cv-anim-22"></canvas>
        </div>
        ${s22 ? `<div class="hit-box">${esc(s22.hit)}</div><canvas class="anim-canvas" id="cv-alur-22"></canvas><div class="arti-box"><div class="arti-box-title">🔎 Arti Gambar</div>${s22.arti.map((x) => `<p style="margin:3px 0">${esc(x)}</p>`).join("")}</div>` : ""}
      `);
      const s23 = stepsMap["2.3"];
      html += stepShell("2.3", `
        <div class="formula-box">y[n] = Σₖ h[k] · x[n − k]       h[n] = h_LP,40[n] − h_LP,1[n]       |H(f)| ≈ 1 di 1–40 Hz</div>
        <div id="anim-lab-23"></div>
        ${s23 ? `<div class="hit-box">${esc(s23.hit)}</div><canvas class="anim-canvas" id="cv-alur-23"></canvas><div class="arti-box"><div class="arti-box-title">🔎 Arti Gambar</div>${s23.arti.map((x) => `<p style="margin:3px 0">${esc(x)}</p>`).join("")}</div>` : ""}
      `);
      const s24 = stepsMap["2.4"];
      html += stepShell("2.4", `
        <div class="formula-box">BURUK jika: SD_c &lt; 0,5 µV   atau   r_c &lt; 0,4   atau   ( |z_c| &gt; 3 dan r_c &lt; 0,7 )
V_buruk(t) = Σⱼ wⱼ · Vⱼ(t)     (interpolasi spline bola dari tetangga)</div>
        <div id="anim-lab-24"></div>
        ${s24 ? `<div class="hit-box">${esc(s24.hit)}</div><canvas class="anim-canvas" id="cv-alur-24"></canvas><div class="arti-box"><div class="arti-box-title">🔎 Arti Gambar</div>${s24.arti.map((x) => `<p style="margin:3px 0">${esc(x)}</p>`).join("")}</div>` : ""}
      `);
      const s25 = stepsMap["2.5"];
      html += stepShell("2.5", `
        <div class="formula-box">V'_c(t) = V_c(t) − (1/C) Σⱼ Vⱼ(t)       f_Nyquist = 250 / 2 = 125 Hz &gt; 40 Hz ✓</div>
        <div class="anim-box">
          <div class="anim-header"><div class="anim-title">⚖️ Animasi Pergeseran Referensi Rata-rata &amp; Downsampling 500→250 Hz <span class="anim-tag">Animasi Live</span></div></div>
          <canvas class="anim-canvas" id="cv-anim-25"></canvas>
        </div>
        ${s25 ? `<div class="hit-box">${esc(s25.hit)}</div><canvas class="anim-canvas" id="cv-alur-25"></canvas><div class="arti-box"><div class="arti-box-title">🔎 Arti Gambar</div>${esc(s25.arti)}</div>` : ""}
      `);
      const s26 = stepsMap["2.6"];
      html += stepShell("2.6", `
        <div class="formula-box">x(t) = A · s(t)     →     s(t) = W · x(t)
VEOG = rata(E25, E8) − rata(E127, E126)     dibuang jika r_i ≥ 0,5 atau z_i ≥ 3 (maks 3)</div>
        <div id="anim-lab-26"></div>
        ${s26 ? `<div class="hit-box">${esc(s26.hit)}</div><canvas class="anim-canvas" id="cv-alur-26"></canvas><div class="arti-box"><div class="arti-box-title">🔎 Arti Gambar</div>${s26.arti.map((x) => `<p style="margin:3px 0">${esc(x)}</p>`).join("")}</div>` : ""}
      `);
      const s27 = stepsMap["2.7"];
      html += stepShell("2.7", `
        <div class="formula-box">L = 2 s × 250 Hz = 500 sampel     D = 250 sampel (50% overlap)
T = min( 200 µV ; median(ptp) + 5 × 1,4826 × MAD(ptp) )
N = min( n_bersih tutup, buka, video, tugas )</div>
        <div class="anim-box">
          <div class="anim-header"><div class="anim-title">🪟 Animasi Jendela Geser 2 Detik &amp; Penolakan Artefak <span class="anim-tag">Animasi Live</span></div></div>
          <canvas class="anim-canvas" id="cv-anim-27"></canvas>
        </div>
        ${s27 ? `<div class="hit-box">${esc(s27.hit)}</div><canvas class="anim-canvas" id="cv-alur-27"></canvas><div class="arti-box"><div class="arti-box-title">🔎 Arti Gambar</div>${s27.arti.map((x) => `<p style="margin:3px 0">${esc(x)}</p>`).join("")}</div>` : ""}
      `);
    }

    if (b.kode === "processing") {
      const s31 = stepsMap["3.1"], s32 = stepsMap["3.2"], s33 = stepsMap["3.3"], s34 = stepsMap["3.4"], s35 = stepsMap["3.5"], s36 = stepsMap["3.6"];
      html += stepShell("3.1", `
        <div class="formula-box">w[n] = 0,5 − 0,5 · cos(2πn / L)       X[k] = Σₙ (x[n]−x̄)·w[n]·e^(−j2πkn/L)
P[k] = 2 · |X[k]|² / ( fs · Σ w[n]² )       Δf = 250 / 500 = 0,5 Hz</div>
        <div id="anim-lab-31"></div>
        ${s31 ? `<div class="hit-box">${esc(s31.hit)}</div><canvas class="anim-canvas" id="cv-alur-31"></canvas><div class="arti-box"><div class="arti-box-title">🔎 Arti Gambar</div>${s31.arti.map((x) => `<p style="margin:3px 0">${esc(x)}</p>`).join("")}</div>` : ""}
      `);
      html += stepShell("3.2", `
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Daerah</th><th>Kanal (EGI → 10-20)</th><th>Dipakai untuk</th></tr></thead>
          <tbody>${M.roi_tabel.map((r) => `<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join("")}</tbody>
        </table></div>
        <div class="arti-box">Hasil fitur yang ditampilkan dibatasi pada Fz, F3, dan F4. Beberapa langkah pembersihan aplikasi (referensi rata-rata dan ICA) tetap memanfaatkan kanal EEG lain dari rekaman. Jadi istilah yang tepat adalah <b>analisis fitur ROI frontal</b>, bukan seluruh alur hanya memakai tiga kanal frontal.</div>
        <div class="formula-box">P̄_c(f) = (1/N) Σᵢ Pᵢ,c(f)       p(f) = (1/|ROI|) Σ_c∈ROI P̄_c(f)</div>
        <div id="anim-lab-32"></div>
        ${s32 ? `<div class="hit-box">${esc(s32.hit)}</div><canvas class="anim-canvas" id="cv-alur-32"></canvas><div class="arti-box"><div class="arti-box-title">🔎 Arti Gambar</div>${s32.arti.map((x) => `<p style="margin:3px 0">${esc(x)}</p>`).join("")}</div>` : ""}
      `);
      html += stepShell("3.3", `
        <div class="formula-box">P_pita = Σ_{f ∈ pita} p(f) · Δf       Daya relatif (%) = P_pita / P_total(1–40 Hz) × 100%</div>
        ${tabelPitaHtml()}
        ${otakHtml()}
        ${s33 ? `<div class="hit-box">${esc(s33.hit)}</div><canvas class="anim-canvas" id="cv-alur-33"></canvas><div class="arti-box"><div class="arti-box-title">🔎 Arti Gambar</div>${s33.arti.map((x) => `<p style="margin:3px 0">${esc(x)}</p>`).join("")}</div>` : ""}
      `);
      html += stepShell("3.4", `
        <div class="formula-box">TBR = P_theta / P_beta       Perubahan (%) = (TBR_kondisi − TBR_tutup) / TBR_tutup × 100%</div>
        <div id="anim-lab-34"></div>
        ${s34 ? `<div class="hit-box">${esc(s34.hit)}</div><canvas class="anim-canvas" id="cv-alur-34"></canvas><div class="arti-box"><div class="arti-box-title">🔎 Arti Gambar</div>${esc(s34.arti)}</div>` : ""}
      `);
      html += stepShell("3.5", `
        <div class="formula-box">log10 p(f) ≈ a · log10 f + b       puncak alfa = argmaks_{7≤f≤13} [ log10 p(f) − (a·log10 f + b) ]
Penurunan alfa oksipital (%) = (α_tutup − α_buka) / α_tutup × 100%  (&gt; 20% → efek Berger muncul)</div>
        <div class="anim-box">
          <div class="anim-header"><div class="anim-title">👁️ Animasi Efek Berger: Mata Tertutup (Alfa Tinggi) vs Terbuka (Alfa Turun) <span class="anim-tag">Animasi Live</span></div></div>
          <canvas class="anim-canvas" id="cv-anim-35"></canvas>
        </div>
        ${s35 ? `<div class="hit-box">${esc(s35.hit)}</div><canvas class="anim-canvas" id="cv-alur-35"></canvas><div class="arti-box"><div class="arti-box-title">🔎 Arti Gambar</div>${s35.arti.map((x) => `<p style="margin:3px 0">${esc(x)}</p>`).join("")}</div>` : ""}
      `);
      html += stepShell("3.6", sd?.demo && s36 ? `
        <div class="hit-box">${esc(s36.hit)}</div>
        <img src="${S.staticMode ? "./data/topo_demo_alur.png" : getTopoSrc(S.alurRoi, "alur")}" alt="Topomap Alfa & TBR" style="width:100%;border-radius:10px;border:1px solid var(--line)" />
        <div class="arti-box"><div class="arti-box-title">🔎 Arti Gambar</div>Baris atas: alfa relatif (%) di keempat kondisi. Baris bawah: TBR per kanal dengan skala warna sama per baris.</div>
      ` : `${s36 ? `<div class="hit-box">${esc(s36.hit)}</div>` : ""}<div class="card soft-warn">Gambar peta kepala penuh belum tersedia untuk data anak asli di web ini. Nilai asli per kanal frontal ada di tabel pada panel sinyal di atas.</div>`);
    }

    if (b.kode === "statistik") {
      html += stepShell("4.1", `
        <div class="formula-box">Kuantil Q1 dan Q3 membagi data terurut pada 25% dan 75%. IQR = Q3 − Q1, yaitu rentang 50% data tengah. Nilai kuantil di antara dua data dihitung dengan interpolasi.</div>
        ${gd ? `<div class="hit-box">${esc(gd.s1_hit)}</div>
          <div class="table-wrap"><table class="data-table"><thead><tr><th>Kondisi</th><th>Median</th><th>Q₁</th><th>Q₃</th><th>IQR</th><th>Min</th><th>Maks</th></tr></thead>
          <tbody>${gd.desc.map((r) => `<tr><td><b>${esc(r.label)}</b></td><td>${ang(r.median, 3)}</td><td>${ang(r.q1, 3)}</td><td>${ang(r.q3, 3)}</td><td>${ang(r.iqr, 3)}</td><td>${ang(r.min, 3)}</td><td>${ang(r.max, 3)}</td></tr>`).join("")}</tbody></table></div>
          <canvas class="anim-canvas" id="cv-alur-41"></canvas>` : `<div class="card soft-warn">Belum ada data kelompok. Buka menu <b>Hasil Kelompok</b> untuk memuat/memproses data.</div>`}
      `);
      html += stepShell("4.2", `
        <div class="formula-box">W = ( Σᵢ aᵢ · x₍ᵢ₎ )² / Σᵢ (xᵢ − x̄)²       p &lt; 0,05 → tolak H₀ (tidak normal → pakai nonparametrik)</div>
        ${gd ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Kondisi</th><th>W</th><th>p</th><th>Kesimpulan (α = 0,05)</th></tr></thead>
          <tbody>${gd.shapiro.map((r) => `<tr class="${r.normal ? "" : "row-warn"}"><td><b>${esc(r.label)}</b></td><td>${esc(r.W)}</td><td>${esc(r.p)}</td><td>${esc(r.kesimpulan)}</td></tr>`).join("")}</tbody></table></div>` : ""}
      `);
      html += stepShell("4.3", `
        <div class="formula-box">χ²_F = 12 / (N·k·(k+1)) · Σⱼ R_j² − 3·N·(k+1)       Kendall's W = χ²_F / (N·(k − 1))</div>
        <div class="anim-box">
          <div class="anim-header"><div class="anim-title">🏅 Animasi Peringkat Friedman Antar-Kondisi <span class="anim-tag">Animasi Live</span></div></div>
          <canvas class="anim-canvas" id="cv-anim-43"></canvas>
        </div>
        ${gd ? `<div class="hit-box">${esc(gd.s3_hit)}</div><canvas class="anim-canvas" id="cv-alur-43"></canvas>` : ""}
      `);
      html += stepShell("4.4", `
        <div class="formula-box">dᵢ = x_B,i − x_A,i       T = min(W⁺, W⁻)       Z = (T − μ_T) / σ_T</div>
        ${gd ? `<div class="sub-label">Pasangan dengan p terkecil: ${esc(gd.s4_example.a)} vs ${esc(gd.s4_example.b)}</div>
          <div class="table-wrap"><table class="data-table"><thead><tr><th>Anak</th><th>A</th><th>B</th><th>d = B − A</th><th>|d|</th><th>Peringkat</th><th>Tanda</th></tr></thead>
          <tbody>${gd.s4_example.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
          <div class="hit-box">${esc(gd.s4_example.hit)}</div>` : ""}
      `);
      html += stepShell("4.5", `
        <div class="formula-box">α' = 0,05 / 6 = 0,0083       p_Bonf = min(1 ; p × 6)       r = |Z| / √N  (0,1 kecil · 0,3 sedang · 0,5 besar)</div>
        ${gd ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Pasangan</th><th>Median d</th><th>T</th><th>Z</th><th>p</th><th>p-Bonf</th><th>r</th><th>Kesimpulan</th></tr></thead>
          <tbody>${gd.wilcoxon.map((w) => `<tr class="${w.sig ? "row-sig" : ""}"><td><b>${esc(w.pair_short)}</b></td><td>${esc(w.med_d_s)}</td><td>${esc(w.T_s)}</td><td>${esc(w.Z_s)}</td><td>${esc(w.p_fp)}</td><td>${esc(w.p_bonf_fp)}</td><td>${esc(w.r_s)}</td><td>${w.sig ? "bermakna" : "tidak"} · efek ${esc(w.efek_label)}</td></tr>`).join("")}</tbody></table></div>
          <canvas class="anim-canvas" id="cv-alur-45"></canvas>
          <div class="card soft-acc"><h3 class="card-title">Kalimat Siap Tempel untuk Laporan</h3><p style="margin:0">${esc(gd.report_text)}</p></div>` : ""}
      `);
      html += stepShell("4.6", `
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Ukuran</th><th>Kalau NAIK artinya</th><th>Kalau TURUN artinya</th><th>Hati-hati</th></tr></thead>
          <tbody>
            <tr><td><b>Delta 1–4 Hz</b></td><td>lebih lambat/mengantuk, atau sisa gerak mata</td><td>lebih terjaga</td><td>frontal mudah tercemar kedipan</td></tr>
            <tr><td><b>Theta 4–8 Hz</b></td><td>santai, melamun; frontal midline naik saat memori kerja</td><td>lebih siaga</td><td>bisa naik karena kantuk</td></tr>
            <tr><td><b>Alfa 8–13 Hz</b></td><td>istirahat, mata tertutup, menghambat input visual</td><td>mata terbuka, memproses gambar (desinkronisasi)</td><td>paling kuat di oksipital</td></tr>
            <tr><td><b>Beta 13–30 Hz</b></td><td>siaga, fokus, berpikir aktif</td><td>lebih santai</td><td>otot rahang/leher menaikkan beta palsu</td></tr>
            <tr><td><b>TBR</b></td><td>theta lebih dominan dari beta</td><td>beta lebih dominan (lebih siaga)</td><td>dibandingkan dalam anak yang sama</td></tr>
          </tbody>
        </table></div>
        ${gd ? `
          <div class="sub-label">RM 1 · ${esc(M.rumusan[0])}</div><p style="font-weight:700">${esc(gd.rm.rm1 || "")}</p>
          <div class="sub-label">RM 2 · ${esc(M.rumusan[1])}</div>
          <div class="table-wrap"><table class="data-table"><thead><tr><th>Pita (semua kanal)</th><th>Tutup</th><th>Buka</th><th>Video</th><th>Tugas</th><th>p Friedman</th><th>Kesimpulan</th></tr></thead>
            <tbody>${(gd.rm.rm2_rows || []).map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
          <canvas class="anim-canvas" id="cv-alur-52"></canvas>
          <div class="sub-label">RM 3 · ${esc(M.rumusan[2])}</div><p style="font-weight:700">${esc(gd.rm.rm3 || "")}</p>
        ` : `<div class="card soft-warn">Muat data kelompok di menu <b>Hasil Kelompok</b> agar jawaban RM 1–3 terisi otomatis.</div>`}
      `);
      const s53 = stepsMap["5.3"];
      html += stepShell("4.7", `
        ${s53 ? `<ul class="bullet-list">${s53.points.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Bab</th><th>Isi</th></tr></thead><tbody>
          <tr><td><b>1 Pendahuluan</b></td><td>latar belakang paparan layar pada remaja, rumusan masalah, tujuan</td></tr>
          <tr><td><b>2 Tinjauan pustaka</b></td><td>EEG &amp; pita gelombang, pra-pemrosesan, Fourier, PSD Welch, TBR, efek Berger, nonparametrik</td></tr>
          <tr><td><b>3 Metode</b></td><td>1 Input · 2 Preprocessing · 3 Processing · 4 Statistik</td></tr>
          <tr><td><b>4 Hasil &amp; pembahasan</b></td><td>tabel &amp; grafik kelompok, jawaban RM 1–3, kaitan dengan teori</td></tr>
          <tr><td><b>5 Kesimpulan &amp; saran</b></td><td>jawaban singkat RM, keterbatasan, saran</td></tr>
        </tbody></table></div>
        <div class="sub-label">Keterbatasan yang perlu disebut</div>
        <ul class="bullet-list">${M.keterbatasan.map((k) => `<li>${esc(k)}</li>`).join("")}</ul>
      `);
    }

    // Lanjut ke tahap berikut
    html += `
      <div class="card soft-acc" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
        <div style="font-weight:600;color:var(--navy)">
          ${i < M.bagian.length - 1 ? `Tahap ${i + 1} selesai. Lanjutkan ke Tahap ${i + 2}: ${esc(M.bagian[i + 1].judul)}.` : "Semua tahap pada diagram alur sudah dijelaskan."}
        </div>
        <button class="btn btn-primary" id="btn-alur-next">
          ${i < M.bagian.length - 1 ? `▼ Lanjut ke Tahap ${i + 2}` : "▲ Kembali ke Tahap 1"}
        </button>
      </div>
    `;

    det.innerHTML = html;
    // Rumus & contoh hitung dalam format kartu
    const stepCard = $(".alur-step-card", det);
    if (stepCard && EEGRumus.has(S.alurTarget)) {
      $$(".formula-box", stepCard).forEach((el) => el.remove());
      if (!S.alurTarget.startsWith("4.")) $$(":scope > .hit-box", stepCard).forEach((el) => el.remove());
      $(".step-readable", stepCard).insertAdjacentHTML("afterend", EEGRumus.card(S.alurTarget, gd, sd));
    }
    if (stepCard) {
      $(".step-readable", stepCard).insertAdjacentHTML("afterend", EEGTeori.card(S.alurTarget));
      if (sd?.uploaded && LANGKAH_BAWAAN.includes(S.alurTarget)) $(".teori-card", stepCard).insertAdjacentHTML("afterend", `<div class="card soft-warn" style="padding:10px 14px;font-size:13px">Grafik dan tulisan "Arti Gambar" di kartu ini berasal dari anak contoh <b>${esc(S.realData.sid)}</b> (data asli), karena pengolahan di browser tidak menyimpan grafik langkah ini untuk data upload.</div>`);
      $$(".anim-box, [id^='anim-lab-']", stepCard).forEach((el) => el.insertAdjacentHTML("beforebegin", `<div style="font-size:12px;color:var(--muted);margin-top:10px">Animasi berikut adalah <b>ilustrasi cara kerja</b>, bukan sinyal anak.</div>`));
      if (S.alurTarget.startsWith("4.") && gd && isSimGroup(gd)) $(".step-readable", stepCard).insertAdjacentHTML("afterend", `<div class="card soft-warn" style="padding:10px 14px;font-size:13px">Angka kelompok di langkah ini masih <b>data simulasi</b>, karena web belum punya hasil banyak anak asli. Muat file Excel hasil kelompok di menu <b>Hasil Kelompok</b> untuk menggantinya.</div>`);
    }
    bindGlossary(det);
    if (b.kode === "input" && $("#ds-btn-scan", det)) bindDatasetSectionEvents(det);

    $("#btn-alur-next", det)?.addEventListener("click", () => {
      S.alurStage = i < M.bagian.length - 1 ? i + 1 : 0;
      S.alurTarget = M.bagian[S.alurStage].langkah[0][1];
      renderAlur();
      $("#main-content").scrollTop = 0;
    });

    // Mount animations & charts for current stage
    mountAlurVisuals(b.kode, det, sd, gd);

  }

  function mountAlurVisuals(kode, det, sd, gd) {
    const stepsMap = sd?.alur?.steps || {};
    if (kode === "input") {
      const cvF = $("#cv-alur-funnel", det);
      if (cvF) drawBarHorizontal(cvF, ["Release 4", "Memenuhi kriteria", "Diunduh & diolah"], [324, S.meta.n_subjek, S.meta.n_diolah], ["#9AA5B1", "#3B4FC4", "#1E8E5A"], "Corong Seleksi Subjek");
      if (stepsMap["1.4"] && $("#cv-alur-14", det)) drawTimeline14($("#cv-alur-14", det), stepsMap["1.4"].timeline);
    }
    if (kode === "preproc") {
      if ($("#cv-anim-21", det)) EEGAnim.mountEventSlicerAnim($("#cv-anim-21", det));
      if ($("#cv-anim-22", det)) EEGAnim.mountMuscleEMGAnim($("#cv-anim-22", det));
      if ($("#anim-lab-23", det)) EEGAnim.mountBandpassLab($("#anim-lab-23", det));
      if ($("#anim-lab-24", det)) EEGAnim.mountBadChannelAnim($("#anim-lab-24", det));
      if ($("#cv-anim-25", det)) EEGAnim.mountAvgRefResampleAnim($("#cv-anim-25", det));
      if ($("#anim-lab-26", det)) EEGAnim.mountICALab($("#anim-lab-26", det));
      if ($("#cv-anim-27", det)) EEGAnim.mountWindowSlideAnim($("#cv-anim-27", det));

      if (stepsMap["2.1"] && $("#cv-alur-21", det)) drawAlur21($("#cv-alur-21", det), stepsMap["2.1"]);
      if (stepsMap["2.2"] && $("#cv-alur-22", det)) drawAlur22($("#cv-alur-22", det), stepsMap["2.2"].plots);
      if (stepsMap["2.3"] && $("#cv-alur-23", det)) drawAlur23($("#cv-alur-23", det), stepsMap["2.3"].plot);
      if (stepsMap["2.4"] && $("#cv-alur-24", det)) drawAlur24($("#cv-alur-24", det), stepsMap["2.4"].scatter);
      if (stepsMap["2.5"] && $("#cv-alur-25", det)) drawAlur25($("#cv-alur-25", det), stepsMap["2.5"].plot);
      if (stepsMap["2.6"] && $("#cv-alur-26", det)) drawAlur26($("#cv-alur-26", det), stepsMap["2.6"].plot);
      if (stepsMap["2.7"] && $("#cv-alur-27", det)) drawAlur27($("#cv-alur-27", det), stepsMap["2.7"]);
    }
    if (kode === "processing") {
      if ($("#anim-lab-31", det)) EEGAnim.mountHannFFTLab($("#anim-lab-31", det));
      if ($("#anim-lab-32", det)) EEGAnim.mountWelchAvgLab($("#anim-lab-32", det));
      if ($("#anim-lab-34", det)) EEGAnim.mountSubbandTBRSim($("#anim-lab-34", det));
      if ($("#cv-anim-35", det)) EEGAnim.mountBergerAnim($("#cv-anim-35", det));

      if (stepsMap["3.1"] && $("#cv-alur-31", det)) drawAlur31($("#cv-alur-31", det), stepsMap["3.1"].plot);
      if (stepsMap["3.2"] && $("#cv-alur-32", det)) drawAlur32($("#cv-alur-32", det), stepsMap["3.2"].plot, sd);
      if (stepsMap["3.3"] && $("#cv-alur-33", det)) drawAlur33($("#cv-alur-33", det), sd);
      if (stepsMap["3.4"] && $("#cv-alur-34", det)) drawAlur34($("#cv-alur-34", det), sd);
      if (stepsMap["3.5"] && $("#cv-alur-35", det)) drawAlur35($("#cv-alur-35", det), stepsMap["3.5"].plot);
    }
    if (kode === "statistik") {
      if ($("#cv-anim-43", det)) EEGAnim.mountFriedmanRankAnim($("#cv-anim-43", det));
      if (gd && $("#cv-alur-41", det)) drawGroupBoxplot($("#cv-alur-41", det), gd);
      if (gd && $("#cv-alur-43", det)) drawAlur43($("#cv-alur-43", det), gd);
      if (gd && $("#cv-alur-45", det)) drawAlur45($("#cv-alur-45", det), gd);
      if (gd && $("#cv-alur-52", det)) drawAlur52($("#cv-alur-52", det), gd.rm);
    }
  }

  // ==================== PAGE 4: ANALISIS PER ANAK ====================
  function renderAnak() {
    const M = S.meta;
    const host = $("#page-anak");
    const folder = M.state.folder || "";
    const subjects = M.state.subjects || [];

    host.innerHTML = `
      <div class="page-header">
        <h1>Analisis per Anak</h1>
        <p>Proses rekaman EEG 4 kondisi satu anak, lihat animasi tahapan pembersihan, geser/klik sinyal waktu, spektrum, dan peta topografi.</p>
      </div>

      <div class="card">
        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center">
          ${
            S.staticMode
              ? `<span class="chip-status chip-ok">🌐 Mode contoh online</span>
                 <label class="btn btn-soft" style="cursor:pointer">
                   📂 Pilih Folder Dataset
                   <input type="file" id="inp-folder-local" webkitdirectory directory multiple style="display:none" />
                 </label>
                 <label class="btn btn-soft" style="cursor:pointer">
                   📄 Pilih Berkas (untuk HP/tablet)
                   <input type="file" id="inp-files-local" multiple style="display:none" />
                 </label>`
              : `<button class="btn btn-soft" id="btn-pick-folder">📂 Pilih Folder Data</button>
                 <input class="input" id="inp-folder" style="min-width:260px;flex:1" placeholder="Atau tempel path folder BIDS berisi *_eeg.set …" value="${esc(folder)}" />
                 <button class="btn btn-soft" id="btn-scan-folder">🔍 Scan</button>
                 <label class="btn btn-soft" style="cursor:pointer">
                   📤 Unggah .set / .tsv
                   <input type="file" id="inp-upload-sub-files" multiple accept=".set,.tsv,.csv" style="display:none" />
                 </label>`
          }
          <button class="btn btn-soft" id="btn-demo-anak" style="background:#FFF4E0;color:#B86E00">✨ Muat Data Simulasi Belajar</button>
        </div>
        ${S.staticMode ? `<div class="arti-box" id="folder-local-result">Pilih folder satu anak, atau pilih sekaligus 3 berkas <b>.set</b> (RestingState, video, tugas) beserta <b>_events.tsv</b>-nya. Diproses di browser, tidak dikirim ke mana pun. Berkas besar lebih lancar di laptop. Folder berisi hasil .xlsx/.csv juga bisa.</div>` : ""}

        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:10px">
          <label style="font-size:12.5px;font-weight:700;color:var(--muted)">Anak:</label>
          <select class="select" id="sel-anak" style="min-width:200px"></select>
          <label style="font-size:12.5px;font-weight:700;color:var(--muted)">Video:</label>
          <select class="select" id="sel-anak-vid" style="min-width:140px"></select>
          <label style="font-size:12.5px;font-weight:700;color:var(--muted)">Tugas:</label>
          <select class="select" id="sel-anak-task" style="min-width:190px"></select>
          <label style="font-size:12.5px;font-weight:700;color:var(--muted)">Daerah otak:</label>
          <select class="select" id="sel-anak-roi">${M.roi.map((r) => `<option>${esc(r)}</option>`).join("")}</select>
          <button class="btn btn-primary" id="btn-proses-anak">▶ Proses Anak Ini</button>
          ${glossaryHtml(["PSD", "TBR", "ICA", "ROI"])}
        </div>

        <div class="pipeline-tracker" id="anak-pipeline">
          ${[
            ["Input", "Baca data & penanda kondisi"],
            ["Preprocessing", "Potong dan bersihkan sinyal"],
            ["Processing", "Ekstrak fitur EEG"],
            ["Statistik", "Ringkas dan bandingkan"],
          ]
            .map(([nm, sub], i) => `<button type="button" class="pipe-stage" data-stage="${i}"><div class="ps-num">Tahap ${i + 1} · ${nm}</div><div>${sub}</div></button>`)
            .join("")}
        </div>
        <div style="display:flex;align-items:center;gap:12px">
          <div class="progress-track"><div class="progress-fill" id="anak-pb"></div></div>
          <div style="font-size:12.5px;color:var(--muted)" id="anak-progress-txt">Pilih folder &amp; anak, atau tekan Muat Data Simulasi Belajar.</div>
        </div>
      </div>

      <div class="card">
        <div class="tabs-bar" id="anak-tabs">
          <button class="tab-btn active" data-tab="sinyal">Sinyal Waktu</button>
          <button class="tab-btn" data-tab="spektrum">Spektrum (PSD)</button>
          <button class="tab-btn" data-tab="ringkas">Ringkasan &amp; Topomap</button>
        </div>

        <div class="tab-panel active" id="tab-sinyal">
          <div id="sinyal-empty" style="text-align:center;padding:36px;color:var(--muted)">
            Belum ada data anak. Pilih folder data atau tekan <b>✨ Muat Data Simulasi Belajar</b>.
          </div>
          <div id="sinyal-body" class="hidden">
            <div id="anak-substeps" class="alur-substeps" style="margin-bottom:10px"></div>
            <div id="anak-live-compare"></div>
            <h3 class="card-title" style="margin:18px 0 6px">Hasil akhir: sinyal bersih keempat kondisi</h3>
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px">
              <div style="font-size:12.5px;color:var(--muted)" id="sinyal-suptitle"></div>
              <div style="display:flex;gap:8px;align-items:center">
                <label style="font-size:12px;font-weight:600;cursor:pointer;display:flex;align-items:center;gap:4px">
                  <input type="checkbox" id="chk-show-alpha" checked /> Tampilkan gelombang Alfa (8–13 Hz)
                </label>
                <button class="btn btn-sm btn-soft" id="btn-save-sinyal">💾 Simpan PNG</button>
              </div>
            </div>
            <div class="grid-2" id="sinyal-grid">
              ${M.kond.map((k) => `<canvas class="anim-canvas" id="cv-sig-${k}" style="cursor:crosshair"></canvas>`).join("")}
            </div>
            <div class="signal-controls">
              <button class="btn btn-sm btn-primary" id="btn-play-sig">▶ Putar Live Sweep</button>
              <button class="btn btn-sm btn-soft" id="sig-start">|◀</button>
              <button class="btn btn-sm btn-soft" id="sig-prev">◀</button>
              <input type="range" class="slider" id="sig-slider" min="0" max="60" step="0.5" value="0" style="flex:1;min-width:140px" />
              <button class="btn btn-sm btn-soft" id="sig-next">▶</button>
              <button class="btn btn-sm btn-soft" id="sig-end">▶|</button>
              <label style="font-size:12px;font-weight:700;color:var(--muted)">Lebar:</label>
              <select class="select" id="sig-width">
                <option value="5">5 detik</option>
                <option value="10" selected>10 detik</option>
                <option value="20">20 detik</option>
                <option value="30">30 detik</option>
                <option value="60">60 detik</option>
                <option value="all">Semua</option>
              </select>
            </div>
            <div style="font-size:12px;color:var(--muted);margin-top:6px" id="sig-time-info"></div>
          </div>
        </div>

        <div class="tab-panel" id="tab-spektrum">
          <div id="spek-empty" style="text-align:center;padding:36px;color:var(--muted)">Spektrum keempat kondisi akan muncul di sini setelah data diproses.</div>
          <div id="spek-body" class="hidden">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
              <div style="font-size:12.5px;color:var(--muted)" id="spek-suptitle"></div>
              <button class="btn btn-sm btn-soft" id="btn-save-spek">💾 Simpan PNG</button>
            </div>
            <div class="grid-2">
              ${M.kond.map((k) => `<canvas class="anim-canvas" id="cv-spek-${k}" style="cursor:crosshair"></canvas>`).join("")}
            </div>
          </div>
        </div>

        <div class="tab-panel" id="tab-ringkas">
          <div id="ringkas-empty" style="text-align:center;padding:36px;color:var(--muted)">Ringkasan fitur dan peta topografi akan muncul di sini.</div>
          <div id="ringkas-body" class="hidden">
            <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px" id="ringkas-chips"></div>
            <div class="grid-2">
              <div>
                <div class="table-wrap"><table class="data-table" id="ringkas-table"></table></div>
                <div class="arti-box" id="ringkas-interp"></div>
              </div>
              <div>
                <canvas class="anim-canvas" id="cv-ringkas-tbr" style="cursor:pointer"></canvas>
                <div style="margin-top:12px">
                  ${S.staticMode ? `<div class="arti-box">Peta seluruh kepala disembunyikan pada contoh statis karena fokus contoh ini hanya fitur ROI frontal (Fz, F3, F4).</div>` : `
                    <div style="font-size:12.5px;font-weight:700;color:var(--navy);margin-bottom:6px">Peta Topografi TBR per Kanal (klik gambar kepala untuk melihat kanal terdekat)</div>
                    <img id="img-ringkas-topo" style="width:100%;border-radius:10px;border:1px solid var(--line);cursor:crosshair" />
                  `}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="click-info-box" id="anak-click-info">🖱️ Info Klik: Setelah grafik muncul, klik bagian mana pun pada grafik sinyal, spektrum, TBR, atau peta kepala untuk melihat frekuensi (Hz), pita gelombang, dan nilainya.</div>
      </div>
    `;

    bindGlossary(host);
    populateSubjectDropdown(subjects);
    $$("#anak-pipeline .pipe-stage", host).forEach((el) => el.addEventListener("click", () => {
      if (!S.subjectData) return setStatus("Muat data dulu.", "warn");
      $('#anak-tabs [data-tab="sinyal"]', host).click();
      anakCtrl?.setStep(["raw", "2.1", "3.1", "4.0"][Number(el.dataset.stage)], true);
    }));

    // Tabs
    $$("#anak-tabs .tab-btn", host).forEach((btn) => {
      btn.addEventListener("click", () => {
        $$("#anak-tabs .tab-btn", host).forEach((b) => b.classList.toggle("active", b === btn));
        $$(".tab-panel", host).forEach((p) => p.classList.toggle("active", p.id === "tab-" + btn.dataset.tab));
        if (S.subjectData) renderSubjectCharts();
      });
    });

    $("#btn-pick-folder", host)?.addEventListener("click", async () => {
      try {
        setStatus("Membuka dialog folder …", "busy");
        const r = await api("/api/pick-folder", { method: "POST", body: "{}" });
        if (r.cancelled) { setStatus("Pemilihan folder dibatalkan."); return; }
        applyFolderScanResult(r);
        setStatus(`Folder dimuat: ${r.subjects.length} anak ditemukan.`, "ok");
      } catch (e) { setStatus(e.message, "err"); }
    });

    $("#btn-scan-folder", host)?.addEventListener("click", async () => {
      const f = $("#inp-folder", host).value.trim();
      if (!f) return setStatus("Masukkan path folder data terlebih dahulu.", "warn");
      try {
        setStatus("Memindai folder …", "busy");
        const r = await api("/api/scan-folder", { method: "POST", body: JSON.stringify({ folder: f }) });
        applyFolderScanResult(r);
        const nOk = r.subjects.filter((s) => s.lengkap).length;
        setStatus(`Ditemukan ${r.subjects.length} anak (${nOk} lengkap 4 kondisi).`, nOk ? "ok" : "warn");
      } catch (e) { setStatus(e.message, "err"); }
    });

    $("#inp-upload-sub-files", host)?.addEventListener("change", (e) => uploadSubjectFilesFromInput(e.target.files));
    $$("#inp-folder-local, #inp-files-local", host).forEach((el) => el.addEventListener("change", async (e) => { await processLocalFolder(e.target.files); e.target.value = ""; }));
    $("#sel-anak", host)?.addEventListener("change", (e) => updateTaskSelectorsForSubject(e.target.value));
    $("#btn-demo-anak", host)?.addEventListener("click", loadDemoSubject);
    $("#sel-anak-roi", host)?.addEventListener("change", async (e) => {
      if (!S.subjectData) return;
      if (S.subjectData.uploaded) { S.subjectData = S.uploaded[e.target.value]; renderSubjectCharts(); return; }
      const r = await api(`/api/subject-view?roi=${encodeURIComponent(e.target.value)}`);
      if (r.ok) { S.subjectData = r; renderSubjectCharts(); }
    });

    $("#btn-proses-anak", host)?.addEventListener("click", async () => {
      const sid = $("#sel-anak", host).value;
      if (S.subjectData?.uploaded && sid === S.subjectData.sid) return setStatus("Data dari folder sudah diproses.", "ok");
      if (!sid) return setStatus("Pilih folder & anak terlebih dahulu, atau gunakan Muat Data Simulasi.", "warn");
      const video = $("#sel-anak-vid", host)?.value || M.video_default;
      const tugas = $("#sel-anak-task", host)?.value || M.tugas_default;
      try {
        $("#btn-proses-anak", host).disabled = true;
        setStatus(`Memproses ${sid} …`, "busy");
        const res = await api("/api/process-subject", { method: "POST", body: JSON.stringify({ sid, video, tugas }) });
        pollSubjectJob(res.job_id);
      } catch (e) {
        $("#btn-proses-anak", host).disabled = false;
        setStatus(e.message, "err");
      }
    });

    // Signal controls
    $("#chk-show-alpha", host)?.addEventListener("change", (e) => { S.sigShowAlpha = e.target.checked; drawAllSignals(); });
    $("#sig-slider", host)?.addEventListener("input", (e) => { S.sigWinStart = parseFloat(e.target.value); drawAllSignals(); });
    $("#sig-width", host)?.addEventListener("change", (e) => { S.sigWinWidth = e.target.value === "all" ? 9999 : parseFloat(e.target.value); drawAllSignals(); });
    $("#sig-start", host)?.addEventListener("click", () => { S.sigWinStart = 0; drawAllSignals(); });
    $("#sig-prev", host)?.addEventListener("click", () => { S.sigWinStart = Math.max(0, S.sigWinStart - getSigW() * 0.5); drawAllSignals(); });
    $("#sig-next", host)?.addEventListener("click", () => { S.sigWinStart = Math.min(getSigMaxStart(), S.sigWinStart + getSigW() * 0.5); drawAllSignals(); });
    $("#sig-end", host)?.addEventListener("click", () => { S.sigWinStart = getSigMaxStart(); drawAllSignals(); });
    $("#btn-play-sig", host)?.addEventListener("click", toggleSigSweep);

    $("#btn-save-sinyal", host)?.addEventListener("click", () => exportCompositeCanvas(M.kond.map((k) => $(`#cv-sig-${k}`)), `${S.subjectData.sid}_sinyal.png`));
    $("#btn-save-spek", host)?.addEventListener("click", () => exportCompositeCanvas(M.kond.map((k) => $(`#cv-spek-${k}`)), `${S.subjectData.sid}_spektrum.png`));
  }

  function populateSubjectDropdown(subjects) {
    const sel = $("#sel-anak");
    if (!sel) return;
    if (!subjects.length) {
      sel.innerHTML = `<option value="">Belum ada file *_eeg.set</option>`;
      updateTaskSelectorsForSubject("");
      return;
    }
    sel.innerHTML = subjects
      .map((s) => {
        const info = [s.age ? `${ang(s.age, 1)} th` : "", s.sex || ""].filter(Boolean).join(", ");
        return `<option value="${esc(s.sid)}">${esc(s.sid)}${info ? ` (${esc(info)})` : ""} ${s.lengkap ? "✓" : "(belum lengkap)"}</option>`;
      })
      .join("");
    updateTaskSelectorsForSubject(sel.value);
  }

  function updateTaskSelectorsForSubject(sid) {
    const sv = $("#sel-anak-vid"), st = $("#sel-anak-task");
    if (!sv || !st) return;
    const sub = (S.meta?.state?.subjects || []).find((x) => x.sid === sid);
    const vids = sub?.available_videos || [S.meta.video_default];
    const tasks = sub?.available_tasks || [S.meta.tugas_default];
    sv.innerHTML = vids.map((v) => `<option value="${esc(v)}" ${v === S.meta.video_default ? "selected" : ""}>${esc(v)}</option>`).join("");
    st.innerHTML = tasks.map((t) => `<option value="${esc(t)}" ${t === S.meta.tugas_default ? "selected" : ""}>${esc(t)}</option>`).join("");
  }

  async function uploadSubjectFilesFromInput(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    try {
      setStatus(`Mengunggah ${files.length} file ke server lokal …`, "busy");
      const payloadFiles = await Promise.all(
        files.map(
          (f) =>
            new Promise((resolve, reject) => {
              const rd = new FileReader();
              rd.onload = () => resolve({ name: f.name, b64: rd.result.split(",")[1] });
              rd.onerror = reject;
              rd.readAsDataURL(f);
            })
        )
      );
      const r = await api("/api/upload-subject-files", { method: "POST", body: JSON.stringify({ files: payloadFiles }) });
      applyFolderScanResult(r);
      setStatus(`Berhasil mengunggah ${r.saved} file (${(r.subjects || []).length} subjek terdeteksi).`, "ok");
    } catch (e) {
      setStatus("Gagal mengunggah file: " + e.message, "err");
    }
  }

  async function processLocalFolder(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return { ok: false, error: "Folder tidak berisi berkas yang dapat dibaca." };
    const box = $("#folder-local-result");
    const say = (t, pct) => {
      const progressText = $("#anak-progress-txt"), progressBar = $("#anak-pb");
      if (progressText) progressText.textContent = t;
      if (progressBar && pct !== undefined) progressBar.style.width = pct + "%";
      setStatus(t, "busy");
    };
    try {
      const res = await EEGUpload.processFolder(files, say, $("#sel-anak-roi")?.value || S.meta.roi[0]);
      if (res.group) {
        await api("/api/upload-group", { method: "POST", body: JSON.stringify({ files: res.group }) });
        await refreshGroupStats();
        openPage("grup");
        setStatus("File hasil kelompok dari folder dimuat.", "ok");
        return { ok: true, group: true };
      }
      S.subjectData = res.payload;
      S.uploaded = res.byRoi;
      updateSidebarState();
      $("#sel-anak").innerHTML = `<option value="${esc(res.payload.sid)}">${esc(res.payload.sid)} (dari folder)</option>`;
      if (box) box.innerHTML = res.notes.map((n) => `<div>${esc(n)}</div>`).join("");
      renderSubjectCharts();
      say(`Selesai memproses ${res.payload.sid} di browser.`, 100);
      setStatus(`${res.payload.sid} selesai diproses.`, "ok");
      return { ok: true, payload: res.payload };
    } catch (e) {
      if (box) box.textContent = e.message;
      setStatus(e.message, "err");
      const progressBar = $("#anak-pb");
      if (progressBar) progressBar.style.width = "0%";
      return { ok: false, error: e.message };
    }
  }

  async function loadDemoSubject() {
    try {
      setStatus("Menyiapkan data simulasi belajar …", "busy");
      const roi = $("#sel-anak-roi")?.value || S.meta.roi[0];
      const pipe = $$("#anak-pipeline .pipe-stage");
      pipe.forEach((el, i) => { el.classList.remove("done"); el.classList.toggle("active", i === 0); });
      $("#anak-pb").style.width = "25%";
      await new Promise((r) => setTimeout(r, 180));
      const res = await api("/api/load-demo-subject", { method: "POST", body: JSON.stringify({ roi }) });
      pipe.forEach((el) => { el.classList.remove("active"); el.classList.add("done"); });
      $("#anak-pb").style.width = "100%";
      $("#anak-progress-txt").textContent = `Selesai: ${res.sid} (Simulasi Belajar). Klik grafik untuk detail.`;
      S.subjectData = res;
      updateSidebarState();
      setStatus(`Data simulasi ${res.sid} siap dieksplorasi!`, "ok");
      if (S.page === "anak") renderSubjectCharts();
      if (S.page === "alur") renderAlur();
    } catch (e) {
      setStatus(e.message, "err");
    }
  }

  async function pollSubjectJob(jid) {
    const timer = setInterval(async () => {
      try {
        const j = await api(`/api/job-status?id=${jid}`);
        $("#anak-pb").style.width = `${j.pct}%`;
        $("#anak-progress-txt").textContent = j.message;
        const mainStage = j.stage <= 0 ? 0 : j.stage <= 5 ? 1 : j.stage === 6 ? 2 : 3;
        $$("#anak-pipeline .pipe-stage").forEach((el, idx) => {
          el.classList.toggle("done", j.status === "done" || idx < mainStage);
          el.classList.toggle("active", j.status === "running" && idx === mainStage);
        });
        if (j.status === "done") {
          clearInterval(timer);
          $("#btn-proses-anak").disabled = false;
          const roi = $("#sel-anak-roi")?.value || S.meta.roi[0];
          S.subjectData = await api(`/api/subject-view?roi=${encodeURIComponent(roi)}`);
          updateSidebarState();
          renderSubjectCharts();
          setStatus(`Selesai memproses ${j.sid}!`, "ok");
        } else if (j.status === "error") {
          clearInterval(timer);
          $("#btn-proses-anak").disabled = false;
          setStatus(j.error || "Gagal memproses.", "err");
        }
      } catch (e) {
        clearInterval(timer);
        $("#btn-proses-anak").disabled = false;
      }
    }, 350);
  }

  function getSigMaxDur() {
    if (!S.subjectData) return 10;
    return Math.max(...S.meta.kond.map((k) => S.subjectData.signals[k].dur));
  }
  function getSigW() {
    return Math.min(S.sigWinWidth, getSigMaxDur());
  }
  function getSigMaxStart() {
    return Math.max(0, getSigMaxDur() - getSigW());
  }

  function toggleSigSweep() {
    S.sigPlaying = !S.sigPlaying;
    const btn = $("#btn-play-sig");
    if (btn) btn.textContent = S.sigPlaying ? "⏸ Jeda Sweep" : "▶ Putar Live Sweep";
    if (S.sigPlaying) {
      let last = performance.now();
      const step = (now) => {
        if (!S.sigPlaying || S.page !== "anak") return;
        const dt = (now - last) / 1000;
        last = now;
        const maxS = getSigMaxStart();
        S.sigWinStart += dt * 1.5;
        if (S.sigWinStart > maxS) S.sigWinStart = 0;
        drawAllSignals();
        S.sigPlayRaf = requestAnimationFrame(step);
      };
      S.sigPlayRaf = requestAnimationFrame(step);
    } else {
      cancelAnimationFrame(S.sigPlayRaf);
    }
  }

  function renderSubjectCharts() {
    const D = S.subjectData;
    if (!D) return;
    $("#sinyal-empty")?.classList.add("hidden");
    $("#sinyal-body")?.classList.remove("hidden");
    $("#spek-empty")?.classList.add("hidden");
    $("#spek-body")?.classList.remove("hidden");
    $("#ringkas-empty")?.classList.add("hidden");
    $("#ringkas-body")?.classList.remove("hidden");

    drawAllSignals();
    drawAllSpectra();
    drawRingkasTab();
    renderAnakWalkthrough(D);
  }

  let anakCtrl = null;
  let anakFor = null;
  const ANAK_STAGES = [["raw"], ["2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7"], ["3.1", "3.3"], ["4.0"]];
  const ANAK_LABEL = { raw: "Sinyal mentah", "2.1": "Potong", "2.2": "Otot", "2.3": "Filter", "2.4": "Kanal", "2.5": "Referensi", "2.6": "ICA", "2.7": "Jendela", "3.1": "Spektrum", "3.3": "Daya pita & TBR", "4.0": "Ringkasan 4 kondisi" };

  function markAnakStep(code) {
    S.anakWalkStep = code;
    const si = ANAK_STAGES.findIndex((x) => x.includes(code));
    $$("#anak-pipeline .pipe-stage").forEach((el, i) => { el.classList.toggle("active", i === si); el.classList.toggle("done", i < si); });
    const box = $("#anak-substeps");
    box.innerHTML = ANAK_STAGES[si].map((c) => `<button class="substep-chip ${c === code ? "active" : ""}" data-c="${c}">${ANAK_LABEL[c]}</button>`).join("");
    $$("[data-c]", box).forEach((b) => b.addEventListener("click", () => anakCtrl.setStep(b.dataset.c, true)));
  }

  function renderAnakWalkthrough(D) {
    const box = $("#anak-live-compare");
    if (!box || !D?.alur) return;
    if (anakFor !== D || !box.firstChild) {
      anakFor = D;
      anakCtrl = EEGProses.mount(box, { payload: D, mode: "anak", step: "raw", onStep: markAnakStep });
      markAnakStep("raw");
    }
  }

  function drawAllSignals() {
    const D = S.subjectData;
    if (!D) return;
    const w = getSigW();
    const maxS = getSigMaxStart();
    if (S.sigWinStart > maxS) S.sigWinStart = maxS;
    const sl = $("#sig-slider");
    if (sl) { sl.max = maxS.toFixed(1); sl.value = S.sigWinStart.toFixed(1); }
    $("#sinyal-suptitle").textContent = `${D.sid} · ${D.roi} · abu-abu = sinyal bersih, berwarna = alfa (8–13 Hz), merah = dibuang, garis putus = batas blok`;
    $("#sig-time-info").textContent = `Menampilkan ${ang(w, 0)} detik mulai detik ${ang(S.sigWinStart, 1)} · Klik grafik untuk memeriksa frekuensi di detik tersebut.`;

    // Global y-limit across conditions
    const mags = [];
    S.meta.kond.forEach((k) => {
      const arr = D.signals[k].y;
      for (let i = 0; i < arr.length; i += 4) mags.push(Math.abs(arr[i]));
    });
    mags.sort((a, b) => a - b);
    const lim = Math.max(8, mags[Math.floor(mags.length * 0.97)] * 1.15);

    S.meta.kond.forEach((k) => {
      const cv = $(`#cv-sig-${k}`);
      if (!cv) return;
      const sig = D.signals[k];
      const wk = Math.min(w, sig.dur);
      const t0 = Math.max(0, Math.min(S.sigWinStart, sig.dur - wk));
      const t1 = t0 + wk;
      const { ctx, w: cw, h: ch } = setupHiResCanvas(cv, 260);
      const padL = 42, padR = 12, padT = 26, padB = 24;
      const gw = cw - padL - padR, gh = ch - padT - padB;
      const col = S.meta.warna[k];

      // Rejected background spans
      sig.rej.forEach(([ra, rb]) => {
        if (rb < t0 || ra > t1) return;
        const x0 = padL + ((Math.max(ra, t0) - t0) / wk) * gw;
        const x1 = padL + ((Math.min(rb, t1) - t0) / wk) * gw;
        ctx.fillStyle = "rgba(198, 40, 40, 0.14)";
        ctx.fillRect(x0, padT, Math.max(2, x1 - x0), gh);
      });

      // Block boundaries
      ctx.strokeStyle = "#9AA5B1"; ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
      sig.bnd.forEach((tb) => {
        if (tb >= t0 && tb <= t1) {
          const xb = padL + ((tb - t0) / wk) * gw;
          ctx.beginPath(); ctx.moveTo(xb, padT); ctx.lineTo(xb, padT + gh); ctx.stroke();
        }
      });
      ctx.setLineDash([]);

      // Zero line
      const midY = padT + gh / 2;
      ctx.strokeStyle = "#E5E9F2"; ctx.beginPath(); ctx.moveTo(padL, midY); ctx.lineTo(padL + gw, midY); ctx.stroke();

      const i0 = Math.max(0, Math.floor(t0 * sig.fs));
      const i1 = Math.min(sig.y.length - 1, Math.ceil(t1 * sig.fs));
      const step = Math.max(1, Math.floor((i1 - i0) / gw));

      // Clean signal (gray)
      ctx.strokeStyle = "#8C95A6"; ctx.lineWidth = 1.0; ctx.beginPath();
      for (let idx = i0; idx <= i1; idx += step) {
        const tx = idx / sig.fs;
        const px = padL + ((tx - t0) / wk) * gw;
        const py = midY - Math.max(-lim, Math.min(lim, sig.y[idx])) / lim * (gh / 2);
        idx === i0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Alpha overlay (colored)
      if (S.sigShowAlpha) {
        ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.beginPath();
        for (let idx = i0; idx <= i1; idx += step) {
          const tx = idx / sig.fs;
          const px = padL + ((tx - t0) / wk) * gw;
          const py = midY - Math.max(-lim, Math.min(lim, sig.alpha[idx])) / lim * (gh / 2);
          idx === i0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // Title + metrics box
      ctx.fillStyle = col; ctx.font = "800 12px Inter, sans-serif";
      ctx.fillText(S.meta.nama[k] + (k === "EC" ? " · ACUAN" : ""), padL, 16);
      ctx.fillStyle = "#5B6472"; ctx.font = "600 10.5px Inter, sans-serif";
      ctx.fillText(`detik ${ang(t0, 1)}–${ang(t1, 1)} / ${ang(sig.dur, 0)} s`, padL, ch - 6);
      ctx.fillText(`+${ang(lim, 0)} µV`, 4, padT + 10);
      ctx.fillText(`-${ang(lim, 0)}`, 4, padT + gh);

      const badgeTxt = `RMS ${ang(sig.rms, 1)} µV | ${ang(sig.puncak, 1)} Hz (${sig.puncak_pita}) | Bersih ${sig.n_bersih}/${sig.n_total}`;
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.fillRect(cw - 295, ch - 18, 283, 16);
      ctx.fillStyle = "#1D2330"; ctx.font = "600 10px Inter, sans-serif";
      ctx.fillText(badgeTxt, cw - 290, ch - 6);

      cv.onclick = async (ev) => {
        const rect = cv.getBoundingClientRect();
        const x = ev.clientX - rect.left;
        if (x < padL || x > padL + gw) return;
        const clickT = t0 + ((x - padL) / gw) * wk;
        const info = D.uploaded ? EEGStandalone.inspect(D, k, clickT) : await api(`/api/subject-signal-inspect?k=${k}&t=${clickT.toFixed(3)}&roi=${encodeURIComponent(D.roi)}`);
        if (info.ok) $("#anak-click-info").textContent = "🖱️ " + info.text;
      };
    });
  }

  function drawAllSpectra() {
    const D = S.subjectData;
    if (!D) return;
    $("#spek-suptitle").textContent = `${D.sid} · ${D.roi} · garis putus-putus = Mata tertutup (acuan) · Klik spektrum untuk detail frekuensi`;

    // Global log y min/max
    let minLog = 99, maxLog = -99;
    S.meta.kond.forEach((k) => {
      D.spectra[k].p.forEach((v) => {
        const lv = Math.log10(Math.max(v, 1e-4));
        if (lv < minLog) minLog = lv;
        if (lv > maxLog) maxLog = lv;
      });
    });
    minLog = Math.floor(minLog * 2) / 2;
    maxLog = Math.ceil(maxLog * 2) / 2;

    S.meta.kond.forEach((k) => {
      const cv = $(`#cv-spek-${k}`);
      if (!cv) return;
      const { ctx, w: cw, h: ch } = setupHiResCanvas(cv, 225);
      const padL = 44, padR = 14, padT = 28, padB = 26;
      const gw = cw - padL - padR, gh = ch - padT - padB;
      const col = S.meta.warna[k];
      const fArr = D.f;
      const xOf = (f) => padL + ((f - 1) / 39) * gw;
      const yOf = (p) => padT + gh - ((Math.log10(Math.max(p, 1e-4)) - minLog) / Math.max(0.5, maxLog - minLog)) * gh;

      // Band shading
      S.meta.pita.forEach(([_b, lo, hi, nm, bcol]) => {
        const x0 = xOf(lo), x1 = xOf(hi);
        ctx.fillStyle = bcol + "26";
        ctx.fillRect(x0, padT, x1 - x0, gh);
        ctx.fillStyle = "#5B6472"; ctx.font = "600 9.5px Inter, sans-serif"; ctx.textAlign = "center";
        ctx.fillText(nm, (x0 + x1) / 2, padT - 4);
      });
      ctx.textAlign = "left";

      // Reference EC dashed
      if (k !== "EC") {
        ctx.strokeStyle = "#8C93A1"; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.3;
        ctx.beginPath();
        fArr.forEach((fv, i) => {
          const px = xOf(fv), py = yOf(D.spectra.EC.p[i]);
          i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        });
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Main curve
      ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.beginPath();
      fArr.forEach((fv, i) => {
        const px = xOf(fv), py = yOf(D.spectra[k].p[i]);
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      });
      ctx.stroke();

      ctx.fillStyle = col; ctx.font = "800 12px Inter, sans-serif";
      ctx.fillText(S.meta.nama[k], padL, 14);
      ctx.fillStyle = "#5B6472"; ctx.font = "600 10px Inter, sans-serif";
      ctx.fillText("1 Hz", padL, ch - 6);
      ctx.fillText("20 Hz", xOf(20) - 12, ch - 6);
      ctx.fillText("40 Hz", cw - 36, ch - 6);
      ctx.fillText(`TBR: ${ang(D.spectra[k].TBR, 2)}`, padL + 6, padT + gh - 8);

      const ann = D.spectra[k].ann;
      if (ann) {
        const ax = xOf(ann.f), ay = yOf(ann.p);
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(ax, ay, 4, 0, Math.PI * 2); ctx.fill();
        ctx.font = "700 10px Inter, sans-serif";
        ctx.fillText(`Beda terbesar ${ang(ann.f, 1)} Hz (${ann.ubah_teks})`, Math.min(cw - 175, Math.max(padL + 6, ax - 30)), Math.max(padT + 14, ay - 8));
      }

      cv.onclick = (ev) => {
        const rect = cv.getBoundingClientRect();
        const x = ev.clientX - rect.left;
        if (x < padL || x > padL + gw) return;
        const fx = 1 + ((x - padL) / gw) * 39;
        let bi = 0, bestD = 999;
        fArr.forEach((fv, i) => { if (Math.abs(fv - fx) < bestD) { bestD = Math.abs(fv - fx); bi = i; } });
        const fPick = fArr[bi];
        const bandKey = fPick < 4 ? "delta" : fPick < 8 ? "theta" : fPick < 13 ? "alpha" : fPick < 30 ? "beta" : "gamma";
        const vals = S.meta.kond.map((kk) => `${S.meta.pendek[kk]}: ${ang(D.spectra[kk].p[bi], 3)}`).join("  |  ");
        $("#anak-click-info").textContent = `🖱️ Frekuensi ${ang(fPick, 1)} Hz → Pita ${bandKey.toUpperCase()}.\nNilai spektrum (µV²/Hz): ${vals}\n${S.meta.arti_singkat[bandKey] || ""}`;
      };
    });
  }

  function drawRingkasTab() {
    const D = S.subjectData;
    const sm = D.summary;
    $("#ringkas-chips").innerHTML = `
      <span class="chip-status ${sm.berger_ok ? "chip-ok" : "chip-warn"}">
        ${sm.berger_ok ? "✓ Efek Berger muncul" : "⚠ Efek Berger tidak jelas"} (turun ${ang(sm.berger_drop, 0)}%)
      </span>
      <span class="chip-status ${sm.qc_ok ? "chip-ok" : "chip-warn"}">
        ${sm.qc_ok ? "✓ Kualitas data baik" : "⚠ Cek kualitas: " + esc(sm.qc_issues.join(", "))}
      </span>
      <span class="chip-status" style="background:var(--acc-soft);color:var(--acc)">N = ${sm.N_equal} jendela bersih / kondisi</span>
    `;

    $("#ringkas-table").innerHTML = `
      <thead><tr><th>Ukuran</th>${S.meta.kond.map((k) => `<th>${esc(S.meta.singkat[k])}</th>`).join("")}</tr></thead>
      <tbody>${sm.rows.map((r) => `<tr><td><b>${esc(r.label)}</b></td>${S.meta.kond.map((k) => `<td>${esc(r.vals[k])}</td>`).join("")}</tr>`).join("")}</tbody>
    `;
    $("#ringkas-interp").innerHTML = `<div class="arti-box-title">🔎 Interpretasi Otomatis</div>` + sm.interpretasi.map((x) => `<p style="margin:5px 0">${esc(x)}</p>`).join("");

    // TBR bar chart
    const cvTbr = $("#cv-ringkas-tbr");
    drawTBRBars(cvTbr, D);
    cvTbr.onclick = () => {
      const txt = "TBR = daya theta / daya beta.  " + S.meta.kond.map((k) => `${S.meta.pendek[k]}: ${ang(D.spectra[k].bands.theta.abs, 2)} / ${ang(D.spectra[k].bands.beta.abs, 2)} = ${ang(D.spectra[k].TBR, 2)}`).join("  |  ");
      $("#anak-click-info").textContent = "🖱️ " + txt + "\n" + S.meta.glosarium.TBR;
    };

    const img = $("#img-ringkas-topo");
    if (img) {
    img.src = getTopoSrc(D.roi, "ringkas");
    img.onclick = (ev) => {
      const rect = img.getBoundingClientRect();
      const relX = (ev.clientX - rect.left) / rect.width;
      const condIdx = Math.min(3, Math.max(0, Math.floor(relX / 0.23)));
      const headRelX = (relX - condIdx * 0.23) / 0.23 * 2 - 1;
      const headRelY = 1 - ((ev.clientY - rect.top) / rect.height) * 2;
      let best = D.topo_channels[0], bd = 999;
      D.topo_channels.forEach((c) => {
        const d = Math.pow(c.x * 10 - headRelX, 2) + Math.pow(c.y * 10 - headRelY, 2);
        if (d < bd) { bd = d; best = c; }
      });
      const vals = S.meta.kond.map((k) => `${S.meta.pendek[k]}: ${ang(best.tbr[k], 2)}`).join("  |  ");
      $("#anak-click-info").textContent = `🖱️ Kanal ${best.ch}${best.nm10 ? ` (≈ ${best.nm10})` : ""} – TBR: ${vals}\nWarna kuning/terang = TBR tinggi (theta lebih dominan); ungu/gelap = TBR rendah (beta lebih dominan).`;
    };
    }
  }

  function exportCompositeCanvas(canvases, filename) {
    const valid = canvases.filter(Boolean);
    if (!valid.length) return;
    const cols = 2, rows = Math.ceil(valid.length / 2);
    const w = valid[0].width, h = valid[0].height;
    const out = document.createElement("canvas");
    out.width = w * cols;
    out.height = h * rows;
    const ctx = out.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, out.width, out.height);
    valid.forEach((c, i) => ctx.drawImage(c, (i % 2) * w, Math.floor(i / 2) * h));
    const a = document.createElement("a");
    a.href = out.toDataURL("image/png");
    a.download = filename;
    a.click();
    setStatus(`Gambar diekspor sebagai ${filename}`, "ok");
  }

  // ==================== PAGE 5: HASIL KELOMPOK ====================
  function renderGrup() {
    const M = S.meta;
    const host = $("#page-grup");
    host.innerHTML = `
      <div class="page-header">
        <h1>Hasil Kelompok &amp; Uji Statistik</h1>
        <p>Proses semua anak di folder ke Excel, atau muat file hasil (.xlsx/.csv) untuk melihat Median (IQR), uji Friedman, dan Wilcoxon berpasangan.</p>
      </div>

      <div class="card">
        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center">
          <button class="btn btn-primary" id="btn-batch-run">▶ Proses Semua Anak → Excel</button>
          <button class="btn btn-danger hidden" id="btn-batch-stop">■ Hentikan</button>
          <label class="btn btn-soft" style="cursor:pointer">
            📂 Muat File Hasil (.xlsx / .csv)
            <input type="file" id="inp-upload-grup" multiple accept=".xlsx,.csv" style="display:none" />
          </label>
          <button class="btn btn-soft" id="btn-demo-grup" style="background:#FFF4E0;color:#B86E00">✨ Muat Simulasi Kelompok (27 data sintetis)</button>
          <a class="btn btn-ok hidden" id="btn-download-excel" href="#">⬇ Unduh Excel Hasil</a>
        </div>
        <div id="grup-folder-excels" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px"></div>
        <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-top:10px">
          <label style="font-size:12.5px;font-weight:700;color:var(--muted)">Daerah:</label>
          <select class="select" id="sel-grup-roi">${M.roi.map((r) => `<option>${esc(r)}</option>`).join("")}</select>
          <label style="font-size:12.5px;font-weight:700;color:var(--muted)">Ukuran:</label>
          <select class="select" id="sel-grup-met">${M.ukuran_grup.map((u) => `<option>${esc(u)}</option>`).join("")}</select>
          <div class="progress-track"><div class="progress-fill" id="grup-pb"></div></div>
          <span style="font-size:12px;color:var(--muted)" id="grup-status-txt">Siap memuat atau memproses data kelompok.</span>
        </div>
      </div>

      <div id="grup-empty" class="card" style="text-align:center;padding:42px;color:var(--muted)">
        Belum ada data kelompok.<br/><br/>
        Tekan <b>▶ Proses Semua Anak → Excel</b>, <b>📂 Muat File Hasil</b>, atau <b>✨ Muat Simulasi Kelompok (27 data sintetis)</b> untuk belajar uji Friedman &amp; Wilcoxon.
      </div>

      <div id="grup-body" class="grup-split hidden">
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <h3 class="card-title" style="margin:0" id="grup-plot-title">Perbandingan 4 Kondisi</h3>
            <button class="btn btn-sm btn-soft" id="btn-save-grup">💾 Simpan Grafik</button>
          </div>
          <div style="font-size:12px;color:var(--muted);margin-bottom:8px">Garis abu-abu = anak yang sama · * = p-Bonf &lt; 0,05, ** &lt; 0,01, *** &lt; 0,001</div>
          <canvas class="anim-canvas" id="cv-grup-box"></canvas>
        </div>
        <div>
          <div class="card">
            <h3 class="card-title">Median (IQR)</h3>
            <div class="table-wrap"><table class="data-table" id="tbl-grup-desc"></table></div>
          </div>
          <div class="card">
            <h3 class="card-title">Uji Friedman</h3>
            <div id="box-friedman"></div>
          </div>
          <div class="card">
            <h3 class="card-title">Uji Wilcoxon Berpasangan</h3>
            <div style="font-size:12px;color:var(--muted);margin-bottom:6px">Koreksi Bonferroni: α' = 0,05 / 6 = 0,0083 · * = bermakna</div>
            <div class="table-wrap"><table class="data-table" id="tbl-grup-wilcox"></table></div>
          </div>
          <div class="card soft-acc">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
              <h3 class="card-title" style="margin:0">Kalimat Siap Tempel untuk Laporan</h3>
              <button class="btn btn-sm btn-primary" id="btn-copy-report">📋 Salin</button>
            </div>
            <textarea class="report-textarea" id="txt-grup-report" readonly></textarea>
          </div>
        </div>
      </div>
    `;

    $("#btn-demo-grup", host)?.addEventListener("click", async () => {
      try {
        setStatus("Membuat data kelompok sintetis untuk latihan (bukan peserta nyata) …", "busy");
        const r = await api("/api/load-demo-group", { method: "POST", body: "{}" });
        $("#grup-status-txt", host).textContent = `Simulasi kelompok dimuat (${r.n} data sintetis; bukan hasil peserta nyata).`;
        await refreshGroupStats();
        setStatus(`Simulasi kelompok ${r.n} data sintetis dimuat.`, "ok");
      } catch (e) { setStatus(e.message, "err"); }
    });

    $("#inp-upload-grup", host)?.addEventListener("change", async (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      try {
        setStatus("Mengunggah & membaca file hasil …", "busy");
        const payloadFiles = await Promise.all(
          files.map(
            (f) =>
              new Promise((resolve, reject) => {
                const rd = new FileReader();
                rd.onload = () => resolve({ name: f.name, b64: rd.result.split(",")[1] });
                rd.onerror = reject;
                rd.readAsDataURL(f);
              })
          )
        );
        const r = await api("/api/upload-group", { method: "POST", body: JSON.stringify({ files: payloadFiles }) });
        $("#grup-status-txt", host).textContent = `${r.files_count} file dimuat · ${r.n} anak.`;
        await refreshGroupStats();
        setStatus(`Berhasil memuat ${r.n} anak dari ${r.files_count} file.`, "ok");
      } catch (err) { setStatus("Gagal membaca file: " + err.message, "err"); }
    });

    $("#btn-batch-run", host)?.addEventListener("click", async () => {
      try {
        const res = await api("/api/batch-process", { method: "POST", body: "{}" });
        S.batchJobId = res.job_id;
        $("#btn-batch-run", host).classList.add("hidden");
        $("#btn-batch-stop", host).classList.remove("hidden");
        $("#btn-download-excel", host).classList.add("hidden");
        pollBatchJob(res.job_id);
      } catch (e) { setStatus(e.message, "err"); }
    });

    $("#btn-batch-stop", host)?.addEventListener("click", async () => {
      if (!S.batchJobId) return;
      await api("/api/batch-stop", { method: "POST", body: JSON.stringify({ job_id: S.batchJobId }) });
      $("#grup-status-txt", host).textContent = "Menghentikan setelah anak yang sedang diproses …";
    });

    $("#sel-grup-roi", host)?.addEventListener("change", refreshGroupStats);
    $("#sel-grup-met", host)?.addEventListener("change", refreshGroupStats);
    $("#btn-copy-report", host)?.addEventListener("click", () => {
      navigator.clipboard?.writeText($("#txt-grup-report", host).value || "");
      setStatus("Kalimat laporan disalin ke clipboard!", "ok");
    });
    $("#btn-save-grup", host)?.addEventListener("click", () => {
      const a = document.createElement("a");
      a.href = $("#cv-grup-box").toDataURL("image/png");
      a.download = "hasil_kelompok.png";
      a.click();
    });

    updateFolderExcelButtons();
    if (S.groupData?.ok) renderGroupCharts();
  }

  function updateFolderExcelButtons() {
    const box = $("#grup-folder-excels");
    if (!box) return;
    const excels = S.meta?.state?.excel_files || [];
    if (!excels.length) { box.innerHTML = ""; return; }
    box.innerHTML = `<span style="font-size:12px;color:var(--muted);align-self:center">Excel di folder dataset:</span>` +
      excels.map((ex) => `<button class="btn btn-sm btn-ok grup-load-folder-xl" data-path="${esc(ex.path)}">📊 Muat ${esc(ex.name)}</button>`).join("");
    $$(".grup-load-folder-xl", box).forEach((b) => {
      b.addEventListener("click", async () => {
        try {
          setStatus(`Memuat ${b.textContent} …`, "busy");
          const r = await api("/api/load-folder-excel", { method: "POST", body: JSON.stringify({ paths: [b.dataset.path] }) });
          $("#grup-status-txt").textContent = `File folder dimuat · ${r.n} anak.`;
          await refreshGroupStats();
          setStatus(`Berhasil memuat ${r.n} anak dari Excel di folder.`, "ok");
        } catch (e) { setStatus(e.message, "err"); }
      });
    });
  }

  async function pollBatchJob(jid) {
    const timer = setInterval(async () => {
      try {
        const j = await api(`/api/job-status?id=${jid}`);
        $("#grup-pb").style.width = `${j.pct}%`;
        $("#grup-status-txt").textContent = j.message;
        if (j.status === "done") {
          clearInterval(timer);
          $("#btn-batch-run").classList.remove("hidden");
          $("#btn-batch-stop").classList.add("hidden");
          const dl = $("#btn-download-excel");
          dl.href = `/api/batch-download?id=${jid}`;
          dl.classList.remove("hidden");
          await refreshGroupStats();
          setStatus(j.message, "ok");
        }
      } catch (e) { clearInterval(timer); }
    }, 500);
  }

  const isSimGroup = (g) => /^sub-SIM/.test(g?.subjects?.[0]?.sid || "");

  async function loadSimGroup() {
    try {
      const r = await api("/api/load-demo-group", { method: "POST", body: "{}" });
      await refreshGroupStats();
      const el = $("#grup-status-txt");
      if (el) el.textContent = `Simulasi kelompok dimuat (${r.n} data sintetis; bukan hasil peserta nyata).`;
    } catch (e) { setStatus(e.message, "err"); }
  }

  async function refreshGroupStats() {
    const roi = $("#sel-grup-roi")?.value || S.meta.roi[0];
    const met = $("#sel-grup-met")?.value || S.meta.ukuran_grup[0];
    const res = await api(`/api/group-stats?roi=${encodeURIComponent(roi)}&met=${encodeURIComponent(met)}`);
    if (isSimGroup(res) && res.report_text) res.report_text = "[DATA SIMULASI] " + res.report_text;
    S.groupData = res;
    updateSidebarState();
    if (res.ok) renderGroupCharts();
    if (S.page === "alur") renderAlur();
  }

  function renderGroupCharts() {
    const G = S.groupData;
    if (!G || !G.ok) return;
    $("#grup-empty")?.classList.add("hidden");
    $("#grup-body")?.classList.remove("hidden");
    $("#grup-plot-title").textContent = `${G.met_nama} · ${G.roi.split(" (")[0]} · N = ${G.n} anak${isSimGroup(G) ? " · DATA SIMULASI" : ""}`;

    drawGroupBoxplot($("#cv-grup-box"), G);
    $("#tbl-grup-desc").innerHTML = `
      <thead><tr><th>Kondisi</th><th>Median</th><th>IQR (Q1 – Q3)</th></tr></thead>
      <tbody>${G.desc.map((r) => `<tr><td><b>${esc(r.label)}</b></td><td>${esc(r.median_s)}</td><td>${esc(r.iqr_s)}</td></tr>`).join("")}</tbody>
    `;
    if (G.stat_ready === false) {
      $("#box-friedman").innerHTML = `<div class="card soft-warn" style="margin:0;padding:10px 12px;font-size:12.5px">⚠ ${esc(G.reason)}</div>`;
      $("#tbl-grup-wilcox").innerHTML = `<tbody><tr><td style="color:var(--muted)">Uji Wilcoxon membutuhkan minimal 3 anak.</td></tr></tbody>`;
      $("#txt-grup-report").value = G.report_text;
      return;
    }
    const fr = G.friedman;
    $("#box-friedman").innerHTML = `
      <div style="font-weight:800;color:var(--navy);margin-bottom:8px">χ²(3) = ${ang(fr.chi, 2)} · p = ${esc(fr.p_s)} · W = ${ang(fr.W, 3)} (${esc(fr.w_label)})</div>
      <span class="chip-status ${fr.sig ? "chip-ok" : "chip-warn"}">
        ${fr.sig ? "✓ Ada perbedaan bermakna antarkondisi" : "Tidak ada perbedaan bermakna antarkondisi"}
      </span>
    `;
    $("#tbl-grup-wilcox").innerHTML = `
      <thead><tr><th>Pasangan</th><th>Z</th><th>p</th><th>p-Bonf</th><th>r</th></tr></thead>
      <tbody>${G.wilcoxon.map((w) => `<tr class="${w.sig ? "row-sig" : ""}"><td>${esc(w.pair_short)}${w.sig ? " *" : ""}</td><td>${esc(w.Z_s)}</td><td>${esc(w.p_s)}</td><td>${esc(w.p_bonf_s)}</td><td>${esc(w.r_s)}</td></tr>`).join("")}</tbody>
    `;
    $("#txt-grup-report").value = G.report_text;
  }

  // ==================== PAGE 6: LAB ANIMASI INTERAKTIF ====================
  function renderLab() {
    const host = $("#page-lab");
    if (host.dataset.built === "1") return;
    host.dataset.built = "1";
    host.innerHTML = `
      <div class="page-header">
        <h1>⚡ Laboratorium Animasi &amp; Simulasi EEG</h1>
        <p>Eksperimen langsung untuk memahami bagaimana filter, ICA, jendela Hann, metode Welch, dan rasio Theta/Beta bekerja.</p>
      </div>
      <div id="lab-bp"></div>
      <div id="lab-ica"></div>
      <div id="lab-hann"></div>
      <div id="lab-welch"></div>
      <div id="lab-tbr"></div>
    `;
    EEGAnim.mountBandpassLab($("#lab-bp", host));
    EEGAnim.mountICALab($("#lab-ica", host));
    EEGAnim.mountHannFFTLab($("#lab-hann", host));
    EEGAnim.mountWelchAvgLab($("#lab-welch", host));
    EEGAnim.mountSubbandTBRSim($("#lab-tbr", host));
  }

  // ==================== CANVAS PLOT RENDERERS (DATA NYATA / SIMULASI) ====================
  function drawBarHorizontal(cv, labels, vals, cols, title) {
    const { ctx, w, h } = setupHiResCanvas(cv, 150);
    const padL = 135, padR = 70, maxV = Math.max(...vals) * 1.15;
    ctx.fillStyle = "#1B2559"; ctx.font = "700 11.5px Inter, sans-serif";
    ctx.fillText(title, 12, 16);
    labels.forEach((lb, i) => {
      const y = 30 + i * 36;
      const bw = (vals[i] / maxV) * (w - padL - padR);
      ctx.fillStyle = "#1D2330"; ctx.font = "600 11px Inter, sans-serif";
      ctx.fillText(lb, 12, y + 16);
      ctx.fillStyle = cols[i];
      ctx.fillRect(padL, y, bw, 24);
      ctx.fillStyle = "#1B2559"; ctx.font = "800 11px Inter, sans-serif";
      ctx.fillText(`${vals[i]} anak`, padL + bw + 8, y + 16);
    });
  }

  function drawTimeline14(cv, tl) {
    const { ctx, w, h } = setupHiResCanvas(cv, 165);
    const padL = 120, padR = 20, gw = w - padL - padR;
    const rows = [
      ["RestingState", tl.rest],
      ["Video", tl.VID],
      ["Tugas", tl.TASK],
    ];
    rows.forEach(([nm, obj], i) => {
      const y = 20 + i * 44;
      ctx.fillStyle = "#1D2330"; ctx.font = "700 11px Inter, sans-serif";
      ctx.fillText(nm, 12, y + 18);
      ctx.fillStyle = "#E6E8EE";
      ctx.fillRect(padL, y, gw, 26);
      Object.entries(obj.segs).forEach(([k, bl]) => {
        ctx.fillStyle = S.meta.warna[k];
        bl.forEach(([t0, t1]) => {
          const x0 = padL + (t0 / obj.tmax) * gw;
          const bw = Math.max(2, ((t1 - t0) / obj.tmax) * gw);
          ctx.fillRect(x0, y, bw, 26);
        });
      });
    });
    ctx.fillStyle = "#5B6472"; ctx.font = "600 10px Inter, sans-serif";
    ctx.fillText("Ungu = Mata tertutup · Biru = Mata terbuka · Oranye = Video · Hijau = Tugas · Abu = Tidak dianalisis", 12, h - 6);
  }

  function drawAlur21(cv, s21) {
    const { ctx, w, h } = setupHiResCanvas(cv, 125);
    const padL = 20, gw = w - 40, tm = s21.tmax_rest;
    ctx.fillStyle = "#1B2559"; ctx.font = "700 11px Inter, sans-serif";
    ctx.fillText("Penanda RestingState & Blok yang Dipotong", padL, 16);
    ctx.fillStyle = "#ECEFF5"; ctx.fillRect(padL, 30, gw, 48);
    Object.entries(s21.segs_rest).forEach(([k, bl]) => {
      ctx.fillStyle = S.meta.warna[k] + "88";
      bl.forEach(([t0, t1]) => ctx.fillRect(padL + (t0 / tm) * gw, 36, ((t1 - t0) / tm) * gw, 36));
    });
    s21.ev_markers.forEach((m) => {
      const x = padL + (m.t / tm) * gw;
      ctx.strokeStyle = S.meta.warna[m.k]; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, 26); ctx.lineTo(x, 84); ctx.stroke();
    });
    ctx.fillStyle = "#5B6472"; ctx.font = "600 10px Inter, sans-serif";
    ctx.fillText(`0 s`, padL, h - 10);
    ctx.fillText(`${ang(tm, 0)} s`, w - 50, h - 10);
  }

  function drawAlur22(cv, plots) {
    const entries = Object.values(plots);
    const { ctx, w, h } = setupHiResCanvas(cv, 210);
    const padL = 44, padR = 14, gw = w - padL - padR;
    entries.forEach((p, idx) => {
      const y0 = 18 + idx * 64, gh = 42;
      const tMin = p.t[0], tMax = p.t[p.t.length - 1] || 1;
      const maxPct = Math.max(18, ...p.pct);
      ctx.fillStyle = "#1B2559"; ctx.font = "700 10.5px Inter, sans-serif";
      ctx.fillText(`${p.label} · otot ${ang(p.persen, 1)}% waktu`, padL, y0 - 3);
      ctx.strokeStyle = "#C62828"; ctx.setLineDash([4, 3]);
      const y10 = y0 + gh - (10 / maxPct) * gh;
      ctx.beginPath(); ctx.moveTo(padL, y10); ctx.lineTo(padL + gw, y10); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = "#5B6472"; ctx.lineWidth = 1.2; ctx.beginPath();
      p.t.forEach((tv, i) => {
        const x = padL + ((tv - tMin) / (tMax - tMin)) * gw;
        const y = y0 + gh - (p.pct[i] / maxPct) * gh;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.stroke();
    });
  }

  function drawAlur23(cv, pl) {
    const { ctx, w, h } = setupHiResCanvas(cv, 195);
    const cw = (w - 40) / 3;
    // 1. Sinyal
    ctx.fillStyle = "#1B2559"; ctx.font = "700 10.5px Inter, sans-serif";
    ctx.fillText("Sinyal (10 s)", 10, 14);
    const maxV = Math.max(20, ...pl.x0_nodc.map(Math.abs));
    const drawWave = (arr, col, lw) => {
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
      arr.forEach((v, i) => {
        const x = 10 + (i / (arr.length - 1)) * cw;
        const y = h * 0.52 - (v / maxV) * 65;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.stroke();
    };
    drawWave(pl.x0_nodc, "#B0B7C3", 1);
    drawWave(pl.x1, "#2F7DE1", 1.5);

    // 2. Spektrum log
    const x2 = cw + 24;
    ctx.fillStyle = "#1B2559"; ctx.fillText("Spektrum Sebelum vs Sesudah", x2, 14);
    const allLog = [...pl.P0, ...pl.P1].map((v) => Math.log10(Math.max(v, 1e-6)));
    const mn = Math.min(...allLog), mx = Math.max(...allLog);
    const drawLog = (arr, col) => {
      ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath();
      arr.forEach((v, i) => {
        const x = x2 + (pl.ff[i] / 100) * cw;
        const y = h - 22 - ((Math.log10(Math.max(v, 1e-6)) - mn) / Math.max(1, mx - mn)) * (h - 46);
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.stroke();
    };
    drawLog(pl.P0, "#9AA5B1");
    drawLog(pl.P1, "#2F7DE1");

    // 3. Respons filter
    const x3 = x2 + cw + 20;
    ctx.fillStyle = "#1B2559"; ctx.fillText(`Respons Filter (M=${pl.M})`, x3, 14);
    ctx.strokeStyle = "#1B2559"; ctx.lineWidth = 1.8; ctx.beginPath();
    pl.w_hz.forEach((fv, i) => {
      const x = x3 + (fv / 80) * cw;
      const db = Math.max(-80, Math.min(5, pl.H_db[i]));
      const y = 24 + ((5 - db) / 85) * (h - 46);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  function drawAlur24(cv, scatter) {
    const { ctx, w, h } = setupHiResCanvas(cv, 210);
    const split = w * 0.56;
    const padL = 40, padB = 26, padT = 24;
    const gw = split - padL - 20, gh = h - padT - padB;
    ctx.fillStyle = "#1B2559"; ctx.font = "700 11px Inter, sans-serif";
    ctx.fillText("Aturan Kanal Buruk (z log SD vs korelasi r)", padL, 14);
    // Zona buruk r < 0.4
    const y04 = padT + (1 - 0.4) * gh;
    ctx.fillStyle = "rgba(198,40,40,0.08)";
    ctx.fillRect(padL, y04, gw, padT + gh - y04);
    ctx.strokeStyle = "#C62828"; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(padL, y04); ctx.lineTo(padL + gw, y04); ctx.stroke();
    ctx.setLineDash([]);

    scatter.forEach((p) => {
      if (!p.cek) return;
      const x = padL + ((Math.max(-5, Math.min(5, p.z)) + 5) / 10) * gw;
      const y = padT + (1 - Math.max(0, Math.min(1, p.r))) * gh;
      ctx.fillStyle = p.bad ? "#C62828" : "#3B4FC4";
      ctx.beginPath(); ctx.arc(x, y, p.bad ? 5 : 3, 0, Math.PI * 2); ctx.fill();
      if (p.bad) ctx.fillText(p.ch, x + 6, y + 3);
    });

    // Kanan: Head map
    const cx = split + (w - split) / 2, cy = h / 2 + 6, rad = Math.min(72, (w - split) * 0.35);
    ctx.fillStyle = "#1B2559"; ctx.fillText("Posisi Kanal (✕ = buruk)", split + 16, 14);
    ctx.strokeStyle = "#888"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();
    const maxPos = Math.max(0.08, ...scatter.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))));
    scatter.forEach((p) => {
      const px = cx + (p.x / maxPos) * rad * 0.9;
      const py = cy - (p.y / maxPos) * rad * 0.9;
      ctx.fillStyle = p.bad ? "#C62828" : (p.r > 0.7 ? "#1E8E5A" : "#E8912D");
      ctx.beginPath(); ctx.arc(px, py, p.bad ? 5 : 2.8, 0, Math.PI * 2); ctx.fill();
    });
  }

  function drawAlur25(cv, pl) {
    const { ctx, w, h } = setupHiResCanvas(cv, 170);
    const padL = 40, gw = w - 60, n = pl.ch.length;
    const maxV = Math.max(10, ...pl.before.map(Math.abs), ...pl.after.map(Math.abs));
    const y0 = h * 0.56;
    ctx.fillStyle = "#1B2559"; ctx.font = "700 11px Inter, sans-serif";
    ctx.fillText(`Referensi Cz (abu) vs Rata-rata (biru) · Rata-rata = ${ang(pl.mu, 1)} µV`, padL, 16);
    ctx.strokeStyle = "#999"; ctx.beginPath(); ctx.moveTo(padL, y0); ctx.lineTo(w - 20, y0); ctx.stroke();
    pl.ch.forEach((c, i) => {
      const x = padL + (i / n) * gw;
      const bw = Math.max(8, gw / n * 0.34);
      const b1 = (pl.before[i] / maxV) * 58, b2 = (pl.after[i] / maxV) * 58;
      ctx.fillStyle = "#B8BEC9"; ctx.fillRect(x, b1 >= 0 ? y0 - b1 : y0, bw, Math.abs(b1));
      ctx.fillStyle = "#3B4FC4"; ctx.fillRect(x + bw + 2, b2 >= 0 ? y0 - b2 : y0, bw, Math.abs(b2));
      ctx.fillStyle = "#1D2330"; ctx.font = "600 9.5px Inter, sans-serif";
      ctx.fillText(c, x, h - 6);
    });
  }

  function drawAlur26(cv, pl) {
    const { ctx, w, h } = setupHiResCanvas(cv, 185);
    const cw = (w - 40) / 3;
    ctx.fillStyle = "#1B2559"; ctx.font = "700 10.5px Inter, sans-serif";
    ctx.fillText("Korelasi |r| Komponen ICA", 10, 14);
    const bw = Math.max(4, cw / pl.r.length - 2);
    pl.r.forEach((rv, i) => {
      const bx = 10 + i * (cw / pl.r.length);
      const bh = rv * (h - 46);
      ctx.fillStyle = pl.exclude.includes(i) ? "#C62828" : "#9AA5B1";
      ctx.fillRect(bx, h - 20 - bh, bw, bh);
    });

    const x2 = cw + 22;
    ctx.fillStyle = "#1B2559"; ctx.fillText(`IC${pl.top} (merah) vs ${pl.eog_name} (abu)`, x2, 14);
    const drawZ = (arr, col) => {
      if (!arr.length) return;
      const mx = Math.max(2, ...arr.map(Math.abs));
      ctx.strokeStyle = col; ctx.lineWidth = 1.3; ctx.beginPath();
      arr.forEach((v, i) => {
        const x = x2 + (i / (arr.length - 1)) * cw;
        const y = h * 0.54 - (v / mx) * 55;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.stroke();
    };
    drawZ(pl.eog_z, "#9AA0AC");
    drawZ(pl.ic_z, "#C62828");

    const x3 = x2 + cw + 22;
    ctx.fillStyle = "#1B2559"; ctx.fillText("Frontal Sebelum vs Sesudah ICA", x3, 14);
    const mxS = Math.max(20, ...pl.pre_sig.map(Math.abs), ...pl.post_sig.map(Math.abs));
    const drawS = (arr, col, lw) => {
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
      arr.forEach((v, i) => {
        const x = x3 + (i / (arr.length - 1)) * cw;
        const y = h * 0.54 - (v / mxS) * 55;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.stroke();
    };
    drawS(pl.pre_sig, "#5B6472", 1.1);
    drawS(pl.post_sig, S.meta.warna[pl.kondisi] || "#2F7DE1", 1.5);
  }

  function drawAlur27(cv, s27) {
    const { ctx, w, h } = setupHiResCanvas(cv, 185);
    const split = w * 0.5;
    // Kiri: histogram ptp
    ctx.fillStyle = "#1B2559"; ctx.font = "700 10.5px Inter, sans-serif";
    ctx.fillText("Sebaran ptp (µV) & Ambang T", 12, 14);
    const files = Object.entries(s27.hist_files);
    const maxC = Math.max(1, ...files.flatMap(([, o]) => o.counts));
    const gw = split - 30, gh = h - 46;
    files.forEach(([jn, o]) => {
      const col = jn === "rest" ? "#7C5CD6" : (jn === "VID" ? "#E8912D" : "#2BA66B");
      ctx.fillStyle = col + "66";
      const bw = gw / o.counts.length;
      o.counts.forEach((c, i) => {
        const bh = (c / maxC) * gh;
        ctx.fillRect(14 + i * bw, 24 + gh - bh, Math.max(1, bw - 1), bh);
      });
      const tx = 14 + (o.ambang / 400) * gw;
      ctx.strokeStyle = col; ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(tx, 24); ctx.lineTo(tx, 24 + gh); ctx.stroke();
      ctx.setLineDash([]);
    });

    // Kanan: stacked bars nasib jendela
    const rx = split + 18, rw = w - rx - 16;
    ctx.fillStyle = "#1B2559"; ctx.fillText(`Nasib Jendela (N sama = ${s27.N_equal})`, rx, 14);
    const maxT = Math.max(10, ...s27.nasib.map((n) => n.bersih + n.amp + n.otot));
    s27.nasib.forEach((n, i) => {
      const bx = rx + i * (rw / 4) + 8;
      const bw = rw / 4 - 18;
      const h1 = (n.bersih / maxT) * gh, h2 = (n.amp / maxT) * gh, h3 = (n.otot / maxT) * gh;
      ctx.fillStyle = "#1E8E5A"; ctx.fillRect(bx, 24 + gh - h1, bw, h1);
      ctx.fillStyle = "#C62828"; ctx.fillRect(bx, 24 + gh - h1 - h2, bw, h2);
      ctx.fillStyle = "#E8912D"; ctx.fillRect(bx, 24 + gh - h1 - h2 - h3, bw, h3);
      ctx.fillStyle = "#1D2330"; ctx.font = "600 9.5px Inter, sans-serif";
      ctx.fillText(n.label.split(" ")[0], bx, h - 6);
    });
    const yN = 24 + gh - (s27.N_equal / maxT) * gh;
    ctx.strokeStyle = "#000"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(rx, yN); ctx.lineTo(w - 16, yN); ctx.stroke();
  }

  function drawAlur31(cv, pl) {
    const { ctx, w, h } = setupHiResCanvas(cv, 175);
    const split = w * 0.48;
    ctx.fillStyle = "#1B2559"; ctx.font = "700 10.5px Inter, sans-serif";
    ctx.fillText(`Satu Jendela 2 s · ${pl.ch} (× Hann)`, 12, 14);
    const maxX = Math.max(10, ...pl.x_dc.map(Math.abs));
    const drawW = (arr, col, lw) => {
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
      arr.forEach((v, i) => {
        const x = 12 + (i / (arr.length - 1)) * (split - 28);
        const y = h * 0.54 - (v / maxX) * 58;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.stroke();
    };
    drawW(pl.x_dc, "#9AA0AC", 1.1);
    drawW(pl.xw, "#7C5CD6", 1.7);

    const rx = split + 14, rw = w - rx - 14;
    ctx.fillStyle = "#1B2559"; ctx.fillText("Periodogram Jendela Ini (1–40 Hz)", rx, 14);
    const logs = pl.Pm.map((v) => Math.log10(Math.max(v, 1e-4)));
    const mn = Math.min(...logs), mx = Math.max(...logs);
    ctx.strokeStyle = "#7C5CD6"; ctx.lineWidth = 1.7; ctx.beginPath();
    logs.forEach((lv, i) => {
      const x = rx + ((pl.f[i] - 1) / 39) * rw;
      const y = h - 22 - ((lv - mn) / Math.max(1, mx - mn)) * (h - 44);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  function drawAlur32(cv, pl, sd) {
    const { ctx, w, h } = setupHiResCanvas(cv, 185);
    const split = w * 0.48;
    ctx.fillStyle = "#1B2559"; ctx.font = "700 10.5px Inter, sans-serif";
    ctx.fillText(`Welch · ${pl.ch} (${pl.windows.length} jendela → rata-rata)`, 12, 14);
    const allLogs = pl.windows.flat().map((v) => Math.log10(Math.max(v, 1e-4)));
    const mn = Math.min(...allLogs), mx = Math.max(...allLogs);
    const drawS = (arr, col, lw) => {
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
      arr.forEach((v, i) => {
        const x = 12 + ((pl.f[i] - 1) / 39) * (split - 28);
        const y = h - 22 - ((Math.log10(Math.max(v, 1e-4)) - mn) / Math.max(1, mx - mn)) * (h - 44);
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.stroke();
    };
    pl.windows.forEach((win) => drawS(win, "#C9D0DC", 0.7));
    drawS(pl.mean_ch, "#7C5CD6", 2.2);

    const rx = split + 14, rw = w - rx - 14;
    ctx.fillStyle = "#1B2559"; ctx.fillText(`PSD 4 Kondisi · ${sd.roi.split(" (")[0]}`, rx, 14);
    S.meta.kond.forEach((k) => {
      ctx.strokeStyle = S.meta.warna[k]; ctx.lineWidth = 1.8; ctx.beginPath();
      sd.spectra[k].p.forEach((v, i) => {
        const x = rx + ((sd.f[i] - 1) / 39) * rw;
        const y = h - 22 - ((Math.log10(Math.max(v, 1e-4)) - mn) / Math.max(1, mx - mn)) * (h - 44);
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.stroke();
    });
  }

  function drawAlur33(cv, sd) {
    const { ctx, w, h } = setupHiResCanvas(cv, 190);
    const split = w * 0.52;
    ctx.fillStyle = "#1B2559"; ctx.font = "700 10.5px Inter, sans-serif";
    ctx.fillText("Luas di Bawah Kurva = Daya Pita (Mata Tertutup)", 12, 14);
    const pEc = sd.spectra.EC.p, fArr = sd.f;
    const maxP = Math.max(1, ...pEc);
    const gw = split - 30, gh = h - 46;
    S.meta.pita.forEach(([_b, lo, hi, nm, col]) => {
      ctx.fillStyle = col + "AA";
      fArr.forEach((fv, i) => {
        if (fv >= lo && fv < hi) {
          const x = 14 + ((fv - 1) / 39) * gw;
          const bh = (pEc[i] / maxP) * gh;
          ctx.fillRect(x, 24 + gh - bh, Math.max(2, gw / 78), bh);
        }
      });
    });

    const rx = split + 16, rw = w - rx - 16;
    ctx.fillStyle = "#1B2559"; ctx.fillText("Daya Relatif (%) per Kondisi", rx, 14);
    S.meta.kond.forEach((k, idx) => {
      const bx = rx + idx * (rw / 4) + 8, bw = rw / 4 - 16;
      let yCur = 24 + gh;
      S.meta.pita.forEach(([b, _lo, _hi, _nm, col]) => {
        const pct = sd.spectra[k].bands[b].rel;
        const bh = (pct / 100) * gh;
        ctx.fillStyle = col;
        ctx.fillRect(bx, yCur - bh, bw, bh);
        yCur -= bh;
      });
      ctx.fillStyle = "#1D2330"; ctx.font = "600 9.5px Inter, sans-serif";
      ctx.fillText(S.meta.singkat[k], bx + 2, h - 6);
    });
  }

  function drawAlur34(cv, sd) {
    drawTBRBars(cv, sd);
  }

  function drawTBRBars(cv, sd) {
    const { ctx, w, h } = setupHiResCanvas(cv, 170);
    const padL = 40, gw = w - 60, gh = h - 54;
    const vals = S.meta.kond.map((k) => sd.spectra[k].TBR);
    const maxV = Math.max(1, ...vals) * 1.25;
    ctx.fillStyle = "#1B2559"; ctx.font = "700 11px Inter, sans-serif";
    ctx.fillText(`TBR (Theta / Beta) · ${sd.roi.split(" (")[0]}`, padL, 16);
    vals.forEach((v, i) => {
      const k = S.meta.kond[i];
      const bx = padL + i * (gw / 4) + 14, bw = gw / 4 - 28;
      const bh = (v / maxV) * gh;
      ctx.fillStyle = S.meta.warna[k];
      ctx.fillRect(bx, 28 + gh - bh, bw, bh);
      ctx.fillStyle = "#1B2559"; ctx.font = "800 11px Inter, sans-serif"; ctx.textAlign = "center";
      ctx.fillText(ang(v, 2), bx + bw / 2, 22 + gh - bh);
      ctx.fillStyle = "#1D2330"; ctx.font = "700 10.5px Inter, sans-serif";
      ctx.fillText(S.meta.singkat[k], bx + bw / 2, h - 8);
    });
    ctx.textAlign = "left";
  }

  function drawAlur35(cv, pl) {
    const { ctx, w, h } = setupHiResCanvas(cv, 175);
    const split = w * 0.56;
    ctx.fillStyle = "#1B2559"; ctx.font = "700 10.5px Inter, sans-serif";
    ctx.fillText(`Spektrum Log–Log & Tren 1/f (Puncak Alfa = ${ang(pl.puncak_alfa, 1)} Hz)`, 12, 14);
    const logs = [...pl.p_ec, ...pl.fit_1f].map((v) => Math.log10(Math.max(v, 1e-4)));
    const mn = Math.min(...logs), mx = Math.max(...logs);
    const xOf = (f) => 14 + (Math.log10(f) / Math.log10(40)) * (split - 30);
    const yOf = (v) => h - 22 - ((Math.log10(Math.max(v, 1e-4)) - mn) / Math.max(1, mx - mn)) * (h - 46);
    ctx.fillStyle = "rgba(127, 200, 169, 0.2)";
    ctx.fillRect(xOf(7), 22, xOf(13) - xOf(7), h - 44);
    ctx.strokeStyle = "#1D2330"; ctx.setLineDash([4, 3]); ctx.beginPath();
    pl.f.forEach((fv, i) => i === 0 ? ctx.moveTo(xOf(fv), yOf(pl.fit_1f[i])) : ctx.lineTo(xOf(fv), yOf(pl.fit_1f[i])));
    ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = "#7C5CD6";
    pl.f.forEach((fv, i) => { ctx.beginPath(); ctx.arc(xOf(fv), yOf(pl.p_ec[i]), 2.5, 0, Math.PI * 2); ctx.fill(); });

    const rx = split + 20, gh = h - 50;
    ctx.fillStyle = "#1B2559"; ctx.fillText("Alfa Oksipital (Efek Berger)", rx, 14);
    const mxA = Math.max(1, pl.alfa_ec, pl.alfa_eo) * 1.15;
    const h1 = (pl.alfa_ec / mxA) * gh, h2 = (pl.alfa_eo / mxA) * gh;
    ctx.fillStyle = "#7C5CD6"; ctx.fillRect(rx + 12, 26 + gh - h1, 46, h1);
    ctx.fillStyle = "#2F7DE1"; ctx.fillRect(rx + 78, 26 + gh - h2, 46, h2);
    ctx.fillStyle = "#1D2330"; ctx.font = "700 10px Inter, sans-serif";
    ctx.fillText("Tutup", rx + 18, h - 6); ctx.fillText("Buka", rx + 86, h - 6);
    ctx.fillStyle = "#1E8E5A"; ctx.fillText(`▼ ${ang(pl.drop_pct, 0)}%`, rx + 135, h * 0.55);
  }

  function drawGroupBoxplot(cv, G) {
    const { ctx, w, h } = setupHiResCanvas(cv, 320);
    const padL = 48, padR = 20, padT = 36, padB = 34;
    const gw = w - padL - padR, gh = h - padT - padB;
    const allV = G.subjects.flatMap((s) => s.vals);
    const minV = Math.min(...allV), maxV = Math.max(...allV);
    const span = Math.max(0.1, maxV - minV);
    const yLo = minV - span * 0.08, yHi = maxV + span * 0.25;
    const xOf = (j) => padL + ((j + 0.5) / 4) * gw;
    const yOf = (v) => padT + gh - ((v - yLo) / (yHi - yLo)) * gh;

    // Grid
    ctx.strokeStyle = "#ECEFF6"; ctx.lineWidth = 1;
    for (let t = 0; t <= 4; t++) {
      const val = yLo + (t / 4) * (yHi - yLo);
      const py = yOf(val);
      ctx.beginPath(); ctx.moveTo(padL, py); ctx.lineTo(padL + gw, py); ctx.stroke();
      ctx.fillStyle = "#5B6472"; ctx.font = "600 10px Inter, sans-serif";
      ctx.fillText(ang(val, 2), 4, py + 3);
    }

    // Spaghetti lines per child
    ctx.strokeStyle = "rgba(160, 166, 178, 0.45)"; ctx.lineWidth = 0.9;
    G.subjects.forEach((s) => {
      ctx.beginPath();
      s.vals.forEach((v, j) => j === 0 ? ctx.moveTo(xOf(j), yOf(v)) : ctx.lineTo(xOf(j), yOf(v)));
      ctx.stroke();
    });

    // Boxes & points
    G.desc.forEach((d, j) => {
      const cx = xOf(j), col = S.meta.warna[d.k], bw = 46;
      const yQ1 = yOf(d.q1), yQ3 = yOf(d.q3), yMed = yOf(d.median);
      ctx.strokeStyle = col; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(cx, yOf(d.min)); ctx.lineTo(cx, yOf(d.max)); ctx.stroke();
      ctx.fillStyle = col + "44"; ctx.fillRect(cx - bw / 2, yQ3, bw, yQ1 - yQ3);
      ctx.strokeRect(cx - bw / 2, yQ3, bw, yQ1 - yQ3);
      ctx.strokeStyle = "#111"; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(cx - bw / 2, yMed); ctx.lineTo(cx + bw / 2, yMed); ctx.stroke();

      ctx.fillStyle = col;
      G.subjects.forEach((s, si) => {
        const jx = cx + (((si * 17) % 13) - 6) * 1.8;
        ctx.beginPath(); ctx.arc(jx, yOf(s.vals[j]), 2.8, 0, Math.PI * 2); ctx.fill();
      });

      ctx.fillStyle = "#1D2330"; ctx.font = "700 11.5px Inter, sans-serif"; ctx.textAlign = "center";
      ctx.fillText(d.label, cx, h - 10);
    });

    // Significance brackets
    let bIdx = 0;
    G.wilcoxon.filter((x) => x.sig).forEach((x) => {
      const ia = S.meta.kond.indexOf(x.a), ib = S.meta.kond.indexOf(x.b);
      const yB = padT + 14 + bIdx * 16; bIdx++;
      const xA = xOf(ia), xB = xOf(ib);
      ctx.strokeStyle = "#1D2330"; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(xA, yB + 5); ctx.lineTo(xA, yB); ctx.lineTo(xB, yB); ctx.lineTo(xB, yB + 5); ctx.stroke();
      ctx.fillStyle = "#1D2330"; ctx.font = "800 12px Inter, sans-serif";
      ctx.fillText(x.p_bonf < 0.001 ? "***" : x.p_bonf < 0.01 ? "**" : "*", (xA + xB) / 2, yB - 2);
    });
    ctx.textAlign = "left";
  }

  function drawAlur43(cv, G) {
    const { ctx, w, h } = setupHiResCanvas(cv, 180);
    const split = w * 0.45;
    ctx.fillStyle = "#1B2559"; ctx.font = "700 10.5px Inter, sans-serif";
    ctx.fillText(`Peringkat dalam Setiap Anak (${G.n} anak)`, 12, 14);
    const rowH = Math.max(3, (h - 42) / G.subjects.length);
    const cw = (split - 34) / 4;
    G.subjects.forEach((s, r) => {
      s.ranks.forEach((rk, c) => {
        const alpha = (rk / 4).toFixed(2);
        ctx.fillStyle = `rgba(124, 92, 214, ${alpha})`;
        ctx.fillRect(14 + c * cw, 22 + r * rowH, cw - 1, Math.ceil(rowH));
      });
    });

    const rx = split + 16, rw = w - rx - 16, gh = h - 48;
    ctx.fillStyle = "#1B2559"; ctx.fillText(`Distribusi χ² (df=3) · χ² data = ${ang(G.friedman.chi, 2)}`, rx, 14);
    const xs = G.friedman.chi_curve_x, ys = G.friedman.chi_curve_y;
    const mxX = xs[xs.length - 1], mxY = Math.max(0.1, ...ys);
    ctx.strokeStyle = "#1B2559"; ctx.lineWidth = 1.8; ctx.beginPath();
    xs.forEach((x, i) => {
      const px = rx + (x / mxX) * rw, py = 24 + gh - (ys[i] / mxY) * gh;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    });
    ctx.stroke();
    const xChi = rx + Math.min(1, G.friedman.chi / mxX) * rw;
    ctx.strokeStyle = "#C62828"; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(xChi, 24); ctx.lineTo(xChi, 24 + gh); ctx.stroke();
  }

  function drawAlur45(cv, G) {
    const { ctx, w, h } = setupHiResCanvas(cv, 180);
    const split = w * 0.54, gh = h - 48;
    ctx.fillStyle = "#1B2559"; ctx.font = "700 10.5px Inter, sans-serif";
    ctx.fillText("Selisih per Anak (garis hitam = median)", 12, 14);
    const diffsAll = G.wilcoxon.flatMap((w_) => w_.diffs);
    const mx = Math.max(0.1, ...diffsAll.map(Math.abs));
    const y0 = 24 + gh / 2;
    ctx.strokeStyle = "#C62828"; ctx.beginPath(); ctx.moveTo(12, y0); ctx.lineTo(split - 16, y0); ctx.stroke();
    G.wilcoxon.forEach((w_, i) => {
      const cx = 12 + ((i + 0.5) / 6) * (split - 28);
      ctx.fillStyle = S.meta.warna[w_.b];
      w_.diffs.forEach((d, di) => {
        ctx.beginPath(); ctx.arc(cx + ((di % 5) - 2) * 2.5, y0 - (d / mx) * (gh / 2.2), 2.3, 0, Math.PI * 2); ctx.fill();
      });
      const ym = y0 - (w_.med_d / mx) * (gh / 2.2);
      ctx.strokeStyle = "#111"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - 10, ym); ctx.lineTo(cx + 10, ym); ctx.stroke();
    });

    const rx = split + 14, rw = w - rx - 14;
    ctx.fillStyle = "#1B2559"; ctx.fillText("Kebermaknaan −log10(p) & Efek r", rx, 14);
    const vals = G.wilcoxon.map((w_) => -Math.log10(Math.max(w_.p, 1e-12)));
    const ab = -Math.log10(0.05 / 6);
    const mxL = Math.max(ab * 1.2, ...vals);
    G.wilcoxon.forEach((w_, i) => {
      const bx = rx + i * (rw / 6) + 4, bw = rw / 6 - 8;
      const bh = (vals[i] / mxL) * gh;
      ctx.fillStyle = w_.sig ? "#1E8E5A" : "#B8BEC9";
      ctx.fillRect(bx, 24 + gh - bh, bw, bh);
      ctx.fillStyle = "#1D2330"; ctx.font = "600 9px Inter, sans-serif";
      ctx.fillText(`r=${w_.r_s}`, bx, 20 + gh - bh);
    });
    const yAb = 24 + gh - (ab / mxL) * gh;
    ctx.strokeStyle = "#C62828"; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(rx, yAb); ctx.lineTo(rx + rw, yAb); ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawAlur52(cv, rm) {
    const { ctx, w, h } = setupHiResCanvas(cv, 175);
    const split = w * 0.5, gh = h - 48;
    ctx.fillStyle = "#1B2559"; ctx.font = "700 10.5px Inter, sans-serif";
    ctx.fillText("Pita Gelombang · Semua Kanal (Median %)", 12, 14);
    const lines = Object.values(rm.rm2_lines || {});
    const mxY = Math.max(30, ...lines.flatMap((l) => l.vals));
    lines.forEach((l) => {
      ctx.strokeStyle = l.color; ctx.lineWidth = 2.2; ctx.beginPath();
      l.vals.forEach((v, j) => {
        const x = 18 + (j / 3) * (split - 42), y = 24 + gh - (v / mxY) * gh;
        j === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.stroke();
    });

    const rx = split + 18, rw = w - rx - 18;
    ctx.fillStyle = "#1B2559"; ctx.fillText("TBR Frontal · Median (IQR)", rx, 14);
    const bars = rm.rm1_bars || [];
    const mxB = Math.max(1, ...bars.map((b) => b.q3)) * 1.15;
    bars.forEach((b, j) => {
      const bx = rx + j * (rw / 4) + 8, bw = rw / 4 - 16;
      const bh = (b.med / mxB) * gh;
      ctx.fillStyle = S.meta.warna[b.k];
      ctx.fillRect(bx, 24 + gh - bh, bw, bh);
      ctx.fillStyle = "#111"; ctx.lineWidth = 1.4;
      const y1 = 24 + gh - (b.q1 / mxB) * gh, y3 = 24 + gh - (b.q3 / mxB) * gh;
      ctx.beginPath(); ctx.moveTo(bx + bw / 2, y1); ctx.lineTo(bx + bw / 2, y3); ctx.stroke();
      ctx.fillStyle = "#1D2330"; ctx.font = "600 9.5px Inter, sans-serif";
      ctx.fillText(S.meta.singkat[b.k], bx + 2, h - 6);
    });
  }

  // ==================== BOOTSTRAP ====================
  async function boot() {
    try {
      S.meta = await api("/api/meta");
      $("#hdr-sub").textContent = `${S.meta.kelompok} · Pengolahan Sinyal Biomedik`;
      $("#sb-footer").innerHTML = `${esc(S.meta.kelompok)}<br/>${esc(S.meta.matkul)}`;

      $$("#sidebar-nav .nav-item").forEach((b) => {
        b.addEventListener("click", () => openPage(b.dataset.page));
      });
      $("#btn-quick-demo")?.addEventListener("click", async () => {
        openPage("anak");
        await loadDemoSubject();
        // Muat juga contoh grup agar Alur Analisis lengkap 1.1-5.4
        const r = await api("/api/load-demo-group", { method: "POST", body: "{}" });
        if (r.ok) {
          await refreshGroupStats();
        }
      });

      renderBeranda();
      $("#page-beranda")?.insertAdjacentHTML("beforeend", `<div class="card"><h2 class="card-title">Subband EEG dan bagian otak</h2><div class="sub-label">Subband (pita gelombang)</div>${tabelPitaHtml()}${otakHtml()}</div>`);
      renderAnak();
      renderGrup();
      updateSidebarState();

      if (S.staticMode) {
        setStatus("Memuat hasil olahan contoh sub-NDARZT957CWG …", "busy");
        try {
          const demoBundle = await fetch("./data/demo.json").then((r) => r.json());
          S.alurDemoData = demoBundle.by_roi?.[S.meta.roi[0]] || null;
          const hasReal = (S.meta.state?.subjects || []).some((s) => s.sid === "sub-NDARZT957CWG");
          if (hasReal) {
            S.subjectData = await api(`./api/subject-view?roi=${encodeURIComponent(S.meta.roi[0])}`);
            S.realData = S.subjectData?.demo ? null : S.subjectData;
          } else {
            await loadDemoSubject();
          }
          if (S.subjectData) renderSubjectCharts();
          updateSidebarState();
          await loadSimGroup();
          setStatus("Contoh sub-NDARZT957CWG siap. Statistik kelompok memerlukan data peserta nyata.", "ok");
        } catch (err) {
          setStatus("Siap dalam Mode Web Online.", "ok");
        }
      } else {
        setStatus("Siap. Silakan pilih menu atau tekan Muat Data Simulasi Belajar untuk langsung mencoba.", "ok");
      }
    } catch (e) {
      setStatus("Gagal memuat aplikasi: " + e.message, "err");
    }
  }

  window.addEventListener("DOMContentLoaded", boot);
})();
