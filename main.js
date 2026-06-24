/* ═══════════════════════════════════════════════════════════════════════
   ANA UYGULAMA MANTIĞI — app.py'deki Flask route'larının tarayıcı içi
   (sunucusuz) karşılığı. PDF yükleme, analiz, grafik render, sekme yönetimi.
   ═══════════════════════════════════════════════════════════════════════ */

let currentData = null;
let currentAnaliz = null;
let currentYorumlar = null;
let chartInstances = [];

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function flash(msg, type) {
  const area = $("#flashArea");
  const div = document.createElement("div");
  div.className = `flash ${type}`;
  div.textContent = msg;
  area.innerHTML = "";
  area.appendChild(div);
  if (type === "success") setTimeout(() => { div.remove(); }, 4000);
}

function setBusy(btn, busy, label) {
  btn.disabled = busy;
  btn.innerHTML = busy ? `<span class="spinner"></span>${label}` : btn.dataset.label;
}

/* ── PDF Yükleme ─────────────────────────────────────────────────────── */

let currentHoca = "";

$("#analyzeBtn").addEventListener("click", async () => {
  // Hoca bilgisi kontrolü
  const unvan = $("#unvanSelect").value.trim();
  const ad = $("#adInput").value.trim();
  if (!unvan) {
    flash("Lütfen ünvanınızı seçin.", "warning");
    $("#unvanSelect").focus();
    return;
  }
  if (!ad) {
    flash("Lütfen adınızı ve soyadınızı girin.", "warning");
    $("#adInput").focus();
    return;
  }
  currentHoca = `${unvan} ${ad}`;

  const input = $("#pdfInput");
  if (!input.files.length) {
    flash("Lütfen bir PDF dosyası seçin.", "error");
    return;
  }
  const file = input.files[0];
  if (!file.name.toLowerCase().endsWith(".pdf")) {
    flash("Sadece PDF dosyaları desteklenmektedir.", "error");
    return;
  }

  const btn = $("#analyzeBtn");
  btn.dataset.label = btn.dataset.label || btn.textContent;
  setBusy(btn, true, "Analiz ediliyor…");

  try {
    const arrayBuffer = await file.arrayBuffer();
    const extracted = await extractPdfText(arrayBuffer);
    const text = extracted.text;

    if (!text || text.trim().length < 20) {
      flash("PDF'den metin çıkarılamadı. Dosya taranmış bir görüntü olabilir veya bozuk olabilir. Lütfen orijinal (metin tabanlı) PDF raporunu yükleyin.", "error");
      return;
    }

    const data = parsePdfText(extracted);

    if (!data._parseOk) {
      flash("PDF yüklendi ancak beklenen rapor formatı tanınamadı (ÖÇ/DÖPO/Geçme Notu verisi bulunamadı). Bu araç KMÜ öğrenme çıktısı karşılama raporu formatına göre tasarlanmıştır. Farklı bir rapor PDF'i kullanıyorsanız uyumsuz olabilir.", "error");
      console.warn("Parse sonrası çıkarılan ham metin (ilk 1000 karakter):", text.slice(0, 1000));
      return;
    }

    const analiz = analizUret(data);
    const yorumlar = grafikYorumUret(data);

    currentData = data;
    currentAnaliz = analiz;
    currentYorumlar = yorumlar;

    renderResults(data, analiz, yorumlar);
    flash("PDF başarıyla yüklendi ve analiz edildi.", "success");
  } catch (e) {
    console.error(e);
    flash("PDF okunamadı: " + e.message + " — Lütfen sayfayı yenileyip tekrar deneyin. Sorun devam ederse internet bağlantınızı kontrol edin.", "error");
  } finally {
    setBusy(btn, false, "");
  }
});

$("#resetBtn").addEventListener("click", () => {
  currentData = null; currentAnaliz = null; currentYorumlar = null; currentHoca = "";
  destroyCharts();
  $("#uploadSection").style.display = "";
  $("#resultSection").style.display = "none";
  $("#resetBtn").style.display = "none";
  $("#pdfInput").value = "";
  $("#flashArea").innerHTML = "";
  $("#hocaBadge").innerHTML = "";
});

/* ── Sonuçları ekrana basma ──────────────────────────────────────────── */

function renderResults(d, analiz, yorumlar) {
  $("#uploadSection").style.display = "none";
  $("#resultSection").style.display = "";
  $("#resetBtn").style.display = "";

  // Hoca rozeti
  $("#hocaBadge").innerHTML = `👤 <strong>${currentHoca}</strong>`;

  // KPI satırı
  $("#kpiRow").innerHTML = `
    <div class="kpi teal"><div class="val">${fmt(d.gecme, 2)}</div><div class="lbl">Geçme Notu</div></div>
    <div class="kpi violet"><div class="val">%${fmt(d.dopo, 2)}</div><div class="lbl">DÖPO</div></div>
    <div class="kpi amber"><div class="val">%${fmt(d.dspo, 2)}</div><div class="lbl">DŞPO</div></div>
    <div class="kpi"><div class="val">${d.ogrenci}</div><div class="lbl">Öğrenci Sayısı</div></div>
  `;
  $("#metaInfo").textContent =
    `${d.ders_kodu} — ${d.bolum} — ${d.universite} — Rapor Tarihi: ${d.tarih}`;

  renderCharts(d, yorumlar);
  renderOcTable(d);
  renderAnaliz(analiz);
  renderPc(d);
}

