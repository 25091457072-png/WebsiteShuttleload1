import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";

/* ==========================================================================
   ShuttleLoad — Monitor Beban Latihan sRPE Bulu Tangkis (B1)
   Versi React JSX Mandiri (Self-Contained, Penyimpanan Lokal + Ekspor/Backup)
   Mahasiswa : Abdul Hafidz Maksum
   Prodi     : D4 Analisis Performa Olahraga, Fakultas Vokasi, UNESA
   Dosen     : Donny Ardy Kusuma
   Rujukan   : Borg (1982), Foster (1998, 2001), Gabbett (2016), Lolli dkk. (2019)
   ========================================================================== */

const STORAGE_KEY = "shuttleload_srpe_state_v1";
const THEME_KEY = "shuttleload_theme_v1";
const DEFAULT_END_DATE = "2026-12-24";
const PAGE_SIZE = 15;

/* ==========================================================================
   1. MESIN PERHITUNGAN ILMIAH sRPE
   ========================================================================== */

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
  { value: 10, label: "Maksimal", zone: "max", zoneLabel: "Maksimal", badge: "badge-danger", color: "#dc2626" },
];

const SESSION_TYPES = [
  "Multi-shuttle & Teknik",
  "Footwork & Kelincahan",
  "Sparring / Matchplay",
  "Conditioning & Kekuatan",
  "Latihan Servis & Net Play",
  "Pemulihan Aktif / Mobility",
  "Pertandingan Turnamen",
];

const SECTORS = [
  "Tunggal Putra",
  "Tunggal Putri",
  "Ganda Putra",
  "Ganda Putri",
  "Ganda Campuran",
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
  const parts = String(isoDate || DEFAULT_END_DATE).split("-").map(Number);
  return new Date(Date.UTC(parts[0] || 2026, (parts[1] || 1) - 1, parts[2] || 1));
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

function formatNumID(value, digits = 0) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return "–";
  }
  return Number(value).toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function formatTimeID(dateObj) {
  if (!dateObj) return "";
  return dateObj.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function calcSum(values) {
  return values.reduce((acc, v) => acc + (Number.isFinite(Number(v)) ? Number(v) : 0), 0);
}

function calcMean(values) {
  if (!values.length) return 0;
  return calcSum(values) / values.length;
}

// Simpangan baku populasi (pembagi n, setara STDEV.P di Excel)
function calcStdPop(values) {
  if (!values.length) return 0;
  const mean = calcMean(values);
  const sumSq = values.reduce((acc, v) => {
    const diff = Number(v) - mean;
    return acc + diff * diff;
  }, 0);
  return Math.sqrt(sumSq / values.length);
}

function getDailyLoadSeries(sessions, athleteId, endDateStr, numDays) {
  const dayMap = new Map();
  sessions.forEach((s) => {
    if (athleteId && s.athleteId !== athleteId) return;
    const key = s.date;
    if (!dayMap.has(key)) dayMap.set(key, []);
    dayMap.get(key).push(s);
  });

  const series = [];
  for (let offset = -(numDays - 1); offset <= 0; offset += 1) {
    const dateStr = addDaysISO(endDateStr, offset);
    const daySessions = dayMap.get(dateStr) || [];
    const totalLoad = daySessions.reduce((acc, s) => acc + calcSessionLoad(s.rpe, s.durationMin), 0);
    series.push({
      date: dateStr,
      shortLabel: formatShortID(dateStr),
      totalLoad: Math.round(totalLoad * 10) / 10,
      sessionCount: daySessions.length,
      sessions: daySessions,
    });
  }
  return series;
}

function calcWeeklyMetrics(daily7) {
  const loads = daily7.map((d) => d.totalLoad);
  const totalLoad = calcSum(loads);
  const meanDaily = calcMean(loads);
  const sdPop = calcStdPop(loads);
  const monotony = sdPop > 0 ? meanDaily / sdPop : null;
  const strain = monotony !== null ? totalLoad * monotony : null;
  const activeDays = loads.filter((v) => v > 0).length;
  const restDays = loads.length - activeDays;
  return { loads, totalLoad, meanDaily, sdPop, monotony, strain, activeDays, restDays };
}

function calcACWR(daily28) {
  const acuteSlice = daily28.slice(-7);
  const prevWeekSlice = daily28.slice(-14, -7);
  const prior21Slice = daily28.slice(0, -7);

  const acuteTotal = calcSum(acuteSlice.map((d) => d.totalLoad));
  const acuteAvg7 = calcMean(acuteSlice.map((d) => d.totalLoad));
  const chronicTotal = calcSum(daily28.map((d) => d.totalLoad));
  const chronicAvg28 = calcMean(daily28.map((d) => d.totalLoad));

  const prior21Avg = calcMean(prior21Slice.map((d) => d.totalLoad));
  const prevWeekTotal = calcSum(prevWeekSlice.map((d) => d.totalLoad));

  const activeDays28 = daily28.filter((d) => d.totalLoad > 0).length;
  const hasFullChronic = activeDays28 >= 10 && chronicAvg28 > 0;

  const coupledAcwr = chronicAvg28 > 0 ? acuteAvg7 / chronicAvg28 : null;
  const uncoupledAcwr = prior21Avg > 0 ? acuteAvg7 / prior21Avg : null;
  const weekChangePct = prevWeekTotal > 0 ? ((acuteTotal - prevWeekTotal) / prevWeekTotal) * 100 : null;

  return {
    acuteTotal,
    acuteAvg7,
    chronicTotal,
    chronicAvg28,
    prior21Avg,
    prevWeekTotal,
    coupledAcwr,
    uncoupledAcwr,
    weekChangePct,
    activeDays28,
    hasFullChronic,
  };
}

function buildAcwrTrendSeries(sessions, athleteId, endDateStr, displayDays) {
  const totalNeeded = displayDays + 27;
  const extended = getDailyLoadSeries(sessions, athleteId, endDateStr, totalNeeded);
  const points = [];

  for (let i = 27; i < extended.length; i += 1) {
    const window28 = extended.slice(i - 27, i + 1);
    const window7 = window28.slice(-7);
    const acwrData = calcACWR(window28);
    const rollingAvg7 = calcMean(window7.map((d) => d.totalLoad));
    points.push({
      date: extended[i].date,
      shortLabel: extended[i].shortLabel,
      dailyLoad: extended[i].totalLoad,
      rollingAvg7,
      acwr: acwrData.coupledAcwr,
      uncoupledAcwr: acwrData.uncoupledAcwr,
      hasFullChronic: acwrData.hasFullChronic,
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
    return { key: "na", label: "Tidak Terdefinisi (SD = 0)", short: "SD=0", badge: "badge-neutral" };
  }
  if (monotonyVal < 1.5) {
    return { key: "good", label: "Variasi Baik (< 1,5)", short: "Baik", badge: "badge-success" };
  }
  if (monotonyVal <= 2.0) {
    return { key: "mod", label: "Monotoni Moderat", short: "Moderat", badge: "badge-warning" };
  }
  return { key: "high", label: "Monotoni Tinggi (> 2,0)", short: "Tinggi", badge: "badge-danger" };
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

  return { acwrCat, monoCat, chgCat, headline, level, recommendations };
}

function buildRpeZoneDistribution(sessions, athleteId, endDateStr, numDays) {
  const startDate = addDaysISO(endDateStr, -(numDays - 1));
  const buckets = [
    { key: "easy", label: "Rendah (RPE 0–3)", color: "#0284c7", swatchClass: "swatch-sky", count: 0 },
    { key: "mod", label: "Sedang (RPE 4–5)", color: "#0d9488", swatchClass: "swatch-teal", count: 0 },
    { key: "hard", label: "Tinggi (RPE 6–7)", color: "#d97706", swatchClass: "swatch-amber", count: 0 },
    { key: "max", label: "Maksimal (RPE 8–10)", color: "#dc2626", swatchClass: "swatch-red", count: 0 },
  ];

  sessions.forEach((s) => {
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

  const loadsText = acute7.map((d) => formatNumID(d.totalLoad, 0)).join(" + ");
  const latestSessionDay = [...acute7].reverse().find((d) => d.sessions.length > 0);
  const steps = [];

  if (latestSessionDay) {
    const s = latestSessionDay.sessions[0];
    const sLoad = calcSessionLoad(s.rpe, s.durationMin);
    steps.push({
      title: `1. sRPE Satu Sesi Contoh (${latestSessionDay.shortLabel})`,
      badge: `${formatNumID(sLoad, 0)} AU`,
      formula: "sRPE Load (AU) = RPE × Durasi (menit)",
      substitution: `= ${formatNumID(s.rpe, s.rpe % 1 === 0 ? 0 : 1)} × ${formatNumID(s.durationMin, 0)} menit = ${formatNumID(sLoad, 0)} AU`,
    });
  } else {
    steps.push({
      title: "1. sRPE Satu Sesi Contoh",
      badge: "0 AU",
      formula: "sRPE Load (AU) = RPE × Durasi (menit)",
      substitution: "Belum ada sesi pada 7 hari terakhir.",
    });
  }

  steps.push({
    title: `2. Total & Rata-rata Beban 7 Hari (s/d ${formatShortID(endDateStr)})`,
    badge: `${formatNumID(weekly.totalLoad, 0)} AU`,
    formula: "Weekly Load = Σ Load_7hari  |  Mean = Weekly Load ÷ 7",
    substitution: `= ${loadsText} = ${formatNumID(weekly.totalLoad, 0)} AU  |  Mean = ${formatNumID(weekly.totalLoad, 0)} ÷ 7 = ${formatNumID(weekly.meanDaily, 2)} AU/hari`,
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
    substitution: `STDEV.P = ${formatNumID(weekly.sdPop, 2)} AU  |  Monotony = ${monoText}  |  Strain = ${strainText}`,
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
    substitution: `Mean_28 = ${formatNumID(acwr.chronicTotal, 0)} ÷ 28 = ${formatNumID(acwr.chronicAvg28, 2)} AU  |  Coupled = ${acwrText}  |  Uncoupled = ${uncText}`,
  });

  return steps;
}

/* ==========================================================================
   2. DATASET UJI SIMULASI BULU TANGKIS (6 Atlet × 28 Hari = 138 Sesi)
   ========================================================================== */

const SIM_ATHLETES = [
  { id: "BT-01", name: "Raka Pratama", sector: "Tunggal Putra", age: 20, gender: "Laki-laki", weightKg: 68, isSimulated: true },
  { id: "BT-02", name: "Nadia Lestari", sector: "Tunggal Putri", age: 19, gender: "Perempuan", weightKg: 54, isSimulated: true },
  { id: "BT-03", name: "Dimas Saputra", sector: "Ganda Putra", age: 22, gender: "Laki-laki", weightKg: 72, isSimulated: true },
  { id: "BT-04", name: "Siti Rahmawati", sector: "Ganda Putri", age: 21, gender: "Perempuan", weightKg: 57, isSimulated: true },
  { id: "BT-05", name: "Fajar Hidayat", sector: "Ganda Campuran", age: 20, gender: "Laki-laki", weightKg: 66, isSimulated: true },
  { id: "BT-06", name: "Aulia Kusuma", sector: "Tunggal Putri", age: 18, gender: "Perempuan", weightKg: 52, isSimulated: true },
];

const PATTERNS = {
  "BT-01": [
    [85, 6, "Multi-shuttle & Teknik", "Pola 6 sudut"], [90, 5, "Footwork & Kelincahan", "Shadow 4 set"], [60, 4, "Latihan Servis & Net Play", "Akurasi servis pendek"], [100, 7, "Sparring / Matchplay", "Game 3 gim"], [75, 5, "Conditioning & Kekuatan", "Core & agility"], [45, 3, "Pemulihan Aktif / Mobility", "Mobility bahu"], null,
    [90, 6, "Multi-shuttle & Teknik", "Transisi serang"], [85, 5, "Footwork & Kelincahan", "Reaksi cepat"], [60, 4, "Latihan Servis & Net Play", "Kontrol netting"], [105, 7, "Sparring / Matchplay", "Simulasi turnamen"], [75, 5, "Conditioning & Kekuatan", "Plyometrics ringan"], [50, 3, "Pemulihan Aktif / Mobility", "Stretching dinamis"], null,
    [90, 6, "Multi-shuttle & Teknik", "Defense smash"], [85, 6, "Footwork & Kelincahan", "Speed endurance"], [60, 4, "Latihan Servis & Net Play", "Servis flick"], [105, 7, "Sparring / Matchplay", "Best of 3"], [80, 5, "Conditioning & Kekuatan", "Kekuatan tungkai"], [45, 3, "Pemulihan Aktif / Mobility", "Recovery aktif"], null,
    [95, 6, "Multi-shuttle & Teknik", "Volume progresif"], [90, 6, "Footwork & Kelincahan", "Interval pendek"], [65, 4, "Latihan Servis & Net Play", "Presisi depan net"], [110, 7, "Sparring / Matchplay", "Uji coba klub"], [80, 5, "Conditioning & Kekuatan", "Stabilitas core"], [50, 3, "Pemulihan Aktif / Mobility", "Pendinginan otot"], null,
  ],
  "BT-02": [
    [75, 5, "Multi-shuttle & Teknik", "Drilling dasar"], [70, 4, "Footwork & Kelincahan", "Tempo sedang"], [50, 3, "Latihan Servis & Net Play", "Teknik kontrol"], [80, 5, "Sparring / Matchplay", "Latih tanding"], [60, 4, "Conditioning & Kekuatan", "Core stabilitas"], null, null,
    [75, 5, "Multi-shuttle & Teknik", "Kombinasi lob-drop"], [70, 5, "Footwork & Kelincahan", "Koordinasi langkah"], [50, 3, "Latihan Servis & Net Play", "Netting silang"], [85, 6, "Sparring / Matchplay", "2 gim penuh"], [60, 4, "Conditioning & Kekuatan", "Upper body ringan"], null, null,
    [80, 5, "Multi-shuttle & Teknik", "Drilling akurasi"], [70, 5, "Footwork & Kelincahan", "Shadow interval"], [55, 4, "Latihan Servis & Net Play", "Servis panjang"], [85, 6, "Sparring / Matchplay", "Evaluasi taktik"], [65, 4, "Conditioning & Kekuatan", "Daya tahan dasar"], null, null,
    [95, 7, "Multi-shuttle & Teknik", "Tambahan porsi TC"], [90, 7, "Footwork & Kelincahan", "High-intensity drill"], [75, 6, "Sparring / Matchplay", "Spars intens"], [100, 8, "Pertandingan Turnamen", "Uji coba berat"], [85, 6, "Multi-shuttle & Teknik", "Pegal bahu ringan"], [55, 4, "Conditioning & Kekuatan", "Sirkuit ringan"], null,
  ],
  "BT-03": [
    [80, 5, "Multi-shuttle & Teknik", "Pola ganda cepat"], [70, 5, "Footwork & Kelincahan", "Rotasi depan-belakang"], [90, 5, "Sparring / Matchplay", "Game rutin"], [60, 4, "Conditioning & Kekuatan", "Latihan beban sedang"], [85, 5, "Multi-shuttle & Teknik", "Drive rally"], [75, 4, "Latihan Servis & Net Play", "Refleks drive"], [60, 4, "Sparring / Matchplay", "Fun match"],
    [80, 5, "Multi-shuttle & Teknik", "Intercept net"], [70, 5, "Footwork & Kelincahan", "Shadow ganda"], [90, 5, "Sparring / Matchplay", "Game rutin"], [65, 4, "Conditioning & Kekuatan", "Circuit training"], [85, 5, "Multi-shuttle & Teknik", "Smash berulang"], [75, 4, "Latihan Servis & Net Play", "Servis & third shot"], [60, 4, "Sparring / Matchplay", "Internal game"],
    [80, 5, "Multi-shuttle & Teknik", "Pertahanan datar"], [70, 5, "Footwork & Kelincahan", "Side shuffle"], [90, 5, "Sparring / Matchplay", "Game rutin"], [65, 4, "Conditioning & Kekuatan", "Endurance core"], [85, 5, "Multi-shuttle & Teknik", "Drive cepat"], [75, 4, "Latihan Servis & Net Play", "Kontrol depan"], [60, 4, "Sparring / Matchplay", "Sparring rutin"],
    [90, 6, "Multi-shuttle & Teknik", "Rotasi serang"], [70, 4, "Footwork & Kelincahan", "Shadow rutin"], [95, 5, "Sparring / Matchplay", "Game harian"], [60, 4, "Conditioning & Kekuatan", "Beban moderat"], [85, 5, "Multi-shuttle & Teknik", "Drive & block"], [70, 4, "Latihan Servis & Net Play", "Pola servis"], [55, 4, "Sparring / Matchplay", "Evaluasi mingguan"],
  ],
  "BT-04": [
    [90, 6, "Multi-shuttle & Teknik", "Porsi penuh"], [85, 6, "Footwork & Kelincahan", "Agility ladder"], [65, 5, "Latihan Servis & Net Play", "Pola pembukaan"], [95, 7, "Sparring / Matchplay", "3 gim intens"], [70, 5, "Conditioning & Kekuatan", "Beban tungkai"], null, null,
    [90, 6, "Multi-shuttle & Teknik", "Drilling serangan"], [85, 6, "Footwork & Kelincahan", "Shadow cepat"], [70, 5, "Latihan Servis & Net Play", "Servis presisi"], [100, 7, "Sparring / Matchplay", "Sparring ganda"], [75, 5, "Conditioning & Kekuatan", "Power core"], null, null,
    [90, 6, "Multi-shuttle & Teknik", "Porsi normal"], [85, 5, "Footwork & Kelincahan", "Tempo sedang"], [60, 4, "Latihan Servis & Net Play", "Kontrol bola"], [90, 6, "Sparring / Matchplay", "Engkel terasa kaku"], [60, 4, "Pemulihan Aktif / Mobility", "Kurangi beban"], null, null,
    [60, 4, "Latihan Servis & Net Play", "Teknik statis"], [50, 3, "Pemulihan Aktif / Mobility", "Fase pemulihan engkel"], null, [65, 4, "Footwork & Kelincahan", "Gerak terbatas"], [55, 3, "Pemulihan Aktif / Mobility", "Mobilitas & keseimbangan"], [45, 3, "Latihan Servis & Net Play", "Netting ringan"], null,
  ],
  "BT-05": [
    [75, 5, "Multi-shuttle & Teknik", "Koordinasi campuran"], [70, 5, "Footwork & Kelincahan", "Pola pindah posisi"], [60, 4, "Latihan Servis & Net Play", "Return servis"], [85, 6, "Sparring / Matchplay", "2 gim evaluasi"], [65, 4, "Conditioning & Kekuatan", "Stabilitas pinggul"], null, null,
    [75, 5, "Multi-shuttle & Teknik", "Transisi belakang-depan"], [70, 5, "Footwork & Kelincahan", "Reaksi bola cepat"], [60, 4, "Latihan Servis & Net Play", "Variasi flick"], [85, 6, "Sparring / Matchplay", "Spars internal"], [65, 4, "Conditioning & Kekuatan", "Core endurance"], null, null,
    [80, 5, "Multi-shuttle & Teknik", "Pola tekan tengah"], [75, 5, "Footwork & Kelincahan", "Split-step drill"], [60, 4, "Latihan Servis & Net Play", "Akurasi drop"], [85, 6, "Sparring / Matchplay", "Best of 3"], [70, 5, "Conditioning & Kekuatan", "Agility & power"], null, null,
    [90, 6, "Multi-shuttle & Teknik", "Intensitas naik"], [85, 6, "Footwork & Kelincahan", "Interval cepat"], [80, 5, "Sparring / Matchplay", "Matchplay ketat"], [95, 7, "Sparring / Matchplay", "Simulasi turnamen"], [75, 5, "Conditioning & Kekuatan", "Beban meningkat"], [55, 4, "Pemulihan Aktif / Mobility", "Stretching aktif"], null,
  ],
  "BT-06": [
    [85, 6, "Multi-shuttle & Teknik", "Akurasi lob-smash"], [50, 3, "Latihan Servis & Net Play", "Teknik halus"], [90, 7, "Sparring / Matchplay", "Game kompetitif"], [45, 3, "Pemulihan Aktif / Mobility", "Mobility panggul"], [80, 6, "Footwork & Kelincahan", "Shadow interval"], [60, 4, "Conditioning & Kekuatan", "Core & shoulder"], null,
    [85, 6, "Multi-shuttle & Teknik", "Pertahanan silang"], [55, 3, "Latihan Servis & Net Play", "Kontrol tempo"], [95, 7, "Sparring / Matchplay", "Simulasi skor"], [40, 2, "Pemulihan Aktif / Mobility", "Recovery aktif"], [85, 6, "Footwork & Kelincahan", "Kelincahan 6 titik"], [60, 4, "Conditioning & Kekuatan", "Kekuatan kaki"], null,
    [90, 6, "Multi-shuttle & Teknik", "Serangan beruntun"], [50, 3, "Latihan Servis & Net Play", "Servis pendek"], [90, 7, "Sparring / Matchplay", "Evaluasi pola main"], [45, 3, "Pemulihan Aktif / Mobility", "Foam rolling"], [80, 6, "Footwork & Kelincahan", "Speed drill"], [60, 4, "Conditioning & Kekuatan", "Plyometric ringan"], null,
    [85, 6, "Multi-shuttle & Teknik", "Konsistensi stroke"], [55, 3, "Latihan Servis & Net Play", "Presisi netting"], [95, 7, "Sparring / Matchplay", "Matchplay 3 gim"], [45, 2, "Pemulihan Aktif / Mobility", "Stretching penuh"], [80, 6, "Footwork & Kelincahan", "Footwork reaktif"], [55, 4, "Conditioning & Kekuatan", "Stabilisasi bahu"], null,
  ],
};

function createSimulationDataset(endDate = DEFAULT_END_DATE) {
  const athletes = SIM_ATHLETES.map((a) => ({ ...a }));
  const sessions = [];
  let counter = 1;

  athletes.forEach((athlete) => {
    const pattern = PATTERNS[athlete.id] || [];
    pattern.forEach((entry, idx) => {
      if (!entry) return;
      const offset = idx - (pattern.length - 1);
      sessions.push({
        id: `SIM-${String(counter).padStart(4, "0")}`,
        athleteId: athlete.id,
        date: addDaysISO(endDate, offset),
        durationMin: entry[0],
        rpe: entry[1],
        type: entry[2],
        notes: `${entry[3]} [SIMULASI]`,
        isSimulated: true,
      });
      counter += 1;
    });
  });

  return { athletes, sessions, endDate };
}

/* ==========================================================================
   3. PENYIMPANAN (localStorage) & EKSPOR CSV / JSON
   ========================================================================== */

function getLatestDateFromSessions(sessions) {
  if (!sessions || !sessions.length) return DEFAULT_END_DATE;
  return sessions.reduce((max, s) => (s.date > max ? s.date : max), sessions[0].date);
}

function loadInitialState() {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.athletes) && Array.isArray(parsed.sessions)) {
          return {
            athletes: parsed.athletes,
            sessions: parsed.sessions,
            analysisEndDate: parsed.analysisEndDate || getLatestDateFromSessions(parsed.sessions),
            storageAvailable: true,
            source: "localStorage",
          };
        }
      }
    }
  } catch {
    // Abaikan error storage dan fallback ke simulasi
  }
  const sim = createSimulationDataset(DEFAULT_END_DATE);
  return {
    athletes: sim.athletes,
    sessions: sim.sessions,
    analysisEndDate: sim.endDate,
    storageAvailable: typeof window !== "undefined" && !!window.localStorage,
    source: "simulation",
  };
}

