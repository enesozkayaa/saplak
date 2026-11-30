// Motor testi (Node): node araclar/test-motor.js
// 3 sahte oyuncu: biri oturup çalışır, biri ayakta dolaşır, biri şaplak atar. Patronun döngüsü, uyarı, azar, tahmin denetlenir.
const path = require('path');
global.Ofis = require(path.join(__dirname, '..', 'ofis.js'));
const Motor = require(path.join(__dirname, '..', 'motor.js'));
const O = global.Ofis;
let hata = 0;
const kontrol = (ok, yazi) => { console.log((ok ? '  ✔ ' : '  ✘ ') + yazi); if (!ok) hata++; };

const gelen = [];
const ozel = {};
const cikis = { herkese: m => gelen.push(m), kisiye: (id, m) => (ozel[id] ||= []).push(m) };
const oy = [
  { id: 'a', ad: 'Ali', kar: 0, koltuk: 0, rol: 'it' },
  { id: 'b', ad: 'Veli', kar: 1, koltuk: 3, rol: 'mekanik' },
  { id: 'c', ad: 'Can', kar: 2, koltuk: 1, rol: 'muhendis' },
];
Motor.baslat(oy, { sure: 300, huy: 'sinirli' }, cikis);
Motor.durdur.toString();   // zamanlayıcıyı elle süreceğiz
const M = Motor.M;
// 1-7. bölümlerde toplantı araya girmesin (toplantıda patron masasından kalkmaz); toplantı 10. bölümde ayrıca test ediliyor
Object.assign(M.toplanti, { mailT: 1e9, basT: 1e9, sonT: 1e9 });
M.cikislar = []; M.aciller = [];   // patronun dışarı çıkması ve acil işler de 11. bölümde ayrıca test ediliyor
const k = n => O.KOLTUKLAR[oy[n].koltuk];
const gonder = (id, m) => Motor.girdi(id, m);
const adim = (sn, her) => { for (let t = 0; t < sn; t += 0.1) { her && her(); Motor.kare(0.1); } };

console.log('1) Başlangıç');
kontrol(gelen.some(m => m.tip === 'basla'), 'basla yayınlandı');
adim(5);
kontrol(M.t > 0, 'geri sayım bitti');

console.log('2) Görev parası');
gonder('a', { tip: 'ben', x: k(0).x, z: k(0).z, yaw: k(0).yaw, a: 0, c: 1 });
gonder('a', { tip: 'gorev', k: 80 });
kontrol(M.o[0].para === 80, 'oturan oyuncu görevden 80 ₺ aldı');
gonder('a', { tip: 'gorev', k: 80 });
kontrol(M.o[0].para === 80, '2.5 sn dolmadan ikinci görev reddedildi');

console.log('3) Ayakta dolaşana şüphe → patron gelir → uyarı');
const durumlar = new Set();
let uyari = false;
adim(110, () => {   // patron rastgele davrandığı için uyarıya ulaşması bazen 60 sn'yi geçiyor
  gonder('a', { tip: 'ben', x: k(0).x, z: k(0).z, yaw: k(0).yaw, a: 0, c: 1 });
  gonder('b', { tip: 'ben', x: 6.5, z: 3.5, yaw: 0, a: 2 });   // ayakta, odanın ortasında
  gonder('c', { tip: 'ben', x: k(2).x, z: k(2).z, yaw: k(2).yaw, a: 0, c: 1 });
  durumlar.add(M.patron.durum);
  if (gelen.some(m => m.tip === 'uyari' && m.no === 1)) uyari = true;
});
console.log('   patron durumları:', [...durumlar].join(', '));
kontrol(durumlar.has('bakiyor') || durumlar.has('yuruyor'), 'patron döndü ya da dolaştı');
kontrol(gelen.some(m => m.tip === 'supheli' && m.no === 1), 'ayaktaki Veli için şüphe');
kontrol(uyari, 'Veli uyarı aldı');
kontrol(M.o[0].uyari === 0, 'çalışan Ali uyarı almadı');

console.log('4) Şaplak: arkasından');
// Ali (koltuk 0, z=+1.5, masaya bakıyor) - Can arkasına geçer
M.patron.durum = 'oturuyor'; M.patron.sure = 30; M.patron.yaw = O.PATRON.sirtYaw;
gonder('c', { tip: 'ben', x: k(0).x, z: k(0).z + 0.7, yaw: Math.PI, a: 2 });
const paraOnce = M.o[2].para;
gonder('c', { tip: 'sapla', h: 0 });
kontrol(gelen.some(m => m.tip === 'saplak' && m.v === 2 && m.h === 0 && !m.gordu), 'şaplak yayınlandı (patron görmedi)');
kontrol(M.o[2].para === paraOnce + Motor.ODUL.saplak, 'vurana +100');
kontrol((ozel.a || []).some(m => m.tip === 'tahminSor'), 'Ali\'ye "kim vurdu?" soruldu');
gonder('c', { tip: 'sapla', h: 0 });
kontrol((ozel.c || []).some(m => m.tip === 'olmaz'), 'hemen ikinci şaplak reddedildi');
gonder('a', { tip: 'tahmin', no: 2 });
kontrol(gelen.some(m => m.tip === 'tahminSonuc' && m.dogru && m.vuran === 2), 'doğru tahmin yayınlandı');
kontrol(M.o[2].para === paraOnce + Motor.ODUL.saplak - Motor.ODUL.dogruCeza, 'bilinen vurana ceza');

