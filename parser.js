/* ═══════════════════════════════════════════════════════════════════════
   PDF PARSE MOTORU — kmu_core.py'deki parse_pdf() fonksiyonunun JS çevirisi
   Tüm regex'ler ve mantık birebir korunmuştur.
   ═══════════════════════════════════════════════════════════════════════ */

pdfjsLib.GlobalWorkerOptions.workerSrc =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

/** Türkçe ondalık (virgüllü) → float. Python'daki f() fonksiyonunun karşılığı. */
function f(s) {
  try {
    const v = parseFloat(String(s).replace(",", ".").trim());
    return isNaN(v) ? 0.0 : v;
  } catch (e) {
    return 0.0;
  }
}

/**
 * PDF dosyasından hem düz metin hem de T8/T9 matris koordinat verisi çıkarır.
 * Döndürür: { text: string, pcCoordData: { pc_ortalama, pc_karsilama } }
 *
 * T8 matrisindeki boş sütunları doğru tespit edebilmek için her kelimenin
 * X koordinatı, PÇ başlık satırındaki PÇ isimlerinin X koordinatıyla
 * eşleştirilir. Bu sayede "Ortalama" satırındaki değerler sırayla PÇ'lere
 * atanmak yerine doğru sütuna (PÇ numarasına) bağlanır.
 */
async function extractPdfText(arrayBuffer) {
  let pdf;
  try {
    pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  } catch (e) {
    throw new Error("PDF dosyası açılamadı (" + e.message + "). Dosyanın bozuk olmadığından emin olun.");
  }

  let fullText = "";
  // T8/T9 koordinat bazlı parse için tüm item'ları topla
  const allItems = []; // { text, x, y, x1, page }

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();

    let lastY = null;
    let lastEndX = null;
    let line = "";
    const lines = [];

    for (const item of content.items) {
      const x = item.transform[4];
      const y = item.transform[5];
      const itemWidth = item.width || 0;
      const fontHeight = Math.abs(item.transform[3]) || 10;

      // Koordinatlı veri için kaydet
      allItems.push({ text: item.str, x, y, x1: x + itemWidth, page: i });

      if (lastY !== null && Math.abs(y - lastY) > fontHeight * 0.4) {
        lines.push(line);
        line = "";
        lastEndX = null;
      }

      if (line) {
        const gap = lastEndX === null ? 0 : x - lastEndX;
        const threshold = fontHeight * 0.18;
        if (gap > threshold) line += " ";
      }
      line += item.str;
      lastY = y;
      lastEndX = x + itemWidth;
    }
    if (line) lines.push(line);
    fullText += lines.join("\n") + "\n";
  }

  // T8 matrisini koordinat bazlı parse et
  const pcCoordData = parseT8WithCoords(allItems);

  return { text: fullText, pcCoordData };
}

/**
 * T8 ÖÇ-PÇ matrisini koordinat bazlı parse eder.
 * Her değerin X koordinatını PÇ başlık satırındaki PÇ isimlerinin X
 * koordinatıyla eşleştirerek boş sütunları doğru atlıyoruz.
 *
 * PDF.js'te Y koordinatı yukarıya gidildikçe BÜYÜR (ekranın tersine).
 * T8 başlık satırı (PÇ1-PÇ20) en yüksek Y'dedir; içerik satırları daha
 * küçük Y değerindedir. T9 başlık satırı T8'den daha küçük Y'dedir.
 */
