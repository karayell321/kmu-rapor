/* ═══════════════════════════════════════════════════════════════════════
   PDF RAPOR EXPORT — kmu_core.py'deki export_pdf() fonksiyonunun jsPDF ile
   tarayıcı içi karşılığı. Aynı sayfa düzeni (kapak, özet, analiz, grafikler,
   PÇ tablosu) ve koyu tema renk paleti korunmaya çalışılmıştır.
   ═══════════════════════════════════════════════════════════════════════ */

const PDF_COLORS = {
  bg: [15, 25, 35], panel: [22, 32, 49], card: [30, 45, 66], border: [45, 63, 85],
  blue: [37, 99, 235], teal: [13, 148, 136], amber: [217, 119, 6], rose: [225, 29, 72],
  violet: [124, 58, 237], green: [5, 150, 105], txt: [240, 244, 248], txt2: [148, 163, 184],
};

function pdfOcColor(v) { return v >= 80 ? PDF_COLORS.green : v >= 70 ? PDF_COLORS.teal : v >= 60 ? PDF_COLORS.amber : PDF_COLORS.rose; }

async function exportPdfReport(d, analiz, yorumlar, hoca) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const PW = 210, PH = 297;

  // Türkçe karakter desteği için DejaVu Sans fontunu göm (varsayılan Helvetica
  // İ/ı/ğ/ş/ç gibi karakterleri desteklemiyor).
  doc.addFileToVFS("DejaVuSans.ttf", DEJAVU_SANS_BASE64);
  doc.addFont("DejaVuSans.ttf", "DejaVu", "normal");
  doc.addFileToVFS("DejaVuSans-Bold.ttf", DEJAVU_SANS_BOLD_BASE64);
  doc.addFont("DejaVuSans-Bold.ttf", "DejaVu", "bold");
  doc.setFont("DejaVu", "normal");

  const totalChartPages = Math.ceil(ALL_CHARTS.length / 2);
  const totalPages = 4 + totalChartPages + (Object.keys(d.pc_aciklama || {}).length ? 1 : 0);
  let pageNo = 1;

  function bgFill() {
    doc.setFillColor(...PDF_COLORS.bg);
    doc.rect(0, 0, PW, PH, "F");
  }

  function footer() {
    doc.setFillColor(...PDF_COLORS.panel);
    doc.rect(0, PH - 10, PW, 10, "F");
    doc.setDrawColor(...PDF_COLORS.teal);
    doc.setLineWidth(0.4);
    doc.line(8, PH - 10, PW - 8, PH - 10);
    doc.setFontSize(7.5);
    doc.setTextColor(...PDF_COLORS.txt2);
    doc.text(`KMÜ – Öğrenme Çıktısı Analiz Raporu  |  ${(d.ders_kodu || "").slice(0, 40)}  |  ${d.tarih}`, 8, PH - 4.5);
    doc.text(`Sayfa ${pageNo} / ${totalPages}`, PW - 8, PH - 4.5, { align: "right" });
  }

  function sectionBar(y, title, color) {
    doc.setFillColor(...PDF_COLORS.panel);
    doc.rect(8, y, PW - 16, 7, "F");
    doc.setDrawColor(...color); doc.setLineWidth(1.2);
    doc.line(8, y, 8, y + 7);
    doc.setFontSize(11); doc.setFont("DejaVu", "bold");
    doc.setTextColor(...color);
    doc.text(title, 11, y + 4.7);
    doc.setFont("DejaVu", "normal");
  }

  function wrapText(text, maxWidth, fontSize) {
    doc.setFontSize(fontSize);
    return doc.splitTextToSize(text, maxWidth);
  }

  /* ═══ SAYFA 1: KAPAK ═══════════════════════════════════════════════ */
  bgFill();
  doc.setFillColor(...PDF_COLORS.panel);
  doc.rect(0, 0, PW, PH * 0.18, "F");
  doc.setDrawColor(...PDF_COLORS.teal); doc.setLineWidth(0.6);
  doc.line(0, PH * 0.18, PW, PH * 0.18);

  doc.setTextColor(...PDF_COLORS.txt); doc.setFontSize(14); doc.setFont("DejaVu", "bold");
  doc.text(d.universite || "", PW / 2, 16, { align: "center" });
  doc.setFont("DejaVu", "normal"); doc.setFontSize(10); doc.setTextColor(...PDF_COLORS.txt2);
  doc.text(d.fakulte || "", PW / 2, 24, { align: "center" });
  doc.text(d.bolum || "", PW / 2, 30, { align: "center" });

  // Orta dekoratif kutu
  doc.setFillColor(...PDF_COLORS.card);
  doc.setDrawColor(...PDF_COLORS.teal); doc.setLineWidth(0.5);
  doc.roundedRect(16, 70, PW - 32, 70, 2, 2, "FD");
  doc.setDrawColor(...PDF_COLORS.border); doc.setLineWidth(0.2);
  doc.line(20, 100, PW - 20, 100);

  doc.setFontSize(18); doc.setFont("DejaVu", "bold"); doc.setTextColor(...PDF_COLORS.txt);
  doc.text(d.ders_kodu || "", PW / 2, 90, { align: "center" });
  doc.setFontSize(13); doc.setTextColor(...PDF_COLORS.teal);
  doc.text("Öğrenme Çıktısı Karşılama", PW / 2, 108, { align: "center" });
  doc.text("Analiz Raporu", PW / 2, 116, { align: "center" });
  doc.setFontSize(9.5); doc.setFont("DejaVu", "normal"); doc.setTextColor(...PDF_COLORS.txt2);
  doc.text(`Rapor Tarihi: ${d.tarih}   |   Öğrenci Sayısı: ${d.ogrenci}`, PW / 2, 130, { align: "center" });
  doc.text(`Ders Dönemi Geçme Notu: ${fmt(d.gecme, 2)} / 100`, PW / 2, 136, { align: "center" });

  // KPI kutuları
  const kpis = [
    ["Geçme Notu", fmt(d.gecme, 2), PDF_COLORS.teal],
    ["DÖPO", `%${fmt(d.dopo, 2)}`, PDF_COLORS.violet],
    ["DŞPO", `%${fmt(d.dspo, 2)}`, PDF_COLORS.amber],
  ];
  const kpiW = 50, kpiGap = 8, kpiStartX = (PW - (kpiW * 3 + kpiGap * 2)) / 2, kpiY = 155;
  kpis.forEach(([lbl, val, col], i) => {
    const x = kpiStartX + i * (kpiW + kpiGap);
    doc.setFillColor(...PDF_COLORS.panel);
    doc.setDrawColor(...col); doc.setLineWidth(0.5);
    doc.roundedRect(x, kpiY, kpiW, 26, 2, 2, "FD");
    doc.setFontSize(17); doc.setFont("DejaVu", "bold"); doc.setTextColor(...col);
    doc.text(val, x + kpiW / 2, kpiY + 14, { align: "center" });
    doc.setFontSize(8.5); doc.setFont("DejaVu", "normal"); doc.setTextColor(...PDF_COLORS.txt2);
    doc.text(lbl, x + kpiW / 2, kpiY + 21, { align: "center" });
  });

  // ÖÇ mini özet
  const ocMiniY = 195;
  doc.setFillColor(...PDF_COLORS.panel);
  doc.setDrawColor(...PDF_COLORS.border); doc.setLineWidth(0.3);
  doc.roundedRect(16, ocMiniY, PW - 32, 45, 2, 2, "FD");
  doc.setFontSize(8.5); doc.setFont("DejaVu", "bold"); doc.setTextColor(...PDF_COLORS.txt2);
  doc.text("Öğrenme Çıktısı Karşılama Özeti", PW / 2, ocMiniY + 8, { align: "center" });

  const ocKeys = Object.keys(d.oc_karsilama || {});
  const colW = (PW - 32) / Math.max(ocKeys.length, 1);
  ocKeys.forEach((ock, j) => {
    const val = d.oc_karsilama[ock];
    const col = pdfOcColor(val);
    const xc = 16 + j * colW + colW / 2;
    doc.setFontSize(8); doc.setFont("DejaVu", "normal"); doc.setTextColor(...PDF_COLORS.txt2);
    doc.text(ock, xc, ocMiniY + 16, { align: "center" });
    doc.setFontSize(10); doc.setFont("DejaVu", "bold"); doc.setTextColor(...col);
    doc.text(`%${fmt(val, 1)}`, xc, ocMiniY + 23, { align: "center" });
    const barW = colW * 0.6, barX = xc - barW / 2, barY = ocMiniY + 27;
    doc.setFillColor(...PDF_COLORS.border);
    doc.rect(barX, barY, barW, 3, "F");
    doc.setFillColor(...col);
    doc.rect(barX, barY, barW * Math.min(val, 100) / 100, 3, "F");
  });

  doc.setFontSize(8); doc.setTextColor(...PDF_COLORS.border);
  if (hoca) {
    doc.setFontSize(9.5); doc.setFont("DejaVu", "bold"); doc.setTextColor(...PDF_COLORS.teal);
    doc.text(`Hazırlayan: ${hoca}`, PW / 2, 249, { align: "center" });
    doc.setFontSize(8); doc.setFont("DejaVu", "normal"); doc.setTextColor(...PDF_COLORS.border);
    doc.text("KMÜ Öğrenme Çıktısı Karşılama Analiz Sistemi", PW / 2, 256, { align: "center" });
  } else {
    doc.text("KMÜ Öğrenme Çıktısı Karşılama Analiz Sistemi", PW / 2, 252, { align: "center" });
  }
  footer();

  /* ═══ SAYFA 2: ÖZET — ÖÇ tablo + DÖPO/DŞPO + Öneriler ═══════════════ */
  doc.addPage(); pageNo++; bgFill();
  sectionBar(8, "Öğrenme Çıktısı Karşılama Özeti", PDF_COLORS.violet);

  let ty = 22;
  doc.setFontSize(8); doc.setFont("DejaVu", "bold"); doc.setTextColor(...PDF_COLORS.txt2);
  const hdrs = ["ÖÇ", "Teorik", "Gerçek", "Karş.%", "Durum"];
  const hdrX = [10, 30, 50, 70, 92];
  hdrs.forEach((h, i) => doc.text(h, hdrX[i], ty));
  ty += 2; doc.setDrawColor(...PDF_COLORS.border); doc.setLineWidth(0.2);
  doc.line(8, ty, PW - 8, ty); ty += 5;

  for (const ocK in (d.oc_teorik || {})) {
    const t_ = d.oc_teorik[ocK] || 0;
    const g_ = (d.oc_gerceklesen || {})[ocK] || 0;
    const o_ = (d.oc_karsilama || {})[ocK] || 0;
    const col_ = pdfOcColor(o_);
    const du = o_ >= 80 ? "Çok İyi" : o_ >= 70 ? "İyi" : o_ >= 60 ? "Orta" : "Düşük";
    doc.setFont("DejaVu", "bold"); doc.setFontSize(8.5); doc.setTextColor(...col_);
    doc.text(ocK, hdrX[0], ty);
    doc.setFont("DejaVu", "normal"); doc.setTextColor(...PDF_COLORS.txt);
    doc.text(fmt(t_, 2), hdrX[1], ty);
    doc.text(fmt(g_, 2), hdrX[2], ty);
    doc.setTextColor(...col_); doc.setFont("DejaVu", "bold");
    doc.text(`%${fmt(o_, 1)}`, hdrX[3], ty);
    doc.text(du, hdrX[4], ty);
    // Açıklama (kısaltılmış)
    doc.setFont("DejaVu", "normal"); doc.setFontSize(7); doc.setTextColor(...PDF_COLORS.txt2);
    const desc = ((d.oc_aciklama || {})[ocK] || "").slice(0, 48);
    doc.text(desc, 110, ty);
    ty += 6;
    doc.setDrawColor(...PDF_COLORS.border); doc.setLineWidth(0.1);
    doc.line(8, ty - 2, PW - 8, ty - 2);
  }

  ty += 3;
  doc.setFontSize(7); doc.setFont("DejaVu", "italic"); doc.setTextColor(...PDF_COLORS.txt2);
  doc.text("* Karşılama % = Gerçekleşen / Teorik × 100", 8, ty);
  ty += 8;

  sectionBar(ty, "Program Çıktısı Karşılama Oranları", PDF_COLORS.teal);
  ty += 12;
  const kpi2 = [
    ["DÖPO (Teorik)", `%${fmt(d.dopo, 2)}`, PDF_COLORS.violet],
    ["DŞPO (Gerçekleşen)", `%${fmt(d.dspo, 2)}`, d.dspo < 70 ? PDF_COLORS.amber : PDF_COLORS.green],
  ];
  const kpi2W = (PW - 16 - 6) / 2;
  kpi2.forEach(([lbl, val, col], i) => {
    const x = 8 + i * (kpi2W + 6);
    doc.setFillColor(...PDF_COLORS.card);
    doc.setDrawColor(...col); doc.setLineWidth(0.4);
    doc.roundedRect(x, ty, kpi2W, 16, 1.5, 1.5, "FD");
    doc.setFontSize(14); doc.setFont("DejaVu", "bold"); doc.setTextColor(...col);
    doc.text(val, x + kpi2W / 2, ty + 8, { align: "center" });
    doc.setFontSize(8); doc.setFont("DejaVu", "normal"); doc.setTextColor(...PDF_COLORS.txt2);
    doc.text(lbl, x + kpi2W / 2, ty + 13, { align: "center" });
  });
  ty += 22;

  sectionBar(ty, "Analiz Değerlendirme", PDF_COLORS.amber);
  ty += 10;
  for (const para of (analiz.degerlendirme || "").split("\n\n")) {
    const o = para.trim();
    if (!o) continue;
    const lines = wrapText(o, PW - 24, 8);
    const bh = 4 + lines.length * 4 + 2;
    if (ty + bh > PH - 14) break;
    doc.setFillColor(...PDF_COLORS.card);
    doc.setDrawColor(...PDF_COLORS.amber); doc.setLineWidth(0.3);
    doc.rect(8, ty, PW - 16, bh, "FD");
    doc.setFillColor(...PDF_COLORS.amber);
    doc.rect(8, ty, 1, bh, "F");
    doc.setFontSize(8); doc.setFont("DejaVu", "normal"); doc.setTextColor(...PDF_COLORS.txt);
    let ly = ty + 5;
    lines.forEach(l => { doc.text(l, 11, ly); ly += 4; });
    ty += bh + 2;
  }
  footer();

  /* ═══ SAYFA 3: ANALİZ METNİ ═══════════════════════════════════════ */
  doc.addPage(); pageNo++; bgFill();
  sectionBar(8, "Genel Değerlendirme", PDF_COLORS.teal);
  let ay = 20;
  doc.setFontSize(9.5); doc.setFont("DejaVu", "normal"); doc.setTextColor(...PDF_COLORS.txt);
  for (const para of (analiz.genel || "").split("\n\n")) {
    const lines = wrapText(para.trim(), PW - 16, 9.5);
    lines.forEach(l => { doc.text(l, 8, ay); ay += 5; });
    ay += 2;
  }
  ay += 4;
  sectionBar(ay, "Öğrenme Çıktısı Analizi", PDF_COLORS.violet);
  ay += 12;
  for (const para of (analiz.oc || "").split("\n\n")) {
    const lines = wrapText(para.trim(), PW - 16, 9.5);
    lines.forEach(l => { doc.text(l, 8, ay); ay += 5; });
    ay += 2;
  }

  // DŞPO Değerlendirmesi
  if (analiz.dspoAciklama) {
    ay += 4;
    sectionBar(ay, "DŞPO Değerlendirmesi", PDF_COLORS.amber);
    ay += 12;
    const dspoLines = wrapText(analiz.dspoAciklama, PW - 24, 9);
    const bh = 5 + dspoLines.length * 4.5 + 3;
    doc.setFillColor(...PDF_COLORS.card);
    doc.setDrawColor(...PDF_COLORS.amber); doc.setLineWidth(0.3);
    doc.rect(8, ay, PW - 16, bh, "FD");
    doc.setFillColor(...PDF_COLORS.amber);
    doc.rect(8, ay, 1.2, bh, "F");
    doc.setFontSize(9); doc.setFont("DejaVu", "normal"); doc.setTextColor(...PDF_COLORS.txt);
    let dly = ay + 5;
    dspoLines.forEach(l => { doc.text(l, 11, dly); dly += 4.5; });
    ay += bh + 6;
  }

  if (d.oc_aciklama && Object.keys(d.oc_aciklama).length && ay < PH - 60) {
    ay += 4;
    sectionBar(ay, "ÖÇ Açıklamaları", PDF_COLORS.violet);
    ay += 10;
    for (const ocK in d.oc_aciklama) {
      const o_ = (d.oc_karsilama || {})[ocK] || 0;
      const col_ = pdfOcColor(o_);
      doc.setFontSize(8.5); doc.setFont("DejaVu", "bold"); doc.setTextColor(...col_);
      doc.text(`${ocK}  (%${fmt(o_, 1)})`, 8, ay);
      ay += 4;
      doc.setFont("DejaVu", "normal"); doc.setFontSize(8); doc.setTextColor(...PDF_COLORS.txt2);
      const lines = wrapText(d.oc_aciklama[ocK], PW - 24, 8);
      for (const l of lines) {
        doc.text(l, 14, ay); ay += 4;
        if (ay > PH - 16) break;
      }
      ay += 2;
      if (ay > PH - 16) break;
    }
  }
  footer();

  /* ═══ SAYFA 3b: GELECEk YIL EYLEM PLANI ═════════════════════════════ */
  doc.addPage(); pageNo++; bgFill();
  sectionBar(8, "Gelecek Yıl İçin Öneriler ve Eylem Planı", PDF_COLORS.green);
  let py = 22;
  doc.setFontSize(9); doc.setFont("DejaVu", "normal"); doc.setTextColor(...PDF_COLORS.txt);
  for (const para of (analiz.plan || "").split("\n")) {
    const line = para.trim();
    if (!line) { py += 3; continue; }
    const lines = wrapText(line, PW - 24, 9);
    const bh = lines.length * 4.5 + 4;
    if (py + bh > PH - 14) {
      footer();
      doc.addPage(); pageNo++; bgFill();
      py = 14;
    }
    // Madde başı satırlarını (sayı. ile başlayan veya emoji içerenleri) vurgula
    const isBullet = /^\d+\./.test(line) || /^[✅🔶❗📌🗓️📊🔵⚠️]/.test(line);
    if (isBullet) {
      doc.setFillColor(...PDF_COLORS.panel);
      doc.setDrawColor(...PDF_COLORS.green); doc.setLineWidth(0.2);
      doc.rect(8, py - 1, PW - 16, bh, "FD");
      doc.setFillColor(...PDF_COLORS.green);
      doc.rect(8, py - 1, 1, bh, "F");
    }
    let ly = py + 3;
    lines.forEach(l => {
      doc.setFont("DejaVu", isBullet ? "bold" : "normal");
      doc.setTextColor(...(isBullet ? PDF_COLORS.txt : PDF_COLORS.txt2));
      doc.text(l, isBullet ? 11 : 8, ly); ly += 4.5;
    });
    py += bh + (isBullet ? 3 : 1);
  }
  footer();

  /* ═══ SAYFA 4+: GRAFİKLER (2'şer) ═══════════════════════════════════ */
  for (let i = 0; i < ALL_CHARTS.length; i += 2) {
    doc.addPage(); pageNo++; bgFill();
    const pair = ALL_CHARTS.slice(i, i + 2);

    for (let slot = 0; slot < pair.length; slot++) {
      const { key, title, fn } = pair[slot];
      const yTop = slot === 0 ? 8 : 150;
      const yBottom = slot === 0 ? 142 : 284;

      sectionBar(yTop, title, PDF_COLORS.teal);

      // Ana paneldeki canvas'ı doğrudan kullan (aynı Y ekseni, aynı görünüm)
      // Eğer mevcut canvas yoksa (grafik yoksa) geçici olarak render et.
      const existingCanvas = (typeof chartCanvases !== "undefined") ? chartCanvases[key] : null;
      let imgData = null;

      if (existingCanvas && existingCanvas.width > 0 && existingCanvas.height > 0) {
        // Mevcut canvas'ı panel rengi arka planla birleştir
        const finalCanvas = document.createElement("canvas");
        finalCanvas.width = existingCanvas.width;
        finalCanvas.height = existingCanvas.height;
        const fctx = finalCanvas.getContext("2d");
        fctx.fillStyle = "#162031";
        fctx.fillRect(0, 0, finalCanvas.width, finalCanvas.height);
        fctx.drawImage(existingCanvas, 0, 0);
        imgData = finalCanvas.toDataURL("image/jpeg", 0.92);
      } else {
        // Fallback: geçici container'da yeniden render et
        const tmpContainer = document.createElement("div");
        tmpContainer.style.position = "fixed";
        tmpContainer.style.left = "-9999px";
        tmpContainer.style.top = "0";
        tmpContainer.style.width = "900px";
        tmpContainer.style.height = "480px";
        document.body.appendChild(tmpContainer);

        const tmpCanvas = document.createElement("canvas");
        tmpContainer.appendChild(tmpCanvas);
        const ctx = tmpCanvas.getContext("2d");

        let chartInst = null;
        try {
          chartInst = fn(ctx, d);
          if (chartInst) {
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            if (chartInst.resize) chartInst.resize(900, 480);
            await new Promise(r => setTimeout(r, 80));
            const finalCanvas = document.createElement("canvas");
            finalCanvas.width = tmpCanvas.width;
            finalCanvas.height = tmpCanvas.height;
            const fctx = finalCanvas.getContext("2d");
            fctx.fillStyle = "#162031";
            fctx.fillRect(0, 0, finalCanvas.width, finalCanvas.height);
            fctx.drawImage(tmpCanvas, 0, 0);
            imgData = finalCanvas.toDataURL("image/jpeg", 0.92);
            if (chartInst.destroy) chartInst.destroy();
          }
        } catch (e) { console.error("Grafik çizim hatası:", key, e); }
        document.body.removeChild(tmpContainer);
      }

      if (imgData) {
        const imgW = PW - 16, imgH = (yBottom - yTop - 10) * 0.62;
        doc.addImage(imgData, "JPEG", 8, yTop + 10, imgW, imgH);
      } else {
        doc.setFontSize(9); doc.setTextColor(...PDF_COLORS.txt2);
        doc.text("Bu grafik için veri bulunamadı.", PW / 2, yTop + 30, { align: "center" });
      }
      // Yorum kutusu
      const yorumText = (yorumlar && yorumlar[key]) || "";
      if (yorumText) {
        const yorumY = yTop + 10 + (yBottom - yTop - 10) * 0.62 + 4;
        const lines = wrapText(yorumText, PW - 24, 7.5);
        const bh = Math.min(lines.length * 3.6 + 4, yBottom - yorumY - 2);
        doc.setFillColor(...PDF_COLORS.card);
        doc.setDrawColor(...PDF_COLORS.teal); doc.setLineWidth(0.3);
        doc.rect(8, yorumY, PW - 16, bh, "FD");
        doc.setFillColor(...PDF_COLORS.teal);
        doc.rect(8, yorumY, 1, bh, "F");
        doc.setFontSize(7.5); doc.setFont("DejaVu", "normal"); doc.setTextColor(...PDF_COLORS.txt2);
        let ly = yorumY + 4;
        for (const l of lines) {
          if (ly > yorumY + bh - 1) break;
          doc.text(l, 11, ly); ly += 3.6;
        }
      }
    }

    if (pair.length === 2) {
      doc.setDrawColor(...PDF_COLORS.border); doc.setLineWidth(0.2);
      doc.line(8, 146, PW - 8, 146);
    }
    footer();
  }

  /* ═══ SON SAYFA: PROGRAM ÇIKTILARI TABLOSU ═══════════════════════════ */
  if (Object.keys(d.pc_aciklama || {}).length) {
    doc.addPage(); pageNo++; bgFill();
    sectionBar(8, "Program Çıktıları Tablosu", PDF_COLORS.teal);
    let py = 20;
    doc.setFontSize(8); doc.setFont("DejaVu", "bold"); doc.setTextColor(...PDF_COLORS.txt2);
    doc.text("PÇ", 8, py); doc.text("Açıklama", 22, py); doc.text("Ağırlık", PW - 20, py);
    py += 2; doc.setDrawColor(...PDF_COLORS.border); doc.setLineWidth(0.2);
    doc.line(8, py, PW - 8, py); py += 5;

    const pcOrt = d.pc_ortalama || {};
    const entries = Object.entries(d.pc_aciklama).slice(0, 22);
    for (const [pcK, desc] of entries) {
      const avg = pcOrt[pcK] || 0;
      const colAvg = avg >= 4 ? PDF_COLORS.violet : avg >= 3 ? PDF_COLORS.teal : PDF_COLORS.amber;
      doc.setFontSize(8); doc.setFont("DejaVu", "bold"); doc.setTextColor(...PDF_COLORS.teal);
      doc.text(pcK, 8, py);
      doc.setFont("DejaVu", "normal"); doc.setTextColor(...PDF_COLORS.txt);
      const shortDesc = wrapText(desc, 150, 8)[0] || "";
      doc.text(shortDesc, 22, py);
      doc.setFont("DejaVu", "bold"); doc.setTextColor(...colAvg);
      doc.text(avg > 0 ? fmt(avg, 1) : "—", PW - 20, py);
      py += 6;
      doc.setDrawColor(...PDF_COLORS.border); doc.setLineWidth(0.1);
      doc.line(8, py - 2, PW - 8, py - 2);
      if (py > PH - 14) break;
    }
    footer();
  }

  doc.save(`KMU_Rapor_${nowStamp()}.pdf`);
}

function nowStamp() {
  const n = new Date();
  const p = (x) => String(x).padStart(2, "0");
  return `${n.getFullYear()}${p(n.getMonth() + 1)}${p(n.getDate())}_${p(n.getHours())}${p(n.getMinutes())}`;
}
