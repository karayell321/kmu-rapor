/* ═══════════════════════════════════════════════════════════════════════
   ANALİZ METİN ÜRETİCİ — Hoca birinci şahıs perspektifinden yazılmıştır.
   ═══════════════════════════════════════════════════════════════════════ */

function fmt(n, dec) { return Number(n).toFixed(dec); }

function maxKey(obj) {
  let bestK = null, bestV = -Infinity;
  for (const k in obj) { if (obj[k] > bestV) { bestV = obj[k]; bestK = k; } }
  return bestK;
}
function minKey(obj) {
  let bestK = null, bestV = Infinity;
  for (const k in obj) { if (obj[k] < bestV) { bestV = obj[k]; bestK = k; } }
  return bestK;
}
function objValues(obj) { return Object.values(obj); }
function objSum(obj) { return objValues(obj).reduce((a, b) => a + b, 0); }

/** analiz_uret(d) */
function analizUret(d) {
  const gecme = d.gecme || 0;
  const dopo = d.dopo || 0;
  const dspo = d.dspo || 0;
  const oc = d.oc_karsilama || {};
  const ogrenci = d.ogrenci || 0;

  const ocKeys = Object.keys(oc);
  const enYuksekOc = ocKeys.length ? maxKey(oc) : "—";
  const enDusukOc = ocKeys.length ? minKey(oc) : "—";
  const ortOc = ocKeys.length ? objSum(oc) / ocKeys.length : 0;

  const dopoDurum = dopo >= 80 ? "çok iyi düzeyde" :
                    dopo >= 60 ? "iyi düzeyde" :
                    dopo >= 40 ? "orta düzeyde" : "düşük düzeyde";
  const dspoDurum = dspo >= 80 ? "çok güçlü uyum düzeyinde" :
                    dspo >= 60 ? "iyi düzeyde uyumla" :
                    dspo >= 40 ? "orta düzeyde uyumla" : "zayıf uyum düzeyinde";

  const cokIyi = ocKeys.filter(k => oc[k] >= 80);
  const iyi    = ocKeys.filter(k => oc[k] >= 70 && oc[k] < 80);
  const orta   = ocKeys.filter(k => oc[k] >= 60 && oc[k] < 70);
  const dusuk  = ocKeys.filter(k => oc[k] < 60);

  const genel =
    `${d.ders_kodu || ""} dersini bu dönem ${ogrenci} öğrenci ile yürüttüm. ` +
    `Dönem sonu geçme notu ${fmt(gecme, 2)}/100 olarak gerçekleşti. ` +
    `DÖPO %${fmt(dopo, 2)} ile ${dopoDurum} kaldı; ` +
    `DŞPO ise %${fmt(dspo, 2)} ile ${dspoDurum} gerçekleşti. ` +
    `İki oran arasındaki ${fmt(Math.abs(dopo - dspo), 2)} puanlık fark, ` +
    `teorik müfredat uyumunun tamamının sınıf pratiğine yansımadığını göstermektedir.`;

  let ocText =
    `Karşılama oranı = Gerçekleşen / Teorik × 100 formülüyle hesapladım. ` +
    `Bu dönem en yüksek karşılama oranı ${enYuksekOc} çıktısında ` +
    `(%${fmt(oc[enYuksekOc] || 0, 1)}), en düşük ise ${enDusukOc} çıktısında ` +
    `(%${fmt(oc[enDusukOc] || 0, 1)}) olarak ölçüldü. Genel ortalama: %${fmt(ortOc, 1)}.\n\n`;
  if (cokIyi.length) ocText += `Çok İyi (≥%80): ${cokIyi.join(", ")}. `;
  if (iyi.length)    ocText += `İyi (%70–79): ${iyi.join(", ")}. `;
  if (orta.length)   ocText += `Orta (%60–69): ${orta.join(", ")}. `;
  if (dusuk.length)  ocText += `Düşük (<%60): ${dusuk.join(", ")}.`;

  return { genel, oc: ocText, degerlendirme: degerlendirme(d), plan: gelecekYilPlan(d), dspoAciklama: dspoAciklama(dspo) };
}

