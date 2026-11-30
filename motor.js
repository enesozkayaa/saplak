// =============================================================
// Şaplak - oyun motoru (sadece oda sahibinde çalışır)
// Patron NPC'si, şüphe, uyarılar, azar, şaplaklar, "kim vurdu?" tahmini ve para burada yönetilir.
// Oyuncular kendi konumlarını gönderir ('ben'); motor 10 kez/sn durum yayınlar ('d').
// Node'da da çalışır (test için): require('./ofis.js') ile.
// =============================================================

const Motor = (() => {
  const OF = typeof Ofis !== 'undefined' ? Ofis : require('./ofis.js');
  const P = OF.PATRON;
  const ODUL = { saplak: 100, dogruCeza: 150, dogruOdul: 50, yanlisBonus: 50, yakalandi: 150, azar: 200, toplanti: 150, toplantiKacti: 200 };
  const SUPHE = { ayakta: 48, bos: 16, calisan: -15, sonme: 2.5 };
  // Patronun huyu: oturma süresi, bakma süresi, dönme olasılığı
  const HUY = {
    sakin: { otur: [9, 16], bak: [2.2, 3.4], don: 0.55 },
    normal: { otur: [6, 12], bak: [2.6, 4.2], don: 0.62 },
    sinirli: { otur: [4, 8], bak: [3.0, 5.0], don: 0.7 },
  };
  const TAHMIN_SURE = 12, DOKUNULMAZ = 10, SAPLAK_BEKLE = 4, AZAR_SURE = 10, CALISIYOR_SN = 7;
  // 3D yazıcı: Makine Mühendisi parçayı koyar (yoksa Mekanik), 1 oyun saati basar, Mekanik çıkarır (yoksa Makine Mühendisi)
  const BASKI = { koyOdul: 110, alOdul: 90, sureDk: 60, bekle: 4, PARCALAR: ['Sütölçer gövdesi', 'Fan pervanesi', 'Küpe aplikatörü', 'Dişli çark', 'Sensör kapağı', 'Montaj braketi', 'Hortum rakoru', 'Pompa kapağı'] };
  const MULTINET = { tutar: 9500, iyi: 130, kotu: 25, bekle: 15 };   // muhasebe: herkese kişi başı 9.500 ₺ yemek parası
  const YAZICI = { kagitKoy: 5, azami: 10, sure: 3 };   // ortak yazıcı: bir seferde 5 kağıt, en fazla 10, yazdırma 3 sn
  const TELEFON = { calma: 12, gorusme: 30, ilk: [20, 40], ara: [35, 70], odul: [100, 150], kotu: 20 };   // satışçının cep telefonu (sn / ₺)
  const ACIL_SURE = 50, ACIL_ODUL = 300, ACIL_CEZA = 150;   // acil iş: 50 sn içinde bitir → +300 ₺, bitiremezsen −150 ₺
  const DISARI_SURE = [18, 28];
  // Patron arada bir, bilgisayarda görev yapan birinin arkasına gelip görev bitene kadar izler.
  // Bitirirse aferin + prim; görevi bırakır ya da kalkarsa uyarı; çok uzarsa sıkılıp gider.
  const IZLE = { ilk: [20, 45], ara: [45, 85], azami: 55, odul: 40, acikSn: 2 };
  const IZLE_SOZLER = ['Hmm… devam et.', 'Ben buradayım, sen işine bak.', 'Böyle mi yapılıyor bu?', 'Hızlı ol biraz.', 'Dikkatli ol, hata yapma.', 'Ooo, bakalım…', 'Kahve içmeye mi geldin buraya?'];   // patron kahve / telefon için odadan çıkınca kaç saniye dışarıda kalır
  const KAHVE_SURE = 45, KAHVE_BEKLE = 90, KAHVE_CARPAN = 1.5;   // kahve: 45 sn boyunca görevler %50 fazla öder, sonra 90 sn tekrar içilemez
  const AZAR_SOZLER = [
    'Burası oyun yeri mi?!', 'Maaşını boşuna mı veriyoruz?', 'Bir daha görmeyeyim!', 'Raporlar nerede raporlar?!',
    'Ben senin yaşındayken 3 iş yapardım!', 'Kahve molası bitti, anladın mı?', 'Prim mi? Unut onu!', 'Performansın yerlerde!',
    'Bu şirket seninle mi batacak?', 'Hadi bakalım masana, çalış!',
  ];
  let M = null, cikis = null, sayac = null, isci = null, sonGercek = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);

  function baslat(oyuncular, ayar, cik) {
    durdur();
    cikis = cik;
    const huy = HUY[ayar.huy] || HUY.normal;
    M = {
      ayar, huy, t: -4, sure: ayar.sure, bitti: false,
      oyuncular: oyuncular.map((o, no) => ({ ...o, no })),
      o: oyuncular.map((o, no) => {
        const k = OF.KOLTUKLAR[o.koltuk];
        return { no, id: o.id, x: k.x, z: k.z, yaw: k.yaw, a: 0, sonCal: 0, para: 0, suphe: 0, uyari: 0, cikti: false,
          azar: false, dokunulmazT: -99, saplakBekleT: -99, sonGorev: -99, kahveBitis: -99, kahveHazir: -99, sonMail: -99,
          ist: { saplak: 0, yedi: 0, yakalandi: 0, azar: 0, uyari: 0, gorev: 0, gorevPara: 0, dogruTahmin: 0, cakmadi: 0, toplanti: 0, kahve: 0, acil: 0 } };
      }),
      patron: { x: P.koltuk.x, z: P.koltuk.z, yaw: P.sirtYaw, durum: 'oturuyor', sure: rnd(...huy.otur) + 4, yol: [], hedef: null, mod: null, soz: 0, azarNo: null },
      azarSira: [],
      tahminler: new Map(),   // yiyen no → { vuran, bitis }
      sonYay: 0, sonOzel: 0,
      toplanti: toplantiPlanla(ayar.sure),
    };
    M.izleT = rnd(...IZLE.ilk);   // patronun bir sonraki "başında dikilme" zamanı (en erken)
    M.cevaplar = [];
    M.baski = { durum: 'bos', koyan: -1, parca: '', basT: 0, bitT: 0, sonT: -99 };   // 3D yazıcı
    // İş Geliştirme / Satış elemanlarının cep telefonu ara sıra çalar
    M.yazici = { kagit: 0, isler: [], ciktilar: [] };   // isler: yazdırılanlar, ciktilar: alınmayı bekleyenler
    M.telefonlar = new Map();
    M.oyuncular.forEach(p => { if (p.rol === 'satis') M.telefonlar.set(p.no, { durum: 'bekliyor', t: rnd(...TELEFON.ilk) }); });   // patronun otomatik e-posta cevapları { t, no, konu }
    M.cikislar = cikisPlanla(ayar.sure);   // patronun odadan çıkacağı anlar (oyun saniyesi)
    M.aciller = acilPlanla(ayar.sure, oyuncular.length);
    herkese({ tip: 'basla', oyuncular: M.oyuncular, ayar, t: M.t });
    baskiYay();
    sonGercek = Date.now();
    // Arka planda kalan sekmede setInterval yavaşlar; Worker zamanlayıcısı yavaşlamaz
    try {
      if (typeof Worker !== 'undefined' && typeof Blob !== 'undefined') {
        isci = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' })));
        isci.onmessage = adimAt;
      } else sayac = setInterval(adimAt, 50);
    } catch (e) { sayac = setInterval(adimAt, 50); }
  }
  // Patron günde bir kez online toplantı ayarlar (yarım saat = 30 oyun dakikası).
  // Saat her oyunda farklı (ezberlenmesin): 09:30-16:25 arası 5 dakikalık herhangi bir an, öğle arasıyla çakışmaz.
  // Davet e-postası mesai başından toplantıdan en az 45 dk öncesine kadar herhangi bir anda gelir; saati sadece e-postadan öğrenirsin.
  function toplantiPlanla(sure) {
    const sec5 = (a, b) => a + Math.floor(Math.random() * (Math.floor((b - a) / 5) + 1)) * 5;
    const adaylar = [];
    for (let d = 9 * 60 + 30; d <= 16 * 60 + 25; d += 5) if (d + 30 <= OF.MESAI.molaBas || d >= OF.MESAI.molaSon) adaylar.push(d);
    const basDk = adaylar[Math.floor(Math.random() * adaylar.length)];
    const mailDk = sec5(8 * 60 + 10, Math.max(8 * 60 + 10, basDk - 45));
    const sonDk = basDk + 30;
    return { mailDk, basDk, sonDk, mailT: OF.dkdenT(mailDk, sure), basT: OF.dkdenT(basDk, sure), sonT: OF.dkdenT(sonDk, sure), durum: 'plan', katilan: new Set() };
  }
  // Oyun saniyesi aralığı [t1, t2] öğle arası ya da toplantı (8 sn öncesi dahil) ile çakışıyor mu?
  function mesgulMu(t1, t2, sure, T) {
    const m1 = OF.dkdenT(OF.MESAI.molaBas, sure) - 3, m2 = OF.dkdenT(OF.MESAI.molaSon, sure);
    if (t1 < m2 && t2 > m1) return true;
    if (T && t1 < T.sonT + 2 && t2 > T.basT - 8) return true;
    return false;
  }
  // [a, b] aralığında, uz saniye boyunca boş olan ve diğer seçilenlerden en az ara sn uzak bir an seç (her saniye denenir)
  function bosAn(a, b, uz, sure, secilen, ara) {
    const adaylar = [];
    for (let t = a; t <= b; t += 1) if (!mesgulMu(t - 2, t + uz, sure, M && M.toplanti) && secilen.every(x => Math.abs(x.t - t) > ara)) adaylar.push(t);
    return adaylar.length ? adaylar[Math.floor(Math.random() * adaylar.length)] : null;
  }
  // Patron günde 2 kez kahve almaya / telefonla konuşmaya odadan çıkar (sabah bir, öğleden sonra bir)
  function cikisPlanla(sure) {
    const sonuc = [], uz = DISARI_SURE[1] + 26;   // yürüme + dışarıda kalma
    [[8 * 60 + 40, 11 * 60 + 45], [13 * 60 + 5, 16 * 60 + 20]].forEach(([a, b]) => {
      const t = bosAn(OF.dkdenT(a, sure), OF.dkdenT(b, sure), uz, sure, sonuc, uz)
        ?? bosAn(OF.dkdenT(a, sure), OF.dkdenT(b, sure), 20, sure, sonuc, 20);   // yer yoksa daha kısa bir boşluk yeter
      if (t != null) sonuc.push({ t, oldu: false });
    });
    return sonuc;
  }
  // Acil işler: oyunda 2-3 kez, rastgele birine (mola ve toplantıya denk gelmez)
  // Acil iş süresi mesai uzunluğuna göre: 3 dk'lık oyunda ~30 sn, 5 dk ve üstünde 50 sn
  const acilSure = sure => Math.round(Math.max(30, Math.min(ACIL_SURE, sure * 0.17)));
  function acilPlanla(sure, kisi) {
    const adet = kisi >= 5 ? 3 : 2, uz = acilSure(sure);
    let en = [];
    for (let deneme = 0; deneme < 15 && en.length < adet; deneme++) {   // sığmazsa baştan dene, en iyisini al
      const sonuc = [];
      for (let i = 0; i < adet; i++) {
        const t = bosAn(sure * 0.06, sure * 0.92, uz + 2, sure, sonuc, uz + 6);
        if (t != null) sonuc.push({ t, oldu: false });
      }
      if (sonuc.length > en.length) en = sonuc;
    }
    return en.sort((a, b) => a.t - b.t);
  }
  const PATRON_CEVAP = ['Tamam, aldım. Teşekkürler.', 'Gördüm. Bunu bugün bitirelim.', 'Güzel olmuş, devam.', 'Bunu toplantıda konuşalım.', 'Neden bu kadar geç geldi?!', 'Tamam. Şimdi işinin başına dön.', 'Okudum. Biraz daha detay lazım.', 'Harika! Böyle devam et.'];
  function cevapKare() {
    M.cevaplar = M.cevaplar.filter(c => {
      if (M.t < c.t) return true;
      kisiye(c.no, { tip: 'mailGeldi', kimden: 'patron', konu: 'Re: ' + c.konu, metin: PATRON_CEVAP[Math.floor(Math.random() * PATRON_CEVAP.length)], dk: Math.floor(OF.saatDk(M.t, M.sure)) });
      return false;
    });
  }
  // ---------- Ortak yazıcı ----------
  const yaziciYakin = o => !oturuyor(o) && Math.hypot(o.x - OF.YAZICI.x, o.z - OF.YAZICI.z) <= OF.YAZICI.menzil + 0.6;
  function yaziciYay() { const Y = M.yazici; herkese({ tip: 'yazici', kagit: Y.kagit, bekleyen: Y.ciktilar.map(c => c.no), yaziliyor: Y.isler.length }); }
  function yaziciKare() {
    const Y = M.yazici; let degisti = false;
    Y.isler = Y.isler.filter(i => { if (M.t < i.hazirT) return true; Y.ciktilar.push(i); kisiye(i.no, { tip: 'ciktiHazir', belge: i.belge }); degisti = true; return false; });
    if (degisti) yaziciYay();
  }
  // ---------- 3D yazıcı (Makine Mühendisi + Mekanik ortak görevi) ----------
  const baskiYakin = o => !oturuyor(o) && Math.hypot(o.x - OF.YAZICI3D.x, o.z - OF.YAZICI3D.z) <= OF.YAZICI3D.menzil + 0.6;
  const rolVar = r => M.o.some(x => !x.cikti && !x.kovuldu && M.oyuncular[x.no]?.rol === r);
  // kim koyar, kim alır: makine yoksa mekanik koyar; mekanik yoksa makine alır
  const baskiKoyucu = () => rolVar('makine') ? 'makine' : rolVar('mekanik') ? 'mekanik' : null;
  const baskiAlici = () => rolVar('mekanik') ? 'mekanik' : rolVar('makine') ? 'makine' : null;
  function baskiYay() { const B = M.baski; herkese({ tip: 'baski', durum: B.durum, koyan: B.koyan, parca: B.parca, basT: B.basT, bitT: B.bitT, koyucu: baskiKoyucu(), alici: baskiAlici() }); }
  function baskiKare() {
    const B = M.baski; if (B.durum !== 'basiyor' || M.t < B.bitT) return;
    B.durum = 'hazir';
    const dk = Math.floor(OF.saatDk(M.t, M.sure)), alici = baskiAlici();
    const kime = M.o.filter(x => !x.cikti && ['makine', 'mekanik'].includes(M.oyuncular[x.no]?.rol));
    kime.forEach(x => kisiye(x.no, { tip: 'mailGeldi', kimden: 'baski', konu: `🧊 3D parça çıktı: ${B.parca}`, metin: `Merhaba,
"${B.parca}" baskısı bitti, parça 3D yazıcıda bekliyor.
${alici === 'mekanik' ? 'Mekanik' : 'Makine Mühendisi'} yazıcıya gidip parçayı alsın.

— 3D Yazıcı (Atölye)`, dk }));
    herkese({ tip: 'baskiBitti', parca: B.parca }); baskiYay();
  }
  function telefonKare() {
    M.telefonlar.forEach((T, no) => {
      const o = M.o[no]; if (!o || o.cikti) return;
      if (T.durum === 'bekliyor' && M.t >= T.t) {
        const mesgul = OF.molaMi(M.t, M.sure) || toplantida() || o.azar || o.kovuldu || M.t > M.sure - TELEFON.calma - 2;
        if (mesgul) { T.t = M.t + 10; return; }
        T.durum = 'caliyor'; T.bitis = M.t + TELEFON.calma;
        herkese({ tip: 'telefon', no, durum: 'caliyor' });
      } else if (T.durum === 'caliyor' && M.t >= T.bitis) {
        telefonBitir(no, 'cevapsiz');
      } else if (T.durum === 'gorusme' && M.t >= T.bitis) {
        telefonBitir(no, 'kapandi');
      }
    });
  }
  function telefonBitir(no, neden) {
    const T = M.telefonlar.get(no); if (!T) return;
    T.durum = 'bekliyor'; T.t = M.t + rnd(...TELEFON.ara);
    herkese({ tip: 'telefon', no, durum: 'sustu', neden });
  }
  function acilKare() {
    M.aciller.forEach(A => {
      if (A.oldu || M.t < A.t) return;
      A.oldu = true;
      const adaylar = M.o.filter(o => !o.cikti && !o.azar && !o.acil && !o.kovuldu);
      if (!adaylar.length) return;
      const o = adaylar[Math.floor(Math.random() * adaylar.length)];
      const s = acilSure(M.sure);
      o.acil = { bitis: M.t + s };
      kisiye(o.no, { tip: 'acilIs', sure: s, odul: ACIL_ODUL, ceza: ACIL_CEZA });
      herkese({ tip: 'acilDuyuru', no: o.no });
    });
    M.o.forEach(o => {
      if (o.acil && M.t >= o.acil.bitis) { o.acil = null; if (!o.cikti) { paraEkle(o.no, -ACIL_CEZA, 'acilKacti'); herkese({ tip: 'acilBitti', no: o.no, ok: false }); } }
    });
  }
  const disariZamani = () => {
    // 60 sn'den fazla geciken çıkış iptal (patron o sırada meşguldü)
    M.cikislar.forEach(c => { if (!c.oldu && M.t - c.t > 60) c.oldu = true; });
    const T = M.toplanti, toplantiYakin = T && M.t > T.basT - 10 && M.t < T.sonT;
    return !M.azarSira.length && M.cikislar.some(c => !c.oldu && M.t >= c.t) && !OF.molaMi(M.t, M.sure) && !toplantiYakin;
  };
  const DISARI_SOZ = { kahve: 'Kahve alıp geliyorum. Çalışın!', telefon: 'Alo? … Bir dakika, dışarı çıkıyorum.' };
  function patronDisariCik() {
    const pa = M.patron, c = M.cikislar.find(c => !c.oldu && M.t >= c.t); if (c) c.oldu = true;
    const neden = Math.random() < 0.5 ? 'kahve' : 'telefon';
    pa.durum = 'kalkiyor'; pa.sure = 0.6; pa.sonra = 'disari';
    herkese({ tip: 'patronCikiyor', neden, yazi: DISARI_SOZ[neden] });
  }
  const toplantida = () => M.toplanti && M.t >= M.toplanti.basT && M.t < M.toplanti.sonT;
  function toplantiKare() {
    const T = M.toplanti; if (!T) return;
    if (T.durum === 'plan' && M.t >= T.mailT) { T.durum = 'mail'; herkese({ tip: 'toplantiMail', basDk: T.basDk, sonDk: T.sonDk }); }
    if (T.durum === 'mail' && M.t >= T.basT) { T.durum = 'acik'; herkese({ tip: 'toplantiBasla', sonDk: T.sonDk }); }
    if (T.durum === 'acik') {
      // katılan biri masasından kalkarsa toplantıdan düşer
      T.katilan.forEach(no => { const o = M.o[no]; if (o.cikti || o.azar || !oturuyor(o)) { T.katilan.delete(no); kisiye(no, { tip: 'toplantiDustu' }); } });
      if (M.t >= T.sonT) {
        T.durum = 'bitti';
        M.o.forEach((o, no) => {
          if (o.cikti) return;
          if (T.katilan.has(no)) { o.ist.toplanti++; paraEkle(no, ODUL.toplanti, 'toplanti'); }
          else paraEkle(no, -ODUL.toplantiKacti, 'toplantiKacti');
        });
        herkese({ tip: 'toplantiBitti', katilan: [...T.katilan] });
      }
    }
  }
  function durdur() { clearInterval(sayac); sayac = null; if (isci) { isci.terminate(); isci = null; } M = null; }
  function adimAt() {
    if (!M) return;
    const simdi = Date.now(); let dt = (simdi - sonGercek) / 1000; sonGercek = simdi;
    dt = Math.min(dt, 1);
    while (dt > 0 && M && !M.bitti) { const h = Math.min(0.1, dt); kare(h); dt -= h; }
  }
  const herkese = m => cikis?.herkese(m);
  const kisiye = (no, m) => { const o = M.o[no]; if (o && !o.cikti) cikis?.kisiye(o.id, m); };
  const noBul = id => M?.o.findIndex(o => o.id === id && !o.cikti) ?? -1;
  const oturuyor = o => o.a <= 1 || o.a === 4;
  const calisiyor = o => (o.a === 0 || o.a === 1) && M.t - o.sonCal < CALISIYOR_SN;

  // ---------- Oyunculardan gelenler ----------
  function girdi(id, m) {
    if (!M || M.bitti) return;
    const no = noBul(id); if (no < 0) return;
    const o = M.o[no];
    switch (m.tip) {
      case 'ben':
        if (o.azar) return;
        if ([m.x, m.z, m.yaw].some(v => typeof v !== 'number' || !isFinite(v))) return;
        o.x = m.x; o.z = m.z; o.yaw = m.yaw; o.a = m.a | 0;
        if (m.c) o.sonCal = M.t;
        break;
      case 'calis': o.sonCal = M.t; break;
      case 'gorevde': {   // bilgisayarda görev penceresi açıldı / kapandı (neden: bitti, birakti, saplak, sure)
        o.gorevde = m.acik ? { t: M.t } : null;
        const pa = M.patron;
        if (!m.acik && pa.durum === 'izliyor' && pa.hedef === no) {
          if (m.neden === 'bitti') izlemeBitir(true);
          else if (m.neden === 'sure') izlemeBitir(null);
          else if (m.neden !== 'saplak') izlemeBitir(false);   // şaplakla kesildiyse suç onda değil, izlemeye devam
        }
        break;
      }
      case 'gorev': {
        if (m.acil) {   // patronun acil işi
          if (!o.acil || M.t >= o.acil.bitis || !oturuyor(o)) return;
          o.acil = null; o.ist.acil++; o.sonCal = M.t; o.sonGorev = M.t;
          paraEkle(no, ACIL_ODUL, 'acil'); herkese({ tip: 'acilBitti', no, ok: true });
          return;
        }
        if (M.t < 0 || !oturuyor(o) || o.azar || OF.molaMi(M.t, M.sure)) return;
        if (M.t - o.sonGorev < 2.5) return;
        let k = Math.max(0, Math.min(250, m.k | 0));
        const kahveli = M.t < o.kahveBitis;
        if (kahveli) k = Math.round(k * KAHVE_CARPAN);
        o.sonGorev = M.t; o.sonCal = M.t; paraEkle(no, k, kahveli ? 'gorevKahve' : 'gorev'); o.ist.gorev++; o.ist.gorevPara += k;
        o.gorevde = null;
        if (M.patron.durum === 'izliyor' && M.patron.hedef === no) izlemeBitir(true);
        break;
      }
      case 'sapla': saplak(no, m.h | 0); break;
      case 'mail': {   // oyuncudan oyuncuya / patrona e-posta (oda sahibi iletir)
        if (M.t - o.sonMail < 1.5) return kisiye(no, { tip: 'olmaz', neden: 'Biraz yavaş, e-posta kutusu doldu!' });
        const konu = String(m.konu || '').replace(/[<>]/g, '').trim().slice(0, 60) || '(konusuz)', metin = String(m.metin || '').replace(/[<>]/g, '').slice(0, 400);
        const dk = Math.floor(OF.saatDk(Math.max(0, M.t), M.sure));
        o.sonMail = M.t; o.sonCal = M.t;
        if (m.kime === 'patron') M.cevaplar.push({ t: M.t + 3 + Math.random() * 4, no, konu });
        else { const h = M.o[m.kime | 0]; if (!h || h.cikti || m.kime === no) return; kisiye(h.no, { tip: 'mailGeldi', kimden: no, konu, metin, dk }); }
        break;
      }
      case 'multinet': {   // muhasebeci Multinet kartlarına yemek parası yatırır; seçilenlere e-posta gider
        if (M.oyuncular[no].rol !== 'muhasebe' || !oturuyor(o) || o.azar || o.kovuldu) return;
        if (M.t - (o.sonMultinet ?? -99) < MULTINET.bekle) return kisiye(no, { tip: 'olmaz', neden: 'Banka işlemi sürüyor, biraz bekle.' });
        const aktifler = M.o.filter(x => !x.cikti).map(x => x.no);
        const kisiler = [...new Set((Array.isArray(m.kisiler) ? m.kisiler : []).map(n => n | 0))].filter(n => aktifler.includes(n));
        const tutar = Math.max(0, Math.min(1e6, Math.round(+m.tutar || 0)));
        if (!kisiler.length || !tutar) return;
        o.sonMultinet = M.t; o.sonCal = M.t;
        const dogru = tutar === MULTINET.tutar && aktifler.every(n => kisiler.includes(n));
        paraEkle(no, dogru ? MULTINET.iyi : MULTINET.kotu, dogru ? 'multinet' : 'multinetKotu');
        const dk = Math.floor(OF.saatDk(Math.max(0, M.t), M.sure)), tl = n => Number(n).toLocaleString('tr-TR');
        kisiler.forEach(k => kisiye(k, { tip: 'mailGeldi', kimden: no, konu: "🍽️ Multinet'leriniz yattı!", metin: `Merhaba,\nMultinet kartınıza ${tl(tutar)} ₺ yemek parası yüklendi.\nAfiyet olsun! 🥙\n\nMuhasebe`, dk }));
        herkese({ tip: 'multinetYatti', no, tutar, sayi: kisiler.length });
        break;
      }
      case 'baski3d': {   // 3D yazıcının önünde E: parça koy (baskı başlat) ya da çıkan parçayı al
        if (!baskiYakin(o) || o.azar || o.kovuldu) return kisiye(no, { tip: 'olmaz', neden: '3D yazıcının önüne gitmen lazım.' });
        const B = M.baski, rol = M.oyuncular[no].rol;
        if (B.durum === 'bos') {
          const koyucu = baskiKoyucu();
          if (rol !== koyucu) return kisiye(no, { tip: 'olmaz', neden: koyucu === 'makine' ? 'Parçayı Makine Mühendisi koyar.' : 'Bu makineyi Makine Mühendisi ve Mekanik kullanır.' });
          if (M.t - B.sonT < BASKI.bekle) return kisiye(no, { tip: 'olmaz', neden: 'Yazıcı soğuyor, biraz bekle.' });
          const simdi = OF.saatDk(Math.max(0, M.t), M.sure);
          Object.assign(B, { durum: 'basiyor', koyan: no, parca: BASKI.PARCALAR[Math.floor(Math.random() * BASKI.PARCALAR.length)], basT: Math.max(0, M.t), bitT: OF.dkdenT(simdi + BASKI.sureDk, M.sure) });
          o.sonCal = M.t;
          kisiye(no, { tip: 'baskiBasladi', parca: B.parca, bitDk: Math.round(simdi + BASKI.sureDk) }); baskiYay();
        } else if (B.durum === 'basiyor') {
          return kisiye(no, { tip: 'olmaz', neden: `Baskı sürüyor: "${B.parca}". Bitince bilgisayarına e-posta gelecek.` });
        } else {
          const alici = baskiAlici();
          if (rol !== alici) return kisiye(no, { tip: 'olmaz', neden: alici === 'mekanik' ? 'Parçayı Mekanik çıkarır.' : 'Parçayı Makine Mühendisi alır.' });
          o.sonCal = M.t;
          const koyan = B.koyan;
          if (koyan >= 0 && M.o[koyan] && !M.o[koyan].cikti) paraEkle(koyan, BASKI.koyOdul, 'baskiKoy');
          paraEkle(no, BASKI.alOdul, 'baskiAl');
          herkese({ tip: 'baskiAlindi', alan: no, koyan, parca: B.parca });
          Object.assign(B, { durum: 'bos', koyan: -1, parca: '', sonT: M.t }); baskiYay();
        }
        break;
      }
      case 'kagitKoy': {   // yazıcıya kağıt koy (yazıcının önünde, ayakta)
        if (!yaziciYakin(o) || o.azar) return kisiye(no, { tip: 'olmaz', neden: 'Yazıcının önüne gitmen lazım.' });
        const Y = M.yazici; if (Y.kagit >= YAZICI.azami) return kisiye(no, { tip: 'olmaz', neden: 'Yazıcının kağıt haznesi dolu.' });
        Y.kagit = Math.min(YAZICI.azami, Y.kagit + YAZICI.kagitKoy);
        herkese({ tip: 'kagitSesi' }); yaziciYay();
        break;
      }
      case 'yazdir': {   // bilgisayardan yazıcıya gönder (masada otururken)
        if (!oturuyor(o) || o.azar || o.kovuldu || OF.molaMi(M.t, M.sure)) return;
        const Y = M.yazici, belge = String(m.belge || 'Belge').slice(0, 40);
        if (Y.kagit <= 0) return kisiye(no, { tip: 'yazdirOlmadi', belge, neden: 'Yazıcıda kağıt yok! Önce yazıcıya git ve kağıt koy.' });
        Y.kagit--; o.sonCal = M.t;
        Y.isler.push({ no, belge, odul: Math.max(40, Math.min(200, m.odul | 0)), hazirT: M.t + YAZICI.sure });
        kisiye(no, { tip: 'yazdiriliyor', belge }); herkese({ tip: 'yaziciCalisiyor' }); yaziciYay();
        break;
      }
      case 'ciktiAl': {   // yazıcıdan kendi çıktını al → para
        if (!yaziciYakin(o) || o.azar) return kisiye(no, { tip: 'olmaz', neden: 'Yazıcının önüne gitmen lazım.' });
        const Y = M.yazici, i = Y.ciktilar.findIndex(c => c.no === no);
        if (i < 0) return kisiye(no, { tip: 'olmaz', neden: 'Yazıcıda senin çıktın yok.' });
        const c = Y.ciktilar.splice(i, 1)[0];
        o.ist.cikti = (o.ist.cikti || 0) + 1;
        paraEkle(no, c.odul, 'cikti'); kisiye(no, { tip: 'ciktiAlindi', belge: c.belge, odul: c.odul }); yaziciYay();
        break;
      }
      case 'telefonAc': {   // çalan telefonu aç (masada oturuyorken)
        const T = M.telefonlar.get(no); if (!T || T.durum !== 'caliyor') return;
        if (!oturuyor(o) || o.azar) return kisiye(no, { tip: 'olmaz', neden: 'Telefon masanda! Açmak için koltuğuna otur.' });
        T.durum = 'gorusme'; T.bitis = M.t + TELEFON.gorusme; o.sonCal = M.t;
        herkese({ tip: 'telefon', no, durum: 'gorusme' });
        break;
      }
      case 'telefonKapat': { const T = M.telefonlar.get(no); if (T && T.durum === 'caliyor') telefonBitir(no, 'reddetti'); break; }
      case 'telefonSonuc': {   // müşteriye verilen cevap
        const T = M.telefonlar.get(no); if (!T || T.durum !== 'gorusme') return;
        const k = m.dogru ? Math.round(rnd(...TELEFON.odul)) : TELEFON.kotu;
        o.ist.telefon = (o.ist.telefon || 0) + 1; o.sonCal = M.t;
        paraEkle(no, k, m.dogru ? 'telefon' : 'telefonKotu');
        telefonBitir(no, 'bitti');
        break;
      }
      case 'kahve': {
        if (M.t < 0 || oturuyor(o) || o.azar) return;
        if (Math.hypot(o.x - OF.KAHVE.x, o.z - OF.KAHVE.z) > OF.KAHVE.menzil + 0.6) return kisiye(no, { tip: 'olmaz', neden: 'Kahve makinesinin önüne gitmen lazım.' });
        if (M.t < o.kahveHazir) return kisiye(no, { tip: 'olmaz', neden: `Çok kahve içtin! ${Math.ceil(o.kahveHazir - M.t)} sn sonra tekrar içebilirsin.` });
        o.kahveBitis = M.t + KAHVE_SURE; o.kahveHazir = M.t + KAHVE_BEKLE; o.ist.kahve++;
        kisiye(no, { tip: 'kahveIctin', sure: KAHVE_SURE });
        herkese({ tip: 'kahveSesi', x: o.x, z: o.z });
        break;
      }
      case 'tahmin': tahminBitir(no, m.no); break;
      case 'toplantiKatil':
        if (!toplantida() || M.toplanti.durum !== 'acik') return kisiye(no, { tip: 'olmaz', neden: 'Şu an açık bir toplantı yok.' });
        if (!oturuyor(o) || o.azar) return kisiye(no, { tip: 'olmaz', neden: 'Toplantıya katılmak için masanda oturmalısın.' });
        if (!M.toplanti.katilan.has(no)) { M.toplanti.katilan.add(no); o.sonCal = M.t; }
        kisiye(no, { tip: 'toplantiTamam' });
        break;
    }
  }
  function paraEkle(no, k, neden) {
    const o = M.o[no];
    if (o.kovuldu) return;   // kovulanın parası sıfır kalır
    o.para += k;
    kisiye(no, { tip: 'para', para: o.para, k, neden });
  }

  // ---------- Şaplak ----------
  function saplak(v, h) {
    const V = M.o[v], H = M.o[h];
    if (!H || h === v || H.cikti || V.azar || M.t < 0) return;
    if (M.t - V.saplakBekleT < SAPLAK_BEKLE) return kisiye(v, { tip: 'olmaz', neden: 'Elin daha acıyor, biraz bekle!' });
    if (M.t < H.dokunulmazT) return kisiye(v, { tip: 'olmaz', neden: 'Daha yeni yedi, ensesi kıpkırmızı! Biraz bekle.' });
    if (H.azar) return kisiye(v, { tip: 'olmaz', neden: 'Patronun önünde olmaz!' });
    if (oturuyor(V)) return;
    if (!OF.arkasinda(V.x, V.z, H.x, H.z, H.yaw, OF.SAPLAK_MENZIL + 0.6)) return kisiye(v, { tip: 'olmaz', neden: 'Arkasına geçmen lazım!' });
    V.saplakBekleT = M.t; H.dokunulmazT = M.t + DOKUNULMAZ;
    V.ist.saplak++; H.ist.yedi++;
    const pa = M.patron, gordu = patronGoruyor() && OF.gorur(pa.x, pa.z, pa.yaw, V.x, V.z);
    herkese({ tip: 'saplak', v, h, x: H.x, z: H.z, gordu });
    if (gordu) {
      V.ist.yakalandi++;
      paraEkle(v, -ODUL.yakalandi, 'yakalandi');
      uyariVer(v, 'saplak');
    } else paraEkle(v, ODUL.saplak, 'saplak');
    // kurban tahmin eder (patron gördüyse herkes zaten öğrendi, tahmin yok)
    if (!gordu) {
      M.tahminler.set(h, { vuran: v, bitis: M.t + TAHMIN_SURE });
      kisiye(h, { tip: 'tahminSor', sure: TAHMIN_SURE });
    }
  }
  function tahminBitir(h, tahmin) {
    const T = M.tahminler.get(h); if (!T) return;
    M.tahminler.delete(h);
    const v = T.vuran, V = M.o[v];
    const dogru = tahmin === v;
    if (dogru) {
      M.o[h].ist.dogruTahmin++;
      if (!V.cikti) paraEkle(v, -ODUL.dogruCeza, 'bilindi');
      paraEkle(h, ODUL.dogruOdul, 'bildin');
    } else {
      V.ist.cakmadi++;
      if (!V.cikti) paraEkle(v, ODUL.yanlisBonus, 'cakmadi');
    }
    herkese({ tip: 'tahminSonuc', h, dogru, tahmin: tahmin ?? -1, vuran: dogru ? v : -1 });
  }

  // ---------- Patron ----------
  const GOREN = new Set(['bakiyor', 'yuruyor', 'kontrol', 'azarliyor', 'izliyor']);
  const patronGoruyor = () => GOREN.has(M.patron.durum);
  // 16:30'dan sonra uyarı alan işten kovulur: parası sıfırlanır, gün sonuna kadar para kazanamaz
  const KOVMA_DK = 16 * 60 + 30;
  function kov(no, neden) {
    const o = M.o[no]; if (o.kovuldu) return;
    const eski = o.para;
    o.para = 0; o.kovuldu = true; o.suphe = 0; o.uyari = 0; o.acil = null; o.ist.kovuldu = 1;
    M.azarSira = M.azarSira.filter(n => n !== no);
    if (M.toplanti) M.toplanti.katilan.delete(no);
    kisiye(no, { tip: 'para', para: 0, k: -eski, neden: 'kovuldu' });
    herkese({ tip: 'kovuldu', no, neden }); baskiYay();
  }
  function uyariVer(no, neden) {
    const o = M.o[no]; if (o.azar || o.kovuldu) return;
    if (OF.saatDk(M.t, M.sure) >= KOVMA_DK) { kov(no, neden); return; }
    o.uyari++; o.ist.uyari++; o.suphe = 0;
    herkese({ tip: 'uyari', no, n: o.uyari, neden });
    if (o.uyari >= 2) {
      o.azar = true; o.uyari = 0; o.ist.azar++;
      const Y = P.azarYeri; o.x = Y.x; o.z = Y.z; o.yaw = -Math.PI / 2; o.a = 5;
      M.azarSira.push(no);
      herkese({ tip: 'cagir', no });
      // patron yürüyorsa ya da başka işteyse önce masasına döner
      const pa = M.patron;
      if (pa.durum !== 'azarliyor' && pa.mod !== 'eve') eveDon();
    }
  }
  function yolaCik(x, z, mod, hedef = null) {
    const pa = M.patron;
    pa.yol = OF.yol(pa.x, pa.z, x, z); pa.mod = mod; pa.hedef = hedef; pa.durum = 'yuruyor';
  }
  function eveDon() { const pa = M.patron; if (pa.durum === 'oturuyor' || pa.durum === 'donuyor' || pa.durum === 'bakiyor' || pa.durum === 'geriDonuyor') { pa.durum = 'kalkiyor'; pa.sure = 0.5; pa.sonra = 'eve'; return; } yolaCik(-6.1, 0, 'eve'); }
  function hedefNokta(no) {
    const o = M.o[no];
    if (oturuyor(o)) { const k = OF.KOLTUKLAR[M.oyuncular[no].koltuk]; return { x: k.x + 0.7, z: k.z + Math.sign(k.z) * 0.85 }; }
    // ayaktaki oyuncunun yanına (masanın dışında bir nokta)
    const p = OF.it({ x: o.x - Math.sin(o.yaw) * 0.9, z: o.z - Math.cos(o.yaw) * 0.9 }, 0.4);
    return p;
  }
  function patronKare(dt) {
    const pa = M.patron, h = M.huy;
    pa.sure -= dt;
    const yawYaklas = (hedef, hiz = 6) => { const d = OF.aciFark(pa.yaw, hedef); pa.yaw += Math.sign(d) * Math.min(Math.abs(d), hiz * dt); };
    switch (pa.durum) {
      case 'oturuyor': {
        pa.x = P.koltuk.x; pa.z = P.koltuk.z; yawYaklas(P.sirtYaw, 3);
        if (M.azarSira.length) { pa.durum = 'kalkiyor'; pa.sure = 0.5; pa.sonra = 'eve'; break; }
        if (OF.molaMi(M.t, M.sure) || toplantida()) { pa.sure = Math.max(pa.sure, rnd(1, 3)); break; }   // öğle arası / online toplantı: patron masasında
        if (disariZamani()) { patronDisariCik(); break; }
        if (pa.sure > 0) break;
        const supheli = enSupheli();
        if (supheli >= 0) { pa.durum = 'kalkiyor'; pa.sure = 0.6; pa.sonra = 'git'; pa.hedef = supheli; herkese({ tip: 'supheli', no: supheli }); break; }
        const izle = izlenecek();
        if (izle >= 0) { M.izleT = M.t + rnd(...IZLE.ara); pa.durum = 'kalkiyor'; pa.sure = 0.6; pa.sonra = 'izle'; pa.hedef = izle; herkese({ tip: 'gicir' }); herkese({ tip: 'izlemeyeGeliyor', no: izle }); break; }
        if (Math.random() < h.don) { pa.durum = 'donuyor'; pa.sure = 0.9; herkese({ tip: 'gicir' }); }
        else { pa.durum = 'kalkiyor'; pa.sure = 0.6; pa.sonra = 'devriye'; herkese({ tip: 'gicir' }); }
        break;
      }
      case 'donuyor': yawYaklas(P.bakisYaw, 3.6); if (pa.sure <= 0) { pa.durum = 'bakiyor'; pa.yaw = P.bakisYaw; pa.sure = rnd(...h.bak); } break;
      case 'bakiyor': {
        if (M.azarSira.length) { pa.durum = 'kalkiyor'; pa.sure = 0.4; pa.sonra = 'eve'; break; }
        const supheli = enSupheli();
        if (supheli >= 0) { pa.durum = 'kalkiyor'; pa.sure = 0.5; pa.sonra = 'git'; pa.hedef = supheli; herkese({ tip: 'supheli', no: supheli }); break; }
        if (disariZamani()) { patronDisariCik(); break; }
        if (pa.sure <= 0 || OF.molaMi(M.t, M.sure) || toplantida()) { pa.durum = 'geriDonuyor'; pa.sure = 0.8; herkese({ tip: 'gicir', geri: true }); }
        break;
      }
      case 'geriDonuyor': yawYaklas(P.sirtYaw, 4.2); if (pa.sure <= 0) { pa.durum = 'oturuyor'; pa.sure = rnd(...h.otur); } break;
      case 'kalkiyor':
        if (pa.sure > 0) break;
        if (pa.sonra === 'git' && pa.hedef != null && !M.o[pa.hedef].cikti) { const n = hedefNokta(pa.hedef); yolaCik(n.x, n.z, 'git', pa.hedef); }
        else if (pa.sonra === 'izle' && pa.hedef != null && !M.o[pa.hedef].cikti) { const n = hedefNokta(pa.hedef); yolaCik(n.x, n.z, 'izle', pa.hedef); }
        else if (pa.sonra === 'disari') yolaCik(5.5, 5.4, 'disari');
        else if (pa.sonra === 'devriye') { pa.yol = OF.devriye(Math.random() < 0.5); pa.mod = 'devriye'; pa.durum = 'yuruyor'; }
        else yolaCik(-6.1, 0, 'eve');
        break;
      case 'yuruyor': {
        // gidilen kişi yer değiştirdiyse yolu güncelle
        if ((pa.mod === 'git' || pa.mod === 'izle') && pa.hedef != null) {
          const n = hedefNokta(pa.hedef), son = pa.yol[pa.yol.length - 1];
          if (son && Math.hypot(son[0] - n.x, son[1] - n.z) > 1.2) pa.yol = OF.yol(pa.x, pa.z, n.x, n.z);
          if (M.o[pa.hedef].cikti || M.o[pa.hedef].azar) { eveDonYol(); break; }
        }
        if (M.azarSira.length && pa.mod !== 'eve') { eveDonYol(); break; }
        const n = pa.yol[0];
        if (!n) { varis(); break; }
        const dx = n[0] - pa.x, dz = n[1] - pa.z, d = Math.hypot(dx, dz), s = P.hiz * dt;
        if (d <= s) { pa.x = n[0]; pa.z = n[1]; pa.yol.shift(); }
        else { pa.x += dx / d * s; pa.z += dz / d * s; yawYaklas(Math.atan2(dx, dz), 7); }
        break;
      }
      case 'disarida':   // koridorda: kimseyi göremez; süre bitince kapıyı açar (gıcırtı = uyarı)
        // toplantı yaklaşıyorsa (toplantıyı o yönetiyor) molasını kısa keser
        if (M.toplanti && M.t > M.toplanti.basT - 14 && M.t < M.toplanti.sonT) pa.sure = Math.min(pa.sure, 0);
        if (pa.sure > 0) break;
        pa.durum = 'kapida'; pa.sure = 1.6; pa.yaw = Math.PI;
        herkese({ tip: 'patronDonuyor' });
        break;
      case 'kapida':     // kapı açık, birkaç adım ötede; sonra içeri girip masasına yürür
        if (pa.sure > 0) break;
        pa.yol = [[5.5, 6.6], [5.5, 5.4]].concat(OF.yol(5.5, 5.4, -6.1, 0)); pa.mod = 'eve'; pa.durum = 'yuruyor';
        break;
      case 'kontrol': {
        const o = M.o[pa.hedef];
        if (o) yawYaklas(Math.atan2(o.x - pa.x, o.z - pa.z), 5);
        if (pa.sure > 0) break;
        if (o && !o.cikti && !o.azar) {
          if (calisiyor(o)) { o.suphe = 25; herkese({ tip: 'temiz', no: pa.hedef }); }
          else uyariVer(pa.hedef, 'tembel');
        }
        eveDonYol();
        break;
      }
      case 'izliyor': {   // görev yapanın arkasında dikilmiş, ekranına bakıyor
        const o = M.o[pa.hedef];
        if (!o || o.cikti || o.azar || o.kovuldu) { izlemeBitir(null, true); break; }
        yawYaklas(Math.atan2(o.x - pa.x, o.z - pa.z), 5);
        if (M.azarSira.length || OF.molaMi(M.t, M.sure) || toplantida()) { izlemeBitir(null, true); break; }
        if (!oturuyor(o)) { izlemeBitir(false); break; }   // izlerken kalkıp gitti
        pa.soz -= dt;
        if (pa.soz <= 0 && pa.sure > 2) { pa.soz = rnd(5, 8); herkese({ tip: 'soz', yazi: IZLE_SOZLER[Math.floor(Math.random() * IZLE_SOZLER.length)] }); }
        if (pa.sure <= 0) izlemeBitir(null);   // çok uzadı, sıkılıp gidiyor
        break;
      }
      case 'azarliyor': {
        const no = pa.azarNo, o = M.o[no];
        yawYaklas(Math.atan2(P.azarYeri.x - pa.x, P.azarYeri.z - pa.z), 5);
        pa.soz -= dt;
        if (pa.soz <= 0 && pa.sure > 1) { pa.soz = 2.4; herkese({ tip: 'soz', yazi: AZAR_SOZLER[Math.floor(Math.random() * AZAR_SOZLER.length)] }); }
        if (pa.sure <= 0 || !o || o.cikti) {
          if (o && !o.cikti) { o.azar = false; o.suphe = 0; o.a = 2; paraEkle(no, -ODUL.azar, 'azar'); herkese({ tip: 'azarBitti', no }); }
          M.azarSira.shift();
          if (M.azarSira.length) azarBasla(); else { pa.durum = 'oturuyor'; pa.x = P.koltuk.x; pa.z = P.koltuk.z; pa.sure = rnd(...h.otur); herkese({ tip: 'gicir', geri: true }); }
        }
        break;
      }
    }
  }
  function eveDonYol() { yolaCik(-6.1, 0, 'eve'); }
  // kimi izlesin? bilgisayarda en az birkaç saniyedir görev yapan, oturan biri (öğle/toplantı değilken)
  function izlenecek() {
    if (M.t < M.izleT || OF.molaMi(M.t, M.sure) || toplantida()) return -1;
    const aday = M.o.filter(o => !o.cikti && !o.azar && !o.kovuldu && o.gorevde && M.t - o.gorevde.t >= IZLE.acikSn && oturuyor(o)).map(o => o.no);
    return aday.length ? aday[Math.floor(Math.random() * aday.length)] : -1;
  }
  // izleme bitti: iyi=true (görevi bitirdi), false (bıraktı/kalktı → uyarı), null (sıkıldı / başka iş çıktı)
  function izlemeBitir(iyi, sessiz = false) {
    const pa = M.patron, no = pa.hedef;
    if (pa.durum !== 'izliyor') return;
    if (iyi === true) paraEkle(no, IZLE.odul, 'izlendi');
    herkese({ tip: 'izlemeBitti', no, iyi, sessiz });
    if (iyi === false) uyariVer(no, 'birakti');
    if (M.patron.durum === 'izliyor') eveDonYol();   // (uyarı azar başlattıysa eveDon zaten ayarlandı)
  }
  function azarBasla() {
    const pa = M.patron;
    pa.durum = 'azarliyor'; pa.azarNo = M.azarSira[0]; pa.sure = AZAR_SURE; pa.soz = 0.3;
    pa.x = -6.1; pa.z = 0;
    herkese({ tip: 'azarBasla', no: pa.azarNo });
  }
  function varis() {
    const pa = M.patron;
    if (pa.mod === 'git' && pa.hedef != null) { pa.durum = 'kontrol'; pa.sure = 2.2; herkese({ tip: 'kontrol', no: pa.hedef }); return; }
    if (pa.mod === 'izle' && pa.hedef != null) {
      const o = M.o[pa.hedef];
      // vardığında hâlâ görevdeyse başında dikilir; değilse normal kontrol yapar
      if (o && !o.cikti && o.gorevde && oturuyor(o)) { pa.durum = 'izliyor'; pa.sure = IZLE.azami; pa.soz = 2.5; herkese({ tip: 'izliyor', no: pa.hedef }); }
      else { pa.durum = 'kontrol'; pa.sure = 2.2; herkese({ tip: 'kontrol', no: pa.hedef }); }
      return;
    }
    if (pa.mod === 'devriye') { yolaCik(-6.1, 0, 'eve'); return; }
    if (pa.mod === 'disari') { pa.yol = [[5.5, 6.6], [5.5, 8.3]]; pa.mod = 'koridor'; pa.durum = 'yuruyor'; return; }   // kapıdan koridora
    if (pa.mod === 'koridor') { pa.durum = 'disarida'; pa.sure = rnd(...DISARI_SURE); pa.mod = null; return; }
    // masasına döndü
    if (M.azarSira.length) { azarBasla(); return; }
    pa.durum = 'oturuyor'; pa.x = P.koltuk.x; pa.z = P.koltuk.z; pa.yaw = P.bakisYaw; pa.sure = rnd(...M.huy.otur); pa.mod = null; pa.hedef = null;
    herkese({ tip: 'gicir', geri: true });
  }
  function enSupheli() {
    let en = -1, s = 99.9;
    M.o.forEach((o, no) => { if (!o.cikti && !o.azar && !o.kovuldu && o.suphe > s) { s = o.suphe; en = no; } });
    return en;
  }
  function supheKare(dt) {
    const pa = M.patron, gor = patronGoruyor(), mola = OF.molaMi(M.t, M.sure);
    M.o.forEach(o => {
      if (o.cikti || o.azar || o.kovuldu) return;
      if (gor && OF.gorur(pa.x, pa.z, pa.yaw, o.x, o.z)) {
        if (mola) o.suphe -= SUPHE.sonme * dt;   // öğle arasında gezmek serbest
        else if (!oturuyor(o)) o.suphe += SUPHE.ayakta * dt;
        else if (o.a === 4 || (!calisiyor(o) && !(M.toplanti && M.toplanti.katilan.has(o.no)))) o.suphe += SUPHE.bos * dt;
        else o.suphe += SUPHE.calisan * dt;
      } else o.suphe -= SUPHE.sonme * dt;
      o.suphe = Math.max(0, Math.min(100, o.suphe));
    });
  }

  // ---------- Ana döngü ----------
  function kare(dt) {
    M.t += dt;
    if (M.t >= 0) { patronKare(dt); supheKare(dt); toplantiKare(); acilKare(); cevapKare(); telefonKare(); yaziciKare(); baskiKare(); }
    M.tahminler.forEach((T, h) => { if (M.t >= T.bitis) tahminBitir(h, null); });
    if (M.t - M.sonYay >= 0.1) {
      M.sonYay = M.t;
      const pa = M.patron;
      herkese({ tip: 'd', t: +M.t.toFixed(2), l: M.o.filter(o => !o.cikti).map(o => [o.no, +o.x.toFixed(2), +o.z.toFixed(2), +o.yaw.toFixed(2), o.a]), p: [+pa.x.toFixed(2), +pa.z.toFixed(2), +pa.yaw.toFixed(2), pa.durum, pa.hedef ?? -1] });
    }
    if (M.t - M.sonOzel >= 0.5) {
      M.sonOzel = M.t;
      M.o.forEach((o, no) => { if (!o.cikti) kisiye(no, { tip: 'benim', suphe: Math.round(o.suphe), uyari: o.uyari }); });
    }
    if (M.t >= M.sure) bitir();
  }
  function bitir() {
    M.bitti = true;
    herkese({ tip: 'son', sonuc: M.o.map(o => ({ no: o.no, para: o.para, ist: o.ist, cikti: o.cikti, kovuldu: !!o.kovuldu })) });
  }
  function cikisYap(id) {
    if (!M) return;
    const no = M.o.findIndex(o => o.id === id); if (no < 0) return;
    const o = M.o[no]; o.cikti = true; o.azar = false;
    M.azarSira = M.azarSira.filter(n => n !== no);
    M.tahminler.delete(no);
    herkese({ tip: 'cikti', no }); baskiYay();
    if (M.o.filter(x => !x.cikti).length < 2 && !M.bitti) bitir();
  }

  return { IZLE, BASKI, MULTINET, YAZICI, TELEFON, KOVMA_DK: 16 * 60 + 30, ACIL_SURE, ACIL_ODUL, ACIL_CEZA, KAHVE_SURE, KAHVE_CARPAN, baslat, durdur, girdi, cikis: cikisYap, get M() { return M; }, ODUL, AZAR_SURE, TAHMIN_SURE, kare: dt => M && kare(dt) };
})();
if (typeof module !== 'undefined') module.exports = Motor;
