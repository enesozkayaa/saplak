// =============================================================
// 8 OFİS İNSANI: hangi parçalar, hangi renk/doku/desen, hangi vücut ölçüsü
// 0-5 oyuncular (karakter.js TIPLER ile aynı sıra), 6 Patron, 7 Kurye
// Malzeme: { r: renk, d: doku katmanı, s: desen, p: pürüz çarpanı }  (model.js'teki gölgelendiriciyle aynı numaralar)
// Yer tutucu renkler oyunda kişiye göre dolar (kemik dokusundaki satır): kıyafet seçimi, kravat, ayakkabı…
// =============================================================
const DOKU = { kumas: 0, orgu: 1, deri: 2, sac: 3, ten: 4, yun: 5 };
const DESEN = { duz: 0, gomlek: 1, deri: 7, sac: 9, ten: 10, goz: 11, orgu: 29, kravat: 30, corap: 32, pant: 36, spor: 37, hirka: 38, taban: 39, kapsonlu: 40, mont: 41, tisort: 42, ceket: 43, metal: 44 };
const M = (r, d, s = 'duz', p = 1) => ({ r, d: DOKU[d], s: DESEN[s], p });
// UST 245 · ALT 246 · klasik ayakkabı 247 · kravat 248 · papyon 249 · spor taban 250 · spor 251 · klasik taban 252 · bağcık 253
const UST = '#ff00ff', ALT = '#ff0080', KLASIK = '#ff00a0', KRAVAT = '#ff00c0', PAPYON = '#ff00e0', STABAN = '#ff0090', SPORR = '#ff00b0', KTABAN = '#ff00d0', BAGCIK = '#ff0098';
const ten = r => M(r, 'ten', 'ten'), sac = r => M(r, 'sac', 'sac', 0.85), deri = (r, p = 1) => M(r, 'deri', 'deri', p), GOZ = M('#ffffff', 'ten', 'goz'), metal = (r, p = 0.5) => M(r, 'ten', 'metal', p);
const KR = M(KRAVAT, 'kumas', 'kravat', 0.75), kravat = (ad = 'kravat', kat = 2, dk = 8) => [ad, { ana: KR, dugum: KR }, kat, { katMal: { dugum: dk }, opt: 'kravat' }], papyon = kay => ['papyon', { ana: M(PAPYON, 'kumas', 'kravat', 0.75) }, 8, { opt: 'papyon', ...(kay ? { kay } : {}) }];
const AYAK = [['corap_kisa', { ana: M('#202228', 'orgu', 'corap') }, 0, { az: 2 }], ['mokasen', { ana: deri(KLASIK, 0.55), taban: deri(KTABAN) }, 1, { opt: 'klasik' }], ['spor', { ana: M(SPORR, 'deri', 'spor', 0.9), taban: M(STABAN, 'ten', 'taban', 1.1), bag: M(BAGCIK, 'kumas'), serit: M(BAGCIK, 'deri', 'duz', 0.8) }, 1, { opt: 'spor' }]];
const PANT = ['pant_okul', { ana: M(ALT, 'yun', 'pant') }, 2], KEMER = ['kemer_ofis', { ana: deri('#1d1410', 0.7), metal: metal('#b9b7b0') }, 3], goz = ['gozler', { goz: GOZ }, 0, { az: 2 }], OK = [0.0145, 0.004];
// ek: { az: 1 → orta uzaklıkta çizilmez, 2 → yalnız uzakta çizilmez, opt: seçmeli parça }
const TIP = [
  { ad: 'Kel Dev', boy: 1.03, okce: OK, olcu: { gov: [1.20, 1.18], omuz: 1.13, kol: 1.24, on: 1.16, el: 1.07, bacak: 1.16, baldir: 1.12, boyun: 1.24, bas: 1.05, ayak: 1.05, gobek: 0.030 }, parca: [
    ['bas7', { ten: ten('#dca27c') }, 0], goz, ['el_kol', { ten: ten('#d59b76') }, 0],
    ['gomlek_kivrik', { ana: M(UST, 'kumas', 'gomlek') }, 1], kravat(), papyon(), ['yaka_acik', { ana: M(UST, 'kumas') }, 7], PANT, KEMER, ...AYAK] },
  { ad: 'Sakallı Abi', boy: 0.985, okce: OK, olcu: { gov: [1.10, 1.12], omuz: 1.05, kol: 1.08, on: 1.04, el: 1.02, bacak: 1.06, baldir: 1.04, boyun: 1.10, bas: 1.03, gobek: 0.082 }, parca: [
    ['bas1', { ten: ten('#cf9870') }, 0], goz, ['el', { ten: ten('#c9926b') }, 0], ['sac_kisa', { ana: sac('#2a1a10') }, 1], ['sakal_uzun', { ana: sac('#2c1b11') }, 9], ['biyik_orta', { ana: sac('#2a1a10') }, 9],
    ['gomlek', { ana: M('#e7e6df', 'kumas', 'gomlek') }, 1], kravat(), papyon(), ['hirka', { ana: M(UST, 'orgu', 'hirka'), bant: M(UST, 'orgu', 'duz'), dugme: M('#3a2a1c', 'ten', 'duz', 0.5) }, 5, { azMal: { dugme: 1 } }], ['yaka', { ana: M('#eceae3', 'kumas') }, 7], PANT, ...AYAK] },
  { ad: 'Mavi Göz', boy: 1.065, okce: OK, olcu: { gov: [1.10, 1.06], omuz: 1.13, kol: 1.24, on: 1.16, el: 1.05, bacak: 1.08, baldir: 1.08, boyun: 1.14, bas: 1.0, ayak: 1.04 }, parca: [
    ['bas8', { ten: ten('#e6b190') }, 0], goz, ['el_kol_uzun', { ten: ten('#deaa88') }, 0], ['sac_yan', { ana: sac('#6b4628') }, 1],
    ['tisort', { ana: M(UST, 'kumas', 'tisort') }, 3], kravat('kravat_tisort', 5), papyon([0, -0.012, 0.006]), PANT, ...AYAK] },
  { ad: 'Motorcu', boy: 0.935, okce: OK, olcu: { gov: [0.93, 0.93], omuz: 0.95, kol: 0.90, on: 0.90, el: 0.96, bacak: 0.93, baldir: 0.92, boyun: 0.92, bas: 1.02, ayak: 0.97 }, parca: [
    ['bas5', { ten: ten('#dfb090') }, 0], goz, ['el', { ten: ten('#d9a987') }, 0], ['sac_uzun', { ana: sac('#1c1410') }, 8], ['gozluk', { metal: M('#121317', 'ten', 'duz', 0.45) }, 0, { az: 1 }],
    ['gomlek', { ana: M('#9a9c9f', 'kumas', 'gomlek') }, 1], kravat(), papyon(), ['mont_deri', { ana: M(UST, 'deri', 'mont', 0.72), klapa: M(UST, 'deri', 'mont', 0.72), metal: metal('#a8a8aa', 0.45) }, 5, { azMal: { metal: 1 } }], ['yaka_acik', { ana: M('#a2a4a7', 'kumas') }, 4],
    ['kot', { ana: M(ALT, 'yun', 'pant') }, 2], ...AYAK] },
  { ad: 'Estetikli', boy: 1.02, okce: OK, olcu: { gov: [1.09, 1.05], omuz: 1.12, kol: 1.20, on: 1.14, el: 1.03, bacak: 1.05, baldir: 1.04, boyun: 1.12, bas: 1.0 }, parca: [
    ['bas10', { ten: ten('#d79e76') }, 0], goz, ['el_kol', { ten: ten('#d09770') }, 0], ['sac_uzun', { ana: sac('#5a3a1e') }, 8], ['biyik_pala', { ana: sac('#4a2e16') }, 9],
    ['gomlek_kivrik', { ana: M(UST, 'kumas', 'gomlek') }, 1], kravat(), papyon(), ['yaka_acik', { ana: M(UST, 'kumas') }, 7], PANT, KEMER, ...AYAK] },
  { ad: 'Küpeli', boy: 1.055, okce: OK, olcu: { gov: [1.03, 1.02], omuz: 1.04, kol: 1.02, on: 1.0, bacak: 1.02, baldir: 1.0, boyun: 1.02, bas: 1.0, ayak: 1.03, gobek: 0.010 }, parca: [
    ['bas0', { ten: ten('#cf9f78') }, 0], goz, ['el', { ten: ten('#c99872') }, 0], ['sac_kivircik', { ana: sac('#1a120c') }, 1], ['biyik_ince', { ana: sac('#22160d') }, 9],
    ['kapsonlu', { ana: M(UST, 'kumas', 'kapsonlu'), kap: M(UST, 'kumas', 'duz'), ip: M('#efece4', 'kumas') }, 5, { azMal: { ip: 1 } }], kravat('kravat_kapsonlu', 7), papyon([0, -0.026, 0.030]), PANT, ...AYAK] },
  { ad: 'Patron', boy: 1.0, okce: OK, olcu: { gov: [1.02, 1.00], omuz: 1.03, kol: 1.0, on: 1.0, bacak: 1.0, boyun: 1.03, bas: 1.01 }, parca: [
    ['bas3', { ten: ten('#dda783') }, 0], goz, ['el', { ten: ten('#d6a07c') }, 0], ['sac_arkaya', { ana: sac('#5d5751') }, 1],
    ['gomlek', { ana: M('#eef0f0', 'kumas', 'gomlek') }, 1], kravat(), ['yaka', { ana: M('#f1f3f3', 'kumas') }, 4], ['blazer', { ana: M(UST, 'yun', 'ceket'), klapa: M(UST, 'yun', 'duz'), dugme: M('#15151a', 'ten', 'duz', 0.5) }, 5, { azMal: { dugme: 1 } }], PANT, KEMER, ...AYAK] },
  { ad: 'Kurye', boy: 0.99, okce: OK, olcu: { gov: [1.0, 1.0], omuz: 1.0 }, parca: [
    ['bas6', { ten: ten('#cd966e') }, 0], goz, ['el', { ten: ten('#c68f68') }, 0], ['sac_kisa', { ana: sac('#1a120c') }, 1], ['biyik_serif', { ana: sac('#1c130d') }, 9], ['kep', { ana: M(UST, 'kumas'), siper: M(UST, 'kumas') }, 6],
    ['gomlek', { ana: M('#f0efea', 'kumas', 'gomlek') }, 1], ['hirka', { ana: M(UST, 'orgu', 'hirka'), bant: M('#f0ede4', 'orgu', 'duz'), dugme: M('#f4f1e8', 'ten', 'duz', 0.5) }, 5, { azMal: { dugme: 1 } }], ['yaka', { ana: M('#f2f1ec', 'kumas') }, 7], PANT, ...AYAK] },
];
module.exports = { TIP, ESYA: {}, DOKU, DESEN };
