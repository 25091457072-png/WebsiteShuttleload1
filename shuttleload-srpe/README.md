# ShuttleLoad — Monitor Beban Latihan sRPE Bulu Tangkis (B1)

Aplikasi web analisis olahraga untuk **UAS Teknologi Olahraga**, D4 Analisis Performa Olahraga, Fakultas Vokasi, Universitas Negeri Surabaya.

- **Mahasiswa:** Abdul Hafidz Maksum
- **Dosen Pengampu:** Donny Ardy Kusuma
- **Kode Tema & Cabor:** `B1` — Beban Latihan sRPE · **Bulu Tangkis**
- **Batas Pengumpulan:** Minggu, 27 Desember 2026, pukul 23.59 WIB
- **Presentasi Online:** Senin, 28 Desember 2026

---

## Fitur Utama (100% Kisi-kisi PPT Terpenuhi)

1. **Input Data:** Form tambah/hapus profil atlet, form catat/edit sesi latihan bulu tangkis, keypad cepat RPE Borg CR-10 (0–10), validasi ketat (mencegah kosong, negatif, dan di luar rentang), serta pratinjau beban otomatis.
2. **Hitung Otomatis & Audit Manual:** Menghitung **sRPE Load (AU)**, **Total & Rata-rata 7 Hari**, **Simpangan Baku Populasi (`STDEV.P`)**, **Monotoni**, **Training Strain**, **ACWR Coupled (7:28)**, **ACWR Uncoupled (7:21)**, dan **Perubahan Mingguan (Δ%)** — lengkap dengan kotak substitusi angka untuk cek silang hitung manual.
3. **Visualisasi (4 Grafik Interaktif Canvas 2D HiDPI, nol CDN):**
   - Combo Chart: Beban harian (bar) + rata-rata bergerak 7 hari (line)
   - Line Chart: Tren ACWR dengan pita zona optimal (`0,80–1,30`) dan risiko (`> 1,50`)
   - Bar Chart: Perbandingan beban 7 hari antaratlet + garis rata-rata tim
   - Donut Chart: Distribusi jumlah sesi menurut zona intensitas RPE
4. **Interpretasi & Saran Cabor:** Kategori otomatis (Rendah, Optimal, Waspada, Risiko Tinggi, Monotoni Tinggi) beserta rekomendasi tindak lanjut spesifik bulu tangkis.
5. **Simpan & Ekspor:** Auto-save `localStorage`, ekspor **CSV Sesi** & **CSV Rekap Tim** (UTF-8 BOM untuk Excel), backup/restore **JSON**, dan cetak **PDF** (Laporan Analisis & Lembar Rumus 1 Halaman).
6. **Ramah Ponsel & Toggle Tema:** Desain *mobile-first* dengan navigasi bawah di HP serta tombol switch **Terang / Gelap** yang tersimpan di browser.

---

## Struktur Proyek (HTML, CSS & JS Eksternal — Nol Inline)

```text
shuttleload-srpe/
├── index.html                               # Aplikasi web utama (5 tab, nol inline CSS/JS)
├── css/
│   ├── styles.css                           # Stylesheet utama + tema terang/gelap + responsif
│   ├── print.css                            # Stylesheet cetak PDF dari aplikasi
│   └── rumus-sheet.css                      # Stylesheet lembar rumus 1 halaman A4
├── js/
│   ├── formulas.js                          # Mesin rumus ilmiah murni & audit hitung manual
│   ├── data.js                              # Data uji 6 atlet × 28 hari (berlabel SIMULASI)
│   ├── charts.js                            # 4 grafik interaktif Canvas 2D HiDPI
│   ├── export.js                            # Ekspor CSV, Backup JSON & Print PDF
│   ├── app.js                               # Controller UI, validasi, CRUD, localStorage
│   └── rumus-print.js                       # Event cetak lembar rumus standalone
├── deliverables/
│   ├── lembar_rumus_dan_rujukan.html        # Lembar rumus & rujukan 1 hlm (Print → Save as PDF)
│   ├── data_uji_simulasi_bulutangkis.csv    # 138 baris data uji simulasi (siap dikumpulkan)
│   ├── rekap_tim_simulasi_bulutangkis.csv   # Rekap metrik 6 atlet (siap cek di Excel)
│   ├── draft_5_slide_presentasi.md          # Materi lengkap 5 slide presentasi
│   └── skrip_video_demo_2_menit.md          # Skrip detik-demi-detik video demo ≤ 2 menit
└── README.md
```