console.log('5) Önünden şaplak olmaz');
adim(11);
gonder('c', { tip: 'ben', x: k(0).x, z: k(0).z - 0.6, yaw: 0, a: 2 });   // masanın tarafında (önünde)
const s0 = gelen.filter(m => m.tip === 'saplak').length;
gonder('c', { tip: 'sapla', h: 0 });
kontrol(gelen.filter(m => m.tip === 'saplak').length === s0, 'önden şaplak reddedildi');

console.log('6) Patron bakarken şaplak → yakalandı, 2. uyarıda azar');
M.patron.durum = 'bakiyor'; M.patron.sure = 5; M.patron.x = O.PATRON.koltuk.x; M.patron.z = 0; M.patron.yaw = O.PATRON.bakisYaw;
M.o[2].uyari = 1; M.o[2].saplakBekleT = -99; M.o[0].dokunulmazT = -99;
gonder('c', { tip: 'ben', x: k(0).x, z: k(0).z + 0.7, yaw: Math.PI, a: 2 });
gonder('c', { tip: 'sapla', h: 0 });
kontrol(gelen.some(m => m.tip === 'saplak' && m.v === 2 && m.gordu), 'patron gördü');
kontrol(gelen.some(m => m.tip === 'cagir' && m.no === 2), 'Can odaya çağrıldı');
let azarBasladi = false, azarBitti = false;
adim(30, () => { if (gelen.some(m => m.tip === 'azarBasla' && m.no === 2)) azarBasladi = true; if (gelen.some(m => m.tip === 'azarBitti' && m.no === 2)) azarBitti = true; });
kontrol(azarBasladi, 'azar başladı');
kontrol(azarBitti, 'azar bitti');
kontrol((ozel.c || []).some(m => m.tip === 'para' && m.neden === 'azar'), 'azarda maaştan kesildi');
kontrol(gelen.some(m => m.tip === 'soz'), 'patron azar sözleri söyledi');

console.log('7) Mesai sonu');
adim(400);
const son = gelen.find(m => m.tip === 'son');
kontrol(!!son, 'son mesajı geldi');
if (son) console.log('   sonuç:', son.sonuc.map(s => `${oy[s.no].ad}=${s.para}₺`).join(' '));

console.log('8) Yol bulma: her koltuğa');
O.KOLTUKLAR.forEach(kk => {
  const y = O.yol(-6.1, 0, kk.x + 0.7, kk.z + Math.sign(kk.z) * 0.85);
  let px = -6.1, pz = 0, ok = true;
  y.forEach(([x, z]) => { if (!O.gorunur(px, pz, x, z)) ok = false; px = x; pz = z; });
  kontrol(ok, `koltuk ${kk.no + 1}: ${y.length} adım, masanın içinden geçmiyor`);
});

console.log('9) Yol bulma: masanın dibindeki rastgele hedefler (patron masanın içinden geçmemeli)');
{
  const MS = O.MASA; let kotu = 0;
  const kesiyor = (ax, az, bx, bz) => { for (let i = 0; i <= 50; i++) { const t = i / 50, x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (x > MS.x1 && x < MS.x2 && z > MS.z1 && z < MS.z2) return true; } return false; };
  for (let n = 0; n < 2000; n++) {
    const bas = n % 3 === 0 ? [-6.1, 0] : [MS.x1 - 1 + Math.random() * (MS.x2 - MS.x1 + 2), (Math.random() < 0.5 ? -1 : 1) * (1.0 + Math.random() * 2)];
    const hx = MS.x1 - 0.6 + Math.random() * (MS.x2 - MS.x1 + 1.2), hz = (Math.random() < 0.5 ? -1 : 1) * (0.96 + Math.random() * 0.6);
    let px = bas[0], pz = bas[1];
    for (const [x, z] of O.yol(bas[0], bas[1], hx, hz)) { if (kesiyor(px, pz, x, z)) { kotu++; break; } px = x; pz = z; }
  }
  kontrol(kotu === 0, `2000 rastgele yolda masanın içinden geçen: ${kotu}`);
}