function loadInitialTheme() {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
    }
  } catch {
    // Abaikan
  }
  return "light";
}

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
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportSessionsCsv(athletes, sessions) {
  const athleteMap = new Map(athletes.map((a) => [a.id, a]));
  const sorted = [...sessions].sort((a, b) =>
    a.date !== b.date ? a.date.localeCompare(b.date) : a.athleteId.localeCompare(b.athleteId)
  );
  const header = [
    "ID_Sesi", "Tanggal", "ID_Atlet", "Nama_Atlet", "Nomor_Spesialisasi",
    "Jenis_Sesi", "Durasi_Menit", "RPE_CR10", "Beban_sRPE_AU", "Catatan", "Status_Data",
  ];
  const lines = [header.join(",")];
  sorted.forEach((s) => {
    const a = athleteMap.get(s.athleteId) || {};
    const load = calcSessionLoad(s.rpe, s.durationMin);
    lines.push([
      s.id, s.date, s.athleteId, a.name || "Tidak diketahui", a.sector || "-",
      s.type || "-", s.durationMin, s.rpe, load, s.notes || "", s.isSimulated ? "SIMULASI" : "ASLI",
    ].map(escapeCsvCell).join(","));
  });
  const stamp = new Date().toISOString().slice(0, 10);
  triggerDownload(`shuttleload_sesi_srpe_${stamp}.csv`, "\uFEFF" + lines.join("\r\n"), "text/csv;charset=utf-8;");
}

function exportSummaryCsv(athletes, sessions, endDate) {
  const header = [
    "ID_Atlet", "Nama_Atlet", "Nomor_Spesialisasi", "Tanggal_Akhir", "Total_7Hari_AU",
    "Rata2_7Hari_AU", "SD_Populasi_7Hari_AU", "Monotoni_AU", "Strain_AU",
    "Rata2_28Hari_AU", "ACWR_Coupled_7_28", "ACWR_Uncoupled_7_21",
    "Perubahan_Mingguan_Persen", "Kategori_ACWR", "Status_Data",
  ];
  const lines = [header.join(",")];
  athletes.forEach((a) => {
    const daily28 = getDailyLoadSeries(sessions, a.id, endDate, 28);
    const weekly = calcWeeklyMetrics(daily28.slice(-7));
    const acwr = calcACWR(daily28);
    const cat = classifyAcwr(acwr.coupledAcwr, acwr.hasFullChronic);
    lines.push([
      a.id, a.name, a.sector, endDate, weekly.totalLoad.toFixed(1), weekly.meanDaily.toFixed(2),
      weekly.sdPop.toFixed(2), weekly.monotony !== null ? weekly.monotony.toFixed(2) : "",
      weekly.strain !== null ? weekly.strain.toFixed(1) : "", acwr.chronicAvg28.toFixed(2),
      acwr.coupledAcwr !== null ? acwr.coupledAcwr.toFixed(2) : "",
      acwr.uncoupledAcwr !== null ? acwr.uncoupledAcwr.toFixed(2) : "",
      acwr.weekChangePct !== null ? acwr.weekChangePct.toFixed(1) : "",
      cat.label, a.isSimulated ? "SIMULASI" : "ASLI",
    ].map(escapeCsvCell).join(","));
  });
  triggerDownload(`shuttleload_rekap_tim_${endDate}.csv`, "\uFEFF" + lines.join("\r\n"), "text/csv;charset=utf-8;");
}

function exportJsonBackup(athletes, sessions, analysisEndDate) {
  const payload = {
    app: "ShuttleLoad B1 sRPE Bulu Tangkis",
    author: "Abdul Hafidz Maksum",
    version: "jsx-1.0",
    exportedAt: new Date().toISOString(),
    analysisEndDate,
    athletes,
    sessions,
  };
  const stamp = new Date().toISOString().slice(0, 10);
  triggerDownload(`shuttleload_backup_${stamp}.json`, JSON.stringify(payload, null, 2), "application/json");
}

function validateImportedRecord(parsed) {
  if (!parsed || !Array.isArray(parsed.athletes) || !Array.isArray(parsed.sessions)) {
    throw new Error("Struktur JSON harus memuat array athletes dan sessions.");
  }
  const athletes = parsed.athletes
    .filter((a) => a && typeof a.id === "string" && typeof a.name === "string")
    .map((a) => ({
      id: a.id,
      name: a.name.trim(),
      sector: typeof a.sector === "string" ? a.sector : "Tunggal Putra",
      age: Number.isFinite(Number(a.age)) ? Number(a.age) : 20,
      gender: a.gender === "Perempuan" ? "Perempuan" : "Laki-laki",
      weightKg: a.weightKg === null || a.weightKg === undefined || a.weightKg === "" ? null : Number(a.weightKg),
      isSimulated: Boolean(a.isSimulated),
    }));

  const athleteIds = new Set(athletes.map((a) => a.id));
  const sessions = parsed.sessions
    .filter((s) => s && typeof s.id === "string" && athleteIds.has(s.athleteId) && typeof s.date === "string")
    .map((s) => ({
      id: s.id,
      athleteId: s.athleteId,
      date: s.date,
      durationMin: Math.max(0, Number(s.durationMin) || 0),
      rpe: Math.max(0, Math.min(10, Number(s.rpe) || 0)),
      type: typeof s.type === "string" ? s.type : SESSION_TYPES[0],
      notes: typeof s.notes === "string" ? s.notes : "",
      isSimulated: Boolean(s.isSimulated),
    }));

  return { athletes, sessions };
}

/* ==========================================================================
   4. IKON SVG RINGAN
   ========================================================================== */

const IconShuttle = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 19a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />
    <path d="M10 19 5 4h4l3 11 3-11h4l-5 15" />
    <path d="M6.8 9h10.4" />
  </svg>
);

const IconHome = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 10.5 12 3l9 7.5" />
    <path d="M5 10v10h14V10" />
  </svg>
);

const IconPlusCircle = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v8M8 12h8" />
  </svg>
);

const IconChart = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 3v18h18" />
    <path d="m7 15 4-4 4 3 5-7" />
  </svg>
);

const IconTable = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M3 10h18M9 10v10" />
  </svg>
);

const IconBook = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
  </svg>
);

const IconMoon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </svg>
);

const IconSun = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
  </svg>
);

const IconSave = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
    <path d="M17 21v-8H7v8M7 3v5h8" />
  </svg>
);

const IconPrint = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 9V2h12v7" />
    <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
    <rect x="6" y="14" width="12" height="8" />
  </svg>
);

const IconDownload = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);

const IconFileText = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
  </svg>
);

/* ==========================================================================
   5. GRAFIK INTERAKTIF CANVAS 2D HiDPI (Otomatis Responsif + Tooltip)
   ========================================================================== */

function getChartPalette(isDark) {
  return {
    text: isDark ? "#cbd5e1" : "#334155",
    muted: isDark ? "#94a3b8" : "#64748b",
    grid: isDark ? "rgba(148, 163, 184, 0.16)" : "rgba(100, 116, 139, 0.18)",
    axis: isDark ? "#33486e" : "#cbd5e1",
    bg: isDark ? "#111b2e" : "#ffffff",
    barTeal: isDark ? "#2dd4bf" : "#0d9488",
    barTealDim: isDark ? "rgba(45, 212, 191, 0.25)" : "rgba(13, 148, 136, 0.2)",
    lineAmber: isDark ? "#fbbf24" : "#d97706",
    lineSky: isDark ? "#38bdf8" : "#0284c7",
    lineViolet: isDark ? "#a78bfa" : "#7c3aed",
    bandGreen: isDark ? "rgba(34, 197, 94, 0.16)" : "rgba(21, 128, 61, 0.12)",
    bandAmber: isDark ? "rgba(245, 158, 11, 0.14)" : "rgba(217, 119, 6, 0.11)",
    bandRed: isDark ? "rgba(239, 68, 68, 0.16)" : "rgba(185, 28, 28, 0.11)",
    borderGreen: isDark ? "rgba(74, 222, 128, 0.55)" : "rgba(21, 128, 61, 0.45)",
    borderRed: isDark ? "rgba(248, 113, 113, 0.65)" : "rgba(185, 28, 28, 0.55)",
  };
}

function niceMax(val, minTop = 100) {
  const target = Math.max(val || 0, minTop);
  const exp = Math.pow(10, Math.floor(Math.log10(target)));
  const frac = target / exp;
  let nice = 10;
  if (frac <= 1) nice = 1;
  else if (frac <= 2) nice = 2;
  else if (frac <= 2.5) nice = 2.5;
  else if (frac <= 5) nice = 5;
  return nice * exp;
}

function prepCanvas(canvas, container) {
  const width = Math.max(240, Math.floor(container?.clientWidth || canvas.clientWidth || 320));
  const height = Math.max(180, Math.floor(container?.clientHeight || canvas.clientHeight || 250));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return { ctx, width, height };
}

function drawEmptyMessage(ctx, width, height, pal, message) {
  ctx.fillStyle = pal.muted;
  ctx.font = "600 13px Inter, Segoe UI, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(message, width / 2, height / 2);
}

function useCanvasChart(drawFn, deps, onTooltip) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const hitRef = useRef({ type: "xy", items: [], tolerance: 16 });
  const [sizeTick, setSizeTick] = useState(0);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    let rafId = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => setSizeTick((t) => t + 1));
    });
    ro.observe(el);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const { ctx, width, height } = prepCanvas(canvas, wrap);
    hitRef.current = drawFn(ctx, width, height) || { type: "xy", items: [], tolerance: 16 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, sizeTick]);

  const handlePointer = useCallback(
    (evt) => {
      const store = hitRef.current;
      const canvas = canvasRef.current;
      if (!canvas || !store || !store.items.length) {
        onTooltip(null);
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const x = evt.clientX - rect.left;
      const y = evt.clientY - rect.top;
      let match = null;

      if (store.type === "donut") {
        const dx = x - store.cx;
        const dy = y - store.cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist >= store.innerR && dist <= store.outerR) {
          let angle = Math.atan2(dy, dx);
          if (angle < -Math.PI / 2) angle += Math.PI * 2;
          match = store.items.find((s) => angle >= s.startAngle && angle <= s.endAngle) || null;
        }
      } else {
        let bestDist = Infinity;
        store.items.forEach((item) => {
          const d = Math.abs(x - item.x);
          if (d < bestDist && d <= store.tolerance) {
            bestDist = d;
            match = item;
          }
        });
      }

      if (match) {
        onTooltip({
          x: evt.clientX,
          y: evt.clientY,
          title: match.title,
          lines: match.lines,
        });
      } else {
        onTooltip(null);
      }
    },
    [onTooltip]
  );

  return {
    wrapRef,
    canvasRef,
    handlers: {
      onPointerMove: handlePointer,
      onPointerDown: handlePointer,
      onPointerLeave: () => onTooltip(null),
    },
  };
}

function DailyLoadChart({ trendPoints, isDark, onTooltip }) {
  const { wrapRef, canvasRef, handlers } = useCanvasChart(
    (ctx, width, height) => {
      const pal = getChartPalette(isDark);
      if (!trendPoints || !trendPoints.length) {
        drawEmptyMessage(ctx, width, height, pal, "Belum ada data beban harian.");
        return { type: "xy", items: [], tolerance: 16 };
      }

      const pad = { top: 20, right: 16, bottom: 38, left: 48 };
      const plotW = width - pad.left - pad.right;
      const plotH = height - pad.top - pad.bottom;
      const rawMax = Math.max(...trendPoints.map((p) => Math.max(p.dailyLoad, p.rollingAvg7)));
      const yMax = niceMax(rawMax * 1.15, 400);
      const ySteps = 4;

      ctx.font = "500 11px Inter, Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (let i = 0; i <= ySteps; i += 1) {
        const val = (yMax / ySteps) * i;
        const y = pad.top + plotH - (val / yMax) * plotH;
        ctx.strokeStyle = i === 0 ? pal.axis : pal.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(width - pad.right, y);
        ctx.stroke();
        ctx.fillStyle = pal.muted;
        ctx.fillText(formatNumID(Math.round(val), 0), pad.left - 7, y);
      }

      const n = trendPoints.length;
      const slotW = plotW / n;
      const barW = Math.max(4, Math.min(28, slotW * 0.66));
      const stepLabel = n <= 8 ? 1 : n <= 15 ? 2 : Math.ceil(n / 7);
      const hitItems = [];

      ctx.textAlign = "center";
      ctx.textBaseline = "top";

      trendPoints.forEach((p, i) => {
        const cx = pad.left + slotW * i + slotW / 2;
        const barH = Math.max(0, (p.dailyLoad / yMax) * plotH);
        const y = pad.top + plotH - barH;
        ctx.fillStyle = p.dailyLoad > 0 ? pal.barTeal : pal.barTealDim;
        if (barH > 0) {
          const r = Math.min(4, barW / 2, barH);
          ctx.beginPath();
          ctx.moveTo(cx - barW / 2, pad.top + plotH);
          ctx.lineTo(cx - barW / 2, y + r);
          ctx.quadraticCurveTo(cx - barW / 2, y, cx - barW / 2 + r, y);
          ctx.lineTo(cx + barW / 2 - r, y);
          ctx.quadraticCurveTo(cx + barW / 2, y, cx + barW / 2, y + r);
          ctx.lineTo(cx + barW / 2, pad.top + plotH);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(cx - barW / 2, pad.top + plotH - 2, barW, 2);
        }

        if (i % stepLabel === 0 || i === n - 1) {
          ctx.fillStyle = pal.muted;
          ctx.font = "500 10.5px Inter, Segoe UI, system-ui, sans-serif";
          ctx.fillText(p.shortLabel, cx, pad.top + plotH + 9);
        }

        hitItems.push({
          x: cx,
          title: p.shortLabel,
          lines: [
            `Beban Harian: ${formatNumID(p.dailyLoad, 0)} AU`,
            `Rata-rata 7 Hari: ${formatNumID(p.rollingAvg7, 1)} AU`,
          ],
        });
      });

      ctx.strokeStyle = pal.lineAmber;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      trendPoints.forEach((p, i) => {
        const cx = pad.left + slotW * i + slotW / 2;
        const y = pad.top + plotH - (p.rollingAvg7 / yMax) * plotH;
        if (i === 0) ctx.moveTo(cx, y);
        else ctx.lineTo(cx, y);
      });
      ctx.stroke();

      const lastIdx = trendPoints.length - 1;
      const lx = pad.left + slotW * lastIdx + slotW / 2;
      const ly = pad.top + plotH - (trendPoints[lastIdx].rollingAvg7 / yMax) * plotH;
      ctx.fillStyle = pal.lineAmber;
      ctx.beginPath();
      ctx.arc(lx, ly, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pal.muted;
      ctx.font = "600 10px Inter, Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("AU", pad.left + 2, 10);

      return { type: "xy", items: hitItems, tolerance: Math.max(12, slotW * 0.6) };
    },
    [trendPoints, isDark],
    onTooltip
  );

  return (
    <div className="sl-chart-wrap" ref={wrapRef}>
      <canvas ref={canvasRef} className="sl-chart-canvas" aria-label="Grafik beban latihan harian dan rata-rata bergerak 7 hari" {...handlers} />
    </div>
  );
}