/** Analiz Değerlendirme — hoca birinci şahıs */
function degerlendirme(d) {
  const oc   = d.oc_karsilama || {};
  const dopo = d.dopo || 0;
  const dspo = d.dspo || 0;
  const gecme = d.gecme || 0;
  const ham  = d.ham || {};
  const ocKeys = Object.keys(oc);

  const cokIyi = ocKeys.filter(k => oc[k] >= 80);
  const iyi    = ocKeys.filter(k => oc[k] >= 70 && oc[k] < 80);
  const orta   = ocKeys.filter(k => oc[k] >= 60 && oc[k] < 70);
  const dusuk  = ocKeys.filter(k => oc[k] < 60);
  const satirlar = [];

  // Genel başarı
  if (gecme >= 80) {
    satirlar.push(`✅ Bu dönem genel başarı notunu ${fmt(gecme, 2)}/100 olarak gördüm. Öğrencilerin büyük çoğunluğunun öğretim hedeflerimi karşıladığını değerlendiriyorum.`);
  } else if (gecme >= 60) {
    satirlar.push(`🔶 Bu dönem genel başarı notunu ${fmt(gecme, 2)}/100 olarak gördüm. Başarının daha üst düzeye taşınması için uygulamalarımı gözden geçirmeyi planlıyorum.`);
  } else {
    satirlar.push(`❗ Bu dönem genel başarı notunu ${fmt(gecme, 2)}/100 olarak gördüm. Öğretim stratejimi ve ölçme-değerlendirme yöntemlerimi kapsamlı biçimde yeniden yapılandırmayı hedefliyorum.`);
  }

  // DÖPO
  let dopoYor;
  if (dopo >= 80) {
    dopoYor = `DÖPO %${fmt(dopo, 2)} ile çok iyi düzeyde gerçekleşti. Ders ile program çıktıları arasındaki teorik uyumun güçlü olduğunu gördüm.`;
  } else if (dopo >= 60) {
    dopoYor = `DÖPO %${fmt(dopo, 2)} olarak ölçüldü. Teorik uyumu yeterli buldum; bazı alanlarda daha fazla bütünleştirme yapabileceğimi fark ettim.`;
  } else if (dopo >= 40) {
    dopoYor = `DÖPO %${fmt(dopo, 2)} ile orta düzeyde kaldı. Ders–program çıktısı eşleştirmelerimi yeniden gözden geçirmeyi planlıyorum.`;
  } else {
    dopoYor = `DÖPO %${fmt(dopo, 2)} ile düşük düzeyde kaldı. Ders tasarımımı ve ÖÇ–PÇ ilişkilerimi kapsamlı biçimde yeniden yapılandırmayı hedefliyorum.`;
  }

  // DŞPO
  let dspoYor;
  if (dspo >= 80) {
    dspoYor = `DŞPO %${fmt(dspo, 2)} ile çok güçlü uyum düzeyinde gerçekleşti. Ders ile program çıktıları arasındaki pratiğe dönüşüm başarısını yüksek buluyorum.`;
  } else if (dspo >= 60) {
    dspoYor = `DŞPO %${fmt(dspo, 2)} olarak ölçüldü. Uyum düzeyini genel olarak yeterli buldum; önümüzdeki dönemde bazı program çıktılarında dengeyi daha da güçlendirmeyi hedefliyorum.`;
  } else if (dspo >= 40) {
    dspoYor = `DŞPO %${fmt(dspo, 2)} ile orta düzeyde uyum sağlayabildim. Ders içeriklerimi ve ÖÇ–PÇ ilişkilerimi önümüzdeki dönemde güçlendirmeyi planladım.`;
  } else {
    dspoYor = `DŞPO %${fmt(dspo, 2)} ile zayıf uyum düzeyinde kaldı. Ders içeriğimi, ÖÇ–PÇ eşleştirmelerimi ve ölçme-değerlendirme yöntemlerimi kökten yeniden düzenlemeyi kararlaştırdım.`;
  }

  const fark = Math.abs(dopo - dspo);
  const farkYor = fark > 15
    ? `Bu ${fmt(fark, 2)} puanlık yüksek fark, teorik planlamamın büyük bölümünün sınıf pratiğine dönüşemediğini ve önümüzdeki dönemde bu açığı kapatmam gerektiğini ortaya koydu.`
    : `${fmt(fark, 2)} puanlık bu fark, teorik planlamam ile sınıf pratiğim arasındaki tutarlılığın kabul edilebilir düzeyde olduğunu gösteriyor.`;

  satirlar.push(`\n📊 DÖPO: ${dopoYor}`);
  satirlar.push(`\n📊 DŞPO: ${dspoYor}`);
  satirlar.push(`\n🔍 DÖPO–DŞPO farkı: %${fmt(dopo, 2)} – %${fmt(dspo, 2)} = ${fmt(fark, 2)} puan. ${farkYor}`);

  if (cokIyi.length > 0) {
    satirlar.push(`\n✅ Güçlü Alanlarım: ${cokIyi.join(", ")} çıktılarında %80 ve üzerinde karşılama oranı yakaladım. Bu alanlardaki öğretim yaklaşımımın etkin olduğunu değerlendiriyorum.`);
  }
  if (iyi.length > 0) {
    satirlar.push(`\n🔵 İyi Düzeyde Kalan Alanlar: ${iyi.join(", ")} çıktılarını %70–79 aralığında karşılayabildim. Mevcut yaklaşımı korurken küçük iyileştirmeler yapmayı planlıyorum.`);
  }
  if (orta.length > 0) {
    satirlar.push(`\n🔶 Geliştirmem Gereken Alanlar: ${orta.join(", ")} çıktılarında %60–69 aralığında kaldım. Müfredat içeriğimi ve öğretim yöntemlerimi bu alanlara yönelik gözden geçirmeye karar verdim.`);
  }
  if (dusuk.length > 0) {
    satirlar.push(`\n❗ Öncelikli Müdahale Alanlarım: ${dusuk.join(", ")} çıktılarında %60'ın altına düştüm. Bu çıktılar için kapsamlı bir düzeltici eylem planı hazırladım.`);
  }
  if ((ham["Ödev"] || 0) === 0) {
    satirlar.push(`\n⚠️ Ödev Değerlendirmesi: Bu dönemde ödev puanlarını sisteme giremedim. Bu durumun toplam başarı hesaplamasını olumsuz etkilediğini fark ettim ve önümüzdeki dönemde zamanında girmeyi taahhüt ediyorum.`);
  }

  return satirlar.join("\n");
}