console.log('10) Günlük online toplantı');
{
  // 500 oyunda toplantı saatleri: çok çeşitli, öğle arasıyla çakışmıyor, e-posta en az 45 dk önce
  const saatler = new Set(); let kotuPlan = 0;
  for (let i = 0; i < 500; i++) {
    Motor.baslat(oy, { sure: 300, huy: 'normal' }, { herkese() {}, kisiye() {} });
    const P = Motor.M.toplanti; saatler.add(P.basDk);
    const molaCakisir = P.basDk < 13 * 60 && P.sonDk > 12 * 60;
    if (molaCakisir || P.basDk - P.mailDk < 45 || P.mailDk < 8 * 60 || P.sonDk > 17 * 60 || P.basDk % 5) kotuPlan++;
  }
  const sa = d => `${String(Math.floor(d / 60)).padStart(2, '0')}:${String(d % 60).padStart(2, '0')}`;
  kontrol(kotuPlan === 0, '500 planın hepsi kurallara uygun (öğle arası yok, e-posta ≥45 dk önce)');
  kontrol(saatler.size >= 50, `${saatler.size} farklı toplantı saati çıktı (örn. ${[...saatler].slice(0, 5).map(sa).join(', ')})`);
  gelen.length = 0; Object.keys(ozel).forEach(k => delete ozel[k]);
  Motor.baslat(oy, { sure: 300, huy: 'normal' }, cikis);
  const M2 = Motor.M, T = M2.toplanti;
  M2.cikislar = []; M2.aciller = [];   // bu bölüm sadece toplantıyı ölçsün
  kontrol(T.mailT < T.basT && T.basT < T.sonT, `plan: e-posta ${sa(T.mailDk)}, toplantı ${sa(T.basDk)}-${sa(T.sonDk)}`);
  const otur = n => gonder(oy[n].id, { tip: 'ben', x: k(n).x, z: k(n).z, yaw: k(n).yaw, a: 0, c: 1 });
  M2.t = T.mailT - 0.05; Motor.kare(0.1);
  kontrol(gelen.some(m => m.tip === 'toplantiMail' && m.basDk === T.basDk), 'davet e-postası geldi');
  gonder('a', { tip: 'toplantiKatil' });
  kontrol((ozel.a || []).some(m => m.tip === 'olmaz'), 'saatinden önce katılmak reddedildi');
  M2.t = T.basT - 0.05; Motor.kare(0.1);
  kontrol(gelen.some(m => m.tip === 'toplantiBasla'), 'toplantı başladı');
  [0, 1, 2].forEach(otur);
  gonder('a', { tip: 'toplantiKatil' }); gonder('b', { tip: 'toplantiKatil' });
  kontrol((ozel.a || []).some(m => m.tip === 'toplantiTamam') && (ozel.b || []).some(m => m.tip === 'toplantiTamam'), 'Ali ve Veli katıldı (Can katılmadı)');
  kontrol(M2.patron.durum === 'oturuyor' || M2.patron.durum === 'geriDonuyor', 'patron toplantıda masasında');
  // Veli toplantının ortasında kalkıp kaçar
  gonder('b', { tip: 'ben', x: 5, z: 3, yaw: 0, a: 2 }); Motor.kare(0.1);
  kontrol((ozel.b || []).some(m => m.tip === 'toplantiDustu'), 'masasından kalkan Veli toplantıdan düştü');
  const para0 = M2.o.map(o => o.para);
  while (M2.t < T.sonT + 0.2) { otur(0); otur(2); Motor.kare(0.1); }
  kontrol(gelen.some(m => m.tip === 'toplantiBitti'), 'toplantı bitti');
  kontrol(M2.o[0].para - para0[0] === Motor.ODUL.toplanti, `Ali +${Motor.ODUL.toplanti} ₺ prim aldı`);
  kontrol(M2.o[1].para - para0[1] === -Motor.ODUL.toplantiKacti, `kaçan Veli −${Motor.ODUL.toplantiKacti} ₺`);
  kontrol(M2.o[2].para - para0[2] === -Motor.ODUL.toplantiKacti, `katılmayan Can −${Motor.ODUL.toplantiKacti} ₺`);
}

