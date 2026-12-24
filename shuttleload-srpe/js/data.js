/* ==========================================================================
   ShuttleLoad — Dataset Uji Simulasi Bulu Tangkis (js/data.js)
   6 Atlet × 28 Hari Penuh (27 Nov 2026 – 24 Des 2026)
   SELURUH DATA INI BERLABEL SIMULASI (isSimulated: true)
   ========================================================================== */

(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.ShuttleLoadData = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const DEFAULT_END_DATE = "2026-12-24";

  const SIM_ATHLETES = [
    {
      id: "BT-01",
      name: "Raka Pratama",
      sector: "Tunggal Putra",
      age: 20,
      gender: "Laki-laki",
      weightKg: 68,
      isSimulated: true
    },
    {
      id: "BT-02",
      name: "Nadia Lestari",
      sector: "Tunggal Putri",
      age: 19,
      gender: "Perempuan",
      weightKg: 54,
      isSimulated: true
    },
    {
      id: "BT-03",
      name: "Dimas Saputra",
      sector: "Ganda Putra",
      age: 22,
      gender: "Laki-laki",
      weightKg: 72,
      isSimulated: true
    },
    {
      id: "BT-04",
      name: "Siti Rahmawati",
      sector: "Ganda Putri",
      age: 21,
      gender: "Perempuan",
      weightKg: 57,
      isSimulated: true
    },
    {
      id: "BT-05",
      name: "Fajar Hidayat",
      sector: "Ganda Campuran",
      age: 20,
      gender: "Laki-laki",
      weightKg: 66,
      isSimulated: true
    },
    {
      id: "BT-06",
      name: "Aulia Kusuma",
      sector: "Tunggal Putri",
      age: 18,
      gender: "Perempuan",
      weightKg: 52,
      isSimulated: true
    }
  ];

  // Pola 28 hari: tiap entri [durationMin, rpe, type, note], null = hari istirahat (0 AU)
  // Dirancang mewakili 6 profil analisis berbeda untuk demo UAS yang kaya.
  const PATTERNS = {
    // BT-01 Raka Pratama — Profil Optimal / Sweet Spot (ACWR ~1.09, Monotoni baik)
    "BT-01": [
      [85, 6, "Multi-shuttle & Teknik", "Pola 6 sudut"], [90, 5, "Footwork & Kelincahan", "Shadow 4 set"], [60, 4, "Latihan Servis & Net Play", "Akurasi servis pendek"], [100, 7, "Sparring / Matchplay", "Game 3 gim"], [75, 5, "Conditioning & Kekuatan", "Core & agility"], [45, 3, "Pemulihan Aktif / Mobility", "Mobility bahu"], null,
      [90, 6, "Multi-shuttle & Teknik", "Transisi serang"], [85, 5, "Footwork & Kelincahan", "Reaksi cepat"], [60, 4, "Latihan Servis & Net Play", "Kontrol netting"], [105, 7, "Sparring / Matchplay", "Simulasi turnamen"], [75, 5, "Conditioning & Kekuatan", "Plyometrics ringan"], [50, 3, "Pemulihan Aktif / Mobility", "Stretching dinamis"], null,
      [90, 6, "Multi-shuttle & Teknik", "Defense smash"], [85, 6, "Footwork & Kelincahan", "Speed endurance"], [60, 4, "Latihan Servis & Net Play", "Servis flick"], [105, 7, "Sparring / Matchplay", "Best of 3"], [80, 5, "Conditioning & Kekuatan", "Kekuatan tungkai"], [45, 3, "Pemulihan Aktif / Mobility", "Recovery aktif"], null,
      [95, 6, "Multi-shuttle & Teknik", "Volume progresif"], [90, 6, "Footwork & Kelincahan", "Interval pendek"], [65, 4, "Latihan Servis & Net Play", "Presisi depan net"], [110, 7, "Sparring / Matchplay", "Uji coba klub"], [80, 5, "Conditioning & Kekuatan", "Stabilitas core"], [50, 3, "Pemulihan Aktif / Mobility", "Pendinginan otot"], null
    ],

    // BT-02 Nadia Lestari — Profil Risiko Lonjakan Tinggi (ACWR ~1.58 di minggu ke-4)
    "BT-02": [
      [75, 5, "Multi-shuttle & Teknik", "Drilling dasar"], [70, 4, "Footwork & Kelincahan", "Tempo sedang"], [50, 3, "Latihan Servis & Net Play", "Teknik kontrol"], [80, 5, "Sparring / Matchplay", "Latih tanding"], [60, 4, "Conditioning & Kekuatan", "Core stabilitas"], null, null,
      [75, 5, "Multi-shuttle & Teknik", "Kombinasi lob-drop"], [70, 5, "Footwork & Kelincahan", "Koordinasi langkah"], [50, 3, "Latihan Servis & Net Play", "Netting silang"], [85, 6, "Sparring / Matchplay", "2 gim penuh"], [60, 4, "Conditioning & Kekuatan", "Upper body ringan"], null, null,
      [80, 5, "Multi-shuttle & Teknik", "Drilling akurasi"], [70, 5, "Footwork & Kelincahan", "Shadow interval"], [55, 4, "Latihan Servis & Net Play", "Servis panjang"], [85, 6, "Sparring / Matchplay", "Evaluasi taktik"], [65, 4, "Conditioning & Kekuatan", "Daya tahan dasar"], null, null,
      [95, 7, "Multi-shuttle & Teknik", "Tambahan porsi TC"], [90, 7, "Footwork & Kelincahan", "High-intensity drill"], [75, 6, "Sparring / Matchplay", "Spars intens"], [100, 8, "Pertandingan Turnamen", "Uji coba berat"], [85, 6, "Multi-shuttle & Teknik", "Pegal bahu ringan"], [55, 4, "Conditioning & Kekuatan", "Sirkuit ringan"], null
    ],

    // BT-03 Dimas Saputra — Profil Monotoni Tinggi (~2.6–3.2, tanpa hari istirahat penuh)
    "BT-03": [
      [80, 5, "Multi-shuttle & Teknik", "Pola ganda cepat"], [70, 5, "Footwork & Kelincahan", "Rotasi depan-belakang"], [90, 5, "Sparring / Matchplay", "Game rutin"], [60, 4, "Conditioning & Kekuatan", "Latihan beban sedang"], [85, 5, "Multi-shuttle & Teknik", "Drive rally"], [75, 4, "Latihan Servis & Net Play", "Refleks drive"], [60, 4, "Sparring / Matchplay", "Fun match"],
      [80, 5, "Multi-shuttle & Teknik", "Intercept net"], [70, 5, "Footwork & Kelincahan", "Shadow ganda"], [90, 5, "Sparring / Matchplay", "Game rutin"], [65, 4, "Conditioning & Kekuatan", "Circuit training"], [85, 5, "Multi-shuttle & Teknik", "Smash berulang"], [75, 4, "Latihan Servis & Net Play", "Servis & third shot"], [60, 4, "Sparring / Matchplay", "Internal game"],
      [80, 5, "Multi-shuttle & Teknik", "Pertahanan datar"], [70, 5, "Footwork & Kelincahan", "Side shuffle"], [90, 5, "Sparring / Matchplay", "Game rutin"], [65, 4, "Conditioning & Kekuatan", "Endurance core"], [85, 5, "Multi-shuttle & Teknik", "Drive cepat"], [75, 4, "Latihan Servis & Net Play", "Kontrol depan"], [60, 4, "Sparring / Matchplay", "Sparring rutin"],
      [90, 6, "Multi-shuttle & Teknik", "Rotasi serang"], [70, 4, "Footwork & Kelincahan", "Shadow rutin"], [95, 5, "Sparring / Matchplay", "Game harian"], [60, 4, "Conditioning & Kekuatan", "Beban moderat"], [85, 5, "Multi-shuttle & Teknik", "Drive & block"], [70, 4, "Latihan Servis & Net Play", "Pola servis"], [55, 4, "Sparring / Matchplay", "Evaluasi mingguan"]
    ],

    // BT-04 Siti Rahmawati — Profil Undertraining / Pemulihan (ACWR ~0.58 di minggu ke-4)
    "BT-04": [
      [90, 6, "Multi-shuttle & Teknik", "Porsi penuh"], [85, 6, "Footwork & Kelincahan", "Agility ladder"], [65, 5, "Latihan Servis & Net Play", "Pola pembukaan"], [95, 7, "Sparring / Matchplay", "3 gim intens"], [70, 5, "Conditioning & Kekuatan", "Beban tungkai"], null, null,
      [90, 6, "Multi-shuttle & Teknik", "Drilling serangan"], [85, 6, "Footwork & Kelincahan", "Shadow cepat"], [70, 5, "Latihan Servis & Net Play", "Servis presisi"], [100, 7, "Sparring / Matchplay", "Sparring ganda"], [75, 5, "Conditioning & Kekuatan", "Power core"], null, null,
      [90, 6, "Multi-shuttle & Teknik", "Porsi normal"], [85, 5, "Footwork & Kelincahan", "Tempo sedang"], [60, 4, "Latihan Servis & Net Play", "Kontrol bola"], [90, 6, "Sparring / Matchplay", "Engkel terasa kaku"], [60, 4, "Pemulihan Aktif / Mobility", "Kurangi beban"], null, null,
      [60, 4, "Latihan Servis & Net Play", "Teknik statis"], [50, 3, "Pemulihan Aktif / Mobility", "Fase pemulihan engkel"], null, [65, 4, "Footwork & Kelincahan", "Gerak terbatas"], [55, 3, "Pemulihan Aktif / Mobility", "Mobilitas & keseimbangan"], [45, 3, "Latihan Servis & Net Play", "Netting ringan"], null
    ],

    // BT-05 Fajar Hidayat — Profil Waspada (ACWR ~1.36–1.40, kenaikan moderat)
    "BT-05": [
      [75, 5, "Multi-shuttle & Teknik", "Koordinasi campuran"], [70, 5, "Footwork & Kelincahan", "Pola pindah posisi"], [60, 4, "Latihan Servis & Net Play", "Return servis"], [85, 6, "Sparring / Matchplay", "2 gim evaluasi"], [65, 4, "Conditioning & Kekuatan", "Stabilitas pinggul"], null, null,
      [75, 5, "Multi-shuttle & Teknik", "Transisi belakang-depan"], [70, 5, "Footwork & Kelincahan", "Reaksi bola cepat"], [60, 4, "Latihan Servis & Net Play", "Variasi flick"], [85, 6, "Sparring / Matchplay", "Spars internal"], [65, 4, "Conditioning & Kekuatan", "Core endurance"], null, null,
      [80, 5, "Multi-shuttle & Teknik", "Pola tekan tengah"], [75, 5, "Footwork & Kelincahan", "Split-step drill"], [60, 4, "Latihan Servis & Net Play", "Akurasi drop"], [85, 6, "Sparring / Matchplay", "Best of 3"], [70, 5, "Conditioning & Kekuatan", "Agility & power"], null, null,
      [90, 6, "Multi-shuttle & Teknik", "Intensitas naik"], [85, 6, "Footwork & Kelincahan", "Interval cepat"], [80, 5, "Sparring / Matchplay", "Matchplay ketat"], [95, 7, "Sparring / Matchplay", "Simulasi turnamen"], [75, 5, "Conditioning & Kekuatan", "Beban meningkat"], [55, 4, "Pemulihan Aktif / Mobility", "Stretching aktif"], null
    ],

    // BT-06 Aulia Kusuma — Profil Optimal & Bervariasi (ACWR ~1.00, Monotoni rendah)
    "BT-06": [
      [85, 6, "Multi-shuttle & Teknik", "Akurasi lob-smash"], [50, 3, "Latihan Servis & Net Play", "Teknik halus"], [90, 7, "Sparring / Matchplay", "Game kompetitif"], [45, 3, "Pemulihan Aktif / Mobility", "Mobility panggul"], [80, 6, "Footwork & Kelincahan", "Shadow interval"], [60, 4, "Conditioning & Kekuatan", "Core & shoulder"], null,
      [85, 6, "Multi-shuttle & Teknik", "Pertahanan silang"], [55, 3, "Latihan Servis & Net Play", "Kontrol tempo"], [95, 7, "Sparring / Matchplay", "Simulasi skor"], [40, 2, "Pemulihan Aktif / Mobility", "Recovery aktif"], [85, 6, "Footwork & Kelincahan", "Kelincahan 6 titik"], [60, 4, "Conditioning & Kekuatan", "Kekuatan kaki"], null,
      [90, 6, "Multi-shuttle & Teknik", "Serangan beruntun"], [50, 3, "Latihan Servis & Net Play", "Servis pendek"], [90, 7, "Sparring / Matchplay", "Evaluasi pola main"], [45, 3, "Pemulihan Aktif / Mobility", "Foam rolling"], [80, 6, "Footwork & Kelincahan", "Speed drill"], [60, 4, "Conditioning & Kekuatan", "Plyometric ringan"], null,
      [85, 6, "Multi-shuttle & Teknik", "Konsistensi stroke"], [55, 3, "Latihan Servis & Net Play", "Presisi netting"], [95, 7, "Sparring / Matchplay", "Matchplay 3 gim"], [45, 2, "Pemulihan Aktif / Mobility", "Stretching penuh"], [80, 6, "Footwork & Kelincahan", "Footwork reaktif"], [55, 4, "Conditioning & Kekuatan", "Stabilisasi bahu"], null
    ]
  };

  function addDaysISO(isoDate, deltaDays) {
    const parts = isoDate.split("-").map(Number);
    const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    dt.setUTCDate(dt.getUTCDate() + deltaDays);
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const d = String(dt.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function createSimulationDataset(endDate) {
    const refEnd = endDate || DEFAULT_END_DATE;
    const athletes = SIM_ATHLETES.map(function (a) { return Object.assign({}, a); });
    const sessions = [];
    let counter = 1;

    athletes.forEach(function (athlete) {
      const pattern = PATTERNS[athlete.id] || [];
      pattern.forEach(function (entry, idx) {
        if (!entry) return;
        const offset = idx - (pattern.length - 1);
        const dateStr = addDaysISO(refEnd, offset);
        sessions.push({
          id: `SIM-${String(counter).padStart(4, "0")}`,
          athleteId: athlete.id,
          date: dateStr,
          durationMin: entry[0],
          rpe: entry[1],
          type: entry[2],
          notes: `${entry[3]} [SIMULASI]`,
          isSimulated: true
        });
        counter += 1;
      });
    });

    return {
      athletes: athletes,
      sessions: sessions,
      endDate: refEnd
    };
  }

  return {
    DEFAULT_END_DATE: DEFAULT_END_DATE,
    createSimulationDataset: createSimulationDataset
  };
});
