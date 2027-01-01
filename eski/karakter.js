// =============================================================
// Şaplak - karakterler (Three.js kutu ve kürelerinden) ve hareketleri
// Karakter +z yönüne bakar; grup.rotation.y = yön.
// Durumlar: 'dur', 'yuru', 'otur' (yazıyor), 'oturBos', 'saplak', 'azar', 'isaret', 'bel', 'arka' (oturup arkasına bakıyor)
// =============================================================

const Karakter = (() => {
  const TIPLER = [
    { ad: 'Kel Dev', aciklama: 'Kel, 110 kilo', ten: '#e3b48f', gomlek: '#4a7cc0', pantolon: '#2c2f38', ayakkabi: '#1a1a1a', sac: 'kel', gen: 1.34, gobek: 0.25, boy: 1.03, em: '🧑‍🦲' },
    { ad: 'Sakallı Abi', aciklama: 'Göbekli, saçlı sakallı, 95 kilo', ten: '#d9a77f', gomlek: '#5e7d4c', pantolon: '#3a3a42', ayakkabi: '#2a1a10', sac: 'kisa', sacRenk: '#2a1a10', sakal: '#2a1a10', uzunSakal: true, gen: 1.2, gobek: 1.0, boy: 0.98, tespih: true, em: '🧔' },
    { ad: 'Mavi Göz', aciklama: 'Uzun boylu, kaslı, 110 kilo', ten: '#efc19c', gomlek: '#23262e', pantolon: '#41506a', ayakkabi: '#e8e8e8', sac: 'kisa', sacRenk: '#7a5230', gozRenk: '#2f8cff', gen: 1.3, kas: true, gobek: 0.25, boy: 1.13, em: '💪' },
    { ad: 'Motorcu', aciklama: 'Uzun saçlı, gözlüklü, ufak tefek', ten: '#ecc4a2', gomlek: '#3a3a40', ceket: '#161618', pantolon: '#33465e', ayakkabi: '#111', sac: 'uzun', sacRenk: '#1c1410', gozluk: true, gen: 0.9, ince: true, boy: 0.9, em: '🏍️' },
    { ad: 'Estetikli', aciklama: 'Uzun saçlı, kaslı, burun ameliyatlı', ten: '#e2b08a', gomlek: '#b8323a', pantolon: '#2a2a2e', ayakkabi: '#f2f2f2', sac: 'uzun', sacRenk: '#5a3a1e', burunBant: true, burmaBiyik: '#4a2e16', gen: 1.22, kas: true, boy: 1.02, em: '👃' },
    { ad: 'Küpeli', aciklama: 'Uzun boylu, 90 kilo, küpeli', ten: '#dcae86', gomlek: '#e07a2a', kapsonlu: true, pantolon: '#2b2b33', ayakkabi: '#fafafa', sac: 'kisa', sacRenk: '#1a120c', kupe: true, biyik: '#2a1a10', gen: 1.08, boy: 1.1, em: '💎' },
  ];
  const PATRON_TIP = { ad: 'Patron', ten: '#e8bc98', gomlek: '#f4f4f0', ceket: '#262b36', kravat: '#b8202a', pantolon: '#262b36', ayakkabi: '#111', sac: 'kisa', sacRenk: '#3a3632', gen: 1.08, boy: 1.0 };

  // Öğle yemeğini getiren kurye: kırmızı hırka, sırtında ve göğsünde "METİN USTA KEBAP", kırmızı kep
  const KURYE_TIP = { ad: 'Kurye', ten: '#d9a77f', ceket: '#c81e28', gomlek: '#f4f4f0', pantolon: '#2b2b33', ayakkabi: '#111', sac: 'kisa', sacRenk: '#1a120c', kep: '#c81e28', yazi: ['METİN USTA', 'KEBAP'], gen: 1.02, boy: 1.0 };
  function yaziDoku(satirlar, w, h, renk = '#ffffff', arka = null) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    if (arka) { g.fillStyle = arka; g.fillRect(0, 0, w, h); }
    g.fillStyle = renk; g.textAlign = 'center'; g.textBaseline = 'middle';
    satirlar.forEach((s, i) => { g.font = `900 ${i ? h * 0.36 : h * 0.3}px Nunito, Arial`; g.fillText(s, w / 2, h / (satirlar.length + 1) * (i + 1) + (i ? h * 0.04 : 0)); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  const geoCache = new Map(), matCache = new Map();
  const kutu = (w, h, d) => { const k = `k${w},${h},${d}`; if (!geoCache.has(k)) geoCache.set(k, new THREE.BoxGeometry(w, h, d)); return geoCache.get(k); };
  const silindir = (r1, r2, h, n = 10) => { const k = `s${r1},${r2},${h},${n}`; if (!geoCache.has(k)) geoCache.set(k, new THREE.CylinderGeometry(r1, r2, h, n)); return geoCache.get(k); };
  const kure = (r, n = 10) => { const k = `y${r},${n}`; if (!geoCache.has(k)) geoCache.set(k, new THREE.SphereGeometry(r, n, Math.max(6, n - 3))); return geoCache.get(k); };
  const mat = (renk, parlak) => { const k = renk + (parlak ? 'p' : ''); if (!matCache.has(k)) matCache.set(k, parlak ? new THREE.MeshPhongMaterial({ color: renk, shininess: 80 }) : new THREE.MeshLambertMaterial({ color: renk })); return matCache.get(k); };
  function parca(geo, renk, x, y, z, ebeveyn, parlak) { const m = new THREE.Mesh(geo, mat(renk, parlak)); m.position.set(x, y, z); m.castShadow = true; ebeveyn.add(m); return m; }

  // Bekleme odasında seçilen kıyafet: üst rengi, pantolon rengi, ayakkabı, aksesuar (-1 / 'yok' = karakterin kendi hali)
  const GIYIM = {
    ust: ['#4a7cc0', '#c83a3a', '#3a9a5a', '#e0a020', '#7a4ab8', '#2a2a30', '#f2f2f0', '#e07a2a', '#2ab0b8', '#d86aa0'],
    alt: ['#2c2f38', '#41506a', '#5a4632', '#7a7a80', '#1a1a1e', '#c8b090'],
    ayk: [
      { ad: 'Siyah klasik', renk: '#151515' }, { ad: 'Kahve klasik', renk: '#5a3418' },
      { ad: 'Beyaz spor', renk: '#f2f2f2', taban: '#b8b8b8' }, { ad: 'Kırmızı spor', renk: '#d83a2a', taban: '#ffffff' }, { ad: 'Mavi spor', renk: '#2a6ac8', taban: '#ffffff' },
    ],
    aks: [{ id: 'yok', ad: 'Yok', em: '➖' }, { id: 'kravat', ad: 'Kravat', em: '👔' }, { id: 'papyon', ad: 'Papyon', em: '🎀' }, { id: 'kart', ad: 'Yaka kartı', em: '🪪' }, { id: 'kulaklik', ad: 'Kulaklık', em: '🎧' }, { id: 'saat', ad: 'Kol saati', em: '⌚' }],
  };
  function giydir(taban, giy) {
    const t = { ...taban };
    if (!giy) return t;
    const ust = GIYIM.ust[giy.ust], alt = GIYIM.alt[giy.alt], ayk = GIYIM.ayk[giy.ayk];
    if (ust) { if (t.ceket) t.ceket = ust; else t.gomlek = ust; }
    if (alt) t.pantolon = alt;
    if (ayk) { t.ayakkabi = ayk.renk; t.taban = ayk.taban || null; }
    const aks = GIYIM.aks[giy.aks];
    if (aks && aks.id !== 'yok') t.aks = aks.id;
    return t;
  }

  function yap(tipNo, giy) {
    const t = giydir(tipNo === 'patron' ? PATRON_TIP : tipNo === 'kurye' ? KURYE_TIP : (TIPLER[tipNo] || TIPLER[0]), giy);
    const g = new THREE.Group();
    const govdeG = new THREE.Group(); g.add(govdeG);
    const gen = t.gen || 1, inc = t.ince ? 0.86 : 1, kas = t.kas ? 1.18 : 1;
    // Bacaklar: kalçadan döner, dizden bükülür
    const bacak = s => {
      const p = new THREE.Group(); p.position.set(0.13 * s * gen, 0.86, 0); govdeG.add(p);
      parca(kutu(0.19 * inc * Math.min(gen, 1.2), 0.44, 0.22), t.pantolon, 0, -0.2, 0, p);
      const diz = new THREE.Group(); diz.position.set(0, -0.4, 0); p.add(diz);
      parca(kutu(0.17 * inc, 0.36, 0.19), t.pantolon, 0, -0.17, 0, diz);
      parca(kutu(0.19, 0.11, 0.3), t.ayakkabi, 0, -0.4, 0.05, diz);
      if (t.taban) parca(kutu(0.2, 0.035, 0.31), t.taban, 0, -0.455, 0.05, diz);   // spor ayakkabının beyaz tabanı
      p.userData.diz = diz;
      return p;
    };
    const bacakL = bacak(1), bacakR = bacak(-1);
    // Gövde
    const gw = 0.5 * gen * inc, gd = 0.3 * Math.max(1, gen * 0.9);
    const ust = t.ceket || t.gomlek;
    parca(kutu(gw, 0.68, gd), ust, 0, 1.2, 0, govdeG);
    if (t.gobek) {   // göbek: önde yuvarlak çıkıntı
      const gb = parca(kure(0.25, 14), ust, 0, 1.02, gd / 2 - 0.06 + t.gobek * 0.05, govdeG);
      gb.scale.set(gw / 0.5 * 0.95, 0.85 + t.gobek * 0.3, 0.55 + t.gobek * 0.55);
    }
    if (t.ceket && t.gomlek) {   // ceketin önü açık: içte gömlek
      parca(kutu(0.14, 0.6, 0.02), t.gomlek, 0, 1.22, gd / 2 + 0.005, govdeG);
      if (t.kravat) { parca(kutu(0.06, 0.42, 0.02), t.kravat, 0, 1.25, gd / 2 + 0.018, govdeG); parca(kutu(0.08, 0.06, 0.02), t.kravat, 0, 1.48, gd / 2 + 0.018, govdeG); }
      else parca(kutu(0.02, 0.62, 0.02), '#b8b8c0', 0.08, 1.2, gd / 2 + 0.015, govdeG);   // fermuar
    }
    if (t.kapsonlu) {   // kapüşonlu: arkada kapüşon, önde cep ve ipler
      parca(kutu(0.36, 0.2, 0.14), t.gomlek, 0, 1.5, -gd / 2 - 0.04, govdeG);
      parca(kutu(0.32, 0.16, 0.02), '#c8641e', 0, 1.0, gd / 2 + 0.01, govdeG);
      [-1, 1].forEach(s => parca(kutu(0.015, 0.16, 0.015), '#fff', s * 0.05, 1.42, gd / 2 + 0.015, govdeG));
    }
    parca(kutu(gw + 0.02, 0.08, gd + 0.02), '#222', 0, 0.88, 0, govdeG);   // kemer
    // Aksesuarlar (göğüs): göbekliyse kravat göbeğin üstünde biter
    const on = gd / 2 + 0.012 + (t.gobek ? 0.02 : 0);
    if (t.aks === 'kravat') {
      const kr = (t.gomlek === '#c83a3a' || t.ceket === '#c83a3a') ? '#1a2a6a' : '#c0202a', uz = t.gobek ? 0.24 : 0.42;
      parca(kutu(0.07, 0.06, 0.02), kr, 0, 1.49, on, govdeG); parca(kutu(0.06, uz, 0.02), kr, 0, 1.46 - uz / 2, on, govdeG);
    }
    if (t.aks === 'papyon') { [-1, 1].forEach(s => { const p = parca(kutu(0.07, 0.06, 0.02), '#1a1a1e', s * 0.045, 1.5, on, govdeG); p.rotation.z = s * 0.3; }); parca(kutu(0.03, 0.03, 0.025), '#1a1a1e', 0, 1.5, on, govdeG); }
    if (t.aks === 'kart') {
      [-1, 1].forEach(s => { const ip = parca(kutu(0.015, 0.22, 0.012), '#2a6ac8', s * 0.05, 1.42, on, govdeG); ip.rotation.z = s * -0.25; });
      parca(kutu(0.1, 0.13, 0.012), '#ffffff', 0, 1.26, on + 0.004, govdeG); parca(kutu(0.1, 0.03, 0.014), '#2a6ac8', 0, 1.31, on + 0.004, govdeG);
    }
    if (t.yazi) {   // sırtta büyük, göğüste küçük yazı
      const sirt = new THREE.Mesh(new THREE.PlaneGeometry(gw * 0.96, 0.36), new THREE.MeshBasicMaterial({ map: yaziDoku(t.yazi, 256, 128), transparent: true }));
      sirt.position.set(0, 1.27, -gd / 2 - 0.006); sirt.rotation.y = Math.PI; govdeG.add(sirt);
      const gogus = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.105), new THREE.MeshBasicMaterial({ map: yaziDoku(t.yazi, 128, 64), transparent: true }));
      gogus.position.set(-0.13, 1.38, gd / 2 + 0.006); govdeG.add(gogus);
    }
    // Kollar: omuzdan döner, dirsekten bükülür
    const kol = s => {
      const p = new THREE.Group(); p.position.set((gw / 2 + 0.08 * kas) * s, 1.48, 0); govdeG.add(p);
      parca(kutu(0.15 * kas, 0.33, 0.16 * kas), ust, 0, -0.16, 0, p);
      const dirsek = new THREE.Group(); dirsek.position.set(0, -0.31, 0); p.add(dirsek);
      parca(kutu(0.14 * kas, 0.27, 0.15 * kas), t.kas && !t.ceket ? t.ten : ust, 0, -0.12, 0, dirsek);
      const el = parca(kutu(0.12, 0.11, 0.13), t.ten, 0, -0.31, 0, dirsek);
      p.userData.dirsek = dirsek; p.userData.el = el;
      return p;
    };
    const kolL = kol(1), kolR = kol(-1);
    if (t.aks === 'saat') { parca(kutu(0.15 * kas + 0.01, 0.05, 0.16 * kas + 0.01), '#2a2a2e', 0, -0.24, 0, kolL.userData.dirsek); parca(kutu(0.05, 0.04, 0.02), '#d8d8e0', 0, -0.24, 0.08 * kas + 0.01, kolL.userData.dirsek, true); }
    if (t.tespih) {   // sol elde tespih: boncuk halkası + püskül
      const tg = new THREE.Group(); tg.position.set(0, -0.36, 0.02); kolL.userData.dirsek.add(tg);
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; parca(kure(0.018, 6), '#1f6a3a', Math.sin(a) * 0.05, -0.07 - Math.cos(a) * 0.07, 0, tg, true); }
      parca(kutu(0.02, 0.07, 0.02), '#d8b84a', 0, -0.18, 0, tg);
    }
    // Baş
    const bas = new THREE.Group(); bas.position.set(0, 1.73, 0); govdeG.add(bas);
    parca(kutu(0.31, 0.33, 0.31), t.ten, 0, 0, 0, bas);
    parca(kutu(0.05, 0.08, 0.06), t.ten, 0.165, 0, 0, bas); parca(kutu(0.05, 0.08, 0.06), t.ten, -0.165, 0, 0, bas);   // kulaklar
    if (t.aks === 'kulaklik') {   // başın üstünden geçen bant + kulaklarda yastıklar
      parca(kutu(0.38, 0.035, 0.06), '#222', 0, 0.215, 0, bas);
      [-1, 1].forEach(s => { parca(kutu(0.03, 0.2, 0.05), '#222', s * 0.19, 0.11, 0, bas); parca(kutu(0.06, 0.12, 0.12), '#c83a3a', s * 0.2, 0, 0, bas); });
    }
    // Gözler (beyaz + renkli göz bebeği)
    [-1, 1].forEach(s => {
      parca(kutu(0.07, 0.05, 0.02), '#fff', s * 0.07, 0.03, 0.156, bas);
      parca(kutu(0.035, 0.045, 0.02), t.gozRenk || '#2a1a10', s * 0.07, 0.03, 0.163, bas);
      parca(kutu(0.08, 0.02, 0.02), t.sacRenk || '#3a2a1a', s * 0.07, 0.085, 0.158, bas);   // kaş
    });
    // Burun
    if (t.burunBant) {
      parca(kutu(0.045, 0.06, 0.04), t.ten, 0, -0.02, 0.17, bas);                 // küçük kalkık burun
      parca(kutu(0.1, 0.03, 0.012), '#f4f4f0', 0, -0.005, 0.193, bas);           // ameliyat bandı
    } else parca(kutu(0.06, 0.08, 0.05), t.ten, 0, -0.03, 0.17, bas);
    // Ağız
    parca(kutu(0.1, 0.02, 0.01), '#8a3a2a', 0, -0.1, 0.158, bas);
    if (t.gozluk) {
      [-1, 1].forEach(s => { parca(kutu(0.1, 0.08, 0.012), '#111', s * 0.07, 0.03, 0.172, bas); parca(kutu(0.075, 0.055, 0.01), '#9ad4ff', s * 0.07, 0.03, 0.178, bas); });
      parca(kutu(0.04, 0.015, 0.01), '#111', 0, 0.045, 0.176, bas);
      [-1, 1].forEach(s => parca(kutu(0.012, 0.015, 0.17), '#111', s * 0.158, 0.04, 0.09, bas));
    }
    if (t.sakal) {   // sakal: çene + yanaklar + bıyık
      parca(kutu(0.33, t.uzunSakal ? 0.22 : 0.12, 0.08), t.sakal, 0, t.uzunSakal ? -0.17 : -0.12, 0.14, bas);
      [-1, 1].forEach(s => parca(kutu(0.04, 0.2, 0.25), t.sakal, s * 0.158, -0.06, 0.03, bas));
      parca(kutu(0.18, 0.04, 0.03), t.sakal, 0, -0.075, 0.172, bas);
    }
    if (t.biyik) parca(kutu(0.13, 0.022, 0.012), t.biyik, 0, -0.083, 0.162, bas);   // ince, hafif bıyık
    if (t.burmaBiyik) {   // burma bıyık: ortada gür, uçları yanlara uzayıp yukarı kıvrılır
      const r = t.burmaBiyik;
      parca(kutu(0.12, 0.032, 0.016), r, 0, -0.083, 0.163, bas);
      [-1, 1].forEach(s => {
        const kol = parca(kutu(0.07, 0.022, 0.014), r, s * 0.09, -0.088, 0.163, bas); kol.rotation.z = s * -0.18;   // yana, hafif aşağı
        const uc = parca(kutu(0.02, 0.04, 0.012), r, s * 0.128, -0.07, 0.163, bas); uc.rotation.z = s * -0.45;     // yukarı kıvrılan uç
        parca(kutu(0.018, 0.016, 0.012), r, s * 0.14, -0.05, 0.163, bas);                                          // ucun burulmuş tepesi
      });
    }
    if (t.kupe) parca(silindir(0.025, 0.025, 0.012, 10), '#ffd23f', -0.19, -0.06, 0.01, bas, true).rotation.z = Math.PI / 2;
    switch (t.sac) {
      case 'kel': parca(kutu(0.315, 0.04, 0.315), t.ten, 0, 0.17, 0, bas, true); break;   // parlayan kel kafa
      case 'kisa': parca(kutu(0.33, 0.09, 0.33), t.sacRenk, 0, 0.16, -0.005, bas); parca(kutu(0.33, 0.2, 0.05), t.sacRenk, 0, 0.06, -0.155, bas); [-1, 1].forEach(s => parca(kutu(0.02, 0.12, 0.2), t.sacRenk, s * 0.16, 0.09, -0.04, bas)); break;
      case 'uzun':
        parca(kutu(0.34, 0.1, 0.34), t.sacRenk, 0, 0.16, -0.005, bas);
        parca(kutu(0.34, 0.52, 0.07), t.sacRenk, 0, -0.08, -0.17, bas);   // arkada omuza inen saç
        [-1, 1].forEach(s => parca(kutu(0.04, 0.42, 0.22), t.sacRenk, s * 0.175, -0.04, -0.05, bas));
        break;
    }
    if (t.kep) { parca(kutu(0.34, 0.1, 0.34), t.kep, 0, 0.2, 0, bas); parca(kutu(0.3, 0.025, 0.16), t.kep, 0, 0.16, 0.22, bas); }
    // Şaplak izi (ensede kırmızı el): gerektiğinde görünür
    const iz = parca(kutu(0.2, 0.17, 0.01), '#ff2a2a', 0, -0.08, -0.17 - (t.sac === 'uzun' ? 0.05 : 0), bas);
    iz.material = new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0 });
    const boy = t.boy || 1;
    g.scale.set(1, boy, 1);
    g.userData = { t, govdeG, bacakL, bacakR, kolL, kolR, bas, faz: Math.random() * 6, durum: 'dur', saplakT: 0, iz, izT: 0, boy, zipT: 0 };
    return g;
  }

  // Hareketler. hiz: yürüme hızı (m/s), dt: saniye
  function guncelle(g, durum, dt, hiz = 0) {
    const u = g.userData, { govdeG, bacakL, bacakR, kolL, kolR, bas } = u;
    u.faz += dt * (durum === 'yuru' ? 2.2 + hiz * 2.2 : 1.2);
    const yumusak = (o, h, k = 10) => o + (h - o) * Math.min(1, dt * k);
    const ayarla = (obj, x, y, z, k) => { obj.rotation.x = yumusak(obj.rotation.x, x, k); obj.rotation.y = yumusak(obj.rotation.y, y || 0, k); obj.rotation.z = yumusak(obj.rotation.z, z || 0, k); };
    const sw = Math.sin(u.faz);
    let gy = 0, bl = 0, br = 0, dl = 0, dr = 0, kl = 0, kr = 0, el = 0, er = 0, kzl = 0, kzr = 0, bx = 0, by = 0, eg = 0;
    const oturuyor = durum === 'otur' || durum === 'oturBos' || durum === 'arka';
    if (oturuyor) {
      gy = (0.5 - 0.86) / 1;   // kalça sandalye yüksekliğine
      bl = br = -1.5; dl = dr = 1.45;
      if (durum === 'otur') {   // klavyeye yazıyor
        kl = kr = -1.0; el = er = -0.5;
        kl += Math.sin(u.faz * 9) * 0.05; kr += Math.cos(u.faz * 11) * 0.05;
        bx = 0.15 + Math.sin(u.faz * 0.7) * 0.03;
      } else if (durum === 'arka') { kl = -0.4; kr = 0.1; el = -1.2; by = Math.PI * 0.55; eg = 0; }
      else { kl = kr = 0.1; el = er = -0.3; bx = -0.05; by = Math.sin(u.faz * 0.6) * 0.3; }
    } else if (durum === 'yuru') {
      const a = Math.min(1, hiz / 2.5) * 0.7;
      bl = sw * a; br = -sw * a; dl = Math.max(0, -sw) * a * 1.2; dr = Math.max(0, sw) * a * 1.2;
      kl = -sw * a * 0.8; kr = sw * a * 0.8; el = er = -0.3;
      gy = Math.abs(Math.cos(u.faz)) * 0.04;
    } else if (durum === 'azar') { kl = kr = 0.05; el = er = -0.1; bx = 0.45; eg = 0.12; }
    else if (durum === 'isaret') { kr = -1.55; er = 0; kl = 0.1; el = -0.2; kzr = 0; bx = -0.05; }
    else if (durum === 'bel') { kl = kr = -0.2; el = er = -1.8; kzl = -0.6; kzr = 0.6; }
    else { kl = kr = Math.sin(u.faz) * 0.03; el = er = -0.15; }
    // Şaplak: sağ kol yukarı kalkar ve hızla iner
    if (u.saplakT > 0) {
      u.saplakT = Math.max(0, u.saplakT - dt);
      const p = 1 - u.saplakT / 0.55;
      if (p < 0.35) { kr = -2.6 * (p / 0.35); er = -0.6; kzr = 0.3; }
      else { const q = Math.min(1, (p - 0.35) / 0.15); kr = -2.6 + q * 1.9; er = -0.6 + q * 0.4; kzr = 0.3; }
      eg = 0.15;
    }
    // Şaplak yedi: kafa öne sarsılır, iz kızarır
    if (u.zipT > 0) { u.zipT = Math.max(0, u.zipT - dt); bx = 0.5 * Math.sin(u.zipT / 0.5 * Math.PI); gy += 0.08 * Math.sin(u.zipT / 0.5 * Math.PI); }
    if (u.izT > 0) { u.izT = Math.max(0, u.izT - dt); u.iz.material.opacity = Math.min(0.85, u.izT / 2); } else u.iz.material.opacity = 0;
    const k = u.saplakT > 0 ? 30 : 12;
    govdeG.position.y = yumusak(govdeG.position.y, gy, 14);
    govdeG.rotation.x = yumusak(govdeG.rotation.x, eg, 10);
    ayarla(bacakL, bl, 0, 0, 14); ayarla(bacakR, br, 0, 0, 14);
    ayarla(bacakL.userData.diz, dl, 0, 0, 14); ayarla(bacakR.userData.diz, dr, 0, 0, 14);
    ayarla(kolL, kl, 0, kzl, k); ayarla(kolR, kr, 0, kzr, k);
    ayarla(kolL.userData.dirsek, el, 0, 0, k); ayarla(kolR.userData.dirsek, er, 0, 0, k);
    ayarla(bas, bx, by, 0, 10);
  }
  function saplakAt(g) { g.userData.saplakT = 0.55; }
  function saplakYe(g) { g.userData.zipT = 0.5; g.userData.izT = 6; }

  function sil(g) { g.parent?.remove(g); }

  return { TIPLER, GIYIM, yap, guncelle, saplakAt, saplakYe, sil };
})();
