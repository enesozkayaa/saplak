// =============================================================
// PARÇA DOLABI: ofis giysileri (giysiler.js) + yetişkin yüzleri, ceket, sakal, bıyık, kep (bati.js)
// =============================================================
const O = require('./giysiler.js'), W = require('./bati.js'), AL = ['bas0', 'bas1', 'bas2', 'bas3', 'bas4', 'bas5', 'bas6', 'bas7', 'bas8', 'bas9', 'bas10', 'ceket', 'pant', 'kot', 'ayakkabi', 'bot', 'papyon', 'yaka_dik', 'sakal_top', 'sakal_gur', 'sakal_uzun', 'biyik_ince', 'biyik_orta', 'biyik_pala', 'biyik_serif', 'sac_kisa', 'sac_arkaya', 'kep'];
module.exports = { ...O, parca: { ...O.parca, sac_tepe: W.parca.sac_yan, ...Object.fromEntries(AL.map(a => [a, W.parca[a]])) } };
