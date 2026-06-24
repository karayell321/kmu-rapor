/* ═══════════════════════════════════════════════════════════════════════
   WORD RAPOR EXPORT — PDF ile aynı düzen ve koyu tema, docx.js kullanılır.
   ═══════════════════════════════════════════════════════════════════════ */

const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  WidthType, AlignmentType, BorderStyle, ShadingType, ImageRun, PageBreak,
} = window.docx;

// Renk paleti (PDF ile aynı)
const WC = {
  bg:     "0F1923", panel:  "162031", card:   "1E2D42", border: "2D3F55",
  teal:   "0D9488", blue:   "2563EB", amber:  "D97706", rose:   "E11D48",
  violet: "7C3AED", green:  "059669", txt:    "F0F4F8", txt2:   "94A3B8",
  white:  "FFFFFF",
  bgTeal: "0D4D48", bgAmber:"4A2800", bgGreen:"064028", bgViolet:"2D1560",
};

function hexToRgb(hex) {
  const n = parseInt(hex.replace("#",""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function ocColor(v) {
  return v >= 80 ? WC.green : v >= 70 ? WC.teal : v >= 60 ? WC.amber : WC.rose;
}
function ocBg(v) {
  return v >= 80 ? WC.bgGreen : v >= 70 ? WC.bgTeal : v >= 60 ? WC.bgAmber : "3A0A0F";
}
function ocLabel(v) {
  return v >= 80 ? "Çok İyi ✓✓" : v >= 70 ? "İyi ✓" : v >= 60 ? "Orta" : "Düşük ✗";
}

// ---------- Temel yapı yardımcıları ----------

function clr(hex) { return { type: "solid", fill: hex, color: "auto" }; }

function noBorder() {
  const s = { style: BorderStyle.NONE, size: 0, color: "auto" };
  return { top: s, bottom: s, left: s, right: s, insideHorizontal: s, insideVertical: s };
}

function thinBorder(color) {
  const s = { style: BorderStyle.SINGLE, size: 4, color };
  return { top: s, bottom: s, left: s, right: s, insideHorizontal: s, insideVertical: s };
}

function cell(children, { fill = WC.card, color = WC.border, w, bold = false } = {}) {
  return new TableCell({
    children,
    shading: clr(fill),
    borders: thinBorder(color),
    width: w ? { size: w, type: WidthType.DXA } : undefined,
    margins: { top: 60, bottom: 60, left: 120, right: 120 },
  });
}

function txt(text, { color = WC.txt, size = 19, bold = false, italic = false, align = AlignmentType.LEFT } = {}) {
  return new Paragraph({
    alignment: align,
    children: [new TextRun({ text: String(text || ""), color, size, bold, font: "Calibri" })],
    spacing: { before: 20, after: 20 },
  });
}

function spacer(pt = 80) {
  return new Paragraph({ spacing: { before: pt, after: pt }, children: [] });
}

function sectionHeading(label, color = WC.teal, bgColor = WC.panel) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [new TableRow({ children: [
      cell([
        txt(label, { color, size: 22, bold: true }),
      ], { fill: bgColor, color }),
    ]})],
    borders: noBorder(),
  });
}

function infoRow(label, value, labelColor = WC.txt2, valueColor = WC.txt) {
  return new TableRow({ children: [
    cell([txt(label, { color: labelColor, size: 18, bold: true })], { fill: WC.panel, color: WC.border, w: 2000 }),
    cell([txt(value, { color: valueColor, size: 18 })], { fill: WC.card, color: WC.border }),
  ]});
}

function kpiBlock(label, value, color = WC.teal) {
  return cell([
    txt(value, { color, size: 32, bold: true, align: AlignmentType.CENTER }),
    txt(label, { color: WC.txt2, size: 16, align: AlignmentType.CENTER }),
  ], { fill: WC.card, color });
}

