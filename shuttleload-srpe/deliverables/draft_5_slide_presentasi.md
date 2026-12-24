# Draf Isi 5 Slide Presentasi — ShuttleLoad (B1 · sRPE Bulu Tangkis)

**Ketentuan PPT:** Maksimal **5 slide**, presentasi online **10 menit** (2 mnt masalah & pengguna, 4 mnt demo langsung, 4 mnt tanya jawab) pada **Senin, 28 Desember 2026**.  
Salin teks di bawah ini ke PowerPoint / Canva / Google Slides, lalu tambahkan tangkapan layar aplikasi Anda.

---

## SLIDE 1 — Judul & Identitas
**Judul:** **ShuttleLoad** — Aplikasi Web Monitoring Beban Latihan sRPE untuk Bulu Tangkis  
**Subjudul:** Kode Tema `B1` · Monitoring dan Pemulihan  
**Identitas:**
- Nama: **Abdul Hafidz Maksum** (NIM: `[Isi NIM Anda]`)
- Prodi: D4 Analisis Performa Olahraga, Fakultas Vokasi, Universitas Negeri Surabaya
- Mata Kuliah: Teknologi Olahraga (UAS)
- Dosen Pengampu: Donny Ardy Kusuma
- **Link Website Aktif:** `[Tempel URL Netlify / GitHub Pages / Vercel Anda]`

*Visual yang disarankan:* Screenshot halaman **Beranda** (mode terang atau gelap) di samping ikon bulu tangkis.

---

## SLIDE 2 — Masalah di Lapangan & Pengguna (Target Waktu: Menit 0–2)
**Masalah Nyata di Lapangan:**
1. Intensitas latihan bulu tangkis (*multi-shuttle*, *footwork*, *sparring*) sering hanya dinilai berdasarkan insting pelatih tanpa data kuantitatif.
2. Lonjakan beban menjelang turnamen dan latihan monoton tanpa hari istirahat sulit terdeteksi secara dini → meningkatkan risiko kelelahan kronis dan cedera non-kontak.
3. Pencatatan manual di kertas atau spreadsheet rumit dipakai di pinggir lapangan.

**Siapa Penggunanya:**
- **Pelatih fisik & teknik** klub/UKM bulu tangkis.
- **Atlet** yang mengisi skor RPE mandiri **15–30 menit** setelah sesi berakhir melalui ponsel.

**Solusi:** Aplikasi web **ramah ponsel, tanpa instalasi, dan tanpa login** yang menghitung beban sRPE hingga saran penyesuaian latihan secara instan.

---

## SLIDE 3 — Landasan Ilmiah, Rumus & Transparansi Alat Bantu
**Rumus Utama & Satuan:**
- **sRPE Load (AU)** = `RPE (Borg CR-10, 0–10) × Durasi (menit)` — *Foster dkk. (2001); Borg (1982)*
- **Weekly Load (AU)** = `Σ Load 7 hari` (hari istirahat = 0 AU) — *Foster (1998)*
- **Monotony** = `Mean_7 ÷ STDEV.P_7` | **Strain (AU)** = `Weekly Load × Monotony` — *Foster (1998)*
- **ACWR (7:28 Coupled)** = `Mean_7 ÷ Mean_28` (Optimal: `0,80–1,30`; Risiko: `> 1,50`) — *Gabbett (2016)*
- **ACWR Uncoupled (7:21)** sebagai pembanding bebas *mathematical coupling* — *Lolli dkk. (2019)*

**Transparansi Alat Bantu Pengembangan:**
- HTML5, CSS3, JavaScript (ES6+) eksternal murni (tanpa CSS/JS inline)
- Canvas 2D API (4 grafik interaktif offline-ready) & `localStorage`
- Bantuan AI digunakan dalam penyusunan struktur kode & dokumentasi; seluruh rumus telah diverifikasi silang dengan hitung manual.

---

## SLIDE 4 — Fitur Wajib & Tampilan Aplikasi (Pengantar Demo 4 Menit)
**6 Fitur Wajib Terpenuhi:**
1. **Input Data:** Form atlet, jenis sesi bulu tangkis, keypad cepat RPE 0–10, dan pratinjau beban langsung.
2. **Hitung Otomatis:** Real-time, bebas `NaN`/pembagian nol, dilengkapi **audit substitusi hitung manual**.
3. **Visualisasi (4 Grafik):** (1) Bar + Line Beban Harian & 7-day Avg, (2) Tren ACWR + pita zona optimal, (3) Perbandingan Beban Antaratlet, (4) Donut Zona Intensitas RPE.
4. **Interpretasi:** Kategori ACWR, Monotoni, Δ Mingguan, serta **saran tindak lanjut spesifik bulu tangkis**.
5. **Simpan & Ekspor:** Auto-save `localStorage`, ekspor **CSV** (sesi & rekap tim), backup **JSON**, & cetak **PDF**.
6. **Ramah Ponsel & Tema:** Navigasi bawah di HP + tombol toggle **Terang / Gelap**.

*Visual yang disarankan:* Kolase 3 tangkapan layar: (a) Tampilan Input HP, (b) Grafik Analisis Laptop, (c) Mode Gelap.

---

## SLIDE 5 — Hasil Analisis Data Uji (`SIMULASI`) & Keputusan Latihan
**Data Uji:** 6 atlet Bulu Tangkis × 28 hari (138 sesi latihan, 27 Nov – 24 Des 2026) — **seluruhnya berlabel `[SIMULASI]`**.

| Atlet (Nomor) | Beban 7 Hr | Monotoni | ACWR 7:28 | Status | Keputusan Latihan |
|---|---:|---:|---:|---|---|
| **Raka Pratama** (TP) | 2.690 AU | 1,56 | 1,06 | **Optimal** | Pertahankan progres 5–10%/mgg |
| **Nadia Lestari** (TPi) | 3.275 AU | 1,83 | **1,62** | **Risiko Tinggi** | Turunkan volume 15–25% & sisipkan recovery |
| **Dimas Saputra** (GP) | 2.460 AU | **3,00** | 1,01 | **ACWR Optimal / Monoton** | Terapkan pola *hard–easy* & libur penuh |
| **Siti Rahmawati** (GPi) | 950 AU | 1,42 | **0,49** | **Rendah** | Sesuai fase pemulihan engkel; naik bertahap |
| **Fajar Hidayat** (GC) | 2.710 AU | 1,89 | **1,35** | **Waspada** | Tahan penambahan volume; fokus teknik |
| **Aulia Kusuma** (TPi) | 2.130 AU | 1,33 | 0,99 | **Optimal** | Variasi ideal, siap menuju turnamen |

**Kesimpulan Utama:** Memantau ACWR saja tidak cukup — kasus **Dimas Saputra** membuktikan *monotoni tinggi* (`3,00`) tetap berisiko memicu kelelahan walau ACWR terlihat aman (`1,01`).
