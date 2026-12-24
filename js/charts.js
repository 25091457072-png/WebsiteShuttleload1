/* ==========================================================================
   ShuttleLoad — Modul Grafik Interaktif Canvas 2D HiDPI (js/charts.js)
   Nol ketergantungan CDN sehingga bekerja optimal baik online maupun offline.
   Otomatis menyesuaikan tema Terang/Gelap & ukuran layar HP/Desktop.
   ========================================================================== */

(function (root) {
  "use strict";

  const F = root.ShuttleLoadFormulas;
  const hitStores = new WeakMap();
  const tooltipBound = new WeakSet();

  function getPalette() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    return {
      isDark: isDark,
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
      borderRed: isDark ? "rgba(248, 113, 113, 0.65)" : "rgba(185, 28, 28, 0.55)"
    };
  }

  function prepCanvas(canvas) {
    const parent = canvas.parentElement;
    const width = Math.max(240, Math.floor(parent ? parent.clientWidth : canvas.clientWidth || 320));
    const height = Math.max(180, Math.floor(parent ? parent.clientHeight : canvas.clientHeight || 250));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    return { ctx: ctx, width: width, height: height };
  }

  function niceMax(val, minTop) {
    const target = Math.max(val || 0, minTop || 100);
    const exp = Math.pow(10, Math.floor(Math.log10(target)));
    const frac = target / exp;
    let nice;
    if (frac <= 1) nice = 1;
    else if (frac <= 2) nice = 2;
    else if (frac <= 2.5) nice = 2.5;
    else if (frac <= 5) nice = 5;
    else nice = 10;
    return nice * exp;
  }

  function showTooltip(clientX, clientY, htmlText) {
    const el = document.getElementById("chart-tooltip");
    if (!el) return;
    el.innerHTML = htmlText;
    el.classList.add("is-visible");
    const rect = el.getBoundingClientRect();
    const pad = 12;
    let left = clientX + pad;
    let top = clientY - rect.height - pad;
    if (left + rect.width > window.innerWidth - 10) {
      left = clientX - rect.width - pad;
    }
    if (left < 10) left = 10;
    if (top < 10) top = clientY + pad;
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
  }

  function hideTooltip() {
    const el = document.getElementById("chart-tooltip");
    if (el) el.classList.remove("is-visible");
  }

  function bindTooltip(canvas) {
    if (tooltipBound.has(canvas)) return;
    tooltipBound.add(canvas);

    function handlePointer(evt) {
      const store = hitStores.get(canvas);
      if (!store || !store.items.length) {
        hideTooltip();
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
          match = store.items.find(function (s) {
            return angle >= s.startAngle && angle <= s.endAngle;
          });
        }
      } else {
        let bestDist = Infinity;
        store.items.forEach(function (item) {
          const d = Math.abs(x - item.x);
          if (d < bestDist && d <= store.tolerance) {
            bestDist = d;
            match = item;
          }
        });
      }

      if (match) {
        showTooltip(evt.clientX, evt.clientY, match.tooltip);
      } else {
        hideTooltip();
      }
    }

    canvas.addEventListener("pointermove", handlePointer);
    canvas.addEventListener("pointerdown", handlePointer);
    canvas.addEventListener("pointerleave", hideTooltip);
  }

  function drawEmptyMessage(ctx, width, height, pal, message) {
    ctx.fillStyle = pal.muted;
    ctx.font = "600 13px Inter, Segoe UI, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(message, width / 2, height / 2);
  }

  /* ---------- 1. Combo Chart: Beban Harian (Bar) + Rolling Avg 7 Hari (Line) ---------- */
  function renderDailyLoadChart(canvas, trendPoints) {
    if (!canvas) return;
    bindTooltip(canvas);
    const pal = getPalette();
    const { ctx, width, height } = prepCanvas(canvas);

    if (!trendPoints || !trendPoints.length) {
      hitStores.set(canvas, { type: "xy", items: [], tolerance: 16 });
      drawEmptyMessage(ctx, width, height, pal, "Belum ada data beban harian.");
      return;
    }

    const pad = { top: 20, right: 16, bottom: 38, left: 48 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const rawMax = Math.max(
      ...trendPoints.map(function (p) { return Math.max(p.dailyLoad, p.rollingAvg7); })
    );
    const yMax = niceMax(rawMax * 1.15, 400);
    const ySteps = 4;

    // Grid horizontal & label Y
    ctx.font = "500 11px Inter, Segoe UI, system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let i = 0; i <= ySteps; i++) {
      const val = (yMax / ySteps) * i;
      const y = pad.top + plotH - (val / yMax) * plotH;
      ctx.strokeStyle = i === 0 ? pal.axis : pal.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(width - pad.right, y);
      ctx.stroke();

      ctx.fillStyle = pal.muted;
      ctx.fillText(F.formatNumID(Math.round(val), 0), pad.left - 7, y);
    }

    // Batang harian
    const n = trendPoints.length;
    const slotW = plotW / n;
    const barW = Math.max(4, Math.min(28, slotW * 0.66));
    const hitItems = [];

    const stepLabel = n <= 8 ? 1 : n <= 15 ? 2 : Math.ceil(n / 7);
    ctx.textAlign = "center";
    ctx.textBaseline = "top";

    trendPoints.forEach(function (p, i) {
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
        tooltip:
          `<strong>${p.shortLabel}</strong><br>` +
          `Beban Harian: <b>${F.formatNumID(p.dailyLoad, 0)} AU</b><br>` +
          `Rata-rata 7 Hari: <b>${F.formatNumID(p.rollingAvg7, 1)} AU</b>`
      });
    });

    // Garis rolling average 7 hari
    ctx.strokeStyle = pal.lineAmber;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    trendPoints.forEach(function (p, i) {
      const cx = pad.left + slotW * i + slotW / 2;
      const y = pad.top + plotH - (p.rollingAvg7 / yMax) * plotH;
      if (i === 0) ctx.moveTo(cx, y);
      else ctx.lineTo(cx, y);
    });
    ctx.stroke();

    // Titik akhir garis
    const lastIdx = trendPoints.length - 1;
    const lx = pad.left + slotW * lastIdx + slotW / 2;
    const ly = pad.top + plotH - (trendPoints[lastIdx].rollingAvg7 / yMax) * plotH;
    ctx.fillStyle = pal.lineAmber;
    ctx.beginPath();
    ctx.arc(lx, ly, 4, 0, Math.PI * 2);
    ctx.fill();

    // Satuan Y
    ctx.save();
    ctx.fillStyle = pal.muted;
    ctx.font = "600 10px Inter, Segoe UI, system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("AU", pad.left + 2, 10);
    ctx.restore();

    hitStores.set(canvas, { type: "xy", items: hitItems, tolerance: Math.max(12, slotW * 0.6) });
  }

  /* ---------- 2. Line Chart: Tren ACWR dengan Pita Zona Optimal ---------- */
  function renderAcwrChart(canvas, trendPoints) {
    if (!canvas) return;
    bindTooltip(canvas);
    const pal = getPalette();
    const { ctx, width, height } = prepCanvas(canvas);

    const valid = (trendPoints || []).filter(function (p) { return p.acwr !== null; });
    if (!valid.length) {
      hitStores.set(canvas, { type: "xy", items: [], tolerance: 16 });
      drawEmptyMessage(ctx, width, height, pal, "Belum cukup riwayat untuk menghitung ACWR.");
      return;
    }

    const pad = { top: 20, right: 16, bottom: 38, left: 44 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const maxAcwrData = Math.max(...valid.map(function (p) { return p.acwr; }));
    const yMax = Math.max(1.8, Math.ceil((maxAcwrData + 0.2) * 5) / 5);
    const yToPx = function (v) { return pad.top + plotH - (v / yMax) * plotH; };

    // Pita zona merah (> 1.5), kuning (1.3–1.5), hijau (0.8–1.3)
    ctx.fillStyle = pal.bandRed;
    ctx.fillRect(pad.left, yToPx(yMax), plotW, yToPx(1.5) - yToPx(yMax));

    ctx.fillStyle = pal.bandAmber;
    ctx.fillRect(pad.left, yToPx(1.5), plotW, yToPx(1.3) - yToPx(1.5));

    ctx.fillStyle = pal.bandGreen;
    ctx.fillRect(pad.left, yToPx(1.3), plotW, yToPx(0.8) - yToPx(1.3));

    // Grid & label Y
    const ticks = [0, 0.4, 0.8, 1.0, 1.3, 1.5, yMax];
    ctx.font = "500 10.5px Inter, Segoe UI, system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ticks.forEach(function (t, idx) {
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
      ctx.fillText(F.formatNumID(t, 1), pad.left - 6, y);
    });

    const n = trendPoints.length;
    const stepX = n > 1 ? plotW / (n - 1) : plotW;
    const stepLabel = n <= 8 ? 1 : n <= 15 ? 2 : Math.ceil(n / 7);
    const hitItems = [];

    // Garis ACWR
    ctx.strokeStyle = pal.lineSky;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = "round";
    let started = false;
    ctx.beginPath();
    trendPoints.forEach(function (p, i) {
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

    // Titik & label X
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    trendPoints.forEach(function (p, i) {
      const x = n > 1 ? pad.left + stepX * i : pad.left + plotW / 2;
      if (i % stepLabel === 0 || i === n - 1) {
        ctx.fillStyle = pal.muted;
        ctx.font = "500 10.5px Inter, Segoe UI, system-ui, sans-serif";
        ctx.fillText(p.shortLabel, x, pad.top + plotH + 9);
      }

      if (p.acwr !== null) {
        const y = yToPx(Math.min(yMax, p.acwr));
        const cat = F.classifyAcwr(p.acwr, p.hasFullChronic);
        if (n <= 15 || i % 2 === 0 || i === n - 1) {
          ctx.fillStyle = cat.color;
          ctx.beginPath();
          ctx.arc(x, y, i === n - 1 ? 5 : 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        hitItems.push({
          x: x,
          tooltip:
            `<strong>${p.shortLabel}</strong><br>` +
            `ACWR 7:28: <b>${F.formatNumID(p.acwr, 2)}</b> (${cat.short})<br>` +
            `Uncoupled 7:21: <b>${F.formatNumID(p.uncoupledAcwr, 2)}</b>`
        });
      }
    });

    ctx.fillStyle = pal.muted;
    ctx.font = "600 10px Inter, Segoe UI, system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Rasio", pad.left + 2, 10);

    hitStores.set(canvas, { type: "xy", items: hitItems, tolerance: Math.max(12, stepX * 0.65) });
  }

  /* ---------- 3. Bar Chart: Perbandingan Beban Mingguan Antaratlet ---------- */
  function renderTeamCompareChart(canvas, items, teamAvg) {
    if (!canvas) return;
    bindTooltip(canvas);
    const pal = getPalette();
    const { ctx, width, height } = prepCanvas(canvas);

    if (!items || !items.length) {
      hitStores.set(canvas, { type: "xy", items: [], tolerance: 16 });
      drawEmptyMessage(ctx, width, height, pal, "Belum ada atlet terdaftar.");
      return;
    }

    const pad = { top: 24, right: 16, bottom: 52, left: 52 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const maxVal = Math.max(teamAvg || 0, ...items.map(function (it) { return it.weeklyLoad; }));
    const yMax = niceMax(maxVal * 1.15, 1000);
    const ySteps = 4;

    ctx.font = "500 11px Inter, Segoe UI, system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let i = 0; i <= ySteps; i++) {
      const val = (yMax / ySteps) * i;
      const y = pad.top + plotH - (val / yMax) * plotH;
      ctx.strokeStyle = i === 0 ? pal.axis : pal.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(width - pad.right, y);
      ctx.stroke();

      ctx.fillStyle = pal.muted;
      ctx.fillText(F.formatNumID(Math.round(val), 0), pad.left - 7, y);
    }

    const n = items.length;
    const slotW = plotW / n;
    const barW = Math.max(16, Math.min(48, slotW * 0.58));
    const hitItems = [];

    items.forEach(function (it, i) {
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

      // Highlight outline atlet terpilih
      if (it.isSelected) {
        ctx.strokeStyle = pal.text;
        ctx.lineWidth = 2;
        ctx.strokeRect(cx - barW / 2 - 2, y - 2, barW + 4, barH + 2);
      }

      // Angka di atas batang
      ctx.fillStyle = pal.text;
      ctx.font = "700 10.5px Inter, Segoe UI, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(F.formatNumID(it.weeklyLoad, 0), cx, y - 4);

      // Nama pendek di sumbu X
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
        tooltip:
          `<strong>${it.name}</strong><br>` +
          `Beban 7 Hari: <b>${F.formatNumID(it.weeklyLoad, 0)} AU</b><br>` +
          `ACWR: <b>${F.formatNumID(it.acwr, 2)}</b> (${it.acwrLabel})`
      });
    });

    // Garis rata-rata tim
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
      ctx.fillText(`Rata-rata: ${F.formatNumID(Math.round(teamAvg), 0)} AU`, width - pad.right, avgY - 3);
    }

    hitStores.set(canvas, { type: "xy", items: hitItems, tolerance: Math.max(20, slotW * 0.55) });
  }

  /* ---------- 4. Donut Chart: Distribusi Zona Intensitas RPE ---------- */
  function renderRpeDonutChart(canvas, buckets, legendEl) {
    if (!canvas) return;
    bindTooltip(canvas);
    const pal = getPalette();
    const { ctx, width, height } = prepCanvas(canvas);

    const total = (buckets || []).reduce(function (acc, b) { return acc + b.count; }, 0);
    if (legendEl) {
      legendEl.innerHTML = (buckets || []).map(function (b) {
        const pct = total > 0 ? Math.round((b.count / total) * 100) : 0;
        const swatchClass =
          b.key === "easy" ? "swatch-sky" :
          b.key === "mod" ? "swatch-teal" :
          b.key === "hard" ? "swatch-amber" : "swatch-red";
        return (
          `<span class="legend-item">` +
          `<span class="legend-swatch ${swatchClass}"></span>` +
          `${b.label}: <strong>${b.count}</strong> (${pct}%)` +
          `</span>`
        );
      }).join("");
    }

    if (!total) {
      hitStores.set(canvas, { type: "donut", items: [], cx: 0, cy: 0, innerR: 0, outerR: 0 });
      drawEmptyMessage(ctx, width, height, pal, "Belum ada sesi dalam 28 hari.");
      return;
    }

    const cx = width / 2;
    const cy = height / 2;
    const outerR = Math.min(width, height) * 0.41;
    const innerR = outerR * 0.6;
    let start = -Math.PI / 2;
    const slices = [];

    buckets.forEach(function (b) {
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
        tooltip:
          `<strong>${b.label}</strong><br>` +
          `Jumlah Sesi: <b>${b.count}</b> (${F.formatNumID(pct, 1)}%)`
      });
      start = end;
    });

    // Teks tengah donut
    ctx.fillStyle = pal.text;
    ctx.font = "800 22px Inter, Segoe UI, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(total), cx, cy - 8);

    ctx.fillStyle = pal.muted;
    ctx.font = "600 11px Inter, Segoe UI, system-ui, sans-serif";
    ctx.fillText("Total Sesi", cx, cy + 12);

    hitStores.set(canvas, {
      type: "donut",
      items: slices,
      cx: cx,
      cy: cy,
      innerR: innerR,
      outerR: outerR
    });
  }

  root.ShuttleLoadCharts = {
    renderDailyLoadChart: renderDailyLoadChart,
    renderAcwrChart: renderAcwrChart,
    renderTeamCompareChart: renderTeamCompareChart,
    renderRpeDonutChart: renderRpeDonutChart
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