function AcwrTrendChart({ trendPoints, isDark, onTooltip }) {
  const { wrapRef, canvasRef, handlers } = useCanvasChart(
    (ctx, width, height) => {
      const pal = getChartPalette(isDark);
      const valid = (trendPoints || []).filter((p) => p.acwr !== null);
      if (!valid.length) {
        drawEmptyMessage(ctx, width, height, pal, "Belum cukup riwayat untuk menghitung ACWR.");
        return { type: "xy", items: [], tolerance: 16 };
      }

      const pad = { top: 20, right: 16, bottom: 38, left: 44 };
      const plotW = width - pad.left - pad.right;
      const plotH = height - pad.top - pad.bottom;
      const maxAcwrData = Math.max(...valid.map((p) => p.acwr));
      const yMax = Math.max(1.8, Math.ceil((maxAcwrData + 0.2) * 5) / 5);
      const yToPx = (v) => pad.top + plotH - (v / yMax) * plotH;

      ctx.fillStyle = pal.bandRed;
      ctx.fillRect(pad.left, yToPx(yMax), plotW, yToPx(1.5) - yToPx(yMax));
      ctx.fillStyle = pal.bandAmber;
      ctx.fillRect(pad.left, yToPx(1.5), plotW, yToPx(1.3) - yToPx(1.5));
      ctx.fillStyle = pal.bandGreen;
      ctx.fillRect(pad.left, yToPx(1.3), plotW, yToPx(0.8) - yToPx(1.3));

      const ticks = [0, 0.4, 0.8, 1.0, 1.3, 1.5, yMax];
      ctx.font = "500 10.5px Inter, Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ticks.forEach((t, idx) => {
        if (idx > 0 && Math.abs(t - ticks[idx - 1]) < 0.08) return;
        const y = yToPx(t);
        ctx.beginPath();
        if (t === 0.8 || t === 1.3) {
          ctx.strokeStyle = pal.borderGreen;
          ctx.setLineDash([4, 4]);
        } else if (t === 1.5) {
          ctx.strokeStyle = pal.borderRed;
          ctx.setLineDash([4, 4]);
        } else {
          ctx.strokeStyle = t === 0 ? pal.axis : pal.grid;
          ctx.setLineDash([]);
        }
        ctx.lineWidth = 1;
        ctx.moveTo(pad.left, y);
        ctx.lineTo(width - pad.right, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = pal.muted;
        ctx.fillText(formatNumID(t, 1), pad.left - 6, y);
      });

      const n = trendPoints.length;
      const stepX = n > 1 ? plotW / (n - 1) : plotW;
      const stepLabel = n <= 8 ? 1 : n <= 15 ? 2 : Math.ceil(n / 7);
      const hitItems = [];

      ctx.strokeStyle = pal.lineSky;
      ctx.lineWidth = 2.5;
      ctx.lineJoin = "round";
      let started = false;
      ctx.beginPath();
      trendPoints.forEach((p, i) => {
        if (p.acwr === null) return;
        const x = n > 1 ? pad.left + stepX * i : pad.left + plotW / 2;
        const y = yToPx(Math.min(yMax, p.acwr));
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      });
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      trendPoints.forEach((p, i) => {
        const x = n > 1 ? pad.left + stepX * i : pad.left + plotW / 2;
        if (i % stepLabel === 0 || i === n - 1) {
          ctx.fillStyle = pal.muted;
          ctx.font = "500 10.5px Inter, Segoe UI, system-ui, sans-serif";
          ctx.fillText(p.shortLabel, x, pad.top + plotH + 9);
        }
        if (p.acwr !== null) {
          const y = yToPx(Math.min(yMax, p.acwr));
          const cat = classifyAcwr(p.acwr, p.hasFullChronic);
          if (n <= 15 || i % 2 === 0 || i === n - 1) {
            ctx.fillStyle = cat.color;
            ctx.beginPath();
            ctx.arc(x, y, i === n - 1 ? 5 : 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
          hitItems.push({
            x,
            title: p.shortLabel,
            lines: [
              `ACWR 7:28: ${formatNumID(p.acwr, 2)} (${cat.short})`,
              `Uncoupled 7:21: ${formatNumID(p.uncoupledAcwr, 2)}`,
            ],
          });
        }
      });

      ctx.fillStyle = pal.muted;
      ctx.font = "600 10px Inter, Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Rasio", pad.left + 2, 10);

      return { type: "xy", items: hitItems, tolerance: Math.max(12, stepX * 0.65) };
    },
    [trendPoints, isDark],
    onTooltip
  );

  return (
    <div className="sl-chart-wrap" ref={wrapRef}>
      <canvas ref={canvasRef} className="sl-chart-canvas" aria-label="Grafik tren ACWR terhadap zona optimal dan risiko" {...handlers} />
    </div>
  );
}

function TeamCompareChart({ items, teamAvg, isDark, onTooltip }) {
  const { wrapRef, canvasRef, handlers } = useCanvasChart(
    (ctx, width, height) => {
      const pal = getChartPalette(isDark);
      if (!items || !items.length) {
        drawEmptyMessage(ctx, width, height, pal, "Belum ada atlet terdaftar.");
        return { type: "xy", items: [], tolerance: 16 };
      }

      const pad = { top: 24, right: 16, bottom: 52, left: 52 };
      const plotW = width - pad.left - pad.right;
      const plotH = height - pad.top - pad.bottom;
      const maxVal = Math.max(teamAvg || 0, ...items.map((it) => it.weeklyLoad));
      const yMax = niceMax(maxVal * 1.15, 1000);
      const ySteps = 4;

      ctx.font = "500 11px Inter, Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (let i = 0; i <= ySteps; i += 1) {
        const val = (yMax / ySteps) * i;
        const y = pad.top + plotH - (val / yMax) * plotH;
        ctx.strokeStyle = i === 0 ? pal.axis : pal.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(width - pad.right, y);
        ctx.stroke();
        ctx.fillStyle = pal.muted;
        ctx.fillText(formatNumID(Math.round(val), 0), pad.left - 7, y);
      }

      const n = items.length;
      const slotW = plotW / n;
      const barW = Math.max(16, Math.min(48, slotW * 0.58));
      const hitItems = [];

      items.forEach((it, i) => {
        const cx = pad.left + slotW * i + slotW / 2;
        const barH = Math.max(0, (it.weeklyLoad / yMax) * plotH);
        const y = pad.top + plotH - barH;
        ctx.fillStyle = it.color;
        if (barH > 0) {
          const r = Math.min(6, barW / 2, barH);
          ctx.beginPath();
          ctx.moveTo(cx - barW / 2, pad.top + plotH);
          ctx.lineTo(cx - barW / 2, y + r);
          ctx.quadraticCurveTo(cx - barW / 2, y, cx - barW / 2 + r, y);
          ctx.lineTo(cx + barW / 2 - r, y);
          ctx.quadraticCurveTo(cx + barW / 2, y, cx + barW / 2, y + r);
          ctx.lineTo(cx + barW / 2, pad.top + plotH);
          ctx.closePath();
          ctx.fill();
        }
        if (it.isSelected) {
          ctx.strokeStyle = pal.text;
          ctx.lineWidth = 2;
          ctx.strokeRect(cx - barW / 2 - 2, y - 2, barW + 4, barH + 2);
        }

        ctx.fillStyle = pal.text;
        ctx.font = "700 10.5px Inter, Segoe UI, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(formatNumID(it.weeklyLoad, 0), cx, y - 4);

        const firstName = it.name.split(" ")[0];
        ctx.fillStyle = it.isSelected ? pal.text : pal.muted;
        ctx.font = it.isSelected ? "700 11px Inter, Segoe UI, system-ui, sans-serif" : "500 10.5px Inter, Segoe UI, system-ui, sans-serif";
        ctx.textBaseline = "top";
        ctx.fillText(firstName, cx, pad.top + plotH + 9);
        ctx.fillStyle = pal.muted;
        ctx.font = "500 9.5px Inter, Segoe UI, system-ui, sans-serif";
        ctx.fillText(it.acwrShort, cx, pad.top + plotH + 24);

        hitItems.push({
          x: cx,
          title: it.name,
          lines: [
            `Beban 7 Hari: ${formatNumID(it.weeklyLoad, 0)} AU`,
            `ACWR: ${formatNumID(it.acwr, 2)} (${it.acwrLabel})`,
          ],
        });
      });

      if (teamAvg > 0) {
        const avgY = pad.top + plotH - (teamAvg / yMax) * plotH;
        ctx.strokeStyle = pal.lineViolet;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(pad.left, avgY);
        ctx.lineTo(width - pad.right, avgY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = pal.lineViolet;
        ctx.font = "700 10.5px Inter, Segoe UI, system-ui, sans-serif";
        ctx.textAlign = "right";
        ctx.textBaseline = "bottom";
        ctx.fillText(`Rata-rata: ${formatNumID(Math.round(teamAvg), 0)} AU`, width - pad.right, avgY - 3);
      }

      return { type: "xy", items: hitItems, tolerance: Math.max(20, slotW * 0.55) };
    },
    [items, teamAvg, isDark],
    onTooltip
  );

  return (
    <div className="sl-chart-wrap sl-chart-wrap-tall" ref={wrapRef}>
      <canvas ref={canvasRef} className="sl-chart-canvas" aria-label="Grafik perbandingan beban mingguan antaratlet" {...handlers} />
    </div>
  );
}

function RpeDonutChart({ buckets, isDark, onTooltip }) {
  const { wrapRef, canvasRef, handlers } = useCanvasChart(
    (ctx, width, height) => {
      const pal = getChartPalette(isDark);
      const total = (buckets || []).reduce((acc, b) => acc + b.count, 0);
      if (!total) {
        drawEmptyMessage(ctx, width, height, pal, "Belum ada sesi dalam 28 hari.");
        return { type: "donut", items: [], cx: 0, cy: 0, innerR: 0, outerR: 0 };
      }

      const cx = width / 2;
      const cy = height / 2;
      const outerR = Math.min(width, height) * 0.41;
      const innerR = outerR * 0.6;
      let start = -Math.PI / 2;
      const slices = [];

      buckets.forEach((b) => {
        if (b.count <= 0) return;
        const sweep = (b.count / total) * Math.PI * 2;
        const end = start + sweep;
        ctx.beginPath();
        ctx.arc(cx, cy, outerR, start, end);
        ctx.arc(cx, cy, innerR, end, start, true);
        ctx.closePath();
        ctx.fillStyle = b.color;
        ctx.fill();
        ctx.strokeStyle = pal.bg;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        const pct = (b.count / total) * 100;
        slices.push({
          startAngle: start,
          endAngle: end,
          title: b.label,
          lines: [`Jumlah Sesi: ${b.count} (${formatNumID(pct, 1)}%)`],
        });
        start = end;
      });

      ctx.fillStyle = pal.text;
      ctx.font = "800 22px Inter, Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(total), cx, cy - 8);
      ctx.fillStyle = pal.muted;
      ctx.font = "600 11px Inter, Segoe UI, system-ui, sans-serif";
      ctx.fillText("Total Sesi", cx, cy + 12);

      return { type: "donut", items: slices, cx, cy, innerR, outerR };
    },
    [buckets, isDark],
    onTooltip
  );

  return (
    <div className="sl-chart-wrap sl-chart-wrap-donut" ref={wrapRef}>
      <canvas ref={canvasRef} className="sl-chart-canvas" aria-label="Grafik donut distribusi zona intensitas RPE" {...handlers} />
    </div>
  );
}

/* ==========================================================================
   6. STYLESHEET SCOPED (NOL FILE CSS EKSTERNAL)
   ========================================================================== */

