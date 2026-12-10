# Web Pembelajaran EEG 4 Kondisi

## Isi contoh
Situs ini statis dan dapat dibuka di ponsel/laptop tanpa memasang Python. Contoh EEG berasal dari satu peserta OpenNeuro ds005508, **sub-NDARZT957CWG**. Contoh yang diproses memakai RestingState, DespicableMe, dan contrastChangeDetection_run-1. Analisis yang ditampilkan dibatasi pada ROI frontal (Fz, F3, F4). File EEG mentah tidak disertakan; data dalam `data/real.json` adalah ringkasan turunan untuk grafik dan penjelasan. Contoh satu peserta tidak dapat dipakai untuk menyimpulkan efek kelompok.

Dataset sumber: [OpenNeuro ds005508](https://openneuro.org/datasets/ds005508). Berkas mentah berukuran besar dan tetap perlu diunduh terpisah bila ingin mengulang pemrosesan dari awal.

## Buka langsung
Ekstrak ZIP, lalu buka `index.html` pada browser. Untuk penggunaan yang lebih konsisten, unggah isi folder ini ke GitHub Pages.

## Terbitkan dengan GitHub Pages
1. Buat repositori GitHub baru. Karena halaman Pages dapat diakses publik, periksa kembali isi berkas sebelum mengunggah.
2. Unggah semua isi folder ini ke akar repositori, termasuk folder `data/` dan `.nojekyll`.
3. Pada **Settings → Pages**, pilih **Deploy from a branch**, branch `main`, folder `/(root)`, lalu simpan. GitHub Pages melayani file statis dari branch dan folder yang dipilih; lihat [panduan GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
4. Bagikan alamat Pages yang muncul pada pengaturan repositori kepada anggota kelompok.

## Batas contoh
- Data peserta tunggal untuk belajar alur; hasil statistik kelompok tidak dihitung dari contoh ini.
- Jika menu simulasi kelompok digunakan, hasilnya sintetis dan harus disebut simulasi.
- Animasi perbandingan sinyal memakai sampel aktual peserta; panel tahap statistik menyatakan dengan jelas bahwa data kelompok belum tersedia.
- Berkas EEG mentah tidak diproses di browser statis. Pemrosesan ulang `.set` memerlukan aplikasi backend/lokal.