function parseT8WithCoords(allItems) {
  const pc_ortalama = {};
  const pc_karsilama = {};

  // Y koordinatına göre satırlara grupla (3px tolerans)
  const rowMap = {};
  for (const item of allItems) {
    if (!item.text.trim()) continue;
    const yKey = Math.round(item.y / 3) * 3;
    if (!rowMap[yKey]) rowMap[yKey] = [];
    rowMap[yKey].push(item);
  }

  // Tüm Y değerlerini büyükten küçüğe sırala (PDF.js'te yukarı = büyük Y)
  const sortedYs = Object.keys(rowMap).map(Number).sort((a, b) => b - a);

  // PÇ başlık satırlarını bul: "PÇ\d+" pattern'ine uyan en az 15 item içeren satırlar
  // T8 ilk başlık, T9 ikinci başlık olacak
  const pcHeaderYs = [];
  for (const y of sortedYs) {
    const row = rowMap[y];
    const pcItems = row.filter(it => /^PÇ\d+$/.test(it.text));
    if (pcItems.length >= 15) {
      pcHeaderYs.push({ y, pcItems });
    }
  }

  if (pcHeaderYs.length === 0) return { pc_ortalama, pc_karsilama };

  // T8: İlk (en yüksek Y'li) PÇ başlık satırı
  const t8Header = pcHeaderYs[0];
  // T9: İkinci PÇ başlık satırı (varsa)
  const t9Header = pcHeaderYs.length > 1 ? pcHeaderYs[1] : null;

  // T8 PÇ X haritası
  const pcXMap = {};
  for (const it of t8Header.pcItems) {
    const no = parseInt(it.text.replace("PÇ", ""));
    pcXMap[no] = (it.x + (it.x1 || it.x + 20)) / 2;
  }

  // T8 içeriği: t8Header.y'den t9Header.y'ye kadar (T9 başlığından büyük Y)
  const t8EndY = t9Header ? t9Header.y : t8Header.y - 200;

  // X koordinatına göre en yakın PÇ numarasını bul
  function findPc(x, tol = 22) {
    let best = null, bestDist = 9999;
    for (const [no, cx] of Object.entries(pcXMap)) {
      const dist = Math.abs(x - Number(cx));
      if (dist < bestDist) { bestDist = dist; best = parseInt(no); }
    }
    return bestDist <= tol ? best : null;
  }

  // T8 bölgesindeki satırları işle
  let foundOrtalama = false;
  let foundKarsilama = false;

  for (const y of sortedYs) {
    // T8 aralığı: t8Header.y'den büyük Y'ler T8 öncesinde (yukarıda), T9'dan küçük Y'ler T8 içinde
    if (y >= t8Header.y) continue;  // T8 başlığının üstü
    if (y <= t8EndY) continue;      // T9 başlığının altı

    const row = rowMap[y];
    const texts = row.map(it => it.text);

    // "Ortalama" satırı
    if (!foundOrtalama && texts.some(t => t === "Ortalama")) {
      foundOrtalama = true;
      for (const it of row) {
        if (it.text === "Ortalama") continue;
        const val = f(it.text);
        if (val >= 1 && val <= 5) { // 1-5 ölçeği
          const cx = (it.x + (it.x1 || it.x + 15)) / 2;
          const pc = findPc(cx);
          if (pc) pc_ortalama[`PÇ${pc}`] = val;
        }
      }
    }

    // "Dersin ÖÇ-PÇ Karşılama %" satırı — sayısal yüzde değerleri bu satırda
    const rowStr = texts.join(" ");
    if (!foundKarsilama && foundOrtalama &&
        (rowStr.includes("Karşılama") || rowStr.includes("Karsılama"))) {
      foundKarsilama = true;
      for (const it of row) {
        const val = f(it.text);
        if (val > 0 && val < 100 && /^[\d,]+$/.test(it.text) && it.text.includes(",")) {
          const cx = (it.x + (it.x1 || it.x + 20)) / 2;
          const pc = findPc(cx);
          if (pc) pc_karsilama[`PÇ${pc}`] = val;
        }
      }
    }
  }

  return { pc_ortalama, pc_karsilama };
}

/**
 * parse_pdf(path) Python fonksiyonunun birebir JS karşılığı.
 * text: PDF'den çıkarılan tam metin.
 * Döndürür: orijinal Python sözlüğüyle aynı yapıda bir obje.
 */