const STYLES = `
.sl-root {
  --bg-page: #f3f6fa;
  --bg-surface: #ffffff;
  --bg-elevated: #f8fafc;
  --bg-muted: #e8eef5;
  --bg-hover: #eef3f9;
  --text-primary: #0f172a;
  --text-secondary: #334155;
  --text-muted: #64748b;
  --border-color: #dbe3ee;
  --border-strong: #c2cedf;
  --accent: #0f766e;
  --accent-bright: #0d9488;
  --accent-hover: #115e59;
  --accent-soft: #ccfbf1;
  --accent-text: #0f766e;
  --info: #0369a1;
  --info-soft: #e0f2fe;
  --success: #15803d;
  --success-soft: #dcfce7;
  --warning: #b45309;
  --warning-soft: #fef3c7;
  --danger: #b91c1c;
  --danger-soft: #fee2e2;
  --sim: #6d28d9;
  --sim-soft: #ede9fe;
  --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.05);
  --shadow-md: 0 6px 20px rgba(15, 23, 42, 0.07);
  --shadow-lg: 0 16px 40px rgba(15, 23, 42, 0.14);
  --radius-sm: 8px;
  --radius-md: 14px;
  --radius-lg: 20px;
  --radius-pill: 999px;
  --font-sans: "Inter", "Segoe UI", system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
  --font-mono: "Cascadia Code", "Consolas", ui-monospace, SFMono-Regular, Menlo, monospace;
  --header-h: 64px;
  --bottom-nav-h: 68px;
  --container-max: 1200px;

  min-height: 100vh;
  font-family: var(--font-sans);
  background-color: var(--bg-page);
  color: var(--text-primary);
  line-height: 1.5;
  padding-bottom: calc(var(--bottom-nav-h) + 24px + env(safe-area-inset-bottom, 0px));
  overflow-x: clip;
  transition: background-color 0.2s ease, color 0.2s ease;
}

.sl-root[data-theme="dark"] {
  --bg-page: #0b1220;
  --bg-surface: #111b2e;
  --bg-elevated: #17233a;
  --bg-muted: #1e2d47;
  --bg-hover: #223352;
  --text-primary: #f1f5f9;
  --text-secondary: #cbd5e1;
  --text-muted: #94a3b8;
  --border-color: #243554;
  --border-strong: #33486e;
  --accent: #14b8a6;
  --accent-bright: #2dd4bf;
  --accent-hover: #0d9488;
  --accent-soft: rgba(20, 184, 166, 0.18);
  --accent-text: #5eead4;
  --info: #38bdf8;
  --info-soft: rgba(56, 189, 248, 0.16);
  --success: #4ade80;
  --success-soft: rgba(74, 222, 128, 0.16);
  --warning: #fbbf24;
  --warning-soft: rgba(251, 191, 36, 0.18);
  --danger: #f87171;
  --danger-soft: rgba(248, 113, 113, 0.18);
  --sim: #c4b5fd;
  --sim-soft: rgba(167, 139, 250, 0.2);
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.35);
  --shadow-md: 0 8px 24px rgba(0, 0, 0, 0.32);
  --shadow-lg: 0 20px 44px rgba(0, 0, 0, 0.55);
}

.sl-root *, .sl-root *::before, .sl-root *::after { box-sizing: border-box; }
.sl-root h1, .sl-root h2, .sl-root h3, .sl-root h4, .sl-root p { margin: 0; }
.sl-root button, .sl-root input, .sl-root select, .sl-root textarea { font: inherit; }
.sl-root button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.sl-tabular { font-variant-numeric: tabular-nums; }
.sl-mb-16 { margin-bottom: 16px; }
.sl-mb-12 { margin-bottom: 12px; }

@media (min-width: 900px) { .sl-root { padding-bottom: 32px; } }

/* Header */
.sl-header {
  position: sticky; top: 0; z-index: 40;
  background-color: var(--bg-surface);
  border-bottom: 1px solid var(--border-color);
  box-shadow: var(--shadow-sm);
}
.sl-header-inner {
  max-width: var(--container-max); margin: 0 auto; padding: 0 16px;
  min-height: var(--header-h);
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
}
.sl-brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
.sl-brand-mark {
  width: 40px; height: 40px; border-radius: 12px;
  background: linear-gradient(135deg, var(--accent), var(--accent-bright));
  color: #fff; display: grid; place-items: center; flex-shrink: 0;
  box-shadow: var(--shadow-sm);
}
.sl-brand-mark svg { width: 24px; height: 24px; }
.sl-brand-text { min-width: 0; }
.sl-brand-title {
  font-size: 1.05rem; font-weight: 800; letter-spacing: -0.02em; line-height: 1.15;
  display: flex; align-items: center; gap: 6px; flex-wrap: wrap;
}
.sl-brand-subtitle {
  font-size: 0.72rem; color: var(--text-muted);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.sl-code-pill {
  font-size: 0.68rem; font-weight: 700; padding: 2px 7px;
  border-radius: var(--radius-pill); background: var(--accent-soft);
  color: var(--accent-text); letter-spacing: 0.02em;
}
.sl-desktop-nav { display: none; align-items: center; gap: 4px; }
@media (min-width: 960px) { .sl-desktop-nav { display: flex; } }
.sl-nav-btn {
  display: inline-flex; align-items: center; gap: 7px; min-height: 40px; padding: 0 12px;
  border: none; border-radius: var(--radius-sm); background: transparent;
  color: var(--text-secondary); font-size: 0.86rem; font-weight: 600;
  cursor: pointer; transition: background-color 0.15s ease, color 0.15s ease; white-space: nowrap;
}
.sl-nav-btn:hover { background-color: var(--bg-hover); color: var(--text-primary); }
.sl-nav-btn.is-active { background-color: var(--accent-soft); color: var(--accent-text); }
.sl-nav-btn svg { width: 17px; height: 17px; flex-shrink: 0; }

.sl-header-actions { display: flex; align-items: center; gap: 8px; }
.sl-save-pill {
  display: inline-flex; align-items: center; gap: 6px; padding: 4px 9px;
  border-radius: var(--radius-pill); font-size: 0.72rem; font-weight: 700;
  border: 1px solid var(--border-color); background: var(--bg-elevated); color: var(--text-secondary);
  white-space: nowrap;
}
.sl-save-pill-text { display: none; }
@media (min-width: 640px) { .sl-save-pill-text { display: inline; } }
.sl-save-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--success); flex-shrink: 0; }
.sl-save-pill.is-error .sl-save-dot { background: var(--danger); }
.sl-save-pill.is-error { color: var(--danger); border-color: rgba(185, 28, 28, 0.35); }

.sl-theme-toggle {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  min-height: 40px; min-width: 40px; padding: 0 10px;
  border: 1px solid var(--border-color); border-radius: var(--radius-pill);
  background-color: var(--bg-elevated); color: var(--text-primary);
  font-size: 0.8rem; font-weight: 600; cursor: pointer;
}
.sl-theme-toggle:hover { border-color: var(--accent); background-color: var(--bg-hover); }
.sl-theme-toggle svg { width: 18px; height: 18px; }
.sl-theme-label { display: none; }
@media (min-width: 600px) { .sl-theme-label { display: inline; } }

/* Sim Banner */
.sl-sim-banner {
  background-color: var(--sim-soft);
  border-bottom: 1px solid rgba(109, 40, 217, 0.22);
  color: var(--sim);
}
.sl-sim-banner-inner {
  max-width: var(--container-max); margin: 0 auto; padding: 8px 16px;
  font-size: 0.78rem; font-weight: 600;
  display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
}
.sl-sim-banner-text { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

/* Bottom Mobile Nav */
.sl-mobile-nav {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 40;
  height: var(--bottom-nav-h); background-color: var(--bg-surface);
  border-top: 1px solid var(--border-color);
  display: grid; grid-template-columns: repeat(5, 1fr);
  box-shadow: 0 -4px 16px rgba(15, 23, 42, 0.08);
  padding-bottom: env(safe-area-inset-bottom, 0);
}
@media (min-width: 960px) { .sl-mobile-nav { display: none; } }
.sl-mobile-nav-btn {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px;
  border: none; background: transparent; color: var(--text-muted);
  font-size: 0.67rem; font-weight: 600; cursor: pointer; padding: 6px 2px; min-height: 44px;
}
.sl-mobile-nav-btn svg { width: 20px; height: 20px; }
.sl-mobile-nav-btn.is-active { color: var(--accent-text); }

/* Main */
.sl-main { max-width: var(--container-max); margin: 0 auto; padding: 18px 16px 24px; }
@media (min-width: 768px) { .sl-main { padding: 24px 24px 36px; } }
.sl-panel { animation: slFadeIn 0.2s ease; }
@keyframes slFadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }

/* Hero */
.sl-hero {
  background: linear-gradient(135deg, #0f766e 0%, #0d9488 55%, #0369a1 100%);
  color: #ffffff; border-radius: var(--radius-lg); padding: 22px 20px;
  box-shadow: var(--shadow-md); margin-bottom: 18px; display: grid; gap: 16px;
}
@media (min-width: 800px) { .sl-hero { padding: 28px 32px; grid-template-columns: 1.5fr 1fr; align-items: center; } }
.sl-hero-eyebrow {
  display: inline-flex; font-size: 0.74rem; font-weight: 700; text-transform: uppercase;
  letter-spacing: 0.06em; background: rgba(255, 255, 255, 0.16);
  padding: 4px 10px; border-radius: var(--radius-pill); margin-bottom: 10px;
}
.sl-hero-title { font-size: clamp(1.35rem, 3vw, 2rem); font-weight: 800; line-height: 1.2; letter-spacing: -0.02em; margin-bottom: 8px; }
.sl-hero-desc { font-size: 0.92rem; line-height: 1.55; color: rgba(255, 255, 255, 0.92); max-width: 62ch; }
.sl-hero-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
.sl-hero-meta {
  background: rgba(15, 23, 42, 0.22); border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: var(--radius-md); padding: 16px; display: grid; gap: 10px; font-size: 0.82rem;
}
.sl-hero-meta-row {
  display: flex; justify-content: space-between; gap: 8px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.14); padding-bottom: 7px;
}
.sl-hero-meta-row:last-child { border-bottom: none; padding-bottom: 0; }
.sl-hero-meta-label { color: rgba(255, 255, 255, 0.78); }
.sl-hero-meta-value { font-weight: 700; text-align: right; }

/* Sections & Cards */
.sl-section-head {
  display: flex; align-items: flex-end; justify-content: space-between;
  gap: 12px; margin-bottom: 14px; flex-wrap: wrap;
}
.sl-section-title { font-size: 1.25rem; font-weight: 800; letter-spacing: -0.02em; }
.sl-section-subtitle { font-size: 0.85rem; color: var(--text-muted); margin-top: 2px; }
.sl-card {
  background-color: var(--bg-surface); border: 1px solid var(--border-color);
  border-radius: var(--radius-md); padding: 18px; box-shadow: var(--shadow-sm);
}
.sl-card-title {
  font-size: 1rem; font-weight: 700; margin-bottom: 4px;
  display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
}
.sl-card-desc { font-size: 0.82rem; color: var(--text-muted); margin-bottom: 14px; }
.sl-grid { display: grid; gap: 14px; }
.sl-kpi-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin-bottom: 18px; }
@media (min-width: 820px) { .sl-kpi-grid { grid-template-columns: repeat(4, 1fr); } }
.sl-two-col { display: grid; gap: 16px; }
@media (min-width: 900px) { .sl-two-col { grid-template-columns: 1fr 1fr; align-items: start; } }
.sl-two-col-wide { display: grid; gap: 16px; }
@media (min-width: 960px) { .sl-two-col-wide { grid-template-columns: 1.25fr 0.75fr; align-items: start; } }

.sl-kpi-card {
  background-color: var(--bg-surface); border: 1px solid var(--border-color);
  border-radius: var(--radius-md); padding: 16px; box-shadow: var(--shadow-sm);
  display: flex; flex-direction: column; gap: 6px;
}
.sl-kpi-label { font-size: 0.75rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.04em; }
.sl-kpi-value { font-size: clamp(1.35rem, 2.5vw, 1.85rem); font-weight: 800; letter-spacing: -0.02em; line-height: 1.1; font-variant-numeric: tabular-nums; }
.sl-kpi-sub { font-size: 0.78rem; color: var(--text-secondary); }

/* Badges */
.badge {
  display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px;
  border-radius: var(--radius-pill); font-size: 0.72rem; font-weight: 700; line-height: 1.3; white-space: nowrap;
}
.badge-success { background: var(--success-soft); color: var(--success); }
.badge-warning { background: var(--warning-soft); color: var(--warning); }
.badge-danger  { background: var(--danger-soft);  color: var(--danger); }
.badge-info    { background: var(--info-soft);    color: var(--info); }
.badge-neutral { background: var(--bg-muted);     color: var(--text-secondary); }
.badge-sim     { background: var(--sim-soft);     color: var(--sim); }
.badge-accent  { background: var(--accent-soft);  color: var(--accent-text); }

/* Buttons */
.sl-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 7px;
  min-height: 44px; padding: 0 16px; border-radius: var(--radius-sm);
  border: 1px solid transparent; font-size: 0.88rem; font-weight: 700; cursor: pointer;
  transition: transform 0.08s ease, background-color 0.15s ease, border-color 0.15s ease;
  white-space: nowrap;
}
.sl-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.sl-btn:active:not(:disabled) { transform: scale(0.98); }
.sl-btn svg { width: 17px; height: 17px; flex-shrink: 0; }
.sl-btn-sm { min-height: 36px; padding: 0 11px; font-size: 0.8rem; }
.sl-btn-primary { background-color: #0f766e; color: #ffffff; border-color: #0f766e; box-shadow: var(--shadow-sm); }
.sl-btn-primary:hover:not(:disabled) { background-color: #115e59; border-color: #115e59; }
.sl-root[data-theme="dark"] .sl-btn-primary { background-color: #2dd4bf; color: #042f2e; border-color: #2dd4bf; }
.sl-root[data-theme="dark"] .sl-btn-primary:hover:not(:disabled) { background-color: #5eead4; border-color: #5eead4; }
.sl-btn-white { background-color: #ffffff; color: #0f766e; border-color: #ffffff; box-shadow: 0 2px 10px rgba(15, 23, 42, 0.18); }
.sl-btn-white:hover:not(:disabled) { background-color: #f0fdfa; color: #115e59; border-color: #ccfbf1; }
.sl-btn-ghost-light { background-color: rgba(255, 255, 255, 0.18); color: #ffffff; border-color: rgba(255, 255, 255, 0.55); }
.sl-btn-ghost-light:hover:not(:disabled) { background-color: rgba(255, 255, 255, 0.28); border-color: #ffffff; }
.sl-btn-ghost-light:focus-visible, .sl-btn-white:focus-visible { outline-color: #ffffff; }
.sl-btn-secondary { background-color: var(--bg-surface); color: var(--text-primary); border-color: var(--border-strong); }
.sl-btn-secondary:hover:not(:disabled) { background-color: var(--bg-hover); border-color: var(--accent); color: var(--accent-text); }
.sl-btn-danger { background-color: var(--danger-soft); color: var(--danger); border-color: rgba(185, 28, 28, 0.35); }
.sl-btn-danger:hover:not(:disabled) { background-color: #dc2626; color: #ffffff; border-color: #dc2626; }
.sl-root[data-theme="dark"] .sl-btn-danger { border-color: rgba(248, 113, 113, 0.45); }
.sl-root[data-theme="dark"] .sl-btn-danger:hover:not(:disabled) { background-color: #ef4444; color: #ffffff; border-color: #ef4444; }
.sl-btn-block { width: 100%; }
.sl-btn-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
@media (max-width: 519px) {
  .sl-card > .sl-btn-row .sl-btn { flex: 1 1 calc(50% - 4px); justify-content: center; padding: 0 10px; font-size: 0.82rem; }
  .sl-hero-actions .sl-btn { flex: 1 1 100%; }
}

/* Status list */
.sl-status-list { display: grid; gap: 10px; }
.sl-status-item {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 12px; border-radius: var(--radius-sm); border: 1px solid var(--border-color);
  background-color: var(--bg-elevated); color: var(--text-primary); cursor: pointer; text-align: left; width: 100%;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}
.sl-status-item:hover { border-color: var(--accent); background-color: var(--bg-hover); }
.sl-status-item-main { min-width: 0; }
.sl-status-item-name { font-weight: 700; font-size: 0.92rem; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.sl-status-item-meta { font-size: 0.78rem; color: var(--text-muted); margin-top: 2px; display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
.sl-status-item-metrics { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; flex-shrink: 0; }
.sl-status-item-load { font-size: 0.9rem; font-weight: 800; font-variant-numeric: tabular-nums; }

/* Forms */
.sl-form-grid { display: grid; gap: 14px; }
@media (min-width: 600px) { .sl-form-row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; } }
.sl-field { display: flex; flex-direction: column; gap: 5px; }
.sl-field label { font-size: 0.82rem; font-weight: 700; color: var(--text-secondary); }
.sl-unit-hint { font-weight: 500; color: var(--text-muted); }
.sl-input, .sl-select, .sl-textarea {
  width: 100%; min-height: 44px; padding: 9px 12px;
  border: 1px solid var(--border-strong); border-radius: var(--radius-sm);
  background-color: var(--bg-surface); color: var(--text-primary); font-size: 0.94rem;
}
.sl-textarea { min-height: 76px; resize: vertical; }
.sl-input:focus, .sl-select:focus, .sl-textarea:focus { outline: none; border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.sl-input.is-invalid, .sl-select.is-invalid { border-color: var(--danger); }
.sl-field-error { font-size: 0.76rem; color: var(--danger); font-weight: 600; min-height: 16px; }
.sl-field-help { font-size: 0.76rem; color: var(--text-muted); }

/* RPE keypad */
.sl-rpe-wrap { display: grid; gap: 8px; }
.sl-rpe-buttons { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; }
@media (min-width: 560px) { .sl-rpe-buttons { grid-template-columns: repeat(11, 1fr); } }
.sl-rpe-btn {
  min-height: 44px; border: 1px solid var(--border-strong); border-radius: var(--radius-sm);
  background-color: var(--bg-surface); color: var(--text-primary); font-weight: 800; font-size: 0.92rem; cursor: pointer;
}
.sl-rpe-btn:hover { border-color: var(--accent); background-color: var(--bg-hover); }
.sl-rpe-btn.is-selected { color: #ffffff; border-color: transparent; transform: translateY(-1px); box-shadow: var(--shadow-sm); }
.sl-rpe-btn[data-zone="rest"].is-selected { background-color: #475569; }
.sl-rpe-btn[data-zone="easy"].is-selected { background-color: #0369a1; }
.sl-rpe-btn[data-zone="mod"].is-selected  { background-color: #0f766e; }
.sl-rpe-btn[data-zone="hard"].is-selected { background-color: #b45309; }
.sl-rpe-btn[data-zone="max"].is-selected  { background-color: #dc2626; }
.sl-rpe-caption {
  padding: 8px 11px; border-radius: var(--radius-sm); background-color: var(--bg-elevated);
  border: 1px solid var(--border-color); font-size: 0.8rem; color: var(--text-secondary);
  display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; align-items: center;
}

/* Preview box */
.sl-preview-box {
  border-radius: var(--radius-md); border: 1px solid var(--accent);
  background: var(--bg-elevated); padding: 16px; display: grid; gap: 12px;
}
.sl-preview-load { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.sl-preview-load-num { font-size: 2rem; font-weight: 900; color: var(--accent-text); font-variant-numeric: tabular-nums; line-height: 1; }
.sl-preview-formula {
  font-family: var(--font-mono); font-size: 0.82rem; background-color: var(--bg-surface);
  border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 9px 11px;
  color: var(--text-secondary); overflow-x: auto;
}

/* Filter bar */
.sl-filter-bar {
  background-color: var(--bg-surface); border: 1px solid var(--border-color);
  border-radius: var(--radius-md); padding: 14px; margin-bottom: 16px; display: grid; gap: 12px;
}
@media (min-width: 720px) { .sl-filter-bar { grid-template-columns: 1.3fr 1fr 1fr; align-items: end; } }

/* Charts */
.sl-chart-wrap { position: relative; width: 100%; height: 270px; }
.sl-chart-wrap-tall { height: 300px; }
.sl-chart-wrap-donut { height: 250px; }
.sl-chart-canvas { display: block; width: 100%; height: 100%; cursor: crosshair; touch-action: pan-y; }
.sl-chart-legend { display: flex; flex-wrap: wrap; gap: 10px 16px; margin-top: 10px; font-size: 0.78rem; color: var(--text-secondary); }
.sl-legend-item { display: inline-flex; align-items: center; gap: 6px; }
.sl-legend-swatch { width: 12px; height: 12px; border-radius: 3px; display: inline-block; flex-shrink: 0; }
.sl-legend-swatch-line { width: 16px; height: 3px; border-radius: 2px; }
.swatch-teal { background-color: #0d9488; }
.swatch-sky { background-color: #0284c7; }
.swatch-amber { background-color: #d97706; }
.swatch-red { background-color: #dc2626; }
.swatch-green { background-color: rgba(21, 128, 61, 0.35); border: 1px solid #15803d; }
.swatch-redsoft { background-color: rgba(185, 28, 28, 0.28); border: 1px solid #b91c1c; }
.swatch-violet { background-color: #7c3aed; }

.sl-tooltip {
  position: fixed; z-index: 60; pointer-events: none;
  background-color: #0f172a; color: #f8fafc; padding: 8px 11px;
  border-radius: var(--radius-sm); font-size: 0.78rem; line-height: 1.4;
  box-shadow: var(--shadow-lg); max-width: 250px;
}

/* Interpretation */
.sl-interp-grid { display: grid; gap: 12px; }
@media (min-width: 780px) { .sl-interp-grid { grid-template-columns: repeat(3, 1fr); } }
.sl-interp-card {
  border-radius: var(--radius-sm); border: 1px solid var(--border-color);
  background-color: var(--bg-elevated); padding: 14px; display: grid; gap: 6px;
}
.sl-interp-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.sl-interp-label { font-size: 0.76rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; }
.sl-interp-value { font-size: 1.35rem; font-weight: 800; font-variant-numeric: tabular-nums; }
.sl-interp-note { font-size: 0.8rem; color: var(--text-secondary); }
.sl-reco-box {
  margin-top: 14px; padding: 16px; border-radius: var(--radius-md);
  border-left: 4px solid var(--accent); background-color: var(--bg-elevated); display: grid; gap: 10px;
}
.sl-reco-box.level-danger { border-left-color: var(--danger); }
.sl-reco-box.level-warning { border-left-color: var(--warning); }
.sl-reco-box.level-info { border-left-color: var(--info); }
.sl-reco-box.level-success { border-left-color: var(--success); }
.sl-reco-list { margin: 0; padding-left: 18px; display: grid; gap: 6px; font-size: 0.88rem; color: var(--text-secondary); }

/* Manual calc */
.sl-calc-steps { display: grid; gap: 10px; }
.sl-calc-step { padding: 12px 14px; border-radius: var(--radius-sm); border: 1px solid var(--border-color); background-color: var(--bg-elevated); }
.sl-calc-title { font-size: 0.85rem; font-weight: 700; margin-bottom: 4px; display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.sl-calc-formula { font-family: var(--font-mono); font-size: 0.82rem; color: var(--accent-text); margin-bottom: 4px; word-break: break-word; }
.sl-calc-sub { font-family: var(--font-mono); font-size: 0.8rem; color: var(--text-secondary); word-break: break-word; }

/* Table & Mobile Card View */
.sl-table-toolbar { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.sl-table-controls { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; flex: 1; min-width: 0; }
.sl-search-input { width: 100%; max-width: 260px; }
@media (max-width: 719px) {
  .sl-table-controls { flex-direction: column; align-items: stretch; }
  .sl-search-input { max-width: none; }
}
.sl-table-scroll { display: none; width: 100%; overflow-x: auto; border: 1px solid var(--border-color); border-radius: var(--radius-sm); }
.sl-history-cards { display: grid; gap: 10px; }
@media (min-width: 720px) {
  .sl-table-scroll { display: block; }
  .sl-history-cards { display: none; }
}
.sl-history-card {
  border: 1px solid var(--border-color); border-radius: var(--radius-sm);
  background-color: var(--bg-elevated); padding: 12px 14px; display: grid; gap: 8px;
}
.sl-history-card-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.sl-history-card-title { font-weight: 800; font-size: 0.94rem; line-height: 1.25; }
.sl-history-card-date { font-size: 0.76rem; color: var(--text-muted); margin-top: 2px; font-variant-numeric: tabular-nums; }
.sl-history-card-load { text-align: right; flex-shrink: 0; }
.sl-history-card-load strong { display: block; font-size: 1.05rem; font-weight: 900; color: var(--accent-text); font-variant-numeric: tabular-nums; line-height: 1.1; }
.sl-history-card-meta { display: flex; flex-wrap: wrap; gap: 6px 10px; font-size: 0.78rem; color: var(--text-secondary); align-items: center; }
.sl-history-card-notes { font-size: 0.78rem; color: var(--text-muted); font-style: italic; }
.sl-history-card-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding-top: 4px; border-top: 1px solid var(--border-color); }
.sl-table { width: 100%; border-collapse: collapse; font-size: 0.84rem; min-width: 720px; }
.sl-table th, .sl-table td { padding: 10px 12px; border-bottom: 1px solid var(--border-color); text-align: left; vertical-align: middle; }
.sl-table th { background-color: var(--bg-elevated); font-size: 0.74rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--text-muted); white-space: nowrap; }
.sl-table tbody tr:hover { background-color: var(--bg-hover); }
.sl-table tbody tr:last-child td { border-bottom: none; }
.sl-col-num { text-align: right !important; font-variant-numeric: tabular-nums; white-space: nowrap; }
.sl-table-actions { display: flex; gap: 6px; }
.sl-empty { padding: 28px 16px; text-align: center; color: var(--text-muted); font-size: 0.9rem; }
.sl-pagination { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-top: 12px; font-size: 0.8rem; color: var(--text-muted); }

/* Formula & Notes */
.sl-info-note {
  padding: 12px 14px; border-radius: var(--radius-sm); background-color: var(--info-soft);
  border-left: 4px solid var(--info); font-size: 0.84rem; line-height: 1.5;
}
.sl-warning-note {
  padding: 12px 14px; border-radius: var(--radius-sm); background-color: var(--warning-soft);
  border-left: 4px solid var(--warning); font-size: 0.84rem; line-height: 1.5;
}
.sl-ref-list { margin: 0; padding-left: 18px; display: grid; gap: 8px; font-size: 0.85rem; color: var(--text-secondary); }
.sl-formula-grid { display: grid; gap: 12px; }
@media (min-width: 780px) { .sl-formula-grid { grid-template-columns: 1fr 1fr; } }
.sl-formula-card { border: 1px solid var(--border-color); border-radius: var(--radius-sm); background-color: var(--bg-elevated); padding: 14px; display: grid; gap: 6px; }
.sl-formula-card h4 { font-size: 0.92rem; font-weight: 700; }
.sl-formula-eq {
  font-family: var(--font-mono); font-size: 0.84rem; font-weight: 700;
  padding: 8px 10px; border-radius: 6px; background-color: var(--bg-surface);
  border: 1px solid var(--border-color); color: var(--accent-text); overflow-x: auto;
}
.sl-formula-meta { font-size: 0.78rem; color: var(--text-secondary); }
.sl-norm-table { width: 100%; border-collapse: collapse; font-size: 0.8rem; }
.sl-norm-table th, .sl-norm-table td { padding: 7px 10px; border: 1px solid var(--border-color); text-align: left; }
.sl-norm-table th { background-color: var(--bg-muted); font-weight: 700; }

/* Feature pills & Athlete list */
.sl-feature-pills { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
@media (min-width: 700px) { .sl-feature-pills { grid-template-columns: repeat(3, 1fr); } }
.sl-feature-pill { border: 1px solid var(--border-color); border-radius: var(--radius-sm); background-color: var(--bg-elevated); padding: 10px 12px; display: flex; flex-direction: column; gap: 2px; }
.sl-feature-pill strong { font-size: 0.82rem; }
.sl-feature-pill span { font-size: 0.74rem; color: var(--text-muted); }
.sl-athlete-list { display: grid; gap: 8px; }
.sl-athlete-chip {
  display: flex; justify-content: space-between; align-items: center; gap: 10px;
  padding: 10px 12px; border: 1px solid var(--border-color); border-radius: var(--radius-sm); background-color: var(--bg-elevated);
}
.sl-athlete-chip-name { font-weight: 700; font-size: 0.88rem; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.sl-athlete-chip-meta { font-size: 0.76rem; color: var(--text-muted); }

/* Storage summary banner in History */
.sl-storage-bar {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;
  padding: 12px 14px; border-radius: var(--radius-sm);
  border: 1px solid var(--border-color); background: var(--bg-elevated);
  font-size: 0.82rem; margin-bottom: 14px;
}

/* Modal & Toast */
.sl-modal-backdrop {
  position: fixed; inset: 0; z-index: 80; background-color: rgba(15, 23, 42, 0.58);
  display: grid; place-items: center; padding: 16px;
}
.sl-modal-card {
  width: 100%; max-width: 460px; background-color: var(--bg-surface);
  border: 1px solid var(--border-color); border-radius: var(--radius-md);
  padding: 20px; box-shadow: var(--shadow-lg); display: grid; gap: 14px;
}
.sl-modal-title { font-size: 1.05rem; font-weight: 800; }
.sl-modal-body { font-size: 0.88rem; color: var(--text-secondary); }
.sl-modal-actions { display: flex; justify-content: flex-end; gap: 8px; }

.sl-toast-container {
  position: fixed; top: 76px; right: 16px; z-index: 90;
  display: grid; gap: 8px; max-width: min(360px, calc(100vw - 32px));
}
.sl-toast {
  background-color: #0f172a; color: #f8fafc;
  border-left: 4px solid var(--accent-bright);
  padding: 11px 14px; border-radius: var(--radius-sm);
  font-size: 0.84rem; font-weight: 600; box-shadow: var(--shadow-lg);
}
.sl-toast.error { border-left-color: #ef4444; }
.sl-toast.warning { border-left-color: #f59e0b; }

/* Footer & Print */
.sl-footer {
  max-width: var(--container-max); margin: 0 auto; padding: 20px 16px 8px;
  border-top: 1px solid var(--border-color); font-size: 0.78rem; color: var(--text-muted);
  display: grid; gap: 6px;
}
@media (min-width: 768px) { .sl-footer { padding: 20px 24px 12px; grid-template-columns: 1.2fr 1fr; align-items: end; } }
.sl-footer-right { text-align: left; }
@media (min-width: 768px) { .sl-footer-right { text-align: right; } }
.sl-print-header { display: none; }
.sl-file-hidden { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }

@media print {
  @page { size: A4 portrait; margin: 12mm 13mm; }
  .sl-root, .sl-root[data-theme="dark"] {
    --bg-page: #fff; --bg-surface: #fff; --bg-elevated: #f8fafc; --bg-muted: #f1f5f9;
    --text-primary: #0f172a; --text-secondary: #334155; --text-muted: #475569;
    --border-color: #cbd5e1; --border-strong: #94a3b8;
    --accent: #0f766e; --accent-text: #0f766e; --accent-soft: #e6fffa;
    padding: 0 !important; background: #fff !important; color: #0f172a !important; font-size: 10.5pt;
  }
  .sl-header, .sl-mobile-nav, .sl-sim-banner, .sl-btn, .sl-filter-bar,
  .sl-table-toolbar, .sl-pagination, .sl-modal-backdrop, .sl-toast-container,
  .sl-tooltip, .sl-no-print { display: none !important; }
  .sl-print-header { display: block !important; border-bottom: 2px solid #0f766e; padding-bottom: 8px; margin-bottom: 14px; }
  .sl-print-header h1 { font-size: 15pt; color: #0f172a; }
  .sl-print-header p { font-size: 9pt; color: #475569; margin-top: 3px; }
  .sl-main { max-width: none !important; padding: 0 !important; }
  .sl-card { box-shadow: none !important; border: 1px solid #cbd5e1 !important; break-inside: avoid; page-break-inside: avoid; margin-bottom: 12px; }
  .sl-formula-grid { grid-template-columns: 1fr 1fr !important; }
  .sl-chart-wrap, .sl-chart-wrap-tall, .sl-chart-wrap-donut { height: 210px !important; }
  .sl-table-scroll { display: block !important; overflow: visible !important; }
  .sl-history-cards { display: none !important; }
}
`;