/** Gelecek Yıl Eylem Planı — hoca birinci şahıs */
function gelecekYilPlan(d) {
  const oc   = d.oc_karsilama || {};
  const dspo = d.dspo || 0;
  const dopo = d.dopo || 0;
  const ham  = d.ham || {};
  const ocKeys = Object.keys(oc);

  const dusuk = ocKeys.filter(k => oc[k] < 60);
  const orta  = ocKeys.filter(k => oc[k] >= 60 && oc[k] < 70);
  const iyi   = ocKeys.filter(k => oc[k] >= 70 && oc[k] < 80);
  const satirlar = [];

  satirlar.push("📌 Bir sonraki öğretim yılı için belirlediğim eylem maddeleri şunlardır:\n");

  let madde = 1;

  if (dusuk.length > 0) {
    satirlar.push(`${madde++}. ${dusuk.join(", ")} çıktılarında istenilen düzeyin altında kaldım. Bu alanlara yönelik ek ders materyali hazırladım; örnek olay çalışmaları ve uygulama etkinliklerini müfredatıma ekleyeceğim, ara değerlendirmeleri sıklaştıracağım.`);
  }
  if (orta.length > 0) {
    satirlar.push(`${madde++}. ${orta.join(", ")} çıktılarında orta düzeyde kaldım. Soru bankamı genişletmeyi, pekiştirici kısa sınavlar ve interaktif öğretim teknikleri (vaka tartışması, simülasyon vb.) uygulamayı hedefliyorum.`);
  }
  if (iyi.length > 0) {
    satirlar.push(`${madde++}. ${iyi.join(", ")} çıktılarında iyi düzeye ulaştım. Mevcut öğretim stratejimi korurken üst düzey düşünme becerilerini hedefleyen görevler ekleyeceğim.`);
  }

  if (dspo < 40) {
    satirlar.push(`${madde++}. DŞPO'nun %${fmt(dspo, 2)} ile zayıf uyum aralığında (%0–40) kalması beni dersin tüm yapısını yeniden gözden geçirmeye yöneltti. Ders içeriğimi, ÖÇ–PÇ eşleştirmelerimi ve ölçme-değerlendirme araçlarımı kökten yenileyeceğim.`);
  } else if (dspo < 60) {
    satirlar.push(`${madde++}. DŞPO'yu %${fmt(dspo, 2)} ile orta düzey uyum aralığında (%40–60) tutturabildim. Ders içeriklerimi ve ÖÇ–PÇ ilişkilerimi güçlendirmeyi, ölçme araçlarımı yeniden yapılandırmayı planlıyorum.`);
  } else if (dspo < 80) {
    satirlar.push(`${madde++}. DŞPO %${fmt(dspo, 2)} ile iyi düzey uyum aralığında (%60–80) gerçekleşti. Bazı program çıktılarındaki dengeyi daha da güçlendirmeyi ve küçük iyileştirmeler yapmayı hedefliyorum.`);
  }

  const fark = dopo - dspo;
  if (fark > 15) {
    satirlar.push(`${madde++}. DÖPO ile DŞPO arasındaki %${fmt(fark, 2)} puanlık yüksek fark dikkatimi çekti. Ölçme-değerlendirme araçlarımın kapsam geçerliğini inceleyeceğim; sınav sorularımı öğrenme çıktılarımla daha tutarlı hale getireceğim.`);
  }

  if ((ham["Ödev"] || 0) === 0) {
    satirlar.push(`${madde++}. Ödev değerlendirmesini bu dönemde sisteme giremedim. Bir sonraki dönemde dönem başında takvimimi planlayarak bu eksikliği gidereceğim.`);
  }

  if (satirlar.length === 1) {
    satirlar.push(`${madde++}. Tüm öğrenme çıktılarımda hedef eşiği karşıladım. Mevcut öğretim yaklaşımımı ve değerlendirme yöntemlerimi sürdüreceğim; bu dönemde işe yarayan uygulamalarımı meslektaşlarımla paylaşmayı planlıyorum.`);
  }

  satirlar.push(`\n🗓️ Bu eylem planını bir sonraki dönem başındaki ders tanıtım toplantısında gözden geçireceğim ve bölüm koordinatörümle paylaşacağım.`);

  return satirlar.join("\n");
}