console.log('11) Kahve, patronun odadan çıkması, acil iş');
{
  // plan her mesai süresinde (3/5/8 dk) sağlam mı: 2 çıkış, en az 2 acil iş, toplantı / öğle arasıyla çakışma yok
  let eksik = 0;
  for (const sure of [180, 300, 480]) for (let i = 0; i < 300; i++) {
    Motor.baslat(oy, { sure, huy: 'normal' }, { herkese() {}, kisiye() {} });
    const P = Motor.M; if (P.cikislar.length < 2 || P.aciller.length < 2) eksik++;
  }
  kontrol(eksik === 0, `900 planda eksik çıkış / acil iş: ${eksik}`);
}
{
  gelen.length = 0; Object.keys(ozel).forEach(k => delete ozel[k]);
  Motor.baslat(oy, { sure: 300, huy: 'normal' }, cikis);
  const M3 = Motor.M;
  Object.assign(M3.toplanti, { mailT: 1e9, basT: 1e9, sonT: 1e9 });
  const otur = n => gonder(oy[n].id, { tip: 'ben', x: k(n).x, z: k(n).z, yaw: k(n).yaw, a: 0, c: 1 });
  M3.t = 1; [0, 1, 2].forEach(otur);
  // kahve
  gonder('c', { tip: 'ben', x: O.KAHVE.x, z: O.KAHVE.z, yaw: 0, a: 2 }); gonder('c', { tip: 'kahve' });
  kontrol((ozel.c || []).some(m => m.tip === 'kahveIctin'), 'kahve makinesinin önünde kahve içildi');
  gonder('c', { tip: 'kahve' });
  kontrol((ozel.c || []).some(m => m.tip === 'olmaz'), 'hemen ikinci kahve reddedildi');
  otur(2); const p0 = M3.o[2].para; gonder('c', { tip: 'gorev', k: 80 });
  kontrol(M3.o[2].para - p0 === 120, 'kahveliyken 80 ₺\'lik görev 120 ₺ verdi');
  gonder('a', { tip: 'ben', x: 0, z: 4, yaw: 0, a: 2 }); gonder('a', { tip: 'kahve' });
  kontrol((ozel.a || []).some(m => m.tip === 'olmaz'), 'makineden uzakta kahve içilemez');
  otur(0);
  // patron odadan çıkıyor
  kontrol(M3.cikislar.length === 2, `patron günde ${M3.cikislar.length} kez dışarı çıkacak`);
  M3.cikislar[0].t = M3.t; M3.patron.durum = 'oturuyor'; M3.patron.sure = 0.05; M3.azarSira = [];
  const durumlar = new Set(); let enUzakZ = 0;
  for (let i = 0; i < 900 && !(durumlar.has('disarida') && M3.patron.durum === 'oturuyor'); i++) { [0, 1, 2].forEach(otur); Motor.kare(0.1); durumlar.add(M3.patron.durum); enUzakZ = Math.max(enUzakZ, M3.patron.z); }
  kontrol(gelen.some(m => m.tip === 'patronCikiyor'), 'patron "çıkıyorum" dedi');
  kontrol(durumlar.has('disarida') && enUzakZ > 8, `patron koridora çıktı (z=${enUzakZ.toFixed(1)})`);
  kontrol(gelen.some(m => m.tip === 'patronDonuyor') && durumlar.has('kapida'), 'patron kapıda bekleyip geri döndü');
  kontrol(M3.patron.durum === 'oturuyor', 'patron masasına oturdu');
  // acil iş
  kontrol(M3.aciller.length >= 2, `${M3.aciller.length} acil iş planlandı`);
  M3.aciller.forEach(A => { A.oldu = true; });
  M3.aciller.push({ t: M3.t, oldu: false }); Motor.kare(0.1);
  const acilNo = M3.o.findIndex(x => x.acil);
  kontrol(acilNo >= 0 && gelen.some(m => m.tip === 'acilDuyuru' && m.no === acilNo), 'birine acil iş verildi');
  const pA = M3.o[acilNo].para; otur(acilNo); gonder(oy[acilNo].id, { tip: 'gorev', k: 300, acil: true });
  kontrol(M3.o[acilNo].para - pA === Motor.ACIL_ODUL, `acil iş bitince +${Motor.ACIL_ODUL} ₺`);
  M3.aciller.push({ t: M3.t, oldu: false }); Motor.kare(0.1);
  const n2 = M3.o.findIndex(x => x.acil), p2 = M3.o[n2].para;
  for (let i = 0; i < (Motor.ACIL_SURE + 2) * 10; i++) { [0, 1, 2].forEach(otur); Motor.kare(0.1); }
  kontrol(M3.o[n2].para - p2 <= -Motor.ACIL_CEZA, `yetiştirilemeyen acil işte −${Motor.ACIL_CEZA} ₺`);
}

console.log('12) E-posta');
{
  gelen.length = 0; Object.keys(ozel).forEach(k => delete ozel[k]);
  Motor.baslat(oy, { sure: 300, huy: 'normal', patronAd: 'Hasan Bey' }, cikis);
  const M4 = Motor.M; M4.t = 5; M4.cikislar = []; M4.aciller = [];
  gonder('a', { tip: 'mail', kime: 1, konu: 'Haftalık rapor', metin: 'Ekte rapor var.' });
  kontrol((ozel.b || []).some(m => m.tip === 'mailGeldi' && m.kimden === 0 && m.konu === 'Haftalık rapor'), 'Ali\'nin e-postası Veli\'ye ulaştı');
  kontrol(!(ozel.c || []).some(m => m.tip === 'mailGeldi'), 'Can\'a gitmedi');
  gonder('a', { tip: 'mail', kime: 1, konu: 'spam', metin: '' });
  kontrol((ozel.a || []).some(m => m.tip === 'olmaz'), 'arka arkaya hızlı e-posta reddedildi');
  for (let i = 0; i < 20; i++) Motor.kare(0.1);
  gonder('c', { tip: 'mail', kime: 'patron', konu: 'İzin talebi', metin: 'Yarın izin alabilir miyim?' });
  for (let i = 0; i < 80; i++) Motor.kare(0.1);
  kontrol((ozel.c || []).some(m => m.tip === 'mailGeldi' && m.kimden === 'patron' && m.konu === 'Re: İzin talebi'), 'patron Can\'a cevap yazdı');
  gonder('b', { tip: 'mail', kime: 1, konu: 'kendime', metin: '' });
  kontrol(!(ozel.b || []).some(m => m.tip === 'mailGeldi' && m.kimden === 1), 'kendine e-posta gitmiyor');
}

