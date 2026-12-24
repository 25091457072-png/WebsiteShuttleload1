/* Script eksternal tombol cetak untuk Lembar Rumus & Rujukan (1 halaman A4) */
document.addEventListener("DOMContentLoaded", function () {
  const btn = document.getElementById("btn-print-sheet");
  if (btn) {
    btn.addEventListener("click", function () {
      window.print();
    });
  }
});