function dspoAciklama(dspo) {
  if (dspo < 40) return (
    "🔴 %0–%40: Bu dönem zayıf uyum tespit ettim. Program çıktıları ile ders öğrenme çıktıları arasındaki ilişkinin yetersiz kaldığını gördüm. " +
    "Gelecek yıl ders içeriğimi, ÖÇ–PÇ eşleştirmelerimi ve ölçme-değerlendirme yöntemlerimi kökten yeniden düzenleyeceğim."
  );
  if (dspo < 60) return (
    "🟡 %40–%60: Bu dönem orta düzey uyum sağlayabildim. Program çıktılarıyla uyumu geliştirmem gerektiğini değerlendiriyorum. " +
    "Gelecek yıl ders içeriklerimi ve ÖÇ–PÇ ilişkilerimi güçlendirecek, ölçme araçlarımı yeniden yapılandıracağım."
  );
  if (dspo < 80) return (
    "🟢 %60–%80: Bu dönem iyi düzeyde uyum sağladım. Mevcut yapının genel olarak yeterli olduğunu gördüm. " +
    "Gelecek yıl bazı program çıktılarında dengeyi daha da güçlendirmeyi ve küçük iyileştirmeler yapmayı planlıyorum."
  );
  return (
    "🔵 %80 ve üzeri: Bu dönem çok güçlü uyum sağladım. Ders ile program çıktıları arasında yüksek düzeyde uyum bulunduğunu memnuniyetle gördüm. " +
    "Mevcut yapıyı koruyacağım; gelecek yıl için izleme ve küçük güncellemeler planladım."
  );
}


