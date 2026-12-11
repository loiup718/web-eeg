/**
 * rumus.js — Kartu "Rumus dan alasan memakainya" + contoh hitung.
 * Angka tahap 2–3 berasal dari data simulasi belajar (data/demo.json).
 * Angka tahap 4 dihitung langsung dari data kelompok yang sedang dimuat.
 */
(function () {
  // ---------- pembantu MathML ----------
  const row = (...x) => `<mrow>${x.join("")}</mrow>`;
  const i = (t) => `<mi>${t}</mi>`;
  const n = (t) => `<mn>${t}</mn>`;
  const o = (t) => `<mo>${t}</mo>`;
  const tx = (t) => `<mtext>${t}</mtext>`;
  const sub = (a, b) => `<msub>${a}${b}</msub>`;
  const sup = (a, b) => `<msup>${a}${b}</msup>`;
  const frac = (a, b) => `<mfrac>${a}${b}</mfrac>`;
  const sqrt = (a) => `<msqrt>${a}</msqrt>`;
  const sum = (lo, hi) => (hi ? `<munderover><mo>∑</mo>${lo}${hi}</munderover>` : `<munder><mo>∑</mo>${lo}</munder>`);
  const eq = (...x) => `<math display="block">${row(...x)}</math>`;
  const par = (...x) => row(o("("), ...x, o(")"));
  const m = (x) => `<math>${x}</math>`;

  const ang = (v, d = 2) => (Number.isFinite(Number(v)) ? Number(v).toFixed(d).replace(".", ",") : "–");

  // eqs: [mathml], sym: [[mathml, arti, satuan]], why: string, ex: [[judul, hitungan]], hasil: string
  const R = {
    "2.1": () => ({
      eqs: [
        eq(sub(i("t"), n("0")), o("="), sub(i("t"), tx("instruksi")), o("+"), n("1"), tx("&nbsp;s")),
        eq(sub(i("t"), n("1")), o("="), i("min"), par(sub(i("t"), tx("penanda berikutnya")), o(","), sub(i("t"), n("0")), o("+"), sub(i("D"), tx("maks")), o(","), sub(i("t"), tx("akhir")))),
      ],
      sym: [[sub(i("t"), n("0")), "Awal potongan yang dipakai", "detik"], [sub(i("t"), n("1")), "Akhir potongan", "detik"], [sub(i("D"), tx("maks")), "Durasi paling panjang satu potongan (mata tertutup 40 s)", "detik"]],
      why: "Satu detik setelah instruksi dibuang karena anak masih membuka/menutup mata dan bergerak, sehingga sinyalnya belum mewakili kondisi.",
      ex: [["Awal potongan", "t₀ = 18 + 1 = 19 s"], ["Akhir potongan", "t₁ = min(39 ; 19 + 40 ; 190) = 39 s"], ["Durasi", "39 − 19 = 20 s"], ["Jumlah sampel (500 Hz)", "20 × 500 = 10.000 sampel (ke-9.500 sampai 19.500)"]],
      hasil: "Blok mata tertutup pertama dipakai dari detik 19 sampai 39.",
    }),
    "2.2": () => ({
      eqs: [
        eq(sub(i("L"), i("c")), o("="), sub(i("log"), n("10")), par(tx("rata-rata"), sup(sub(i("x"), tx("65–115")), n("2")))),
        eq(sub(i("z"), i("c")), o("="), frac(row(sub(i("L"), i("c")), o("−"), tx("median"), par(sub(i("L"), i("c")))), row(n("1,4826"), o("×"), sub(tx("MAD"), i("c"))))),
      ],
      sym: [[sub(i("x"), tx("65–115")), "Sinyal setelah disaring 65–115 Hz (daerah frekuensi otot)", "µV"], [sub(i("L"), i("c")), "Energi otot di kanal c (skala log)", "—"], [tx("MAD"), "Median simpangan mutlak dari median", "—"], [sub(i("z"), i("c")), "Seberapa tidak biasa nilainya; di atas 4 dianggap tegang", "—"]],
      why: "Otot menghasilkan frekuensi tinggi. Median dan MAD dipakai karena tidak mudah terpengaruh lonjakan, beda dengan rata-rata dan simpangan baku.",
      ex: [["Selisih dari median", "−0,820 − (−1,650) = 0,830"], ["Pembagi", "1,4826 × 0,110 = 0,163"], ["Skor z", "0,830 / 0,163 = 5,09 → lebih dari 4, kanal tegang"], ["Porsi kanal tegang", "21 / 90 = 23,3% (rata-rata 0,25 s = 22,1% ≥ 10%)"]],
      hasil: "Waktu t = 14,80 s ditandai sebagai noise otot.",
    }),
    "2.3": () => ({
      eqs: [
        eq(i("y"), o("["), i("n"), o("]"), o("="), sum(row(i("k"), o("="), n("0")), row(i("M"), o("−"), n("1"))), i("h"), o("["), i("k"), o("]"), o("·"), i("x"), o("["), i("n"), o("−"), i("k"), o("]")),
        eq(i("M"), o("≈"), frac(n("3,3"), sub(tx("Δf"), tx("transisi"))), o("×"), sub(i("f"), i("s"))),
      ],
      sym: [[i("x"), "Sinyal sebelum disaring", "µV"], [i("y"), "Sinyal sesudah disaring", "µV"], [i("h"), "Koefisien filter band-pass 1–40 Hz", "—"], [i("M"), "Jumlah koefisien filter", "titik"], [sub(i("f"), i("s")), "Frekuensi sampling", "Hz"]],
      why: "Di bawah 1 Hz isinya drift (garis dasar naik-turun), di atas 40 Hz isinya otot dan listrik 60 Hz. Keduanya bukan yang dipelajari.",
      ex: [["Panjang filter", "3,3 / 1 × 500 = 1.650 → dibulatkan ganjil 1.651"], ["Daya < 1 Hz", "194,42 → 3,238 µV² (turun 98,3%)"], ["Daya > 40 Hz", "28,593 → 0,626 µV² (turun 97,8%)"], ["Daya 1–40 Hz", "44,58 → 44,51 µV² (tetap)"]],
      hasil: "Noise hilang, gelombang otak 1–40 Hz tetap utuh.",
    }),
    "2.4": () => ({
      eqs: [
        eq(i("z"), o("="), frac(row(sub(i("log"), n("10")), tx("SD"), o("−"), tx("median")), row(n("1,4826"), o("×"), tx("MAD")))),
        eq(tx("buruk jika&nbsp;"), tx("SD"), o("&lt;"), n("0,5"), tx("&nbsp;µV, atau&nbsp;"), i("r"), o("&lt;"), n("0,4"), tx(", atau&nbsp;"), o("("), o("|"), i("z"), o("|"), o("&gt;"), n("3"), tx("&nbsp;dan&nbsp;"), i("r"), o("&lt;"), n("0,7"), o(")")),
      ],
      sym: [[tx("SD"), "Simpangan baku sinyal satu kanal", "µV"], [i("r"), "Korelasi kanal dengan tetangganya", "−1 s.d. 1"], [i("z"), "Seberapa jauh kanal ini dari kanal pada umumnya", "—"]],
      why: "Elektroda lepas tampak hampir datar atau tidak mirip tetangganya. Nilainya diganti perkiraan dari kanal sekitar (interpolasi).",
      ex: [["E31 (normal)", "z = (1,059 − 1,061) / 0,134 = −0,01 ; r = 0,931 → dipakai"], ["E55: ubah ke log", "log₁₀(0,22) = −0,658"], ["E55: skor z", "(−0,658 − 1,061) / 0,134 = −12,85"], ["Keputusan", "SD 0,22 < 0,5 → BURUK"]],
      hasil: "Kanal E55 diinterpolasi dari tetangganya.",
    }),
    "2.5": () => ({
      eqs: [
        eq(sup(sub(i("V"), i("c")), o("′")), o("("), i("t"), o(")"), o("="), sub(i("V"), i("c")), o("("), i("t"), o(")"), o("−"), frac(n("1"), i("C")), sum(row(i("j"), o("="), n("1")), i("C")), sub(i("V"), i("j")), o("("), i("t"), o(")")),
        eq(sub(i("N"), tx("baru")), o("="), sub(i("N"), tx("lama")), o("×"), frac(n("250"), n("500"))),
      ],
      sym: [[sub(i("V"), i("c")), "Tegangan kanal c sebelum referensi ulang", "µV"], [sup(sub(i("V"), i("c")), o("′")), "Tegangan sesudah referensi rata-rata", "µV"], [i("C"), "Jumlah kanal", "kanal"], [i("N"), "Jumlah sampel", "titik"]],
      why: "Tegangan selalu diukur relatif terhadap sesuatu; rata-rata semua kanal dipakai sebagai acuan netral. Turun ke 250 Hz masih cukup karena batas Nyquist 125 Hz di atas 40 Hz.",
      ex: [["Rata-rata semua kanal", "429,7 / 91 = 4,72 µV"], ["Kanal E11", "7,30 − 4,72 = 2,57 µV"], ["Kanal E24", "6,51 − 4,72 = 1,79 µV"], ["Resample", "95.000 × 250 / 500 = 47.500 sampel"]],
      hasil: "Semua kanal punya acuan yang sama dan data jadi setengah ukuran.",
    }),
    "2.6": () => ({
      eqs: [
        eq(i("s"), o("("), i("t"), o(")"), o("="), i("W"), o("·"), i("x"), o("("), i("t"), o(")")),
        eq(sub(i("z"), i("i")), o("="), frac(row(sub(i("r"), i("i")), o("−"), tx("rata-rata"), par(i("r"))), tx("SD(r)"))),
      ],
      sym: [[i("x"), "Sinyal semua kanal", "µV"], [i("W"), "Matriks pemisah hasil ICA", "—"], [i("s"), "Komponen sumber yang sudah terpisah", "—"], [sub(i("r"), i("i")), "Kemiripan komponen ke-i dengan sinyal mata (EOG)", "0 s.d. 1"]],
      why: "Kedipan jauh lebih besar daripada gelombang otak dan frekuensinya tumpang tindih, jadi tidak bisa dibuang dengan filter. ICA memisahkannya sebagai komponen sendiri.",
      ex: [["IC0", "z = (0,910 − 0,191) / 0,198 = 3,64 → dibuang"], ["IC4", "z = (0,560 − 0,191) / 0,198 = 1,87 → dibuang (r ≥ 0,5)"], ["IC8", "z = (0,218 − 0,191) / 0,198 = 0,13 → dipertahankan"], ["Dampak daya delta frontal", "(162,87 − 11,87) / 162,87 = turun 92,7%"]],
      hasil: "Komponen kedipan dibuang, gelombang otak dipertahankan.",
    }),
    "2.7": () => ({
      eqs: [
        eq(i("J"), o("="), o("⌊"), frac(row(i("N"), o("−"), i("L")), i("D")), o("⌋"), o("+"), n("1")),
        eq(i("T"), o("="), i("min"), par(n("200"), o(";"), tx("median(ptp)"), o("+"), n("5"), o("×"), n("1,4826"), o("×"), tx("MAD"))),
      ],
      sym: [[i("N"), "Jumlah sampel satu blok", "titik"], [i("L"), "Panjang jendela (2 s × 250 Hz = 500)", "titik"], [i("D"), "Jarak geser (tumpang tindih 50% = 250)", "titik"], [tx("ptp"), "Puncak ke puncak: nilai tertinggi dikurangi terendah", "µV"], [i("T"), "Ambang tolak jendela", "µV"]],
      why: "Jendela 2 detik cukup pendek untuk membuang bagian kotor saja, dan cukup panjang untuk memberi resolusi frekuensi 0,5 Hz.",
      ex: [["Jumlah jendela", "⌊(5000 − 500) / 250⌋ + 1 = 19"], ["Batas statistik", "75,7 + 5 × 1,4826 × 12,4 = 167,3 µV"], ["Ambang", "T = min(200 ; 167,3) = 167,3 µV"], ["Mata tertutup", "99 − 3 (amplitudo) − 3 (otot) = 93 jendela bersih"]],
      hasil: "Hanya jendela bersih yang dipakai di Tahap 3.",
    }),
    "3.1": () => ({
      eqs: [
        eq(i("X"), o("["), i("k"), o("]"), o("="), sum(row(i("n"), o("="), n("0")), row(i("N"), o("−"), n("1"))), i("x"), o("["), i("n"), o("]"), o("·"), i("w"), o("["), i("n"), o("]"), o("·"), sup(i("e"), row(o("−"), i("j"), n("2"), i("π"), i("k"), i("n"), o("/"), i("N")))),
        eq(sub(i("f"), i("k")), o("="), i("k"), o("·"), frac(sub(i("f"), i("s")), i("N")), o(","), tx("&nbsp;&nbsp;"), i("P"), o("["), i("k"), o("]"), o("="), frac(row(n("2"), sup(row(o("|"), i("X"), o("["), i("k"), o("]"), o("|")), n("2"))), row(sub(i("f"), i("s")), o("·"), sum(i("n")), sup(i("w"), n("2")), o("["), i("n"), o("]")))),
      ],
      sym: [[row(i("X"), o("["), i("k"), o("]")), "Komponen frekuensi ke-k (bilangan kompleks)", "—"], [row(i("x"), o("["), i("n"), o("]")), "Sinyal pada sampel ke-n (rata-ratanya sudah dikurangi)", "µV"], [row(i("w"), o("["), i("n"), o("]")), "Jendela Hann, meredam tepi potongan agar spektrum tidak bocor", "—"], [i("N"), "Panjang FFT", "titik"], [i("k"), "Indeks frekuensi", "—"], [row(i("P"), o("["), i("k"), o("]")), "Kerapatan daya pada frekuensi ke-k", "µV²/Hz"]],
      why: "Sinyal waktu sulit dibandingkan langsung. FFT menunjukkan berapa banyak daya di tiap frekuensi.",
      ex: [["Pilih frekuensi", "f = 20 × 250 / 500 = 10 Hz (alfa)"], ["Hasil jumlahan", "X[20] = 272,26 + j328,99"], ["Kuadrat besarnya", "272,26² + 328,99² = 182.358"], ["Daya", "P = 2 × 182.358 / (250 × 187,5) = 7,781 µV²/Hz"]],
      hasil: "Satu jendela kanal E11 punya daya 7,781 µV²/Hz di 10 Hz.",
    }),
    "3.2": () => ({
      eqs: [
        eq(sub(i("P̄"), i("c")), o("("), i("f"), o(")"), o("="), frac(n("1"), i("N")), sum(row(i("i"), o("="), n("1")), i("N")), sub(i("P"), row(i("i"), o(","), i("c"))), o("("), i("f"), o(")")),
        eq(i("p"), o("("), i("f"), o(")"), o("="), frac(row(sub(i("P̄"), tx("Fz")), o("+"), sub(i("P̄"), tx("F3")), o("+"), sub(i("P̄"), tx("F4"))), n("3"))),
      ],
      sym: [[sub(i("P"), row(i("i"), o(","), i("c"))), "Daya jendela ke-i di kanal c", "µV²/Hz"], [i("N"), "Jumlah jendela bersih", "jendela"], [row(i("p"), o("("), i("f"), o(")")), "Spektrum daerah frontal", "µV²/Hz"]],
      why: "Satu jendela masih sangat berisik. Merata-ratakan banyak jendela (metode Welch) membuat spektrum lebih stabil.",
      ex: [["Rata-rata kanal E11", "354,39 / 65 = 5,452 µV²/Hz"], ["Tiga kanal frontal", "(5,452 + 5,810 + 5,699) / 3"], ["Hasil", "p(10 Hz) = 5,654 µV²/Hz"]],
      hasil: "Satu spektrum untuk daerah frontal.",
    }),
    "3.3": () => ({
      eqs: [eq(sub(i("P"), tx("pita")), o("="), sum(row(i("f"), o("∈"), tx("pita"))), i("p"), o("("), i("f"), o(")"), o("·"), tx("Δf"), o(","), tx("&nbsp;&nbsp;"), tx("%"), o("="), frac(sub(i("P"), tx("pita")), sub(i("P"), tx("total"))), o("×"), n("100"))],
      sym: [[sub(i("P"), tx("pita")), "Daya absolut satu pita", "µV²"], [sub(i("P"), tx("total")), "Daya total 1–40 Hz", "µV²"], [tx("Δf"), "Jarak antarfrekuensi", "0,5 Hz"]],
      why: "Daya absolut dipengaruhi tebal tengkorak dan kontak elektroda. Persentase (daya relatif) lebih adil untuk membandingkan.",
      ex: [["Jumlah 8 titik theta (4–7,5 Hz)", "Σ = 68,257"], ["Daya theta", "68,257 × 0,5 = 34,128 µV²"], ["Daya total", "156,616 × 0,5 = 78,308 µV²"], ["Theta relatif", "34,128 / 78,308 × 100 = 43,6%"]],
      hasil: "Saat mata tertutup, theta mengisi 43,6% daya frontal.",
    }),
    "3.4": () => ({
      eqs: [
        eq(tx("TBR"), o("="), frac(sub(i("P"), tx("theta")), sub(i("P"), tx("beta")))),
        eq(tx("Perubahan"), o("="), frac(row(sub(tx("TBR"), tx("kondisi")), o("−"), sub(tx("TBR"), tx("tutup"))), sub(tx("TBR"), tx("tutup"))), o("×"), n("100"), tx("%")),
      ],
      sym: [[sub(i("P"), tx("theta")), "Daya pita 4–8 Hz", "µV²"], [sub(i("P"), tx("beta")), "Daya pita 13–30 Hz", "µV²"], [tx("TBR"), "Rasio theta terhadap beta", "tanpa satuan"]],
      why: "Satu angka yang meringkas apakah otak lebih didominasi gelombang lambat (theta) atau cepat (beta). Bukan alat diagnosis.",
      ex: [["Mata tertutup (acuan)", "34,128 / 8,725 = 3,912"], ["Tugas kognitif", "19,931 / 21,224 = 0,939"], ["Perubahan", "(0,939 − 3,912) / 3,912 × 100 = −76,0%"]],
      hasil: "TBR turun saat tugas kognitif: beta lebih dominan (lebih siaga).",
    }),
    "3.5": () => ({
      eqs: [
        eq(sub(i("log"), n("10")), i("p"), o("("), i("f"), o(")"), o("≈"), i("a"), sub(i("log"), n("10")), i("f"), o("+"), i("b")),
        eq(tx("Penurunan alfa"), o("="), frac(row(sub(i("α"), tx("tutup")), o("−"), sub(i("α"), tx("buka"))), sub(i("α"), tx("tutup"))), o("×"), n("100"), tx("%")),
      ],
      sym: [[i("a"), "Kemiringan garis tren 1/f", "—"], [i("b"), "Titik potong garis tren", "—"], [i("α"), "Daya alfa 8–13 Hz di oksipital (O1, Oz, O2)", "µV²"]],
      why: "Puncak alfa dicari di atas tren 1/f. Alfa yang turun saat mata dibuka (efek Berger) menandakan rekaman masuk akal.",
      ex: [["Garis tren", "a = −1,657 ; b = 1,634"], ["Puncak", "selisih terbesar 0,775 di 10,0 Hz"], ["Penurunan alfa", "(241,264 − 42,637) / 241,264 × 100 = 82,3%"]],
      hasil: "Penurunan lebih dari 20%: efek Berger muncul.",
    }),
  };

  // ---------- Tahap 4: angka dari data kelompok ----------
  const quantEx = (gd) => {
    const j = 0;
    const d = gd.desc[j];
    const vals = gd.subjects.map((s) => s.vals[j]).sort((a, b) => a - b);
    const pos = (q) => (vals.length - 1) * q + 1;
    return [
      ["Urutkan data", `${vals.length} anak, kondisi ${d.label}: ${ang(vals[0], 3)} … ${ang(vals[vals.length - 1], 3)}`],
      ["Posisi Q1, median, Q3", `data ke-${ang(pos(0.25), 1)}, ke-${ang(pos(0.5), 1)}, ke-${ang(pos(0.75), 1)}`],
      ["Nilainya", `Q1 = ${ang(d.q1, 3)} ; median = ${ang(d.median, 3)} ; Q3 = ${ang(d.q3, 3)}`],
      ["IQR", `${ang(d.q3, 3)} − ${ang(d.q1, 3)} = ${ang(d.iqr, 3)}`],
    ];
  };
  const nilaiP = (p) => (p < 0.001 ? p.toExponential(2).replace(".", ",") : ang(p, 4));
  const bestPair = (gd) => gd.wilcoxon.slice().sort((a, b) => a.p - b.p)[0];

  Object.assign(R, {
    "4.1": (gd) => ({
      eqs: [eq(tx("IQR"), o("="), sub(i("Q"), n("3")), o("−"), sub(i("Q"), n("1")))],
      sym: [[sub(i("Q"), n("1")), "Batas 25% data terbawah", "satuan ukuran"], [sub(i("Q"), n("3")), "Batas 75% data", "satuan ukuran"], [tx("IQR"), "Rentang 50% data di tengah", "satuan ukuran"]],
      why: "Median dan IQR tidak mudah terpengaruh satu anak yang nilainya ekstrem.",
      ex: gd && quantEx(gd),
    }),
    "4.2": () => ({
      eqs: [eq(i("W"), o("="), frac(sup(par(sum(i("i")), sub(i("a"), i("i")), sub(i("x"), row(o("("), i("i"), o(")")))), n("2")), row(sum(i("i")), sup(par(sub(i("x"), i("i")), o("−"), i("x̄")), n("2")))))],
      sym: [[sub(i("x"), row(o("("), i("i"), o(")"))), "Data ke-i setelah diurutkan", "—"], [sub(i("a"), i("i")), "Koefisien dari tabel Shapiro–Wilk", "—"], [i("x̄"), "Rata-rata data", "—"], [i("W"), "Makin dekat 1 makin mirip normal", "0 s.d. 1"]],
      why: "Kalau p < 0,05 data tidak normal, sehingga dipakai uji nonparametrik.",
      note: "Versi web statis tidak menghitung W; langsung memakai uji nonparametrik. Karena itu belum ada contoh angka.",
    }),
    "4.3": (gd) => ({
      eqs: [
        eq(sup(sub(i("χ"), i("F")), n("2")), o("="), frac(n("12"), row(i("N"), i("k"), par(i("k"), o("+"), n("1")))), sum(row(i("j"), o("="), n("1")), i("k")), sup(sub(i("R"), i("j")), n("2")), o("−"), n("3"), i("N"), par(i("k"), o("+"), n("1"))),
        eq(i("W"), o("="), frac(sup(sub(i("χ"), i("F")), n("2")), row(i("N"), par(i("k"), o("−"), n("1"))))),
      ],
      sym: [[i("N"), "Jumlah anak", "anak"], [i("k"), "Jumlah kondisi", "4"], [sub(i("R"), i("j")), "Jumlah peringkat kondisi ke-j", "—"], [i("W"), "Kendall's W: besar perbedaan", "0 s.d. 1"]],
      why: "Membandingkan 4 kondisi pada anak yang sama tanpa syarat data normal.",
      ex: gd && (() => {
        const N = gd.n, Rj = ["EC", "EO", "VID", "TASK"].map((k) => gd.friedman.R[k]);
        const ss = Rj.reduce((s, v) => s + v * v, 0);
        return [["Jumlah peringkat tiap kondisi", `R = ${Rj.map((v) => ang(v, 1)).join(" ; ")}`], ["Jumlah kuadratnya", `ΣR² = ${ang(ss, 1)}`], ["Masukkan ke rumus", `12 / (${N} × 4 × 5) × ${ang(ss, 1)} − 3 × ${N} × 5 = ${ang((12 / (N * 20)) * ss - 15 * N, 3)}`], ["Kendall's W", `${ang(gd.friedman.chi, 3)} / (${N} × 3) = ${ang(gd.friedman.W, 3)}`]];
      })(),
    }),
    "4.4": (gd) => ({
      eqs: [
        eq(sub(i("d"), i("i")), o("="), sub(i("x"), row(i("B"), o(","), i("i"))), o("−"), sub(i("x"), row(i("A"), o(","), i("i")))),
        eq(i("T"), o("="), i("min"), par(sup(i("W"), o("+")), o(","), sup(i("W"), o("−"))), o(","), tx("&nbsp;&nbsp;"), i("Z"), o("="), frac(row(i("T"), o("−"), sub(i("μ"), i("T"))), sub(i("σ"), i("T")))),
      ],
      sym: [[sub(i("d"), i("i")), "Selisih dua kondisi pada anak ke-i", "—"], [row(sup(i("W"), o("+")), o(","), sup(i("W"), o("−"))), "Jumlah peringkat selisih positif / negatif", "—"], [i("Z"), "Nilai baku untuk mencari p", "—"]],
      why: "Friedman hanya bilang ada yang beda; Wilcoxon mencari pasangan mana yang beda.",
      ex: gd && (() => {
        const w = bestPair(gd), pos = w.diffs.filter((d) => d > 0).length, neg = w.diffs.filter((d) => d < 0).length;
        return [["Pasangan dengan p terkecil", w.pair_label], ["Tanda selisih", `${pos} anak positif, ${neg} anak negatif`], ["Jumlah peringkat terkecil", `T = ${w.T_s}`], ["Hasil", `Z = ${w.Z_s} ; p = ${w.p_fp}`]];
      })(),
    }),
    "4.5": (gd) => ({
      eqs: [
        eq(sup(i("α"), o("′")), o("="), frac(n("0,05"), n("6")), o(","), tx("&nbsp;&nbsp;"), sub(i("p"), tx("Bonf")), o("="), i("min"), par(n("1"), o(","), i("p"), o("×"), n("6"))),
        eq(i("r"), o("="), frac(row(o("|"), i("Z"), o("|")), sqrt(i("N")))),
      ],
      sym: [[sup(i("α"), o("′")), "Batas p baru untuk 6 uji", "—"], [i("p"), "Nilai p asli dari Wilcoxon", "—"], [i("r"), "Ukuran efek (0,1 kecil · 0,3 sedang · 0,5 besar)", "0 s.d. 1"]],
      why: "Makin banyak uji, makin besar peluang kebetulan terlihat bermakna; Bonferroni mengetatkan batasnya.",
      ex: gd && (() => {
        const w = bestPair(gd);
        return [["Batas baru", "0,05 / 6 = 0,0083"], [`p-Bonferroni (${w.pair_label})`, `min(1 ; ${nilaiP(w.p)} × 6) = ${nilaiP(w.p_bonf)}`], ["Ukuran efek", `|${w.Z_s}| / √${gd.n} = ${w.r_s} (${w.efek_label})`]];
      })(),
    }),
  });

  const isSim = (gd) => /^sub-SIM/.test(gd?.subjects?.[0]?.sid || "");

  // Contoh hitung data asli anak sub-NDARZT957CWG (hasil pipeline Python)
  const ASLI = {
    "2.1": { ex: [["Awal potongan", "t₀ = 144,14 + 1 = 145,14 s"], ["Akhir potongan", "t₁ = min(184,13 ; 144,14 + 40 ; 428,8) = 184,13 s"], ["Durasi", "184,13 − 145,14 = 39,00 s"], ["Jumlah sampel (500 Hz)", "ke-72.568 sampai ke-92.067 = 19.499 sampel"]], hasil: "Blok mata tertutup pertama dipakai dari detik 145,14 sampai 184,13." },
    "2.2": { ex: [["Titik paling berotot", "t = 396,96 s, kanal E76: L = 2,406 ; median = 1,558 ; MAD = 0,017"], ["Skor z", "(2,406 − 1,558) / (1,4826 × 0,017) = 32,76 → lebih dari 4, kanal tegang"], ["Porsi kanal tegang", "88 / 90 = 97,8% (rata-rata 0,25 s = 96,4% ≥ 10%)"], ["Total di file RestingState", "18,0% waktu terdeteksi otot"]], hasil: "Waktu t = 396,96 s ditandai sebagai noise otot." },
    "2.3": { ex: [["Panjang filter", "3,3 / 1 × 500 = 1.650 → dibulatkan ganjil 1.651"], ["Offset DC", "−11.530,2 µV → 0,01 µV"], ["Daya < 1 Hz", "16,78 → 1,822 µV² (turun 89,1%)"], ["Daya > 40 Hz", "20,045 → 0,049 µV² (turun 99,8%)"], ["Daya 1–40 Hz", "12,21 → 12,06 µV² (99% dipertahankan)"]], hasil: "Noise hilang, gelombang otak 1–40 Hz tetap utuh." },
    "2.4": { ex: [["E58 (normal)", "z = (0,971 − 0,973) / 0,238 = −0,01 ; r = 0,892 → dipakai"], ["E53: skor z", "(0,704 − 0,973) / 0,238 = −1,13"], ["E53: korelasi tetangga", "r = 0,155 < 0,4 → BURUK"], ["File RestingState", "5 kanal buruk: E7, E53, E80, E101, E104"]], hasil: "Kanal buruk diinterpolasi dari tetangganya." },
    "2.5": { ex: [["Rata-rata semua kanal", "323,6 / 91 = 3,56 µV (t = 126,14 s)"], ["Kanal E11", "2,11 − 3,56 = −1,44 µV"], ["Kanal E24", "0,81 − 3,56 = −2,75 µV"], ["Kanal E124", "5,16 − 3,56 = 1,60 µV"], ["Resample", "153.336 × 250 / 500 = 76.668 sampel"]], hasil: "Semua kanal punya acuan yang sama dan data jadi setengah ukuran." },
    "2.6": { ex: [["IC2", "z = (0,905 − 0,177) / 0,262 = 2,78 → dibuang"], ["IC1", "z = (0,792 − 0,177) / 0,262 = 2,35 → dibuang"], ["IC6", "z = (0,569 − 0,177) / 0,262 = 1,50 → dibuang (r ≥ 0,5)"], ["IC3", "r = 0,328 → dipertahankan"]], hasil: "3 komponen kedipan/gerak mata dibuang dari file RestingState." },
    "2.7": { ex: [["Jumlah jendela blok pertama", "⌊(9749 − 500) / 250⌋ + 1 = 37"], ["Ambang", "T = min(200 ; 58,7 + 5 × 1,4826 × 14,4) = 165,8 µV"], ["Mata tertutup", "188 − 34 (amplitudo) − 0 (otot) = 154 bersih"], ["Mata terbuka", "91 − 27 − 6 = 58 bersih"], ["Dipakai per kondisi", "N = min(154, 58, 132, 154) = 58"]], hasil: "58 jendela bersih per kondisi dipakai di Tahap 3." },
    "3.1": { ex: [["Data", "kanal E11, mata tertutup, jendela pertama, rata-rata 1,609 µV"], ["Pilih frekuensi", "f = 20 × 250 / 500 = 10 Hz (alfa)"], ["Hasil jumlahan", "X[20] = −79,66 + j51,70"], ["Kuadrat besarnya", "|X|² = 9.019,3"], ["Daya", "P = 2 × 9.019,3 / (250 × 187,5) = 0,385 µV²/Hz"]], hasil: "Satu jendela kanal E11 punya daya 0,385 µV²/Hz di 10 Hz." },
    "3.2": { ex: [["Rata-rata kanal E11", "35,54 / 58 = 0,613 µV²/Hz"], ["Tiga kanal frontal", "(0,613 + 0,581 + 0,618) / 3"], ["Hasil", "p(10 Hz) = 0,604 µV²/Hz"]], hasil: "Satu spektrum untuk daerah frontal." },
    "3.3": { ex: [["Jumlah 8 titik theta (4–7,5 Hz)", "Σ = 6,463"], ["Daya theta", "6,463 × 0,5 = 3,231 µV²"], ["Daya total", "53,482 × 0,5 = 26,741 µV²"], ["Theta relatif", "3,231 / 26,741 × 100 = 12,1%"]], hasil: "Saat mata tertutup, theta mengisi 12,1% daya frontal." },
    "3.4": { ex: [["Mata tertutup (acuan)", "3,231 / 2,309 = 1,400"], ["Mata terbuka", "5,076 / 2,473 = 2,052 (naik 46,6%)"], ["Video", "2,547 / 4,953 = 0,514 (turun 63,3%)"], ["Tugas kognitif", "1,764 / 6,950 = 0,254 (turun 81,9%)"]], hasil: "TBR paling rendah saat tugas kognitif: beta lebih dominan." },
    "3.5": { ex: [["Garis tren", "a = −1,587 ; b = 1,144"], ["Puncak alfa", "selisih terbesar 0,477 di 11,0 Hz"], ["Penurunan alfa oksipital", "(12,074 − 4,595) / 12,074 × 100 = 61,9%"]], hasil: "Penurunan lebih dari 20%: efek Berger muncul." },
  };
  const SID_ASLI = "sub-NDARZT957CWG";

  function card(code, gd, sd) {
    if (!R[code]) return "";
    const d = R[code](gd);
    const tahap4 = code.startsWith("4.");
    let sumber = "data simulasi belajar";
    if (!tahap4 && sd && !sd.demo) {
      const milik = sd.contoh?.[code];
      const pakai = milik || ASLI[code];
      if (pakai) { d.ex = pakai.ex; d.hasil = pakai.hasil; }
      sumber = milik ? `data asli ${sd.sid} (upload)` : `data asli ${SID_ASLI}${sd.sid !== SID_ASLI || sd.uploaded ? " (contoh bawaan; langkah ini tidak dihitung untuk data upload)" : ""}`;
    }
    const ex = d.ex
      ? `<div class="rm-sub">Contoh hitung <span>${tahap4 ? `${isSim(gd) ? "data kelompok simulasi" : "data kelompok"}, ${gd.n} anak` : sumber}</span></div>
         <ol class="rm-ex">${d.ex.map(([t, v]) => `<li><div class="rm-t">${t}</div><div class="rm-v">${v}</div></li>`).join("")}</ol>
         ${d.hasil ? `<div class="rm-res">Artinya: ${d.hasil}</div>` : ""}`
      : `<div class="rm-res">${d.note || "Data kelompok belum dimuat."}</div>`;
    return `<div class="rm-card">
      <div class="rm-head">Rumus dan alasan memakainya</div>
      ${d.eqs.map((e) => `<div class="rm-eq">${e}</div>`).join("")}
      <table class="rm-sym"><tbody>${d.sym.map(([s, a, u]) => `<tr><td>${m(s)}</td><td>${a}</td><td>${u}</td></tr>`).join("")}</tbody></table>
      <div class="rm-why"><b>Kenapa dipakai:</b> ${d.why}</div>
      ${ex}
    </div>`;
  }

  window.EEGRumus = { card, has: (c) => !!R[c] };
})();
