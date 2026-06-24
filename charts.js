/* ═══════════════════════════════════════════════════════════════════════
   GRAFİK FONKSİYONLARI — kmu_core.py'deki chart_*() fonksiyonlarının
   Chart.js ile JS karşılığı. Aynı renk paleti ve veri mantığı korunmuştur.
   ═══════════════════════════════════════════════════════════════════════ */

const C = {
  bg: "#0F1923", panel: "#162031", card: "#1E2D42", border: "#2D3F55",
  blue: "#2563EB", teal: "#0D9488", amber: "#D97706", rose: "#E11D48",
  violet: "#7C3AED", green: "#059669", txt: "#F0F4F8", txt2: "#94A3B8",
};
const PALETTE = ["#2563EB", "#0D9488", "#D97706", "#E11D48", "#7C3AED",
                  "#059669", "#F59E0B", "#0EA5E9", "#A855F7", "#10B981"];

function colorOc(val) {
  if (val >= 80) return C.green;
  if (val >= 70) return C.teal;
  if (val >= 60) return C.amber;
  return C.rose;
}

Chart.defaults.color = C.txt2;
Chart.defaults.font.family = "'Segoe UI', 'DejaVu Sans', sans-serif";
Chart.defaults.borderColor = C.border;

/** ALL_CHARTS listesi — başlık + çizim fonksiyonu eşlemesi (orijinal sıra korunmuştur). */
const ALL_CHARTS = [
  { key: "chart_oc_bar", title: "ÖÇ Gerçek Karşılama Oranları", fn: chartOcBar },
  { key: "chart_teorik_gercek", title: "ÖÇ Teorik vs Gerçekleşen Pay", fn: chartTeorikGercek },
  { key: "chart_radar", title: "ÖÇ Radar Analizi", fn: chartRadar },
  { key: "chart_dopo_dspo", title: "DÖPO / DŞPO Karşılaştırması", fn: chartDopoDspo },
  { key: "chart_heatmap", title: "ÖÇ Özet Isı Haritası", fn: chartHeatmap },
  { key: "chart_oc_pc_matrix", title: "ÖÇ × PÇ Ağırlıklı Karşılama Matrisi", fn: chartOcPcMatrix },
  { key: "chart_pc_karsilama_bar", title: "PÇ Ağırlıklı Karşılama Oranları", fn: chartPcKarsilamaBar },
  { key: "chart_pc_bar", title: "PÇ Ağırlık Değerleri (T8)", fn: chartPcBar },
  { key: "chart_pc_line", title: "PÇ Bazlı Karşılama Çizgisi", fn: chartPcLine },
];

/** chart_oc_bar: ÖÇ karşılama oranları bar grafiği + %80/%70/%60 hedef çizgileri */
function chartOcBar(ctx, d) {
  const ocs = Object.keys(d.oc_karsilama || {});
  const vals = ocs.map(o => d.oc_karsilama[o]);
  const cols = vals.map(colorOc);

  // Dinamik eksen: tüm değerler ve eşik çizgileri görünecek şekilde
  const allVals = [...vals, 60, 70, 80];
  const minVal = Math.max(0, Math.floor(Math.min(...allVals) - 8));
  const maxVal = Math.min(115, Math.ceil(Math.max(...allVals) + 8));

  return mkChart(ctx, {
    type: "bar",
    data: { labels: ocs, datasets: [{ label: "Karşılama %", data: vals, backgroundColor: cols }] },
    options: chartOpts({
      scales: { y: { min: minVal, max: maxVal, ticks: { callback: v => v + "%" } } },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: c => `%${c.parsed.y.toFixed(1)}` } },
      },
    }, [
      hLinePlugin(80, C.green, "Çok İyi eşiği %80"),
      hLinePlugin(70, C.teal, "İyi eşiği %70"),
      hLinePlugin(60, C.amber, "Orta eşiği %60"),
    ]),
  });
}

/** chart_teorik_gercek: Teorik pay vs gerçekleşen pay gruplu bar */
function chartTeorikGercek(ctx, d) {
  const ocs = Object.keys(d.oc_teorik || {});
  const teorik = ocs.map(o => d.oc_teorik[o] || 0);
  const gercek = ocs.map(o => (d.oc_gerceklesen || {})[o] || 0);
  return new Chart(ctx, {
    type: "bar",
    data: {
      labels: ocs,
      datasets: [
        { label: "Teorik Pay", data: teorik, backgroundColor: C.blue },
        { label: "Gerçekleşen Pay", data: gercek, backgroundColor: C.violet },
      ],
    },
    options: chartOpts({ scales: { y: { title: { display: true, text: "Puan (100 üzerinden)" } } } }),
  });
}