console.log('13) 16:30\'dan sonra uyarı → kovulma');
{
  gelen.length = 0; Object.keys(ozel).forEach(k => delete ozel[k]);
  Motor.baslat(oy, { sure: 300, huy: 'normal', patronAd: 'Hasan Bey' }, cikis);
  const M5 = Motor.M; M5.cikislar = []; M5.aciller = []; Object.assign(M5.toplanti, { mailT: 1e9, basT: 1e9, sonT: 1e9 });
  const otur = n => gonder(oy[n].id, { tip: 'ben', x: k(n).x, z: k(n).z, yaw: k(n).yaw, a: 0, c: 1 });
  // 16:00'da uyarı: kovulmaz
  M5.t = O.dkdenT(16 * 60, 300); [0, 1, 2].forEach(otur); gonder('a', { tip: 'gorev', k: 200 });
  M5.patron.durum = 'bakiyor'; M5.patron.sure = 30; M5.patron.x = O.PATRON.koltuk.x; M5.patron.z = 0; M5.patron.yaw = O.PATRON.bakisYaw;
  gonder('c', { tip: 'ben', x: k(0).x, z: k(0).z + 0.7, yaw: Math.PI, a: 2 }); gonder('c', { tip: 'sapla', h: 0 });
  kontrol(gelen.some(m => m.tip === 'uyari' && m.no === 2) && !gelen.some(m => m.tip === 'kovuldu'), '16:00\'da yakalanan sadece uyarı aldı');
  // 16:35'te Ali çalışırken para kazanmış, sonra yakalanıyor
  M5.t = O.dkdenT(16 * 60 + 35, 300); otur(0); otur(2);
  for (let i = 0; i < 30; i++) Motor.kare(0.1);
  gonder('a', { tip: 'gorev', k: 150 }); const once = M5.o[0].para;
  kontrol(once > 0, `Ali'nin ${once} ₺ parası var`);
  M5.patron.durum = 'bakiyor'; M5.patron.sure = 30; M5.patron.x = O.PATRON.koltuk.x; M5.patron.z = 0; M5.patron.yaw = O.PATRON.bakisYaw;
  M5.o[1].dokunulmazT = -99; M5.o[0].saplakBekleT = -99;
  gonder('a', { tip: 'ben', x: k(1).x, z: k(1).z - 0.7, yaw: 0, a: 2 }); gonder('a', { tip: 'sapla', h: 1 });
  kontrol(gelen.some(m => m.tip === 'kovuldu' && m.no === 0), '16:35\'te yakalanan Ali kovuldu (herkese duyuruldu)');
  kontrol(M5.o[0].para === 0, 'Ali\'nin parası sıfırlandı');
  otur(0); for (let i = 0; i < 30; i++) Motor.kare(0.1); gonder('a', { tip: 'gorev', k: 100 });
  kontrol(M5.o[0].para === 0, 'kovulan para kazanamıyor');
  while (!gelen.some(m => m.tip === 'son')) Motor.kare(0.1);
  const son = gelen.find(m => m.tip === 'son');
  kontrol(son.sonuc[0].kovuldu && son.sonuc[0].para === 0, 'gün sonunda Ali kovuldu ve 0 ₺');
}

console.log('14) Satışçının cep telefonu');
{
  gelen.length = 0; Object.keys(ozel).forEach(k => delete ozel[k]);
  const oy2 = oy.map((p, i) => ({ ...p, rol: i === 1 ? 'satis' : 'it' }));
  Motor.baslat(oy2, { sure: 300, huy: 'normal' }, cikis);
  const M6 = Motor.M; M6.cikislar = []; M6.aciller = []; Object.assign(M6.toplanti, { mailT: 1e9, basT: 1e9, sonT: 1e9 });
  kontrol(M6.telefonlar.size === 1 && M6.telefonlar.has(1), 'sadece satışçının (Veli) telefonu var');
  const otur = n => gonder(oy[n].id, { tip: 'ben', x: k(n).x, z: k(n).z, yaw: k(n).yaw, a: 0, c: 1 });
  M6.t = 5; [0, 1, 2].forEach(otur);
  const calsin = () => { M6.telefonlar.get(1).t = M6.t; Motor.kare(0.1); };
  calsin();
  kontrol(gelen.some(m => m.tip === 'telefon' && m.no === 1 && m.durum === 'caliyor'), 'telefon çaldı (herkes duyuyor)');
  gonder('b', { tip: 'telefonAc' }); const p0 = M6.o[1].para;
  gonder('b', { tip: 'telefonSonuc', dogru: true });
  const kaz = M6.o[1].para - p0;
  kontrol(kaz >= Motor.TELEFON.odul[0] && kaz <= Motor.TELEFON.odul[1], `açıp doğru cevap verince +${kaz} ₺`);
  calsin(); gonder('b', { tip: 'telefonAc' }); const p1 = M6.o[1].para; gonder('b', { tip: 'telefonSonuc', dogru: false });
  kontrol(M6.o[1].para - p1 === Motor.TELEFON.kotu, `kötü cevapta sadece +${Motor.TELEFON.kotu} ₺`);
  calsin(); const p2 = M6.o[1].para; gonder('b', { tip: 'telefonKapat' }); gonder('b', { tip: 'telefonSonuc', dogru: true });
  kontrol(M6.o[1].para === p2 && gelen.some(m => m.tip === 'telefon' && m.neden === 'reddetti'), 'reddedilen aramadan para yok');
  calsin(); for (let i = 0; i < (Motor.TELEFON.calma + 1) * 10; i++) { [0, 1, 2].forEach(otur); Motor.kare(0.1); }
  kontrol(gelen.some(m => m.tip === 'telefon' && m.neden === 'cevapsiz'), 'açılmayan telefon cevapsız arama oldu');
  calsin(); gonder('b', { tip: 'ben', x: 3, z: 4, yaw: 0, a: 2 }); gonder('b', { tip: 'telefonAc' });
  kontrol((ozel.b || []).some(m => m.tip === 'olmaz') && M6.telefonlar.get(1).durum === 'caliyor', 'ayaktayken telefon açılamaz');
}