function paraBox(text, { bg = WC.card, accentColor = WC.teal } = {}) {
  const lines = String(text || "").split("\n").filter(l => l.trim());
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    columnWidths: [120, 9240],
    rows: [new TableRow({ children: [
      cell([txt(" ")], { fill: accentColor, color: accentColor, w: 120 }),
      cell(lines.map(l => txt(l, { color: WC.txt, size: 18 })), { fill: bg, color: accentColor, w: 9240 }),
    ]})],
    borders: noBorder(),
  });
}

async function canvasToBase64(canvas) {
  return new Promise((resolve) => {
    const tmp = document.createElement("canvas");
    tmp.width = canvas.width;
    tmp.height = canvas.height;
    const ctx = tmp.getContext("2d");
    ctx.fillStyle = "#162031";
    ctx.fillRect(0, 0, tmp.width, tmp.height);
    ctx.drawImage(canvas, 0, 0);
    const dataUrl = tmp.toDataURL("image/jpeg", 0.92);
    const b64 = dataUrl.replace("data:image/jpeg;base64,", "");
    resolve(b64);
  });
}

// ---------- Ana export fonksiyonu ----------

async function exportWordReport(d, analiz, hoca) {
  const fmt = (v, dec = 1) => (v || 0).toFixed(dec).replace(".", ",");
  const children = [];

  /* ── KAPAK ── */
  children.push(new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [new TableRow({ children: [
      cell([
        txt("T.C.", { color: WC.txt2, size: 18, align: AlignmentType.CENTER }),
        txt(d.universite || "Karamanoğlu Mehmetbey Üniversitesi", { color: WC.txt, size: 28, bold: true, align: AlignmentType.CENTER }),
        txt(d.fakulte || "SAĞLIK HİZMETLERİ MESLEK YÜKSEKOKULU", { color: WC.txt2, size: 20, align: AlignmentType.CENTER }),
        txt(d.bolum || "İLK VE ACİL YARDIM", { color: WC.txt2, size: 20, align: AlignmentType.CENTER }),
      ], { fill: WC.panel, color: WC.teal }),
    ]})],
    borders: noBorder(),
  }));

  children.push(spacer(120));

  // Ders kutusu
  children.push(new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ children: [
        cell([
          txt(d.ders_kodu || "", { color: WC.txt, size: 24, bold: true, align: AlignmentType.CENTER }),
          txt("Öğrenme Çıktısı Karşılama Analiz Raporu", { color: WC.teal, size: 22, bold: true, align: AlignmentType.CENTER }),
          spacer(40),
          txt(`Rapor Tarihi: ${d.tarih || ""}   |   Öğrenci Sayısı: ${d.ogrenci || 0}`, { color: WC.txt2, size: 18, align: AlignmentType.CENTER }),
          txt(`Ders Dönemi Geçme Notu: ${fmt(d.gecme, 2)} / 100`, { color: WC.txt2, size: 18, align: AlignmentType.CENTER }),
        ], { fill: WC.card, color: WC.teal }),
      ]})
    ],
    borders: noBorder(),
  }));

  children.push(spacer(120));

  // KPI kutuları
  children.push(new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [new TableRow({ children: [
      kpiBlock("Geçme Notu", fmt(d.gecme, 2), WC.teal),
      kpiBlock("DÖPO", `%${fmt(d.dopo, 2)}`, WC.violet),
      kpiBlock("DŞPO", `%${fmt(d.dspo, 2)}`, WC.amber),
      kpiBlock("Öğrenci Sayısı", String(d.ogrenci || 0), WC.txt),
    ]})],
    borders: noBorder(),
  }));

  children.push(spacer(120));

  // ÖÇ özet
  const ocKeys = Object.keys(d.oc_karsilama || {});
  if (ocKeys.length) {
    children.push(new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({ children: [
          cell([txt("Öğrenme Çıktısı Karşılama Özeti", { color: WC.txt, size: 18, bold: true, align: AlignmentType.CENTER })],
            { fill: WC.panel, color: WC.teal }),
        ]}),
        new TableRow({ children: ocKeys.map(k => cell([txt(k, { color: WC.txt2, size: 16, align: AlignmentType.CENTER })], { fill: WC.panel, color: WC.border })) }),
        new TableRow({ children: ocKeys.map(k => {
          const v = d.oc_karsilama[k];
          return cell([txt(`%${fmt(v, 1)}`, { color: ocColor(v), size: 22, bold: true, align: AlignmentType.CENTER })], { fill: ocBg(v), color: ocColor(v) });
        }) }),
        new TableRow({ children: ocKeys.map(k => {
          const v = d.oc_karsilama[k];
          return cell([txt(ocLabel(v), { color: ocColor(v), size: 15, align: AlignmentType.CENTER })], { fill: WC.panel, color: WC.border });
        }) }),
      ],
      borders: noBorder(),
    }));
  }

  children.push(spacer(80));
  if (hoca) {
    children.push(txt(`Hazırlayan: ${hoca}  |  KMÜ Öğrenme Çıktısı Karşılama Analiz Sistemi`,
      { color: WC.teal, size: 17, bold: true, align: AlignmentType.CENTER }));
  } else {
    children.push(txt("KMÜ Öğrenme Çıktısı Karşılama Analiz Sistemi",
      { color: WC.txt2, size: 16, align: AlignmentType.CENTER }));
  }
  children.push(new Paragraph({ children: [new PageBreak()] }));

  /* ── SAYFA 2: ÖÇ TABLOSU ── */
  children.push(sectionHeading("1.  Öğrenme Çıktısı Karşılama Özeti", WC.teal, WC.panel));
  children.push(spacer(60));

  // Tablo başlığı
  children.push(new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ children: [
        cell([txt("ÖÇ",        { color: WC.txt, size: 17, bold: true })], { fill: WC.panel, color: WC.border, w: 800 }),
        cell([txt("Teorik Pay",{ color: WC.txt, size: 17, bold: true })], { fill: WC.panel, color: WC.border, w: 1200 }),
        cell([txt("Gerçekleşen",{color: WC.txt, size: 17, bold: true })], { fill: WC.panel, color: WC.border, w: 1400 }),
        cell([txt("Karşılama %",{color: WC.txt, size: 17, bold: true })], { fill: WC.panel, color: WC.border, w: 1400 }),
        cell([txt("Durum",     { color: WC.txt, size: 17, bold: true })], { fill: WC.panel, color: WC.border, w: 1400 }),
        cell([txt("Açıklama",  { color: WC.txt, size: 17, bold: true })], { fill: WC.panel, color: WC.border }),
      ]}),
      ...Object.keys(d.oc_teorik || {}).map((ocK, i) => {
        const t_ = d.oc_teorik[ocK] || 0;
        const g_ = (d.oc_gerceklesen || {})[ocK] || 0;
        const o_ = (d.oc_karsilama || {})[ocK] || 0;
        const desc = (d.oc_aciklama || {})[ocK] || "";
        const bg = i % 2 === 0 ? WC.card : WC.panel;
        return new TableRow({ children: [
          cell([txt(ocK, { color: ocColor(o_), size: 17, bold: true })], { fill: bg, color: WC.border, w: 800 }),
          cell([txt(fmt(t_, 2), { color: WC.txt, size: 17 })], { fill: bg, color: WC.border, w: 1200 }),
          cell([txt(fmt(g_, 2), { color: WC.txt, size: 17 })], { fill: bg, color: WC.border, w: 1400 }),
          cell([txt(`%${fmt(o_, 1)}`, { color: ocColor(o_), size: 17, bold: true })], { fill: ocBg(o_), color: ocColor(o_), w: 1400 }),
          cell([txt(ocLabel(o_), { color: ocColor(o_), size: 17, bold: true })], { fill: ocBg(o_), color: ocColor(o_), w: 1400 }),
          cell([txt(desc.slice(0, 80), { color: WC.txt2, size: 16 })], { fill: bg, color: WC.border }),
        ]});
      }),
    ],
    borders: noBorder(),
  }));

  children.push(spacer(80));
  children.push(txt("* Karşılama % = Gerçekleşen Puan / Teorik Pay × 100", { color: WC.txt2, size: 15 }));
  children.push(spacer(80));

  // DÖPO / DŞPO
  children.push(sectionHeading("2.  Program Çıktısı Karşılama Oranları", WC.violet, WC.panel));
  children.push(spacer(60));
  children.push(new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [new TableRow({ children: [
      kpiBlock("DÖPO (Teorik Potansiyel)", `%${fmt(d.dopo, 2)}`, WC.violet),
      kpiBlock("DŞPO (Gerçekleşen)",       `%${fmt(d.dspo, 2)}`, WC.amber),
    ]})],
    borders: noBorder(),
  }));
  children.push(new Paragraph({ children: [new PageBreak()] }));

  /* ── SAYFA 3: ANALİZ METNİ ── */
  children.push(sectionHeading("3.  Genel Değerlendirme", WC.teal, WC.panel));
  children.push(spacer(60));
  children.push(paraBox(analiz.genel || "", { bg: WC.card, accentColor: WC.teal }));

  children.push(spacer(80));
  children.push(sectionHeading("4.  Öğrenme Çıktısı Analizi", WC.violet, WC.panel));
  children.push(spacer(60));
  children.push(paraBox(analiz.oc || "", { bg: WC.card, accentColor: WC.violet }));

  // DŞPO Değerlendirmesi
  if (analiz.dspoAciklama) {
    children.push(spacer(80));
    children.push(sectionHeading("DŞPO Değerlendirmesi", WC.amber, WC.panel));
    children.push(spacer(60));
    children.push(paraBox(analiz.dspoAciklama, { bg: WC.card, accentColor: WC.amber }));
  }

  // ÖÇ açıklamaları
  if (d.oc_aciklama && Object.keys(d.oc_aciklama).length) {
    children.push(spacer(80));
    children.push(sectionHeading("ÖÇ Açıklamaları", WC.violet, WC.panel));
    children.push(spacer(40));
    for (const [ocK, desc] of Object.entries(d.oc_aciklama)) {
      const o_ = (d.oc_karsilama || {})[ocK] || 0;
      children.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        columnWidths: [1200, 8160],
        rows: [new TableRow({ children: [
          cell([txt(`${ocK}`, { color: ocColor(o_), size: 17, bold: true }), txt(`%${fmt(o_, 1)}`, { color: ocColor(o_), size: 15 })], { fill: ocBg(o_), color: ocColor(o_), w: 1200 }),
          cell([txt(desc, { color: WC.txt2, size: 17 })], { fill: WC.card, color: WC.border, w: 8160 }),
        ]})],
        borders: noBorder(),
      }));
      children.push(spacer(30));
    }
  }

  children.push(spacer(80));
  children.push(sectionHeading("5.  Analiz Değerlendirme", WC.amber, WC.panel));
  children.push(spacer(60));
  for (const satir of (analiz.degerlendirme || "").split("\n")) {
    const s = satir.trim();
    if (!s) { children.push(spacer(30)); continue; }
    children.push(paraBox(s, { bg: WC.card, accentColor: WC.amber }));
    children.push(spacer(30));
  }

  children.push(new Paragraph({ children: [new PageBreak()] }));

  /* ── SAYFA 4: GELECEK YIL PLANI ── */
  children.push(sectionHeading("6.  Gelecek Yıl İçin Öneriler ve Eylem Planı", WC.green, WC.panel));
  children.push(spacer(60));
  for (const satir of (analiz.plan || "").split("\n")) {
    const s = satir.trim();
    if (!s) { children.push(spacer(30)); continue; }
    const isBullet = /^\d+\./.test(s);
    children.push(paraBox(s, { bg: isBullet ? WC.panel : WC.card, accentColor: WC.green }));
    children.push(spacer(30));
  }
  children.push(new Paragraph({ children: [new PageBreak()] }));

  /* ── SAYFA 5+: GRAFİKLER ── */
  children.push(sectionHeading("7.  Grafikler ve Analiz", WC.teal, WC.panel));
  children.push(spacer(60));

  for (let i = 0; i < ALL_CHARTS.length; i++) {
    const { key, title } = ALL_CHARTS[i];
    const canvas = (typeof chartCanvases !== "undefined") ? chartCanvases[key] : null;

    children.push(new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [new TableRow({ children: [
        cell([txt(`Grafik ${i + 1}.  ${title}`, { color: WC.teal, size: 19, bold: true })], { fill: WC.panel, color: WC.teal }),
      ]})],
      borders: noBorder(),
    }));
    children.push(spacer(30));

    if (canvas && canvas.width > 0) {
      const b64 = await canvasToBase64(canvas);
      const pxW = Math.min(canvas.width, 1400);
      const pxH = Math.round(canvas.height * (pxW / canvas.width));
      const EMU = 9144; // 1px ≈ 9144 EMU (96dpi)
      children.push(new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new ImageRun({
          data: Uint8Array.from(atob(b64), c => c.charCodeAt(0)),
          transformation: { width: Math.round(pxW * 0.6), height: Math.round(pxH * 0.6) },
          type: "jpg",
        })],
      }));
    } else {
      children.push(txt("Bu grafik için veri bulunamadı.", { color: WC.txt2, size: 17 }));
    }

    // Grafik yorum kutusu
    const yorumText = (typeof currentYorumlar !== "undefined" && currentYorumlar) ? currentYorumlar[key] : "";
    if (yorumText) {
      children.push(spacer(30));
      children.push(paraBox(yorumText, { bg: WC.card, accentColor: WC.teal }));
    }
    children.push(spacer(100));
  }

  /* ── PÇ TABLOSU ── */
  if (d.pc_aciklama && Object.keys(d.pc_aciklama).length) {
    children.push(new Paragraph({ children: [new PageBreak()] }));
    children.push(sectionHeading("8.  Program Çıktıları Tablosu", WC.teal, WC.panel));
    children.push(spacer(60));
    children.push(new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({ children: [
          cell([txt("PÇ", { color: WC.txt, size: 17, bold: true })], { fill: WC.panel, color: WC.border, w: 800 }),
          cell([txt("Açıklama", { color: WC.txt, size: 17, bold: true })], { fill: WC.panel, color: WC.border }),
          cell([txt("Ağırlık", { color: WC.txt, size: 17, bold: true })], { fill: WC.panel, color: WC.border, w: 1000 }),
        ]}),
        ...Object.entries(d.pc_aciklama).map(([pcK, desc], i) => {
          const avg = (d.pc_ortalama || {})[pcK] || 0;
          const fc = avg >= 4 ? WC.violet : avg >= 3 ? WC.teal : WC.amber;
          const bg = i % 2 === 0 ? WC.card : WC.panel;
          return new TableRow({ children: [
            cell([txt(pcK, { color: fc, size: 17, bold: true })], { fill: bg, color: WC.border, w: 800 }),
            cell([txt(desc.slice(0, 120), { color: WC.txt2, size: 16 })], { fill: bg, color: WC.border }),
            cell([txt(avg > 0 ? `${fmt(avg, 1)}/5` : "—", { color: fc, size: 17, bold: true })], { fill: bg, color: WC.border, w: 1000 }),
          ]});
        }),
      ],
      borders: noBorder(),
    }));
  }

  const doc = new Document({
    sections: [{
      properties: {
        page: {
          margin: { top: 720, bottom: 720, left: 900, right: 900 },
        },
      },
      children,
    }],
    background: { color: WC.bg },
  });

  const blob = await Packer.toBlob(doc);
  const ts = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 12);
  saveAs(blob, `KMU_Rapor_${ts}.docx`);
}