/** chart_radar: ÖÇ radar analizi, %80 hedef çemberiyle */
function chartRadar(ctx, d) {
  const ocs = Object.keys(d.oc_karsilama || {});
  const vals = ocs.map(o => d.oc_karsilama[o]);
  return new Chart(ctx, {
    type: "radar",
    data: {
      labels: ocs,
      datasets: [
        {
          label: "Karşılama %", data: vals,
          borderColor: C.violet, backgroundColor: "rgba(124,58,237,0.2)",
          pointBackgroundColor: C.violet,
        },
        {
          label: "Hedef %80", data: ocs.map(() => 80),
          borderColor: C.green, borderDash: [5, 4],
          backgroundColor: "transparent", pointRadius: 0,
        },
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        r: {
          min: 0, max: 100,
          angleLines: { color: C.border }, grid: { color: C.border },
          pointLabels: { color: C.txt, font: { size: 11 } },
          ticks: { color: C.txt2, backdropColor: "transparent" },
        },
      },
      plugins: { legend: { labels: { color: C.txt2 } } },
    },
  });
}

/** chart_dopo_dspo: DÖPO/DŞPO yatay bar, %70 hedef çizgisiyle */
function chartDopoDspo(ctx, d) {
  return mkChart(ctx, {
    type: "bar",
    data: {
      labels: ["DÖPO (Teorik Potansiyel)", "DŞPO (Gerçekleşen)"],
      datasets: [{ label: "Oran %", data: [d.dopo || 0, d.dspo || 0], backgroundColor: [C.violet, C.amber] }],
    },
    options: chartOpts({
      indexAxis: "y",
      scales: { x: { min: 0, max: 100, ticks: { callback: v => v + "%" } } },
      plugins: { legend: { display: false } },
    }, []),
  });
}

/** chart_heatmap: Teorik/Gerçekleşen/Karşılama özet ısı haritası (Chart.js'te matrix eklentisi olmadığından özel canvas çizimi) */
function chartHeatmap(ctx, d) {
  const ocs = Object.keys(d.oc_karsilama || {});
  const teorik = ocs.map(o => (d.oc_teorik || {})[o] || 0);
  const gercek = ocs.map(o => (d.oc_gerceklesen || {})[o] || 0);
  const oran = ocs.map(o => (d.oc_karsilama || {})[o] || 0);
  return drawHeatmapCanvas(ctx.canvas, {
    cols: ocs,
    rows: ["Teorik Pay", "Gerçekleşen", "Karşılama %"],
    data: [teorik, gercek, oran],
    maxVal: Math.max(...teorik, 100),
  });
}

/** chart_oc_pc_matrix: ÖÇ × PÇ ağırlıklı karşılama matrisi ısı haritası */
function chartOcPcMatrix(ctx, d) {
  const ocKeys = Object.keys(d.oc_teorik || {});
  const pcOrt = d.pc_ortalama || {};
  const pcKar = d.oc_karsilama || {};
  let aktifPc = Object.keys(pcOrt).filter(pc => pcOrt[pc] > 0);
  if (!aktifPc.length) aktifPc = Object.keys(pcOrt).slice(0, 10);

  const matrix = ocKeys.map(ocK => {
    const ocVal = (d.oc_karsilama || {})[ocK] || 0;
    return aktifPc.map(pcK => {
      const wPc = pcOrt[pcK] || 0;
      return wPc > 0 ? (ocVal * wPc) / 5.0 : 0;
    });
  });

  return drawHeatmapCanvas(ctx.canvas, {
    cols: aktifPc, rows: ocKeys, data: matrix, maxVal: 100, small: true,
  });
}

/** chart_pc_karsilama_bar: PÇ bazlı ağırlıklı karşılama bar grafiği */
function chartPcKarsilamaBar(ctx, d) {
  const pcOrt = d.pc_ortalama || {};
  const ocKar = d.oc_karsilama || {};
  const ocKeys = Object.keys(d.oc_teorik || {});
  const aktifPc = Object.keys(pcOrt).filter(pc => pcOrt[pc] > 0);
  if (!aktifPc.length) return null;

  const karsilamalar = aktifPc.map(pc => {
    let toplamAgir = 0, toplamPuan = 0;
    for (const ocK of ocKeys) {
      const wVal = pcOrt[pc] || 0;
      const ocVal = ocKar[ocK] || 0;
      toplamPuan += ocVal * wVal;
      toplamAgir += wVal;
    }
    return toplamAgir > 0 ? toplamPuan / toplamAgir : 0;
  });

  return mkChart(ctx, {
    type: "bar",
    data: { labels: aktifPc, datasets: [{ label: "Karşılama %", data: karsilamalar, backgroundColor: karsilamalar.map(colorOc) }] },
    options: chartOpts({
      scales: { y: { min: 0, max: 115, ticks: { callback: v => v + "%" } } },
      plugins: { legend: { display: false } },
    }, [
      hLinePlugin(80, C.green, "Çok İyi %80"),
      hLinePlugin(70, C.teal, "İyi %70"),
      hLinePlugin(60, C.amber, "Orta %60"),
    ]),
  });
}