console.log('15) Ortak yazıcı (İK çıktı görevi)');
{
  gelen.length = 0; Object.keys(ozel).forEach(k => delete ozel[k]);
  Motor.baslat(oy.map((p, i) => ({ ...p, rol: i === 0 ? 'ik' : 'it' })), { sure: 300, huy: 'normal' }, cikis);
  const M7 = Motor.M; M7.cikislar = []; M7.aciller = []; M7.telefonlar.clear(); Object.assign(M7.toplanti, { mailT: 1e9, basT: 1e9, sonT: 1e9 });
  const otur = n => gonder(oy[n].id, { tip: 'ben', x: k(n).x, z: k(n).z, yaw: k(n).yaw, a: 0, c: 1 });
  const yaziciya = n => gonder(oy[n].id, { tip: 'ben', x: O.YAZICI.x, z: O.YAZICI.z, yaw: Math.PI, a: 2 });
  M7.t = 5; [0, 1, 2].forEach(otur);
  gonder('a', { tip: 'yazdir', belge: 'İş sözleşmesi', odul: 90 });
  kontrol((ozel.a || []).some(m => m.tip === 'yazdirOlmadi'), 'kağıt yokken yazdırılamaz');
  gonder('a', { tip: 'kagitKoy' });
  kontrol(M7.yazici.kagit === 0 && (ozel.a || []).some(m => m.tip === 'olmaz'), 'masadan kağıt konamaz (yazıcıya gitmek lazım)');
  yaziciya(0); gonder('a', { tip: 'kagitKoy' });
  kontrol(M7.yazici.kagit === Motor.YAZICI.kagitKoy, `yazıcıya ${Motor.YAZICI.kagitKoy} kağıt kondu`);
  otur(0); gonder('a', { tip: 'yazdir', belge: 'İş sözleşmesi', odul: 90 });
  kontrol((ozel.a || []).some(m => m.tip === 'yazdiriliyor') && M7.yazici.kagit === Motor.YAZICI.kagitKoy - 1, 'yazdırıldı, 1 kağıt gitti');
  yaziciya(0); gonder('a', { tip: 'ciktiAl' });
  kontrol(M7.o[0].para === 0, 'çıktı henüz hazır değilken alınamaz');
  for (let i = 0; i < (Motor.YAZICI.sure + 0.5) * 10; i++) Motor.kare(0.1);
  kontrol((ozel.a || []).some(m => m.tip === 'ciktiHazir'), 'çıktı hazır haberi geldi');
  yaziciya(2); gonder('c', { tip: 'ciktiAl' });
  kontrol(M7.o[2].para === 0 && M7.yazici.ciktilar.length === 1, 'başkası senin çıktını alamaz');
  gonder('a', { tip: 'ciktiAl' });
  kontrol(M7.o[0].para === 90 && (ozel.a || []).some(m => m.tip === 'ciktiAlindi'), 'çıktıyı alınca +90 ₺');
}

