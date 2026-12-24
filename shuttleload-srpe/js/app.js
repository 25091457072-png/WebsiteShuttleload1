/* ==========================================================================
   ShuttleLoad — Controller Aplikasi Utama (js/app.js)
   Nol event handler inline · Penyimpanan lokal (localStorage) · Validasi ketat
   Mahasiswa: Abdul Hafidz Maksum · D4 Analisis Performa Olahraga, UNESA
   ========================================================================== */

(function () {
  "use strict";

  const F = window.ShuttleLoadFormulas;
  const D = window.ShuttleLoadData;
  const C = window.ShuttleLoadCharts;
  const E = window.ShuttleLoadExport;

  const STORAGE_KEY = "shuttleload_srpe_state_v1";
  const THEME_KEY = "shuttleload_theme_v1";
  const PAGE_SIZE = 15;

  const state = {
    athletes: [],
    sessions: [],
    activeTab: "beranda",
    selectedAthleteId: "",
    analysisEndDate: D.DEFAULT_END_DATE,
    analysisWindow: 28,
    historyPage: 1,
    confirmCallback: null
  };

  /* -------------------- Utilities -------------------- */
  function qs(id) {
    return document.getElementById(id);
  }

  function escapeHtml(text) {
    return String(text === null || text === undefined ? "" : text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function toast(message, type) {
    const wrap = qs("toast-container");
    if (!wrap) return;
    const el = document.createElement("div");
    el.className = "toast" + (type === "error" ? " toast-error" : type === "warning" ? " toast-warning" : "");
    el.textContent = message;
    wrap.appendChild(el);
    setTimeout(function () {
      el.remove();
    }, 3200);
  }

  function openConfirm(title, body, onConfirm) {
    qs("modal-title").textContent = title;
    qs("modal-body").textContent = body;
    state.confirmCallback = onConfirm;
    qs("confirm-modal").classList.remove("hidden");
  }

  function closeConfirm() {
    qs("confirm-modal").classList.add("hidden");
    state.confirmCallback = null;
  }

  /* -------------------- Persistence -------------------- */
  function saveState() {
    try {
      const payload = {
        athletes: state.athletes,
        sessions: state.sessions,
        analysisEndDate: state.analysisEndDate
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (err) {
      toast("Penyimpanan browser penuh. Silakan backup JSON.", "warning");
    }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.athletes) && Array.isArray(parsed.sessions)) {
          state.athletes = parsed.athletes;
          state.sessions = parsed.sessions;
          state.analysisEndDate = parsed.analysisEndDate || D.DEFAULT_END_DATE;
          if (state.athletes.length) state.selectedAthleteId = state.athletes[0].id;
          return;
        }
      }
    } catch (err) {
      // Fallback ke data simulasi awal jika localStorage korup
    }
    const sim = D.createSimulationDataset(D.DEFAULT_END_DATE);
    state.athletes = sim.athletes;
    state.sessions = sim.sessions;
    state.analysisEndDate = sim.endDate;
    state.selectedAthleteId = sim.athletes[0].id;
    saveState();
  }

  function getLatestSessionDate() {
    if (!state.sessions.length) return D.DEFAULT_END_DATE;
    return state.sessions.reduce(function (max, s) {
      return s.date > max ? s.date : max;
    }, state.sessions[0].date);
  }

  /* -------------------- Theme Toggle -------------------- */
  function applyTheme(theme) {
    const mode = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", mode);
    const moon = qs("icon-moon");
    const sun = qs("icon-sun");
    const label = qs("theme-label");
    if (moon && sun && label) {
      if (mode === "dark") {
        moon.classList.add("hidden");
        sun.classList.remove("hidden");
        label.textContent = "Terang";
      } else {
        moon.classList.remove("hidden");
        sun.classList.add("hidden");
        label.textContent = "Gelap";
      }
    }
    try {
      localStorage.setItem(THEME_KEY, mode);
    } catch (err) {
      // Abaikan jika localStorage diblokir
    }
    if (state.activeTab === "analisis") {
      renderAnalysisTab();
    }
  }

  function initTheme() {
    let saved = null;
    try {
      saved = localStorage.getItem(THEME_KEY);
    } catch (err) {
      saved = null;
    }
    applyTheme(saved === "dark" ? "dark" : "light");
  }

  /* -------------------- Navigation -------------------- */
  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll(".tab-panel").forEach(function (panel) {
      panel.classList.toggle("is-active", panel.id === `panel-${tabName}`);
    });
    document.querySelectorAll("[data-tab]").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-tab") === tabName);
    });
    if (tabName === "analisis") {
      // Beri waktu 1 frame agar dimensi container terhitung sebelum gambar Canvas
      requestAnimationFrame(renderAnalysisTab);
    } else if (tabName === "riwayat") {
      renderHistoryTable();
    } else if (tabName === "beranda") {
      renderHomeTab();
    } else if (tabName === "input") {
      renderInputAthletes();
      updateLivePreview();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* -------------------- Banner Data Simulasi -------------------- */
  function renderSimBanner() {
    const banner = qs("sim-banner");
    const msg = qs("sim-banner-msg");
    const simAthleteCount = state.athletes.filter(function (a) { return a.isSimulated; }).length;
    const simSessionCount = state.sessions.filter(function (s) { return s.isSimulated; }).length;

    if (simAthleteCount > 0 || simSessionCount > 0) {
      banner.classList.remove("hidden");
      msg.textContent = `Memuat ${simAthleteCount} atlet & ${simSessionCount} sesi simulasi berlabel khusus untuk demonstrasi UAS.`;
    } else {
      banner.classList.add("hidden");
    }
  }

  /* -------------------- Dropdown Sync -------------------- */
  function syncAthleteSelects() {
    const sessionSel = qs("session-athlete");
    const analysisSel = qs("analysis-athlete");
    const historySel = qs("history-athlete-filter");

    const optionsHtml = state.athletes.length
      ? state.athletes.map(function (a) {
          const simMark = a.isSimulated ? " [Simulasi]" : "";
          return `<option value="${escapeHtml(a.id)}">${escapeHtml(a.name)} — ${escapeHtml(a.sector)}${simMark}</option>`;
        }).join("")
      : `<option value="">Belum ada atlet</option>`;

    const prevSession = sessionSel.value;
    const prevHistory = historySel.value || "all";

    sessionSel.innerHTML = optionsHtml;
    analysisSel.innerHTML = optionsHtml;
    historySel.innerHTML = `<option value="all">Semua Atlet</option>` + optionsHtml;

    if (state.athletes.some(function (a) { return a.id === prevSession; })) {
      sessionSel.value = prevSession;
    }
    if (state.athletes.some(function (a) { return a.id === state.selectedAthleteId; })) {
      analysisSel.value = state.selectedAthleteId;
    } else if (state.athletes.length) {
      state.selectedAthleteId = state.athletes[0].id;
      analysisSel.value = state.selectedAthleteId;
    }
    if (prevHistory === "all" || state.athletes.some(function (a) { return a.id === prevHistory; })) {
      historySel.value = prevHistory;
    }
  }

  /* -------------------- Tab 1: Beranda -------------------- */
  function renderHomeTab() {
    const endDate = state.analysisEndDate || getLatestSessionDate();
    const startWeek = F.addDaysISO(endDate, -6);

    const athleteCount = state.athletes.length;
    const simCount = state.athletes.filter(function (a) { return a.isSimulated; }).length;
    const realCount = athleteCount - simCount;

    qs("kpi-total-athletes").textContent = String(athleteCount);
    qs("kpi-athlete-sub").textContent = `${realCount} asli · ${simCount} simulasi`;

    qs("kpi-total-sessions").textContent = String(state.sessions.length);
    qs("kpi-session-sub").textContent = state.sessions.length
      ? `Terbaru: ${F.formatShortID(getLatestSessionDate())}`
      : "Belum ada sesi";

    const summaries = state.athletes.map(function (a) {
      const daily28 = F.getDailyLoadSeries(state.sessions, a.id, endDate, 28);
      const weekly = F.calcWeeklyMetrics(daily28.slice(-7));
      const acwr = F.calcACWR(daily28);
      const cat = F.classifyAcwr(acwr.coupledAcwr, acwr.hasFullChronic);
      return { athlete: a, weekly: weekly, acwr: acwr, cat: cat };
    });

    const weeklyLoads = summaries.map(function (s) { return s.weekly.totalLoad; });
    const avgWeekly = weeklyLoads.length ? F.calcMean(weeklyLoads) : 0;
    const minWeekly = weeklyLoads.length ? Math.min(...weeklyLoads) : 0;
    const maxWeekly = weeklyLoads.length ? Math.max(...weeklyLoads) : 0;
    const alerts = summaries.filter(function (s) {
      return s.cat.key === "high" || s.cat.key === "caution" || (s.weekly.monotony !== null && s.weekly.monotony > 2.0);
    }).length;

    qs("kpi-avg-weekly").textContent = `${F.formatNumID(Math.round(avgWeekly), 0)} AU`;
    qs("kpi-weekly-range").textContent = `Rentang ${F.formatNumID(minWeekly, 0)}–${F.formatNumID(maxWeekly, 0)} AU`;
    qs("kpi-alert-count").textContent = String(alerts);
    qs("kpi-alert-sub").textContent = alerts > 0 ? "Perlu evaluasi pelatih" : "Semua atlet terkendali";
    qs("home-window-badge").textContent = `${F.formatShortID(startWeek)} – ${F.formatShortID(endDate)}`;

    const listEl = qs("home-athlete-list");
    if (!summaries.length) {
      listEl.innerHTML = `<div class="empty-state">Belum ada atlet. Tambahkan atlet pada tab Input Data atau muat ulang data simulasi.</div>`;
      return;
    }

    listEl.innerHTML = summaries.map(function (s) {
      const simBadge = s.athlete.isSimulated ? `<span class="badge badge-sim">Simulasi</span>` : `<span class="badge badge-accent">Asli</span>`;
      const monoFlag = s.weekly.monotony !== null && s.weekly.monotony > 2.0
        ? ` · <span class="badge badge-danger">Monotoni ${F.formatNumID(s.weekly.monotony, 2)}</span>`
        : "";
      return (
        `<button type="button" class="status-item" data-open-athlete="${escapeHtml(s.athlete.id)}">` +
        `<div class="status-item-main">` +
        `<div class="status-item-name">${escapeHtml(s.athlete.name)} ${simBadge}</div>` +
        `<div class="status-item-meta">${escapeHtml(s.athlete.sector)} · ACWR: <strong>${F.formatNumID(s.acwr.coupledAcwr, 2)}</strong>${monoFlag}</div>` +
        `</div>` +
        `<div class="status-item-metrics">` +
        `<span class="status-item-load">${F.formatNumID(s.weekly.totalLoad, 0)} AU</span>` +
        `<span class="badge ${s.cat.badge}">${escapeHtml(s.cat.short)}</span>` +
        `</div>` +
        `</button>`
      );
    }).join("");
  }

  /* -------------------- Tab 2: Input Data -------------------- */
  function buildRpeKeypad() {
    const container = qs("rpe-buttons");
    container.innerHTML = F.RPE_SCALE.map(function (item) {
      return (
        `<button type="button" class="rpe-btn" data-rpe="${item.value}" data-zone="${item.zone}" aria-label="RPE ${item.value} ${item.label}">` +
        `${item.value}` +
        `</button>`
      );
    }).join("");
    syncRpeKeypad();
  }

  function syncRpeKeypad() {
    const rpeInput = qs("session-rpe");
    const val = Number(rpeInput.value);
    const meta = F.getRpeMeta(val);

    document.querySelectorAll(".rpe-btn").forEach(function (btn) {
      const btnVal = Number(btn.getAttribute("data-rpe"));
      btn.classList.toggle("is-selected", Math.round(val) === btnVal && Number.isFinite(val));
    });

    qs("rpe-label-text").textContent = `${Number.isFinite(val) ? F.formatNumID(val, val % 1 === 0 ? 0 : 1) : "–"} — ${meta.label}`;
    const badge = qs("rpe-zone-badge");
    badge.className = `badge ${meta.badge}`;
    badge.textContent = `Zona ${meta.zoneLabel}`;
  }

  function updateLivePreview() {
    const dur = Number(qs("session-duration").value);
    const rpe = Number(qs("session-rpe").value);
    const load = F.calcSessionLoad(rpe, dur);
    const cat = F.classifySessionLoad(load);

    qs("preview-load-value").textContent = `${F.formatNumID(load, 0)} AU`;
    const badge = qs("preview-category");
    badge.className = `badge ${cat.badge}`;
    badge.textContent = cat.label;

    const rpeDisp = Number.isFinite(rpe) ? F.formatNumID(rpe, rpe % 1 === 0 ? 0 : 1) : "?";
    const durDisp = Number.isFinite(dur) ? F.formatNumID(dur, 0) : "?";
    qs("preview-formula-text").textContent = `sRPE = RPE (${rpeDisp}) × Durasi (${durDisp} menit) = ${F.formatNumID(load, 0)} AU`;
    syncRpeKeypad();
  }

  function clearSessionErrors() {
    ["err-session-athlete", "err-session-date", "err-session-duration", "err-session-rpe"].forEach(function (id) {
      qs(id).textContent = "";
    });
    ["session-athlete", "session-date", "session-duration", "session-rpe"].forEach(function (id) {
      qs(id).classList.remove("is-invalid");
    });
  }

  function resetSessionForm() {
    qs("session-edit-id").value = "";
    qs("session-form-title").textContent = "Catat Sesi Latihan sRPE";
    qs("btn-save-session-text").textContent = "Simpan Sesi Latihan";
    qs("editing-badge").classList.add("hidden");
    qs("btn-cancel-edit").classList.add("hidden");
    qs("session-duration").value = "90";
    qs("session-rpe").value = "6";
    qs("session-notes").value = "";
    qs("session-date").value = state.analysisEndDate || D.DEFAULT_END_DATE;
    clearSessionErrors();
    updateLivePreview();
  }

  function handleSessionSubmit(evt) {
    evt.preventDefault();
    clearSessionErrors();

    const athleteId = qs("session-athlete").value;
    const date = qs("session-date").value;
    const duration = Number(qs("session-duration").value);
    const rpe = Number(qs("session-rpe").value);
    const type = qs("session-type").value;
    const notes = qs("session-notes").value.trim();
    const editId = qs("session-edit-id").value;

    let valid = true;
    if (!athleteId) {
      qs("err-session-athlete").textContent = "Pilih atau tambahkan atlet terlebih dahulu.";
      qs("session-athlete").classList.add("is-invalid");
      valid = false;
    }
    if (!date) {
      qs("err-session-date").textContent = "Tanggal sesi wajib diisi.";
      qs("session-date").classList.add("is-invalid");
      valid = false;
    }
    if (!Number.isFinite(duration) || duration < 1 || duration > 300) {
      qs("err-session-duration").textContent = "Durasi harus antara 1 sampai 300 menit.";
      qs("session-duration").classList.add("is-invalid");
      valid = false;
    }
    if (!Number.isFinite(rpe) || rpe < 0 || rpe > 10) {
      qs("err-session-rpe").textContent = "Skor RPE harus berada pada skala 0 sampai 10.";
      qs("session-rpe").classList.add("is-invalid");
      valid = false;
    }
    if (!valid) {
      toast("Periksa kembali kolom yang bertanda merah.", "error");
      return;
    }

    const load = F.calcSessionLoad(rpe, duration);
    if (editId) {
      const idx = state.sessions.findIndex(function (s) { return s.id === editId; });
      if (idx !== -1) {
        state.sessions[idx] = Object.assign({}, state.sessions[idx], {
          athleteId: athleteId,
          date: date,
          durationMin: duration,
          rpe: rpe,
          type: type,
          notes: notes
        });
        toast(`Sesi diperbarui (${F.formatNumID(load, 0)} AU).`);
      }
    } else {
      const newId = `SL-${Date.now().toString(36).toUpperCase()}`;
      state.sessions.push({
        id: newId,
        athleteId: athleteId,
        date: date,
        durationMin: duration,
        rpe: rpe,
        type: type,
        notes: notes,
        isSimulated: false
      });
      toast(`Sesi tersimpan (${F.formatNumID(load, 0)} AU).`);
    }

    state.selectedAthleteId = athleteId;
    if (date > state.analysisEndDate) {
      state.analysisEndDate = date;
      qs("analysis-end-date").value = date;
    }
    saveState();
    resetSessionForm();
    renderAll();
  }

  function handleAthleteSubmit(evt) {
    evt.preventDefault();
    qs("err-athlete-name").textContent = "";
    qs("err-athlete-age").textContent = "";
    qs("err-athlete-weight").textContent = "";

    const name = qs("athlete-name").value.trim();
    const sector = qs("athlete-sector").value;
    const age = Number(qs("athlete-age").value);
    const gender = qs("athlete-gender").value;
    const weightRaw = qs("athlete-weight").value.trim();
    const weightKg = weightRaw === "" ? null : Number(weightRaw);

    let valid = true;
    if (name.length < 2) {
      qs("err-athlete-name").textContent = "Nama atlet minimal 2 karakter.";
      valid = false;
    }
    if (!Number.isFinite(age) || age < 10 || age > 60) {
      qs("err-athlete-age").textContent = "Usia masuk akal: 10–60 tahun.";
      valid = false;
    }
    if (weightKg !== null && (!Number.isFinite(weightKg) || weightKg < 25 || weightKg > 150)) {
      qs("err-athlete-weight").textContent = "Berat badan: 25–150 kg.";
      valid = false;
    }
    if (!valid) return;

    const newId = `BT-${String(Date.now()).slice(-4)}`;
    state.athletes.push({
      id: newId,
      name: name,
      sector: sector,
      age: age,
      gender: gender,
      weightKg: weightKg,
      isSimulated: false
    });
    state.selectedAthleteId = newId;
    saveState();
    qs("athlete-form").reset();
    qs("athlete-age").value = "20";
    renderAll();
    qs("session-athlete").value = newId;
    toast(`Profil atlet "${name}" ditambahkan.`);
  }

  function renderInputAthletes() {
    const list = qs("manage-athlete-list");
    qs("athlete-count-badge").textContent = `${state.athletes.length} atlet`;
    if (!state.athletes.length) {
      list.innerHTML = `<div class="empty-state">Belum ada profil atlet.</div>`;
      return;
    }
    list.innerHTML = state.athletes.map(function (a) {
      const count = state.sessions.filter(function (s) { return s.athleteId === a.id; }).length;
      const badge = a.isSimulated ? `<span class="badge badge-sim">Simulasi</span>` : `<span class="badge badge-accent">Asli</span>`;
      const weightText = a.weightKg ? ` · ${a.weightKg} kg` : "";
      return (
        `<div class="athlete-chip">` +
        `<div>` +
        `<div class="athlete-chip-name">${escapeHtml(a.name)} ${badge}</div>` +
        `<div class="athlete-chip-meta">${escapeHtml(a.sector)} · ${a.age} th${weightText} · ${count} sesi</div>` +
        `</div>` +
        `<button type="button" class="btn btn-sm btn-danger" data-delete-athlete="${escapeHtml(a.id)}">Hapus</button>` +
        `</div>`
      );
    }).join("");
  }

  /* -------------------- Tab 3: Analisis & Grafik -------------------- */
  function renderAnalysisTab() {
    const athlete = state.athletes.find(function (a) { return a.id === state.selectedAthleteId; }) || state.athletes[0];
    const endDate = state.analysisEndDate || getLatestSessionDate();
    const displayDays = Number(state.analysisWindow) || 28;

    qs("analysis-end-date").value = endDate;
    qs("analysis-window").value = String(displayDays);

    if (!athlete) {
      qs("interp-athlete-heading").textContent = "Belum Ada Atlet Dipilih";
      qs("reco-list").innerHTML = "<li>Tambahkan atlet pada tab Input Data terlebih dahulu.</li>";
      qs("manual-calc-steps").innerHTML = "";
      return;
    }

    const daily28 = F.getDailyLoadSeries(state.sessions, athlete.id, endDate, 28);
    const weekly = F.calcWeeklyMetrics(daily28.slice(-7));
    const acwr = F.calcACWR(daily28);
    const interp = F.interpretAthlete(weekly, acwr, athlete.name);

    qs("interp-athlete-heading").textContent = `${athlete.name} — ${athlete.sector}`;
    const dataBadge = qs("interp-data-badge");
    dataBadge.className = athlete.isSimulated ? "badge badge-sim" : "badge badge-accent";
    dataBadge.textContent = athlete.isSimulated ? "DATA SIMULASI" : "DATA ASLI";

    qs("interp-period-desc").textContent =
      `Jendela akut: ${F.formatShortID(F.addDaysISO(endDate, -6))}–${F.formatShortID(endDate)} (7 hr) · ` +
      `Kronis: ${F.formatShortID(F.addDaysISO(endDate, -27))}–${F.formatShortID(endDate)} (28 hr).`;

    qs("val-weekly-load").textContent = `${F.formatNumID(weekly.totalLoad, 0)} AU`;
    qs("note-weekly-load").textContent = `Rata-rata harian: ${F.formatNumID(weekly.meanDaily, 1)} AU (${weekly.activeDays} hr aktif, ${weekly.restDays} hr istirahat)`;
    const chgBadge = qs("badge-change");
    chgBadge.className = `badge ${interp.chgCat.badge}`;
    chgBadge.textContent = interp.chgCat.label;

    qs("val-acwr").textContent = F.formatNumID(acwr.coupledAcwr, 2);
    qs("note-acwr").textContent = `Uncoupled (7:21): ${F.formatNumID(acwr.uncoupledAcwr, 2)} · Kronis: ${F.formatNumID(acwr.chronicAvg28, 1)} AU/hr`;
    const acwrBadge = qs("badge-acwr");
    acwrBadge.className = `badge ${interp.acwrCat.badge}`;
    acwrBadge.textContent = interp.acwrCat.short;

    qs("val-monotony").textContent = F.formatNumID(weekly.monotony, 2);
    qs("note-strain").textContent = `Training Strain: ${F.formatNumID(weekly.strain, 0)} AU`;
    const monoBadge = qs("badge-monotony");
    monoBadge.className = `badge ${interp.monoCat.badge}`;
    monoBadge.textContent = interp.monoCat.key === "good" ? "Baik" : interp.monoCat.key === "mod" ? "Moderat" : interp.monoCat.key === "high" ? "Tinggi" : "SD=0";

    const recoBox = qs("reco-box");
    recoBox.className = `reco-box level-${interp.level}`;
    qs("reco-headline").textContent = interp.headline;
    const pill = qs("reco-status-pill");
    pill.className = `badge ${interp.acwrCat.badge}`;
    pill.textContent = interp.acwrCat.label;
    qs("reco-list").innerHTML = interp.recommendations.map(function (r) {
      return `<li>${escapeHtml(r)}</li>`;
    }).join("");

    // Render 4 Grafik Canvas HiDPI
    const trendPoints = F.buildAcwrTrendSeries(state.sessions, athlete.id, endDate, displayDays);
    C.renderDailyLoadChart(qs("chart-daily-load"), trendPoints);
    C.renderAcwrChart(qs("chart-acwr-trend"), trendPoints);

    const teamItems = state.athletes.map(function (a) {
      const aDaily28 = F.getDailyLoadSeries(state.sessions, a.id, endDate, 28);
      const aWeekly = F.calcWeeklyMetrics(aDaily28.slice(-7));
      const aAcwr = F.calcACWR(aDaily28);
      const aCat = F.classifyAcwr(aAcwr.coupledAcwr, aAcwr.hasFullChronic);
      return {
        name: a.name,
        weeklyLoad: aWeekly.totalLoad,
        acwr: aAcwr.coupledAcwr,
        acwrShort: aCat.short,
        acwrLabel: aCat.label,
        color: aCat.color,
        isSelected: a.id === athlete.id
      };
    });
    const teamAvg = teamItems.length ? F.calcMean(teamItems.map(function (i) { return i.weeklyLoad; })) : 0;
    C.renderTeamCompareChart(qs("chart-team-compare"), teamItems, teamAvg);

    const buckets = F.buildRpeZoneDistribution(state.sessions, athlete.id, endDate, 28);
    C.renderRpeDonutChart(qs("chart-rpe-donut"), buckets, qs("donut-legend"));

    // Render Audit Hitung Manual
    const steps = F.buildManualAuditSteps(daily28, endDate);
    qs("manual-calc-steps").innerHTML = steps.map(function (st) {
      return (
        `<div class="calc-step">` +
        `<div class="calc-step-title"><span>${escapeHtml(st.title)}</span><span class="badge badge-accent">${escapeHtml(st.badge)}</span></div>` +
        `<div class="calc-formula">${escapeHtml(st.formula)}</div>` +
        `<div class="calc-sub">${escapeHtml(st.substitution)}</div>` +
        `</div>`
      );
    }).join("");
  }

  /* -------------------- Tab 4: Riwayat & Ekspor -------------------- */
  function getFilteredSessions() {
    const query = qs("history-search").value.trim().toLowerCase();
    const athleteFilter = qs("history-athlete-filter").value;
    const labelFilter = qs("history-label-filter").value;
    const athleteMap = new Map(state.athletes.map(function (a) { return [a.id, a]; }));

    return state.sessions
      .filter(function (s) {
        if (athleteFilter !== "all" && s.athleteId !== athleteFilter) return false;
        if (labelFilter === "real" && s.isSimulated) return false;
        if (labelFilter === "sim" && !s.isSimulated) return false;
        if (!query) return true;
        const a = athleteMap.get(s.athleteId);
        const hay = `${s.date} ${a ? a.name : ""} ${s.type} ${s.notes || ""}`.toLowerCase();
        return hay.includes(query);
      })
      .sort(function (a, b) {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.id.localeCompare(a.id);
      });
  }

  function renderHistoryTable() {
    const filtered = getFilteredSessions();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (state.historyPage > totalPages) state.historyPage = totalPages;
    if (state.historyPage < 1) state.historyPage = 1;

    const startIdx = (state.historyPage - 1) * PAGE_SIZE;
    const slice = filtered.slice(startIdx, startIdx + PAGE_SIZE);
    const athleteMap = new Map(state.athletes.map(function (a) { return [a.id, a]; }));

    qs("history-count-badge").textContent = `${filtered.length} baris`;
    const tbody = qs("history-tbody");

    if (!slice.length) {
      tbody.innerHTML = `<tr><td colspan="8" class="empty-state">Tidak ada sesi yang cocok dengan filter.</td></tr>`;
    } else {
      tbody.innerHTML = slice.map(function (s) {
        const a = athleteMap.get(s.athleteId);
        const load = F.calcSessionLoad(s.rpe, s.durationMin);
        const labelHtml = s.isSimulated
          ? `<span class="badge badge-sim">Simulasi</span>`
          : `<span class="badge badge-accent">Asli</span>`;
        return (
          `<tr>` +
          `<td class="tabular">${escapeHtml(s.date)}</td>` +
          `<td><strong>${escapeHtml(a ? a.name : s.athleteId)}</strong></td>` +
          `<td>${escapeHtml(s.type)}</td>` +
          `<td class="col-num">${F.formatNumID(s.durationMin, 0)}</td>` +
          `<td class="col-num">${F.formatNumID(s.rpe, s.rpe % 1 === 0 ? 0 : 1)}</td>` +
          `<td class="col-num"><strong>${F.formatNumID(load, 0)}</strong></td>` +
          `<td>${labelHtml}</td>` +
          `<td><div class="table-actions">` +
          `<button type="button" class="btn btn-sm btn-secondary" data-edit-session="${escapeHtml(s.id)}">Edit</button>` +
          `<button type="button" class="btn btn-sm btn-danger" data-delete-session="${escapeHtml(s.id)}">Hapus</button>` +
          `</div></td>` +
          `</tr>`
        );
      }).join("");
    }

    const from = filtered.length ? startIdx + 1 : 0;
    const to = startIdx + slice.length;
    qs("pagination-info").textContent = `Menampilkan ${from}–${to} dari ${filtered.length} data (Hal. ${state.historyPage}/${totalPages})`;
    qs("btn-page-prev").disabled = state.historyPage <= 1;
    qs("btn-page-next").disabled = state.historyPage >= totalPages;
  }

  function startEditSession(sessionId) {
    const s = state.sessions.find(function (item) { return item.id === sessionId; });
    if (!s) return;
    qs("session-edit-id").value = s.id;
    qs("session-athlete").value = s.athleteId;
    qs("session-date").value = s.date;
    qs("session-duration").value = String(s.durationMin);
    qs("session-type").value = s.type;
    qs("session-rpe").value = String(s.rpe);
    qs("session-notes").value = s.notes || "";

    qs("session-form-title").textContent = "Edit Sesi Latihan sRPE";
    qs("btn-save-session-text").textContent = "Perbarui Sesi";
    qs("editing-badge").classList.remove("hidden");
    qs("btn-cancel-edit").classList.remove("hidden");
    updateLivePreview();
    switchTab("input");
  }

  /* -------------------- Global Render -------------------- */
  function renderAll() {
    renderSimBanner();
    syncAthleteSelects();
    renderHomeTab();
    renderInputAthletes();
    if (state.activeTab === "analisis") {
      renderAnalysisTab();
    } else if (state.activeTab === "riwayat") {
      renderHistoryTable();
    }
  }

  /* -------------------- Event Binding -------------------- */
  function bindEvents() {
    // Navigasi tab desktop & mobile
    document.querySelectorAll("[data-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchTab(btn.getAttribute("data-tab"));
      });
    });

    document.querySelectorAll("[data-go-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchTab(btn.getAttribute("data-go-tab"));
      });
    });

    // Toggle Tema Terang / Gelap
    qs("btn-theme-toggle").addEventListener("click", function () {
      const curr = document.documentElement.getAttribute("data-theme");
      applyTheme(curr === "dark" ? "light" : "dark");
    });

    // Klik atlet di Beranda
    qs("home-athlete-list").addEventListener("click", function (evt) {
      const btn = evt.target.closest("[data-open-athlete]");
      if (!btn) return;
      state.selectedAthleteId = btn.getAttribute("data-open-athlete");
      qs("analysis-athlete").value = state.selectedAthleteId;
      switchTab("analisis");
    });

    // RPE keypad & live preview
    qs("rpe-buttons").addEventListener("click", function (evt) {
      const btn = evt.target.closest("[data-rpe]");
      if (!btn) return;
      qs("session-rpe").value = btn.getAttribute("data-rpe");
      updateLivePreview();
    });
    qs("session-duration").addEventListener("input", updateLivePreview);
    qs("session-rpe").addEventListener("input", updateLivePreview);

    // Forms
    qs("session-form").addEventListener("submit", handleSessionSubmit);
    qs("btn-cancel-edit").addEventListener("click", resetSessionForm);
    qs("athlete-form").addEventListener("submit", handleAthleteSubmit);

    // Hapus atlet
    qs("manage-athlete-list").addEventListener("click", function (evt) {
      const btn = evt.target.closest("[data-delete-athlete]");
      if (!btn) return;
      const id = btn.getAttribute("data-delete-athlete");
      const athlete = state.athletes.find(function (a) { return a.id === id; });
      if (!athlete) return;
      openConfirm(
        "Hapus Profil Atlet?",
        `Seluruh sesi latihan milik "${athlete.name}" juga akan dihapus dari browser ini.`,
        function () {
          state.athletes = state.athletes.filter(function (a) { return a.id !== id; });
          state.sessions = state.sessions.filter(function (s) { return s.athleteId !== id; });
          if (state.selectedAthleteId === id) {
            state.selectedAthleteId = state.athletes.length ? state.athletes[0].id : "";
          }
          saveState();
          renderAll();
          toast(`Atlet "${athlete.name}" telah dihapus.`);
        }
      );
    });

    // Filter Tab Analisis
    qs("analysis-athlete").addEventListener("change", function (evt) {
      state.selectedAthleteId = evt.target.value;
      renderAnalysisTab();
    });
    qs("analysis-end-date").addEventListener("change", function (evt) {
      if (evt.target.value) {
        state.analysisEndDate = evt.target.value;
        saveState();
        renderAnalysisTab();
        renderHomeTab();
      }
    });
    qs("analysis-window").addEventListener("change", function (evt) {
      state.analysisWindow = Number(evt.target.value) || 28;
      renderAnalysisTab();
    });

    // Filter & aksi Tabel Riwayat
    qs("history-search").addEventListener("input", function () {
      state.historyPage = 1;
      renderHistoryTable();
    });
    qs("history-athlete-filter").addEventListener("change", function () {
      state.historyPage = 1;
      renderHistoryTable();
    });
    qs("history-label-filter").addEventListener("change", function () {
      state.historyPage = 1;
      renderHistoryTable();
    });
    qs("btn-page-prev").addEventListener("click", function () {
      state.historyPage -= 1;
      renderHistoryTable();
    });
    qs("btn-page-next").addEventListener("click", function () {
      state.historyPage += 1;
      renderHistoryTable();
    });

    qs("history-tbody").addEventListener("click", function (evt) {
      const editBtn = evt.target.closest("[data-edit-session]");
      if (editBtn) {
        startEditSession(editBtn.getAttribute("data-edit-session"));
        return;
      }
      const delBtn = evt.target.closest("[data-delete-session]");
      if (delBtn) {
        const id = delBtn.getAttribute("data-delete-session");
        openConfirm("Hapus Sesi Latihan?", "Data sesi ini akan dihapus permanen dari penyimpanan lokal.", function () {
          state.sessions = state.sessions.filter(function (s) { return s.id !== id; });
          saveState();
          renderAll();
          toast("Sesi latihan dihapus.");
        });
      }
    });

    // Ekspor & Cetak PDF
    qs("btn-export-csv").addEventListener("click", function () {
      E.exportSessionsCsv(state.athletes, state.sessions);
      toast("File CSV sesi berhasil diunduh.");
    });
    qs("btn-export-summary-csv").addEventListener("click", function () {
      E.exportSummaryCsv(state.athletes, state.sessions, state.analysisEndDate);
      toast("File CSV rekap tim berhasil diunduh.");
    });
    qs("btn-backup-json").addEventListener("click", function () {
      E.exportJsonBackup(state);
      toast("Backup JSON berhasil diunduh.");
    });
    qs("btn-restore-json").addEventListener("click", function () {
      qs("input-restore-file").click();
    });
    qs("input-restore-file").addEventListener("change", function (evt) {
      const file = evt.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function (loadEvt) {
        try {
          const parsed = JSON.parse(String(loadEvt.target.result));
          if (!Array.isArray(parsed.athletes) || !Array.isArray(parsed.sessions)) {
            throw new Error("Struktur JSON tidak valid");
          }
          state.athletes = parsed.athletes;
          state.sessions = parsed.sessions;
          state.analysisEndDate = getLatestSessionDate();
          state.selectedAthleteId = state.athletes.length ? state.athletes[0].id : "";
          saveState();
          renderAll();
          toast("Data JSON berhasil dipulihkan.");
        } catch (err) {
          toast("Gagal memulihkan JSON: format tidak sesuai.", "error");
        }
      };
      reader.readAsText(file);
      evt.target.value = "";
    });

    qs("btn-reload-sim").addEventListener("click", function () {
      openConfirm(
        "Muat Ulang Data Simulasi?",
        "Tindakan ini mengganti seluruh data saat ini dengan 6 atlet × 28 hari data simulasi standar.",
        function () {
          const sim = D.createSimulationDataset(D.DEFAULT_END_DATE);
          state.athletes = sim.athletes;
          state.sessions = sim.sessions;
          state.analysisEndDate = sim.endDate;
          state.selectedAthleteId = sim.athletes[0].id;
          state.historyPage = 1;
          saveState();
          renderAll();
          toast("Data simulasi 6 atlet × 28 hari dimuat ulang.");
        }
      );
    });

    qs("btn-clear-sim").addEventListener("click", function () {
      openConfirm(
        "Hapus Semua Data Simulasi?",
        "Hanya atlet dan sesi berlabel SIMULASI yang akan dihapus. Data ASLI Anda tetap aman.",
        function () {
          state.athletes = state.athletes.filter(function (a) { return !a.isSimulated; });
          state.sessions = state.sessions.filter(function (s) { return !s.isSimulated; });
          state.selectedAthleteId = state.athletes.length ? state.athletes[0].id : "";
          state.historyPage = 1;
          saveState();
          renderAll();
          toast("Data simulasi berhasil dibersihkan.");
        }
      );
    });

    qs("btn-print-report").addEventListener("click", function () {
      const athlete = state.athletes.find(function (a) { return a.id === state.selectedAthleteId; });
      const label = athlete ? `Laporan sRPE Bulu Tangkis — ${athlete.name}` : "Laporan sRPE Bulu Tangkis";
      E.printMode("print-report-only", label);
    });

    qs("btn-print-formula").addEventListener("click", function () {
      E.printMode("print-formula-only", "Lembar Rumus & Rujukan — ShuttleLoad (B1 sRPE Bulu Tangkis)");
    });

    // Modal Konfirmasi
    qs("modal-cancel").addEventListener("click", closeConfirm);
    qs("modal-confirm").addEventListener("click", function () {
      const cb = state.confirmCallback;
      closeConfirm();
      if (typeof cb === "function") cb();
    });
    qs("confirm-modal").addEventListener("click", function (evt) {
      if (evt.target === qs("confirm-modal")) closeConfirm();
    });

    // Resize ulang grafik secara responsif
    let resizeTimer = null;
    window.addEventListener("resize", function () {
      if (state.activeTab !== "analisis") return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(renderAnalysisTab, 120);
    });
  }

  /* -------------------- Init -------------------- */
  document.addEventListener("DOMContentLoaded", function () {
    initTheme();
    loadState();
    buildRpeKeypad();
    resetSessionForm();
    bindEvents();
    renderAll();
  });
})();