function grafikYorumUret(d) {
  const oc     = d.oc_karsilama || {};
  const teorik = d.oc_teorik    || {};
  const gercek = d.oc_gerceklesen || {};
  const ham    = d.ham    || {};
  const katki  = d.katki  || {};
  const dopo   = d.dopo   || 0;
  const dspo   = d.dspo   || 0;

  const ocKeys    = Object.keys(oc);
  const teorikKeys = Object.keys(teorik);

  // ÖÇ bar yorumu
  let ocBarYorum;
  if (ocKeys.length) {
    const enIyi = maxKey(oc);
    const enKotu = minKey(oc);
    const cokIyiSay = ocKeys.filter(k => oc[k] >= 80).length;
    const iyiSay    = ocKeys.filter(k => oc[k] >= 70 && oc[k] < 80).length;
    const ortaSay   = ocKeys.filter(k => oc[k] >= 60 && oc[k] < 70).length;
    const dusukSay  = ocKeys.filter(k => oc[k] < 60).length;
    ocBarYorum =
      `Bu dönem en yüksek karşılama oranını ${enIyi} çıktısında (%${fmt(oc[enIyi], 1)}) elde ettim; ` +
      `en düşük oran ise ${enKotu} çıktısında (%${fmt(oc[enKotu], 1)}) gerçekleşti. ` +
      `${ocKeys.length} öğrenme çıktısının ${cokIyiSay} adedini çok iyi (≥%80), ` +
      `${iyiSay} adedini iyi (%70–79), ${ortaSay} adedini orta (%60–69) ve ` +
      `${dusukSay} adedini düşük (<%60) düzeyde tamamladım.` +
      (dusukSay === 0 && ortaSay === 0
        ? " Tüm çıktılarda hedef eşiğimi karşıladım."
        : " Orta ve düşük kategoride kalan çıktılar için gelecek yıl önlem almayı planlıyorum.");
  } else {
    ocBarYorum = "Öğrenme çıktısı verisi bulunamadı.";
  }

  // Teorik vs gerçekleşen yorumu
  let tgYorum;
  if (teorikKeys.length && Object.keys(gercek).length) {
    const kayiplar = {};
    for (const o of teorikKeys) kayiplar[o] = teorik[o] - (gercek[o] || 0);
    const enCokKayip = maxKey(kayiplar);
    const toplamKayip = objSum(kayiplar);
    tgYorum =
      `Toplam ${fmt(objSum(teorik), 2)} puanlık teorik potansiyelden ` +
      `${fmt(objSum(gercek), 2)} puan gerçekleşti; ` +
      `${fmt(toplamKayip, 2)} puanlık kayıp oluştu. ` +
      `En yüksek kayıp ${enCokKayip} çıktısında (${fmt(kayiplar[enCokKayip], 2)} puan) oldu. ` +
      `Bu çıktıya ilişkin konularda öğrencilerimin daha fazla desteğe ihtiyaç duyduğunu gözlemledim; ` +
      `önümüzdeki dönemde bu alana odaklanacağım.`;
  } else {
    tgYorum = "Teorik/gerçekleşen karşılaştırma verisi bulunamadı.";
  }

  // Radar yorumu
  let radarYorum;
  if (ocKeys.length) {
    const hedefAlti = ocKeys.filter(k => oc[k] < 80).map(k => `${k} (%${fmt(oc[k], 1)})`);
    radarYorum =
      `Bu grafik, öğrenme çıktılarımın %80 hedef eşiğine göre dağılımını göstermektedir. ` +
      (hedefAlti.length === 0
        ? "Tüm çıktılarımda %80 hedefini aştım; bu dönemki performans dağılımından memnunum."
        : `Hedef eşiğimin altında kalan çıktılarım: ${hedefAlti.join(", ")}. ` +
          `Bu alanlara yönelik müfredat çalışmalarımı güçlendirmeyi planlıyorum.`);
  } else {
    radarYorum = "Radar grafiği verisi bulunamadı.";
  }

  // DÖPO / DŞPO yorumu — 4 aralıklı DŞPO değerlendirmesi
  const dodspoFark = dopo - dspo;
  let dspoBolum;
  if (dspo >= 80) {
    dspoBolum = "DŞPO'nun bu düzeyde gerçekleşmesinden memnunum; ders ile program çıktıları arasındaki pratik uyumun çok güçlü olduğunu gördüm.";
  } else if (dspo >= 60) {
    dspoBolum = "DŞPO'nun bu aralıkta kalması genel olarak iyi bir uyum sağladığımı gösteriyor. Gelecek dönemde bazı program çıktılarındaki dengeyi daha da güçlendireceğim.";
  } else if (dspo >= 40) {
    dspoBolum = "DŞPO'nun orta düzey uyum aralığında kalması beni ders içeriklerimi ve ÖÇ–PÇ ilişkilerimi gözden geçirmeye yöneltti; ölçme araçlarımı önümüzdeki dönemde yeniden yapılandıracağım.";
  } else {
    dspoBolum = "DŞPO'nun bu kadar düşük çıkması ciddi bir uyarı niteliğinde. Ders içeriğimi, ÖÇ–PÇ eşleştirmelerimi ve tüm ölçme-değerlendirme yaklaşımımı yeniden yapılandıracağım.";
  }
  const dopoYorum =
    `Bu dönemde DÖPO %${fmt(dopo, 2)}, DŞPO ise %${fmt(dspo, 2)} olarak gerçekleşti. ` +
    `Aralarındaki ${fmt(dodspoFark, 2)} puanlık fark, teorik planlamamın bir bölümünün sınıf pratiğine ` +
    `dönüşemediğini ortaya koydu. ${dspoBolum}`;

  // PÇ ağırlık yorumu
  const pcOrt = d.pc_ortalama || {};
  const aktifPc = {};
  for (const k in pcOrt) if (pcOrt[k] > 0) aktifPc[k] = pcOrt[k];
  let pcBarYorum;
  if (Object.keys(aktifPc).length) {
    const enYuksekPc = maxKey(aktifPc);
    const enDusukPc  = minKey(aktifPc);
    const guclu3 = Object.values(aktifPc).filter(v => v >= 3).length;
    pcBarYorum =
      `Program çıktılarıyla ders öğrenme çıktılarım arasındaki ağırlık matrisini incelediğimde, ` +
      `en yüksek ilişkiyi ${enYuksekPc} (${fmt(aktifPc[enYuksekPc], 1)}/5) üzerinden kurduğumu, ` +
      `en düşük ilişkinin ise ${enDusukPc} (${fmt(aktifPc[enDusukPc], 1)}/5) düzeyinde kaldığını gördüm. ` +
      `3 ve üzeri ağırlık taşıyan ${guclu3} program çıktısını bu ders aracılığıyla güçlü biçimde desteklediğimi değerlendiriyorum.`;
  } else {
    pcBarYorum = "Program çıktısı ağırlık verisi bulunamadı.";
  }

  // PÇ çizgi yorumu
  const pcKar = d.pc_karsilama || {};
  const aktifKar = {};
  for (const k in pcKar) if (pcKar[k] > 0) aktifKar[k] = pcKar[k];
  let pcLineYorum;
  if (Object.keys(aktifKar).length) {
    const vals = Object.values(aktifKar);
    pcLineYorum =
      `Şube bazlı program çıktısı karşılama dağılımını incelediğimde, ` +
      `en yüksek katkının %${fmt(Math.max(...vals), 1)}, ` +
      `en düşük katkının ise %${fmt(Math.min(...vals), 1)} düzeyinde olduğunu gördüm. ` +
      `Düşük katkılı program çıktılarına yönelik öğretim stratejilerimi önümüzdeki dönemde yenileyeceğim ` +
      `ve ölçme-değerlendirme etkinliklerimi çeşitlendireceğim.`;
  } else {
    pcLineYorum = "PÇ karşılama verisi bulunamadı.";
  }

  // ÖÇ × PÇ matris yorumu
  let ocPcYorum;
  if (Object.keys(aktifPc).length && ocKeys.length) {
    const enGucluPc = maxKey(aktifPc);
    ocPcYorum =
      `Bu matris, öğrenme çıktılarımın program çıktılarına ağırlıklı katkısını gösteriyor. ` +
      `En yüksek ağırlıklı ilişkiyi ${enGucluPc} (${fmt(aktifPc[enGucluPc], 1)}/5) üzerinden kurduğumu gördüm. ` +
      `Kırmızı hücreler hem ağırlığın hem karşılama oranının düşük olduğu, özellikle dikkat etmem gereken alanları; ` +
      `yeşil hücreler ise güçlü katkı sağladığım program çıktılarını göstermektedir.`;
  } else {
    ocPcYorum = "ÖÇ-PÇ matris verisi bulunamadı.";
  }

  // PÇ ağırlıklı karşılama bar yorumu
  let pcKarBarYorum;
  if (Object.keys(aktifPc).length && ocKeys.length) {
    pcKarBarYorum =
      `Her program çıktısı için ilişkili öğrenme çıktılarımın ağırlıklı ortalamasını hesapladım. ` +
      `Yüksek ağırlık taşıyan ama karşılama oranı düşük kalan program çıktılarım, ` +
      `önümüzdeki dönemde öğretim etkinliklerimi güçlendirmem gereken alanları işaret ediyor.`;
  } else {
    pcKarBarYorum = "PÇ ağırlıklı karşılama verisi bulunamadı.";
  }

  // Isı haritası yorumu
  let heatmapYorum;
  if (ocKeys.length && teorikKeys.length && Object.keys(gercek).length) {
    const vals = Object.values(oc);
    heatmapYorum =
      `Bu harita; teorik pay, gerçekleşen puan ve karşılama oranımı tek görünümde özetliyor. ` +
      `Karşılama oranlarım %${fmt(Math.min(...vals), 1)}–%${fmt(Math.max(...vals), 1)} aralığında dağıldı. ` +
      `En düşük değerin göründüğü çıktıyı önümüzdeki dönemin müfredat güçlendirme çalışmalarımda öncelikli hedef olarak belirledim.`;
  } else {
    heatmapYorum = "Isı haritası verisi bulunamadı.";
  }

  return {
    chart_oc_bar:          ocBarYorum,
    chart_teorik_gercek:   tgYorum,
    chart_radar:           radarYorum,
    chart_dopo_dspo:       dopoYorum,
    chart_heatmap:         heatmapYorum,
    chart_oc_pc_matrix:    ocPcYorum,
    chart_pc_karsilama_bar: pcKarBarYorum,
    chart_pc_bar:          pcBarYorum,
    chart_pc_line:         pcLineYorum,
  };
}
