/* ==========================================================================
   ShuttleLoad — Modul Ekspor CSV, Backup/Restore JSON & Cetak PDF (js/export.js)
   Format CSV menggunakan UTF-8 BOM agar langsung rapi di Microsoft Excel.
   ========================================================================== */

(function (root) {
  "use strict";

  const F = root.ShuttleLoadFormulas;

  function escapeCsvCell(val) {
    const str = val === null || val === undefined ? "" : String(val);
    if (/[",\r\n;]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function triggerDownload(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function buildSessionsCsv(athletes, sessions) {
    const athleteMap = new Map(athletes.map(function (a) { return [a.id, a]; }));
    const sorted = sessions.slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.athleteId.localeCompare(b.athleteId);
    });

    const header = [
      "ID_Sesi",
      "Tanggal",
      "ID_Atlet",
      "Nama_Atlet",
      "Nomor_Spesialisasi",
      "Jenis_Sesi",
      "Durasi_Menit",
      "RPE_CR10",
      "Beban_sRPE_AU",
      "Catatan",
      "Status_Data"
    ];

    const lines = [header.join(",")];
    sorted.forEach(function (s) {
      const a = athleteMap.get(s.athleteId) || {};
      const load = F.calcSessionLoad(s.rpe, s.durationMin);
      const row = [
        s.id,
        s.date,
        s.athleteId,
        a.name || "Tidak diketahui",
        a.sector || "-",
        s.type || "-",
        s.durationMin,
        s.rpe,
        load,
        s.notes || "",
        s.isSimulated ? "SIMULASI" : "ASLI"
      ];
      lines.push(row.map(escapeCsvCell).join(","));
    });

    return "\uFEFF" + lines.join("\r\n");
  }

  function buildSummaryCsv(athletes, sessions, endDate) {
    const header = [
      "ID_Atlet",
      "Nama_Atlet",
      "Nomor_Spesialisasi",
      "Tanggal_Akhir",
      "Total_7Hari_AU",
      "Rata2_7Hari_AU",
      "SD_Populasi_7Hari_AU",
      "Monotoni_AU",
      "Strain_AU",
      "Rata2_28Hari_AU",
      "ACWR_Coupled_7_28",
      "ACWR_Uncoupled_7_21",
      "Perubahan_Mingguan_Persen",
      "Kategori_ACWR",
      "Status_Data"
    ];

    const lines = [header.join(",")];
    athletes.forEach(function (a) {
      const daily28 = F.getDailyLoadSeries(sessions, a.id, endDate, 28);
      const weekly = F.calcWeeklyMetrics(daily28.slice(-7));
      const acwr = F.calcACWR(daily28);
      const cat = F.classifyAcwr(acwr.coupledAcwr, acwr.hasFullChronic);

      const row = [
        a.id,
        a.name,
        a.sector,
        endDate,
        weekly.totalLoad.toFixed(1),
        weekly.meanDaily.toFixed(2),
        weekly.sdPop.toFixed(2),
        weekly.monotony !== null ? weekly.monotony.toFixed(2) : "",
        weekly.strain !== null ? weekly.strain.toFixed(1) : "",
        acwr.chronicAvg28.toFixed(2),
        acwr.coupledAcwr !== null ? acwr.coupledAcwr.toFixed(2) : "",
        acwr.uncoupledAcwr !== null ? acwr.uncoupledAcwr.toFixed(2) : "",
        acwr.weekChangePct !== null ? acwr.weekChangePct.toFixed(1) : "",
        cat.label,
        a.isSimulated ? "SIMULASI" : "ASLI"
      ];
      lines.push(row.map(escapeCsvCell).join(","));
    });

    return "\uFEFF" + lines.join("\r\n");
  }

  function exportSessionsCsv(athletes, sessions) {
    const csv = buildSessionsCsv(athletes, sessions);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerDownload(`shuttleload_sesi_srpe_${stamp}.csv`, csv, "text/csv;charset=utf-8;");
  }

  function exportSummaryCsv(athletes, sessions, endDate) {
    const csv = buildSummaryCsv(athletes, sessions, endDate);
    triggerDownload(`shuttleload_rekap_tim_${endDate}.csv`, csv, "text/csv;charset=utf-8;");
  }

  function exportJsonBackup(state) {
    const payload = {
      app: "ShuttleLoad B1 sRPE Bulu Tangkis",
      author: "Abdul Hafidz Maksum",
      exportedAt: new Date().toISOString(),
      athletes: state.athletes,
      sessions: state.sessions
    };
    const stamp = new Date().toISOString().slice(0, 10);
    triggerDownload(`shuttleload_backup_${stamp}.json`, JSON.stringify(payload, null, 2), "application/json");
  }

  function printMode(modeClass, titleText) {
    const titleEl = document.getElementById("print-title");
    const prevTitle = titleEl ? titleEl.textContent : "";
    if (titleEl && titleText) titleEl.textContent = titleText;

    document.body.classList.remove("print-formula-only", "print-report-only");
    if (modeClass) document.body.classList.add(modeClass);

    const cleanup = function () {
      document.body.classList.remove("print-formula-only", "print-report-only");
      if (titleEl) titleEl.textContent = prevTitle;
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
  }

  root.ShuttleLoadExport = {
    buildSessionsCsv: buildSessionsCsv,
    buildSummaryCsv: buildSummaryCsv,
    exportSessionsCsv: exportSessionsCsv,
    exportSummaryCsv: exportSummaryCsv,
    exportJsonBackup: exportJsonBackup,
    printMode: printMode
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
