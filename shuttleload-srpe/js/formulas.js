/* ==========================================================================
   ShuttleLoad — Mesin Perhitungan Ilmiah sRPE (js/formulas.js)
   Rujukan utama: Borg (1982), Foster (1998), Foster dkk. (2001),
                  Gabbett (2016), Lolli dkk. (2019).
   ========================================================================== */

(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.ShuttleLoadFormulas = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const RPE_SCALE = [
    { value: 0, label: "Istirahat", zone: "rest", zoneLabel: "Istirahat", badge: "badge-neutral", color: "#64748b" },
    { value: 1, label: "Sangat Ringan Sekali", zone: "easy", zoneLabel: "Pemulihan", badge: "badge-info", color: "#0284c7" },
    { value: 2, label: "Ringan", zone: "easy", zoneLabel: "Rendah", badge: "badge-info", color: "#0284c7" },
    { value: 3, label: "Sedang", zone: "easy", zoneLabel: "Rendah", badge: "badge-info", color: "#0284c7" },
    { value: 4, label: "Agak Berat", zone: "mod", zoneLabel: "Sedang", badge: "badge-accent", color: "#0d9488" },
    { value: 5, label: "Berat", zone: "mod", zoneLabel: "Sedang", badge: "badge-accent", color: "#0d9488" },
    { value: 6, label: "Berat – Sangat Berat", zone: "hard", zoneLabel: "Tinggi", badge: "badge-warning", color: "#d97706" },
    { value: 7, label: "Sangat Berat", zone: "hard", zoneLabel: "Tinggi", badge: "badge-warning", color: "#d97706" },
    { value: 8, label: "Sangat Berat Sekali", zone: "max", zoneLabel: "Maksimal", badge: "badge-danger", color: "#dc2626" },
    { value: 9, label: "Hampir Maksimal", zone: "max", zoneLabel: "Maksimal", badge: "badge-danger", color: "#dc2626" },
    { value: 10, label: "Maksimal", zone: "max", zoneLabel: "Maksimal", badge: "badge-danger", color: "#dc2626" }
  ];

  function getRpeMeta(rpe) {
    const num = Number(rpe);
    if (!Number.isFinite(num)) return RPE_SCALE[0];
    const clamped = Math.max(0, Math.min(10, Math.round(num)));
    return RPE_SCALE[clamped];
  }

  function calcSessionLoad(rpe, durationMin) {
    const r = Number(rpe);
    const d = Number(durationMin);
    if (!Number.isFinite(r) || !Number.isFinite(d) || r < 0 || d < 0) return 0;
    return Math.round(r * d * 10) / 10;
  }

  function classifySessionLoad(loadAU) {
    if (loadAU <= 0) return { label: "Istirahat", badge: "badge-neutral" };
    if (loadAU < 250) return { label: "Beban Ringan", badge: "badge-info" };
    if (loadAU < 500) return { label: "Beban Moderat", badge: "badge-accent" };
    if (loadAU < 750) return { label: "Beban Tinggi", badge: "badge-warning" };
    return { label: "Beban Sangat Tinggi", badge: "badge-danger" };
  }

  function parseDateUTC(isoDate) {
    const parts = String(isoDate).split("-").map(Number);
    return new Date(Date.UTC(parts[0], (parts[1] || 1) - 1, parts[2] || 1));
  }

  function formatDateISO(dateObj) {
    const y = dateObj.getUTCFullYear();
    const m = String(dateObj.getUTCMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function addDaysISO(isoDate, deltaDays) {
    const dt = parseDateUTC(isoDate);
    dt.setUTCDate(dt.getUTCDate() + deltaDays);
    return formatDateISO(dt);
  }

  function formatShortID(isoDate) {
    const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    const dt = parseDateUTC(isoDate);
    return `${dt.getUTCDate()} ${months[dt.getUTCMonth()]}`;
  }

  function formatNumID(value, digits) {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) {
      return "–";
    }
    const num = Number(value);
    const d = typeof digits === "number" ? digits : 0;
    return num.toLocaleString("id-ID", {
      minimumFractionDigits: d,
      maximumFractionDigits: d
    });
  }

  function calcSum(values) {
    return values.reduce(function (acc, v) {
      return acc + (Number.isFinite(Number(v)) ? Number(v) : 0);
    }, 0);
  }

  function calcMean(values) {
    if (!values.length) return 0;
    return calcSum(values) / values.length;
  }

  // Simpangan baku populasi (pembagi n, setara STDEV.P di Excel)
  function calcStdPop(values) {
    if (!values.length) return 0;
    const mean = calcMean(values);
    const sumSq = values.reduce(function (acc, v) {
      const diff = Number(v) - mean;
      return acc + diff * diff;
    }, 0);
    return Math.sqrt(sumSq / values.length);
  }

  function getDailyLoadSeries(sessions, athleteId, endDateStr, numDays) {
    const dayMap = new Map();
    sessions.forEach(function (s) {
      if (athleteId && s.athleteId !== athleteId) return;
      const key = s.date;
      if (!dayMap.has(key)) dayMap.set(key, []);
      dayMap.get(key).push(s);
    });

    const series = [];
    for (let offset = -(numDays - 1); offset <= 0; offset++) {
      const dateStr = addDaysISO(endDateStr, offset);
      const daySessions = dayMap.get(dateStr) || [];
      const totalLoad = daySessions.reduce(function (acc, s) {
        return acc + calcSessionLoad(s.rpe, s.durationMin);
      }, 0);
      series.push({
        date: dateStr,
        shortLabel: formatShortID(dateStr),
        totalLoad: Math.round(totalLoad * 10) / 10,
        sessionCount: daySessions.length,
        sessions: daySessions
      });
    }
    return series;
  }

  function calcWeeklyMetrics(daily7) {
    const loads = daily7.map(function (d) { return d.totalLoad; });
    const totalLoad = calcSum(loads);
    const meanDaily = calcMean(loads);
    const sdPop = calcStdPop(loads);
    const monotony = sdPop > 0 ? meanDaily / sdPop : null;
    const strain = monotony !== null ? totalLoad * monotony : null;
    const activeDays = loads.filter(function (v) { return v > 0; }).length;
    const restDays = loads.length - activeDays;

    return {
      loads: loads,
      totalLoad: totalLoad,
      meanDaily: meanDaily,
      sdPop: sdPop,
      monotony: monotony,
      strain: strain,
      activeDays: activeDays,
      restDays: restDays
    };
  }

  function calcACWR(daily28) {
    const acuteSlice = daily28.slice(-7);
    const prevWeekSlice = daily28.slice(-14, -7);
    const prior21Slice = daily28.slice(0, -7);

    const acuteTotal = calcSum(acuteSlice.map(function (d) { return d.totalLoad; }));
    const acuteAvg7 = calcMean(acuteSlice.map(function (d) { return d.totalLoad; }));
    const chronicTotal = calcSum(daily28.map(function (d) { return d.totalLoad; }));
    const chronicAvg28 = calcMean(daily28.map(function (d) { return d.totalLoad; }));

    const prior21Avg = calcMean(prior21Slice.map(function (d) { return d.totalLoad; }));
    const prevWeekTotal = calcSum(prevWeekSlice.map(function (d) { return d.totalLoad; }));

    const activeDays28 = daily28.filter(function (d) { return d.totalLoad > 0; }).length;
    const hasFullChronic = activeDays28 >= 10 && chronicAvg28 > 0;

    const coupledAcwr = chronicAvg28 > 0 ? acuteAvg7 / chronicAvg28 : null;
    const uncoupledAcwr = prior21Avg > 0 ? acuteAvg7 / prior21Avg : null;
    const weekChangePct = prevWeekTotal > 0 ? ((acuteTotal - prevWeekTotal) / prevWeekTotal) * 100 : null;

    return {
      acuteTotal: acuteTotal,
      acuteAvg7: acuteAvg7,
      chronicTotal: chronicTotal,
      chronicAvg28: chronicAvg28,
      prior21Avg: prior21Avg,
      prevWeekTotal: prevWeekTotal,
      coupledAcwr: coupledAcwr,
      uncoupledAcwr: uncoupledAcwr,
      weekChangePct: weekChangePct,
      activeDays28: activeDays28,
      hasFullChronic: hasFullChronic
    };
  }

  function buildAcwrTrendSeries(sessions, athleteId, endDateStr, displayDays) {
    // Membutuhkan 28 hari sebelum setiap titik agar ACWR 7:28 akurat
    const totalNeeded = displayDays + 27;
    const extended = getDailyLoadSeries(sessions, athleteId, endDateStr, totalNeeded);
    const points = [];

    for (let i = 27; i < extended.length; i++) {
      const window28 = extended.slice(i - 27, i + 1);
      const window7 = window28.slice(-7);
      const acwrData = calcACWR(window28);
      const rollingAvg7 = calcMean(window7.map(function (d) { return d.totalLoad; }));
      points.push({
        date: extended[i].date,
        shortLabel: extended[i].shortLabel,
        dailyLoad: extended[i].totalLoad,
        rollingAvg7: rollingAvg7,
        acwr: acwrData.coupledAcwr,
        uncoupledAcwr: acwrData.uncoupledAcwr,
        hasFullChronic: acwrData.hasFullChronic
      });
    }
    return points;
  }

  function classifyAcwr(acwrVal, hasFullChronic) {
    if (acwrVal === null || !Number.isFinite(acwrVal)) {
      return { key: "nodata", label: "Data Kosong", short: "Kosong", badge: "badge-neutral", color: "#64748b", level: "info" };
    }
    if (!hasFullChronic) {
      return { key: "baseline", label: "Baseline Awal", short: "Baseline", badge: "badge-info", color: "#0284c7", level: "info" };
    }
    if (acwrVal < 0.8) {
      return { key: "low", label: "Rendah / Undertraining", short: "Rendah", badge: "badge-info", color: "#0284c7", level: "info" };
    }
    if (acwrVal <= 1.3) {
      return { key: "optimal", label: "Optimal (Sweet Spot)", short: "Optimal", badge: "badge-success", color: "#0d9488", level: "success" };
    }
    if (acwrVal <= 1.5) {
      return { key: "caution", label: "Waspada (Moderat)", short: "Waspada", badge: "badge-warning", color: "#d97706", level: "warning" };
    }
    return { key: "high", label: "Risiko Tinggi", short: "Risiko", badge: "badge-danger", color: "#dc2626", level: "danger" };
  }

  function classifyMonotony(monotonyVal) {
    if (monotonyVal === null || !Number.isFinite(monotonyVal)) {
      return { key: "na", label: "Tidak Terdefinisi (SD = 0)", badge: "badge-neutral" };
    }
    if (monotonyVal < 1.5) {
      return { key: "good", label: "Variasi Baik (< 1,5)", badge: "badge-success" };
    }
    if (monotonyVal <= 2.0) {
      return { key: "mod", label: "Monotoni Moderat", badge: "badge-warning" };
    }
    return { key: "high", label: "Monotoni Tinggi (> 2,0)", badge: "badge-danger" };
  }

  function classifyWeekChange(pct) {
    if (pct === null || !Number.isFinite(pct)) {
      return { label: "Belum Ada Pembanding", badge: "badge-neutral" };
    }
    const sign = pct > 0 ? "+" : "";
    const txt = `${sign}${formatNumID(pct, 1)}%`;
    if (pct > 15) return { label: `${txt} · Lonjakan`, badge: "badge-danger" };
    if (pct > 10) return { label: `${txt} · Hati-hati`, badge: "badge-warning" };
    if (pct < -20) return { label: `${txt} · Turun Drastis`, badge: "badge-info" };
    return { label: `${txt} · Stabil`, badge: "badge-success" };
  }

  function interpretAthlete(weekly, acwr, athleteName) {
    const acwrCat = classifyAcwr(acwr.coupledAcwr, acwr.hasFullChronic);
    const monoCat = classifyMonotony(weekly.monotony);
    const chgCat = classifyWeekChange(acwr.weekChangePct);
    const recommendations = [];
    let headline = "Beban Latihan dalam Kondisi Terkendali";
    let level = acwrCat.level;

    if (acwrCat.key === "nodata") {
      headline = "Belum Ada Data Latihan pada Rentang Ini";
      recommendations.push(`Catat minimal 1 sesi latihan bulu tangkis untuk ${athleteName} pada tab Input Data.`);
      recommendations.push("Untuk akurasi ACWR 7:28, kumpulkan riwayat konsisten hingga 28 hari.");
    } else if (acwrCat.key === "baseline") {
      headline = "Fase Pengumpulan Data Dasar (Baseline)";
      recommendations.push(`Baru tercatat ${acwr.activeDays28} hari aktif dalam jendela 28 hari; nilai ACWR masih bersifat indikatif.`);
      recommendations.push("Pertahankan pencatatan sRPE setiap akhir sesi agar rata-rata kronis terbentuk stabil.");
    } else if (acwrCat.key === "high") {
      headline = "Peringatan: Lonjakan Beban Akut Risiko Tinggi";
      recommendations.push("Turunkan volume latihan 15–25% selama 3–5 hari ke depan (kurangi set multi-shuttle intensitas tinggi atau durasi sparring).");
      recommendations.push("Sisipkan minimal 1 hari pemulihan aktif (stretching, mobility bahu/pergelangan kaki, atau shadow footwork tempo ringan).");
      recommendations.push("Cek tanda kelelahan fisik, kualitas tidur, dan potensi nyeri bahu/lutut sebelum menaikkan beban kembali.");
    } else if (acwrCat.key === "caution") {
      headline = "Waspada: Beban Naik Mendekati Ambang Risiko";
      recommendations.push("Tahan penambahan durasi maupun intensitas latihan minggu ini agar tubuh sempat beradaptasi.");
      recommendations.push("Prioritaskan kualitas teknik (servis, net play, penempatan bola) dibanding volume drilling aerobik berulang.");
      recommendations.push("Pantau respons RPE hari berikutnya; jika tetap ≥ 7 untuk sesi normal, pertimbangkan deload ringan.");
    } else if (acwrCat.key === "low") {
      headline = "Beban Rendah / Fase Pemulihan (Undertraining)";
      recommendations.push("Jika atlet memang sedang dalam masa tapering atau pemulihan cedera, kondisi ini sesuai target program.");
      recommendations.push("Jika tidak cedera, naikkan beban secara bertahap 5–10% per minggu melalui penambahan interval footwork atau matchplay terkontrol.");
      recommendations.push("Hindari lonjakan mendadak (> 15% per minggu) saat kembali ke beban normal.");
    } else {
      headline = "Optimal: Beban Latihan Berada di Sweet Spot";
      recommendations.push("Pertahankan rasio beban akut terhadap kronis di kisaran 0,80–1,30 untuk adaptasi performa maksimal.");
      recommendations.push("Teruskan progres bertahap maksimal 5–10% per minggu bila menuju target puncak turnamen.");
    }

    if (monoCat.key === "high") {
      if (level === "success" || level === "info") level = "warning";
      recommendations.push("Monotoni tinggi (> 2,0): variasi beban harian terlalu seragam. Terapkan pola keras–ringan (hard–easy) dan jadwalkan hari istirahat penuh.");
    } else if (monoCat.key === "mod") {
      recommendations.push("Variasi beban harian mulai menyempit (monotoni 1,5–2,0). Selang-selingkan sesi sparring berat dengan sesi teknik intensitas ringan–sedang.");
    }

    if (acwr.weekChangePct !== null && acwr.weekChangePct > 15 && acwrCat.key !== "high") {
      recommendations.push(`Kenaikan mingguan mencapai +${formatNumID(acwr.weekChangePct, 1)}% (> 15%). Evaluasi kesiapan atlet sebelum menambah beban.`);
    }

    return {
      acwrCat: acwrCat,
      monoCat: monoCat,
      chgCat: chgCat,
      headline: headline,
      level: level,
      recommendations: recommendations
    };
  }

  function buildRpeZoneDistribution(sessions, athleteId, endDateStr, numDays) {
    const startDate = addDaysISO(endDateStr, -(numDays - 1));
    const buckets = [
      { key: "easy", label: "Rendah (RPE 0–3)", color: "#0284c7", count: 0 },
      { key: "mod", label: "Sedang (RPE 4–5)", color: "#0d9488", count: 0 },
      { key: "hard", label: "Tinggi (RPE 6–7)", color: "#d97706", count: 0 },
      { key: "max", label: "Maksimal (RPE 8–10)", color: "#dc2626", count: 0 }
    ];

    sessions.forEach(function (s) {
      if (athleteId && s.athleteId !== athleteId) return;
      if (s.date < startDate || s.date > endDateStr) return;
      const r = Number(s.rpe);
      if (r <= 3) buckets[0].count += 1;
      else if (r <= 5) buckets[1].count += 1;
      else if (r <= 7) buckets[2].count += 1;
      else buckets[3].count += 1;
    });

    return buckets;
  }

  function buildManualAuditSteps(daily28, endDateStr) {
    const acute7 = daily28.slice(-7);
    const weekly = calcWeeklyMetrics(acute7);
    const acwr = calcACWR(daily28);

    const loadsText = acute7.map(function (d) { return formatNumID(d.totalLoad, 0); }).join(" + ");
    const latestSessionDay = acute7.slice().reverse().find(function (d) { return d.sessions.length > 0; });

    const steps = [];

    if (latestSessionDay) {
      const s = latestSessionDay.sessions[0];
      const sLoad = calcSessionLoad(s.rpe, s.durationMin);
      steps.push({
        title: `1. sRPE Satu Sesi Contoh (${latestSessionDay.shortLabel})`,
        badge: `${formatNumID(sLoad, 0)} AU`,
        formula: "sRPE Load (AU) = RPE × Durasi (menit)",
        substitution: `= ${formatNumID(s.rpe, s.rpe % 1 === 0 ? 0 : 1)} × ${formatNumID(s.durationMin, 0)} menit = ${formatNumID(sLoad, 0)} AU`
      });
    } else {
      steps.push({
        title: "1. sRPE Satu Sesi Contoh",
        badge: "0 AU",
        formula: "sRPE Load (AU) = RPE × Durasi (menit)",
        substitution: "Belum ada sesi pada 7 hari terakhir."
      });
    }

    steps.push({
      title: `2. Total & Rata-rata Beban 7 Hari (s/d ${formatShortID(endDateStr)})`,
      badge: `${formatNumID(weekly.totalLoad, 0)} AU`,
      formula: "Weekly Load = Σ Load_7hari  |  Mean = Weekly Load ÷ 7",
      substitution: `= ${loadsText} = ${formatNumID(weekly.totalLoad, 0)} AU  |  Mean = ${formatNumID(weekly.totalLoad, 0)} ÷ 7 = ${formatNumID(weekly.meanDaily, 2)} AU/hari`
    });

    const monoText = weekly.monotony !== null
      ? `${formatNumID(weekly.meanDaily, 2)} ÷ ${formatNumID(weekly.sdPop, 2)} = ${formatNumID(weekly.monotony, 2)}`
      : "SD = 0 (monotoni tidak terdefinisi)";
    const strainText = weekly.strain !== null
      ? `${formatNumID(weekly.totalLoad, 0)} × ${formatNumID(weekly.monotony, 2)} = ${formatNumID(weekly.strain, 0)} AU`
      : "–";

    steps.push({
      title: "3. Monotoni & Training Strain (Foster, 1998)",
      badge: weekly.monotony !== null ? formatNumID(weekly.monotony, 2) : "–",
      formula: "Monotony = Mean_7 ÷ STDEV.P_7  |  Strain = Weekly Load × Monotony",
      substitution: `STDEV.P = ${formatNumID(weekly.sdPop, 2)} AU  |  Monotony = ${monoText}  |  Strain = ${strainText}`
    });

    const acwrText = acwr.coupledAcwr !== null
      ? `${formatNumID(acwr.acuteAvg7, 2)} ÷ ${formatNumID(acwr.chronicAvg28, 2)} = ${formatNumID(acwr.coupledAcwr, 2)}`
      : "–";
    const uncText = acwr.uncoupledAcwr !== null
      ? `${formatNumID(acwr.acuteAvg7, 2)} ÷ ${formatNumID(acwr.prior21Avg, 2)} = ${formatNumID(acwr.uncoupledAcwr, 2)}`
      : "–";

    steps.push({
      title: "4. Rasio ACWR 7:28 (Gabbett, 2016) & Uncoupled 7:21 (Lolli dkk., 2019)",
      badge: acwr.coupledAcwr !== null ? formatNumID(acwr.coupledAcwr, 2) : "–",
      formula: "ACWR_coupled = Mean_7 ÷ Mean_28  |  ACWR_uncoupled = Mean_7 ÷ Mean_21_sebelumnya",
      substitution: `Mean_28 = ${formatNumID(acwr.chronicTotal, 0)} ÷ 28 = ${formatNumID(acwr.chronicAvg28, 2)} AU  |  Coupled = ${acwrText}  |  Uncoupled = ${uncText}`
    });

    return steps;
  }

  return {
    RPE_SCALE: RPE_SCALE,
    getRpeMeta: getRpeMeta,
    calcSessionLoad: calcSessionLoad,
    classifySessionLoad: classifySessionLoad,
    addDaysISO: addDaysISO,
    formatShortID: formatShortID,
    formatNumID: formatNumID,
    calcSum: calcSum,
    calcMean: calcMean,
    calcStdPop: calcStdPop,
    getDailyLoadSeries: getDailyLoadSeries,
    calcWeeklyMetrics: calcWeeklyMetrics,
    calcACWR: calcACWR,
    buildAcwrTrendSeries: buildAcwrTrendSeries,
    classifyAcwr: classifyAcwr,
    classifyMonotony: classifyMonotony,
    classifyWeekChange: classifyWeekChange,
    interpretAthlete: interpretAthlete,
    buildRpeZoneDistribution: buildRpeZoneDistribution,
    buildManualAuditSteps: buildManualAuditSteps
  };
});