function parsePdfText(input) {
  // extractPdfText artık { text, pcCoordData } nesnesi döndürüyor
  // Geriye dönük uyumluluk için düz string de kabul ediyoruz
  const text = (typeof input === "string") ? input : input.text;
  const pcCoordData = (typeof input === "object" && input.pcCoordData) ? input.pcCoordData : null;
  const d = {};

  // ── Başlık bilgileri ──────────────────────────────────────────────────
  let m = text.match(/(Karamanoğlu[\s\S]*?Üniversitesi)/);
  d.universite = m ? m[1].trim() : "KMÜ";

  m = text.match(/(SAĞLIK[\s\S]*?YÜKSEKOKULU|MÜHENDİSLİK[\s\S]*?FAKÜLTESİ|[A-ZÇĞİÖŞÜ ]{6,}YÜKSEKOKULU)/);
  d.fakulte = m ? m[1].trim() : "";

  m = text.match(/(İLK VE ACİL YARDIM|[A-ZÇĞİÖŞÜ ]{5,}BÖLÜMÜ?|[A-ZÇĞİÖŞÜ ]{5,}PROGRAMI?)/);
  d.bolum = m ? m[1].trim() : "";

  m = text.match(/(\d{7}[\s\S]*?)\n/);
  d.ders_kodu = m ? m[1].trim() : "";

  m = text.match(/(\d+)\s+Adet Öğrenci/);
  d.ogrenci = m ? parseInt(m[1], 10) : 0;

  m = text.match(/(\d{2}\.\d{2}\.\d{4})/);
  d.tarih = m ? m[1] : new Date().toLocaleDateString("tr-TR");

  // ── Sınav katkı oranları ──────────────────────────────────────────────
  d.katki = {};
  {
    const re = /(Ödev|Ara Sınav|Yarıyıl Sonu Sınavı)\(%(\d+)\)/g;
    let mm;
    while ((mm = re.exec(text)) !== null) {
      d.katki[mm[1]] = parseInt(mm[2], 10);
    }
  }

  // ── Ham puanlar ──────────────────────────────────────────────────────
  d.ham = {};
  m = text.match(/Ödev Notu Sonrası\s+([\d,]+)/);
  if (m) d.ham["Ödev"] = f(m[1]);

  m = text.match(/Ara Sınav Notu Sonrası\s+[\d,]+\s+[\d,]+\s+[\d,]+\s+[\d,]+\s+([\d,]+)/);
  if (m) {
    d.ham["Ara Sınav"] = f(m[1]);
  } else {
    m = text.match(/Ara Sınav Notu Sonrası[\s\S]*?([\d,]+)\s*$/m);
    if (m) d.ham["Ara Sınav"] = f(m[1]);
  }

  m = text.match(/Yarıyıl Sonu Sınavı Notu Sonrası\s+[\d,]+\s+[\d,]+\s+[\d,]+\s+[\d,]+\s+([\d,]+)/);
  if (m) {
    d.ham["Yarıyıl Sonu Sınavı"] = f(m[1]);
  } else {
    m = text.match(/Yarıyıl Sonu Sınavı Notu Sonrası[\s\S]*?([\d,]+)\s*$/m);
    if (m) d.ham["Yarıyıl Sonu Sınavı"] = f(m[1]);
  }

  // ── Geçme notu ───────────────────────────────────────────────────────
  m = text.match(/Geçme Notu:\s*([\d,]+)/);
  d.gecme = m ? f(m[1]) : 0.0;

  // ── DÖPO / DŞPO ──────────────────────────────────────────────────────
  m = text.match(/%\s*([\d,]+)\s*\(DÖPO\)/);
  d.dopo = m ? f(m[1]) : 0.0;
  m = text.match(/%\s*([\d,]+)\s*\(DŞPO\)/);
  d.dspo = m ? f(m[1]) : 0.0;

  // ── T4: Teorik ÖÇ payları (Dinamik ve "Toplam" Ayrıştırmalı) ───────────
  // Satırda "Geçme Notu: [Sayı] 100"den sonra gelen TÜM sayıları yakalar;
  // ÖÇ sayısı derse göre değişken olduğundan sabit sayıda grup varsaymıyoruz.
  // Python'daki parse_pdf() ile birebir aynı mantık.
  d.oc_teorik = {};
  d.toplam_teorik = 0;
  m = text.match(/Geçme Notu:\s*[\d,]+\s+100\s+([\s\S]*)/);
  if (m) {
    const restOfText = m[1];
    // Sadece ilk satırı al (bir sonraki bölüm başlığına kadar olan kısım)
    const firstLine = restOfText.split("\n")[0];
    const valsRaw = firstLine.trim().split(/\s+/).filter(v => /^[\d,]+$/.test(v));
    const vals = valsRaw.map(f);
    if (vals.length > 0) {
      d.toplam_teorik = vals[vals.length - 1];
      const ocVals = vals.slice(0, -1);
      ocVals.forEach((val, i) => {
        if (val > 0) d.oc_teorik[`ÖÇ${i + 1}`] = val;
      });
    }
  }

  // ── T5: Gerçekleşen ÖÇ payları (Dinamik ve "Toplam" Ayrıştırmalı) ──────
  // Satırda "Karşılama %"den sonra gelen TÜM sayıları yakalar.
  d.oc_gerceklesen = {};
  d.toplam_gerceklesen = 0;
  m = text.match(/Öğrenci Geçme Notu Sonrası ÖÇ Karşılama\s*%\s*([\s\S]*)/);
  if (m) {
    const restOfText = m[1];
    const firstLine = restOfText.split("\n")[0];
    const valsRaw = firstLine.trim().split(/\s+/).filter(v => /^[\d,]+$/.test(v));
    const vals = valsRaw.map(f);
    if (vals.length > 0) {
      d.toplam_gerceklesen = vals[vals.length - 1];
      const ocVals = vals.slice(0, -1);
      ocVals.forEach((val, i) => {
        if (val > 0) d.oc_gerceklesen[`ÖÇ${i + 1}`] = val;
      });
    }
  }

  // ── ÖÇ karşılama oranı = gerçekleşen / teorik × 100 ─────────────────
  d.oc_karsilama = {};
  for (const oc in d.oc_teorik) {
    const teorik = d.oc_teorik[oc] || 0;
    const gercek = d.oc_gerceklesen[oc] || 0;
    d.oc_karsilama[oc] = teorik > 0 ? Math.round((gercek / teorik) * 100 * 100) / 100 : 0.0;
  }

  // ── Ara sınav T5 satırı ──────────────────────────────────────────────
  m = text.match(/^Ara Sınav\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)/m);
  if (m) {
    d.ara_oc = {};
    for (let i = 0; i < 6; i++) d.ara_oc[`ÖÇ${i + 1}`] = f(m[i + 1]);
  } else {
    m = text.match(/^Ara Sınav\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s*$/m);
    d.ara_oc = {};
    if (m) for (let i = 0; i < 4; i++) d.ara_oc[`ÖÇ${i + 1}`] = f(m[i + 1]);
  }

  m = text.match(/^Yarıyıl Sonu Sınavı\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)/m);
  if (m) {
    d.final_oc = {};
    for (let i = 0; i < 6; i++) d.final_oc[`ÖÇ${i + 1}`] = f(m[i + 1]);
  } else {
    m = text.match(/^Yarıyıl Sonu Sınavı\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s*$/m);
    d.final_oc = {};
    if (m) for (let i = 0; i < 4; i++) d.final_oc[`ÖÇ${i + 1}`] = f(m[i + 1]);
  }

  m = text.match(/^Ödev\s+([\d,]+)\s*$/m);
  d.odev_oc = m ? { "ÖÇ5": f(m[1]) } : {};

  // ── T8 PÇ ortalamaları — KOORDİNAT BAZLI ────────────────────────────
  // PDF.js'ten gelen koordinat verisi varsa kullan: her değerin X pozisyonu
  // PÇ başlık satırıyla eşleştirilerek boş sütunlar doğru atlanır.
  // Örnek: 20 PÇ sütunundan yalnızca PÇ1-9 ve PÇ14-16 dolu ise, diğerleri 0.
  d.pc_ortalama = {};
  d.pc_karsilama = {};
  for (let i = 1; i <= 20; i++) {
    d.pc_ortalama[`PÇ${i}`] = 0;
    d.pc_karsilama[`PÇ${i}`] = 0;
  }

  if (pcCoordData && Object.keys(pcCoordData.pc_ortalama).length > 0) {
    // Koordinat bazlı veriyi kullan (doğru PÇ eşleşmesi)
    Object.assign(d.pc_ortalama, pcCoordData.pc_ortalama);
    Object.assign(d.pc_karsilama, pcCoordData.pc_karsilama);
  } else {
    // Fallback: metin bazlı parse — son eleman Toplam olduğu için atılıyor
    m = text.match(/Ortalama\s+([\d,\s]+?)(?:Dersin ÖÇ-PÇ|$)/s);
    if (m) {
      const raw = m[1].trim();
      let vals = raw.split(/\s+/).filter(v => /^[\d,]+/.test(v)).map(f);
      vals = vals.slice(0, -1); // Son eleman Toplam — at
      for (let i = 0; i < vals.length && i < 20; i++) d.pc_ortalama[`PÇ${i + 1}`] = vals[i];
    }

    m = text.match(/Dersin ÖÇ-PÇ[\s\S]*?Karşılama %\s*([\d,\s]+?)\n[\s\S]*?%[\d,]+\s*\(DŞPO\)/);
    if (m) {
      const raw = m[1].trim();
      let vals = raw.split(/\s+/).filter(v => /^[\d,]+/.test(v)).map(f);
      vals = vals.slice(0, -1); // Son eleman %100 Toplam — at
      for (let i = 0; i < vals.length && i < 20; i++) d.pc_karsilama[`PÇ${i + 1}`] = vals[i];
    }
  }

  // ── Program çıktısı açıklamaları ─────────────────────────────────────
  d.pc_aciklama = {};
  {
    const re = /P\.Ç\.\s*(\d+)\s+([\s\S]+?)(?=P\.Ç\.|Dersin Öğrenme|$)/g;
    let mm;
    while ((mm = re.exec(text)) !== null) {
      const no = parseInt(mm[1], 10);
      const txt = mm[2].trim().split(/\s+/).join(" ");
      d.pc_aciklama[`PÇ${no}`] = txt;
    }
  }

  // ── Ders öğrenme çıktısı açıklamaları ────────────────────────────────
  d.oc_aciklama = {};
  {
    const re = /Ö\.Ç\.\s*(\d+)\s+([\s\S]+?)(?=Ö\.Ç\.|$)/g;
    let mm;
    while ((mm = re.exec(text)) !== null) {
      const no = parseInt(mm[1], 10);
      const txt = mm[2].trim().split(/\s+/).join(" ");
      d.oc_aciklama[`ÖÇ${no}`] = txt;
    }
  }

  // ── T9 şube karşılama ────────────────────────────────────────────────
  const t9vals = {};
  {
    const re = /(ÖÇ\d)\s+([\d,]+)\d*\s+ÖÇ\d/g;
    let mm;
    while ((mm = re.exec(text)) !== null) {
      t9vals[mm[1]] = f(mm[2]);
    }
  }
  d.oc_karsilama_sube = Object.keys(t9vals).length > 0 ? t9vals : { ...d.oc_karsilama };

  // ── Sağlık kontrolü: hiçbir temel veri çıkarılamadıysa işaretle ───────
  // (main.js bu bayrağı kullanarak kullanıcıya net bir uyarı gösterir,
  // sessizce boş bir sonuç ekranı göstermek yerine.)
  d._parseOk = !!(
    Object.keys(d.oc_teorik).length > 0 ||
    Object.keys(d.oc_karsilama).length > 0 ||
    d.gecme > 0 ||
    d.dopo > 0
  );

  return d;
}
