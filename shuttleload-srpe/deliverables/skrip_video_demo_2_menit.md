# Skrip Video Demo Cadangan (Maksimal 2 Menit)

**Tujuan:** Video cadangan jika koneksi gagal saat presentasi online Senin, 28 Desember 2026 (durasi target: **1 menit 50 detik**, batas maksimal PPT: **2 menit 00 detik**).  
**Persiapan sebelum merekam:**
- Buka aplikasi **ShuttleLoad** lewat link aktif di browser (resolusi 1280×720 atau 1920×1080).
- Pastikan data uji simulasi (6 atlet × 28 hari) dalam kondisi ter-load penuh.
- Gunakan perekam layar seperti OBS Studio, Windows Game Bar (`Win + G`), atau Loom.

---

## Rencana Detik demi Detik (0:00 – 1:50)

### `[0:00 – 0:18]` Pembukaan & Konteks Lapangan
- **Tampilan layar:** Tab **Beranda** (terlihat hero card, KPI tim, banner `DATA SIMULASI`, dan daftar 6 atlet).
- **Narasi:**  
  *"Halo Bapak Donny dan teman-teman. Saya Abdul Hafidz Maksum dari D4 Analisis Performa Olahraga UNESA. Ini adalah **ShuttleLoad**, aplikasi web tema B1 untuk memonitor beban latihan sRPE cabang olahraga bulu tangkis, agar pelatih dapat mendeteksi lonjakan beban dan risiko kelelahan secara objektif dari ponsel di pinggir lapangan."*

### `[0:18 – 0:45]` Input Data & Hitung Otomatis Live
- **Tampilan layar:** Klik tab **Input Data** → pilih atlet **Raka Pratama** → ubah durasi menjadi `100` menit → klik tombol **RPE `7`** di keypad → tunjukkan pratinjau berubah otomatis menjadi `700 AU` → klik **Simpan Sesi Latihan** (muncul toast hijau).
- **Narasi:**  
  *"Pada tab Input Data, atlet cukup memilih durasi dan skor RPE Borg CR-10. Sebelum disimpan, pratinjau langsung menghitung sRPE sebesar 7 kali 100 sama dengan 700 AU sesuai rumus Foster dkk. 2001. Saat disimpan, data otomatis masuk ke `localStorage` browser tanpa perlu instalasi atau login."*

### `[0:45 – 1:18]` Visualisasi 4 Grafik, Interpretasi & Verifikasi Manual
- **Tampilan layar:** Pindah ke tab **Analisis** → pilih **Nadia Lestari** (ACWR `1,62` Risiko Tinggi) → sorot sebentar tooltip pada grafik 1 & 2 → tunjukkan rekomendasi penurunan volume 15–25% → ganti ke **Dimas Saputra** (ACWR `1,01`, tapi Monotoni `3,00`) → gulir ke **Verifikasi Hitung Manual**.
- **Narasi:**  
  *"Di tab Analisis tersedia 4 grafik interaktif: beban harian dengan rata-rata 7 hari, tren ACWR dengan pita optimal hijau 0,8 hingga 1,3, perbandingan antaratlet, dan distribusi zona RPE. Contohnya Nadia Lestari terdeteksi Risiko Tinggi sehingga sistem menyarankan penurunan volume 15 sampai 25 persen. Uniknya, Dimas Saputra memiliki ACWR aman 1,01 tetapi monotoni tinggi 3,00 sehingga tetap diberi peringatan pola hard-easy. Di bawahnya terdapat substitusi angka lengkap agar cocok diverifikasi hitung manual."*

### `[1:18 – 1:36]` Riwayat, Ekspor CSV, Lembar Rumus & Mode Gelap
- **Tampilan layar:** Klik tab **Riwayat** → tunjukkan tombol **Unduh CSV Sesi** & **Unduh CSV Rekap Tim** → klik tab **Rumus** (tunjukkan tombol **Cetak 1 Halaman PDF**) → klik toggle **Gelap / Terang** di kanan atas → kecilkan jendela browser sebentar untuk memperlihatkan tampilan ponsel.
- **Narasi:**  
  *"Seluruh data berlabel jelas Asli atau Simulasi, dapat dicari, diedit, dihapus, serta diekspor ke CSV dan PDF. Tab Rumus merangkum seluruh persamaan, satuan, dan 5 rujukan ilmiah siap cetak satu halaman. Aplikasi juga dilengkapi toggle tema terang–gelap dan navigasi bawah yang ramah ponsel."*

### `[1:36 – 1:50]` Penutup
- **Tampilan layar:** Kembali ke **Beranda** (atau Lembar Rumus).
- **Narasi:**  
  *"Seluruh data contoh pada video ini berlabel simulasi untuk keperluan UAS. Aplikasi dibangun dengan HTML, CSS, dan JavaScript eksternal murni dengan bantuan AI dalam pengembangan. Terima kasih."*

---

## Tips Saat Merekam
- Bicara tenang dan jelas, jangan terburu-buru menggeser mouse.
- Cek ulang durasi video sebelum dikumpulkan: pastikan **≤ 02:00**!
- Simpan dengan nama rapi, misal: `VideoDemo_ShuttleLoad_AbdulHafidzMaksum.mp4`.
