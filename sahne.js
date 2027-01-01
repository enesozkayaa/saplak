// =============================================================
// Şaplak - OFİS SAHNESİ
// Görüntü motoru gorsel.js'te, eşyalar esya.js'te, pencereden görünen şehir sehir.js'te; burada hepsi kurulur.
// Gün ışığı oyunun saatine bağlıdır: 08:00'de güneş bir yandan girer, öğlen yükselir, 17:00'ye doğru oda kızarır.
// =============================================================
const Sahne = (() => {
  const T = THREE, O = Ofis, { sin, cos, PI, max, min, abs, exp } = Math;
  const RENKLER = [0xe8504a, 0x3a8ae8, 0x4ac060, 0xe8b020, 0xa050e0, 0x20c0c0], KAPI = Esya.KAPI;
  let scene, camera, patronKoltuk = null, kapiMentese = null, kapiAci = 0, zaman = 0, gunDk = -99;
  const ekranlar = [], koltukG = [], masaGruplari = [], yemekler = [], saatler = [], efektler = [], gizliler = [];
  const boyutla = () => { const c = Gorsel.ren.domElement; camera.aspect = (c.clientWidth || innerWidth) / (c.clientHeight || innerHeight); camera.updateProjectionMatrix(); Gorsel.boyutla(); };

  function kur(canvas) {
    Gorsel.kur(canvas); scene = new T.Scene(); camera = new T.PerspectiveCamera(62, 1, 0.05, 1200); camera.position.set(3, 2.2, 5); camera.lookAt(0, 1, 0); scene.add(camera);
    Gorsel.isikKur(scene, { lamba: [1, 3.14, 0] }); Gorsel.ayar.kenar = 0.30; Gorsel.ayar.parlama = 0.045; boyutla(); addEventListener('resize', boyutla); Gorsel.dinleyen.push((a, b) => { if (a.doku !== b.doku) Doku.yenile(); else Doku.gurultuKur(); ortamT = 0.5; });
  }
  // Ağır kurulum adım adım yapılır; her adımdan sonra sayfa nefes alır
  const nefes = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
  let soz = null; function hazirla(ilerle) {
    return soz ??= (async () => {
      const L = [() => { Doku.gurultuKur(); Esya.malzemeler(); isikYukle(); }, () => Sehir.kur(scene), () => Esya.oda(scene), () => { kapiMentese = Esya.kapi(scene); }, masalar, () => { Esya.patron(scene); patronKoltuk = Esya.sandalye(true); patronKoltuk.position.set(O.PATRON.koltuk.x, 0, O.PATRON.koltuk.z); patronKoltuk.rotation.y = O.PATRON.sirtYaw; scene.add(patronKoltuk); }, () => Esya.cihazlar(scene), () => { Esya.bitki(-8.58, 5.62, 1); Esya.bitki(-8.58, -5.62, 2); }, () => Esya.inekTablosu(scene, 3.55, 1.60, 6.485), duvardakiler, () => { parcacikKur(); Esya.bosalt(scene, new Set(['hali', 'tavan', 'panel', 'cam', 'su', 'tul', 'neon'])); gun(16.1 * 60); isikAyarla(seviye); }, ortam];
      for (let i = 0; i < L.length; i++) { L[i](); ilerle?.((i + 1) / L.length); await nefes(); } return true;
    })();
  }
  function masalar() {
    Esya.masa(); O.KOLTUKLAR.forEach(k => {
      const g = new T.Group(); g.position.set(k.x, O.MASA.h, Math.sign(k.z) * O.MASA.z2); g.rotation.y = k.yaw; g.updateMatrix(); scene.add(g); masaGruplari[k.no] = g; Esya.bilgisayar(k.no, g.matrix.clone());
      const c = document.createElement('canvas'); c.width = 512; c.height = 306; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const e = new T.Mesh(new T.PlaneGeometry(0.600, 0.346), new T.MeshBasicMaterial({ map: t })); e.position.set(0, 0.424, 0.4622); e.rotation.y = PI; g.add(e); ekranlar[k.no] = { c, t, m: e.material, durum: null }; ekranCiz(k.no, 'kapali');
      const y = Esya.yemek(); g.add(y); yemekler.push(y); const s = Esya.sandalye(false); s.position.set(k.x, 0, k.z); s.rotation.y = k.yaw; scene.add(s); koltukG[k.no] = s;
      const no = Esya.tuval(128, 128, (q, W) => { q.fillStyle = '#' + new T.Color(RENKLER[k.no]).getHexString(); q.beginPath(); q.arc(64, 64, 62, 0, 7); q.fill(); q.fillStyle = '#fff'; q.font = '900 84px Nunito, Arial'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(k.no + 1, 64, 70); }); const l = Esya.levha(scene, no, 0.075, 0.075, new T.Matrix4(), { saydam: true, puruz: 0.5 }); scene.remove(l); l.position.set(0.22, 0.0016, 0.045); l.rotation.set(-PI / 2, 0, PI); g.add(l);
    });
  }
  let ayinCerceve = null, ayinAnahtar = null;
  function duvardakiler() {
    Esya.neon(O.ODA.x1, 2.0, 4.3); saatler.push(Esya.saat(scene, -8.995, 2.52, -2.45, PI / 2), Esya.saat(scene, 8.995, 2.52, -2.4, -PI / 2));
    // beyaz tahta
    const S = Sekil, K = Esya.koy, x = 8.985; K('parlak', S.kutu(0.018, 1.20, 2.6, 0.003), S.yer(x, 1.62, 2.6), 0xfbfbf9); [[1.235, 0.03, 2.66, 0], [0.005, 0.03, 2.66, -0.615]].forEach(([, h, w, y], i) => K('metal', S.kutu(0.030, h, w, 0.004), S.yer(x - 0.004, 1.62 + (i ? -0.615 : 0.615), 2.6), 0xb9bcc0)); [-1, 1].forEach(s => K('metal', S.kutu(0.030, 1.26, 0.03, 0.004), S.yer(x - 0.004, 1.62, 2.6 + s * 1.315), 0xb9bcc0)); K('metal', S.kutu(0.075, 0.012, 0.9, 0.004), S.yer(x - 0.04, 1.00, 2.6), 0xb9bcc0); [0xc8281e, 0x1c55b0, 0x1a7a3a].forEach((c, i) => K('plastik', S.silindir(0.009, 0.009, 0.13, 10), S.yer(x - 0.045, 1.015, 2.35 + i * 0.17, Math.PI / 2), c)); K('kece', S.kutu(0.045, 0.035, 0.11, 0.006), S.yer(x - 0.045, 1.024, 2.95), 0x2a3a5a);
    Esya.levha(scene, Esya.tuval(1024, 480, (g, W, H) => { const yz = (s, a, b, f, r, q = 0) => { g.save(); g.translate(a, b); g.rotate(q); g.fillStyle = r; g.font = `700 ${f}px "Segoe Print", "Comic Sans MS", Nunito, cursive`; g.fillText(s, 0, 0); g.restore(); }; yz('HEDEF: %200 BÜYÜME!', 60, 120, 76, '#c0202a', -0.02); g.strokeStyle = '#c0202a'; g.lineWidth = 6; g.beginPath(); g.moveTo(66, 142); g.quadraticCurveTo(480, 126, 900, 136); g.stroke(); yz('MOLA YOK', 90, 260, 84, '#1c55b0', -0.03); g.strokeStyle = '#1c1e22'; g.lineWidth = 5; g.strokeRect(600, 206, 56, 50); g.beginPath(); g.arc(664, 230, 16, -1.3, 1.3); g.stroke(); g.strokeStyle = '#c0202a'; g.lineWidth = 9; g.beginPath(); g.moveTo(580, 190); g.lineTo(696, 276); g.moveTo(696, 190); g.lineTo(580, 276); g.stroke(); g.strokeStyle = '#1a7a3a'; g.lineWidth = 6; g.beginPath(); g.moveTo(80, 430); g.lineTo(200, 400); g.lineTo(300, 415); g.lineTo(420, 350); g.lineTo(520, 365); g.lineTo(610, 300); g.stroke(); g.beginPath(); g.moveTo(610, 300); g.lineTo(580, 306); g.moveTo(610, 300); g.lineTo(604, 332); g.stroke(); yz('süt ↑', 640, 330, 40, '#1a7a3a'); yz('toplantı her gün!!', 620, 420, 38, '#1c1e22', 0.03); }), 2.5, 1.17, S.yer(x - 0.0105, 1.62, 2.6, 0, -PI / 2), { saydam: true, puruz: 0.5 });
    // güney duvarı: esprili ofis afişleri
    [['TAKIM RUHU', 'Biri vurur, hepimiz susarız.', '#1d4e6b', '🤝'], ['ARKANI KOLLA', 'Ense bir kere kızarır.', '#8c2f22', '👀'], ['MESAİ KUTSALDIR', 'Patron her an arkanda olabilir.', '#2f5d3a', '⏰']].forEach(([a, b, c, e], i) => { const X = -5.9 + i * 2.1, zz = 6.49; K('plastik', S.kutu(0.86, 1.16, 0.022, 0.004), S.yer(X, 1.66, zz), 0x1c1e21); Esya.levha(scene, Esya.tuval(640, 880, (g, W, H) => { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#f3ede0'); q.addColorStop(1, '#e4dbc8'); g.fillStyle = q; g.fillRect(0, 0, W, H); g.fillStyle = c; g.fillRect(0, 0, W, 610); g.fillStyle = '#ffffff16'; for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(W / 2, 330, 60 + k * 62, 0, 7); g.fill(); } g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '300px "Segoe UI Emoji", "Noto Color Emoji", Arial'; g.fillText(e, W / 2, 330); g.fillStyle = c; let f = 92; g.font = `900 ${f}px Nunito, "Segoe UI", Arial`; f *= min(1, 560 / g.measureText(a).width); g.font = `900 ${f}px Nunito, "Segoe UI", Arial`; g.fillText(a, W / 2, 706); g.fillStyle = '#3a342c'; g.font = '700 34px Nunito, "Segoe UI", Arial'; g.fillText(b, W / 2, 796, 570); }), 0.80, 1.10, S.yer(X, 1.66, zz - 0.0125, 0, PI), { puruz: 0.42 }); });
    // ayın elemanı
    { const a = -8.985, q = (w, h, z, y) => K('ahsap', S.kutu(0.035, h, w, 0.008), S.yer(a, 1.75 + y, 2.15 + z), 0xb8863c); q(0.64, 0.05, 0, 0.375); q(0.64, 0.05, 0, -0.375); q(0.05, 0.80, 0.295, 0); q(0.05, 0.80, -0.295, 0); ayinCerceve = Esya.levha(scene, Esya.yaziDoku('AYIN\nELEMANI\n?', 0.54, 0.7, '#f8f0d8', '#5a3a10'), 0.54, 0.7, S.yer(a + 0.004, 1.75, 2.15, 0, PI / 2), { puruz: 0.35 }); }
  }

  // ================= Hazır ışık =================
  // Küme sırası (isik-veri.js): 0 gök, 1 tavan panelleri, 2-4 sabah/öğle/akşam güneşi. Güneşinki saate göre karıştırılır.
  let hac = null;
  function isikYukle() {
    if (typeof IsikVeri === 'undefined') return; const V = IsikVeri, [nx, ny, nz] = V.n, n = nx * ny * nz, b = atob(V.b), d = new Uint8Array(b.length), U = Gorsel.ORTAK; for (let i = 0; i < d.length; i++) d[i] = b.charCodeAt(i);
    const A = new Uint8Array(n * 12), C = new Uint8Array(n * 12).fill(255), doku = v => { const t = new T.Data3DTexture(v, nx, nz, ny * 3); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
    const koy = (k, s) => { for (let i = 0; i < n; i++) { const o = (s * n + i) * 7, q = (k * n + i) * 4; for (let j = 0; j < 4; j++) A[q + j] = d[o + j]; for (let j = 0; j < 3; j++) C[q + j] = d[o + 4 + j]; } }; koy(0, 0); koy(2, 1); koy(1, 3);
    U.zHacA.value = doku(A); U.zHacC.value = doku(C); U.zHac0.value.set(V.a[0], V.a[2], V.a[1]); U.zHac1.value.set(1 / (V.b1[0] - V.a[0]), 1 / (V.b1[2] - V.a[2]), 1 / (V.b1[1] - V.a[1])); U.zHac2.value.set(0.5 / nx, 0.5 / nz, 0.5 / ny); U.zHacN.value = 1; U.zHacVar.value = 1; hac = { d, A, C, n, k: V.k, nx, ny, nz, V, sun: max(V.k[2], V.k[3], V.k[4]) };
  }
  function gunesKaristir(a, b, w) { if (!hac) return; const { d, A, C, n, k, sun } = hac; for (let i = 0; i < n; i++) { const p = (a * n + i) * 7, q = (b * n + i) * 7, L1 = (d[p + 3] / 255) ** 2 * k[a] * (1 - w), L2 = (d[q + 3] / 255) ** 2 * k[b] * w, L = L1 + L2 || 1e-9, o = (n + i) * 4; for (let j = 0; j < 3; j++) { A[o + j] = (d[p + j] * L1 + d[q + j] * L2) / L; C[o + j] = (d[p + 4 + j] * L1 + d[q + 4 + j] * L2) / L; } A[o + 3] = 255 * Math.sqrt(min(1, L / sun)); } Gorsel.ORTAK.zHacA.value.needsUpdate = Gorsel.ORTAK.zHacC.value.needsUpdate = true; }

  // ================= Günün saati =================
  // dakika · güneşin yönü (°) · yüksekliği · rengi · gücü · ufuk · tepe · içeri giren gök · pozlama · gece ışığı
  const AN = [
    [480, 42, 24, [1.00, 0.80, 0.56], 15, [1.55, 1.50, 1.42], [0.26, 0.52, 1.05], [8.2, 8.6, 9.4], 0.94, 0.05],
    [750, 0, 40, [1.00, 0.94, 0.84], 19, [1.50, 1.72, 1.95], [0.20, 0.48, 1.15], [9.4, 10.4, 11.8], 0.88, 0],
    [930, -30, 27, [1.00, 0.82, 0.58], 16, [1.50, 1.48, 1.38], [0.22, 0.47, 1.05], [8.6, 8.8, 9.2], 0.93, 0.05],
    [1020, -44, 15, [1.00, 0.55, 0.24], 14, [2.10, 1.22, 0.62], [0.30, 0.38, 0.78], [8.0, 6.4, 5.6], 1.02, 0.45],
  ], YONAZ = [42, 0, -44], SEV = { az: [0.10, 1.22], orta: [1, 1], cok: [1.6, 0.98] };
  let seviye = 'orta', lamK = 1, ortamT = 0, ortamDk = -999; const _v = new T.Vector3();
  function gun(dk) {
    dk = max(480, min(1020, dk)); gunDk = dk; let i = 0; while (i < AN.length - 2 && dk > AN[i + 1][0]) i++; const a = AN[i], b = AN[i + 1], k = (dk - a[0]) / (b[0] - a[0]), s = (p, q) => p + (q - p) * k, r = n => [0, 1, 2].map(j => s(a[n][j], b[n][j])), az = s(a[1], b[1]) * PI / 180, el = s(a[2], b[2]) * PI / 180, rk = r(3), gc = s(a[4], b[4]), U = Gorsel.ORTAK, S = Sehir.U;
    _v.set(sin(az) * cos(el), sin(el), -cos(az) * cos(el)); Gorsel.gunesYon(_v); Gorsel.gunes.color.setRGB(...rk); Gorsel.gunes.intensity = gc; S.zGY.value.copy(_v); S.zGR.value.setRGB(...rk).multiplyScalar(gc * 0.165); S.zUfuk.value.setRGB(...r(5)).multiplyScalar(1.22); S.zTepe.value.setRGB(...r(6)); S.zGece.value = s(a[9], b[9]);
    const A = s(a[1], b[1]), q = A > YONAZ[1] ? [0, 1, (YONAZ[0] - A) / 42] : [1, 2, -A / 44]; gunesKaristir(q[0] + 2, q[1] + 2, max(0, min(1, q[2]))); const SK = hac ? [hac.k[0], hac.sun, hac.k[1]] : [1, 1, 1]; U.zSet.value[0].setRGB(...r(7)).multiplyScalar(SK[0]); U.zSet.value[1].setRGB(...rk.map(v => v * gc * SK[1])); U.zGokA.value.setRGB(...r(5)).multiplyScalar(0.5);
    const [lk, pz] = SEV[seviye]; lamK = lk; U.zSet.value[2].setRGB(1.0, 0.955, 0.88).multiplyScalar(17 * lk * SK[2]); Gorsel.lamba.color.setRGB(1.0, 0.95, 0.87); Gorsel.lamba.intensity = 4.2 * lk; Esya.M.panel.color.setRGB(4.2 * lk + 0.35, 4.05 * lk + 0.35, 3.75 * lk + 0.35); Gorsel.ayar.poz = s(a[8], b[8]) * pz; Gorsel.ayar.toz = 0.010; Gorsel.RENK.g.set(0.985, 0.99, 1.02, 1.03); Gorsel.RENK.i.set(1.015, 1.0, 0.975, 1);
    if (abs(dk - ortamDk) > 90) ortamT = 0.05;
  }
  function isikAyarla(s) { seviye = SEV[s] ? s : 'orta'; if (gunDk < 0 || !Esya.M.panel) return; gun(gunDk); ortamT = 0.05; }
  // parlak yüzeylerdeki yansıma: odanın içinden çekilir
  function olc(x, y, z) { if (!hac) return 1; const { A, n, nx, ny, nz, V } = hac, f = (v, i, m) => max(0, min(m - 1, Math.round((v - V.a[i]) / (V.b1[i] - V.a[i]) * (m - 1)))), k = (f(y, 1, ny) * nz + f(z, 2, nz)) * nx + f(x, 0, nx), S = Gorsel.ORTAK.zSet.value; let t = 0; for (let s = 0; s < 3; s++) t += (A[(s * n + k) * 4 + 3] / 255) ** 2 * (S[s].r * 0.3 + S[s].g * 0.59 + S[s].b * 0.11); return max(1e-4, t); }
  function ortam() { ortamDk = gunDk; const L = [...gizliler]; scene.traverse(o => { if (o.isSprite || /^(kisi|ayak)/.test(o.name)) L.push(o); }); Gorsel.ortamCek(scene, [1.0, 1.9, 2.4], L); Gorsel.ORTAK.zYansO.value = olc(1, 1.9, 2.4) * 0.9; scene.environmentIntensity = 1; }

  // ================= Saat, kapı, yazıcılar, ekranlar =================
  function kapiAc(k) { kapiAci = max(0, min(1, k)); if (kapiMentese) { const e = kapiAci * kapiAci * (3 - 2 * kapiAci); kapiMentese.rotation.y = e * 1.5; } }
  let sonDk = -1; function saatAyarla(dk) { if (dk === sonDk) return; sonDk = dk; saatler.forEach(([s, d]) => { s.rotation.z = -(dk / 60 % 12) / 12 * PI * 2; d.rotation.z = -(dk % 60) / 60 * PI * 2; }); if (abs(dk - gunDk) >= 2) gun(dk); }
  function yaziciDurum(kagit, cikti) { const Y = Esya.OYNAK.yazici; if (!Y) return; Y.kagit.visible = kagit > 0; Y.kagit.scale.y = max(0.1, kagit / 10); Y.kagit.position.y = 1.006 + 0.03 * max(0.1, kagit / 10); Y.cikti.visible = cikti > 0; Y.isik.material.color.setRGB(...(kagit > 0 ? [0.3, 2.6, 0.6] : [3.4, 0.35, 0.2])); }
  const baski = { t: 0 }; function baskiGuncelle(durum, ilerleme, dt = 0) {
    const B = Esya.OYNAK.baski; if (!B) return; baski.t += dt; const p = durum === 'hazir' ? 1 : durum === 'basiyor' ? max(0.03, min(1, ilerleme)) : 0; B.parca.visible = p > 0; B.parca.scale.y = max(0.03, p); const yk = 0.85 + 0.17 * p + 0.034;
    if (durum === 'basiyor') { B.kol.position.y = B.kafa.position.y = yk; B.kafa.position.x = 1.5 + sin(baski.t * 7) * 0.085; B.kol.position.z = B.kafa.position.z = -6.08 + cos(baski.t * 5.3) * 0.08; } else { B.kafa.position.x = 1.5; B.kol.position.z = B.kafa.position.z = -6.2; B.kol.position.y = B.kafa.position.y = 1.2; }
    B.isik.material.color.setRGB(...(durum === 'basiyor' ? [3.2, 1.3, 0.2] : durum === 'hazir' ? (sin(baski.t * 8) > 0 ? [0.4, 3.2, 0.7] : [0.05, 0.3, 0.1]) : [0.5, 1.5, 2.8]));
  }
  function telefonEkle(no) { const m = masaGruplari[no]; if (!m) return null; const t = Esya.telefon(); t.g.position.set(-0.62, 0.001, 0.12); t.g.rotation.y = 0.25; m.add(t.g); return t; }
  function telefonKaldir(t) { t?.g?.parent?.remove(t.g); }
  function yemekGoster(v) { yemekler.forEach(y => { y.visible = v; }); }
  function ayinElemani(resimUrl, ad, unvan) {
    if (!ayinCerceve) return; const an = (resimUrl || '').length + '|' + ad + '|' + unvan; if (an === ayinAnahtar) return; ayinAnahtar = an;
    const ciz = img => { const t = Esya.tuval(540, 700, g => { g.scale(2, 2); g.fillStyle = '#f8f0d8'; g.fillRect(0, 0, 270, 350); g.strokeStyle = '#c8a040'; g.lineWidth = 5; g.strokeRect(8, 8, 254, 334); g.fillStyle = '#8a5a10'; g.font = '900 28px Nunito, Arial'; g.textAlign = 'center'; g.fillText('⭐ AYIN ELEMANI ⭐', 135, 42, 244); if (img) { const q = g.createLinearGradient(0, 58, 0, 263); q.addColorStop(0, '#8fb0cc'); q.addColorStop(1, '#dfe8f0'); g.fillStyle = q; g.fillRect(45, 58, 180, 205); const o = img.width / img.height, w = min(img.width, img.width), h = w * 205 / 180; g.drawImage(img, 0, 0, w, min(img.height, h), 45, 58, 180, 205 * min(1, img.height / h)); } else { g.font = '900 120px Nunito, Arial'; g.fillText('?', 135, 220); } g.fillStyle = '#3a2a10'; g.font = '900 30px Nunito, Arial'; g.fillText(ad || '', 135, 298, 240); if (unvan) { g.font = '800 20px Nunito, Arial'; g.fillStyle = '#8a5a10'; g.fillText(unvan, 135, 326, 240); } }); ayinCerceve.material.map?.dispose(); ayinCerceve.material.map = t; ayinCerceve.material.needsUpdate = true; };
    if (resimUrl) { const img = new Image(); img.onload = () => ciz(img); img.onerror = () => ciz(null); img.src = resimUrl; } else ciz(null);
  }
  function ekranCiz(no, durum) {
    const e = ekranlar[no]; if (!e || e.durum === durum) return; e.durum = durum; const g = e.c.getContext('2d'), W = 512, H = 306, r = Math.random; g.setTransform(1, 0, 0, 1, 0, 0);
    if (durum === 'kapali') { g.fillStyle = '#07090c'; g.fillRect(0, 0, W, H); e.m.color.setScalar(0.35); }
    else {
      const q = g.createLinearGradient(0, 0, W, H); q.addColorStop(0, '#123f8a'); q.addColorStop(0.6, '#2f86d0'); q.addColorStop(1, '#7cc6ea'); g.fillStyle = q; g.fillRect(0, 0, W, H); g.fillStyle = '#0a1420cc'; g.fillRect(0, H - 24, W, 24); for (let i = 0; i < 7; i++) { g.fillStyle = ['#3d8bfd', '#f2b632', '#35b36a', '#d9534f', '#d97757', '#8f6ad8', '#e8e8e8'][i]; g.beginPath(); g.roundRect(170 + i * 24, H - 20, 16, 16, 4); g.fill(); } g.fillStyle = '#dfe8f2'; g.font = '600 11px Arial'; g.fillText('mesai', W - 42, H - 8);
      const pen = (x, y, w, h, c) => { g.fillStyle = '#0004'; g.fillRect(x + 5, y + 6, w, h); g.fillStyle = '#fbfbfb'; g.fillRect(x, y, w, h); g.fillStyle = c; g.fillRect(x, y, w, 20); g.fillStyle = '#fff'; [0, 1, 2].forEach(i => g.fillRect(x + w - 16 - i * 16, y + 7, 7, 7)); };
      if (durum === 'is') { pen(28, 18, 310, 234, '#1f6f45'); for (let i = 0; i < 11; i++) { g.fillStyle = i % 2 ? '#eef4f0' : '#fff'; g.fillRect(28, 48 + i * 18, 310, 18); g.fillStyle = '#5a6a62'; g.fillRect(38, 54 + i * 18, 40 + r() * 60, 5); g.fillRect(150, 54 + i * 18, 20 + r() * 40, 5); g.fillRect(230, 54 + i * 18, 20 + r() * 40, 5); } pen(296, 70, 190, 140, '#2a5fd0'); [40, 62, 50, 80, 96].forEach((h, i) => { g.fillStyle = i === 4 ? '#e8743a' : '#5b9bf0'; g.fillRect(314 + i * 32, 196 - h, 20, h); }); }
      if (durum === 'claude') { g.fillStyle = '#0004'; g.fillRect(65, 20, 390, 246); g.fillStyle = '#f5f0e6'; g.fillRect(60, 14, 390, 246); g.fillStyle = '#d97757'; for (let i = 0; i < 8; i++) { g.save(); g.translate(92, 46); g.rotate(i * PI / 4); g.fillRect(-2.5, 0, 5, 14); g.restore(); } g.fillStyle = '#3a342c'; g.font = '700 20px Georgia, serif'; g.fillText('Hallediyorum…', 116, 53); g.fillStyle = '#6a6258'; for (let i = 0; i < 7; i++) g.fillRect(84, 78 + i * 20, 170 + r() * 160, 7); g.strokeStyle = '#d8cfc0'; g.lineWidth = 2; g.strokeRect(84, 224, 340, 24); }
      e.m.color.setScalar(1.55);
    }
    e.t.needsUpdate = true;
  }

  // ================= Etiketler, baloncuklar =================
  const sprite = (c, w, h, sira) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, depthWrite: false, transparent: true, color: new T.Color(4.2, 4.2, 4.2) })); s.scale.set(w, h, 1); s.renderOrder = sira; scene.add(s); yazilar.add(s); return s; };
  // yazılar yaklaşınca ekranı kaplamasın, uzaklaşınca kaybolmasın
  const yazilar = new Set(); function yaziBoy() { const c = camera.position; yazilar.forEach(s => { if (!s.parent) { yazilar.delete(s); return; } if (s.userData.sabit) return; const o = s.userData.o || 1, k = max(0.16, min(1.5, c.distanceTo(s.position) / 4.6)); s.scale.multiplyScalar(k / o); s.userData.o = k; }); }
  function etiketYap(yazi, renk = '#ffffff') { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.font = '900 62px Nunito, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = min(500, g.measureText(yazi).width + 52); g.fillStyle = '#0a0d12b8'; g.beginPath(); g.roundRect((512 - w) / 2, 18, w, 92, 30); g.fill(); g.fillStyle = renk; g.fillText(yazi, 256, 67, 460); return sprite(c, 0.86, 0.215, 10); }
  function baloncuk(yazi) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 320; const g = c.getContext('2d'); g.scale(2, 2); g.font = '900 36px Nunito, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.strokeStyle = '#1c1e22'; g.lineWidth = 5; g.beginPath(); g.roundRect(10, 10, 492, 110, 34); g.fill(); g.stroke(); g.beginPath(); g.moveTo(230, 117); g.lineTo(256, 152); g.lineTo(282, 117); g.fill(); g.fillStyle = '#b81a24';
    const kel = yazi.split(' '); let s1 = '', s2 = ''; kel.forEach(k => { if (g.measureText(s1 + ' ' + k).width < 460 && !s2) s1 = (s1 ? s1 + ' ' : '') + k; else s2 = (s2 ? s2 + ' ' : '') + k; }); if (s2) { g.font = '900 30px Nunito, Arial'; g.fillText(s1, 256, 46, 470); g.fillText(s2, 256, 86, 470); } else g.fillText(s1, 256, 65, 470); return sprite(c, 2.0, 0.625, 11);
  }
  function spriteSil(s) { if (!s) return; scene.remove(s); s.material.map?.dispose(); s.material.dispose(); }

  // ================= Parçacıklar: ter damlası, uçan kağıt, kahve buharı =================
  const DAM = 60, KAG = 36, dam = [], kag = []; let damM = null, kagM = null, buhar = null; const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3();
  function parcacikKur() {
    damM = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshStandardMaterial({ color: 0xdff2ff, roughness: 0.05, transparent: true, opacity: 0.75 }), DAM); kagM = new T.InstancedMesh(Sekil.egrit(new T.PlaneGeometry(0.21, 0.297, 4, 6).rotateX(-PI / 2), (x, y, z) => [x, y + 0.02 * sin(z * 12) + 0.014 * (x / 0.1) ** 2, z]), Doku.ortak('boya', { cift: true, renk: 0xffffff, puruz: 1, normal: 0.4 }), KAG); [damM, kagM].forEach(m => { m.count = 0; m.frustumCulled = false; m.name = 'kisi-parcacik'; scene.add(m); }); kagM.castShadow = true;
    const n = 26, f = new Float32Array(n * 3), F = new Float32Array(n), r = Sekil.rastgele(2); for (let i = 0; i < n; i++) F[i] = r(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(f, 3)); g.setAttribute('zF', new T.BufferAttribute(F, 1)); buhar = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { zZaman: Gorsel.ORTAK.zZaman, zY: { value: new T.Vector3(...Esya.OYNAK.kahve) }, zB: { value: 800 } }, vertexShader: 'attribute float zF; uniform float zZaman, zB; uniform vec3 zY; varying float vA; void main() { float u = fract( zF + zZaman * 0.28 ); vec3 p = zY + vec3( sin( zZaman * 1.4 + zF * 30.0 + u * 5.0 ) * 0.018 * ( 0.3 + u ), u * 0.20, cos( zZaman * 1.1 + zF * 40.0 + u * 4.0 ) * 0.014 * ( 0.3 + u ) ); vA = smoothstep( 0.0, 0.15, u ) * smoothstep( 1.0, 0.3, u ); vec4 m = viewMatrix * vec4( p, 1.0 ); gl_Position = projectionMatrix * m; gl_PointSize = zB * ( 0.025 + 0.05 * u ) / max( 0.3, - m.z ); }', fragmentShader: 'varying float vA; void main() { float d = length( gl_PointCoord - 0.5 ) * 2.0; gl_FragColor = vec4( vec3( 0.55 ), pow( max( 0.0, 1.0 - d ), 1.6 ) * vA * 0.10 ); }' })); buhar.frustumCulled = false; scene.add(buhar); gizliler.push(buhar);
  }
  function kagitUcur(x, y, z, n = 9) { for (let i = 0; i < n; i++) { const a = Math.random() * 2 * PI, h = 0.5 + Math.random() * 1.5; kag.push({ p: [x + (Math.random() - 0.5) * 0.3, y + 0.03, z + (Math.random() - 0.5) * 0.3], v: [cos(a) * h, 1.6 + Math.random() * 1.7, sin(a) * h], r: [Math.random() * 6, Math.random() * 6, Math.random() * 6], w: [(Math.random() - 0.5) * 9, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 9], t: 0, f: Math.random() * 6 }); } while (kag.length > KAG) kag.shift(); }
  const zeminY = (x, z) => { const M = O.MASA, P = O.PATRON.masa; return x > M.x1 && x < M.x2 && z > M.z1 && z < M.z2 ? M.h : x > P.x1 && x < P.x2 && z > P.z1 && z < P.z2 ? P.h : 0; };
  function sapEfekt(x, y, z, buyuk = 1) {
    if (buyuk) {
    const s = etiketYap('ŞAAAP!', '#ffe24a'); s.userData.sabit = true; s.material.map.dispose(); const c = document.createElement('canvas'); c.width = 640; c.height = 256; const g = c.getContext('2d'); g.translate(320, 132); g.rotate(-0.07); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 150px "Arial Black", Nunito, Arial'; g.lineJoin = 'round'; g.lineWidth = 34; g.strokeStyle = '#1a0d06'; g.strokeText('ŞAAAP!', 0, 0, 590); g.lineWidth = 16; g.strokeStyle = '#fff'; g.strokeText('ŞAAAP!', 0, 0, 590); const q = g.createLinearGradient(0, -70, 0, 70); q.addColorStop(0, '#ffe65a'); q.addColorStop(1, '#ff5a1e'); g.fillStyle = q; g.fillText('ŞAAAP!', 0, 0, 590); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; s.material.map = t; s.position.set(x, y + 0.34, z); efektler.push({ o: s, t: 0, sure: 1.25, y0: y + 0.34, b: 0.62 * buyuk }); }
    for (let i = 0; i < 16; i++) { const a = Math.random() * 2 * PI, h = 0.7 + Math.random() * 2.2; dam.push({ p: [x, y, z], v: [cos(a) * h, 0.6 + Math.random() * 2.2, sin(a) * h], b: 0.004 + Math.random() * 0.007, t: 0 }); } while (dam.length > DAM) dam.shift();
  }
  function efektKare(dt) {
    for (let i = efektler.length - 1; i >= 0; i--) { const e = efektler[i]; e.t += dt; const k = min(1, e.t * 9), zip = k * (1 + 0.35 * exp(-e.t * 7) * sin(e.t * 30)); e.o.position.y = e.y0 + e.t * 0.22; e.o.scale.set(e.b * 2.5 * zip, e.b * zip, 1); e.o.material.opacity = 1 - max(0, (e.t - 0.8) / 0.45); if (e.t >= e.sure) { spriteSil(e.o); efektler.splice(i, 1); } }
    for (let i = dam.length - 1; i >= 0; i--) { const d = dam[i]; d.t += dt; d.v[1] -= 9.8 * dt; d.p = d.p.map((v, j) => v + d.v[j] * dt); if (d.t > 1.2 || d.p[1] < 0) dam.splice(i, 1); } if (damM) { dam.forEach((d, i) => { _m.makeScale(d.b, d.b * 1.5, d.b); _m.setPosition(...d.p); damM.setMatrixAt(i, _m); }); damM.count = dam.length; damM.instanceMatrix.needsUpdate = true; }
    for (let i = kag.length - 1; i >= 0; i--) { const k = kag[i]; k.t += dt; if (k.t > 9) { kag.splice(i, 1); continue; } if (k.dur) continue; const s = exp(-dt * 2.0); k.v[0] = k.v[0] * s + sin(k.t * 3.1 + k.f) * 0.9 * dt; k.v[2] = k.v[2] * s + cos(k.t * 2.7 + k.f) * 0.9 * dt; k.v[1] = k.v[1] > -0.1 ? k.v[1] - 7.5 * dt : k.v[1] + (-0.75 + 0.30 * sin(k.t * 5 + k.f) - k.v[1]) * min(1, dt * 5); k.p = k.p.map((v, j) => v + k.v[j] * dt); k.p[0] = max(-8.8, min(8.8, k.p[0])); k.p[2] = max(-6.3, min(6.3, k.p[2])); const w = k.v[1] < 0 ? exp(-dt * 1.5) : 1; k.w = k.w.map(v => v * w); k.r = k.r.map((v, j) => v + k.w[j] * dt); if (k.v[1] < 0) { k.r[0] += (sin(k.t * 4 + k.f) * 0.5 - sin(k.r[0])) * dt * 3; k.r[2] += (cos(k.t * 3.6 + k.f) * 0.5 - sin(k.r[2])) * dt * 3; } const zy = zeminY(k.p[0], k.p[2]) + 0.012; if (k.p[1] < zy && k.v[1] < 0) { k.p[1] = zy; k.r[0] = Math.round(k.r[0] / PI) * PI; k.r[2] = Math.round(k.r[2] / PI) * PI; k.dur = true; } }
    if (kagM) { kag.forEach((k, i) => { const b = k.t > 8 ? 9 - k.t : 1; kagM.setMatrixAt(i, _m.compose(_p.set(...k.p), _q.setFromEuler(_e.set(...k.r)), _s.setScalar(b))); }); kagM.count = kag.length; kagM.instanceMatrix.needsUpdate = true; }
  }
  let sarsT = 0, sarsGuc = 0, sarsS = 0.35; function sarsinti(g = 0.15, s = 0.35) { sarsT = sarsS = s; sarsGuc = g; }

  // ================= Kare =================
  const lam = new T.Vector3(1, 3.14, 0), ekNokta = [];
  function render(dt, odak) {
    zaman += dt; if (!soz || gunDk < 0) return; efektKare(dt); Sehir.guncelle(zaman); saatler.forEach(k => { const s = Math.floor(zaman) + min(1, (zaman % 1) * 9); k[2].rotation.z = -s / 60 * PI * 2; });
    if (sarsT > 0) { sarsT -= dt; const k = sarsGuc * max(0, sarsT / sarsS) ** 1.5; camera.position.x += sin(zaman * 61) * k * 0.35; camera.position.y += sin(zaman * 73 + 1) * k * 0.35; camera.rotation.z += sin(zaman * 54) * k * 0.14; }
    // gölge düşüren tavan ışığı, olan bitenin üstünde durur
    const h = odak || camera.position; lam.x += (max(-7.5, min(7.5, h.x)) - lam.x) * min(1, dt * 2.5); lam.z += (max(-4.5, min(4.5, h.z)) - lam.z) * min(1, dt * 2.5); Gorsel.lamba.position.copy(lam); Gorsel.lamba.target.position.set(lam.x, 0, lam.z);
    Gorsel.noktaSifirla(); const c = camera.position; Gorsel.nokta(-8.72, 2.0, 4.3, 0.55, 0xffa928); const E = []; O.KOLTUKLAR.forEach(k => { if (ekranlar[k.no]?.durum !== 'kapali') E.push([Math.hypot(c.x - k.x, c.z - k.z), k]); }); E.sort((a, b) => a[0] - b[0]).slice(0, 3).forEach(([, k]) => Gorsel.nokta(k.x, 1.17, k.z - Math.sign(k.z) * 0.90, 0.045, 0x8fc0ff));
    ekNokta.forEach(n => Gorsel.nokta(...n));
    if (buhar) buhar.material.uniforms.zB.value = Gorsel.ren.domElement.height * 0.9;
    if (ortamT > 0 && (ortamT -= dt) <= 0) ortam();
    yaziBoy(); Gorsel.ciz(scene, camera, dt);
  }
  // Gölgelendiriciler ve dokular yükleme sırasında ısınır; oyunda takılma olmaz
  function isit() { Gorsel.noktaSifirla(); scene.updateMatrixWorld(); Gorsel.ren.compile(scene, camera); for (const [a, b] of [[[6, 2.4, 5], [0, 0.8, 0]], [[-7, 2.2, -5], [6, 1, 3]], [[0, 1.6, 2], [0, 1.5, -9]]]) { camera.position.set(...a); camera.lookAt(...b); Gorsel.ciz(scene, camera, 0.016); } Gorsel.kesme(); }
  function temizle(o) { o.traverse?.(c => { if (c.material?.map) c.material.map.dispose(); }); }
  return {
    kur, hazirla, isit, render, gun, ortam, etiketYap, baloncuk, saatAyarla, yemekGoster, kapiAc, KAPI, isikAyarla, ayinElemani, telefonEkle, telefonKaldir, yaziciDurum, baskiGuncelle, kagitUcur, get kapiAci() { return kapiAci; }, spriteSil, sapEfekt, sarsinti, ekranCiz, temizle, RENKLER, paket: Esya.paket, ekNokta,
    get scene() { return scene; }, get camera() { return camera; }, get renderer() { return Gorsel.ren; }, get patronKoltuk() { return patronKoltuk; }, koltukG, get gunDk() { return gunDk; },
  };
})();