---

## Cara Menjalankan & Deploy Link Aktif (Tanpa Instalasi)

### Uji Lokal
Cukup klik dua kali file `index.html` di browser Chrome / Edge / Firefox. Karena seluruh script dimuat sebagai file eksternal klasik (`defer`) tanpa ketergantungan CDN atau server backend, aplikasi langsung berjalan penuh bahkan secara offline!

### Deploy Gratis ke Internet (Pilih Salah Satu)
1. **Netlify Drop (paling cepat, ±1 menit):**
   - Buka https://app.netlify.com/drop
   - Tarik & lepas seluruh folder `shuttleload-srpe` ke halaman tersebut
   - Anda langsung mendapat URL HTTPS aktif yang bisa dibuka dosen dari HP maupun laptop.
2. **GitHub Pages:**
   - Upload seluruh isi folder `shuttleload-srpe` ke repository GitHub publik.
   - Masuk ke **Settings → Pages → Build and deployment → Source: Deploy from a branch (`main` / `/root`)**.
3. **Vercel:**
   - Impor repository GitHub atau upload folder; framework preset: *Other* (static site).

---

## Checklist Berkas Pengumpulan (Deadline: 27 Des 2026, 23.59 WIB)

- [ ] **Link website aktif** (hasil deploy Netlify / GitHub Pages / Vercel)
- [ ] **Slide presentasi (maks. 5 slide)** — salin dari `deliverables/draft_5_slide_presentasi.md` + tempel screenshot & NIM
- [ ] **Lembar rumus & rujukan (1 halaman PDF)** — buka `deliverables/lembar_rumus_dan_rujukan.html` → klik **Cetak / Simpan PDF**
- [ ] **Data uji (≥5 atlet, berlabel simulasi)** — lampirkan `deliverables/data_uji_simulasi_bulutangkis.csv` (6 atlet × 28 hari = 138 sesi)
- [ ] **Video demo cadangan (≤2 menit)** — rekam mengikuti `deliverables/skrip_video_demo_2_menit.md`

---

## Transparansi Alat Bantu & Rujukan Ilmiah

- **Alat Bantu Pengembangan:** HTML5, CSS3, JavaScript (ES6+) eksternal murni, Canvas 2D API, `localStorage`, serta bantuan AI dalam penyusunan struktur kode dan dokumentasi (sesuai ketentuan Slide 9 PPT UAS).
- **Rujukan Ilmiah:**
  1. Borg, G. A. (1982). Psychophysical bases of perceived exertion. *Med Sci Sports Exerc*, 14(5), 377–381.
  2. Foster, C. (1998). Monitoring training in athletes with reference to overtraining syndrome. *Med Sci Sports Exerc*, 30(7), 1164–1168. doi:10.1097/00005768-199807000-00023
  3. Foster, C., Florhaug, J. A., Franklin, J., Gottschall, L., Hrovatin, L. A., Parker, S., Doleshal, P., & Dodge, C. (2001). A new approach to monitoring exercise training. *J Strength Cond Res*, 15(1), 109–115. doi:10.1519/00124278-200102000-00019
  4. Gabbett, T. J. (2016). The training—injury prevention paradox: should athletes be training smarter and harder? *Br J Sports Med*, 50(5), 273–280. doi:10.1136/bjsports-2015-095788
  5. Lolli, L., Batterham, A. M., Hawkins, R., Kelly, D. M., Strudwick, A. J., Thorpe, R., Gregson, W., & Atkinson, G. (2019). Mathematical coupling causes spurious correlation within the conventional acute-to-chronic workload ratio calculations. *Br J Sports Med*, 53(15), 921–922. doi:10.1136/bjsports-2017-098110