/* ==========================================================================
   7. KOMPONEN UTAMA REACT: ShuttleLoad
   ========================================================================== */

const TABS = [
  { id: "beranda", label: "Beranda", shortLabel: "Beranda", icon: IconHome },
  { id: "input", label: "Input Data", shortLabel: "Input", icon: IconPlusCircle },
  { id: "analisis", label: "Analisis", shortLabel: "Analisis", icon: IconChart },
  { id: "riwayat", label: "Riwayat", shortLabel: "Riwayat", icon: IconTable },
  { id: "rumus", label: "Rumus", shortLabel: "Rumus", icon: IconBook },
];

export default function ShuttleLoad() {
  const initialRef = useRef(null);
  if (initialRef.current === null) {
    initialRef.current = loadInitialState();
  }
  const initData = initialRef.current;

  const [athletes, setAthletes] = useState(initData.athletes);
  const [sessions, setSessions] = useState(initData.sessions);
  const [analysisEndDate, setAnalysisEndDate] = useState(initData.analysisEndDate);
  const [analysisWindow, setAnalysisWindow] = useState(28);
  const [selectedAthleteId, setSelectedAthleteId] = useState(initData.athletes[0]?.id || "");
  const [activeTab, setActiveTab] = useState("beranda");
  const [theme, setTheme] = useState(loadInitialTheme);

  // Status penyimpanan otomatis (localStorage)
  const [saveStatus, setSaveStatus] = useState(initData.storageAvailable ? "saved" : "error");
  const [lastSavedAt, setLastSavedAt] = useState(() => new Date());

  // Form Sesi
  const [editingId, setEditingId] = useState("");
  const [formAthleteId, setFormAthleteId] = useState(initData.athletes[0]?.id || "");
  const [formDate, setFormDate] = useState(initData.analysisEndDate || DEFAULT_END_DATE);
  const [formDuration, setFormDuration] = useState("90");
  const [formType, setFormType] = useState(SESSION_TYPES[0]);
  const [formRpe, setFormRpe] = useState("6");
  const [formNotes, setFormNotes] = useState("");
  const [sessionErrors, setSessionErrors] = useState({});

  // Form Atlet
  const [athName, setAthName] = useState("");
  const [athSector, setAthSector] = useState(SECTORS[0]);
  const [athAge, setAthAge] = useState("20");
  const [athGender, setAthGender] = useState("Laki-laki");
  const [athWeight, setAthWeight] = useState("");
  const [athErrors, setAthErrors] = useState({});

  // Filter Riwayat
  const [historySearch, setHistorySearch] = useState("");
  const [historyAthleteFilter, setHistoryAthleteFilter] = useState("all");
  const [historyLabelFilter, setHistoryLabelFilter] = useState("all");
  const [historyPage, setHistoryPage] = useState(1);

  // UI Helper: Tooltip, Toast, Modal, Print Title, Restore Input Ref
  const [tooltip, setTooltip] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [confirmModal, setConfirmModal] = useState(null);
  const [printTitle, setPrintTitle] = useState("ShuttleLoad — Laporan Monitoring Beban Latihan sRPE Bulu Tangkis");
  const fileInputRef = useRef(null);
  const toastCounterRef = useRef(1);
  const isFirstRenderRef = useRef(true);

  const isDark = theme === "dark";

  const pushToast = useCallback((message, type = "info") => {
    const id = toastCounterRef.current;
    toastCounterRef.current += 1;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  // Auto-save state ke localStorage setiap ada perubahan
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      try {
        if (typeof window !== "undefined" && window.localStorage) {
          window.localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ athletes, sessions, analysisEndDate })
          );
          setSaveStatus("saved");
          setLastSavedAt(new Date());
        }
      } catch {
        setSaveStatus("error");
      }
      return;
    }

    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ athletes, sessions, analysisEndDate })
        );
        setSaveStatus("saved");
        setLastSavedAt(new Date());
      } else {
        setSaveStatus("error");
      }
    } catch {
      setSaveStatus("error");
      pushToast("Penyimpanan browser penuh atau diblokir. Gunakan Backup JSON.", "warning");
    }
  }, [athletes, sessions, analysisEndDate, pushToast]);

  // Simpan tema ke localStorage
  useEffect(() => {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(THEME_KEY, theme);
      }
    } catch {
      // Abaikan
    }
  }, [theme]);

  // Pastikan athlete terpilih tetap valid
  useEffect(() => {
    if (athletes.length === 0) {
      if (selectedAthleteId) setSelectedAthleteId("");
      if (formAthleteId) setFormAthleteId("");
      return;
    }
    if (!athletes.some((a) => a.id === selectedAthleteId)) {
      setSelectedAthleteId(athletes[0].id);
    }
    if (!athletes.some((a) => a.id === formAthleteId)) {
      setFormAthleteId(athletes[0].id);
    }
  }, [athletes, selectedAthleteId, formAthleteId]);

  // Tutup modal dengan tombol Escape
  useEffect(() => {
    if (!confirmModal) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setConfirmModal(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmModal]);

  // Sembunyikan tooltip saat pengguna scroll/resize di HP atau desktop
  useEffect(() => {
    if (!tooltip) return undefined;
    const dismiss = () => setTooltip(null);
    window.addEventListener("scroll", dismiss, { passive: true });
    window.addEventListener("resize", dismiss, { passive: true });
    return () => {
      window.removeEventListener("scroll", dismiss);
      window.removeEventListener("resize", dismiss);
    };
  }, [tooltip]);

  // Pastikan data tersimpan saat berpindah aplikasi di ponsel / menutup tab
  useEffect(() => {
    const flushState = () => {
      try {
        if (typeof window !== "undefined" && window.localStorage) {
          window.localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ athletes, sessions, analysisEndDate })
          );
        }
      } catch {
        // Abaikan
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flushState();
    };
    window.addEventListener("beforeunload", flushState);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("beforeunload", flushState);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [athletes, sessions, analysisEndDate]);

  const manualSaveNow = () => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ athletes, sessions, analysisEndDate })
      );
      setSaveStatus("saved");
      setLastSavedAt(new Date());
      pushToast("Seluruh data berhasil disimpan ke penyimpanan lokal browser.");
    } catch {
      setSaveStatus("error");
      pushToast("Gagal menyimpan ke localStorage. Silakan unduh Backup JSON.", "error");
    }
  };

  const switchTab = (tabId) => {
    setActiveTab(tabId);
    setTooltip(null);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  /* -------------------- Computed Data (useMemo) -------------------- */
  const simCounts = useMemo(
    () => ({
      athletes: athletes.filter((a) => a.isSimulated).length,
      sessions: sessions.filter((s) => s.isSimulated).length,
    }),
    [athletes, sessions]
  );

  const effectiveEndDate = analysisEndDate || getLatestDateFromSessions(sessions);

  const athleteMap = useMemo(() => new Map(athletes.map((a) => [a.id, a])), [athletes]);

  const teamSummaries = useMemo(
    () =>
      athletes.map((a) => {
        const daily28 = getDailyLoadSeries(sessions, a.id, effectiveEndDate, 28);
        const weekly = calcWeeklyMetrics(daily28.slice(-7));
        const acwr = calcACWR(daily28);
        const cat = classifyAcwr(acwr.coupledAcwr, acwr.hasFullChronic);
        return { athlete: a, daily28, weekly, acwr, cat };
      }),
    [athletes, sessions, effectiveEndDate]
  );

  const homeStats = useMemo(() => {
    const loads = teamSummaries.map((s) => s.weekly.totalLoad);
    const avgWeekly = loads.length ? calcMean(loads) : 0;
    const minWeekly = loads.length ? Math.min(...loads) : 0;
    const maxWeekly = loads.length ? Math.max(...loads) : 0;
    const alerts = teamSummaries.filter(
      (s) =>
        s.cat.key === "high" ||
        s.cat.key === "caution" ||
        (s.weekly.monotony !== null && s.weekly.monotony > 2.0)
    ).length;
    const realCount = athletes.length - simCounts.athletes;
    const latestSession = sessions.length ? getLatestDateFromSessions(sessions) : "";
    return { avgWeekly, minWeekly, maxWeekly, alerts, realCount, latestSession };
  }, [teamSummaries, athletes.length, simCounts.athletes, sessions]);

  const activeAthlete = useMemo(
    () => athletes.find((a) => a.id === selectedAthleteId) || athletes[0] || null,
    [athletes, selectedAthleteId]
  );

  const analysisData = useMemo(() => {
    if (!activeAthlete) return null;
    const daily28 = getDailyLoadSeries(sessions, activeAthlete.id, effectiveEndDate, 28);
    const weekly = calcWeeklyMetrics(daily28.slice(-7));
    const acwr = calcACWR(daily28);
    const interp = interpretAthlete(weekly, acwr, activeAthlete.name);
    const trendPoints = buildAcwrTrendSeries(sessions, activeAthlete.id, effectiveEndDate, Number(analysisWindow) || 28);
    const rpeBuckets = buildRpeZoneDistribution(sessions, activeAthlete.id, effectiveEndDate, 28);
    const totalRpeSessions = rpeBuckets.reduce((acc, b) => acc + b.count, 0);
    const manualSteps = buildManualAuditSteps(daily28, effectiveEndDate);
    const teamCompareItems = teamSummaries.map((s) => ({
      name: s.athlete.name,
      weeklyLoad: s.weekly.totalLoad,
      acwr: s.acwr.coupledAcwr,
      acwrShort: s.cat.short,
      acwrLabel: s.cat.label,
      color: s.cat.color,
      isSelected: s.athlete.id === activeAthlete.id,
    }));
    const teamAvg = teamCompareItems.length
      ? calcMean(teamCompareItems.map((i) => i.weeklyLoad))
      : 0;
    return {
      daily28, weekly, acwr, interp, trendPoints,
      rpeBuckets, totalRpeSessions, manualSteps, teamCompareItems, teamAvg,
    };
  }, [activeAthlete, sessions, effectiveEndDate, analysisWindow, teamSummaries]);

  const filteredSessions = useMemo(() => {
    const query = historySearch.trim().toLowerCase();
    return sessions
      .filter((s) => {
        if (historyAthleteFilter !== "all" && s.athleteId !== historyAthleteFilter) return false;
        if (historyLabelFilter === "real" && s.isSimulated) return false;
        if (historyLabelFilter === "sim" && !s.isSimulated) return false;
        if (!query) return true;
        const a = athleteMap.get(s.athleteId);
        const hay = `${s.date} ${a ? a.name : ""} ${s.type} ${s.notes || ""}`.toLowerCase();
        return hay.includes(query);
      })
      .sort((a, b) => (a.date !== b.date ? b.date.localeCompare(a.date) : b.id.localeCompare(a.id)));
  }, [sessions, historySearch, historyAthleteFilter, historyLabelFilter, athleteMap]);

  const totalPages = Math.max(1, Math.ceil(filteredSessions.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, historyPage), totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const pageRows = filteredSessions.slice(pageStart, pageStart + PAGE_SIZE);

  // Live preview input
  const previewDur = Number(formDuration);
  const previewRpe = Number(formRpe);
  const previewLoad = calcSessionLoad(previewRpe, previewDur);
  const previewCat = classifySessionLoad(previewLoad);
  const previewRpeMeta = getRpeMeta(previewRpe);

  /* -------------------- Handlers: Sesi & Atlet -------------------- */
  const resetSessionForm = () => {
    setEditingId("");
    setFormDuration("90");
    setFormRpe("6");
    setFormNotes("");
    setFormDate(effectiveEndDate || DEFAULT_END_DATE);
    setSessionErrors({});
  };

  const handleSessionSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    const duration = Number(formDuration);
    const rpe = Number(formRpe);

    if (!formAthleteId) errs.athlete = "Pilih atau tambahkan atlet terlebih dahulu.";
    if (!formDate) errs.date = "Tanggal sesi wajib diisi.";
    if (!Number.isFinite(duration) || duration < 1 || duration > 300) {
      errs.duration = "Durasi harus antara 1 sampai 300 menit.";
    }
    if (!Number.isFinite(rpe) || rpe < 0 || rpe > 10) {
      errs.rpe = "Skor RPE harus berada pada skala 0 sampai 10.";
    }

    setSessionErrors(errs);
    if (Object.keys(errs).length > 0) {
      pushToast("Periksa kembali kolom yang bertanda merah.", "error");
      return;
    }

    const load = calcSessionLoad(rpe, duration);
    if (editingId) {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === editingId
            ? { ...s, athleteId: formAthleteId, date: formDate, durationMin: duration, rpe, type: formType, notes: formNotes.trim() }
            : s
        )
      );
      pushToast(`Sesi diperbarui & tersimpan (${formatNumID(load, 0)} AU).`);
    } else {
      const newId = `SL-${Date.now().toString(36).toUpperCase()}`;
      setSessions((prev) => [
        ...prev,
        { id: newId, athleteId: formAthleteId, date: formDate, durationMin: duration, rpe, type: formType, notes: formNotes.trim(), isSimulated: false },
      ]);
      pushToast(`Sesi tersimpan (${formatNumID(load, 0)} AU).`);
    }

    setSelectedAthleteId(formAthleteId);
    if (formDate > effectiveEndDate) {
      setAnalysisEndDate(formDate);
    }
    resetSessionForm();
  };

  const handleAthleteSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    const name = athName.trim();
    const age = Number(athAge);
    const weightRaw = athWeight.trim();
    const weightKg = weightRaw === "" ? null : Number(weightRaw);

    if (name.length < 2) errs.name = "Nama atlet minimal 2 karakter.";
    if (!Number.isFinite(age) || age < 10 || age > 60) errs.age = "Usia masuk akal: 10–60 tahun.";
    if (weightKg !== null && (!Number.isFinite(weightKg) || weightKg < 25 || weightKg > 150)) {
      errs.weight = "Berat badan: 25–150 kg.";
    }

    setAthErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const newId = `BT-${Date.now().toString(36).slice(-4).toUpperCase()}`;
    const newAthlete = { id: newId, name, sector: athSector, age, gender: athGender, weightKg, isSimulated: false };
    setAthletes((prev) => [...prev, newAthlete]);
    setSelectedAthleteId(newId);
    setFormAthleteId(newId);
    setAthName("");
    setAthAge("20");
    setAthWeight("");
    pushToast(`Profil atlet "${name}" ditambahkan & tersimpan.`);
  };

  const startEditSession = (s) => {
    setEditingId(s.id);
    setFormAthleteId(s.athleteId);
    setFormDate(s.date);
    setFormDuration(String(s.durationMin));
    setFormType(s.type);
    setFormRpe(String(s.rpe));
    setFormNotes(s.notes || "");
    setSessionErrors({});
    switchTab("input");
  };

  const confirmDeleteAthlete = (athlete) => {
    setConfirmModal({
      title: "Hapus Profil Atlet?",
      body: `Seluruh sesi latihan milik "${athlete.name}" juga akan dihapus dari penyimpanan lokal.`,
      onConfirm: () => {
        setAthletes((prev) => prev.filter((a) => a.id !== athlete.id));
        setSessions((prev) => prev.filter((s) => s.athleteId !== athlete.id));
        pushToast(`Atlet "${athlete.name}" telah dihapus.`);
      },
    });
  };

  const confirmDeleteSession = (sessionId) => {
    setConfirmModal({
      title: "Hapus Sesi Latihan?",
      body: "Data sesi ini akan dihapus permanen dari penyimpanan lokal.",
      onConfirm: () => {
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
        pushToast("Sesi latihan dihapus.");
      },
    });
  };

  const handleRestoreFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || ""));
        const clean = validateImportedRecord(parsed);
        setAthletes(clean.athletes);
        setSessions(clean.sessions);
        const latest = parsed.analysisEndDate || getLatestDateFromSessions(clean.sessions);
        setAnalysisEndDate(latest);
        setSelectedAthleteId(clean.athletes[0]?.id || "");
        setFormAthleteId(clean.athletes[0]?.id || "");
        setHistoryPage(1);
        pushToast(`Data JSON dipulihkan (${clean.athletes.length} atlet, ${clean.sessions.length} sesi).`);
      } catch {
        pushToast("Gagal memulihkan JSON: format tidak sesuai.", "error");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleReloadSim = () => {
    setConfirmModal({
      title: "Muat Ulang Data Simulasi?",
      body: "Tindakan ini mengganti seluruh data saat ini dengan 6 atlet × 28 hari data simulasi standar.",
      onConfirm: () => {
        const sim = createSimulationDataset(DEFAULT_END_DATE);
        setAthletes(sim.athletes);
        setSessions(sim.sessions);
        setAnalysisEndDate(sim.endDate);
        setSelectedAthleteId(sim.athletes[0].id);
        setFormAthleteId(sim.athletes[0].id);
        setHistoryPage(1);
        pushToast("Data simulasi 6 atlet × 28 hari dimuat ulang.");
      },
    });
  };

  const handleClearSim = () => {
    setConfirmModal({
      title: "Hapus Semua Data Simulasi?",
      body: "Hanya atlet dan sesi berlabel SIMULASI yang akan dihapus. Data ASLI Anda tetap aman.",
      onConfirm: () => {
        setAthletes((prev) => prev.filter((a) => !a.isSimulated));
        setSessions((prev) => prev.filter((s) => !s.isSimulated));
        setHistoryPage(1);
        pushToast("Data simulasi berhasil dibersihkan.");
      },
    });
  };

  const handlePrint = (title) => {
    setPrintTitle(title);
    setTimeout(() => window.print(), 60);
  };

  /* -------------------- Tooltip Position -------------------- */
  const tooltipStyle = useMemo(() => {
    if (!tooltip) return null;
    const vw = typeof window !== "undefined" ? window.innerWidth : 1024;
    const vh = typeof window !== "undefined" ? window.innerHeight : 768;
    const estW = Math.min(230, vw - 20);
    const estH = 92;
    let left = tooltip.x + 12;
    let top = tooltip.y - estH;
    if (left + estW > vw - 10) left = tooltip.x - estW - 12;
    if (left < 10) left = 10;
    if (left + estW > vw - 10) left = Math.max(10, vw - estW - 10);
    if (top < 10) top = tooltip.y + 16;
    if (top + estH > vh - 10) top = Math.max(10, vh - estH - 10);
    return { left: `${Math.round(left)}px`, top: `${Math.round(top)}px`, maxWidth: `${estW}px` };
  }, [tooltip]);

  return (
    <div className="sl-root" data-theme={theme}>
      <style>{STYLES}</style>

      {/* Header */}
      <header className="sl-header">
        <div className="sl-header-inner">
          <div className="sl-brand">
            <div className="sl-brand-mark" aria-hidden="true">
              <IconShuttle />
            </div>
            <div className="sl-brand-text">
              <div className="sl-brand-title">
                <span>ShuttleLoad</span>
                <span className="sl-code-pill">B1 · sRPE</span>
              </div>
              <div className="sl-brand-subtitle">Bulu Tangkis · Abdul Hafidz Maksum</div>
            </div>
          </div>

          <nav className="sl-desktop-nav" aria-label="Navigasi utama">
            {TABS.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  className={`sl-nav-btn ${activeTab === t.id ? "is-active" : ""}`}
                  aria-current={activeTab === t.id ? "page" : undefined}
                  onClick={() => switchTab(t.id)}
                >
                  <Icon />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="sl-header-actions">
            <span
              className={`sl-save-pill ${saveStatus === "error" ? "is-error" : ""}`}
              title={
                saveStatus === "saved"
                  ? `Tersimpan otomatis di localStorage pukul ${formatTimeID(lastSavedAt)}`
                  : "Penyimpanan browser tidak tersedia — gunakan Backup JSON"
              }
            >
              <span className="sl-save-dot" />
              <span className="sl-save-pill-text">{saveStatus === "saved" ? `Tersimpan · ${formatTimeID(lastSavedAt)}` : "Belum Tersimpan"}</span>
            </span>

            <button
              type="button"
              className="sl-theme-toggle"
              aria-label="Ganti tema terang atau gelap"
              title="Ganti tema terang/gelap"
              onClick={() => setTheme((prev) => (prev === "dark" ? "light" : "dark"))}
            >
              {isDark ? <IconSun /> : <IconMoon />}
              <span className="sl-theme-label">{isDark ? "Terang" : "Gelap"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Banner Simulasi */}
      {(simCounts.athletes > 0 || simCounts.sessions > 0) && (
        <div className="sl-sim-banner">
          <div className="sl-sim-banner-inner">
            <div className="sl-sim-banner-text">
              <span className="badge badge-sim">DATA SIMULASI</span>
              <span>
                Memuat {simCounts.athletes} atlet &amp; {simCounts.sessions} sesi simulasi berlabel khusus untuk demonstrasi UAS.
              </span>
            </div>
            <button type="button" className="sl-btn sl-btn-sm sl-btn-secondary sl-no-print" onClick={() => switchTab("riwayat")}>
              Kelola Data
            </button>
          </div>
        </div>
      )}

      {/* Header Khusus Cetak */}
      <div className="sl-print-header">
        <h1>{printTitle}</h1>
        <p>Mahasiswa: Abdul Hafidz Maksum · D4 Analisis Performa Olahraga, Fakultas Vokasi, Universitas Negeri Surabaya · Dosen: Donny Ardy Kusuma</p>
      </div>

      {/* Main Content */}
      <main className="sl-main">
        {/* ==================== TAB 1: BERANDA ==================== */}
        {activeTab === "beranda" && (
          <section className="sl-panel" aria-label="Beranda Ringkasan">
            <div className="sl-hero">
              <div>
                <span className="sl-hero-eyebrow">UAS Teknologi Olahraga · Kode B1</span>
                <h1 className="sl-hero-title">Monitor Beban Latihan sRPE untuk Atlet Bulu Tangkis</h1>
                <p className="sl-hero-desc">
                  Membantu pelatih dan atlet bulu tangkis mencatat durasi serta persepsi kelelahan (Borg CR-10) langsung dari ponsel di pinggir lapangan, lalu mengubahnya menjadi <strong>beban harian, monotoni, strain, dan rasio ACWR</strong> beserta saran penyesuaian latihan.
                </p>
                <div className="sl-hero-actions">
                  <button type="button" className="sl-btn sl-btn-white" onClick={() => switchTab("input")}>
                    <IconPlusCircle />
                    <span>Mulai Input Sesi</span>
                  </button>
                  <button type="button" className="sl-btn sl-btn-ghost-light" onClick={() => switchTab("analisis")}>
                    <IconChart />
                    <span>Lihat Grafik &amp; Saran</span>
                  </button>
                </div>
              </div>
              <div className="sl-hero-meta">
                <div className="sl-hero-meta-row"><span className="sl-hero-meta-label">Mahasiswa</span><span className="sl-hero-meta-value">Abdul Hafidz Maksum</span></div>
                <div className="sl-hero-meta-row"><span className="sl-hero-meta-label">Program Studi</span><span className="sl-hero-meta-value">D4 Analisis Performa Olahraga</span></div>
                <div className="sl-hero-meta-row"><span className="sl-hero-meta-label">Instansi</span><span className="sl-hero-meta-value">Fakultas Vokasi, UNESA</span></div>
                <div className="sl-hero-meta-row"><span className="sl-hero-meta-label">Dosen Pengampu</span><span className="sl-hero-meta-value">Donny Ardy Kusuma</span></div>
                <div className="sl-hero-meta-row"><span className="sl-hero-meta-label">Penyimpanan</span><span className="sl-hero-meta-value">Auto-save Lokal + JSON/CSV</span></div>
              </div>
            </div>

            <div className="sl-kpi-grid">
              <div className="sl-kpi-card">
                <span className="sl-kpi-label">Total Atlet Aktif</span>
                <span className="sl-kpi-value">{athletes.length}</span>
                <span className="sl-kpi-sub">{homeStats.realCount} asli · {simCounts.athletes} simulasi</span>
              </div>
              <div className="sl-kpi-card">
                <span className="sl-kpi-label">Total Sesi Tercatat</span>
                <span className="sl-kpi-value">{sessions.length}</span>
                <span className="sl-kpi-sub">{homeStats.latestSession ? `Terbaru: ${formatShortID(homeStats.latestSession)}` : "Belum ada sesi"}</span>
              </div>
              <div className="sl-kpi-card">
                <span className="sl-kpi-label">Rata-rata Beban 7 Hari</span>
                <span className="sl-kpi-value">{formatNumID(Math.round(homeStats.avgWeekly), 0)} AU</span>
                <span className="sl-kpi-sub">Rentang {formatNumID(homeStats.minWeekly, 0)}–{formatNumID(homeStats.maxWeekly, 0)} AU</span>
              </div>
              <div className="sl-kpi-card">
                <span className="sl-kpi-label">Atlet Perlu Perhatian</span>
                <span className="sl-kpi-value">{homeStats.alerts}</span>
                <span className="sl-kpi-sub">{homeStats.alerts > 0 ? "Perlu evaluasi pelatih" : "Semua atlet terkendali"}</span>
              </div>
            </div>

            <div className="sl-two-col-wide">
              <div className="sl-card">
                <div className="sl-card-title">
                  <span>Status Beban Mingguan Tim (7 Hari Terakhir)</span>
                  <span className="badge badge-accent">
                    {formatShortID(addDaysISO(effectiveEndDate, -6))} – {formatShortID(effectiveEndDate)}
                  </span>
                </div>
                <p className="sl-card-desc">Klik salah satu atlet untuk langsung membuka grafik tren, perhitungan manual, dan rekomendasi latihan pribadinya.</p>
                <div className="sl-status-list">
                  {teamSummaries.length === 0 ? (
                    <div className="sl-empty">Belum ada atlet. Tambahkan atlet pada tab Input Data atau muat ulang data simulasi.</div>
                  ) : (
                    teamSummaries.map((s) => (
                      <button
                        key={s.athlete.id}
                        type="button"
                        className="sl-status-item"
                        onClick={() => {
                          setSelectedAthleteId(s.athlete.id);
                          switchTab("analisis");
                        }}
                      >
                        <div className="sl-status-item-main">
                          <div className="sl-status-item-name">
                            <span>{s.athlete.name}</span>
                            <span className={`badge ${s.athlete.isSimulated ? "badge-sim" : "badge-accent"}`}>
                              {s.athlete.isSimulated ? "Simulasi" : "Asli"}
                            </span>
                          </div>
                          <div className="sl-status-item-meta">
                            <span>{s.athlete.sector} · ACWR: <strong>{formatNumID(s.acwr.coupledAcwr, 2)}</strong></span>
                            {s.weekly.monotony !== null && s.weekly.monotony > 2.0 && (
                              <span className="badge badge-danger">Monotoni {formatNumID(s.weekly.monotony, 2)}</span>
                            )}
                          </div>
                        </div>
                        <div className="sl-status-item-metrics">
                          <span className="sl-status-item-load">{formatNumID(s.weekly.totalLoad, 0)} AU</span>
                          <span className={`badge ${s.cat.badge}`}>{s.cat.short}</span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>

              <div className="sl-grid">
                <div className="sl-card">
                  <h2 className="sl-card-title">Masalah Nyata di Lapangan</h2>
                  <p className="sl-card-desc">Alasan aplikasi ini dibutuhkan oleh pelatih &amp; atlet bulu tangkis.</p>
                  <div className="sl-info-note sl-mb-12">
                    Banyak program latihan bulu tangkis masih dinilai hanya dari perkiraan pelatih tanpa pencatatan beban objektif. Akibatnya, lonjakan intensitas <em>multi-shuttle</em> dan <em>matchplay</em> sulit terdeteksi sehingga meningkatkan risiko kelelahan kronis dan cedera non-kontak.
                  </div>
                  <p className="sl-field-help">
                    <strong>Pengguna utama:</strong> Pelatih fisik/teknik klub, mahasiswa pembina cabang bulu tangkis, dan atlet yang mencatat RPE mandiri 15–30 menit setelah latihan berakhir.
                  </p>
                </div>

                <div className="sl-card">
                  <h2 className="sl-card-title">Pemenuhan 6 Fitur Wajib</h2>
                  <p className="sl-card-desc">Seluruh fitur minimal pada kisi-kisi UAS tersedia aktif.</p>
                  <div className="sl-feature-pills">
                    <div className="sl-feature-pill"><strong>1. Input Data</strong><span>Form atlet &amp; keypad RPE</span></div>
                    <div className="sl-feature-pill"><strong>2. Hitung Otomatis</strong><span>sRPE, Monotony, ACWR</span></div>
                    <div className="sl-feature-pill"><strong>3. Visualisasi</strong><span>4 grafik interaktif Canvas</span></div>
                    <div className="sl-feature-pill"><strong>4. Interpretasi</strong><span>Kategori &amp; saran cabor</span></div>
                    <div className="sl-feature-pill"><strong>5. Simpan &amp; Ekspor</strong><span>Auto-save, CSV, JSON &amp; PDF</span></div>
                    <div className="sl-feature-pill"><strong>6. Ramah Ponsel</strong><span>Navigasi bawah &amp; toggle tema</span></div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ==================== TAB 2: INPUT DATA ==================== */}
        {activeTab === "input" && (
          <section className="sl-panel" aria-label="Input Data Atlet dan Sesi">
            <div className="sl-section-head">
              <div>
                <h2 className="sl-section-title">Input Data Latihan &amp; Profil Atlet</h2>
                <p className="sl-section-subtitle">Catat sesi latihan bulu tangkis dengan cepat. Setiap perubahan langsung tersimpan otomatis di browser.</p>
              </div>
            </div>

            <div className="sl-two-col-wide">
              <div className="sl-card">
                <div className="sl-card-title">
                  <span>{editingId ? "Edit Sesi Latihan sRPE" : "Catat Sesi Latihan sRPE"}</span>
                  {editingId && <span className="badge badge-info">Mode Edit</span>}
                </div>
                <p className="sl-card-desc">Minta atlet memilih skor RPE Borg CR-10 (15–30 menit seusai latihan) agar mencerminkan intensitas keseluruhan sesi.</p>

                <form className="sl-form-grid" onSubmit={handleSessionSubmit} noValidate>
                  <div className="sl-form-row-2">
                    <div className="sl-field">
                      <label htmlFor="sl-session-athlete">Pilih Atlet</label>
                      <select
                        id="sl-session-athlete"
                        className={`sl-select ${sessionErrors.athlete ? "is-invalid" : ""}`}
                        value={formAthleteId}
                        onChange={(e) => setFormAthleteId(e.target.value)}
                      >
                        {athletes.length === 0 ? (
                          <option value="">Belum ada atlet</option>
                        ) : (
                          athletes.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name} — {a.sector}{a.isSimulated ? " [Simulasi]" : ""}
                            </option>
                          ))
                        )}
                      </select>
                      <span className="sl-field-error">{sessionErrors.athlete || ""}</span>
                    </div>

                    <div className="sl-field">
                      <label htmlFor="sl-session-date">Tanggal Sesi</label>
                      <input
                        id="sl-session-date"
                        type="date"
                        className={`sl-input ${sessionErrors.date ? "is-invalid" : ""}`}
                        value={formDate}
                        onChange={(e) => setFormDate(e.target.value)}
                      />
                      <span className="sl-field-error">{sessionErrors.date || ""}</span>
                    </div>
                  </div>

                  <div className="sl-form-row-2">
                    <div className="sl-field">
                      <label htmlFor="sl-session-duration">
                        Durasi Latihan <span className="sl-unit-hint">(menit, 1–300)</span>
                      </label>
                      <input
                        id="sl-session-duration"
                        type="number"
                        inputMode="numeric"
                        min="1"
                        max="300"
                        step="1"
                        className={`sl-input sl-tabular ${sessionErrors.duration ? "is-invalid" : ""}`}
                        placeholder="Contoh: 90"
                        value={formDuration}
                        onChange={(e) => setFormDuration(e.target.value)}
                      />
                      <span className="sl-field-error">{sessionErrors.duration || ""}</span>
                    </div>

                    <div className="sl-field">
                      <label htmlFor="sl-session-type">Jenis Sesi Bulu Tangkis</label>
                      <select
                        id="sl-session-type"
                        className="sl-select"
                        value={formType}
                        onChange={(e) => setFormType(e.target.value)}
                      >
                        {SESSION_TYPES.map((tp) => (
                          <option key={tp} value={tp}>{tp}</option>
                        ))}
                      </select>
                      <span className="sl-field-error" />
                    </div>
                  </div>

                  <div className="sl-field">
                    <label htmlFor="sl-session-rpe">
                      Skor RPE — Borg CR-10 <span className="sl-unit-hint">(skala 0–10)</span>
                    </label>
                    <div className="sl-rpe-wrap">
                      <div className="sl-rpe-buttons" role="group" aria-label="Pilih skor RPE 0 sampai 10">
                        {RPE_SCALE.map((item) => (
                          <button
                            key={item.value}
                            type="button"
                            data-zone={item.zone}
                            className={`sl-rpe-btn ${Number.isFinite(previewRpe) && Math.round(previewRpe) === item.value ? "is-selected" : ""}`}
                            aria-label={`RPE ${item.value} ${item.label}`}
                            onClick={() => setFormRpe(String(item.value))}
                          >
                            {item.value}
                          </button>
                        ))}
                      </div>
                      <input
                        id="sl-session-rpe"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        max="10"
                        step="0.5"
                        className={`sl-input sl-tabular ${sessionErrors.rpe ? "is-invalid" : ""}`}
                        value={formRpe}
                        onChange={(e) => setFormRpe(e.target.value)}
                      />
                      <div className="sl-rpe-caption">
                        <strong>
                          {Number.isFinite(previewRpe) ? formatNumID(previewRpe, previewRpe % 1 === 0 ? 0 : 1) : "–"} — {previewRpeMeta.label}
                        </strong>
                        <span className={`badge ${previewRpeMeta.badge}`}>Zona {previewRpeMeta.zoneLabel}</span>
                      </div>
                    </div>
                    <span className="sl-field-error">{sessionErrors.rpe || ""}</span>
                  </div>

                  <div className="sl-field">
                    <label htmlFor="sl-session-notes">Catatan Lapangan <span className="sl-unit-hint">(opsional)</span></label>
                    <textarea
                      id="sl-session-notes"
                      className="sl-textarea"
                      placeholder="Misal: fokus pertahanan smash silang, keluhan pegal bahu kanan ringan, dll."
                      value={formNotes}
                      onChange={(e) => setFormNotes(e.target.value)}
                    />
                  </div>

                  <div className="sl-preview-box" aria-live="polite">
                    <div className="sl-preview-load">
                      <div>
                        <span className="sl-kpi-label">Pratinjau Beban Latihan (sRPE)</span>
                        <div className="sl-preview-load-num">{formatNumID(previewLoad, 0)} AU</div>
                      </div>
                      <span className={`badge ${previewCat.badge}`}>{previewCat.label}</span>
                    </div>
                    <div className="sl-preview-formula">
                      sRPE = RPE ({Number.isFinite(previewRpe) ? formatNumID(previewRpe, previewRpe % 1 === 0 ? 0 : 1) : "?"}) × Durasi ({Number.isFinite(previewDur) ? formatNumID(previewDur, 0) : "?"} menit) = {formatNumID(previewLoad, 0)} AU
                    </div>
                    <div className="sl-field-help">Sumber rumus: Foster dkk. (2001), JSCR 15(1):109–115.</div>
                  </div>

                  <div className="sl-btn-row">
                    <button type="submit" className="sl-btn sl-btn-primary">
                      <IconSave />
                      <span>{editingId ? "Perbarui Sesi" : "Simpan Sesi Latihan"}</span>
                    </button>
                    {editingId && (
                      <button type="button" className="sl-btn sl-btn-secondary" onClick={resetSessionForm}>
                        Batal Edit
                      </button>
                    )}
                  </div>
                </form>
              </div>

              <div className="sl-grid">
                <div className="sl-card">
                  <h3 className="sl-card-title">Tambah Atlet Baru</h3>
                  <p className="sl-card-desc">Atlet yang ditambahkan secara manual otomatis berlabel <strong>Data Asli</strong>.</p>
                  <form className="sl-form-grid" onSubmit={handleAthleteSubmit} noValidate>
                    <div className="sl-field">
                      <label htmlFor="sl-ath-name">Nama Lengkap Atlet</label>
                      <input
                        id="sl-ath-name"
                        type="text"
                        className={`sl-input ${athErrors.name ? "is-invalid" : ""}`}
                        placeholder="Contoh: Bagas Maulana"
                        value={athName}
                        onChange={(e) => setAthName(e.target.value)}
                      />
                      <span className="sl-field-error">{athErrors.name || ""}</span>
                    </div>

                    <div className="sl-form-row-2">
                      <div className="sl-field">
                        <label htmlFor="sl-ath-sector">Nomor Spesialisasi</label>
                        <select id="sl-ath-sector" className="sl-select" value={athSector} onChange={(e) => setAthSector(e.target.value)}>
                          {SECTORS.map((sec) => <option key={sec} value={sec}>{sec}</option>)}
                        </select>
                      </div>
                      <div className="sl-field">
                        <label htmlFor="sl-ath-age">Usia <span className="sl-unit-hint">(tahun)</span></label>
                        <input
                          id="sl-ath-age"
                          type="number"
                          inputMode="numeric"
                          min="10"
                          max="60"
                          className={`sl-input sl-tabular ${athErrors.age ? "is-invalid" : ""}`}
                          value={athAge}
                          onChange={(e) => setAthAge(e.target.value)}
                        />
                        <span className="sl-field-error">{athErrors.age || ""}</span>
                      </div>
                    </div>

                    <div className="sl-form-row-2">
                      <div className="sl-field">
                        <label htmlFor="sl-ath-gender">Jenis Kelamin</label>
                        <select id="sl-ath-gender" className="sl-select" value={athGender} onChange={(e) => setAthGender(e.target.value)}>
                          <option value="Laki-laki">Laki-laki</option>
                          <option value="Perempuan">Perempuan</option>
                        </select>
                      </div>
                      <div className="sl-field">
                        <label htmlFor="sl-ath-weight">Berat Badan <span className="sl-unit-hint">(kg)</span></label>
                        <input
                          id="sl-ath-weight"
                          type="number"
                          inputMode="decimal"
                          min="25"
                          max="150"
                          step="0.1"
                          placeholder="65"
                          className={`sl-input sl-tabular ${athErrors.weight ? "is-invalid" : ""}`}
                          value={athWeight}
                          onChange={(e) => setAthWeight(e.target.value)}
                        />
                        <span className="sl-field-error">{athErrors.weight || ""}</span>
                      </div>
                    </div>

                    <button type="submit" className="sl-btn sl-btn-secondary sl-btn-block">
                      Tambah Profil Atlet
                    </button>
                  </form>
                </div>

                <div className="sl-card">
                  <div className="sl-card-title">
                    <span>Daftar Atlet Terdaftar</span>
                    <span className="badge badge-neutral">{athletes.length} atlet</span>
                  </div>
                  <p className="sl-card-desc">Kelola profil atlet yang tersedia di aplikasi.</p>
                  <div className="sl-athlete-list">
                    {athletes.length === 0 ? (
                      <div className="sl-empty">Belum ada profil atlet.</div>
                    ) : (
                      athletes.map((a) => {
                        const count = sessions.filter((s) => s.athleteId === a.id).length;
                        return (
                          <div key={a.id} className="sl-athlete-chip">
                            <div>
                              <div className="sl-athlete-chip-name">
                                <span>{a.name}</span>
                                <span className={`badge ${a.isSimulated ? "badge-sim" : "badge-accent"}`}>
                                  {a.isSimulated ? "Simulasi" : "Asli"}
                                </span>
                              </div>
                              <div className="sl-athlete-chip-meta">
                                {a.sector} · {a.age} th{a.weightKg ? ` · ${a.weightKg} kg` : ""} · {count} sesi
                              </div>
                            </div>
                            <button type="button" className="sl-btn sl-btn-sm sl-btn-danger" onClick={() => confirmDeleteAthlete(a)}>
                              Hapus
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ==================== TAB 3: ANALISIS & GRAFIK ==================== */}
        {activeTab === "analisis" && (
          <section className="sl-panel" aria-label="Analisis Grafik dan Interpretasi">
            <div className="sl-section-head">
              <div>
                <h2 className="sl-section-title">Analisis Beban, Grafik &amp; Interpretasi</h2>
                <p className="sl-section-subtitle">Visualisasi otomatis dari data tersimpan beserta kategori hasil, rekomendasi latihan, dan audit hitung manual.</p>
              </div>
              <div className="sl-btn-row sl-no-print">
                <button
                  type="button"
                  className="sl-btn sl-btn-secondary sl-btn-sm"
                  onClick={() =>
                    handlePrint(activeAthlete ? `Laporan sRPE Bulu Tangkis — ${activeAthlete.name}` : "Laporan sRPE Bulu Tangkis")
                  }
                >
                  <IconPrint />
                  <span>Cetak Laporan PDF</span>
                </button>
              </div>
            </div>

            <div className="sl-filter-bar">
              <div className="sl-field">
                <label htmlFor="sl-analysis-athlete">Pilih Atlet yang Dianalisis</label>
                <select
                  id="sl-analysis-athlete"
                  className="sl-select"
                  value={activeAthlete?.id || ""}
                  onChange={(e) => setSelectedAthleteId(e.target.value)}
                >
                  {athletes.length === 0 ? (
                    <option value="">Belum ada atlet</option>
                  ) : (
                    athletes.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} — {a.sector}{a.isSimulated ? " [Simulasi]" : ""}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="sl-field">
                <label htmlFor="sl-analysis-end-date">Tanggal Akhir Analisis (Jendela 28 Hari)</label>
                <input
                  id="sl-analysis-end-date"
                  type="date"
                  className="sl-input"
                  value={effectiveEndDate}
                  onChange={(e) => {
                    if (e.target.value) setAnalysisEndDate(e.target.value);
                  }}
                />
              </div>

              <div className="sl-field">
                <label htmlFor="sl-analysis-window">Rentang Tampilan Grafik Harian</label>
                <select
                  id="sl-analysis-window"
                  className="sl-select"
                  value={analysisWindow}
                  onChange={(e) => setAnalysisWindow(Number(e.target.value) || 28)}
                >
                  <option value={28}>28 Hari Terakhir (4 Minggu)</option>
                  <option value={14}>14 Hari Terakhir (2 Minggu)</option>
                  <option value={7}>7 Hari Terakhir (1 Minggu)</option>
                </select>
              </div>
            </div>

            {!activeAthlete || !analysisData ? (
              <div className="sl-card">
                <div className="sl-empty">Tambahkan atlet pada tab Input Data terlebih dahulu untuk menampilkan analisis.</div>
              </div>
            ) : (
              <>
                <div className="sl-card sl-mb-16">
                  <div className="sl-card-title">
                    <span>{activeAthlete.name} — {activeAthlete.sector}</span>
                    <span className={`badge ${activeAthlete.isSimulated ? "badge-sim" : "badge-accent"}`}>
                      {activeAthlete.isSimulated ? "DATA SIMULASI" : "DATA ASLI"}
                    </span>
                  </div>
                  <p className="sl-card-desc">
                    Jendela akut: {formatShortID(addDaysISO(effectiveEndDate, -6))}–{formatShortID(effectiveEndDate)} (7 hr) · Kronis: {formatShortID(addDaysISO(effectiveEndDate, -27))}–{formatShortID(effectiveEndDate)} (28 hr).
                  </p>

                  <div className="sl-interp-grid">
                    <div className="sl-interp-card">
                      <div className="sl-interp-head">
                        <span className="sl-interp-label">Beban 7 Hari (Akut)</span>
                        <span className={`badge ${analysisData.interp.chgCat.badge}`}>{analysisData.interp.chgCat.label}</span>
                      </div>
                      <div className="sl-interp-value">{formatNumID(analysisData.weekly.totalLoad, 0)} AU</div>
                      <div className="sl-interp-note">
                        Rata-rata harian: {formatNumID(analysisData.weekly.meanDaily, 1)} AU ({analysisData.weekly.activeDays} hr aktif, {analysisData.weekly.restDays} hr istirahat)
                      </div>
                    </div>

                    <div className="sl-interp-card">
                      <div className="sl-interp-head">
                        <span className="sl-interp-label">ACWR (7:28 Klasik)</span>
                        <span className={`badge ${analysisData.interp.acwrCat.badge}`}>{analysisData.interp.acwrCat.short}</span>
                      </div>
                      <div className="sl-interp-value">{formatNumID(analysisData.acwr.coupledAcwr, 2)}</div>
                      <div className="sl-interp-note">
                        Uncoupled (7:21): {formatNumID(analysisData.acwr.uncoupledAcwr, 2)} · Kronis: {formatNumID(analysisData.acwr.chronicAvg28, 1)} AU/hr
                      </div>
                    </div>

                    <div className="sl-interp-card">
                      <div className="sl-interp-head">
                        <span className="sl-interp-label">Monotoni &amp; Strain</span>
                        <span className={`badge ${analysisData.interp.monoCat.badge}`}>{analysisData.interp.monoCat.short}</span>
                      </div>
                      <div className="sl-interp-value">{formatNumID(analysisData.weekly.monotony, 2)}</div>
                      <div className="sl-interp-note">Training Strain: {formatNumID(analysisData.weekly.strain, 0)} AU</div>
                    </div>
                  </div>

                  <div className={`sl-reco-box level-${analysisData.interp.level}`}>
                    <div className="sl-card-title">
                      <span>{analysisData.interp.headline}</span>
                      <span className={`badge ${analysisData.interp.acwrCat.badge}`}>{analysisData.interp.acwrCat.label}</span>
                    </div>
                    <ul className="sl-reco-list">
                      {analysisData.interp.recommendations.map((r, i) => <li key={i}>{r}</li>)}
                    </ul>
                  </div>
                </div>

                <div className="sl-two-col sl-mb-16">
                  <div className="sl-card">
                    <h3 className="sl-card-title">1. Beban Latihan Harian &amp; Tren 7 Hari</h3>
                    <p className="sl-card-desc">Batang menunjukkan total sRPE per hari (termasuk hari istirahat = 0 AU); garis menunjukkan rata-rata bergerak 7 hari.</p>
                    <DailyLoadChart trendPoints={analysisData.trendPoints} isDark={isDark} onTooltip={setTooltip} />
                    <div className="sl-chart-legend">
                      <span className="sl-legend-item"><span className="sl-legend-swatch swatch-teal" />Beban Harian (AU)</span>
                      <span className="sl-legend-item"><span className="sl-legend-swatch sl-legend-swatch-line swatch-amber" />Rata-rata 7 Hari (AU)</span>
                    </div>
                  </div>

                  <div className="sl-card">
                    <h3 className="sl-card-title">2. Tren ACWR dengan Pita Zona Optimal</h3>
                    <p className="sl-card-desc">Pita hijau menandai <em>sweet spot</em> 0,80–1,30 (Gabbett, 2016). Di atas 1,50 menunjukkan lonjakan risiko tinggi.</p>
                    <AcwrTrendChart trendPoints={analysisData.trendPoints} isDark={isDark} onTooltip={setTooltip} />
                    <div className="sl-chart-legend">
                      <span className="sl-legend-item"><span className="sl-legend-swatch sl-legend-swatch-line swatch-sky" />ACWR 7:28 (Coupled)</span>
                      <span className="sl-legend-item"><span className="sl-legend-swatch swatch-green" />Optimal (0,80–1,30)</span>
                      <span className="sl-legend-item"><span className="sl-legend-swatch swatch-redsoft" />Risiko (&gt; 1,50)</span>
                    </div>
                  </div>
                </div>

                <div className="sl-two-col-wide sl-mb-16">
                  <div className="sl-card">
                    <h3 className="sl-card-title">3. Perbandingan Beban Mingguan Antaratlet</h3>
                    <p className="sl-card-desc">Total sRPE 7 hari terakhir tiap atlet terhadap garis rata-rata tim, diwarnai berdasarkan status ACWR.</p>
                    <TeamCompareChart items={analysisData.teamCompareItems} teamAvg={analysisData.teamAvg} isDark={isDark} onTooltip={setTooltip} />
                    <div className="sl-chart-legend">
                      <span className="sl-legend-item"><span className="sl-legend-swatch swatch-teal" />Optimal</span>
                      <span className="sl-legend-item"><span className="sl-legend-swatch swatch-sky" />Rendah (&lt;0,80)</span>
                      <span className="sl-legend-item"><span className="sl-legend-swatch swatch-amber" />Waspada</span>
                      <span className="sl-legend-item"><span className="sl-legend-swatch swatch-red" />Risiko Tinggi</span>
                      <span className="sl-legend-item"><span className="sl-legend-swatch sl-legend-swatch-line swatch-violet" />Rata-rata Tim</span>
                    </div>
                  </div>

                  <div className="sl-card">
                    <h3 className="sl-card-title">4. Distribusi Zona Intensitas RPE</h3>
                    <p className="sl-card-desc">Proporsi jumlah sesi atlet terpilih pada 28 hari terakhir menurut zona Borg CR-10.</p>
                    <RpeDonutChart buckets={analysisData.rpeBuckets} isDark={isDark} onTooltip={setTooltip} />
                    <div className="sl-chart-legend">
                      {analysisData.rpeBuckets.map((b) => {
                        const pct = analysisData.totalRpeSessions > 0 ? Math.round((b.count / analysisData.totalRpeSessions) * 100) : 0;
                        return (
                          <span key={b.key} className="sl-legend-item">
                            <span className={`sl-legend-swatch ${b.swatchClass}`} />
                            {b.label}: <strong>{b.count}</strong> ({pct}%)
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="sl-card">
                  <h3 className="sl-card-title">Verifikasi Hitung Manual (Langkah Substitusi Angka)</h3>
                  <p className="sl-card-desc">Transparansi perhitungan untuk memudahkan pengecekan silang dengan kalkulator/Excel saat presentasi dan tanya jawab.</p>
                  <div className="sl-calc-steps">
                    {analysisData.manualSteps.map((st, i) => (
                      <div key={i} className="sl-calc-step">
                        <div className="sl-calc-title">
                          <span>{st.title}</span>
                          <span className="badge badge-accent">{st.badge}</span>
                        </div>
                        <div className="sl-calc-formula">{st.formula}</div>
                        <div className="sl-calc-sub">{st.substitution}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        {/* ==================== TAB 4: RIWAYAT & EKSPOR ==================== */}
        {activeTab === "riwayat" && (
          <section className="sl-panel" aria-label="Riwayat Data dan Ekspor">
            <div className="sl-section-head">
              <div>
                <h2 className="sl-section-title">Riwayat Data, Penyimpanan &amp; Ekspor</h2>
                <p className="sl-section-subtitle">Seluruh data tersimpan otomatis di browser (<code>localStorage</code>). Unduh CSV untuk Excel atau backup JSON kapan saja.</p>
              </div>
            </div>

            <div className="sl-card sl-mb-16">
              <h3 className="sl-card-title">Ekspor &amp; Manajemen Data</h3>
              <p className="sl-card-desc">File CSV menggunakan format UTF-8 BOM agar langsung rapi saat dibuka di Microsoft Excel.</p>

              <div className="sl-storage-bar">
                <div>
                  <strong>Status Penyimpanan: </strong>
                  {saveStatus === "saved" ? (
                    <span className="badge badge-success">Auto-save Aktif · {formatTimeID(lastSavedAt)}</span>
                  ) : (
                    <span className="badge badge-danger">Penyimpanan Lokal Tidak Tersedia</span>
                  )}
                  <span style={{ marginLeft: 8, color: "var(--text-muted)" }}>
                    ({athletes.length} atlet · {sessions.length} sesi)
                  </span>
                </div>
                <button type="button" className="sl-btn sl-btn-sm sl-btn-secondary" onClick={manualSaveNow}>
                  <IconSave />
                  <span>Simpan Sekarang</span>
                </button>
              </div>

              <div className="sl-btn-row">
                <button
                  type="button"
                  className="sl-btn sl-btn-primary"
                  onClick={() => {
                    exportSessionsCsv(athletes, sessions);
                    pushToast("File CSV sesi berhasil diunduh.");
                  }}
                >
                  <IconDownload />
                  <span>Unduh CSV Sesi</span>
                </button>
                <button
                  type="button"
                  className="sl-btn sl-btn-secondary"
                  onClick={() => {
                    exportSummaryCsv(athletes, sessions, effectiveEndDate);
                    pushToast("File CSV rekap tim berhasil diunduh.");
                  }}
                >
                  <IconFileText />
                  <span>Unduh CSV Rekap Tim</span>
                </button>
                <button
                  type="button"
                  className="sl-btn sl-btn-secondary"
                  onClick={() => {
                    exportJsonBackup(athletes, sessions, effectiveEndDate);
                    pushToast("Backup JSON berhasil diunduh.");
                  }}
                >
                  <span>Backup JSON</span>
                </button>
                <button
                  type="button"
                  className="sl-btn sl-btn-secondary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <span>Restore JSON</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="sl-file-hidden"
                  onChange={handleRestoreFile}
                />
                <button type="button" className="sl-btn sl-btn-secondary" onClick={handleReloadSim}>
                  <span>Muat Ulang Simulasi</span>
                </button>
                <button type="button" className="sl-btn sl-btn-danger" onClick={handleClearSim}>
                  <span>Hapus Data Simulasi</span>
                </button>
              </div>
            </div>

            <div className="sl-card">
              <div className="sl-table-toolbar">
                <div className="sl-table-controls">
                  <input
                    type="search"
                    className="sl-input sl-search-input"
                    placeholder="Cari nama, jenis sesi, catatan..."
                    value={historySearch}
                    onChange={(e) => {
                      setHistorySearch(e.target.value);
                      setHistoryPage(1);
                    }}
                  />
                  <select
                    className="sl-select sl-search-input"
                    value={historyAthleteFilter}
                    onChange={(e) => {
                      setHistoryAthleteFilter(e.target.value);
                      setHistoryPage(1);
                    }}
                  >
                    <option value="all">Semua Atlet</option>
                    {athletes.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} — {a.sector}{a.isSimulated ? " [Simulasi]" : ""}
                      </option>
                    ))}
                  </select>
                  <select
                    className="sl-select sl-search-input"
                    value={historyLabelFilter}
                    onChange={(e) => {
                      setHistoryLabelFilter(e.target.value);
                      setHistoryPage(1);
                    }}
                  >
                    <option value="all">Asli &amp; Simulasi</option>
                    <option value="real">Hanya Data Asli</option>
                    <option value="sim">Hanya Simulasi</option>
                  </select>
                </div>
                <span className="badge badge-neutral">{filteredSessions.length} baris</span>
              </div>

              {/* Tampilan Kartu Fleksibel Khusus Ponsel (< 720px) */}
              <div className="sl-history-cards" aria-label="Daftar riwayat sesi">
                {pageRows.length === 0 ? (
                  <div className="sl-empty">Tidak ada sesi yang cocok dengan filter.</div>
                ) : (
                  pageRows.map((s) => {
                    const a = athleteMap.get(s.athleteId);
                    const load = calcSessionLoad(s.rpe, s.durationMin);
                    const rpeMeta = getRpeMeta(s.rpe);
                    return (
                      <article key={s.id} className="sl-history-card">
                        <div className="sl-history-card-top">
                          <div>
                            <div className="sl-history-card-title">{a ? a.name : s.athleteId}</div>
                            <div className="sl-history-card-date">{s.date} · {s.type}</div>
                          </div>
                          <div className="sl-history-card-load">
                            <strong>{formatNumID(load, 0)} AU</strong>
                            <span className={`badge ${s.isSimulated ? "badge-sim" : "badge-accent"}`}>
                              {s.isSimulated ? "Simulasi" : "Asli"}
                            </span>
                          </div>
                        </div>
                        <div className="sl-history-card-meta">
                          <span>Durasi: <strong>{formatNumID(s.durationMin, 0)} mnt</strong></span>
                          <span>RPE: <strong>{formatNumID(s.rpe, s.rpe % 1 === 0 ? 0 : 1)}</strong></span>
                          <span className={`badge ${rpeMeta.badge}`}>{rpeMeta.zoneLabel}</span>
                        </div>
                        {s.notes && <div className="sl-history-card-notes">“{s.notes}”</div>}
                        <div className="sl-history-card-actions">
                          <button type="button" className="sl-btn sl-btn-sm sl-btn-secondary" onClick={() => startEditSession(s)}>
                            Edit
                          </button>
                          <button type="button" className="sl-btn sl-btn-sm sl-btn-danger" onClick={() => confirmDeleteSession(s.id)}>
                            Hapus
                          </button>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>

              {/* Tampilan Tabel Khusus Tablet & Desktop (>= 720px) */}
              <div className="sl-table-scroll">
                <table className="sl-table">
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>Atlet</th>
                      <th>Jenis Sesi</th>
                      <th className="sl-col-num">Durasi (mnt)</th>
                      <th className="sl-col-num">RPE</th>
                      <th className="sl-col-num">sRPE (AU)</th>
                      <th>Label</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="sl-empty">Tidak ada sesi yang cocok dengan filter.</td>
                      </tr>
                    ) : (
                      pageRows.map((s) => {
                        const a = athleteMap.get(s.athleteId);
                        const load = calcSessionLoad(s.rpe, s.durationMin);
                        return (
                          <tr key={s.id}>
                            <td className="sl-tabular">{s.date}</td>
                            <td><strong>{a ? a.name : s.athleteId}</strong></td>
                            <td>{s.type}</td>
                            <td className="sl-col-num">{formatNumID(s.durationMin, 0)}</td>
                            <td className="sl-col-num">{formatNumID(s.rpe, s.rpe % 1 === 0 ? 0 : 1)}</td>
                            <td className="sl-col-num"><strong>{formatNumID(load, 0)}</strong></td>
                            <td>
                              <span className={`badge ${s.isSimulated ? "badge-sim" : "badge-accent"}`}>
                                {s.isSimulated ? "Simulasi" : "Asli"}
                              </span>
                            </td>
                            <td>
                              <div className="sl-table-actions">
                                <button type="button" className="sl-btn sl-btn-sm sl-btn-secondary" onClick={() => startEditSession(s)}>
                                  Edit
                                </button>
                                <button type="button" className="sl-btn sl-btn-sm sl-btn-danger" onClick={() => confirmDeleteSession(s.id)}>
                                  Hapus
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="sl-pagination">
                <span>
                  Menampilkan {filteredSessions.length ? pageStart + 1 : 0}–{pageStart + pageRows.length} dari {filteredSessions.length} data (Hal. {safePage}/{totalPages})
                </span>
                <div className="sl-btn-row">
                  <button
                    type="button"
                    className="sl-btn sl-btn-sm sl-btn-secondary"
                    disabled={safePage <= 1}
                    onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                  >
                    Sebelumnya
                  </button>
                  <button
                    type="button"
                    className="sl-btn sl-btn-sm sl-btn-secondary"
                    disabled={safePage >= totalPages}
                    onClick={() => setHistoryPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Berikutnya
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ==================== TAB 5: RUMUS & RUJUKAN ==================== */}
        {activeTab === "rumus" && (
          <section className="sl-panel" aria-label="Rumus Satuan dan Rujukan Ilmiah">
            <div className="sl-section-head">
              <div>
                <h2 className="sl-section-title">Lembar Rumus, Satuan &amp; Rujukan Ilmiah</h2>
                <p className="sl-section-subtitle">Seluruh rumus, satuan, norma interpretasi, dan sumber jurnal primer yang digunakan aplikasi ShuttleLoad.</p>
              </div>
              <div className="sl-btn-row sl-no-print">
                <button
                  type="button"
                  className="sl-btn sl-btn-primary sl-btn-sm"
                  onClick={() => handlePrint("Lembar Rumus & Rujukan — ShuttleLoad (B1 sRPE Bulu Tangkis)")}
                >
                  <IconPrint />
                  <span>Cetak 1 Halaman PDF</span>
                </button>
              </div>
            </div>

            <div className="sl-formula-grid sl-mb-16">
              <div className="sl-formula-card">
                <h4>1. Beban Latihan Harian (sRPE Training Load)</h4>
                <div className="sl-formula-eq">sRPE Load (AU) = RPE × Durasi (menit)</div>
                <p className="sl-formula-meta"><strong>Variabel &amp; Satuan:</strong> RPE = skor Borg CR-10 (0–10); Durasi = menit sesi latihan; Output = <em>Arbitrary Units</em> (AU). Diisi 15–30 menit setelah sesi.</p>
                <p className="sl-formula-meta"><strong>Rujukan:</strong> Foster dkk. (2001); Borg (1982).</p>
              </div>

              <div className="sl-formula-card">
                <h4>2. Total Beban Mingguan (Weekly Load)</h4>
                <div className="sl-formula-eq">Weekly Load (AU) = Σ Load_i  (i = 1 s/d 7 hari)</div>
                <p className="sl-formula-meta"><strong>Variabel &amp; Satuan:</strong> Penjumlahan total beban harian selama 7 hari berurutan (hari istirahat dihitung 0 AU). Output = AU/minggu.</p>
                <p className="sl-formula-meta"><strong>Rujukan:</strong> Foster (1998).</p>
              </div>

              <div className="sl-formula-card">
                <h4>3. Monotoni &amp; Training Strain</h4>
                <div className="sl-formula-eq">Monotony = Mean_7hari / SD_populasi_7hari</div>
                <div className="sl-formula-eq">Strain (AU) = Weekly Load × Monotony</div>
                <p className="sl-formula-meta"><strong>Catatan hitung Excel:</strong> Menggunakan simpangan baku populasi 7 hari (<code>STDEV.P</code>, pembagi <em>n</em> = 7). Bila SD = 0, monotoni ditampilkan <code>–</code>.</p>
                <p className="sl-formula-meta"><strong>Rujukan:</strong> Foster (1998).</p>
              </div>

              <div className="sl-formula-card">
                <h4>4. ACWR &amp; Perubahan Mingguan</h4>
                <div className="sl-formula-eq">ACWR = Mean_Akut (7 hr) / Mean_Kronis (28 hr)</div>
                <div className="sl-formula-eq">Δ% = ((W_ini − W_lalu) / W_lalu) × 100%</div>
                <p className="sl-formula-meta"><strong>Transparansi metodologis:</strong> Aplikasi juga menghitung <em>uncoupled ACWR</em> (7 hari dibanding 21 hari sebelumnya) untuk meminimalkan bias <em>mathematical coupling</em> (Lolli dkk., 2019).</p>
                <p className="sl-formula-meta"><strong>Rujukan:</strong> Gabbett (2016); Lolli dkk. (2019).</p>
              </div>
            </div>

            <div className="sl-two-col sl-mb-16">
              <div className="sl-card">
                <h3 className="sl-card-title">Ambang Batas Interpretasi</h3>
                <p className="sl-card-desc">Acuan kategori otomatis untuk memberi saran tindak lanjut kepada pelatih.</p>
                <table className="sl-norm-table">
                  <thead>
                    <tr><th>Metrik</th><th>Rentang</th><th>Kategori</th></tr>
                  </thead>
                  <tbody>
                    <tr><td>ACWR (7:28)</td><td>&lt; 0,80</td><td>Undertraining / Rendah</td></tr>
                    <tr><td>ACWR (7:28)</td><td>0,80 – 1,30</td><td>Optimal (Sweet Spot)</td></tr>
                    <tr><td>ACWR (7:28)</td><td>1,31 – 1,50</td><td>Waspada (Moderat)</td></tr>
                    <tr><td>ACWR (7:28)</td><td>&gt; 1,50</td><td>Risiko Lonjakan Tinggi</td></tr>
                    <tr><td>Monotoni</td><td>&lt; 1,50 / 1,50–2,00 / &gt; 2,00</td><td>Baik / Moderat / Tinggi</td></tr>
                    <tr><td>Δ Mingguan</td><td>≤ 10% / 10–15% / &gt; 15%</td><td>Aman / Hati-hati / Lonjakan</td></tr>
                  </tbody>
                </table>
              </div>

              <div className="sl-card">
                <h3 className="sl-card-title">Skala Borg CR-10 (Ringkas)</h3>
                <p className="sl-card-desc">Panduan pengisian skor intensitas subjektif untuk atlet bulu tangkis.</p>
                <table className="sl-norm-table">
                  <thead>
                    <tr><th>Skor</th><th>Keterangan</th><th>Zona Intensitas</th></tr>
                  </thead>
                  <tbody>
                    <tr><td>0 – 1</td><td>Istirahat / sangat ringan sekali</td><td>Istirahat / Pemulihan</td></tr>
                    <tr><td>2 – 3</td><td>Ringan – sedang</td><td>Rendah (Aerobik ringan)</td></tr>
                    <tr><td>4 – 5</td><td>Agak berat – berat</td><td>Sedang (Drilling terkontrol)</td></tr>
                    <tr><td>6 – 7</td><td>Berat – sangat berat</td><td>Tinggi (Multi-shuttle / Match)</td></tr>
                    <tr><td>8 – 10</td><td>Sangat berat sekali – maksimal</td><td>Maksimal (Sprint / Final set)</td></tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="sl-card sl-mb-16">
              <h3 className="sl-card-title">Daftar Rujukan Ilmiah Primer</h3>
              <ol className="sl-ref-list">
                <li>Borg, G. A. (1982). Psychophysical bases of perceived exertion. <em>Medicine &amp; Science in Sports &amp; Exercise</em>, 14(5), 377–381.</li>
                <li>Foster, C. (1998). Monitoring training in athletes with reference to overtraining syndrome. <em>Medicine &amp; Science in Sports &amp; Exercise</em>, 30(7), 1164–1168. doi:10.1097/00005768-199807000-00023</li>
                <li>Foster, C., Florhaug, J. A., Franklin, J., Gottschall, L., Hrovatin, L. A., Parker, S., Doleshal, P., &amp; Dodge, C. (2001). A new approach to monitoring exercise training. <em>Journal of Strength and Conditioning Research</em>, 15(1), 109–115. doi:10.1519/00124278-200102000-00019</li>
                <li>Gabbett, T. J. (2016). The training—injury prevention paradox: should athletes be training smarter and harder? <em>British Journal of Sports Medicine</em>, 50(5), 273–280. doi:10.1136/bjsports-2015-095788</li>
                <li>Lolli, L., Batterham, A. M., Hawkins, R., Kelly, D. M., Strudwick, A. J., Thorpe, R., Gregson, W., &amp; Atkinson, G. (2019). Mathematical coupling causes spurious correlation within the conventional acute-to-chronic workload ratio calculations. <em>British Journal of Sports Medicine</em>, 53(15), 921–922. doi:10.1136/bjsports-2017-098110</li>
              </ol>
            </div>

            <div className="sl-warning-note">
              <strong>Catatan Keterbatasan &amp; Transparansi Alat Bantu:</strong> Nilai sRPE dan ACWR adalah alat bantu pengambilan keputusan kepelatihan, bukan diagnosis medis cedera tunggal. Kombinasikan dengan pemantauan <em>wellness</em>, kualitas tidur, dan keluhan fisik atlet. Versi JSX ini menyimpan data secara otomatis di <code>localStorage</code> serta mendukung ekspor CSV &amp; backup/restore JSON.
            </div>
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="sl-footer">
        <div>
          <strong>ShuttleLoad (B1 — Beban Latihan sRPE · Bulu Tangkis)</strong><br />
          Abdul Hafidz Maksum · D4 Analisis Performa Olahraga, Fakultas Vokasi, Universitas Negeri Surabaya
        </div>
        <div className="sl-footer-right">
          UAS Teknologi Olahraga · Dosen: Donny Ardy Kusuma<br />
          Versi React JSX mandiri (auto-save <code>localStorage</code>)
        </div>
      </footer>

      {/* Navigasi Bawah Khusus Ponsel */}
      <nav className="sl-mobile-nav" aria-label="Navigasi ponsel">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              className={`sl-mobile-nav-btn ${activeTab === t.id ? "is-active" : ""}`}
              aria-current={activeTab === t.id ? "page" : undefined}
              onClick={() => switchTab(t.id)}
            >
              <Icon />
              <span>{t.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Tooltip Grafik */}
      {tooltip && tooltipStyle && (
        <div className="sl-tooltip" role="tooltip" style={tooltipStyle}>
          <strong>{tooltip.title}</strong>
          {tooltip.lines.map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </div>
      )}

      {/* Toasts */}
      <div className="sl-toast-container" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`sl-toast ${t.type === "error" ? "error" : t.type === "warning" ? "warning" : ""}`}>
            {t.message}
          </div>
        ))}
      </div>

      {/* Modal Konfirmasi */}
      {confirmModal && (
        <div
          className="sl-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmModal(null);
          }}
        >
          <div className="sl-modal-card">
            <h3 className="sl-modal-title">{confirmModal.title}</h3>
            <p className="sl-modal-body">{confirmModal.body}</p>
            <div className="sl-modal-actions">
              <button type="button" className="sl-btn sl-btn-sm sl-btn-secondary" onClick={() => setConfirmModal(null)}>
                Batal
              </button>
              <button
                type="button"
                className="sl-btn sl-btn-sm sl-btn-danger"
                onClick={() => {
                  const fn = confirmModal.onConfirm;
                  setConfirmModal(null);
                  fn?.();
                }}
              >
                Ya, Lanjutkan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
