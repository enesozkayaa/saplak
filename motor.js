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
          azar: false, dokunulmazT: -99, saplakBekleT: -99, sonGorev: -99,
          ist: { saplak: 0, yedi: 0, yakalandi: 0, azar: 0, uyari: 0, gorev: 0, gorevPara: 0, dogruTahmin: 0, cakmadi: 0, toplanti: 0 } };
      }),
      patron: { x: P.koltuk.x, z: P.koltuk.z, yaw: P.sirtYaw, durum: 'oturuyor', sure: rnd(...huy.otur) + 4, yol: [], hedef: null, mod: null, soz: 0, azarNo: null },
      azarSira: [],
      tahminler: new Map(),   // yiyen no → { vuran, bitis }
      sonYay: 0, sonOzel: 0,
      toplanti: toplantiPlanla(ayar.sure),
    };
    herkese({ tip: 'basla', oyuncular: M.oyuncular, ayar, t: M.t });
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
      case 'gorev': {
        if (M.t < 0 || !oturuyor(o) || o.azar || OF.molaMi(M.t, M.sure)) return;
        if (M.t - o.sonGorev < 2.5) return;
        const k = Math.max(0, Math.min(250, m.k | 0));
        o.sonGorev = M.t; o.sonCal = M.t; paraEkle(no, k, 'gorev'); o.ist.gorev++; o.ist.gorevPara += k;
        break;
      }
      case 'sapla': saplak(no, m.h | 0); break;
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
    const o = M.o[no]; o.para += k;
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
  const GOREN = new Set(['bakiyor', 'yuruyor', 'kontrol', 'azarliyor']);
  const patronGoruyor = () => GOREN.has(M.patron.durum);
  function uyariVer(no, neden) {
    const o = M.o[no]; if (o.azar) return;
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
        if (pa.sure > 0) break;
        const supheli = enSupheli();
        if (supheli >= 0) { pa.durum = 'kalkiyor'; pa.sure = 0.6; pa.sonra = 'git'; pa.hedef = supheli; herkese({ tip: 'supheli', no: supheli }); break; }
        if (Math.random() < h.don) { pa.durum = 'donuyor'; pa.sure = 0.9; herkese({ tip: 'gicir' }); }
        else { pa.durum = 'kalkiyor'; pa.sure = 0.6; pa.sonra = 'devriye'; herkese({ tip: 'gicir' }); }
        break;
      }
      case 'donuyor': yawYaklas(P.bakisYaw, 3.6); if (pa.sure <= 0) { pa.durum = 'bakiyor'; pa.yaw = P.bakisYaw; pa.sure = rnd(...h.bak); } break;
      case 'bakiyor': {
        if (M.azarSira.length) { pa.durum = 'kalkiyor'; pa.sure = 0.4; pa.sonra = 'eve'; break; }
        const supheli = enSupheli();
        if (supheli >= 0) { pa.durum = 'kalkiyor'; pa.sure = 0.5; pa.sonra = 'git'; pa.hedef = supheli; herkese({ tip: 'supheli', no: supheli }); break; }
        if (pa.sure <= 0 || OF.molaMi(M.t, M.sure) || toplantida()) { pa.durum = 'geriDonuyor'; pa.sure = 0.8; herkese({ tip: 'gicir', geri: true }); }
        break;
      }
      case 'geriDonuyor': yawYaklas(P.sirtYaw, 4.2); if (pa.sure <= 0) { pa.durum = 'oturuyor'; pa.sure = rnd(...h.otur); } break;
      case 'kalkiyor':
        if (pa.sure > 0) break;
        if (pa.sonra === 'git' && pa.hedef != null && !M.o[pa.hedef].cikti) { const n = hedefNokta(pa.hedef); yolaCik(n.x, n.z, 'git', pa.hedef); }
        else if (pa.sonra === 'devriye') { pa.yol = OF.devriye(Math.random() < 0.5); pa.mod = 'devriye'; pa.durum = 'yuruyor'; }
        else yolaCik(-6.1, 0, 'eve');
        break;
      case 'yuruyor': {
        // gidilen kişi yer değiştirdiyse yolu güncelle
        if (pa.mod === 'git' && pa.hedef != null) {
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
  function azarBasla() {
    const pa = M.patron;
    pa.durum = 'azarliyor'; pa.azarNo = M.azarSira[0]; pa.sure = AZAR_SURE; pa.soz = 0.3;
    pa.x = -6.1; pa.z = 0;
    herkese({ tip: 'azarBasla', no: pa.azarNo });
  }
  function varis() {
    const pa = M.patron;
    if (pa.mod === 'git' && pa.hedef != null) { pa.durum = 'kontrol'; pa.sure = 2.2; herkese({ tip: 'kontrol', no: pa.hedef }); return; }
    if (pa.mod === 'devriye') { yolaCik(-6.1, 0, 'eve'); return; }
    // masasına döndü
    if (M.azarSira.length) { azarBasla(); return; }
    pa.durum = 'oturuyor'; pa.x = P.koltuk.x; pa.z = P.koltuk.z; pa.yaw = P.bakisYaw; pa.sure = rnd(...M.huy.otur); pa.mod = null; pa.hedef = null;
    herkese({ tip: 'gicir', geri: true });
  }
  function enSupheli() {
    let en = -1, s = 99.9;
    M.o.forEach((o, no) => { if (!o.cikti && !o.azar && o.suphe > s) { s = o.suphe; en = no; } });
    return en;
  }
  function supheKare(dt) {
    const pa = M.patron, gor = patronGoruyor(), mola = OF.molaMi(M.t, M.sure);
    M.o.forEach(o => {
      if (o.cikti || o.azar) return;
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
    if (M.t >= 0) { patronKare(dt); supheKare(dt); toplantiKare(); }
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
    herkese({ tip: 'son', sonuc: M.o.map(o => ({ no: o.no, para: o.para, ist: o.ist, cikti: o.cikti })) });
  }
  function cikisYap(id) {
    if (!M) return;
    const no = M.o.findIndex(o => o.id === id); if (no < 0) return;
    const o = M.o[no]; o.cikti = true; o.azar = false;
    M.azarSira = M.azarSira.filter(n => n !== no);
    M.tahminler.delete(no);
    herkese({ tip: 'cikti', no });
    if (M.o.filter(x => !x.cikti).length < 2 && !M.bitti) bitir();
  }

  return { baslat, durdur, girdi, cikis: cikisYap, get M() { return M; }, ODUL, AZAR_SURE, TAHMIN_SURE, kare: dt => M && kare(dt) };
})();
if (typeof module !== 'undefined') module.exports = Motor;