console.log('16) Muhasebe: Multinet yemek parası');
{
  gelen.length = 0; Object.keys(ozel).forEach(k => delete ozel[k]);
  Motor.baslat(oy.map((p, i) => ({ ...p, rol: i === 0 ? 'muhasebe' : 'it' })), { sure: 300, huy: 'normal' }, cikis);
  const M8 = Motor.M; M8.cikislar = []; M8.aciller = []; M8.telefonlar.clear(); Object.assign(M8.toplanti, { mailT: 1e9, basT: 1e9, sonT: 1e9 });
  const otur = n => gonder(oy[n].id, { tip: 'ben', x: k(n).x, z: k(n).z, yaw: k(n).yaw, a: 0, c: 1 });
  M8.t = 5; [0, 1, 2].forEach(otur);
  const hepsi = M8.o.map(x => x.no);
  gonder('a', { tip: 'multinet', kisiler: hepsi, tutar: 9500 });
  kontrol(M8.o[0].para === Motor.MULTINET.iyi, `herkese 9500 ₺ → +${Motor.MULTINET.iyi} ₺`);
  kontrol(hepsi.every(n => (ozel[oy[n].id] || []).some(m => m.tip === 'mailGeldi' && /Multinet/.test(m.konu) && /9.500/.test(m.metin))), 'herkese Multinet maili gitti');
  gonder('a', { tip: 'multinet', kisiler: hepsi, tutar: 9500 });
  kontrol(M8.o[0].para === Motor.MULTINET.iyi && (ozel.a || []).some(m => m.tip === 'olmaz'), 'hemen tekrar yatırılamaz (bekleme)');
  M8.t += Motor.MULTINET.bekle + 1; [0, 1, 2].forEach(otur);
  const p1 = M8.o[0].para; gonder('a', { tip: 'multinet', kisiler: hepsi, tutar: 9000 });
  kontrol(M8.o[0].para - p1 === Motor.MULTINET.kotu, `yanlış tutar (9000) → sadece +${Motor.MULTINET.kotu} ₺`);
  M8.t += Motor.MULTINET.bekle + 1; [0, 1, 2].forEach(otur);
  const p2 = M8.o[0].para; gonder('a', { tip: 'multinet', kisiler: hepsi.slice(1), tutar: 9500 });
  kontrol(M8.o[0].para - p2 === Motor.MULTINET.kotu, 'biri eksik seçilince az para');
  M8.t += Motor.MULTINET.bekle + 1; [0, 1, 2].forEach(otur);
  const p3 = M8.o[1].para; gonder('b', { tip: 'multinet', kisiler: hepsi, tutar: 9500 });
  kontrol(M8.o[1].para === p3, 'muhasebeci olmayan yatıramaz');
}

console.log('17) 3D yazıcı (Makine Mühendisi koyar, Mekanik çıkarır)');
{
  const kur = roller => {
    gelen.length = 0; Object.keys(ozel).forEach(k => delete ozel[k]);
    Motor.baslat(oy.map((p, i) => ({ ...p, rol: roller[i] })), { sure: 300, huy: 'normal' }, cikis);
    const M9 = Motor.M; M9.cikislar = []; M9.aciller = []; M9.telefonlar.clear(); Object.assign(M9.toplanti, { mailT: 1e9, basT: 1e9, sonT: 1e9 });
    M9.t = 5; [0, 1, 2].forEach(n => gonder(oy[n].id, { tip: 'ben', x: k(n).x, z: k(n).z, yaw: k(n).yaw, a: 0, c: 1 }));
    return M9;
  };
  const yaziciya = n => gonder(oy[n].id, { tip: 'ben', x: O.YAZICI3D.x, z: O.YAZICI3D.z, yaw: Math.PI, a: 2 });
  const bitir3 = M9 => { M9.t = M9.baski.bitT + 0.05; Motor.kare(0.05); };
  // a) makine + mekanik
  let M9 = kur(['makine', 'mekanik', 'it']);
  gonder('a', { tip: 'baski3d' });
  kontrol(M9.baski.durum === 'bos', 'masadayken parça konamaz');
  yaziciya(1); gonder('b', { tip: 'baski3d' });
  kontrol(M9.baski.durum === 'bos' && (ozel.b || []).some(m => m.tip === 'olmaz'), 'makine mühendisi varken mekanik parça koyamaz');
  yaziciya(0); gonder('a', { tip: 'baski3d' });
  const saat = O.saatDk(M9.baski.bitT, 300) - O.saatDk(M9.baski.basT, 300);
  kontrol(M9.baski.durum === 'basiyor' && Math.abs(saat - 60) < 0.5, `makine mühendisi parçayı koydu, baskı 1 saat (${saat.toFixed(1)} dk)`);
  gonder('b', { tip: 'baski3d' });
  kontrol(M9.baski.durum === 'basiyor', 'baskı bitmeden parça alınamaz');
  bitir3(M9);
  const mailAlan = n => (ozel[oy[n].id] || []).some(m => m.tip === 'mailGeldi' && m.kimden === 'baski');
  kontrol(M9.baski.durum === 'hazir' && mailAlan(0) && mailAlan(1) && !mailAlan(2), 'parça çıktı: makine ve mekaniğe e-posta gitti (IT almadı)');
  gonder('a', { tip: 'baski3d' });
  kontrol(M9.baski.durum === 'hazir', 'mekanik varken makine mühendisi parçayı alamaz');
  gonder('b', { tip: 'baski3d' });
  kontrol(M9.baski.durum === 'bos' && M9.o[0].para === Motor.BASKI.koyOdul && M9.o[1].para === Motor.BASKI.alOdul, `mekanik aldı: koyan +${Motor.BASKI.koyOdul}, alan +${Motor.BASKI.alOdul}`);
  // b) sadece makine mühendisi
  M9 = kur(['makine', 'it', 'it']); yaziciya(0); gonder('a', { tip: 'baski3d' }); bitir3(M9); gonder('a', { tip: 'baski3d' });
  kontrol(M9.o[0].para === Motor.BASKI.koyOdul + Motor.BASKI.alOdul, 'mekanik yoksa makine mühendisi hem koyar hem alır');
  // c) sadece mekanik
  M9 = kur(['it', 'mekanik', 'it']); yaziciya(1); gonder('b', { tip: 'baski3d' }); bitir3(M9); gonder('b', { tip: 'baski3d' });
  kontrol(M9.o[1].para === Motor.BASKI.koyOdul + Motor.BASKI.alOdul, 'makine mühendisi yoksa mekanik hem koyar hem alır');
  // d) ikisi de yok
  M9 = kur(['it', 'satis', 'ik']); yaziciya(0); gonder('a', { tip: 'baski3d' });
  kontrol(M9.baski.durum === 'bos', 'başka meslekler 3D yazıcıyı kullanamaz');
}

