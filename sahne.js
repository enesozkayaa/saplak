// =============================================================
// Şaplak - 3D ofis sahnesi: oda, masalar, bilgisayarlar, ışıklar, efektler
// =============================================================

const Sahne = (() => {
  let renderer, scene, camera;
  const O = Ofis;
  const ekranlar = [];   // koltuk no → ekran malzemesi (canvas)
  const koltukG = [];    // koltuk no → sandalye grubu
  let patronKoltuk = null;
  const efektler = [];
  const RENKLER = [0xe8504a, 0x3a8ae8, 0x4ac060, 0xe8b020, 0xa050e0, 0x20c0c0];

  const geo = {};
  const kutuG = (w, h, d) => (geo[`k${w},${h},${d}`] ||= new THREE.BoxGeometry(w, h, d));
  const matC = {};
  const lam = (c, ek = {}) => { const k = c + JSON.stringify(ek); return (matC[k] ||= new THREE.MeshLambertMaterial({ color: c, ...ek })); };
  function kutu(w, h, d, renk, x, y, z, ebeveyn = scene, golge = true) {
    const m = new THREE.Mesh(kutuG(w, h, d), typeof renk === 'object' ? renk : lam(renk));
    m.position.set(x, y, z); m.castShadow = golge; m.receiveShadow = true; ebeveyn.add(m); return m;
  }
  function silindir(r1, r2, h, renk, x, y, z, ebeveyn = scene, n = 12) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, n), typeof renk === 'object' ? renk : lam(renk));
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; ebeveyn.add(m); return m;
  }
  function tuval(w, h, ciz) { const c = document.createElement('canvas'); c.width = w; c.height = h; ciz(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

  function kur(canvas) {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd8e4ee);
    camera = new THREE.PerspectiveCamera(62, 1, 0.05, 80);
    camera.position.set(0, 6, 9); camera.lookAt(0, 0, 0);
    boyutla(); addEventListener('resize', boyutla);
    isiklar(); oda(); masa(); patronAlani(); esyalar();
  }
  function boyutla() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }

  // Işıklar: 3 kademe (az / orta / çok) — sadece görüntü, oyuna etkisi yok
  const ISIK = { az: { h: 0.4, d: 0.45, a: 0.08, p: 0x8a8a80 }, orta: { h: 0.95, d: 1.1, a: 0.25, p: 0xfffff4 }, cok: { h: 1.35, d: 1.55, a: 0.42, p: 0xffffff } };
  const isik = { h: null, d: null, a: null, panel: null };
  function isiklar() {
    isik.h = new THREE.HemisphereLight(0xffffff, 0x8a8070, 0.95); scene.add(isik.h);
    const d = new THREE.DirectionalLight(0xfff4e0, 1.1);
    d.position.set(4, 9, -6); d.castShadow = true;
    d.shadow.mapSize.set(2048, 2048);
    Object.assign(d.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 1, far: 30 });
    d.shadow.bias = -0.0005;
    scene.add(d); isik.d = d;
    isik.a = new THREE.AmbientLight(0xffffff, 0.25); scene.add(isik.a);
  }
  function isikAyarla(seviye) {
    const s = ISIK[seviye] || ISIK.orta;
    if (!isik.h) return;
    isik.h.intensity = s.h; isik.d.intensity = s.d; isik.a.intensity = s.a;
    isik.panel?.color.setHex(s.p);
  }

  function oda() {
    const { x1, x2, z1, z2, h } = O.ODA;
    // Halı zemin
    const hali = tuval(512, 512, (g, w) => {
      g.fillStyle = '#6a7486'; g.fillRect(0, 0, w, w);
      for (let i = 0; i < 4000; i++) { g.fillStyle = Math.random() < 0.5 ? '#626c7e' : '#727c8e'; g.fillRect(Math.random() * w, Math.random() * w, 2, 2); }
      g.strokeStyle = '#5a6476'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, w); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke(); }
    });
    hali.wrapS = hali.wrapT = THREE.RepeatWrapping; hali.repeat.set(4.5, 3.25);
    const zemin = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), new THREE.MeshLambertMaterial({ map: hali }));
    zemin.rotation.x = -Math.PI / 2; zemin.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2); zemin.receiveShadow = true; scene.add(zemin);
    // Tavan + ışık panelleri
    const tavan = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), lam(0xf0f0ec)); tavan.rotation.x = Math.PI / 2; tavan.position.set(0, h, 0); scene.add(tavan);
    const panel = new THREE.MeshBasicMaterial({ color: 0xfffff4 }); isik.panel = panel;
    for (let x = -6; x <= 6; x += 4) for (let z = -3.5; z <= 3.5; z += 3.5) { const p = new THREE.Mesh(kutuG(1.2, 0.04, 0.6), panel); p.position.set(x, h - 0.02, z); scene.add(p); }
    // Duvarlar
    const duvarM = lam(0xece4d4);
    const duvar = (w, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), duvarM); m.position.set(x, h / 2, z); m.rotation.y = ry; m.receiveShadow = true; scene.add(m); return m; };
    duvar(x2 - x1, 0, z1, 0); duvar(z2 - z1, x1, 0, Math.PI / 2); duvar(z2 - z1, x2, 0, -Math.PI / 2);
    // Güney duvarı: kapının olduğu yerde boşluk var (kapı açılınca koridor görünür)
    {
      const K = KAPI, sol = K.x1 - x1, sag = x2 - K.x2;
      const parca = (w, hh, x, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), duvarM); m.position.set(x, y, z2); m.rotation.y = Math.PI; m.receiveShadow = true; scene.add(m); };
      parca(sol, h, x1 + sol / 2, h / 2); parca(sag, h, K.x2 + sag / 2, h / 2); parca(K.x2 - K.x1, h - K.h, (K.x1 + K.x2) / 2, K.h + (h - K.h) / 2);
      // Kapının dışındaki kısa koridor: zemin, tavan, yan duvarlar, arka duvar ve bir lamba
      const kd = 2.4, kx = (K.x1 + K.x2) / 2, kw = K.x2 - K.x1 + 0.8;
      const koridorM = lam(0xd8d0c0);
      const z0 = new THREE.Mesh(new THREE.PlaneGeometry(kw, kd), lam(0x8a8478)); z0.rotation.x = -Math.PI / 2; z0.position.set(kx, 0.001, z2 + kd / 2); scene.add(z0);
      const t0 = new THREE.Mesh(new THREE.PlaneGeometry(kw, kd), koridorM); t0.rotation.x = Math.PI / 2; t0.position.set(kx, K.h + 0.3, z2 + kd / 2); scene.add(t0);
      [[-1, Math.PI / 2], [1, -Math.PI / 2]].forEach(([s, ry]) => { const w0 = new THREE.Mesh(new THREE.PlaneGeometry(kd, K.h + 0.3), koridorM); w0.rotation.y = ry; w0.position.set(kx + s * kw / 2, (K.h + 0.3) / 2, z2 + kd / 2); scene.add(w0); });
      const a0 = new THREE.Mesh(new THREE.PlaneGeometry(kw, K.h + 0.3), lam(0xc8beac)); a0.rotation.y = Math.PI; a0.position.set(kx, (K.h + 0.3) / 2, z2 + kd); scene.add(a0);
      const l0 = new THREE.Mesh(kutuG(0.5, 0.03, 0.3), new THREE.MeshBasicMaterial({ color: 0xfffff0 })); l0.position.set(kx, K.h + 0.28, z2 + kd / 2); scene.add(l0);
      // Kapı kasası
      kutu(0.08, K.h, 0.14, 0x6a4424, K.x1 - 0.04, K.h / 2, z2, scene, false); kutu(0.08, K.h, 0.14, 0x6a4424, K.x2 + 0.04, K.h / 2, z2, scene, false);
      kutu(K.x2 - K.x1 + 0.16, 0.08, 0.14, 0x6a4424, kx, K.h + 0.04, z2, scene, false);
    }
    // süpürgelik
    kutu(x2 - x1, 0.1, 0.03, 0x5a4a3a, 0, 0.05, z1 + 0.015, scene, false); kutu(x2 - x1, 0.1, 0.03, 0x5a4a3a, 0, 0.05, z2 - 0.015, scene, false);
    kutu(0.03, 0.1, z2 - z1, 0x5a4a3a, x1 + 0.015, 0.05, 0, scene, false); kutu(0.03, 0.1, z2 - z1, 0x5a4a3a, x2 - 0.015, 0.05, 0, scene, false);
    // Kuzey duvarında pencereler (şehir manzarası)
    const manzara = tuval(512, 256, (g, w, hh) => {
      const gk = g.createLinearGradient(0, 0, 0, hh); gk.addColorStop(0, '#7ab8f0'); gk.addColorStop(1, '#d8ecfa'); g.fillStyle = gk; g.fillRect(0, 0, w, hh);
      for (let i = 0; i < 18; i++) { const bw = 20 + Math.random() * 40, bh = 60 + Math.random() * 150, bx = Math.random() * w; g.fillStyle = ['#8a96a8', '#9aa6b8', '#7a8698', '#a8b2c0'][i % 4]; g.fillRect(bx, hh - bh, bw, bh); g.fillStyle = '#e8f0ff88'; for (let y = hh - bh + 6; y < hh - 6; y += 12) for (let x = bx + 4; x < bx + bw - 6; x += 9) if (Math.random() < 0.6) g.fillRect(x, y, 4, 6); }
    });
    for (let x = -6; x <= 6; x += 4) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.5), new THREE.MeshBasicMaterial({ map: manzara })); p.position.set(x, 1.75, z1 + 0.02); scene.add(p);
      kutu(2.7, 0.08, 0.1, 0xf8f8f8, x, 1.0, z1 + 0.05, scene, false); kutu(2.7, 0.08, 0.1, 0xf8f8f8, x, 2.5, z1 + 0.05, scene, false);
      kutu(0.08, 1.5, 0.1, 0xf8f8f8, x - 1.33, 1.75, z1 + 0.05, scene, false); kutu(0.08, 1.5, 0.1, 0xf8f8f8, x + 1.33, 1.75, z1 + 0.05, scene, false); kutu(0.05, 1.5, 0.08, 0xf8f8f8, x, 1.75, z1 + 0.05, scene, false);
    }
    // Güney duvarında kapı: menteşesi sol kenarda, içeri (odaya doğru) açılır — Sahne.kapiAc(0..1)
    kapiMentese = new THREE.Group(); kapiMentese.position.set(KAPI.x1, 0, z2 - 0.03); scene.add(kapiMentese);
    const kw2 = KAPI.x2 - KAPI.x1;
    kutu(kw2, KAPI.h, 0.06, 0x8a5a32, kw2 / 2, KAPI.h / 2, 0, kapiMentese, false);
    kutu(0.08, 0.04, 0.08, 0xd8c060, kw2 - 0.15, 1.05, -0.05, kapiMentese, false);
    kutu(0.08, 0.04, 0.08, 0xd8c060, kw2 - 0.15, 1.05, 0.05, kapiMentese, false);
    yaziPano('ÇIKIŞ', 5.5, 2.45, z2 - 0.04, Math.PI, 0.6, 0.2, '#1a8a3a', '#fff');
    inekTablosu(3.55, 1.55, z2 - 0.03);       // kapının sağında (içeriden bakınca) renkli inek tablosu
    neonYazi(x1 + 0.03, 2.0, 4.3);            // patron duvarının en solunda sarı neon yazı
    // Doğu duvarında beyaz tahta
    kutu(0.05, 1.2, 2.6, 0xfafafa, x2 - 0.04, 1.6, 2.6, scene, false);
    yaziPano('HEDEF: %200 BÜYÜME!\nMOLA YOK ☕✖', x2 - 0.07, 1.65, 2.6, -Math.PI / 2, 2.4, 1.0, '#ffffff00', '#c0202a');
    // Duvar saati (patronun üstünde)
    // Duvar saati: oyundaki mesai saatini gösterir (Sahne.saatAyarla)
    const sc = document.createElement('canvas'); sc.width = sc.height = 256;
    saatDoku = new THREE.CanvasTexture(sc); saatDoku.colorSpace = THREE.SRGBColorSpace; saatDoku.userData = { c: sc, dk: -1 };
    saatAyarla(8 * 60);
    [[x1 + 0.03, 2.5, -2.4, Math.PI / 2], [x2 - 0.03, 2.5, -2.4, -Math.PI / 2]].forEach(([x, y, z, ry]) => {
      const s = new THREE.Mesh(new THREE.CircleGeometry(0.38, 32), new THREE.MeshBasicMaterial({ map: saatDoku })); s.position.set(x + (ry > 0 ? 0.01 : -0.01), y, z); s.rotation.y = ry; scene.add(s);
    });
  }
  // Duvar tablosu: turkuaz çiçekli zemin önünde güneş gözlüklü, puantiyeli ceketli, fularlı inek (kodla çizilir)
  function inekTablosu(x, y, z) {
    const W = 360, H = 520;
    const t = tuval(W, H, g => {
      g.fillStyle = '#5cc2b8'; g.fillRect(0, 0, W, H);
      // çiçekler
      const cicek = (cx, cy, r, yaprak, orta) => { g.fillStyle = yaprak; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.beginPath(); g.ellipse(cx + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.7, r * 0.55, r * 0.4, a, 0, 7); g.fill(); } g.fillStyle = orta; g.beginPath(); g.arc(cx, cy, r * 0.38, 0, 7); g.fill(); };
      const halka = (cx, cy, r) => { g.fillStyle = '#f6d84a'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.fillStyle = '#f0a03a'; g.beginPath(); g.arc(cx, cy, r * 0.45, 0, 7); g.fill(); };
      [[40, 60, 30], [320, 40, 26], [30, 250, 32], [330, 230, 30], [60, 430, 28], [300, 420, 26], [180, 30, 22]].forEach(([a, b, r], i) => (i % 2 ? halka(a, b, r) : cicek(a, b, r, '#f7b6cc', '#f6d84a')));
      // ceket (pembe, mavi-sarı puantiyeli) ve yakalar
      g.fillStyle = '#f2a8c0'; g.beginPath(); g.moveTo(40, H); g.quadraticCurveTo(50, 360, 130, 340); g.lineTo(230, 340); g.quadraticCurveTo(310, 360, 320, H); g.fill();
      [[80, 420], [120, 470], [250, 420], [290, 470], [100, 380], [270, 380], [200, 490], [150, 430]].forEach(([a, b], i) => { g.fillStyle = i % 2 ? '#f6d84a' : '#6aa8e8'; g.beginPath(); g.arc(a, b, 10, 0, 7); g.fill(); });
      g.fillStyle = '#f6c84a'; g.beginPath(); g.moveTo(130, 340); g.lineTo(175, 470); g.lineTo(150, 345); g.fill(); g.beginPath(); g.moveTo(230, 340); g.lineTo(185, 470); g.lineTo(210, 345); g.fill();
      // boyun + fular
      g.fillStyle = '#f4efe6'; g.fillRect(150, 280, 60, 80);
      g.fillStyle = '#8ed4cc'; g.beginPath(); g.ellipse(180, 345, 55, 18, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(170, 350); g.lineTo(160, 440); g.lineTo(180, 435); g.lineTo(200, 440); g.lineTo(190, 350); g.fill();
      // kulaklar
      [[-1, 95], [1, 265]].forEach(([s, ex]) => { g.fillStyle = '#c8783a'; g.beginPath(); g.ellipse(ex, 120, 48, 24, s * -0.35, 0, 7); g.fill(); g.fillStyle = '#f2a0b8'; g.beginPath(); g.ellipse(ex, 120, 32, 13, s * -0.35, 0, 7); g.fill(); });
      // kafa (beyaz, kahverengi lekeli)
      g.fillStyle = '#f6f1e8'; g.beginPath(); g.ellipse(180, 170, 72, 100, 0, 0, 7); g.fill();
      g.fillStyle = '#c8783a'; g.beginPath(); g.ellipse(130, 140, 34, 52, -0.2, 0, 7); g.fill(); g.beginPath(); g.ellipse(232, 150, 30, 46, 0.25, 0, 7); g.fill();
      // başındaki çiçekler
      cicek(150, 75, 16, '#f7b6cc', '#3a2a2a'); cicek(210, 72, 16, '#f7b6cc', '#3a2a2a'); g.fillStyle = '#2a2a30'; g.fillRect(168, 66, 24, 14);
      // burun
      g.fillStyle = '#f59ab4'; g.beginPath(); g.ellipse(180, 240, 52, 34, 0, 0, 7); g.fill();
      g.fillStyle = '#c85a7a'; g.beginPath(); g.ellipse(160, 238, 9, 6, 0.3, 0, 7); g.fill(); g.beginPath(); g.ellipse(200, 238, 9, 6, -0.3, 0, 7); g.fill();
      // sarı çerçeveli mor camlı güneş gözlüğü
      g.lineWidth = 7; g.strokeStyle = '#f6c83a'; g.fillStyle = '#a87ac8';
      [[140, 165], [220, 165]].forEach(([a, b]) => { g.beginPath(); g.roundRect(a - 36, b - 22, 72, 46, 14); g.fill(); g.stroke(); });
      g.beginPath(); g.moveTo(176, 160); g.lineTo(184, 160); g.stroke();
      g.fillStyle = '#ffffff88'; g.fillRect(118, 150, 16, 8); g.fillRect(198, 150, 16, 8);
    });
    const tablo = new THREE.Group(); tablo.position.set(x, y, z); tablo.rotation.y = Math.PI; scene.add(tablo);
    kutu(0.96, 1.36, 0.04, 0x111111, 0, 0, 0, tablo, false);
    const yuz = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 1.28), new THREE.MeshLambertMaterial({ map: t })); yuz.position.z = 0.022; tablo.add(yuz);
  }
  // Sarı neon yazı: üç satır, parlayan harfler + duvara vuran hafif sarı ışık
  function neonYazi(x, y, z) {
    const t = tuval(512, 300, (g, W, H) => {
      g.clearRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '300 84px "Nunito", "Segoe UI", Arial'; if ('letterSpacing' in g) g.letterSpacing = '10px';
      ['VERITAS', 'OMNIA', 'VINCIT'].forEach((s, i) => {
        const yy = 60 + i * 92;
        g.shadowColor = '#ffb020'; g.shadowBlur = 28; g.fillStyle = '#ffcf40'; g.fillText(s, W / 2, yy);
        g.shadowBlur = 10; g.fillStyle = '#fff2c0'; g.fillText(s, W / 2, yy);
      });
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.17), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    m.position.set(x + 0.02, y, z); m.rotation.y = Math.PI / 2; scene.add(m);
    const isikN = new THREE.PointLight(0xffb030, 0.9, 3.2, 2); isikN.position.set(x + 0.4, y, z); scene.add(isikN);
  }
  // Ortak yazıcının görünüşü: kağıt sayısı kadar yükseklikte kağıt destesi, bekleyen çıktı varsa önde kağıt, kağıt yoksa kırmızı ışık
  const yazici = { kagit: null, cikti: null, isik: null };
  function yaziciDurum(kagit, cikti) {
    if (!yazici.kagit) return;
    yazici.kagit.visible = kagit > 0; yazici.kagit.scale.y = Math.max(0.1, kagit / 10); yazici.kagit.position.y = 1.025 + 0.03 * Math.max(0.1, kagit / 10);
    yazici.cikti.visible = cikti > 0;
    yazici.isik.material.color.setHex(kagit > 0 ? 0x40d060 : 0xe83a2a);
  }
  // 3D yazıcı: baskı sürerken kafa gezer, parça alttan yukarı büyür; hazırsa yeşil ışık yanıp söner
  const baski = { parca: null, kafa: null, kol: null, isik: null, t: 0 };
  function baskiGuncelle(durum, ilerleme, dt = 0) {
    if (!baski.parca) return;
    baski.t += dt;
    const p = durum === 'hazir' ? 1 : durum === 'basiyor' ? Math.max(0.03, Math.min(1, ilerleme)) : 0;
    baski.parca.visible = p > 0; baski.parca.scale.y = Math.max(0.03, p);
    const yuk = 0.86 + 0.17 * p + 0.03;   // kafa parçanın hemen üstünde
    baski.kol.position.y = yuk; baski.kafa.position.y = yuk;
    if (durum === 'basiyor') { baski.kafa.position.x = 1.5 + Math.sin(baski.t * 7) * 0.11; baski.kol.position.z = baski.kafa.position.z = -6.08 + Math.cos(baski.t * 5.3) * 0.09; }
    else { baski.kafa.position.x = 1.5; baski.kol.position.z = baski.kafa.position.z = -6.2; baski.kol.position.y = baski.kafa.position.y = 1.2; }
    baski.isik.material.color.setHex(durum === 'basiyor' ? 0xff9a20 : durum === 'hazir' ? (Math.sin(baski.t * 8) > 0 ? 0x40e060 : 0x105020) : 0x5ab0ff);
  }
  // Satışçının cep telefonu: masada klavyenin solunda; çalınca titrer ve ekranı yanar
  const masaGruplari = [];
  function telefonEkle(no) {
    const m = masaGruplari[no]; if (!m) return null;
    const g = new THREE.Group(); g.position.set(-0.62, 0.012, 0.12); g.rotation.y = 0.25; m.add(g);
    kutu(0.085, 0.014, 0.16, 0x1a1a1e, 0, 0, 0, g);
    const ekranM = new THREE.MeshBasicMaterial({ color: 0x20262e });
    const e = new THREE.Mesh(kutuG(0.072, 0.002, 0.14), ekranM); e.position.set(0, 0.008, 0); g.add(e);
    return { g, ekranM };
  }
  function telefonKaldir(t) { if (t?.g) t.g.parent?.remove(t.g); }
  let ayinCerceve = null, ayinAnahtar = null;
  function ayinElemani(resimUrl, ad, unvan) {
    if (!ayinCerceve) return;
    const anahtar = (resimUrl || '').length + '|' + ad + '|' + unvan; if (anahtar === ayinAnahtar) return; ayinAnahtar = anahtar;
    const c = document.createElement('canvas'); c.width = 270; c.height = 350;
    const g = c.getContext('2d');
    const ciz = img => {
      g.fillStyle = '#f8f0d8'; g.fillRect(0, 0, 270, 350);
      g.strokeStyle = '#c8a040'; g.lineWidth = 8; g.strokeRect(6, 6, 258, 338);
      g.fillStyle = '#8a5a10'; g.font = '900 30px Nunito, Arial'; g.textAlign = 'center'; g.fillText('⭐ AYIN ELEMANI ⭐', 135, 42, 250);
      if (img) { g.fillStyle = '#dce6f0'; g.fillRect(45, 58, 180, 205); g.drawImage(img, 45, 58, 180, 205); }
      else { g.font = '900 120px Nunito, Arial'; g.fillText('?', 135, 220); }
      g.fillStyle = '#3a2a10'; g.font = '900 30px Nunito, Arial'; g.fillText(ad || '', 135, 298, 240);
      if (unvan) { g.font = '800 20px Nunito, Arial'; g.fillStyle = '#8a5a10'; g.fillText(unvan, 135, 326, 240); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      ayinCerceve.material.map?.dispose(); ayinCerceve.material.map = t; ayinCerceve.material.needsUpdate = true;
    };
    if (resimUrl) { const img = new Image(); img.onload = () => ciz(img); img.onerror = () => ciz(null); img.src = resimUrl; } else ciz(null);
  }
  // Çıkış kapısı (güney duvarı)
  const KAPI = { x1: 4.9, x2: 6.1, h: 2.2 };
  let kapiMentese = null, kapiAci = 0;
  function kapiAc(k) { kapiAci = Math.max(0, Math.min(1, k)); if (kapiMentese) kapiMentese.rotation.y = kapiAci * 1.5; }
  let saatDoku = null;
  function saatAyarla(dk) {
    dk = Math.floor(dk); if (!saatDoku || saatDoku.userData.dk === dk) return; saatDoku.userData.dk = dk;
    const g = saatDoku.userData.c.getContext('2d'), M = 128;
    g.clearRect(0, 0, 256, 256);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(M, M, 122, 0, 7); g.fill(); g.lineWidth = 12; g.strokeStyle = '#222'; g.stroke();
    g.fillStyle = '#222'; g.font = '900 30px Nunito, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2; g.fillText(i, M + Math.sin(a) * 88, M - Math.cos(a) * 88); }
    for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, u = i % 5 ? 4 : 0; g.fillRect(M + Math.sin(a) * 108 - 1.5, M - Math.cos(a) * 108 - 1.5, 3 + u * 0, 3); }
    const ibre = (a, boy, kal, renk) => { g.save(); g.translate(M, M); g.rotate(a); g.fillStyle = renk; g.beginPath(); g.roundRect(-kal / 2, -boy, kal, boy + 14, kal / 2); g.fill(); g.restore(); };
    const s = (dk / 60) % 12, d = dk % 60;
    ibre(s / 12 * Math.PI * 2, 62, 11, '#222');
    ibre(d / 60 * Math.PI * 2, 92, 7, '#222');
    g.fillStyle = '#c8202a'; g.beginPath(); g.arc(M, M, 8, 0, 7); g.fill();
    saatDoku.needsUpdate = true;
  }
  // Öğle yemeği: her koltuğun önüne tabak (dürüm + domates) ve ayran
  const yemekler = [];
  function yemekKur(g) {
    const y = new THREE.Group(); y.visible = false; g.add(y);
    silindir(0.17, 0.15, 0.02, 0xffffff, 0.62, 0.012, 0.28, y, 20);
    for (let i = 0; i < 2; i++) { const d = silindir(0.035, 0.035, 0.2, 0xe8c890, 0.6 + i * 0.07, 0.05, 0.27, y, 10); d.rotation.x = Math.PI / 2; d.rotation.z = 0.3; }
    for (let i = 0; i < 3; i++) silindir(0.025, 0.025, 0.012, 0xd83a2a, 0.52 + i * 0.05, 0.03, 0.36, y, 8);
    silindir(0.04, 0.035, 0.03, 0x4a9a3a, 0.72, 0.03, 0.36, y, 8);
    silindir(0.045, 0.04, 0.13, 0xffffff, 0.88, 0.065, 0.12, y, 10);
    silindir(0.046, 0.046, 0.012, 0x3a7ae8, 0.88, 0.13, 0.12, y, 10);
    yemekler.push(y);
  }
  function yemekGoster(v) { yemekler.forEach(y => { y.visible = v; }); }
  function yaziPano(yazi, x, y, z, ry, w, h, arka, renk) {
    const t = tuval(512, Math.round(512 * h / w), (g, W, H) => {
      g.fillStyle = arka; g.fillRect(0, 0, W, H);
      const satir = yazi.split('\n');
      g.fillStyle = renk; g.textAlign = 'center'; g.textBaseline = 'middle';
      // her satır kendi boyunda: tabelanın genişliğine sığana kadar küçültülür
      satir.forEach((s, i) => {
        let f = Math.min(H / satir.length * 0.62, 90);
        g.font = `900 ${f}px Nunito, Arial`;
        const w = g.measureText(s).width, sinir = W * 0.92;
        if (w > sinir) { f *= sinir / w; g.font = `900 ${f}px Nunito, Arial`; }
        g.fillText(s, W / 2, H / (satir.length + 1) * (i + 1));
      });
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true })); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m;
  }

  // Ofis sandalyesi: ayak + tekerlekler + oturak + sırtlık. Grup +z'ye bakar (oturan kişinin yönü).
  function sandalye(renk = 0x2a2e38, buyuk = false) {
    const g = new THREE.Group();
    const s = buyuk ? 1.15 : 1;
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const k = kutu(0.04, 0.03, 0.3 * s, 0x222222, Math.sin(a) * 0.14 * s, 0.06, Math.cos(a) * 0.14 * s, g); k.rotation.y = a; kutu(0.05, 0.05, 0.05, 0x111111, Math.sin(a) * 0.28 * s, 0.03, Math.cos(a) * 0.28 * s, g); }
    silindir(0.03, 0.03, 0.36, 0x555555, 0, 0.26, 0, g, 8);
    kutu(0.5 * s, 0.08, 0.48 * s, renk, 0, 0.47, 0.02, g);
    kutu(0.48 * s, (buyuk ? 0.85 : 0.6), 0.07, renk, 0, (buyuk ? 0.96 : 0.83), -0.24 * s, g);
    [-1, 1].forEach(k => kutu(0.04, 0.04, 0.3, 0x333333, k * 0.26 * s, 0.68, 0, g));
    return g;
  }
  function bilgisayar(x, z, yaw, no) {
    // grup masanın kenarında durur; +z (yerel) masanın içine doğru
    const g = new THREE.Group(); g.position.set(x, O.MASA.h, Math.sign(z) * (Math.abs(O.MASA.z2) - 0.0)); g.rotation.y = yaw; scene.add(g);
    // Monitör (ekran oturan kişiye bakar: -z yönünde... grup yönü oturanın baktığı yön, monitör onun önünde)
    kutu(0.22, 0.02, 0.16, 0x2a2a2e, 0, 0.01, 0.42, g);
    kutu(0.05, 0.3, 0.04, 0x2a2a2e, 0, 0.16, 0.44, g);
    kutu(0.62, 0.38, 0.04, 0x18181c, 0, 0.42, 0.42, g);
    const c = document.createElement('canvas'); c.width = 256; c.height = 160;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const ekran = new THREE.Mesh(new THREE.PlaneGeometry(0.57, 0.33), new THREE.MeshBasicMaterial({ map: t }));
    ekran.position.set(0, 0.42, 0.398); ekran.rotation.y = Math.PI; g.add(ekran);
    ekranlar[no] = { c, t, durum: null };
    yemekKur(g); masaGruplari[no] = g;
    ekranCiz(no, 'kapali');
    // Klavye, fare, kupa
    kutu(0.44, 0.02, 0.15, 0x303036, 0, 0.012, 0.16, g);
    kutu(0.4, 0.008, 0.11, 0xd8d8dc, 0, 0.026, 0.16, g, false);
    kutu(0.06, 0.025, 0.1, 0x303036, 0.32, 0.013, 0.16, g);
    const kupaR = [0xffffff, 0xe84a3a, 0x3a7ae8, 0xf0c030, 0x40b060, 0x8a4ac0][no % 6];
    silindir(0.04, 0.035, 0.1, kupaR, -0.38, 0.05, 0.26, g, 10);
    // Kağıtlar
    const k = kutu(0.21, 0.004, 0.29, 0xffffff, 0.45, 0.004, 0.32, g, false); k.rotation.y = 0.3;
    return g;
  }
  // Masadaki monitörün görüntüsü (uzaktan görünen hali)
  function ekranCiz(no, durum) {
    const e = ekranlar[no]; if (!e || e.durum === durum) return; e.durum = durum;
    const g = e.c.getContext('2d'), W = 256, H = 160;
    if (durum === 'kapali') { g.fillStyle = '#0a0c10'; g.fillRect(0, 0, W, H); }
    else {
      const gk = g.createLinearGradient(0, 0, W, H); gk.addColorStop(0, '#1e5ab8'); gk.addColorStop(1, '#58a8e8'); g.fillStyle = gk; g.fillRect(0, 0, W, H);
      g.fillStyle = '#0008'; g.fillRect(0, H - 14, W, 14);
      if (durum === 'is') { g.fillStyle = '#f4f4f4'; g.fillRect(40, 20, 176, 110); g.fillStyle = '#2a6ae8'; g.fillRect(40, 20, 176, 14); g.fillStyle = '#888'; for (let i = 0; i < 6; i++) g.fillRect(52, 44 + i * 13, 60 + Math.random() * 90, 6); }
      if (durum === 'claude') { g.fillStyle = '#f5f0e6'; g.fillRect(30, 16, 196, 120); g.fillStyle = '#d97757'; g.beginPath(); g.arc(50, 34, 8, 0, 7); g.fill(); g.fillStyle = '#5a5248'; for (let i = 0; i < 6; i++) g.fillRect(44, 54 + i * 12, 70 + Math.random() * 100, 5); }
    }
    e.t.needsUpdate = true;
  }

  function masa() {
    const M = O.MASA, w = M.x2 - M.x1, d = M.z2 - M.z1, cx = (M.x1 + M.x2) / 2;
    const ahsap = tuval(256, 64, (g, W, H) => { g.fillStyle = '#b07a4a'; g.fillRect(0, 0, W, H); for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(90,50,20,${0.1 + Math.random() * 0.2})`; g.beginPath(); const y = Math.random() * H; g.moveTo(0, y); g.bezierCurveTo(W / 3, y + Math.random() * 8 - 4, W * 2 / 3, y + Math.random() * 8 - 4, W, y); g.stroke(); } });
    kutu(w, 0.05, d, new THREE.MeshLambertMaterial({ map: ahsap }), cx, M.h - 0.025, 0);
    [[M.x1 + 0.1, M.z1 + 0.1], [M.x2 - 0.1, M.z1 + 0.1], [M.x1 + 0.1, M.z2 - 0.1], [M.x2 - 0.1, M.z2 - 0.1], [cx, M.z1 + 0.1], [cx, M.z2 - 0.1]].forEach(([x, z]) => kutu(0.07, M.h - 0.05, 0.07, 0x3a3a40, x, (M.h - 0.05) / 2, z));
    kutu(w - 0.3, 0.3, 0.04, 0xd8d8d8, cx, M.h + 0.15, 0);   // ortada, masa boyunca uzanan alçak bölme (iki taraftaki ekranların arasında)
    O.KOLTUKLAR.forEach(k => {
      bilgisayar(k.x, k.z, k.yaw, k.no);
      const s = sandalye(RENKLER[k.no] ? 0x2a2e38 : 0x2a2e38); s.position.set(k.x, 0, k.z); s.rotation.y = k.yaw; scene.add(s); koltukG[k.no] = s;
      // masada koltuk numarası
      yaziPano(String(k.no + 1), k.x - 0.3 * Math.sign(k.z), M.h + 0.003, k.z - Math.sign(k.z) * 0.62, 0, 0.12, 0.12, '#ffffffcc', '#333').rotation.set(-Math.PI / 2, 0, k.z > 0 ? 0 : Math.PI);
    });
  }

  function patronAlani() {
    const P = O.PATRON, m = P.masa;
    const cx = (m.x1 + m.x2) / 2;
    kutu(m.x2 - m.x1, 0.06, m.z2 - m.z1, 0x4a2a18, cx, m.h - 0.03, 0);
    kutu(m.x2 - m.x1 - 0.1, m.h - 0.06, 0.05, 0x3a2010, cx, (m.h - 0.06) / 2, m.z1 + 0.05);
    kutu(m.x2 - m.x1 - 0.1, m.h - 0.06, 0.05, 0x3a2010, cx, (m.h - 0.06) / 2, m.z2 - 0.05);
    kutu(0.05, m.h - 0.06, m.z2 - m.z1 - 0.1, 0x3a2010, m.x1 + 0.05, (m.h - 0.06) / 2, 0);
    // Patronun monitörü (duvara yakın, patrona bakar → +x)
    const g = new THREE.Group(); g.position.set(-8.1, m.h, 0); g.rotation.y = Math.PI / 2; scene.add(g);
    kutu(0.05, 0.3, 0.04, 0x2a2a2e, 0, 0.16, -0.05, g); kutu(0.8, 0.46, 0.04, 0x18181c, 0, 0.45, -0.05, g);
    const pe = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.4), new THREE.MeshBasicMaterial({ color: 0x2a8a4a })); pe.position.set(0, 0.45, -0.025); g.add(pe);
    // İsimlik
    yaziPano('PATRON', -7.42, m.h + 0.08, 0, Math.PI / 2, 0.5, 0.14, '#2a2a2a', '#ffd84a');
    // Büyük deri koltuk
    patronKoltuk = sandalye(0x1a1210, true); patronKoltuk.position.set(P.koltuk.x, 0, P.koltuk.z); patronKoltuk.rotation.y = P.sirtYaw; scene.add(patronKoltuk);
    // Duvarda "Ayın Elemanı" çerçevesi
    // "Ayın Elemanı" çerçevesi: son oyunu kazananın resmi ve adı asılır (Sahne.ayinElemani)
    kutu(0.04, 0.78, 0.62, 0x8a6a2a, O.ODA.x1 + 0.03, 1.75, 1.8, scene, false);
    ayinCerceve = yaziPano('AYIN\nELEMANI\n?', O.ODA.x1 + 0.06, 1.75, 1.8, Math.PI / 2, 0.54, 0.7, '#f8f0d8', '#5a3a10');
    // Patron masasında kupa, dosya
    silindir(0.05, 0.045, 0.12, 0x222222, -7.9, m.h + 0.06, 0.8, scene, 10);
    kutu(0.3, 0.06, 0.24, 0xc83a2a, -7.8, m.h + 0.03, -0.8);
  }

  function esyalar() {
    // Saksı bitkileri
    const bitki = (x, z, b = 1) => { silindir(0.25, 0.2, 0.45, 0xb8643a, x, 0.22, z); for (let i = 0; i < 7; i++) { const y = new THREE.Mesh(new THREE.SphereGeometry(0.22 * b, 8, 6), lam(i % 2 ? 0x3a8a3a : 0x2a7a2a)); y.position.set(x + (Math.random() - 0.5) * 0.3, 0.6 + Math.random() * 0.7 * b, z + (Math.random() - 0.5) * 0.3); y.castShadow = true; scene.add(y); } };
    bitki(-8.6, 5.65, 1.3); bitki(-8.6, -5.65, 1.3);
    // Fotokopi makinesi
    kutu(1.2, 1.0, 1.6, 0xd8d8d0, 8.25, 0.5, 5.5); kutu(1.0, 0.12, 1.3, 0x606068, 8.2, 1.06, 5.5); kutu(0.3, 0.02, 0.4, 0x2a8a3a, 7.8, 1.02, 4.9);
    // Dosya dolabı
    kutu(0.65, 1.8, 2.0, 0x8a8e96, 8.55, 0.9, 0); for (let i = 0; i < 4; i++) kutu(0.02, 0.05, 0.3, 0x444, 8.21, 0.3 + i * 0.42, 0);
    // Mutfak tezgâhı + kahve makinesi
    kutu(2.3, 0.9, 1.1, 0xf0f0f0, 7.75, 0.45, -5.85); kutu(2.35, 0.05, 1.15, 0x3a3a3a, 7.75, 0.92, -5.85);
    kutu(0.4, 0.5, 0.35, 0x1a1a1a, 7.2, 1.2, -6.0); silindir(0.05, 0.045, 0.1, 0xffffff, 7.2, 1.0, -5.75, scene, 8);
    yaziPano('☕', 7.2, 1.35, -5.82, 0, 0.2, 0.2, '#00000000', '#fff');
    // Su sebili
    kutu(0.5, 1.0, 0.45, 0xf4f4f4, 2.5, 0.5, 6.15); silindir(0.17, 0.17, 0.45, new THREE.MeshPhongMaterial({ color: 0x7ac8f0, transparent: true, opacity: 0.7 }), 2.5, 1.25, 6.15);
    // Yazıcı (kuzey)
    kutu(1.0, 0.75, 0.5, 0xb8b8b8, -3.1, 0.375, -6.15); kutu(0.6, 0.25, 0.4, 0x404048, -3.1, 0.88, -6.15);
    // kağıt haznesi (üstte, arkada) ve çıktı tepsisi (önde) — Sahne.yaziciDurum
    kutu(0.34, 0.02, 0.26, 0x2a2a30, -3.1, 1.015, -6.2);
    yazici.kagit = kutu(0.3, 0.06, 0.21, 0xffffff, -3.1, 1.03, -6.2, scene, false); yazici.kagit.visible = false;
    kutu(0.4, 0.02, 0.2, 0x2a2a30, -3.1, 0.76, -5.82);
    yazici.cikti = kutu(0.3, 0.012, 0.2, 0xffffff, -3.1, 0.776, -5.82, scene, false); yazici.cikti.visible = false;
    yazici.isik = new THREE.Mesh(kutuG(0.05, 0.02, 0.05), new THREE.MeshBasicMaterial({ color: 0x40d060 })); yazici.isik.position.set(-2.85, 1.0, -5.96); scene.add(yazici.isik);
    // 3D yazıcı (kuzey, x 1.5): dolap + üstünde camlı kasa
    kutu(1.1, 0.75, 0.65, 0x50555e, 1.5, 0.375, -6.075); kutu(1.12, 0.03, 0.67, 0x2a2d33, 1.5, 0.765, -6.075);
    yaziPano('3D YAZICI', 1.5, 0.5, -5.745, 0, 0.7, 0.16, '#1c1f24', '#ffb24a');
    const X3 = 1.5, Z3 = -6.08, Y3 = 0.78;
    kutu(0.66, 0.05, 0.58, 0x1c1c22, X3, Y3 + 0.025, Z3); kutu(0.66, 0.05, 0.58, 0x1c1c22, X3, Y3 + 0.655, Z3);
    for (const [dx, dz] of [[-0.31, -0.27], [0.31, -0.27], [-0.31, 0.27], [0.31, 0.27]]) kutu(0.04, 0.6, 0.04, 0x1c1c22, X3 + dx, Y3 + 0.34, Z3 + dz);
    const cam = new THREE.MeshPhongMaterial({ color: 0xffb060, transparent: true, opacity: 0.16, shininess: 90, depthWrite: false });
    kutu(0.6, 0.58, 0.52, cam, X3, Y3 + 0.34, Z3, scene, false);
    kutu(0.44, 0.02, 0.38, 0x2a2a2a, X3, Y3 + 0.06, Z3);   // baskı tablası
    baski.parca = new THREE.Group(); baski.parca.position.set(X3, Y3 + 0.07, Z3); scene.add(baski.parca);
    const turuncu = lam(0xff7a1a);
    silindir(0.09, 0.09, 0.17, turuncu, 0, 0.085, 0, baski.parca, 16);
    for (let i = 0; i < 8; i++) { const d = kutu(0.05, 0.17, 0.04, turuncu, Math.cos(i * Math.PI / 4) * 0.1, 0.085, Math.sin(i * Math.PI / 4) * 0.1, baski.parca, false); d.rotation.y = -i * Math.PI / 4; }
    silindir(0.03, 0.03, 0.172, 0x1c1c22, 0, 0.085, 0, baski.parca, 10);   // ortadaki delik
    baski.parca.visible = false;
    baski.kol = kutu(0.58, 0.025, 0.03, 0x9aa0a8, X3, 1.2, -6.2, scene, false);
    baski.kafa = kutu(0.07, 0.06, 0.07, 0xd8dce2, X3, 1.2, -6.2, scene, false);
    kutu(0.14, 0.07, 0.01, 0x0a0a10, X3 + 0.2, Y3 + 0.1, Z3 + 0.295, scene, false);   // ekran
    baski.isik = new THREE.Mesh(kutuG(0.04, 0.04, 0.012), new THREE.MeshBasicMaterial({ color: 0x5ab0ff })); baski.isik.position.set(X3 + 0.2, Y3 + 0.1, Z3 + 0.302); scene.add(baski.isik);
  }

  // ---------- Etiketler, baloncuklar ----------
  function etiketYap(yazi, renk = '#ffffff') {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const g = c.getContext('2d'); g.font = '900 34px Nunito, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = Math.min(250, g.measureText(yazi).width + 26);
    g.fillStyle = '#000a'; g.beginPath(); g.roundRect((256 - w) / 2, 8, w, 48, 14); g.fill();
    g.fillStyle = renk; g.fillText(yazi, 128, 33, 230);   // uzun yazı kutuya sığsın diye sıkıştırılır
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(1.0, 0.25, 1); s.renderOrder = 10;
    scene.add(s); return s;
  }
  // Konuşma baloncuğu (patronun azarı)
  function baloncuk(yazi) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 160;
    const g = c.getContext('2d'); g.font = '900 36px Nunito, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#fff'; g.strokeStyle = '#222'; g.lineWidth = 6;
    g.beginPath(); g.roundRect(10, 10, 492, 110, 30); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(230, 118); g.lineTo(256, 152); g.lineTo(282, 118); g.fill();
    g.fillStyle = '#c0202a';
    const kel = yazi.split(' '); let s1 = '', s2 = '';
    kel.forEach(k => { if (g.measureText(s1 + ' ' + k).width < 460 && !s2) s1 = (s1 ? s1 + ' ' : '') + k; else s2 = (s2 ? s2 + ' ' : '') + k; });
    if (s2) { g.font = '900 30px Nunito, Arial'; g.fillText(s1, 256, 46); g.fillText(s2, 256, 86); } else g.fillText(s1, 256, 65);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(2.2, 0.69, 1); s.renderOrder = 11;
    scene.add(s); return s;
  }
  function spriteSil(s) { if (!s) return; scene.remove(s); s.material.map?.dispose(); s.material.dispose(); }

  // ---------- Efektler ----------
  // "ŞAP!" yazısı + yıldızlar
  function sapEfekt(x, y, z) {
    const s = etiketYap('ŞAAAP!', '#ffe24a'); s.position.set(x, y + 0.3, z); s.scale.set(1.6, 0.4, 1);
    efektler.push({ tip: 'yazi', o: s, t: 0, sure: 1.2, y0: y + 0.3 });
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(kutuG(0.06, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffe24a : 0xff5a3a }));
      m.position.set(x, y, z); scene.add(m);
      const a = Math.random() * Math.PI * 2, h = 1.5 + Math.random() * 2.5;
      efektler.push({ tip: 'parca', o: m, t: 0, sure: 0.7, v: [Math.cos(a) * h, 1.5 + Math.random() * 2, Math.sin(a) * h] });
    }
  }
  function efektKare(dt) {
    for (let i = efektler.length - 1; i >= 0; i--) {
      const e = efektler[i]; e.t += dt;
      if (e.tip === 'yazi') { e.o.position.y = e.y0 + e.t * 0.6; const k = Math.min(1, e.t * 8); e.o.scale.set(1.6 * k, 0.4 * k, 1); e.o.material.opacity = 1 - Math.max(0, (e.t - 0.7) / 0.5); }
      else { e.v[1] -= 9 * dt; e.o.position.x += e.v[0] * dt; e.o.position.y += e.v[1] * dt; e.o.position.z += e.v[2] * dt; e.o.rotation.x += dt * 8; }
      if (e.t >= e.sure) { if (e.tip === 'yazi') spriteSil(e.o); else { scene.remove(e.o); e.o.material.dispose(); } efektler.splice(i, 1); }
    }
  }
  let sarsT = 0, sarsGuc = 0;
  function sarsinti(g = 0.15) { sarsT = 0.35; sarsGuc = g; }
  function render(dt) {
    efektKare(dt);
    if (sarsT > 0) { sarsT -= dt; const k = sarsGuc * Math.max(0, sarsT / 0.35); camera.position.x += (Math.random() - 0.5) * k; camera.position.y += (Math.random() - 0.5) * k; }
    renderer.render(scene, camera);
  }
  function temizle(o) { o.traverse?.(c => { if (c.material?.map) c.material.map.dispose(); }); }

  return {
    kur, render, etiketYap, baloncuk, saatAyarla, yemekGoster, kapiAc, KAPI, isikAyarla, ayinElemani, telefonEkle, telefonKaldir, yaziciDurum, baskiGuncelle, get kapiAci() { return kapiAci; }, spriteSil, sapEfekt, sarsinti, ekranCiz, temizle, RENKLER,
    get scene() { return scene; }, get camera() { return camera; }, get renderer() { return renderer; },
    get patronKoltuk() { return patronKoltuk; }, koltukG,
  };
})();
