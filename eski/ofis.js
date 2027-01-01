// =============================================================
// Şaplak - ofisin planı: duvarlar, masalar, koltuklar, patronun yolları, çarpışma.
// Hem tarayıcıda hem Node'da çalışır (motor testleri için).
// Yön (yaw): karakter +z'ye bakarken 0; ileri yön = (sin yaw, cos yaw).
// =============================================================

const Ofis = (() => {
  // Oda: x -9..9, z -6.5..6.5
  const ODA = { x1: -9, x2: 9, z1: -6.5, z2: 6.5, h: 3.2 };
  // Büyük masa (ortada, uzun kenarı x yönünde)
  const MASA = { x1: -2.4, x2: 4.4, z1: -0.95, z2: 0.95, h: 0.76 };
  // 6 koltuk: 0-2 bir tarafta (z+, masaya -z yönünde bakar), 3-5 karşıda (z-, +z'ye bakar)
  const KOLTUK_X = [-1.2, 1.0, 3.2];
  const KOLTUKLAR = [
    ...KOLTUK_X.map((x, i) => ({ no: i, x, z: 1.5, yaw: Math.PI })),
    ...KOLTUK_X.map((x, i) => ({ no: i + 3, x, z: -1.5, yaw: 0 })),
  ];
  // Kalkınca koltuğun arkasında durursun
  // (sandalye kalkınca 0.35 geri itilir; kalkan kişi sandalyenin hemen arkasında, içinde değil)
  const kalkYeri = k => ({ x: k.x, z: k.z + Math.sign(k.z) * 0.95 });
  const SANDALYE_R = 0.26;   // sandalyenin çarpışma yarıçapı
  // Mutfaktaki kahve makinesinin önü (burada E ile kahve içilir)
  const KAHVE = { x: 7.2, z: -4.95, menzil: 1.1 };
  // Yazıcının önü (kuzey duvarı, x -3.1): burada E ile kağıt konur / çıktı alınır
  const YAZICI = { x: -3.1, z: -5.3, menzil: 1.2 };
  // 3D yazıcının önü (kuzey duvarı, x 1.5): Makine Mühendisi parça koyar, Mekanik çıkarır
  const YAZICI3D = { x: 1.5, z: -5.25, menzil: 1.2 };

  // Patron: masası batı duvarında; koltuğunda bize (masaya) sırtı dönük oturur.
  const PATRON = {
    koltuk: { x: -6.7, z: 0 },
    sirtYaw: -Math.PI / 2,        // duvara bakıyor (sırtı bize)
    bakisYaw: Math.PI / 2,        // döndü: masaya bakıyor
    masa: { x1: -8.6, x2: -7.4, z1: -1.3, z2: 1.3, h: 0.78 },
    azarYeri: { x: -4.8, z: 0 },  // azar yiyen burada durur
    gorusAci: 0.95,               // yarım açı (rad) ≈ 55°
    gorusMenzil: 16,
    hiz: 1.9,
  };

  // Katı kutular (oyuncular içinden geçemez)
  const KUTULAR = [
    { ...MASA, ad: 'masa' },
    { ...PATRON.masa, ad: 'patronMasa' },
    { x1: -7.25, x2: -6.15, z1: -0.45, z2: 0.45, ad: 'patronKoltuk' },
    // köşedeki eşyalar
    { x1: 7.6, x2: 8.9, z1: 4.6, z2: 6.4, ad: 'fotokopi' },
    { x1: 8.2, x2: 8.9, z1: -1.0, z2: 1.0, ad: 'dolap' },
    { x1: 6.6, x2: 8.9, z1: -6.4, z2: -5.3, ad: 'mutfak' },
    { x1: -8.9, x2: -8.3, z1: 4.9, z2: 6.4, ad: 'saksi1' },
    { x1: -8.9, x2: -8.3, z1: -6.4, z2: -4.9, ad: 'saksi2' },
    { x1: 2.2, x2: 2.8, z1: 5.9, z2: 6.4, ad: 'sebil' },
    { x1: -3.6, x2: -2.6, z1: -6.4, z2: -5.9, ad: 'yazici' },
    { x1: 0.95, x2: 2.05, z1: -6.4, z2: -5.75, ad: 'yazici3d' },
  ];
  const GOVDE_R = 0.32;

  // Daire ile kutuların ve duvarların çarpışması: konumu dışarı iter
  function it(p, r = GOVDE_R) {
    p.x = Math.max(ODA.x1 + r, Math.min(ODA.x2 - r, p.x));
    p.z = Math.max(ODA.z1 + r, Math.min(ODA.z2 - r, p.z));
    for (const k of KUTULAR) {
      const cx = Math.max(k.x1, Math.min(k.x2, p.x)), cz = Math.max(k.z1, Math.min(k.z2, p.z));
      const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d < r) {
        if (d > 1e-6) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
        else {   // tam içindeyse en yakın kenara
          const s = [[p.x - k.x1, -1, 0], [k.x2 - p.x, 1, 0], [p.z - k.z1, 0, -1], [k.z2 - p.z, 0, 1]].sort((a, b) => a[0] - b[0])[0];
          if (s[1]) p.x = s[1] < 0 ? k.x1 - r : k.x2 + r; else p.z = s[2] < 0 ? k.z1 - r : k.z2 + r;
        }
      }
    }
    return p;
  }

  // ---------- Patronun yürüyüş ağı (masanın çevresi) ----------
  const DUGUMLER = [
    [-5.4, 0],     // 0: patron masasının önü
    [-3.4, -2.5],  // 1
    [-3.4, 2.5],   // 2
    [1.0, -2.6],   // 3
    [1.0, 2.6],    // 4
    [5.6, -2.5],   // 5
    [5.6, 2.5],    // 6
    [-6.2, 0],     // 7: koltuğun yanı
  ];
  const KENARLAR = [[0, 1], [0, 2], [1, 2], [1, 3], [3, 5], [2, 4], [4, 6], [5, 6], [0, 7]];
  const komsu = DUGUMLER.map(() => []);
  KENARLAR.forEach(([a, b]) => { komsu[a].push(b); komsu[b].push(a); });
  // iki nokta arasında masa var mı? (düz yürünebilir mi)
  function gorunur(ax, az, bx, bz) {
    const k = { x1: MASA.x1 - 0.45, x2: MASA.x2 + 0.45, z1: MASA.z1 - 0.45, z2: MASA.z2 + 0.45 };
    const kes = (x1, z1, x2, z2) => {
      let t0 = 0, t1 = 1; const dx = x2 - x1, dz = z2 - z1;
      for (const [p, q] of [[-dx, x1 - k.x1], [dx, k.x2 - x1], [-dz, z1 - k.z1], [dz, k.z2 - z1]]) {
        if (Math.abs(p) < 1e-9) { if (q < 0) return false; continue; }
        const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
      }
      return t0 < t1;
    };
    return !kes(ax, az, bx, bz);
  }
  // Nokta masaya (ve çevresindeki boşluğa) çok yakınsa en yakın kenarın dışına çıkar.
  // Böylece patronun yolu hiçbir zaman masanın içinden düz geçmez.
  function disari(x, z, pay = 0.5) {
    const k = { x1: MASA.x1 - pay, x2: MASA.x2 + pay, z1: MASA.z1 - pay, z2: MASA.z2 + pay };
    if (x <= k.x1 || x >= k.x2 || z <= k.z1 || z >= k.z2) return [x, z];
    const s = [[x - k.x1, k.x1 - 0.01, z], [k.x2 - x, k.x2 + 0.01, z], [z - k.z1, x, k.z1 - 0.01], [k.z2 - z, x, k.z2 + 0.01]].sort((a, b) => a[0] - b[0])[0];
    return [s[1], s[2]];
  }
  // (ax,az) → (bx,bz) yolu: [ [x,z], ... ] son nokta hedef
  function yol(ax, az, bx, bz) {
    [ax, az] = disari(ax, az); [bx, bz] = disari(bx, bz);
    if (gorunur(ax, az, bx, bz)) return [[bx, bz]];
    const bas = DUGUMLER.map((d, i) => i).filter(i => gorunur(ax, az, DUGUMLER[i][0], DUGUMLER[i][1]));
    const son = new Set(DUGUMLER.map((d, i) => i).filter(i => gorunur(DUGUMLER[i][0], DUGUMLER[i][1], bx, bz)));
    if (!bas.length || !son.size) return DUGUMLER.slice(0, 1).map(d => d.slice()).concat([[bx, bz]]);
    const uz = (i, x, z) => Math.hypot(DUGUMLER[i][0] - x, DUGUMLER[i][1] - z);
    const mesafe = DUGUMLER.map(() => Infinity), once = DUGUMLER.map(() => -1), bitti = new Set();
    bas.forEach(i => { mesafe[i] = uz(i, ax, az); });
    for (;;) {
      let en = -1; mesafe.forEach((m, i) => { if (!bitti.has(i) && m < Infinity && (en < 0 || m < mesafe[en])) en = i; });
      if (en < 0) break; bitti.add(en);
      komsu[en].forEach(j => { const m = mesafe[en] + uz(j, DUGUMLER[en][0], DUGUMLER[en][1]); if (m < mesafe[j]) { mesafe[j] = m; once[j] = en; } });
    }
    let enSon = -1, enM = Infinity;
    son.forEach(i => { const m = mesafe[i] + uz(i, bx, bz); if (m < enM) { enM = m; enSon = i; } });
    if (enSon < 0) return [[bx, bz]];
    const sira = []; for (let i = enSon; i >= 0; i = once[i]) sira.unshift(DUGUMLER[i].slice());
    sira.push([bx, bz]);
    return sira;
  }
  // Masanın etrafında tur atan devriye yolu (rastgele yönde)
  function devriye(sol) {
    const y = sol ? [0, 2, 4, 6, 5, 3, 1, 0] : [0, 1, 3, 5, 6, 4, 2, 0];
    return y.map(i => DUGUMLER[i].slice());
  }

  // Patron (px,pz,yaw) bu noktayı görüyor mu?
  function gorur(px, pz, yaw, x, z, aci = PATRON.gorusAci, menzil = PATRON.gorusMenzil) {
    const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
    if (d > menzil) return false;
    if (d < 0.8) return true;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    return (dx * fx + dz * fz) / d >= Math.cos(aci);
  }

  // Şaplak: vuran hedefin arkasında ve yakında mı?
  const SAPLAK_MENZIL = 1.45;
  function arkasinda(vx, vz, hx, hz, hYaw, menzil = SAPLAK_MENZIL) {
    const dx = vx - hx, dz = vz - hz, d = Math.hypot(dx, dz);
    if (d > menzil || d < 0.05) return false;
    const fx = Math.sin(hYaw), fz = Math.cos(hYaw);
    return (dx * fx + dz * fz) / d < -0.2;   // hedefin baktığı yönün tersi tarafında
  }

  // Mesai 08:00-17:00 (9 saat) seçilen süreye bölünür; 12:00-13:00 öğle arası
  const MESAI = { bas: 8 * 60, son: 17 * 60, molaBas: 12 * 60, molaSon: 13 * 60 };
  const saatDk = (t, sure) => MESAI.bas + Math.max(0, Math.min(1, t / sure)) * (MESAI.son - MESAI.bas);
  const dkdenT = (dk, sure) => (dk - MESAI.bas) / (MESAI.son - MESAI.bas) * sure;
  const molaMi = (t, sure) => { const d = saatDk(t, sure); return t >= 0 && d >= MESAI.molaBas && d < MESAI.molaSon; };

  const aciFark =(a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

  return { MESAI, saatDk, dkdenT, molaMi, ODA, MASA, KOLTUKLAR, kalkYeri, SANDALYE_R, KAHVE, YAZICI, YAZICI3D, PATRON, KUTULAR, GOVDE_R, it, yol, devriye, gorunur, gorur, arkasinda, SAPLAK_MENZIL, aciFark, DUGUMLER };
})();
if (typeof module !== 'undefined') module.exports = Ofis;
