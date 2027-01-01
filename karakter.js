// =============================================================
// Şaplak - KİŞİLER
// Ağlar ve gölgelendirici model.js'te, hareket hareket.js'te; burada kişi kurulur: kıyafet renkleri, aksesuarlar,
// burun bandı, küpe, tespih, kuryenin yazılı hırkası, ayak altı gölgesi, şaplak izi.
// Kullanım: await Karakter.hazirla(ilerle); g = Karakter.yap(tip, giy); sahneye eklenir; konumu ve rotation.y dışarıdan verilir;
// her kare Karakter.guncelle(g, durum, dt, hiz, uzaklik). Karakter +z yönüne bakar.
// Durumlar: 'dur', 'yuru', 'sinsi', 'otur' (yazıyor), 'oturBos', 'arka', 'azar', 'isaret', 'bel'
// =============================================================
const Karakter = (() => {
  const T = THREE, H = Hareket, NK = H.NK, { min, max, sin, cos, PI, exp, abs } = Math;
  const TIPLER = [
    { ad: 'Kel Dev', aciklama: 'Kel, 110 kilo', gomlek: '#4a7cc0', pantolon: '#2c2f38', ayakkabi: '#1a1a1a', sac: '#3a2a1e', dip: 0.34, sakal: 0.55, goz: '#4a301c', boy: 1.03, em: '🧑‍🦲' },
    { ad: 'Sakallı Abi', aciklama: 'Göbekli, saçlı sakallı, 95 kilo', gomlek: '#5e7d4c', pantolon: '#3a3a42', ayakkabi: '#3a2415', sac: '#2a1a10', dip: 0.9, sakal: 0.9, goz: '#3a2416', boy: 0.98, tespih: true, em: '🧔' },
    { ad: 'Mavi Göz', aciklama: 'Uzun boylu, kaslı, 110 kilo', gomlek: '#2b303b', pantolon: '#41506a', ayakkabi: '#e8e8e8', taban: '#f2f1ec', sac: '#5b3a20', dip: 0.8, sakal: 0.35, goz: '#2f8cff', boy: 1.065, em: '💪' },
    { ad: 'Motorcu', aciklama: 'Uzun saçlı, gözlüklü, ufak tefek', gomlek: '#1a1a1d', pantolon: '#33465e', ayakkabi: '#131313', sac: '#1c1410', dip: 0.8, sakal: 0.45, goz: '#38241a', boy: 0.935, em: '🏍️' },
    { ad: 'Estetikli', aciklama: 'Uzun saçlı, kaslı, burun ameliyatlı', gomlek: '#b8323a', pantolon: '#2a2a2e', ayakkabi: '#f2f2f2', taban: '#f4f3ee', sac: '#4f331b', dip: 0.8, sakal: 0.30, goz: '#4b3320', burunBant: true, boy: 1.02, em: '👃' },
    { ad: 'Küpeli', aciklama: 'Uzun boylu, 90 kilo, küpeli', gomlek: '#e07a2a', pantolon: '#2b2b33', ayakkabi: '#fafafa', taban: '#f6f5f0', sac: '#17100b', dip: 0.85, sakal: 0.40, goz: '#2e1d14', kupe: true, boy: 1.055, em: '💎' },
  ];
  const PATRON_TIP = { ad: 'Patron', gomlek: '#262b36', pantolon: '#262b36', ayakkabi: '#111', sac: '#57514b', dip: 0.8, sakal: 0.30, goz: '#33241a', yas: 0.55, kravat: '#a81c26', boy: 1.0 };
  const KURYE_TIP = { ad: 'Kurye', gomlek: '#c81e28', pantolon: '#2b2b33', ayakkabi: '#1a1a1c', taban: '#e9e8e2', sac: '#1a120c', dip: 0.85, sakal: 0.5, goz: '#38241a', yazi: true, boy: 0.99 };
  // Bekleme odasında seçilen kıyafet: üst rengi, pantolon rengi, ayakkabı, aksesuar (-1 / 'yok' = karakterin kendi hali)
  const GIYIM = {
    ust: ['#4a7cc0', '#c83a3a', '#3a9a5a', '#e0a020', '#7a4ab8', '#2a2a30', '#f2f2f0', '#e07a2a', '#2ab0b8', '#d86aa0'],
    alt: ['#2c2f38', '#41506a', '#5a4632', '#7a7a80', '#1a1a1e', '#c8b090'],
    ayk: [
      { ad: 'Siyah klasik', renk: '#151515' }, { ad: 'Kahve klasik', renk: '#5a3418' },
      { ad: 'Beyaz spor', renk: '#f2f2f2', taban: '#d8d8d6' }, { ad: 'Kırmızı spor', renk: '#d83a2a', taban: '#ffffff' }, { ad: 'Mavi spor', renk: '#2a6ac8', taban: '#ffffff' },
    ],
    aks: [{ id: 'yok', ad: 'Yok', em: '➖' }, { id: 'kravat', ad: 'Kravat', em: '👔' }, { id: 'papyon', ad: 'Papyon', em: '🎀' }, { id: 'kart', ad: 'Yaka kartı', em: '🪪' }, { id: 'kulaklik', ad: 'Kulaklık', em: '🎧' }, { id: 'saat', ad: 'Kol saati', em: '⌚' }],
  };
  function giydir(taban, giy) {
    const t = { ...taban }; if (!giy) return t;
    const ust = GIYIM.ust[giy.ust], alt = GIYIM.alt[giy.alt], ayk = GIYIM.ayk[giy.ayk]; if (ust) t.gomlek = ust; if (alt) t.pantolon = alt; if (ayk) { t.ayakkabi = ayk.renk; t.taban = ayk.taban || null; }
    const aks = GIYIM.aks[giy.aks]; if (aks && aks.id !== 'yok') t.aks = aks.id; return t;
  }
  const UZAK = { dusuk: 3.5, orta: 5, yuksek: 7.5, ultra: 12 };      // tam ayrıntılı modelin kullanıldığı uzaklık (m)

  // ---------- Hazırlık: her adım kısa, sayfa donmaz ----------
  const nefes = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
  let soz = null, hazir = false;
  function hazirla(ilerle) {
    return soz ??= (async () => {
      const nk = Model.KATMAN.length, nt = Model.veri.tip.length, n = nk + nt; let i = 0; const adim = async () => { ilerle?.(++i / n); await nefes(); };
      Model.dokuBasla(); for (let q = 0; q < nk; q++) { Model.dokuKatman(q); await adim(); } Model.dokuBitir(); for (let q = 0; q < nt; q++) { Model.geo(q); await adim(); } hazir = true; return true;
    })();
  }

  // ---------- İskelet: kemikler ve kişinin boyası tek küçük dokuda ----------
  class Iskelet {
    constructor() { this.boneMatrices = new Float32Array(1024); const t = this.boneTexture = new T.DataTexture(this.boneMatrices, 16, 16, T.RGBAFormat, T.FloatType); t.needsUpdate = true; this.boneTextureSize = 16; this.bones = []; this.boneInverses = []; this.frame = -1; }
    update() { }
    dispose() { this.boneTexture.dispose(); }
  }
  function durusYaz(K, dt) {
    const h = K.h; H.coz(h, dt, K.lod); const { R, P, t } = h, J = t.J, B = K.isk.boneMatrices;
    for (let b = 0, i = 0, r = 0, j = 0; b < NK; b++, i += 16, r += 9, j += 3) {
      const x = J[j], y = J[j + 1], z = J[j + 2]; B[i] = R[r]; B[i + 1] = R[r + 3]; B[i + 2] = R[r + 6]; B[i + 4] = R[r + 1]; B[i + 5] = R[r + 4]; B[i + 6] = R[r + 7]; B[i + 8] = R[r + 2]; B[i + 9] = R[r + 5]; B[i + 10] = R[r + 8];
      B[i + 12] = P[j] - R[r] * x - R[r + 1] * y - R[r + 2] * z; B[i + 13] = P[j + 1] - R[r + 3] * x - R[r + 4] * y - R[r + 5] * z; B[i + 14] = P[j + 2] - R[r + 6] * x - R[r + 7] * y - R[r + 8] * z; B[i + 15] = 1;
    }
    B[960] = h.kirp; B[961] = h.gozX; B[962] = h.gozY; const d = h.yT; B[1016] = d < 0.9 ? exp(-d * 5.5) : 0; B[1017] = d * 62; B[1018] = K.basGizli ? 1 : 0; B[1019] = K.iz; K.isk.boneTexture.needsUpdate = true;
  }
  // m ağını b kemiğine bağla: p bağlama uzayındaki yeri, e ölçek, d (isteğe bağlı) ek dönüş
  function bagla(K, m, b, p, e = 1, d = null) {
    const { R, P, t } = K.h, r = b * 9, q = b * 3, J = t.J, x = p[0] - J[q], y = p[1] - J[q + 1], z = p[2] - J[q + 2], M = m.matrix.elements, v = (a, c) => (d ? R[r + a * 3] * d[c] + R[r + a * 3 + 1] * d[3 + c] + R[r + a * 3 + 2] * d[6 + c] : R[r + a * 3 + c]) * e;
    M[0] = v(0, 0); M[1] = v(1, 0); M[2] = v(2, 0); M[4] = v(0, 1); M[5] = v(1, 1); M[6] = v(2, 1); M[8] = v(0, 2); M[9] = v(1, 2); M[10] = v(2, 2);
    M[12] = P[q] + R[r] * x + R[r + 1] * y + R[r + 2] * z; M[13] = P[q + 1] + R[r + 3] * x + R[r + 4] * y + R[r + 5] * z; M[14] = P[q + 2] + R[r + 6] * x + R[r + 7] * y + R[r + 8] * z; m.matrixWorldNeedsUpdate = true;
  }

  // ---------- Küçük parçalar (herkes aynı ağı kullanır) ----------
  const YOK = () => { }, _c = new T.Color();
  function birles(L) {   // [geometri, renk] → tek ağ (köşe renkli)
    const P = [], N = [], C = [], I = [], c = new T.Color(); for (const [g0, r] of L) { const g = g0.index ? g0 : g0, o = P.length / 3, p = g.attributes.position, n = g.attributes.normal; c.set(r); for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(c.r, c.g, c.b); } if (g.index) for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + o); else for (let i = 0; i < p.count; i++) I.push(i + o); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeBoundingSphere(); return g;
  }
  const mal = (o, ad) => { const m = new T.MeshStandardMaterial(o); m.name = ad; m.userData.paylasimli = true; return m; };
  // çıkartma, altındaki kumaş katmanının önünde çizilsin (model.js katmanları kameraya doğru kaydırır)
  const one = (m, d) => { m.onBeforeCompile = sh => { Gorsel.ortakEkle(sh); sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 q = projectionMatrix * vec4( mvPosition.xyz * ( 1.0 - ${d} / max( length( mvPosition.xyz ), 0.2 ) ), 1.0 ); gl_Position.z = q.z / q.w * gl_Position.w; }`); }; m.customProgramCacheKey = () => 'cikartma' + d; return m; };
  let O = null;
  function ortak() {
    if (O) return O;
    const halka = (R, r, n = 28, k = 10) => new T.TorusGeometry(R, r, k, n), kutu = (w, h, d, r = 0.002) => (typeof Sekil !== 'undefined' ? Sekil.kutu(w, h, d, r) : new T.BoxGeometry(w, h, d));
    // kulaklık: baş bandı + iki yastık (merkez 0,0,0 kulakların ortası)
    const kl = [[new T.TorusGeometry(0.099, 0.0062, 10, 36, PI).scale(1, 1.20, 2.1), 0x1a1b1e]]; for (const s of [1, -1]) { kl.push([new T.CylinderGeometry(0.031, 0.034, 0.018, 24).rotateZ(PI / 2).scale(1, 1.15, 1).translate(s * 0.103, 0, 0), 0x24262b], [new T.TorusGeometry(0.024, 0.0095, 10, 24).rotateY(PI / 2).scale(1, 1.15, 1).translate(s * 0.090, 0, 0), 0x0d0d0f], [new T.CylinderGeometry(0.020, 0.020, 0.003, 20).rotateZ(PI / 2).translate(s * 0.1135, 0, 0), 0xb9382e]); }
    // kol saati: kayış (bilek çevresi, eksen y) + kasa + kadran
    const st = [[halka(0.0305, 0.0045).rotateX(PI / 2).scale(1, 2.3, 0.86), 0x1c1512], [new T.CylinderGeometry(0.0185, 0.0190, 0.0085, 28).rotateX(PI / 2).translate(0, 0, 0.0300), 0xb7b9bc], [new T.CylinderGeometry(0.0160, 0.0160, 0.0010, 28).rotateX(PI / 2).translate(0, 0, 0.0345), 0x0f1420], [kutu(0.0016, 0.011, 0.0008, 0.0002).translate(0, 0.0045, 0.0353), 0xf2f2f0], [kutu(0.0080, 0.0014, 0.0008, 0.0002).translate(0.0035, 0, 0.0353), 0xf2f2f0], [new T.CylinderGeometry(0.0022, 0.0022, 0.004, 10).rotateZ(PI / 2).translate(0.0205, 0, 0.030), 0xb7b9bc]];
    const kp = [[halka(0.0062, 0.0011, 20, 8), 0xe2b64a], [new T.SphereGeometry(0.0021, 12, 8).translate(0, 0.0064, 0), 0xf3f6ff]];
    // tespih: 33 tane, imame ve püskül; asıldığı yer 0,0,0
    const ts = []; for (let i = 0; i < 33; i++) { const a = (i + 0.5) / 33 * 2 * PI, x = sin(a) * 0.030 * (1 + 0.25 * cos(a)), y = -0.082 + cos(a) * 0.080; ts.push([new T.SphereGeometry(0.0046, 10, 8).translate(x, y, 0.002 * sin(i * 2.1)), i % 11 === 5 ? 0xd9c07a : 0x6a2a10]); } ts.push([new T.CylinderGeometry(0.0028, 0.0042, 0.026, 10).translate(0, -0.176, 0), 0x7a3216], [new T.ConeGeometry(0.0062, 0.034, 10).translate(0, -0.203, 0), 0xb58a3a]);
    return (O = { kulaklik: birles(kl), saat: birles(st), kupe: birles(kp), tespih: birles(ts), plastik: mal({ vertexColors: true, roughness: 0.42, metalness: 0.1 }, 'aksesuar'), parlak: mal({ vertexColors: true, roughness: 0.22, metalness: 0.85 }, 'taki'), tas: mal({ vertexColors: true, roughness: 0.18, metalness: 0 }, 'tespih') });
  }
  const tuvalDoku = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  // Çıkartma: kişinin kendi ağından bir bölge alınır, üstüne resim basılır; kumaşla birlikte kıvrılır
  const cikDepo = new Map();
  function cikartma(tip, ad, liste, sec, uv, off, malzeme) {
    const k = tip + ad; if (!cikDepo.has(k)) {
      const g = Model.geo(tip), A = g.userData.aralik[liste], I = g.index.array, P = g.attributes.position.array, N = g.attributes.normal.array, SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array, X = g.attributes.zX.array, y = new Map(), p = [], n = [], u = [], si = [], sw = [], ix = [];
      for (let t = A[0]; t < A[0] + A[1]; t += 3) { const v = [I[t], I[t + 1], I[t + 2]]; if (!v.every(i => sec(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 4] / 32767, N[i * 4 + 2] / 32767, X[i * 4 + 1]))) continue; for (const i of v) { if (!y.has(i)) { y.set(i, p.length / 3); const a = [0, 1, 2].map(e => N[i * 4 + e] / 32767); p.push(P[i * 3] + a[0] * off, P[i * 3 + 1] + a[1] * off, P[i * 3 + 2] + a[2] * off); n.push(...a); u.push(...uv(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])); for (let e = 0; e < 4; e++) { si.push(SI[i * 4 + e]); sw.push(SW[i * 4 + e] / 255); } } ix.push(y.get(i)); } }
      const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(p, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); q.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4)); q.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4)); q.setIndex(ix); cikDepo.set(k, [q, malzeme()]);
    }
    return cikDepo.get(k);
  }

  // ---------- Kişi kur ----------
  function ag(K, geo, m, ad) { const s = new T.SkinnedMesh(geo, m); s.name = 'kisi-' + ad; s.skeleton = K.isk; s.bindMode = 'detached'; s.matrixAutoUpdate = false; s.raycast = YOK; s.boundingSphere = K.kure; s.boundingBox = K.geo.boundingBox; return s; }
  function ekle(K, geo, m, ad, yerlesir) { const s = new T.Mesh(geo, m); s.name = ad; s.matrixAutoUpdate = false; s.raycast = YOK; s.castShadow = s.receiveShadow = true; K.g.add(s); K.ekler.push([s, yerlesir]); return s; }
  // ölçüsüz (1.83'lük) uzaydaki nokta → bu tipin bağlama uzayı; bas: kafadaki noktalar kafa ölçüsüyle büyür
  const nk = (v, x, y, z, bas) => { const b = bas ? v.bas : 1; return [x * b * v.s, (bas ? (y - 1.590) * b + 1.590 : y) * v.s + v.dip, (bas ? (z + 0.004) * b - 0.004 : z) * v.s]; };
  function yuzeyZ(geo, x, y, r = 0.028) { const P = geo.attributes.position.array; let z = -9; for (let i = 0; i < P.length; i += 3) if (abs(P[i] - x) < r && abs(P[i + 1] - y) < r && P[i + 2] > z) z = P[i + 2]; return z < -1 ? 0.12 : z; }
  function yap(tipNo, giy) {
    const no = tipNo === 'patron' ? 6 : tipNo === 'kurye' ? 7 : TIPLER[tipNo] ? tipNo : 0, t = giydir(no === 6 ? PATRON_TIP : no === 7 ? KURYE_TIP : TIPLER[no], giy); ortak();
    const geo = Model.geo(no), h = H.kur(no), v = h.t.v, A = geo.userData.aralik, g = new T.Group(); g.name = 'kisi-' + t.ad;
    const K = { g, no, h, geo, t, isk: new Iskelet(), kure: new T.Sphere(new T.Vector3(0, 0.95, 0), 1.45), lod: 0, iz: 0, izT: 0, ekler: [], basGizli: false, tasi: false, ilk: true };
    const B = K.isk.boneMatrices, boya = (i, c, w = 1) => { _c.set(c); B[i] = _c.r; B[i + 1] = _c.g; B[i + 2] = _c.b; B[i + 3] = w; };
    boya(964, t.sac, t.sakal); boya(968, t.goz, t.dip); B[963] = v.J[Model.KN.kolL][0] / v.s; B[972] = 1 / v.s; B[973] = v.dip; B[974] = v.bas; B[975] = t.yas || 0.12; const te = v.mt.find(q => q[2] === 10); _c.set(te ? te[0] : 0xd0a080); B[976] = _c.r; B[977] = 0; B[978] = _c.g; B[979] = _c.b;
    const spor = !!t.taban, krv = no === 6 || t.aks === 'kravat'; boya(980, t.gomlek); boya(984, t.pantolon); boya(988, t.ayakkabi, spor ? 0 : 1); boya(992, t.kravat || (t.gomlek === '#c83a3a' || no === 4 ? '#1e2c4c' : '#9c2430'), krv ? 1 : 0); boya(996, no === 4 ? '#17181c' : '#7c1626', t.aks === 'papyon' ? 1 : 0); boya(1000, t.taban || '#ffffff', spor ? 1 : 0); boya(1004, t.ayakkabi, spor ? 1 : 0); boya(1008, '#15120f', spor ? 0 : 1); boya(1012, spor ? '#dcdcd8' : '#ffffff', spor ? 1 : 0);
    const govde = K.govde = ag(K, geo, Model.mal('giysi'), 'govde'), ten = K.ten = ag(K, geo, Model.mal('ten'), 'ten'); govde.castShadow = govde.receiveShadow = ten.receiveShadow = true; govde.customDepthMaterial = Model.golgeMal();
    govde.onBeforeRender = () => { const a = A[K.lod + 1]; geo.setDrawRange(a[0], a[1]); }; ten.onBeforeRender = () => { geo.setDrawRange(A[0][0], A[0][1]); }; govde.onBeforeShadow = () => { const a = A[K.lod ? 3 : 2]; geo.setDrawRange(a[0], a[1]); }; g.add(govde, ten);
    // ---- aksesuarlar ----
    const e = v.bas * v.s, bas = (x, y, z) => nk(v, x, y, z, true), J = h.t.J;
    if (t.kupe) { const p = bas(0.0800, 1.6635, -0.006), d = [0.35, 0, 0.94, 0, 1, 0, -0.94, 0, 0.35]; ekle(K, O.kupe, O.parlak, 'kupe', m => bagla(K, m, H.BAS, [p[0], p[1] - 0.0064, p[2]], 1.15, d)).userData.bas = true; }
    if (t.aks === 'kulaklik') { const p = bas(0, 1.6900, -0.008); ekle(K, O.kulaklik, O.plastik, 'kulaklik', m => bagla(K, m, H.BAS, p, e * ([1, 3, 4, 5].includes(no) ? 1.08 : 0.985))).userData.bas = true; }
    if (t.aks === 'saat') { const a = [J[H.ON[0] * 3], J[H.ON[0] * 3 + 1], J[H.ON[0] * 3 + 2]], b = [J[H.EL[0] * 3], J[H.EL[0] * 3 + 1], J[H.EL[0] * 3 + 2]], y = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), dis = new T.Vector3(0.74, 0.67, 0).addScaledVector(y, -new T.Vector3(0.74, 0.67, 0).dot(y)).normalize(), x = new T.Vector3().crossVectors(y, dis), d = [x.x, y.x, dis.x, x.y, y.y, dis.y, x.z, y.z, dis.z], uzun = [1, 3, 5].includes(no), p = [0, 1, 2].map(i => b[i] + [y.x, y.y, y.z][i] * (uzun ? 0.004 : -0.022)); ekle(K, O.saat, O.plastik, 'saat', m => bagla(K, m, H.ONT[0], p, v.s * (uzun ? 1.02 : no === 0 || no === 2 || no === 4 ? 1.13 : 1.0), d)); }
    if (t.aks === 'kart') {
      const x = 0.098 * v.s, y = 1.295 * v.s + v.dip, z = Math.max(...[0, 0.03, 0.06, 0.09].map(a => yuzeyZ(geo, x, y - a) - a * 0.10)) + 0.005, m = mal({ map: tuvalDoku(160, 240, (c, w, hh) => { c.fillStyle = '#f7f8fa'; c.fillRect(0, 0, w, hh); c.fillStyle = '#1f5fae'; c.fillRect(0, 0, w, 56); c.fillStyle = '#fff'; c.font = '800 24px Nunito, Arial'; c.textAlign = 'center'; c.fillText('PERSONEL', w / 2, 37); c.fillStyle = '#c8d2de'; c.fillRect(42, 72, 76, 84); c.fillStyle = '#7d8a9a'; c.beginPath(); c.arc(80, 104, 18, 0, 7); c.fill(); c.beginPath(); c.ellipse(80, 156, 32, 28, 0, PI, 0); c.fill(); c.fillStyle = '#26303c'; c.font = '800 20px Nunito, Arial'; c.fillText(t.ad, w / 2, 186); for (let i = 0; i < 34; i++) c.fillRect(30 + i * 3, 202, i % 3 ? 1 : 2, 24); }), roughness: 0.25 }, 'yaka-karti'), mk = mal({ vertexColors: true, roughness: 0.4 }, 'kart-kenar'); one(m, '0.0160'); one(mk, '0.0150'); K.ozel = [m, mk];
      const gg = new T.PlaneGeometry(0.054, 0.081).translate(0, -0.050, 0.0015), kn = birles([[new T.BoxGeometry(0.057, 0.084, 0.002).translate(0, -0.050, 0), 0xdde2e8], [new T.BoxGeometry(0.014, 0.020, 0.006).translate(0, 0, 0.001), 0xb9bcc0]]); K.ozelG = [gg, kn]; const f = s => bagla(K, s, H.GOGUS, [x, y, z], 1, [1, 0, 0, 0, 0.995, 0.10, 0, -0.10, 0.995]); ekle(K, gg, m, 'kart', f); ekle(K, kn, mk, 'kart-kenar', f);
    }
    if (t.tespih) K.tespih = ekle(K, O.tespih, O.tas, 'tespih', null);
    if (t.burunBant) { const c = bas(0, 1.6790, 0.095), [q, m] = cikartma(no, 'bant', 0, (x, y, z, nx, nz, s) => s === 10 && abs(x) < 0.0235 * e && abs(y - c[1]) < 0.0125 * e && z > 0.074 * e, (x, y) => [x / (0.046 * e) + 0.5, (y - c[1]) / (0.022 * e) + 0.5], 0.0011, () => { const mm = mal({ map: tuvalDoku(256, 128, (c2, w, hh) => { c2.clearRect(0, 0, w, hh); c2.fillStyle = '#f3ede2'; c2.beginPath(); c2.roundRect(8, 16, w - 16, hh - 32, 34); c2.fill(); c2.fillStyle = '#e6dccb'; c2.fillRect(88, 18, 80, hh - 36); c2.fillStyle = 'rgba(120,90,70,.20)'; for (let i = 0; i < 60; i++) c2.fillRect(14 + (i * 53) % 228, 22 + (i * 29) % 84, 2, 2); }), transparent: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, 'burun-bandi'); return one(mm, '0.0030'); }); const s = ag(K, q, m, 'bant'); s.receiveShadow = true; s.userData.bas = true; g.add(s); K.cik = [s]; }
    if (t.yazi) {
      const yz = (w, hh, ad) => () => one(mal({ map: tuvalDoku(w, hh, c => { c.clearRect(0, 0, w, hh); c.fillStyle = '#fdf9ef'; c.textAlign = 'center'; c.textBaseline = 'middle'; if (ad === 'sirt') { c.font = `900 ${hh * 0.27}px "Arial Black", Nunito, Arial`; c.fillText('METİN USTA', w / 2, hh * 0.30, w * 0.96); c.font = `900 ${hh * 0.40}px "Arial Black", Nunito, Arial`; c.fillText('KEBAP', w / 2, hh * 0.70, w * 0.9); } else { c.font = `900 ${hh * 0.34}px "Arial Black", Nunito, Arial`; c.fillText('METİN USTA', w / 2, hh * 0.32, w * 0.96); c.fillText('KEBAP', w / 2, hh * 0.72, w * 0.9); } }), transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, 'yazi'), '0.0090');
      const y1 = 1.30 * v.s + v.dip, [q1, m1] = cikartma(no, 'sirt', 1, (x, y, z, nx, nz, s) => s === 38 && nz < -0.15 && abs(x) < 0.17 && abs(y - y1) < 0.15, (x, y) => [0.5 - x / 0.29, (y - y1) / 0.155 + 0.5], 0.0016, yz(512, 272, 'sirt')), x2 = 0.098, y2 = 1.305 * v.s + v.dip, [q2, m2] = cikartma(no, 'gogus', 1, (x, y, z, nx, nz, s) => s === 38 && nz > 0.1 && abs(x - x2) < 0.09 && abs(y - y2) < 0.07, (x, y) => [(x - x2) / 0.094 + 0.5, (y - y2) / 0.046 + 0.5], 0.0016, yz(256, 128, 'gogus')); [m1, m2].forEach(m => { m.map.wrapS = m.map.wrapT = T.ClampToEdgeWrapping; }); K.cik = [ag(K, q1, m1, 'sirt-yazi'), ag(K, q2, m2, 'gogus-yazi')]; K.cik.forEach(s => { s.receiveShadow = true; g.add(s); });
    }
    g.userData = { K, boy: t.boy, tip: no }; H.ilerle(h, 0, 0, 0, 0, 0.016); h.ilk = true; durusYaz(K, 0.016); ekYaz(K, 0.016); return g;
  }
  let sal = 0;
  function ekYaz(K, dt) {
    for (const [m, f] of K.ekler) { if (m.userData.bas && K.basGizli) { m.visible = false; continue; } m.visible = K.lod < 2; if (f && m.visible) f(m); } if (K.cik) for (const s of K.cik) s.visible = !(s.userData.bas && K.basGizli) && K.lod < 2;
    if (K.tespih) { const h = K.h, M = K.tespih.matrix, y = h.is !== H.IS.yaz; K.tespih.visible = y && K.lod === 0 && !(h.yT < 2.4); if (K.tespih.visible) { H.eldeki(h, 0, M.elements); const E = M.elements, x = E[12], yy = E[13], z = E[14], a = (h.yurur ? 0.35 * sin(h.faz * 2 * PI) : 0.10 * sin(h.zaman * 2.1)), b = 0.12 * sin(h.zaman * 1.3); sal += dt; M.makeRotationFromEuler(_e.set(a, 0.5, b)); M.setPosition(x, yy - 0.004, z); K.tespih.matrixWorldNeedsUpdate = true; } }
  }
  const _e = new T.Euler();

  // ---------- Her kare ----------
  function guncelle(g, durum, dt, hiz = 0, uzaklik = 2) {
    const K = g.userData.K, h = K.h; dt = min(dt, 0.1); const sn = durum === 'sinsi' ? 1 : 0, yr = durum === 'yuru' || sn; h.sinsi += (sn - h.sinsi) * (1 - exp(-dt / 0.16)); h.tasi += ((K.tasi ? 1 : 0) - h.tasi) * (1 - exp(-dt / 0.12)); if (K.ilk) { K.ilk = false; h.tasi = K.tasi ? 1 : 0; h.ilk = true; }
    H.gecis(h, yr ? (h.yurur || h.v > 0.25 ? 'yuru' : 'dur') : durum); H.ilerle(h, g.position.x, g.position.y, g.position.z, g.rotation.y, dt, null);
    if (K.izT > 0) { K.izT = max(0, K.izT - dt); K.iz = min(1, K.izT / 3) * min(1, (K.izSure - K.izT) / 0.08 + 0.2); } else K.iz = 0;
    const yk = UZAK[typeof Gorsel === 'undefined' ? 'yuksek' : Gorsel.kalite] || 8; K.lod = uzaklik < (K.lod === 0 ? yk + 0.5 : yk - 0.5) ? 0 : 1; K.ten.visible = K.lod === 0; durusYaz(K, dt); ekYaz(K, dt); ayakGolge(K);
  }
  // ---------- Şaplak ----------
  // y: hedef ensenin yüksekliği (m), z: aradaki uzaklık (m)
  function saplakAt(g, y = 1.5, z = 1.0) { const h = g.userData.K.h; h.vT = 0; h.vY = y; h.vZ = z; }
  function saplakYe(g, yon = 1, sure = 9) { const K = g.userData.K; K.h.yT = 0; K.h.yYon = yon; K.izT = K.izSure = sure; }
  // ensenin dünya üstündeki yeri
  function ense(g, o = new T.Vector3()) { const h = g.userData.K.h, v = h.t.v, p = nk(v, 0, 1.562, -0.082, true), a = [0, 0, 0]; H.nokta(h, H.BAS, p[0], p[1], p[2], a); g.updateMatrixWorld(); return o.set(...a).applyMatrix4(g.matrixWorld); }
  function goz(g, o = new T.Vector3()) { const h = g.userData.K.h, v = h.t.v, p = nk(v, 0, 1.6955, 0.085, true), a = [0, 0, 0]; H.nokta(h, H.BAS, p[0], p[1], p[2], a); g.updateMatrixWorld(); return o.set(...a).applyMatrix4(g.matrixWorld); }
  // iki avucun ortası (kişinin kendi uzayında)
  function eller(g, o = new T.Vector3()) { const h = g.userData.K.h, a = [0, 0, 0], b = [0, 0, 0]; H.nokta(h, H.EL[0], ...h.t.AV[0], a); H.nokta(h, H.EL[1], ...h.t.AV[1], b); return o.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); }
  function basGizle(g, v) { g.userData.K.basGizli = v; }
  function tasi(g, v) { g.userData.K.tasi = v; }

  // ---------- Ayak altındaki yumuşak gölge: herkes tek çizimde ----------
  const AG_EN = 12, agKim = []; let agTop = null;
  function agSakla(i) { const M = agTop.instanceMatrix.array, j = i * 16; M[j] = M[j + 2] = M[j + 5] = M[j + 8] = M[j + 10] = 0; agTop.instanceMatrix.needsUpdate = true; }
  function ayakGolge(K) {
    const g = K.g, h = K.h; if (!g.parent || g.parent.userData.kucuk) return;
    if (!agTop) {
      const n = 64, v = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = max(0, min(1, (1 - Math.hypot((i + 0.5) / n * 2 - 1, (j + 0.5) / n * 2 - 1)) * 1.25)), q = (j * n + i) * 4; v[q] = v[q + 1] = v[q + 2] = Math.round(255 * a * a * (3 - 2 * a)); v[q + 3] = 255; }
      const doku = new T.DataTexture(v, n, n, T.RGBAFormat); doku.magFilter = doku.minFilter = T.LinearFilter; doku.needsUpdate = true;
      agTop = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: doku, transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.OneMinusSrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false, fog: false }), AG_EN);
      agTop.name = 'ayak-golgeleri'; agTop.frustumCulled = false; agTop.raycast = YOK; agTop.renderOrder = 1; agTop.count = 0; agTop.instanceMatrix.setUsage(T.DynamicDrawUsage); agTop.instanceColor = new T.InstancedBufferAttribute(new Float32Array(AG_EN * 3).fill(0.5), 3);
      agTop.onBeforeRender = () => { for (let i = 0; i < agKim.length; i++) { const k = agKim[i]; if (k && !(k.g.visible && k.g.parent) && agTop.instanceMatrix.array[i * 16 + 5]) agSakla(i); } };
    }
    if (agTop.parent !== g.parent) g.parent.add(agTop);
    if (K.agNo === undefined) { let i = agKim.indexOf(null); if (i < 0) i = agKim.length; if (i >= AG_EN) return; agKim[i] = K; K.agNo = i; agTop.count = agKim.length; }
    if (!g.visible) { agSakla(K.agNo); return; }
    const ot = h.is === H.IS.yaz || h.is === H.IS.oturBos || h.is === H.IS.arka, w = ot ? 1.05 : 0.78, l = ot ? 1.25 : 0.88, t = ot ? 0.18 : 0.03, c = cos(g.rotation.y), q = sin(g.rotation.y), M = agTop.instanceMatrix.array, j = K.agNo * 16, p = g.position;
    M[j] = c * w; M[j + 2] = -q * w; M[j + 5] = 1; M[j + 8] = q * l; M[j + 10] = c * l; M[j + 12] = p.x + q * t; M[j + 13] = 0.012; M[j + 14] = p.z + c * t; M[j + 15] = 1; agTop.instanceMatrix.needsUpdate = true;
  }
  function sil(g) { const K = g?.userData.K; if (!K || !K.isk) return; K.isk.dispose(); K.ozel?.forEach(m => { m.map?.dispose(); m.dispose(); }); K.ozelG?.forEach(x => x.dispose()); if (K.agNo !== undefined) { agKim[K.agNo] = null; agSakla(K.agNo); K.agNo = undefined; } g.removeFromParent(); g.clear(); K.isk = null; }
  return { TIPLER, GIYIM, get hazir() { return hazir; }, hazirla, yap, guncelle, saplakAt, saplakYe, ense, goz, eller, basGizle, tasi, sil };
})();