console.log('18) Patron görev yapanın başında dikilip izler');
{
  const kur = () => {
    gelen.length = 0; Object.keys(ozel).forEach(k => delete ozel[k]);
    Motor.baslat(oy.map(p => ({ ...p, rol: 'it' })), { sure: 300, huy: 'normal' }, cikis);
    const MZ = Motor.M; MZ.cikislar = []; MZ.aciller = []; MZ.telefonlar.clear(); Object.assign(MZ.toplanti, { mailT: 1e9, basT: 1e9, sonT: 1e9 });
    MZ.t = 5; MZ.izleT = 0; MZ.patron.sure = 0;
    return MZ;
  };
  const otur = n => gonder(oy[n].id, { tip: 'ben', x: k(n).x, z: k(n).z, yaw: k(n).yaw, a: 0, c: 1 });
  const adim = (MZ, sn, kosul) => { for (let i = 0; i < sn * 20; i++) { [0, 1, 2].forEach(otur); Motor.kare(0.05); if (kosul && kosul()) return true; } return false; };
  // a) görevi bitirirse aferin + prim
  let MZ = kur(); [0, 1, 2].forEach(otur);
  gonder('a', { tip: 'gorevde', acik: true });
  const geldi = adim(MZ, 40, () => MZ.patron.durum === 'izliyor');
  kontrol(geldi && MZ.patron.hedef === 0 && gelen.some(m => m.tip === 'izlemeyeGeliyor' && m.no === 0), 'patron görevdeki Ali\'nin başına gelip izlemeye başladı');
  adim(MZ, 3);
  kontrol(MZ.patron.durum === 'izliyor', 'görev bitene kadar izlemeye devam ediyor');
  const p0 = MZ.o[0].para; MZ.o[0].sonGorev = -99;
  gonder('a', { tip: 'gorev', k: 80, ad: 'Test' }); gonder('a', { tip: 'gorevde', acik: false, neden: 'bitti' });
  kontrol(MZ.o[0].para - p0 === 80 + Motor.IZLE.odul && gelen.some(m => m.tip === 'izlemeBitti' && m.iyi === true) && MZ.patron.durum !== 'izliyor', `bitirince görev parası + ${Motor.IZLE.odul} ₺ prim, patron gidiyor`);
  // b) şaplakla kesilirse ceza yok, izlemeye devam; sonra bırakırsa uyarı
  MZ = kur(); [0, 1, 2].forEach(otur);
  gonder('a', { tip: 'gorevde', acik: true });
  adim(MZ, 40, () => MZ.patron.durum === 'izliyor');
  gonder('a', { tip: 'gorevde', acik: false, neden: 'saplak' });
  kontrol(MZ.patron.durum === 'izliyor' && MZ.o[0].uyari === 0, 'şaplakla yarıda kalınca uyarı yok, patron izlemeye devam');
  gonder('a', { tip: 'gorevde', acik: true });
  gonder('a', { tip: 'gorevde', acik: false, neden: 'birakti' });
  kontrol(MZ.o[0].uyari === 1 && gelen.some(m => m.tip === 'uyari' && m.neden === 'birakti') && MZ.patron.durum !== 'izliyor', 'izlerken görevi bırakınca uyarı');
  // c) izlerken kalkarsa uyarı
  MZ = kur(); [0, 1, 2].forEach(otur);
  gonder('b', { tip: 'gorevde', acik: true });
  adim(MZ, 40, () => MZ.patron.durum === 'izliyor');
  const kk = O.kalkYeri(k(1)); gonder('b', { tip: 'ben', x: kk.x, z: kk.z, yaw: 0, a: 2 }); Motor.kare(0.05);
  kontrol(MZ.o[1].uyari === 1 && MZ.patron.durum !== 'izliyor', 'izlerken kalkınca uyarı');
  // d) kimse görevde değilse izlemeye gelmez
  MZ = kur(); [0, 1, 2].forEach(otur);
  kontrol(!adim(MZ, 25, () => MZ.patron.durum === 'izliyor' || MZ.patron.sonra === 'izle'), 'görev yapan yoksa izlemeye gelmez');
}

Motor.durdur();
console.log(hata ? `\n${hata} HATA` : '\nHepsi tamam ✔');
process.exit(hata ? 1 : 0);