/** chart_pc_bar: PÇ ağırlık değerleri (T8) bar grafiği */
function chartPcBar(ctx, d) {
  const pcOrt = d.pc_ortalama || {};
  const active = Object.keys(pcOrt).filter(k => pcOrt[k] > 0);
  if (!active.length) return null;
  const vals = active.map(k => pcOrt[k]);
  const cols = vals.map(v => (v >= 4 ? C.violet : v >= 3 ? C.teal : C.amber));
  return mkChart(ctx, {
    type: "bar",
    data: { labels: active, datasets: [{ label: "Ağırlık", data: vals, backgroundColor: cols }] },
    options: chartOpts({ scales: { y: { min: 0, max: 6 } }, plugins: { legend: { display: false } } },
      [hLinePlugin(3, C.txt2, "Orta eşiği")]),
  });
}

/** chart_pc_line: PÇ bazlı karşılama çizgi grafiği */
function chartPcLine(ctx, d) {
  const pcKar = d.pc_karsilama || {};
  const active = Object.keys(pcKar).filter(k => pcKar[k] > 0);
  if (!active.length) return null;
  const vals = active.map(k => pcKar[k]);
  return new Chart(ctx, {
    type: "line",
    data: {
      labels: active,
      datasets: [{
        label: "Karşılama %",
        data: vals, borderColor: C.teal, backgroundColor: "rgba(13,148,136,0.15)",
        fill: true, tension: 0.25, pointRadius: 4, pointBackgroundColor: C.teal,
      }],
    },
    options: chartOpts({
      scales: { y: { title: { display: true, text: "Karşılama %" } } },
      plugins: { legend: { display: false } },
    }),
  });
}

/* ── Yardımcılar ─────────────────────────────────────────────────────── */

function chartOpts(extra, hvLines) {
  const base = {
    responsive: true, maintainAspectRatio: false,
    scales: {
      x: { ticks: { color: C.txt2 }, grid: { color: C.border } },
      y: { ticks: { color: C.txt2 }, grid: { color: C.border } },
    },
    plugins: {
      legend: { labels: { color: C.txt2 } },
      tooltip: { backgroundColor: C.card, titleColor: C.txt, bodyColor: C.txt2 },
    },
  };
  const merged = deepMerge(base, extra || {});
  merged.plugins = merged.plugins || {};
  // hLinePlugin/vLinePlugin nesneleri Chart.js'in plugin sistemine kayıt edilmesi
  // gereken {id, afterDraw} nesneleridir; bunlar options.plugins değil, Chart
  // constructor'ının ayrı "plugins" dizisine geçirilmelidir. Burada options
  // nesnesinin üstüne gizli bir özellik olarak iliştiriyoruz, çağıran taraf
  // (mkChart yardımcı fonksiyonu) bunu ayrıştırıp doğru yere koyar.
  if (hvLines && hvLines.length) {
    Object.defineProperty(merged, "__hvLines", { value: hvLines, enumerable: false });
  }
  return merged;
}

/** new Chart() çağrısını sarmalar: chartOpts() çıktısındaki __hvLines'ı
 *  Chart.js'in plugins dizisine doğru şekilde aktarır. */
function mkChart(ctx, config) {
  const hv = config.options && config.options.__hvLines;
  if (hv && hv.length) {
    config.plugins = [...(config.plugins || []), ...hv];
  }
  return new Chart(ctx, config);
}

function deepMerge(a, b) {
  const out = { ...a };
  for (const k in b) {
    if (typeof b[k] === "object" && b[k] !== null && !Array.isArray(b[k]) && typeof a[k] === "object") {
      out[k] = deepMerge(a[k], b[k]);
    } else {
      out[k] = b[k];
    }
  }
  return out;
}