function destroyCharts() {
  chartInstances.forEach(c => { try { c && c.destroy && c.destroy(); } catch (e) {} });
  chartInstances = [];
}

let chartCanvases = {}; // key → canvas element (PDF export için)

function renderCharts(d, yorumlar) {
  destroyCharts();
  chartCanvases = {};
  const grid = $("#chartGrid");
  grid.innerHTML = "";

  ALL_CHARTS.forEach(({ key, title, fn }) => {
    const card = document.createElement("div");
    card.className = "chart-card";
    card.dataset.chartKey = key;
    card.innerHTML = `
      <div class="chart-wrap"><canvas></canvas></div>
      <div class="yorum"><strong>${title}</strong><br>${yorumlar[key] || ""}</div>
    `;
    grid.appendChild(card);
    const canvas = card.querySelector("canvas");
    const inst = fn(canvas.getContext("2d"), d);
    if (inst) {
      chartInstances.push(inst);
      chartCanvases[key] = canvas;
    } else {
      card.querySelector(".chart-wrap").innerHTML = `<p style="color:var(--txt2); padding:20px; font-size:12.5px;">Bu grafik için veri bulunamadı.</p>`;
    }
  });
}

function badgeClass(oran) { return oran >= 80 ? "verygood" : oran >= 70 ? "good" : oran >= 60 ? "mid" : "low"; }
function durumText(oran) { return oran >= 80 ? "Çok İyi" : oran >= 70 ? "İyi" : oran >= 60 ? "Orta" : "Düşük"; }

function renderOcTable(d) {
  const tbody = $("#ocTable tbody");
  tbody.innerHTML = "";
  for (const oc in (d.oc_teorik || {})) {
    const teorik = d.oc_teorik[oc] || 0;
    const gercek = (d.oc_gerceklesen || {})[oc] || 0;
    const oran = (d.oc_karsilama || {})[oc] || 0;
    const cls = badgeClass(oran);
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${oc}</strong></td>
      <td>${fmt(teorik, 2)}</td>
      <td>${fmt(gercek, 2)}</td>
      <td><span class="badge ${cls}">%${fmt(oran, 1)}</span></td>
      <td><span class="badge ${cls}">${durumText(oran)}</span></td>
      <td style="color:var(--txt2); font-size:12px;">${(d.oc_aciklama || {})[oc] || ""}</td>
    `;
    tbody.appendChild(tr);
  }
}

function renderAnaliz(analiz) {
  $("#analizGenel").textContent = analiz.genel;
  $("#analizOc").textContent = analiz.oc;
  $("#analizDspo").textContent = analiz.dspoAciklama || "";
  $("#analizDegerlendirme").textContent = analiz.degerlendirme;
  $("#analizPlan").textContent = analiz.plan;
}

function renderPc(d) {
  const container = $("#tab-pc");
  container.innerHTML = "";
  for (const pc in (d.pc_aciklama || {})) {
    const avg = (d.pc_ortalama || {})[pc] || 0;
    const color = avg >= 4 ? "var(--violet)" : avg >= 3 ? "var(--teal)" : "var(--amber)";
    const div = document.createElement("div");
    div.className = "analiz-card";
    div.style.whiteSpace = "normal";
    div.innerHTML = `
      <strong style="color:${color};">${pc} — Ağırlık: ${fmt(avg, 1)}/5</strong>
      <p style="color:var(--txt2); font-size:12.5px; margin:6px 0 0;">${d.pc_aciklama[pc]}</p>
    `;
    container.appendChild(div);
  }
}

/* ── Sekme geçişleri ──────────────────────────────────────────────────── */

$$(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    $$(".tab-btn").forEach(b => b.classList.remove("active"));
    $$(".tab-panel").forEach(p => p.classList.remove("active"));
    btn.classList.add("active");
    $("#tab-" + btn.dataset.tab).classList.add("active");
  });
});

/* ── Export butonları ─────────────────────────────────────────────────── */

$("#exportPdfBtn").addEventListener("click", async () => {
  if (!currentData) return;
  const btn = $("#exportPdfBtn");
  btn.dataset.label = btn.dataset.label || btn.innerHTML;
  setBusy(btn, true, "PDF oluşturuluyor…");
  try {
    await exportPdfReport(currentData, currentAnaliz, currentYorumlar, currentHoca);
  } catch (e) {
    console.error(e);
    flash("PDF oluşturulamadı: " + e.message, "error");
  } finally {
    setBusy(btn, false, "");
  }
});

$("#exportWordBtn").addEventListener("click", async () => {
  if (!currentData) return;
  const btn = $("#exportWordBtn");
  btn.dataset.label = btn.dataset.label || btn.innerHTML;
  setBusy(btn, true, "Word oluşturuluyor…");
  try {
    await exportWordReport(currentData, currentAnaliz, currentHoca);
  } catch (e) {
    console.error(e);
    flash("Word belgesi oluşturulamadı: " + e.message, "error");
  } finally {
    setBusy(btn, false, "");
  }
});