/** Yatay hedef çizgisi (örn. %80 eşiği) çizen Chart.js plugin'i. */
function hLinePlugin(value, color, label) {
  return {
    id: "hline_" + Math.random().toString(36).slice(2),
    afterDraw(chart) {
      const { ctx, chartArea, scales } = chart;
      if (!scales.y) return;
      const y = scales.y.getPixelForValue(value);
      ctx.save();
      ctx.strokeStyle = color; ctx.setLineDash([6, 4]); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(chartArea.left, y); ctx.lineTo(chartArea.right, y); ctx.stroke();
      ctx.fillStyle = color; ctx.font = "10px sans-serif";
      ctx.fillText(label, chartArea.right - ctx.measureText(label).width - 4, y - 4);
      ctx.restore();
    },
  };
}

/** Dikey hedef çizgisi (yatay barlarda x ekseni eşiği) çizen plugin. */
function vLinePlugin(value, color, label) {
  return {
    id: "vline_" + Math.random().toString(36).slice(2),
    afterDraw(chart) {
      const { ctx, chartArea, scales } = chart;
      if (!scales.x) return;
      const x = scales.x.getPixelForValue(value);
      ctx.save();
      ctx.strokeStyle = color; ctx.setLineDash([6, 4]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x, chartArea.top); ctx.lineTo(x, chartArea.bottom); ctx.stroke();
      ctx.fillStyle = color; ctx.font = "10px sans-serif";
      ctx.fillText(label, x + 4, chartArea.top + 10);
      ctx.restore();
    },
  };
}

/**
 * Isı haritası çizimi (Chart.js'in resmi matrix eklentisi CDN'de stabil
 * olmadığından, doğrudan Canvas 2D API ile RdYlGn benzeri bir ısı haritası
 * çizilir — chart_heatmap / chart_oc_pc_matrix fonksiyonlarının görsel karşılığı).
 */
function drawHeatmapCanvas(canvas, { cols, rows, data, maxVal, small }) {
  const dpr = window.devicePixelRatio || 1;
  const parent = canvas.parentElement;
  const W = parent.clientWidth, H = parent.clientHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  canvas.style.width = W + "px"; canvas.style.height = H + "px";
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, W, H);

  const padLeft = small ? 70 : 110, padTop = 10, padRight = 50, padBottom = small ? 70 : 30;
  const gridW = W - padLeft - padRight, gridH = H - padTop - padBottom;
  const cellW = gridW / cols.length, cellH = gridH / rows.length;

  function rdylgn(t) {
    // 0 (kırmızı) → 0.5 (sarı) → 1 (yeşil), basit RdYlGn yaklaşık skalası
    t = Math.max(0, Math.min(1, t));
    let r, g, b;
    if (t < 0.5) { const k = t / 0.5; r = 215 + k * (255 - 215); g = 48 + k * (255 - 48); b = 39 + k * (140 - 39); }
    else { const k = (t - 0.5) / 0.5; r = 255 - k * (255 - 26); g = 255 - k * (255 - 152); b = 140 - k * (140 - 80); }
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  }

  for (let i = 0; i < rows.length; i++) {
    for (let j = 0; j < cols.length; j++) {
      const v = data[i][j];
      const t = maxVal > 0 ? v / maxVal : 0;
      ctx.fillStyle = rdylgn(t);
      ctx.fillRect(padLeft + j * cellW, padTop + i * cellH, cellW - 2, cellH - 2);
      ctx.fillStyle = t > 0.4 ? "#000" : "#fff";
      ctx.font = (small ? "9px" : "11px") + " sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      if (v > 0 || !small) ctx.fillText(v.toFixed(0), padLeft + j * cellW + cellW / 2, padTop + i * cellH + cellH / 2);
    }
  }

  // Satır etiketleri
  ctx.fillStyle = C.txt2; ctx.font = "10px sans-serif"; ctx.textAlign = "right"; ctx.textBaseline = "middle";
  rows.forEach((r, i) => ctx.fillText(r, padLeft - 8, padTop + i * cellH + cellH / 2));

  // Sütun etiketleri
  ctx.textAlign = small ? "right" : "center";
  cols.forEach((c, j) => {
    ctx.save();
    const x = padLeft + j * cellW + cellW / 2;
    const y = padTop + gridH + (small ? 8 : 14);
    if (small) {
      ctx.translate(x, y); ctx.rotate(-Math.PI / 3);
      ctx.fillText(c, 0, 0);
    } else {
      ctx.fillText(c, x, y);
    }
    ctx.restore();
  });

  return { destroy() {}, resize() { drawHeatmapCanvas(canvas, { cols, rows, data, maxVal, small }); } };
}
