// =============================================================
// Şaplak - HAREKET
// Yere gerçekten basan adımlar, iki kemikli kol/bacak çözümü, oturma, klavye yazma, arkaya bakma, azar işitme,
// şaplak atma (gerilme, vuruş, savrulma) ve şaplak yeme (kafa savrulur, eliyle ensesini ovar).
// Kemik duruşu: her kemik için R (3x3, bağlama duruşuna göre dönme) ve P (eklemin yeri); karakterin kendi uzayında.
// =============================================================
const Hareket = (() => {
  const Kasaba = { ANIMLER: [], KAT_Y: 3.8, zeminY: () => 0, icBina: () => null, it: (x, z) => ({ x, z }) };      // ofiste zemin düz
  const { sin, cos, sqrt, abs, min, max, PI, atan2, hypot, exp, floor, random } = Math, D2 = PI / 180, KN = Model.KN, NK = 55;
  const KALCA = 0, BEL = 1, GOGUS = 2, BOYUN = 3, BAS = 4, KOPRU = [5, 9], KOL = [6, 10], ON = [7, 11], EL = [8, 12], UYL = [13, 17], BAL = [14, 18], AYA = [15, 19], PAR = [16, 20], ONT = [21, 22], P1 = [23, 28], SAPKA = 33, EK = 34, TOPUZ = 35, HOROZ = 36, HE = 37, HF = 45, KOLT = [53, 54];
  const kis = (x, a, b) => (x < a ? a : x > b ? b : x), yum = (a, b, x) => { const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return t * t * (3 - 2 * t); }, kar = (a, b, t) => a + (b - a) * t, kesir = x => x - floor(x), acf = a => { a = (a + PI) % (2 * PI); if (a < 0) a += 2 * PI; return a - PI; };

  // ================= 3x3 matris işleri (satır sıralı, dizi + başlangıç) =================
  function euler(o, i, yaw, pit, rol) {
    const cy = cos(yaw), sy = sin(yaw), cx = cos(pit), sx = sin(pit), cz = cos(rol), sz = sin(rol), b0 = sy * sx, b2 = cy * sx;
    o[i] = cy * cz + b0 * sz; o[i + 1] = b0 * cz - cy * sz; o[i + 2] = sy * cx;
    o[i + 3] = cx * sz; o[i + 4] = cx * cz; o[i + 5] = -sx;
    o[i + 6] = b2 * sz - sy * cz; o[i + 7] = sy * sz + b2 * cz; o[i + 8] = cy * cx;
  }
  // o = A·B  (o, B ile aynı dizi olabilir ama aynı yer olmamalı)
  function carp(o, i, A, a, B, b) {
    for (let r = 0; r < 3; r++) {
      const x = A[a + r * 3], y = A[a + r * 3 + 1], z = A[a + r * 3 + 2], p = x * B[b] + y * B[b + 3] + z * B[b + 6], q = x * B[b + 1] + y * B[b + 4] + z * B[b + 7], s = x * B[b + 2] + y * B[b + 5] + z * B[b + 8];
      o[i + r * 3] = p; o[i + r * 3 + 1] = q; o[i + r * 3 + 2] = s;
    }
  }
  function eksen(o, i, x, y, z, a) { const c = cos(a), s = sin(a), t = 1 - c; o[i] = t * x * x + c; o[i + 1] = t * x * y - s * z; o[i + 2] = t * x * z + s * y; o[i + 3] = t * x * y + s * z; o[i + 4] = t * y * y + c; o[i + 5] = t * y * z - s * x; o[i + 6] = t * x * z - s * y; o[i + 7] = t * y * z + s * x; o[i + 8] = t * z * z + c; }
  // bağlama çerçevesi: [yön, menteşe, dik]  (menteşe yöne dik hale getirilir)
  function cerceve(dx, dy, dz, hx, hy, hz) {
    let l = hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; const k = dx * hx + dy * hy + dz * hz; hx -= dx * k; hy -= dy * k; hz -= dz * k; l = hypot(hx, hy, hz) || 1; hx /= l; hy /= l; hz /= l;
    return Float64Array.of(dx, dy, dz, hx, hy, hz, dy * hz - dz * hy, dz * hx - dx * hz, dx * hy - dy * hx);
  }
  // R = yeni çerçeve · eski çerçeveᵀ
  function yonla(o, i, C, dx, dy, dz, hx, hy, hz) {
    let l = 1 / (sqrt(dx * dx + dy * dy + dz * dz) || 1e-9); dx *= l; dy *= l; dz *= l; const k = dx * hx + dy * hy + dz * hz; hx -= dx * k; hy -= dy * k; hz -= dz * k; l = hx * hx + hy * hy + hz * hz;
    if (l < 1e-10) { hx = abs(dy) < 0.9 ? 0 : 1; hy = abs(dy) < 0.9 ? 1 : 0; hz = 0; const q = dx * hx + dy * hy; hx -= dx * q; hy -= dy * q; hz -= dz * q; l = hx * hx + hy * hy + hz * hz; }
    l = 1 / sqrt(l); hx *= l; hy *= l; hz *= l; const nx = dy * hz - dz * hy, ny = dz * hx - dx * hz, nz = dx * hy - dy * hx;
    for (let e = 0; e < 3; e++) { const a = C[e], b = C[3 + e], c = C[6 + e]; o[i + e] = dx * a + hx * b + nx * c; o[i + 3 + e] = dy * a + hy * b + ny * c; o[i + 6 + e] = dz * a + hz * b + nz * c; }
  }

  // ================= Duruş değişkenleri =================
  // kalça: yer(0-2) dönüş(3-5) · bel(6-8) · göğüs(9-11) · baş(12-14) · sol kol(15..28) · sağ kol(29..42) · 43: eller yerin(1)/göğsün(0) çerçevesinde
  // ayak sol(44..48) sağ(49..53): x z yön kalkma eğim · 54,55: ayak serbest · 56,57: diz açıklığı · 58: etrafa bakınma · 59: nefes
  const NX = 60, KX = 0, KY = 1, KZ = 2, KW = 3, KP = 4, KR = 5, BW = 6, BP = 7, BR = 8, GW = 9, GP = 10, GR = 11, HW = 12, HP = 13, HR = 14, KO = [15, 29], CER = 43, AY = [44, 49], SER = 54, DZ = 56, BK = 58, NF = 59;
  // kol: 0-2 bilek yeri (x dışa doğru +), 3-5 parmak yönü, 6-8 başparmak yönü, 9 dirsek dönüşü, 10 yumruk, 11 işaret parmağı, 12 başparmak, 13 omuz kaldırma
  function kol(X, y, x, yy, z, ax, ay, az, tx, ty, tz, dir = 0, yk = 0.3, is = yk, bp = 0.3, om = 0) {
    const o = KO[y], s = y ? -1 : 1; X[o] = x * s; X[o + 1] = yy; X[o + 2] = z; let l = 1 / hypot(ax, ay, az); X[o + 3] = ax * s * l; X[o + 4] = ay * l; X[o + 5] = az * l;
    l = 1 / hypot(tx, ty, tz); X[o + 6] = tx * s * l; X[o + 7] = ty * l; X[o + 8] = tz * l; X[o + 9] = dir; X[o + 10] = yk; X[o + 11] = is; X[o + 12] = bp; X[o + 13] = om;
  }
  // avucuyla bir sapı tutan el: p sapın tutulan yeri (x dışa doğru +), t sapın yönü (başparmak ucu), a parmakların gittiği yön
  function tut(X, y, px, py, pz, ax, ay, az, tx, ty, tz, dir = 0, yk = 0.86, is = yk * 0.94, bp = 0.7, om = 0) {
    let l = 1 / hypot(tx, ty, tz); tx *= l; ty *= l; tz *= l; const k = ax * tx + ay * ty + az * tz; ax -= tx * k; ay -= ty * k; az -= tz * k; l = 1 / hypot(ax, ay, az); ax *= l; ay *= l; az *= l;
    const nx = ay * tz - az * ty, ny = az * tx - ax * tz, nz = ax * ty - ay * tx; kol(X, y, px - ax * 0.064 - nx * 0.024, py - ay * 0.064 - ny * 0.024, pz - az * 0.064 - nz * 0.024, ax, ay, az, tx, ty, tz, dir, yk, is, bp, om);
  }
  // omuzdan salınan kol: te öne açı, e dirsek kırığı, ab yana açı
  function salla(X, k, y, te, e, ab, yk, ic = 0.12) {
    const t = k.t, ca = cos(ab), s1 = sin(te), c1 = cos(te), s2 = sin(te + e), c2 = cos(te + e), fx = sin(ab) * 0.4 - ic * (0.3 + e * 0.35), l = 1 / hypot(fx, 1);
    kol(X, y, t.omx + t.L1 * sin(ab) + t.L2 * fx * l, t.omy - t.L1 * c1 * ca - t.L2 * c2 * l, t.omz + t.L1 * s1 * ca + t.L2 * s2 * l, fx, -c2, s2, -0.28, s2, c2, 0, yk, yk * 0.85, 0.35);
  }
  function ayak(X, y, x, z, yon, kal = 0, eg = 0, serbest = 0) { const o = AY[y], s = y ? -1 : 1; X[o] = x * s; X[o + 1] = z; X[o + 2] = yon * s; X[o + 3] = kal; X[o + 4] = eg; X[SER + y] = serbest; }
  function sifir(X) { X.fill(0); X[NF] = 1; ayak(X, 0, 0.105, 0.015, 0.15); ayak(X, 1, 0.105, -0.015, 0.15); }
  function govde(X, kp, bp, gp, hp) { X[KP] = kp; X[BP] = bp; X[GP] = gp; X[HP] = hp; }
  function sarkik(X, k, y, t, yk = 0.32) { const w = 0.012 * sin(t * 0.9 + y * 2); kol(X, y, k.t.omx + 0.080, 0.832, 0.035 + w, 0.05, -1, 0.16, -0.22, 0.12, 1, 0, yk, yk * 0.8, 0.3); }
  function oturus(X, k) { X[KY] = (0.45 + 0.105 * k.t.kb - k.t.uyY) / k.t.kb; X[KZ] = -0.03; ayak(X, 0, 0.125, 0.40, 0.10); ayak(X, 1, 0.125, 0.40, 0.10); X[CER] = 1; }

  // ---------- Ayakta beklerken: ağırlık bir bacaktan ötekine geçer ----------
  function dur(X, t, k) {
    sifir(X); const q = kis(sin(t * 0.62) * 2.4, -1, 1), no = -1;
    X[KX] = q * 0.034; X[KR] = q * 0.040; X[KW] = -q * 0.05; X[BR] = -q * 0.030; X[GR] = -q * 0.018; X[KY] = 0.006; govde(X, 0.015, 0.0, 0.01, 0.02); X[BK] = 1; sarkik(X, k, 0, t); sarkik(X, k, 1, t);
    if (no === 0 || no === 10) kol(X, 0, 0.190, 0.985, 0.090, -0.42, -0.86, 0.30, -0.55, 0.25, 0.8, -0.35, 0.75, 0.6, 0.0);        // başparmak kemerde
    else if (no === 4 || no === 2) {                                                                                                // eller önde kavuşuk
      kol(X, 0, 0.055, 0.985, 0.215, -0.93, -0.12, 0.34, -0.05, 0.95, 0.3, -0.25, 0.42, 0.36, 0.3); kol(X, 1, 0.035, 0.990, 0.235, -0.92, -0.18, 0.36, -0.02, 0.93, 0.35, -0.25, 0.34, 0.28, 0.3); X[KX] *= 0.5; X[KR] *= 0.5;
    } else if (no === 6) kol(X, 1, 0.115, 1.270, 0.190, -0.55, 0.60, 0.40, 0.35, 0.75, -0.3, -0.2, 0.72, 0.6, 0.0);                  // tulumun askısını tutar
    else if (no === 8) kol(X, 1, 0.180, 0.990, 0.110, -0.50, -0.80, 0.25, -0.50, 0.3, 0.8, -0.4, 0.55, 0.5, 0.0);
  }
  // ---------- Yürüyüş ve koşu: leğen bacakla, omuz ve kollar bacağın tersine döner; baş karşıya bakar ----------
  function yuru(X, _, k) {
    sifir(X); const t = k.t, f = k.faz * 2 * PI, c = cos(f - 0.13), s = sin(f - 0.3), r = k.kos, g = k.guc, lg = kar(0.133, 0.150, r) * g, om = kar(0.205, 0.345, r) * g;
    X[KW] = -c * lg; X[GW] = c * om; X[HW] = -c * (om - lg) * 0.92; X[KR] = s * 0.050 * g * (1 - 0.3 * r); X[BR] = -s * 0.034 * g; X[GR] = -s * 0.024 * g;
    govde(X, 0.028 + 0.105 * r, 0.016 + 0.05 * r + 0.010 * g * cos(2 * f - 0.5), 0.018 + 0.06 * r, -0.036 - 0.15 * r - 0.010 * g * cos(2 * f - 0.5)); X[BK] = 0.5 * (1 - r);
    const A = (0.37 + 0.41 * r) * g, of = 0.0 - 0.13 * r, e0 = 0.28 + 1.24 * r;
    for (let y = 0; y < 2; y++) { const w = y ? c : -c; salla(X, k, y, of + A * w, e0 + (0.17 + 0.10 * r) * w * g + 0.04 * (1 - g), 0.09 + 0.05 * r + (t.uzun ? 0.065 : 0), 0.34 + 0.4 * r, 0.12 + 0.30 * r * (0.5 + 0.5 * w)); }
  }
  // ---------- İşler ----------
  const IS = {
    calis(X, t, k) { sifir(X); govde(X, 0.10, 0.10, 0.12, 0.30); X[KY] = -0.03; X[KX] = 0.018 * sin(t * 1.7); X[GW] = 0.07 * sin(t * 2.5); X[CER] = 1; ayak(X, 0, 0.13, 0.05, 0.15); ayak(X, 1, 0.13, -0.06, 0.2); const a = t * 5;
      kol(X, 1, 0.09 + 0.05 * sin(a), 1.02 + 0.025 * sin(a * 2), 0.38 + 0.04 * cos(a), -0.40, -0.35, 1, -0.30, 0.9, 0.3, 0, 0.62, 0.5, 0.5); kol(X, 0, 0.12 + 0.012 * sin(a), 0.99, 0.37, -0.55, -0.15, 1, -0.3, 1, 0.2, 0, 0.55, 0.45, 0.45); },
    ara(X, t) { sifir(X); govde(X, 0.24, 0.17, 0.17, 0.22 + 0.08 * sin(t * 0.9)); X[HW] = 0.28 * sin(t * 1.3); X[KZ] = -0.07; X[KY] = -0.045; X[CER] = 1; X[GW] = 0.10 * sin(t * 2.1); ayak(X, 0, 0.14, 0.06, 0.15); ayak(X, 1, 0.14, -0.05, 0.2);
      for (let y = 0; y < 2; y++) { const a = t * 4.4 + y * PI; kol(X, y, 0.13 + 0.07 * sin(a), 0.83 + 0.05 * cos(a), 0.44 + 0.06 * cos(a * 0.9 + 1), -0.12, -0.62, 0.75, -0.75, 0.25, 0.4, 0.15, 0.45 + 0.28 * sin(a * 1.5), 0.40, 0.35); } },
    cevir(X, t) { sifir(X); govde(X, 0.20, 0.13, 0.08, 0.02); X[KY] = -0.12; X[KZ] = -0.05; X[HW] = -0.55; X[HR] = 0.20; X[CER] = 1; ayak(X, 0, 0.13, 0.12, 0.1); ayak(X, 1, 0.14, -0.12, 0.25); const p = 0.95 * sin(t * 1.5) + 0.22 * sin(t * 4.1);
      kol(X, 1, 0.02, 1.08, 0.44, -0.12, 0.02, 1, sin(p), cos(p), 0, 0.1, 0.55, 0.38, 0.55); kol(X, 0, 0.22, 1.27, 0.43, -0.12, 0.93, 0.36, -1, -0.1, 0.1, 0.2, 0.06, 0.03, 0.05); },
    uzan(X, t) { sifir(X); govde(X, -0.02, -0.03, -0.05, -0.42); X[KY] = 0.045; X[KR] = -0.05; X[GR] = -0.10; X[GW] = 0.16; X[HW] = -0.18; ayak(X, 0, 0.10, 0.03, 0.08, 0, 0.42); ayak(X, 1, 0.10, 0.04, 0.08, 0, 0.48); X[CER] = 1; const a = t * 2.1;
      kol(X, 1, 0.13 + 0.035 * sin(a), 1.905 + 0.03 * sin(a * 1.4), 0.24 + 0.02 * cos(a), -0.06, 1, 0.22, -1, 0, 0.1, 0.2, 0.28 + 0.24 * sin(a * 2), 0.22, 0.2, 0.32); kol(X, 0, 0.27, 1.26, 0.37, -0.1, 0.94, 0.34, -1, 0, 0.1, 0.15, 0.05, 0.03, 0.05); },
    yirt(X, t) { sifir(X); const u = kesir(t / 1.35), cek = yum(0.30, 0.62, u) * (1 - yum(0.74, 1, u)), kav = 1 - yum(0.62, 0.70, u) + yum(0.92, 1, u); govde(X, 0.02 + 0.05 * cek, 0.02 + 0.06 * cek, 0.02 + 0.06 * cek, -0.05 + 0.18 * cek); X[GW] = 0.10 * cek; X[KY] = -0.012 - 0.03 * cek; X[CER] = 1; ayak(X, 0, 0.12, 0.05, 0.12); ayak(X, 1, 0.12, -0.05, 0.18);
      kol(X, 1, 0.10 + 0.05 * cek, 1.64 - 0.46 * cek, 0.41 - 0.10 * cek, -0.20, 0.55 - 0.35 * cek, 0.8, -0.85, 0.25, 0.2, 0.05, 0.62 * kav + 0.2, 0.60 * kav + 0.1, 0.6 * kav); kol(X, 0, 0.13, 1.63 - 0.36 * yum(0.40, 0.68, u) * (1 - yum(0.78, 1, u)), 0.40, -0.20, 0.5, 0.8, -0.85, 0.25, 0.2, 0.05, 0.75, 0.68, 0.6); },
    kes(X, t) { sifir(X); const s = max(0, sin(t * 4.6)) ** 0.6; govde(X, -0.02, -0.03, -0.05, -0.55); X[KY] = -0.005 - 0.01 * s; X[CER] = 1; ayak(X, 0, 0.13, 0.06, 0.12); ayak(X, 1, 0.13, -0.05, 0.2); const x = 0.085 - 0.045 * s;
      for (let y = 0; y < 2; y++) kol(X, y, x, 1.80 + 0.012 * s, 0.23, -0.28, 0.95, 0.30, -0.5, -0.1, -0.8, 0.45, 0.62 + 0.22 * s, 0.58 + 0.2 * s, 0.5, 0.2); },
    dov(X, t) { sifir(X); const u = kesir(t / 1.1), kal = yum(0.04, 0.68, u) * (1 - yum(0.70, 0.86, u) ** 1.6), vur = yum(0.80, 0.87, u) * (1 - yum(0.90, 1, u)); govde(X, 0.10 + 0.04 * vur, 0.08 + 0.06 * (1 - kal), 0.10 + 0.12 * (1 - kal) - 0.05 * kal, 0.30 - 0.08 * kal); X[KY] = -0.03 - 0.025 * (1 - kal); X[GW] = 0.10 - 0.36 * kal; X[HW] = -0.05 + 0.26 * kal; X[KX] = -0.012 * kal; X[CER] = 1; ayak(X, 0, 0.14, 0.13, 0.1); ayak(X, 1, 0.14, -0.13, 0.35);
      kol(X, 1, kar(0.105, 0.285, kal), kar(1.015, 1.60, kal), kar(0.375, 0.04, kal * kal), kar(-0.12, 0.0, kal), kar(-0.62, 0.78, kal), kar(0.76, 0.55, kal), 0, kar(0.70, 0.55, kal), kar(0.62, -0.78, kal), 0.1 - 0.25 * kal, 0.92, 0.9, 0.75, 0.08 * kal); kol(X, 0, 0.12, 0.985, 0.385, -0.62, -0.30, 0.72, -0.25, 0.9, 0.3, 0, 0.60, 0.5, 0.45); },
    dok(X, t) { sifir(X); govde(X, 0.13, 0.10, 0.09, 0.34); X[KY] = -0.03; X[CER] = 1; X[GR] = 0.03 * sin(t * 0.9); ayak(X, 0, 0.13, 0.07, 0.12); ayak(X, 1, 0.13, -0.07, 0.25); const a = t * 1.8;
      kol(X, 1, 0.075 + 0.02 * sin(a * 0.5), 1.235 + 0.016 * sin(a), 0.40, -0.42, 0.10, 0.88, -0.80, -0.60 - 0.12 * sin(a), 0.0, -0.45, 0.60, 0.52, 0.55); kol(X, 0, 0.13, 1.00, 0.37, -0.60, 0.05, 0.8, -0.2, 1, 0.1, 0, 0.52, 0.45, 0.45); },
    cok(X, t) { sifir(X); X[KY] = -0.55; X[KZ] = -0.12; govde(X, 0.30, 0.26, 0.18, 0.02); X[CER] = 1; X[GW] = 0.05 * sin(t * 2.2); ayak(X, 0, 0.15, 0.13, 0.18); ayak(X, 1, 0.13, -0.17, 0.12, 0, 0.72); X[DZ] = 0.15; X[DZ + 1] = 0.05; const u = kesir(t / 0.9), v = yum(0, 0.45, u) * (1 - yum(0.45, 1, u));
      kol(X, 1, 0.03 + 0.04 * v, 0.245 + 0.03 * v, 0.40 + 0.08 * v, -0.30, -0.55, 0.8, -0.55, 0.5, 0.5, 0.1, 0.62, 0.45, 0.6); kol(X, 0, 0.10, 0.215, 0.42, -0.35, -0.55, 0.75, -0.6, 0.5, 0.5, 0.1, 0.55, 0.4, 0.5); },
    otur(X, t, k) { sifir(X); oturus(X, k); govde(X, -0.04, 0.05, 0.05, 0.04); X[BK] = 0.9; const n = 0.004 * sin(t * 1.4); for (let y = 0; y < 2; y++) kol(X, y, 0.125, 0.625 + n, 0.275, -0.08, -0.22, 1, -1, 0.12, 0.05, 0.1, 0.20, 0.16, 0.2); },
    kumar(X, t, k) { sifir(X); oturus(X, k); const u = kesir(t / 3.1), at = yum(0.10, 0.28, u) * (1 - yum(0.36, 0.60, u)), al = yum(0.05, 0.11, u) * (1 - yum(0.27, 0.32, u)); govde(X, 0.04, 0.09, 0.10 + 0.05 * at, 0.26 - 0.10 * at); X[HW] = 0.20 * sin(t * 0.7) * (1 - at); X[GW] = 0.10 * at;
      kol(X, 0, 0.065, 0.985, 0.300, -0.55, 0.40, 0.72, -0.05, 0.85, -0.45, 0.1, 0.55, 0.42, 0.35); kol(X, 1, 0.045 + 0.05 * at, 0.985 - 0.16 * at, 0.295 + 0.20 * at, -0.45, 0.25 - 0.5 * at, 0.8, -0.45, 0.8, -0.2, 0.1, 0.50, 0.32 + 0.25 * al, 0.45 + 0.2 * al); },
    tras(X, t) { sifir(X); govde(X, 0.10, 0.09, 0.09, 0.30); X[KY] = -0.02; X[KX] = 0.02 * sin(t * 0.8); X[GW] = 0.12; X[CER] = 1; ayak(X, 0, 0.13, 0.06, 0.12); ayak(X, 1, 0.13, -0.06, 0.2); const u = kesir(t / 1.25), s = yum(0, 0.6, u) * (1 - yum(0.72, 1, u)), uz = yum(0.66, 0.80, u) * (1 - yum(0.86, 1, u));
      kol(X, 1, 0.055 + 0.03 * uz, 1.265 - 0.075 * s, 0.375 - 0.03 * uz, -0.55, -0.10, 0.80, -0.35, 0.65, -0.55, -0.25, 0.55, 0.30, 0.45); kol(X, 0, 0.115, 1.335, 0.365, -0.72, -0.20, 0.60, -0.35, 0.8, 0.45, -0.2, 0.22, 0.15, 0.2); },
    dans(X, t) { sifir(X); const a = t * 2 * PI / 1.05, s = sin(a), L = max(0, s), R = max(0, -s); X[KY] = -0.045 + 0.05 * abs(s); X[KX] = -0.035 * s; X[KR] = 0.05 * s; X[KW] = 0.34 * sin(a / 2 + 0.6); X[GW] = -0.20 * sin(a / 2 + 0.6); X[BR] = -0.05 * s; X[GR] = -0.05 * s; govde(X, 0.0, -0.02, -0.02, -0.05); X[HR] = 0.10 * sin(a / 2);
      ayak(X, 0, 0.085 + 0.02 * L, 0.02 + 0.33 * L, 0.15, 0.30 * L, 0.25 * L, 1); ayak(X, 1, 0.085 + 0.02 * R, 0.02 + 0.33 * R, 0.15, 0.30 * R, 0.25 * R, 1); for (let y = 0; y < 2; y++) { const w = sin(a + y * PI); kol(X, y, 0.36 + 0.03 * w, 1.70 + 0.05 * w, 0.10, 0.12 + 0.25 * w, 1, 0.12, -0.9, 0.2, 0.45, 0.15, 0.18, 0.10, 0.15, 0.18); } },
    besle(X, t) { sifir(X); const s = 0.5 + 0.5 * sin(t * 1.9); govde(X, 0.12, 0.09, 0.08, 0.18); X[KY] = -0.025; X[CER] = 1; ayak(X, 0, 0.13, 0.13, 0.1); ayak(X, 1, 0.13, -0.11, 0.3);
      kol(X, 1, 0.085, 1.045 + 0.02 * s, 0.415 + 0.05 * s, -0.12, 0.06, 1, 0.95, 0.25, 0.1, 0.05, 0.22, 0.14, 0.15); kol(X, 0, 0.085, 1.035 + 0.02 * s, 0.395 + 0.05 * s, -0.12, 0.06, 1, 0.95, 0.25, 0.1, 0.05, 0.25, 0.18, 0.2); },
    ye(X, t, k) { sifir(X); oturus(X, k); const u = kesir(t / 2.5), g = yum(0.20, 0.46, u) * (1 - yum(0.62, 0.88, u)); govde(X, 0.06, 0.10, 0.12 - 0.02 * g, 0.24 - 0.12 * g);
      kol(X, 1, kar(0.10, 0.075, g), kar(0.845, 1.115, g), kar(0.345, 0.205, g), kar(-0.35, -0.62, g), kar(-0.30, 0.42, g), kar(0.85, 0.42, g), kar(-0.5, -0.2, g), 0.75, kar(0.2, -0.55, g), 0.12, 0.62, 0.42, 0.55); kol(X, 0, 0.17, 0.805, 0.315, -0.60, -0.08, 0.8, -0.6, 0.55, 0.3, 0.1, 0.25, 0.2, 0.25); },
    yas(X, t) { sifir(X); X[KR] = 0.014 * sin(t * 0.8); X[GP] = 0.09; X[BP] = 0.05; X[HP] = 0.50 + 0.02 * sin(t * 0.7); X[KY] = -0.012; ayak(X, 0, 0.09, 0.0, 0.12); ayak(X, 1, 0.09, 0.0, 0.12);
      kol(X, 0, 0.045, 0.905, 0.190, -0.72, -0.60, 0.36, -0.15, 0.55, 0.8, -0.1, 0.45, 0.4, 0.3); kol(X, 1, 0.035, 0.915, 0.210, -0.72, -0.60, 0.38, -0.12, 0.55, 0.8, -0.1, 0.38, 0.32, 0.3); },
    ver(X, t) { sifir(X); const u = kesir(t / 2.6), s = yum(0.05, 0.40, u) * (1 - yum(0.72, 0.98, u)); govde(X, 0.03, 0.03 + 0.04 * s, 0.04 + 0.05 * s, 0.06); X[GW] = 0.06 + 0.20 * s; X[HW] = -0.05 - 0.15 * s; ayak(X, 0, 0.11, -0.03, 0.15); ayak(X, 1, 0.11, 0.08, 0.12);
      kol(X, 1, 0.115 - 0.05 * s, 1.03 + 0.07 * s, 0.30 + 0.16 * s, -0.15, 0.05, 1, 0.45 + 0.4 * s, 0.75 - 0.4 * s, 0.1, 0, 0.45, 0.30, 0.45); kol(X, 0, 0.265, 0.835, 0.03, 0.05, -1, 0.16, -0.22, 0.12, 1, 0, 0.32, 0.26, 0.3); },
    // dua: ayakta, baş hafif önde, avuçlar göğüs hizasında göğe açık
    dua(X, t) { sifir(X); X[GP] = 0.02; X[BP] = 0.01; X[HP] = 0.23 + 0.012 * sin(t * 0.6); X[KR] = 0.006 * sin(t * 0.5); ayak(X, 0, 0.085, 0.0, 0.05); ayak(X, 1, 0.085, 0.0, 0.05); for (let y = 0; y < 2; y++) kol(X, y, 0.105, 1.205 + 0.004 * sin(t * 1.4), 0.265, -0.13, 0.52, 0.84, 1, 0.16, 0.05, -0.05, 0.13, 0.09, 0.06); },
    bicak(X, t) { sifir(X); const p = t / 0.7, ger = yum(0, 0.34, p) * (1 - yum(0.36, 0.56, p)), vur = yum(0.38, 0.58, p) * (1 - yum(0.95, 1.5, p)); govde(X, 0.05 + 0.08 * vur, 0.04 + 0.06 * vur, 0.05 + 0.05 * vur, 0.02); X[KZ] = -0.03 * ger + 0.11 * vur; X[KY] = -0.045 - 0.035 * vur; X[GW] = 0.05 - 0.42 * ger + 0.42 * vur; X[KW] = -0.10 * ger + 0.10 * vur; X[HW] = -X[GW] * 0.7; ayak(X, 0, 0.13, -0.10 + 0.04 * vur, 0.3); ayak(X, 1, 0.12, 0.16, 0.08);
      kol(X, 1, 0.17 + 0.10 * ger - 0.08 * vur, 1.06 + 0.02 * vur, 0.26 - 0.26 * ger + 0.22 * vur, -0.14, -0.22 + 0.06 * vur, 1, -0.35, 0.92, 0.15, 0.1, 0.92, 0.9, 0.6); kol(X, 0, 0.20, 1.12, 0.24, -0.55, 0.45, 0.7, -0.35, 0.75, -0.3, 0, 0.35, 0.28, 0.25); },
    goster(X, t) { sifir(X); const s = 0.02 * sin(t * 2.3); X[GW] = 0.22; X[KW] = 0.05; X[HW] = -0.16; X[KY] = -0.01; kol(X, 1, 0.115, 1.435 + s, 0.455, -0.03, 0.05 + s, 1, -0.35, 0.94, 0, 0.05, 0.92, 0.02, 0.55, 0.05); kol(X, 0, 0.265, 0.835, 0.03, 0.05, -1, 0.16, -0.22, 0.12, 1, 0, 0.34, 0.28, 0.3); },
    eller(X, t) { sifir(X); const s = 0.005 * sin(t * 7.3) + 0.004 * sin(t * 11.1); govde(X, -0.01, -0.02, -0.03, 0.0); X[KY] = -0.02; X[BK] = 0.35; for (let y = 0; y < 2; y++) kol(X, y, 0.315 + s, 1.665 + s, 0.085, 0.03, 1, 0.03, -1, 0.03, 0.08, 0.30, 0.10, 0.06, 0.08, 0.14); },
    // süpürme: iki el aynı sapta; sapın yerdeki ucu sağa sola gider
    supur(X, t) { sifir(X); const a = t * 3.1, s = sin(a), q = cos(a); govde(X, 0.13, 0.10, 0.09, 0.30); X[KW] = -0.10 * s; X[GW] = -0.24 * s; X[HW] = 0.12 * s; X[KY] = -0.045; X[KX] = 0.02 * s; X[CER] = 1; ayak(X, 0, 0.14, 0.09, 0.12); ayak(X, 1, 0.15, -0.12, 0.3);
      const fx = -0.30 * s, fy = 0.05 + 0.05 * max(0, q), fz = 0.60, ux = 0.16 - 0.06 * s, uy = 1.36, uz = 0.10, l = 1 / hypot(ux - fx, uy - fy, uz - fz), dx = (ux - fx) * l, dy = (uy - fy) * l, dz = (uz - fz) * l;
      tut(X, 0, fx + dx * 1.06, fy + dy * 1.06, fz + dz * 1.06, -0.55, 0.05, 0.75, dx, dy, dz, 0.05); tut(X, 1, -(fx + dx * 0.66), fy + dy * 0.66, fz + dz * 0.66, -0.72, -0.15, 0.62, -dx, dy, dz, 0.05); },
    // ---------- Ofis ----------
    // klavyede yazar; arada sağ el fareye gider (M.fare 0-1)
    yaz(X, t, k) { sifir(X); oturus(X, k); const kb = k.t.kb, f = yum(0.50, 0.90, sin(t * 0.47 + 1.3)), yy = 0.822 / kb, oku = sin(t * 0.31); govde(X, 0.02, 0.07, 0.10, 0.04 + 0.05 * sin(t * 0.53)); X[KZ] = 0.01; X[HW] = 0.10 * oku + 0.05 * f; X[GW] = -0.04 * f; X[BK] = 0.15; ayak(X, 0, 0.13, 0.34, 0.12); ayak(X, 1, 0.12, 0.22, 0.10, 0, 0.35);
      const v = a => max(0, sin(t * a)) * (0.55 + 0.45 * sin(t * 1.9 + a)); kol(X, 0, 0.095 + 0.016 * sin(t * 2.3), yy + 0.004 * v(17), 0.490 + 0.010 * sin(t * 3.1), -0.16, -0.16, 1, -1, 0.10, 0.05, -0.10, 0.26 + 0.16 * v(19.7), 0.20 + 0.20 * v(23.3), 0.14 + 0.1 * v(11));
      kol(X, 1, kar(0.095 + 0.016 * sin(t * 2.7 + 1), 0.300 + 0.014 * sin(t * 1.7), f), yy + 0.004 * v(15) * (1 - f) - 0.004 * f, kar(0.490 + 0.010 * sin(t * 2.6), 0.480 + 0.012 * sin(t * 2.1), f), kar(-0.16, 0.02, f), -0.14, 1, -1, 0.10, 0.05, -0.10, kar(0.26 + 0.16 * v(21.1), 0.34, f), kar(0.20 + 0.20 * v(18.3), 0.26 + 0.14 * max(0, sin(t * 6)), f), kar(0.14, 0.35, f)); },
    oturBos(X, t, k) { sifir(X); oturus(X, k); govde(X, -0.05, 0.02, 0.05, 0.05); X[KZ] = -0.03; X[BK] = 1; X[GW] = 0.05 * sin(t * 0.4); X[HW] = 0.22 * sin(t * 0.43); ayak(X, 0, 0.15, 0.40, 0.15); ayak(X, 1, 0.13, 0.30, 0.20); const n = 0.004 * sin(t * 1.4), y0 = (0.60 + n) / k.t.kb; kol(X, 0, 0.085, y0 + 0.055, 0.215, -0.55, -0.20, 0.80, -0.55, 0.55, -0.1, 0.05, 0.34, 0.28, 0.25); kol(X, 1, 0.075, y0 + 0.075, 0.235, -0.60, -0.18, 0.78, -0.50, 0.55, -0.1, 0.05, 0.30, 0.25, 0.25); },
    // koltukta arkasına döner: sandalye biraz döner, gövde ve baş tamamlar
    arka(X, t, k) { sifir(X); oturus(X, k); govde(X, 0.02, 0.02, 0.05, 0.02); X[KW] = 0.42; X[BW] = 0.34; X[GW] = 0.48; X[HW] = 0.92 + 0.10 * sin(t * 1.1); X[KZ] = -0.02; X[BK] = 0.2; ayak(X, 0, 0.17, 0.30, 0.35); ayak(X, 1, 0.02, 0.38, -0.20, 0, 0.3); const yy = 0.80 / k.t.kb; kol(X, 1, 0.10, yy, 0.36, -0.40, -0.10, 0.9, -0.9, 0.2, 0, 0.1, 0.22, 0.18, 0.2); kol(X, 0, 0.245, 0.90 / k.t.kb, -0.115, -0.30, -0.35, -0.85, -0.3, 0.9, -0.1, 0.25, 0.45, 0.40, 0.3); },
    // azar işitirken: baş önde, omuzlar düşük, eller önde kavuşuk
    azar(X, t) { sifir(X); X[KR] = 0.012 * sin(t * 1.3); X[GP] = 0.11; X[BP] = 0.06; X[HP] = 0.52 + 0.03 * sin(t * 0.9); X[HW] = 0.06 * sin(t * 0.6); X[KY] = -0.014; ayak(X, 0, 0.085, 0.0, 0.05); ayak(X, 1, 0.085, 0.0, 0.05);
      kol(X, 0, 0.045, 0.905, 0.195, -0.72, -0.60, 0.36, -0.15, 0.55, 0.8, -0.1, 0.45, 0.4, 0.3); kol(X, 1, 0.035, 0.915, 0.215, -0.72, -0.60, 0.38, -0.12, 0.55, 0.8, -0.1, 0.38 + 0.08 * sin(t * 5), 0.32, 0.3); },
    // patron azarlıyor: parmak sallar, öteki el belde
    isaret(X, t) { sifir(X); const s = sin(t * 9.5) * (0.6 + 0.4 * sin(t * 1.7)), v = max(0, sin(t * 2.3)); govde(X, 0.05, 0.04 + 0.03 * v, 0.05 + 0.04 * v, 0.06 + 0.05 * v); X[GW] = 0.20; X[HW] = -0.16 + 0.05 * sin(t * 2.9); X[HR] = 0.03 * s; X[KY] = -0.01; ayak(X, 0, 0.13, 0.07, 0.15); ayak(X, 1, 0.13, -0.08, 0.3);
      kol(X, 1, 0.105 - 0.035 * s, 1.415 + 0.025 * v, 0.345 + 0.05 * v, -0.10 + 0.22 * s, 0.88, 0.45, -0.75, 0.10, 0.3, 0.05, 0.92, 0.02, 0.60, 0.06); kol(X, 0, 0.215, 1.045, 0.020, -0.70, -0.42, 0.52, -0.30, 0.35, -0.88, -0.45, 0.30, 0.22, 0.2, 0.04); },
    bel(X, t, k) { dur(X, t, k); govde(X, 0.01, -0.01, -0.01, 0.10); X[HW] = 0.18 * sin(t * 0.8); for (let y = 0; y < 2; y++) kol(X, y, 0.215, 1.045, 0.020, -0.70, -0.42, 0.52, -0.30, 0.35, -0.88, -0.45, 0.30, 0.22, 0.2, 0.05); },
  };
  // şaplak atma: gerilir, savurur, kol hedefin öte yanına geçer. k.vT saniye (0-0.62), k.vY hedef yüksekliği, k.vZ uzaklık (m)
  const VUR = 0.17, VSON = 0.66;
  function vurus(X, k) {
    const T2 = k.vT; if (T2 >= VSON) return; const kb = k.t.kb, ger = yum(0, 0.13, T2) * (1 - yum(0.13, VUR, T2)), vur = yum(0.11, VUR, T2), sav = yum(VUR, 0.27, T2), don = yum(0.36, VSON, T2), w = yum(0, 0.06, T2) * (1 - don), ot = k.vZ / kb, dal = kis(ot - 0.80, 0, 0.42), o = KO[1], h0 = kis(k.vY / kb, 0.95, 1.72);
    const ekle = (i, v) => { X[i] = kar(X[i], v, w); }; ekle(KZ, -0.04 * ger + dal * 0.72 * vur); ekle(KY, -0.02 - 0.05 * vur - dal * 0.10 * vur); ekle(KP, 0.04 + 0.10 * vur); ekle(BP, 0.05 + 0.10 * vur); ekle(GP, 0.04 + 0.12 * vur + max(0, 1.30 - h0) * 0.5); ekle(BW, 0); ekle(KW, -0.22 * ger + 0.20 * vur); ekle(GW, -0.62 * ger + 0.34 * vur + 0.22 * sav); ekle(HW, 0.55 * ger - 0.40 * vur - 0.15 * sav); ekle(HP, 0.02);
    ekle(AY[0], 0.12); ekle(AY[0] + 1, 0.06 + dal * 0.95); ekle(AY[1], 0.13); ekle(AY[1] + 1, -0.16); ekle(AY[1] + 4, 0.35 * vur);
    // bilek yolu: arkada yukarıda → ense → sol taraf aşağı
    const z1 = min(ot - 0.10, 0.60 + dal), hx = kar(kar(0.47, 0.085, vur), -0.30, sav), hy = kar(kar(h0 + 0.16, h0 + 0.005, vur), h0 - 0.10, sav), hz = kar(kar(-0.10, z1, vur), z1 - 0.13, sav), ax = kar(0.20, -0.62, vur), ay = kar(0.86, 0.06, vur), az = kar(-0.35, 0.78, vur), X0 = new Float32Array(NX); kol(X0, 1, hx, hy, hz, ax, ay, az, kar(0.3, 0.05, vur), kar(0.3, 1, vur), kar(0.9, 0.05, vur), kar(0.1, -0.15, vur), 0.04, 0.03, 0.10, 0.08);
    const ce = X[CER]; if (ce < 1 && w > 0) { nokta(k, GOGUS, X[o] * kb, X[o + 1] * kb, X[o + 2] * kb, TP); X[o] = kar(X[o], TP[0] / kb, 1 - ce); X[o + 1] = kar(X[o + 1], TP[1] / kb, 1 - ce); X[o + 2] = kar(X[o + 2], TP[2] / kb, 1 - ce); } for (let i = 0; i < 14; i++) X[o + i] = kar(X[o + i], X0[o + i], w); k.vurC = w;
  }
  // şaplak yeme: baş öne savrulur, omuzlar kalkar, sonra sol el enseyi ovar. k.yT saniye
  const YSON = 2.5;
  function yedi(X, k) {
    const T2 = k.yT; if (T2 >= YSON) return; const s = exp(-T2 * 5.2) * sin(T2 * 15.5), om = yum(0, 0.05, T2) * (1 - yum(0.35, 0.9, T2)), ov = yum(0.34, 0.62, T2) * (1 - yum(1.95, YSON, T2)), o = KO[0];
    X[HP] += 0.95 * s + 0.16 * ov; X[HW] += 0.34 * s * k.yYon + 0.10 * ov; X[HR] += 0.22 * exp(-T2 * 4) * sin(T2 * 19 + 0.6) - 0.10 * ov; X[GP] += 0.26 * s + 0.05 * ov; X[BP] += 0.10 * s; X[KO[0] + 13] += 0.20 * om; X[KO[1] + 13] += 0.24 * om;
    if (ov > 0) { const r = sin(T2 * 15), ce = X[CER], kb = k.t.kb, X0 = new Float32Array(NX); kol(X0, 0, 0.135, 1.515 + 0.014 * r, -0.085, -0.86, 0.18, -0.42, 0.20, -0.25, -0.9, 0.55, 0.26, 0.22, 0.2, 0.22); if (ce > 0) { const q = new Float64Array(3); nokta(k, GOGUS, X0[o] * kb, X0[o + 1] * kb, X0[o + 2] * kb, q); X0[o] = kar(X0[o], q[0] / kb, ce); X0[o + 1] = kar(X0[o + 1], q[1] / kb, ce); X0[o + 2] = kar(X0[o + 2], q[2] / kb, ce); } for (let i = 0; i < 14; i++) X[o + i] = kar(X[o + i], X0[o + i], ov); }
    k.kirp = max(k.kirp, yum(0, 0.03, T2) * (1 - yum(0.42, 0.62, T2)));
  }
  // kutu taşırken iki kol önde; sinsi yürürken gövde öne eğik, eller göğüste
  function tasi(X, w) { const X0 = new Float32Array(NX); for (let y = 0; y < 2; y++) { kol(X0, y, 0.205, 1.055, 0.335, -0.30, 0.10, 0.95, -0.30, 0.95, 0.05, 0.05, 0.20, 0.16, 0.05); const o = KO[y]; for (let i = 0; i < 14; i++) X[o + i] = kar(X[o + i], X0[o + i], w); } X[GP] -= 0.06 * w; X[CER] = kar(X[CER], 1, w); }
  function sinsi(X, k, w) { X[KY] -= 0.055 * w; X[KP] += 0.10 * w; X[BP] += 0.12 * w; X[GP] += 0.13 * w; X[HP] -= 0.26 * w; X[HW] += 0.16 * sin(k.zaman * 1.6) * w; const X0 = new Float32Array(NX), s = 0.025 * sin(k.faz * 2 * PI); for (let y = 0; y < 2; y++) { kol(X0, y, 0.150, 1.175 + (y ? s : -s), 0.255, -0.20, 0.35, 0.80, -0.65, 0.45, -0.2, 0.15, 0.30, 0.22, 0.2, 0.06); const o = KO[y]; for (let i = 0; i < 14; i++) X[o + i] = kar(X[o + i], X0[o + i], w * 0.85); } }
  const ISLER = Kasaba.ANIMLER.map(a => IS[a] || IS.calis), OTURAN = new Set([IS.otur, IS.kumar, IS.ye, IS.yaz, IS.oturBos, IS.arka]);
  const ADLAR = { dur, yuru, otur: IS.yaz, oturBos: IS.oturBos, arka: IS.arka, azar: IS.azar, isaret: IS.isaret, bel: IS.bel, yemek: IS.ye };
  // duruşu adıyla seç (önceki duruştan yumuşak geçer)
  function gecis(k, ad) { const f = ADLAR[ad] || dur; if (f === k.is) return; k.XS.set(k.X); k.gec = 0; const ot = OTURAN.has(f) !== OTURAN.has(k.is); k.gecSure = ot ? 0.48 : f === IS.arka || k.is === IS.arka ? 0.26 : f === yuru || k.is === yuru ? 0.24 : 0.36; k.is = f; }

  // ================= Adım tablosu =================
  // Gerçek insan eklem ölçülerine oturtulmuş, basan ayağı kaydırmayan adımlar; her satır bir hız (m/sn), boylar 1 birimlik kişi için metre.
  // Üreten: araclar/insan/adim-uret.js. L adım çifti boyu · be ayağın yerde kaldığı pay · xb ayağın kalçanın ne kadar önüne bastığı ·
  // h kalçanın yüksekliği (ortalama + iki dalga) · tp parmak ucunda kalkış · kd leğen dönüşü · st basan ayağın eğimi (0,1°) ·
  // sp, g, y: havadaki ayağın eğimi (0,1°), yolun ne kadarını aldığı (1/10000), bilek yüksekliği (0,1 mm)
  const ADIM = [
    { v: 0.5, L: 0.84, be: 0.64, xb: 0.3097, tp: 22, tg: 1, kd: 0.006, h: [0.9293, -0.0014, 0.0009, 0.0005, -0.0005],
      st: [110,85,55,33,17,5,0,0,0,0,0,0,0,0,0,0,0,-1,-6,-16,-29,-42,-56,-71,-89,-110,-134,-158,-181,-214,-260,-315,-373],
      sp: [-373,-405,-433,-452,-459,-454,-438,-415,-386,-354,-320,-286,-252,-217,-182,-146,-110,-76,-44,-16,4,19,29,36,44,52,62,75,88,100,109,113,110],
      g: [0,128,247,356,455,557,688,873,1116,1406,1730,2078,2450,2848,3275,3738,4249,4817,5437,6102,6801,7502,8156,8717,9164,9501,9734,9875,9949,9978,9986,9988,10000],
      y: [1855,1875,1892,1917,1960,2018,2078,2123,2142,2137,2106,2051,1978,1890,1793,1691,1589,1492,1405,1333,1280,1252,1247,1258,1274,1289,1297,1295,1285,1269,1251,1232,1216] },
    { v: 1, L: 1.18, be: 0.605, xb: 0.3862, tp: 27, tg: 1, kd: 0.01, h: [0.9214, -0.0053, -0.0005, 0.0008, -0.0003],
      st: [169,123,75,42,20,7,1,0,0,0,0,0,0,0,0,0,0,-1,-7,-17,-31,-47,-65,-85,-110,-139,-172,-204,-241,-295,-366,-440,-507],
      sp: [-507,-544,-571,-585,-583,-567,-542,-510,-474,-435,-395,-354,-312,-269,-226,-184,-142,-103,-67,-35,-7,16,37,56,76,98,122,148,172,190,195,188,169],
      g: [0,114,211,295,376,485,657,906,1212,1547,1896,2258,2639,3042,3470,3927,4414,4938,5504,6103,6715,7317,7882,8384,8798,9124,9377,9573,9720,9825,9896,9949,10000],
      y: [1935,1984,2062,2175,2326,2486,2614,2678,2682,2643,2573,2477,2359,2224,2077,1924,1770,1623,1491,1383,1308,1267,1259,1274,1297,1319,1332,1337,1332,1316,1292,1265,1240] },
    { v: 1.6, L: 1.5, be: 0.578, xb: 0.4583, tp: 30, tg: 1, kd: 0.013, h: [0.911, -0.0124, -0.0036, -0.0001, -0.0011],
      st: [206,136,71,33,15,5,1,0,0,0,0,0,0,0,0,0,0,-2,-9,-23,-39,-56,-74,-96,-122,-152,-184,-220,-270,-338,-413,-489,-565],
      sp: [-565,-615,-649,-658,-645,-619,-586,-550,-511,-471,-429,-385,-340,-293,-246,-200,-156,-115,-76,-40,-7,23,49,74,99,126,157,194,232,259,263,244,206],
      g: [0,136,254,351,466,648,915,1234,1573,1913,2256,2606,2969,3356,3773,4221,4692,5181,5685,6200,6716,7222,7704,8151,8550,8893,9179,9409,9587,9723,9829,9917,10000],
      y: [1961,2022,2143,2348,2600,2811,2914,2926,2885,2814,2719,2607,2479,2331,2165,1991,1819,1658,1519,1408,1330,1289,1280,1298,1331,1368,1395,1406,1397,1370,1332,1289,1252] },
    { v: 2.2, L: 1.76, be: 0.552, xb: 0.5113, tp: 32, tg: 1, kd: 0.015, h: [0.9022, -0.0204, -0.0063, -0.0023, -0.0028],
      st: [218,128,50,14,5,2,0,0,0,0,0,0,0,0,-1,0,1,-2,-9,-24,-45,-67,-89,-113,-139,-167,-199,-237,-285,-345,-418,-506,-603],
      sp: [-603,-668,-700,-699,-677,-646,-610,-573,-535,-495,-452,-406,-358,-308,-258,-210,-164,-120,-79,-41,-6,27,56,81,106,134,168,212,263,302,308,276,218],
      g: [0,139,239,341,511,770,1084,1420,1761,2099,2432,2767,3121,3502,3911,4346,4803,5275,5756,6243,6733,7214,7673,8097,8476,8805,9082,9310,9493,9643,9772,9889,10000],
      y: [1935,1987,2182,2499,2811,2996,3061,3045,2981,2893,2799,2692,2559,2399,2221,2036,1855,1693,1557,1455,1390,1365,1373,1404,1446,1484,1506,1503,1474,1425,1367,1307,1256] },
    { v: 2.8, L: 1.98, be: 0.39, xb: 0.3679, tp: 30, tg: 0.8, kd: 0.012, h: [0.895, 0.0131, -0.0107, -0.0056, 0.0056],
      st: [-24,-14,2,14,17,13,7,4,1,-1,-4,-6,-7,-7,-7,-11,-19,-32,-50,-71,-97,-126,-159,-194,-232,-270,-306,-339,-369,-399,-433,-471,-513],
      sp: [-513,-587,-656,-704,-742,-777,-808,-831,-842,-838,-818,-784,-735,-676,-611,-542,-469,-390,-307,-222,-143,-78,-33,-3,20,42,65,81,81,57,19,-13,-24],
      g: [0,142,355,666,965,1159,1304,1467,1684,1963,2288,2645,3021,3411,3810,4217,4630,5055,5499,5976,6495,7031,7549,8016,8418,8774,9086,9341,9550,9740,9893,9978,10000],
      y: [1948,1958,1912,1805,1759,1870,2094,2365,2625,2832,2975,3048,3042,2959,2806,2601,2368,2145,1961,1811,1689,1584,1500,1461,1459,1481,1503,1498,1466,1423,1365,1279,1192] },
    { v: 3.7, L: 2.5, be: 0.335, xb: 0.3942, tp: 32, tg: 0.8, kd: 0.013, h: [0.8876, 0.0119, -0.0169, -0.0021, 0.004],
      st: [77,51,26,6,-3,-4,0,3,3,0,-4,-7,-9,-12,-15,-20,-27,-39,-55,-75,-100,-129,-161,-195,-230,-263,-298,-333,-370,-411,-457,-511,-572],
      sp: [-572,-683,-748,-788,-831,-876,-918,-945,-955,-950,-928,-889,-834,-767,-693,-613,-529,-441,-354,-271,-192,-122,-62,-15,22,49,65,74,84,106,129,119,77],
      g: [0,199,425,627,782,944,1142,1380,1663,1988,2347,2728,3118,3512,3906,4301,4702,5127,5584,6065,6559,7054,7534,7984,8404,8787,9124,9407,9630,9787,9885,9949,10000],
      y: [1954,1955,1969,2053,2241,2480,2738,3008,3268,3485,3641,3719,3709,3614,3446,3216,2934,2611,2285,2006,1796,1660,1594,1585,1623,1687,1746,1770,1735,1628,1471,1316,1202] },
    { v: 4.6, L: 2.95, be: 0.29, xb: 0.4012, tp: 34, tg: 0.8, kd: 0.014, h: [0.8845, 0.0082, -0.0219, -0.0016, 0.0016],
      st: [92,68,44,23,8,1,-1,0,0,-1,-4,-8,-10,-13,-15,-20,-28,-41,-58,-80,-105,-133,-162,-193,-223,-253,-284,-316,-352,-392,-438,-491,-553],
      sp: [-553,-718,-822,-861,-896,-940,-986,-1016,-1028,-1021,-998,-957,-896,-824,-745,-660,-569,-474,-381,-293,-210,-135,-70,-17,25,57,75,82,90,112,142,138,92],
      g: [0,199,375,523,688,890,1132,1405,1715,2064,2441,2832,3224,3615,4002,4384,4771,5182,5622,6087,6566,7048,7521,7969,8385,8767,9104,9392,9626,9793,9888,9950,10000],
      y: [1975,1993,2141,2427,2744,3034,3296,3567,3827,4033,4171,4232,4205,4096,3916,3676,3366,2995,2611,2266,1999,1826,1749,1753,1812,1899,1981,2017,1975,1821,1577,1351,1213] },
  ];
  const AN = 32, GA = { L: 1, be: 0.6, xb: 0.4, tp: 0, tg: 1, kd: 0 }, GAD = Object.keys(GA); let gI = 0, gF = 0;
  function adimSec(v) { let i = 0; while (i < ADIM.length - 2 && v > ADIM[i + 1].v) i++; const a = ADIM[i], b = ADIM[i + 1]; gI = i; gF = kis((v - a.v) / (b.v - a.v), 0, 1); for (const e of GAD) GA[e] = a[e] + (b[e] - a[e]) * gF; }
  const oku = (ad, u) => { const q = kis(u, 0, 1) * AN, j = min(AN - 1, floor(q)), r = q - j, a = ADIM[gI][ad], b = ADIM[gI + 1][ad], x = a[j] + (a[j + 1] - a[j]) * r; return x + (b[j] + (b[j + 1] - b[j]) * r - x) * gF; };
  // Merdivende ayak basamağa basar (basamaklar ic.js ile aynı: 19 tane)
  const BASAMAK = Kasaba.KAT_Y / 19;
  function zemin(x, z, y) { let h = Kasaba.zeminY(x, z, y); if (h > 0.001 && h < Kasaba.KAT_Y - 0.001 && Kasaba.icBina(x, z)?.id !== 'kilise') h = (floor(h / BASAMAK) + 0.5) * BASAMAK - 0.015; return abs(h - y) > 0.6 ? y : h; }

  // ================= Tip ölçüleri =================
  const tipler = [];
  function tipi(no) {
    if (tipler[no]) return tipler[no]; const v = Model.veri.tip[no], J = new Float64Array(NK * 3); v.J.forEach((p, i) => { J[i * 3] = p[0]; J[i * 3 + 1] = p[1]; J[i * 3 + 2] = p[2]; });
    const kb = v.boy, d = (a, b) => [J[b * 3] - J[a * 3], J[b * 3 + 1] - J[a * 3 + 1], J[b * 3 + 2] - J[a * 3 + 2]], uz = a => hypot(...a), t = { no, J, v, kb, s: v.s, C: { kol: [], on: [], ont: [], el: [], uy: [], ba: [] }, AX: [] };
    for (let y = 0; y < 2; y++) {
      const u = d(KOL[y], ON[y]), f = d(ON[y], EL[y]), h = [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]];
      t.C.kol.push(cerceve(...u, ...h)); t.C.on.push(cerceve(...f, ...h)); t.C.ont.push(cerceve(...f, 0, 0, 1)); t.C.el.push(cerceve(...f, 0, 0, 1)); const c = t.C.el[y]; t.AX.push(Float64Array.of(-c[3], -c[4], -c[5]));
      const a = d(UYL[y], BAL[y]), b = d(BAL[y], AYA[y]); t.C.uy.push(cerceve(...a, 1, 0, 0)); t.C.ba.push(cerceve(...b, 1, 0, 0)); if (!y) { t.Lk1 = uz(u); t.Lk2 = uz(f); t.Lb1 = uz(a); t.Lb2 = uz(b); }
    }
    t.L1 = t.Lk1 / kb; t.L2 = t.Lk2 / kb; t.omx = J[18] / kb; t.omy = J[19] / kb; t.omz = J[20] / kb; t.uyY = J[UYL[0] * 3 + 1]; t.uyX = J[UYL[0] * 3]; t.ha = J[AYA[0] * 3 + 1]; t.zb = J[PAR[0] * 3 + 2] - J[AYA[0] * 3 + 2]; t.zh = -0.052 * v.s;
    // avuç: sap tutulan yer
    t.es = uz(d(EL[0], P1[0])) / 0.0930; t.AV = [0, 1].map(y => { const c = t.C.el[y], sg = y ? -1 : 1; return Float64Array.of(...[0, 1, 2].map(e => J[EL[y] * 3 + e] + (c[e] * 0.066 + c[6 + e] * 0.0245 * sg) * t.es)); });
    t.SIL = Float64Array.of(...v.sil);
    if (v.hal) {
      t.HU = v.hal; t.uzun = v.hal[0][1] < 0.46; t.HL1 = []; t.HL2 = []; t.HC1 = []; t.HC2 = []; t.HA = [];
      for (let k = 0; k < 8; k++) { const a = d(HE + k, HF + k), f = v.J[HF + k], u = v.hal[k], b = [u[0] - f[0], u[1] - f[1], u[2] - f[2]], an = k * PI / 4, tx = cos(an), tz = -sin(an); t.HL1.push(uz(a)); t.HL2.push(uz(b)); t.HC1.push(cerceve(...a, tx, 0, tz)); t.HC2.push(uz(b) > 0.03 ? cerceve(...b, tx, 0, tz) : cerceve(0, -1, 0, tx, 0, tz)); t.HA.push([sin(an), cos(an)]); }
    }
    return (tipler[no] = t);
  }

  // ================= Kişi =================
  function kur(no, serif) {
    const t = tipi(no), k = { t, serif, R: new Float64Array(NK * 9), P: Float64Array.from(t.J), X: new Float32Array(NX), XS: new Float32Array(NX), XY: new Float32Array(NX), h: 0, is: dur, t0: random() * 60, gec: 1, gecSure: 0.35, zaman: random() * 9, faz: random(), kos: 0, guc: 0, v: 0, vx: 0, vz: 0, yaw: 0, wx: 0, wy: 0, wz: 0, ilk: true, yurur: false, donme: 0, vT: 9, vY: 1.5, vZ: 1, vurC: 0, yT: 9, yYon: 1, tasi: 0, sinsi: 0, olu: null, eskiBicak: false, pelY: t.uyY,
      F: [0, 1].map(() => ({ bx: 0, bz: 0, yon: 0, kip: 0, u: 0, ox: 0, oy: 0, oz: 0, eg: 0, eg0: 0, y0: 0, ax: 0, ay: 0, az: 0, lx: 0, lz: 0, sure: 0.3, tEg: 0, gy: 0, gy0: 0, gy1: null, son: 0, f0: 0, u0: 0, t0: 0, yon0: 0, ters: 0, bs: 0, iner: 0, kay: 0, px: 0, py: 0, pz: 0, rx: 0, ry: 0, rz: 0 })), ters: 0, yg: 0, vg: 0, vh: 0, en: 0, egim: 0, cik: 1, H: new Float64Array(6), nisanVar: false, nisan: 0, nisanC: 0, nisanEgim: 0, tepme: 0, horoz: 0, topuzA: 0, topuzH: 0, bakH: 0, bakP: 0, bakX: 0, bakY: 0, bakT: 0, kirp: 0, kirpT: random() * 4, gozX: 0, gozY: 0, ekK: 0, HP: t.HU ? new Float64Array(16 * 3) : null, HV: t.HU ? new Float64Array(16 * 3) : null, halIlk: true };
    for (let i = 0; i < NK; i++) k.R[i * 9] = k.R[i * 9 + 4] = k.R[i * 9 + 8] = 1; dur(k.X, 0, k); return k;
  }
  // Ayak bileğinin yeri: taban yerde, eg eğimiyle (artı: topuk kalkık, eksi: burun kalkık) → abF ileri, abY yukarı (parmak köküne göre)
  let abF = 0, abY = 0;
  function bilekAt(t, eg) { const c = cos(eg), s = sin(eg); if (eg >= 0) { abF = t.ha * s - t.zb * c; abY = t.ha * c + t.zb * s; } else { abF = t.zh - t.zb + t.ha * s - t.zh * c; abY = t.ha * c + t.zh * s; } }

  // ================= Adımlar =================
  // Adım evresi alınan YOLLA ilerler (zamanla değil): gövde yavaşlarsa bacak da yavaşlar, ayak geride kalmaz, topallama olmaz.
  // Basan ayak yerinden kımıldamaz; havadaki ayak, gövdenin o an nerede olacağına göre yerini bulur.
  // mx, mz: bu karede alınan yol. Yükseklikler dünyaya göre tutulur (merdiven), en sonda kişinin ayağına göre yazılır.
  let bx_ = 0, by_ = 0, bz_ = 0, bt_ = 0, be_ = 0;
  // basan ayak: topuktan parmak ucuna yuvarlanır; pg gövdenin ayağın üstünden ne kadar geçtiği
  function basan(t, F, pg, yan) {
    const be = GA.be, T = GA.tp * D2 * yum(be - 0.13 * GA.tg, be + 0.01, pg) * (1 - 0.5 * yan); let eg = -oku('st', pg / be) * 0.1 * D2 * (1 - 0.4 * yan); if (eg < 0) eg *= 1 - 0.8 * F.bs; if (F.iner) eg += F.iner * 0.34 * (1 - yum(0, 0.17, pg)); bilekAt(t, eg);
    const ile = abF + 0.062 * t.kb * (1 - cos(T)); bx_ = F.bx + sin(F.yon) * ile; bz_ = F.bz + cos(F.yon) * ile; by_ = F.gy + abY + 0.062 * t.kb * sin(T); be_ = eg; bt_ = eg > 0 ? T : eg;
  }
  // merdivende topukla parmak ucu aynı basamağa sığsın diye basılacak yer yürüyüş yönünde ne kadar kaymalı (önce: az önceki kayma, karar değişmesin)
  function basamakKay(x, z, y, cik, D, kb, once) {
    const h = Kasaba.zeminY(x, z, y) / BASAMAK, f = h - floor(h), lo = (cik ? 0.14 : 0.03) * kb / D, hi = 1 - (cik ? 0.09 : 0.20) * kb / D, g = cik ? 1 : -1; if (h < 0.02 || h > 18.98 || (f >= lo && f <= hi)) return 0;
    const a = f > hi ? f - hi : f + 1 - hi, b = f > hi ? 1 + lo - f : lo - f; return (once * g > 0 ? b : once * g < 0 ? -a : a < b ? -a : b) * D * g;
  }
  function adimlar(k, dt, mx, mz, sesli) {
    const t = k.t, kb = t.kb, X = k.X, cy = cos(k.yaw), sy = sin(k.yaw), v = k.v, r = k.kos = yum(2.3, 3.4, v), hizli = OTURAN.has(k.is) || k.is === IS.dans ? false : min(v, 1.5 * k.vh) > (k.yurur ? 0.22 : 0.36); k.guc = yum(0.15, 1.35, v);
    // geri geri giderken adım tersine oynar; yana giderken kısalır
    const vx = v > 0.05 ? k.vx / v : sy, vz = v > 0.05 ? k.vz / v : cy, on = vx * sy + vz * cy, yan = yum(0.5, 0.95, abs(vx * cy - vz * sy)), ters = k.ters = on < (k.ters ? -0.15 : -0.45) ? 1 : 0, dx = ters ? -vx : vx, dz = ters ? -vz : vz, mer = yum(0.08, 0.24, k.egim), D = BASAMAK / max(0.15, k.egim);
    { const f = abs(v - k.vg); k.vg += (v - k.vg) * (1 - exp(-dt / (f > 0.35 * v + 0.2 ? 0.07 : 0.28))); } adimSec(k.vg / sqrt(kb)); { const a = ADIM[gI].h, b = ADIM[gI + 1].h, H = k.H, q = k.yurur ? 1 - exp(-dt / 0.05) : 1; for (let i = 0; i < 5; i++) H[i] += (a[i] + (b[i] - a[i]) * gF - H[i]) * q; }
    const ol = kb * (1 - 0.38 * yan) * (ters ? 0.82 : 1) * 1, L0 = GA.L * ol, L = kar(L0, 2 * D * max(1, Math.round(0.35 * L0 / D)), mer), be = GA.be, xb = kar(GA.xb * ol, L * be * 0.5, max(yan, 0.6 * mer)), yer = sesli ? zemin : (x, z, y) => y, F0 = k.F[0], F1 = k.F[1]; let ilk = -1;
    if (hizli && !k.yurur) {      // ilk adım: öndeki ayak basar, ötekisi kalkar
      const o0 = (F0.bx - k.wx) * dx + (F0.bz - k.wz) * dz, o1 = (F1.bx - k.wx) * dx + (F1.bz - k.wz) * dz, i = F0.kip === 2 && F1.kip !== 2 ? 1 : F1.kip === 2 && F0.kip !== 2 ? 0 : (o0 >= o1) !== !!ters ? 0 : 1;
      k.faz = kesir(kis((xb - (i ? o1 : o0)) / L, max(0.02, be - 0.47), min(be - 0.03, 0.46)) - i * 0.5); ilk = 1 - i;
    }
    if (!hizli && k.yurur) for (const F of k.F) if (F.kip === 1) { F.kip = 2; F.u = 0; F.sure = 0.24; F.eg0 = F.eg; }
    k.yurur = hizli; k.yg += ((hizli ? 1 : 0) - k.yg) * (1 - exp(-dt / 0.10)); if (hizli) k.faz = kesir(k.faz + kis((mx * dx + mz * dz) / L, -0.24, 0.24));
    for (let i = 0; i < 2; i++) {
      const F = k.F[i], O2 = k.F[1 - i], sg = i ? -1 : 1, o = AY[i]; let ax, ay, az;
      if (hizli) {
        const ph = kesir(k.faz + i * 0.5), kalk = pg => {
          // tam kalkış anındaki duruş (kare o anı kaçırsa da): bacak bir an bile gerilmez
          const tam = pg !== undefined && (ters ? ph > 0.8 : ph >= be && ph < be + 0.2); F.kip = 1; F.f0 = tam ? (ters ? 1 : be) : ph; F.ox = F.px; F.oy = F.py; F.oz = F.pz; F.eg0 = F.eg; F.t0 = F.tEg;
          if (tam) { basan(t, F, kis(ters ? pg + 1 - ph : pg - ph + be, -0.1, be + 0.05), yan); F.ox = bx_; F.oy = by_; F.oz = bz_; F.eg0 = be_; F.t0 = bt_; } F.u0 = kis((F.f0 - be) / (1 - be), 0, 1); F.yon0 = F.yon; F.gy0 = F.gy; F.gy1 = null; F.ters = ters; F.kay = 0; F.son = ph;
        };
        if (F.kip === 2) { if (ph >= be || i === ilk) kalk(); else F.kip = 0; } else if (i === ilk) kalk();
        if (F.kip === 0) { const pg = (xb - (F.bx - k.wx) * dx - (F.bz - k.wz) * dz) / L; if ((ters ? ph > be + 0.07 : ph >= be && ph < 0.93) || (!ters && pg > be + 0.07 && ph > 0.3 && ph < 0.93 && O2.kip === 0) || (ters && pg < -0.10 && O2.kip === 0) || pg > 1 || pg < -0.6) kalk(pg); } else if (F.ters !== ters) kalk();
        if (F.kip === 1) {
          // havadaki ayak: kalktığı yerden, gövdenin ineceği andaki yerine göre bulunan noktaya
          const bitti = ters ? ph < be || ph > F.f0 + 0.3 : F.son > 0.5 && ph < 0.5, kal = bitti ? 0 : ters ? ph - be : 1 - ph, dn = kis(k.donme * kal * L / max(v, 0.4), -0.8, 0.8), s1 = sin(dn * 0.5), c1 = cos(dn * 0.5), s2 = sin(dn), c2 = cos(dn), git = ters ? -kal * L : kal * L, bas = xb - (bitti ? L * ph : ters ? L * be : 0), yn = (0.060 - 0.026 * r) * kb * sg, fy = k.yaw + dn;
          let bx = k.wx + (dx * c1 + dz * s1) * git + (dx * c2 + dz * s2) * bas + cos(fy) * yn, bz = k.wz + (dz * c1 - dx * s1) * git + (dz * c2 - dx * s2) * bas - sin(fy) * yn; if (mer > 0.3 && sesli) { const q = basamakKay(bx, bz, k.wy, k.cik, D, kb, F.kay); if (abs(q) > 0.02) F.kay = q; bx += dx * q; bz += dz * q; }
          const ly = fy + sg * 0.10 * (1 - 0.6 * r), hg = yer(bx, bz, k.wy);
          F.gy = F.gy1 === null ? hg : F.gy + (hg - F.gy) * (1 - exp(-dt / 0.045)); F.gy1 = hg; F.bx = bx; F.bz = bz;
          if (bitti) { F.kip = 0; F.yon = ly; F.gy = hg; F.bs = yum(0.04, 0.13, abs(F.gy - F.gy0)); F.iner = yum(0.04, 0.13, F.gy0 - F.gy); if (sesli) sesli(bx, bz, ly); }
          else {
            const p = kis(ters ? (F.f0 - ph) / max(0.02, F.f0 - be) : (ph - F.f0) / max(0.02, 1 - F.f0), 0, 1), uc = ters ? F.u0 * (1 - p) : F.u0 + (1 - F.u0) * p, ue = ters ? 0 : 1, g0 = oku('g', F.u0), gs = kis((oku('g', uc) - g0) / (ue * 1e4 - g0 || 1), 0, 1), dy = F.gy - F.gy0, bsn = yum(0.04, 0.13, abs(dy)), inn = yum(0.04, 0.13, -dy), up = dy > 0, dus = 1 - (up ? 0.50 : 0.30) * mer, yl = u => t.ha + (oku('y', u) * 1e-4 * kb - t.ha) * dus; let e1 = -oku(ters ? 'sp' : 'st', 0) * 0.1 * D2; if (e1 < 0) e1 *= 1 - 0.8 * bsn; e1 += inn * 0.34;
            bilekAt(t, e1); const ex = bx + sin(ly) * abF, ez = bz + cos(ly) * abF, dis = (0.018 + 0.016 * r) * kb * sin(PI * p) * sg; ax = F.ox + (ex - F.ox) * gs + cy * dis; az = F.oz + (ez - F.oz) * gs - sy * dis;
            F.eg = -oku('sp', uc) * 0.1 * D2 + (F.eg0 + oku('sp', F.u0) * 0.1 * D2) * (1 - yum(0, 0.5, p)); if (F.eg < 0) F.eg *= 1 - bsn * yum(0.4, 0.9, p) * 0.8; F.eg += inn * 0.34 * yum(0.4, 0.95, p);
            const yr = F.gy0 + dy * (up ? yum(0, 0.66, p) : yum(0.28, 1, p)) + abs(dy) * 0.10 * sin(PI * p), c0 = F.oy - F.gy0 - yl(F.u0), c9 = abY - yl(ue), alt = t.ha * cos(F.eg) + (F.eg > 0 ? t.zb : t.zh) * sin(F.eg);
            ay = yr + max(alt + 0.010 * sin(PI * p), yl(uc) + c0 * (1 - yum(0, 0.55, p)) + c9 * yum(0.4, 1, p)); F.tEg = kar(F.t0, F.eg > 0 ? F.eg * 0.5 : F.eg, yum(0, 0.35, p)); F.yon = F.yon0 + acf(ly - F.yon0) * yum(0.05, 0.95, p); F.u = p;
          }
        }
        if (F.kip === 0) {
          const pg = (xb - (F.bx - k.wx) * dx - (F.bz - k.wz) * dz) / L, da = acf(k.yaw - F.yon); if (abs(da) > 0.65) F.yon += da - (da > 0 ? 0.65 : -0.65);
          basan(t, F, pg, yan); ax = bx_; ay = by_; az = bz_; F.eg = be_; F.tEg = bt_;
        }
        F.son = ph;
      } else {
        // ayakta: ayak yerinde durur; yeri değişince küçük adım atar
        const ex = X[o] * kb, ez = X[o + 1] * kb, hd = k.yaw + X[o + 2], bx = k.wx + cy * ex + sy * ez + sin(hd) * t.zb, bz = k.wz - sy * ex + cy * ez + cos(hd) * t.zb, eg = X[o + 4], hg = F.kip === 0 && hypot(bx - F.bx, bz - F.bz) < 0.075 ? F.gy : yer(bx, bz, k.wy); F.bs = 0;
        if (X[SER + i] > 0.5) { F.kip = 0; F.bx = bx; F.bz = bz; F.yon = hd; F.gy = hg; F.eg += (eg - F.eg) * min(1, dt * 14); ax = bx - sin(hd) * t.zb; az = bz - cos(hd) * t.zb; ay = hg + max(t.ha, t.ha * cos(F.eg) + t.zb * sin(F.eg)) + X[o + 3] * kb; F.tEg = F.eg * 0.6; }
        else {
          if (F.kip === 0) { const hata = hypot(bx - F.bx, bz - F.bz), da = abs(acf(hd - F.yon)); if (hata > 1.6) { F.bx = bx; F.bz = bz; F.yon = hd; F.gy = hg; } else if ((hata > 0.075 || da > 0.36) && !(O2.kip === 2 && O2.u < (hata > 0.42 ? 0.2 : 0.62))) { F.kip = 2; F.u = 0; F.sure = 0.27 + min(0.12, hata * 0.25); F.eg0 = F.eg; } }
          if (F.kip === 2) {
            if (F.u === 0) { F.ox = F.px; F.oz = F.pz; F.oy = F.py; F.yon0 = F.yon; F.t0 = F.tEg; } F.u = min(1, F.u + dt / F.sure); const u = F.u, s = yum(0, 1, u); bilekAt(t, eg); const hx = bx + sin(hd) * abF, hz = bz + cos(hd) * abF, uz = hypot(hx - F.ox, hz - F.oz);
            ax = kar(F.ox, hx, s); az = kar(F.oz, hz, s); F.eg = kar(F.eg0, eg, s) + sin(PI * u) * 0.30 * (1 - u * 0.8); ay = kar(F.oy, hg + abY, s) + sin(PI * u) * (0.035 + min(0.07, uz * 0.22)) * kb; F.yon = F.yon0 + acf(hd - F.yon0) * s; F.tEg = kar(F.t0, F.eg * 0.5, s);
            if (u >= 1) { F.kip = 0; F.bx = bx; F.bz = bz; F.yon = hd; F.gy = hg; if (sesli && uz > 0.08) sesli(bx, bz, hd); }
          } else { F.eg += (eg - F.eg) * min(1, dt * 7); bilekAt(t, F.eg); ax = F.bx + sin(F.yon) * abF; az = F.bz + cos(F.yon) * abF; ay = F.gy + abY; F.tEg += -F.tEg * min(1, dt * 10); }
        }
      }
      // beklenmedik sıçrama olursa ayak ışınlanmaz, kısa sürede yerine akar
      const ex = ax - F.px, ey = ay - F.py, ez = az - F.pz, e = exp(-dt / 0.06); F.rx *= e; F.ry *= e; F.rz *= e; if (hypot(ex, ey, ez) > (3.4 + 3.3 * v) * dt + 0.015) { F.rx -= ex; F.ry -= ey; F.rz -= ez; const q = hypot(F.rx, F.ry, F.rz); if (q > 0.9) { F.rx *= 0.9 / q; F.ry *= 0.9 / q; F.rz *= 0.9 / q; } }
      F.px = ax; F.py = ay; F.pz = az; F.ax = ax + F.rx; F.ay = max(ay + F.ry - k.wy, F.kip ? -9 : ay - k.wy - 0.02); F.az = az + F.rz;
    }
  }

  // ================= Kemik zinciri =================
  const TA = new Float64Array(9);
  function cocuk(k, c, a) { const J = k.t.J, R = k.R, P = k.P, i = a * 9, x = J[c * 3] - J[a * 3], y = J[c * 3 + 1] - J[a * 3 + 1], z = J[c * 3 + 2] - J[a * 3 + 2]; P[c * 3] = P[a * 3] + R[i] * x + R[i + 1] * y + R[i + 2] * z; P[c * 3 + 1] = P[a * 3 + 1] + R[i + 3] * x + R[i + 4] * y + R[i + 5] * z; P[c * 3 + 2] = P[a * 3 + 2] + R[i + 6] * x + R[i + 7] * y + R[i + 8] * z; }
  function kop(k, c, a) { const R = k.R; for (let e = 0; e < 9; e++) R[c * 9 + e] = R[a * 9 + e]; }
  // a kemiğinin (bağlama uzayındaki) bir noktası şimdi nerede?
  function nokta(k, a, x, y, z, o, i = 0) { const J = k.t.J, R = k.R, P = k.P, q = a * 9; x -= J[a * 3]; y -= J[a * 3 + 1]; z -= J[a * 3 + 2]; o[i] = P[a * 3] + R[q] * x + R[q + 1] * y + R[q + 2] * z; o[i + 1] = P[a * 3 + 1] + R[q + 3] * x + R[q + 4] * y + R[q + 5] * z; o[i + 2] = P[a * 3 + 2] + R[q + 6] * x + R[q + 7] * y + R[q + 8] * z; }

  // ---------- Bacak ----------
  function bacak(k, i, ax, ay, az, yon, eg, teg, splay) {
    const t = k.t, P = k.P, R = k.R, u = UYL[i], sg = i ? -1 : 1; cocuk(k, u, KALCA); const hx = P[u * 3], hy = P[u * 3 + 1], hz = P[u * 3 + 2], a = t.Lb1, b = t.Lb2; let nx = ax - hx, ny = ay - hy, nz = az - hz, d = sqrt(nx * nx + ny * ny + nz * nz) || 1e-6; nx /= d; ny /= d; nz /= d; d = kis(d, abs(a - b) + 0.05, (a + b) * 0.9992);
    // diz ileri bakar: ayak yönü ile kalça yönünün ortası
    const py = atan2(R[2], R[8]), ya = py + acf(yon - py) * 0.6 + sg * splay; let mx = sin(ya), my = ny > -0.35 ? 0.6 : 0, mz = cos(ya), q = mx * nx + my * ny + mz * nz; mx -= nx * q; my -= ny * q; mz -= nz * q; q = 1 / (sqrt(mx * mx + my * my + mz * mz) || 1e-6); mx *= q; my *= q; mz *= q;
    const x = (a * a + d * d - b * b) / (2 * d), h = sqrt(max(0, a * a - x * x)), kx = hx + nx * x + mx * h, ky = hy + ny * x + my * h, kz = hz + nz * x + mz * h, ex = hx + nx * d, ey = hy + ny * d, ez = hz + nz * d, bx = my * nz - mz * ny, by = mz * nx - mx * nz, bz = mx * ny - my * nx, g = BAL[i], f = AYA[i], p = PAR[i];
    yonla(R, u * 9, t.C.uy[i], kx - hx, ky - hy, kz - hz, bx, by, bz); P[g * 3] = kx; P[g * 3 + 1] = ky; P[g * 3 + 2] = kz; yonla(R, g * 9, t.C.ba[i], ex - kx, ey - ky, ez - kz, bx, by, bz);
    P[f * 3] = ex; P[f * 3 + 1] = ey; P[f * 3 + 2] = ez; euler(R, f * 9, yon, eg, 0); cocuk(k, p, f); euler(R, p * 9, yon, teg, 0);
  }
  // ---------- Kol ----------
  function kolCoz(k, y, wx, wy, wz, X) {
    const t = k.t, P = k.P, R = k.R, o = KO[y], sg = y ? -1 : 1, kp = KOPRU[y], kl = KOL[y], on = ON[y], e = EL[y], G = GOGUS * 9; cocuk(k, kp, GOGUS); kop(k, kp, GOGUS); cocuk(k, kl, kp);
    // köprücük: kol kalkınca omuz da kalkar, öne uzanınca öne gelir
    let sx = P[kl * 3], sy = P[kl * 3 + 1], sz = P[kl * 3 + 2], nx = wx - sx, ny = wy - sy, nz = wz - sz, d = sqrt(nx * nx + ny * ny + nz * nz) || 1e-6; const yu = (R[G + 1] * nx + R[G + 4] * ny + R[G + 7] * nz) / d, il = (R[G + 2] * nx + R[G + 5] * ny + R[G + 8] * nz) / d, uz = yum(0.75, 1.0, d / (t.Lk1 + t.Lk2)), kal = yum(-0.35, 1, yu) * 0.38 - yum(0.35, 0.95, -yu) * 0.17 + X[o + 13], one = il * (0.06 + 0.22 * uz);
    euler(TA, 0, -sg * one, 0, sg * kal); carp(R, kp * 9, R, G, TA, 0); cocuk(k, kl, kp); sx = P[kl * 3]; sy = P[kl * 3 + 1]; sz = P[kl * 3 + 2];
    nx = wx - sx; ny = wy - sy; nz = wz - sz; d = sqrt(nx * nx + ny * ny + nz * nz) || 1e-6; nx /= d; ny /= d; nz /= d; const a = t.Lk1, b = t.Lk2; d = kis(d, abs(a - b) + 0.10, (a + b) * 0.9985);
    // dirsek nereye: arkaya, aşağı, biraz dışa (göğse göre); dirsek dönüşü eklenir
    let lx = sg * 0.42, ly = -0.72, lz = -0.55; if (yu > 0.2) { lx += sg * 0.55 * yu; ly += 0.35 * yu; lz -= 0.2 * yu; } let mx = R[G] * lx + R[G + 1] * ly + R[G + 2] * lz, my = R[G + 3] * lx + R[G + 4] * ly + R[G + 5] * lz, mz = R[G + 6] * lx + R[G + 7] * ly + R[G + 8] * lz, q = mx * nx + my * ny + mz * nz; mx -= nx * q; my -= ny * q; mz -= nz * q; q = 1 / (sqrt(mx * mx + my * my + mz * mz) || 1e-6); mx *= q; my *= q; mz *= q;
    let bx = my * nz - mz * ny, by = mz * nx - mx * nz, bz = mx * ny - my * nx; const dn = X[o + 9] * 1.6 * sg; if (dn) { const c = cos(dn), s = sin(dn); mx = mx * c - bx * s; my = my * c - by * s; mz = mz * c - bz * s; bx = my * nz - mz * ny; by = mz * nx - mx * nz; bz = mx * ny - my * nx; }
    const x = (a * a + d * d - b * b) / (2 * d), h = sqrt(max(0, a * a - x * x)), ux = (nx * x + mx * h) / a, uy = (ny * x + my * h) / a, uz2 = (nz * x + mz * h) / a, ex = sx + ux * a, ey = sy + uy * a, ez = sz + uz2 * a; wx = sx + nx * d; wy = sy + ny * d; wz = sz + nz * d; const fx = (wx - ex) / b, fy = (wy - ey) / b, fz = (wz - ez) / b;
    // omuz başı az burulur, dirsek tam burulur (kol "sarılmış şeker" gibi olmasın)
    const C = t.C.kol[y], u0 = R[G] * C[0] + R[G + 1] * C[1] + R[G + 2] * C[2], u1 = R[G + 3] * C[0] + R[G + 4] * C[1] + R[G + 5] * C[2], u2 = R[G + 6] * C[0] + R[G + 7] * C[1] + R[G + 8] * C[2], h0 = R[G] * C[3] + R[G + 1] * C[4] + R[G + 2] * C[5], h1 = R[G + 3] * C[3] + R[G + 4] * C[4] + R[G + 5] * C[5], h2 = R[G + 6] * C[3] + R[G + 7] * C[4] + R[G + 8] * C[5], c = max(-0.96, u0 * ux + u1 * uy + u2 * uz2), k0 = u1 * uz2 - u2 * uy, k1 = u2 * ux - u0 * uz2, k2 = u0 * uy - u1 * ux, v0 = k1 * h2 - k2 * h1, v1 = k2 * h0 - k0 * h2, v2 = k0 * h1 - k1 * h0, g = 1 / (1 + c), s0 = h0 + v0 + (k1 * v2 - k2 * v1) * g, s1 = h1 + v1 + (k2 * v0 - k0 * v2) * g, s2 = h2 + v2 + (k0 * v1 - k1 * v0) * g;
    yonla(R, kl * 9, C, ux, uy, uz2, s0 * 0.62 + bx * 0.38, s1 * 0.62 + by * 0.38, s2 * 0.62 + bz * 0.38); const q2 = KOLT[y]; yonla(R, q2 * 9, C, ux, uy, uz2, s0 * 0.35 + bx * 0.65, s1 * 0.35 + by * 0.65, s2 * 0.35 + bz * 0.65); P[q2 * 3] = sx; P[q2 * 3 + 1] = sy; P[q2 * 3 + 2] = sz;
    P[on * 3] = ex; P[on * 3 + 1] = ey; P[on * 3 + 2] = ez; yonla(R, on * 9, t.C.on[y], fx, fy, fz, bx, by, bz);
    // el: istenen yön (göğüs çerçevesinden yere geçerken karışır); bilek 70 dereceden çok kırılmaz
    let ax = X[o + 3], ay = X[o + 4], az = X[o + 5], tx = X[o + 6], ty = X[o + 7], tz = X[o + 8]; const ce = X[CER]; if (ce < 1) { const g0 = R[G] * ax + R[G + 1] * ay + R[G + 2] * az, g1 = R[G + 3] * ax + R[G + 4] * ay + R[G + 5] * az, g2 = R[G + 6] * ax + R[G + 7] * ay + R[G + 8] * az, q0 = R[G] * tx + R[G + 1] * ty + R[G + 2] * tz, q1 = R[G + 3] * tx + R[G + 4] * ty + R[G + 5] * tz, q3 = R[G + 6] * tx + R[G + 7] * ty + R[G + 8] * tz; ax = kar(g0, ax, ce); ay = kar(g1, ay, ce); az = kar(g2, az, ce); tx = kar(q0, tx, ce); ty = kar(q1, ty, ce); tz = kar(q3, tz, ce); }
    q = 1 / (sqrt(ax * ax + ay * ay + az * az) || 1e-6); ax *= q; ay *= q; az *= q; const ic = ax * fx + ay * fy + az * fz; if (ic < 0.40) { const w = (0.40 - ic) * 1.05; ax += fx * w; ay += fy * w; az += fz * w; }
    P[e * 3] = wx; P[e * 3 + 1] = wy; P[e * 3 + 2] = wz; const E9 = e * 9, Cl = t.C.el[y], w = ONT[y]; yonla(R, E9, Cl, ax, ay, az, tx, ty, tz); P[w * 3] = ex; P[w * 3 + 1] = ey; P[w * 3 + 2] = ez;
    yonla(R, w * 9, t.C.ont[y], fx, fy, fz, R[E9] * Cl[3] + R[E9 + 1] * Cl[4] + R[E9 + 2] * Cl[5], R[E9 + 3] * Cl[3] + R[E9 + 4] * Cl[4] + R[E9 + 5] * Cl[5], R[E9 + 6] * Cl[3] + R[E9 + 7] * Cl[4] + R[E9 + 8] * Cl[5]);
  }
  function parmaklar(k, y, yk, is, bp) {
    const e = EL[y], p = P1[y], A = k.t.AX[y], R = k.R, C = k.t.C.el[y], sg = y ? -1 : 1;
    for (let q = 0; q < 2; q++) { const c = q ? yk : is, b1 = p + q * 2, b2 = b1 + 1; cocuk(k, b1, e); eksen(TA, 0, A[0], A[1], A[2], (c * 1.45 - 0.12) * sg); carp(R, b1 * 9, R, e * 9, TA, 0); cocuk(k, b2, b1); eksen(TA, 0, A[0], A[1], A[2], (c * 1.75 - 0.10) * sg); carp(R, b2 * 9, R, b1 * 9, TA, 0); }
    const b = p + 4; cocuk(k, b, e); eksen(TA, 0, C[0] * 0.80 - C[3] * 0.60, C[1] * 0.80 - C[4] * 0.60, C[2] * 0.80 - C[5] * 0.60, sg * (bp * 0.95 - 0.10)); carp(R, b * 9, R, e * 9, TA, 0);
  }

  // ================= Etek, palto, önlük: sekiz telli kumaş halkası =================
  const TP = new Float64Array(3), TU = new Float64Array(3);
  function halka(k, dt, vx, vz, dn) {
    const t = k.t, P = k.P, R = k.R, J = t.J, H = k.HP, V = k.HV, il = k.halIlk || dt > 0.25, olu = !!k.olu; k.halIlk = false; const lw = 1 / (hypot(R[8], R[2]) || 1), cw = R[8] * lw, sw = R[2] * lw;
    for (let q = 0; q < 8; q++) {
      const eb = HE + q, fb = HF + q, e3 = eb * 3, f3 = fb * 3, ux = t.HA[q][0], uz = t.HA[q][1]; cocuk(k, eb, KALCA); const ex = P[e3], ey = P[e3 + 1], ez = P[e3 + 2], f0 = J[f3], f1 = J[f3 + 1], f2 = J[f3 + 2];
      // hedef: kalçadan aşağı sarkan yer + o yöne gelen uyluğun itmesi
      nokta(k, KALCA, f0, f1, f2, TP); const a0 = f0 - J[e3], b0 = f2 - J[e3 + 2], m = olu ? 0 : 0.72; let px = kar(TP[0], ex + cw * a0 + sw * b0, m), py = kar(TP[1], ey + f1 - J[e3 + 1], m), pz = kar(TP[2], ez - sw * a0 + cw * b0, m);
      const oX = R[0] * ux + R[2] * uz, oY = R[3] * ux + R[5] * uz, oZ = R[6] * ux + R[8] * uz; let ix = 0, iy = 0, iz = 0;
      for (let y = 0; y < 2; y++) { const w = kis(0.5 + 0.9 * (y ? -1 : 1) * ux, 0, 1) * (abs(uz) > 0.5 ? 1 : 0.85); if (w <= 0) continue; nokta(k, UYL[y], f0, f1, f2, TU); const a = TU[0] - px, b = TU[1] - py, c = TU[2] - pz, it = a * oX + b * oY + c * oZ; if (it > 0) { const ww = w * yum(0, 0.03, it); if ((abs(a) + abs(b) + abs(c)) * ww > abs(ix) + abs(iy) + abs(iz)) { ix = a * ww; iy = b * ww; iz = c * ww; } } }
      yay(H, V, q * 3, px + ix, py + iy, pz + iz, dt, il, vx, vz, dn, 190, 15); boyla(H, q * 3, ex, ey, ez, t.HL1[q]); if (H[q * 3 + 1] < 0.03) H[q * 3 + 1] = 0.03;
      const fx = H[q * 3], fy = H[q * 3 + 1], fz = H[q * 3 + 2], tx = R[0] * uz - R[2] * ux, ty = R[3] * uz - R[5] * ux, tz = R[6] * uz - R[8] * ux; yonla(R, eb * 9, t.HC1[q], fx - ex, fy - ey, fz - ez, tx, ty, tz); P[f3] = fx; P[f3 + 1] = fy; P[f3 + 2] = fz;
      // uç: aşağı sarkar; baldır iterse açılır
      const u = t.HU[q], L2 = t.HL2[q]; if (L2 < 0.03) { for (let e = 0; e < 9; e++) R[fb * 9 + e] = R[eb * 9 + e]; continue; }
      const r0 = hypot(u[0] - f0, u[2] - f2) * (hypot(u[0], u[2]) > hypot(f0, f2) ? 1 : -1); let qx = fx + oX * r0, qy = fy + u[1] - f1, qz = fz + oZ * r0; if (olu) { nokta(k, eb, u[0], u[1], u[2], TP); qx = kar(qx, TP[0], 0.6); qy = kar(qy, TP[1], 0.6); qz = kar(qz, TP[2], 0.6); }
      for (let y = 0; y < 2; y++) { const w = kis(0.5 + 0.9 * (y ? -1 : 1) * ux, 0, 1); if (w <= 0) continue; const a = AYA[y] * 3, g = BAL[y] * 3, hh = kis((qy - P[a + 1]) / (P[g + 1] - P[a + 1] || 1), 0, 1), it = (kar(P[a], P[g], hh) - qx) * oX + (kar(P[a + 2], P[g + 2], hh) - qz) * oZ + 0.095 * t.kb; if (it > 0) { qx += oX * it * w; qz += oZ * it * w; } }
      const i2 = 24 + q * 3; yay(H, V, i2, qx, qy, qz, dt, il, vx, vz, dn, 120, 11); boyla(H, i2, fx, fy, fz, L2); if (H[i2 + 1] < 0.02) H[i2 + 1] = 0.02; yonla(R, fb * 9, t.HC2[q], H[i2] - fx, H[i2 + 1] - fy, H[i2 + 2] - fz, tx, ty, tz);
    }
    if (t.uzun && !olu && k.yg > 0.01) { SO.set(H); sar(k, k.yg); }
  }
  const SO = new Float64Array(48);
  // Uzun etek ve cübbe: kumaş bacağın içinden geçmez. Bacağın beş noktası (uyluk, diz, baldır, bilek, topuk) sekiz telin
  // çevrelediği kumaşın içinde kalana kadar en yakın teller dışa itilir; bacak geri dönünce kumaş kendi ağırlığıyla iner.
  const SN = new Float64Array(40);
  function sar(k, g) {
    const t = k.t, P = k.P, R = k.R, H = k.HP, V = k.HV, kb = t.kb, cx = P[0], cz = P[2], yb = P[HE * 3 + 1]; let n = 0;
    for (let y = 0; y < 2; y++) {
      const u = UYL[y] * 3, b = BAL[y] * 3, a = AYA[y] * 3, p = PAR[y] * 3; const koy = (x, h, z, r) => { SN[n++] = x; SN[n++] = h; SN[n++] = z; SN[n++] = r * kb; };
      koy(P[u] + (P[b] - P[u]) * 0.62, P[u + 1] + (P[b + 1] - P[u + 1]) * 0.62, P[u + 2] + (P[b + 2] - P[u + 2]) * 0.62, 0.105); koy(P[b], P[b + 1], P[b + 2], 0.090); koy((P[b] + P[a]) / 2, (P[b + 1] + P[a + 1]) / 2, (P[b + 2] + P[a + 2]) / 2, 0.085); koy(P[a], P[a + 1], P[a + 2], 0.080);
      koy(P[a] - (P[p] - P[a]) * 0.45, P[a + 1] - (P[p + 1] - P[a + 1]) * 0.45 - 0.02, P[a + 2] - (P[p + 2] - P[a + 2]) * 0.45, 0.060);
    }
    for (let it = 0; it < 3; it++) {
      for (let i = 0; i < n; i += 4) for (let q = 0; q < 8; q++) {
        const A = q * 3, B = (q + 1) % 8 * 3, C = A + 24, D = B + 24, h = SN[i + 1], ym = (H[A + 1] + H[B + 1]) / 2, yh = (H[C + 1] + H[D + 1]) / 2; let u = 0, px = SN[i], pz = SN[i + 2];
        if (h >= ym) { const f = min(1.45, (yb - ym) / max(0.05, yb - h)); px = cx + (px - cx) * f; pz = cz + (pz - cz) * f; } else u = min(1, (ym - h) / max(0.05, ym - yh));
        const ax = H[A] + (H[C] - H[A]) * u, az = H[A + 2] + (H[C + 2] - H[A + 2]) * u, ex = H[B] + (H[D] - H[B]) * u - ax, ez = H[B + 2] + (H[D + 2] - H[B + 2]) * u - az, l2 = ex * ex + ez * ez; if (l2 < 1e-6) continue; const l = sqrt(l2), nx = -ez / l, nz = ex / l, s0 = ((px - ax) * ex + (pz - az) * ez) / l2;
        const d = (nx * (px - ax) + nz * (pz - az) + SN[i + 3]) * (1 - yum(0.12, 0.5, max(-s0, s0 - 1))) * g; if (d <= 0.0005) continue;
        const s = kis(s0, 0, 1), a = t.HA[q], b = t.HA[(q + 1) % 8], oa = max(0.35, a[0] * nx + a[1] * nz), ob = max(0.35, b[0] * nx + b[1] * nz), w1 = (1 - s) * (1 - u), w2 = s * (1 - u), w3 = (1 - s) * u, w4 = s * u, m = min(0.5, d / ((w1 * w1 + w3 * w3) * oa + (w2 * w2 + w4 * w4) * ob));
        H[A] += a[0] * m * w1; H[A + 2] += a[1] * m * w1; H[B] += b[0] * m * w2; H[B + 2] += b[1] * m * w2; H[C] += a[0] * m * w3; H[C + 2] += a[1] * m * w3; H[D] += b[0] * m * w4; H[D + 2] += b[1] * m * w4;
      }
      // teller uzamaz: dışa açılan uç yukarı kalkar
      for (let q = 0; q < 8; q++) {
        const e = (HE + q) * 3, f = q * 3, c = f + 24; let x = H[f] - P[e], z = H[f + 2] - P[e + 2], l = hypot(x, z), L = t.HL1[q]; if (l > L * 0.96) { x *= L * 0.96 / l; z *= L * 0.96 / l; l = L * 0.96; } H[f] = P[e] + x; H[f + 2] = P[e + 2] + z; H[f + 1] = P[e + 1] - sqrt(L * L - l * l);
        L = t.HL2[q]; x = H[c] - H[f]; z = H[c + 2] - H[f + 2]; l = hypot(x, z); if (l > L * 0.96) { x *= L * 0.96 / l; z *= L * 0.96 / l; l = L * 0.96; } H[c] = H[f] + x; H[c + 2] = H[f + 2] + z; H[c + 1] = max(0.02, H[f + 1] - sqrt(L * L - l * l));
      }
    }
    for (let q = 0; q < 8; q++) {
      const a = t.HA[q], ux = a[0], uz = a[1], eb = HE + q, fb = HF + q, e = eb * 3, f = q * 3, c = f + 24, tx = R[0] * uz - R[2] * ux, ty = R[3] * uz - R[5] * ux, tz = R[6] * uz - R[8] * ux;
      for (const i of [f, c]) { const v = V[i] * ux + V[i + 2] * uz, x = H[i] - SO[i], z = H[i + 2] - SO[i + 2]; if (v < 0 && x * ux + z * uz > 0.002) { V[i] -= v * ux; V[i + 2] -= v * uz; } }      // içeri dönüş hızı birikmesin
      yonla(R, eb * 9, t.HC1[q], H[f] - P[e], H[f + 1] - P[e + 1], H[f + 2] - P[e + 2], tx, ty, tz); P[fb * 3] = H[f]; P[fb * 3 + 1] = H[f + 1]; P[fb * 3 + 2] = H[f + 2]; yonla(R, fb * 9, t.HC2[q], H[c] - H[f], H[c + 1] - H[f + 1], H[c + 2] - H[f + 2], tx, ty, tz);
    }
  }
  function yay(H, V, i, x, y, z, dt, ilk, vx, vz, dn, K, C) {
    if (ilk) { H[i] = x; H[i + 1] = y; H[i + 2] = z; V[i] = V[i + 1] = V[i + 2] = 0; return; } const a = H[i], b = H[i + 2], w = dn * dt * 0.30; H[i] = a - vx * dt * 0.22 - w * b; H[i + 2] = b - vz * dt * 0.22 + w * a;
    const n = dt > 0.02 ? 2 : 1, h = dt / n, f = 1 / (1 + C * h + K * h * h); for (let q = 0; q < n; q++) { V[i] = (V[i] + (x - H[i]) * K * h) * f; V[i + 1] = (V[i + 1] + (y - H[i + 1]) * K * h) * f; V[i + 2] = (V[i + 2] + (z - H[i + 2]) * K * h) * f; H[i] += V[i] * h; H[i + 1] += V[i + 1] * h; H[i + 2] += V[i + 2] * h; }
  }
  function boyla(H, i, x, y, z, L) { const a = H[i] - x, b = H[i + 1] - y, c = H[i + 2] - z, l = L / (sqrt(a * a + b * b + c * c) || 1e-6); H[i] = x + a * l; H[i + 1] = y + b * l; H[i + 2] = z + c * l; }

  // ================= Durum değişimi =================
  function sec(k, h) {
    const f = h === 1 || h === 2 ? yuru : h >= 10 ? ISLER[h - 10] || dur : h === 3 ? IS.calis : dur;
    if (f !== k.is) { k.XS.set(k.X); k.gec = 0; const ot = OTURAN.has(f) || OTURAN.has(k.is) || f === IS.cok || k.is === IS.cok; k.gecSure = f === IS.bicak ? 0.10 : ot ? 0.62 : f === yuru || k.is === yuru ? 0.28 : 0.42; k.is = f; if (f === IS.bicak) k.t0 = 0; else if (k.eskiBicak) k.t0 = random() * 60; k.eskiBicak = f === IS.bicak; }
    k.h = h;
  }

  // Her karede (ucuz): konum, hız, adım evresi, göz
  function ilerle(k, wx, wy, wz, yaw, dt, sesli) {
    if (k.ilk || hypot(wx - k.wx, wz - k.wz) > 2.5) {
      k.ilk = false; k.wx = wx; k.wz = wz; k.yaw = yaw; k.vx = k.vz = k.v = 0; k.halIlk = true;
      for (let i = 0; i < 2; i++) { const F = k.F[i], o = AY[i], ex = k.X[o] * k.t.kb, ez = k.X[o + 1] * k.t.kb + k.t.zb; F.kip = 0; F.eg = 0; F.yon = yaw + k.X[o + 2]; F.bx = wx + cos(yaw) * ex + sin(yaw) * ez; F.bz = wz - sin(yaw) * ex + cos(yaw) * ez; bilekAt(k.t, 0); F.gy = wy; F.ax = F.px = F.bx + sin(F.yon) * abF; F.az = F.pz = F.bz + cos(F.yon) * abF; F.py = wy + abY; F.ay = abY; F.rx = F.ry = F.rz = 0; }
      k.yg = 0; k.vg = 0; k.vh = 0; k.en = 0; k.egim = 0; k.wy = wy; k.yurur = false;
    }
    const h = max(dt, 1e-4), mx = wx - k.wx, mz = wz - k.wz, gx = mx / h, gz = mz / h, yol = hypot(mx, mz); if (yol / h < 9) k.vh += (yol / h - k.vh) * (1 - exp(-h / 0.02)); const a = 1 - exp(-h / (k.vh < 0.4 * k.v ? 0.045 : 0.11)); if (yol > 1e-4) k.egim += (min(1, abs(wy - k.wy) / yol) - k.egim) * (1 - exp(-yol / 0.22)); if (abs(wy - k.wy) > 1e-4) k.cik = wy > k.wy ? 1 : 0; if (hypot(gx, gz) < 9) { k.vx += (gx - k.vx) * a; k.vz += (gz - k.vz) * a; } k.v = hypot(k.vx, k.vz); const dy = acf(yaw - k.yaw) / h; k.donme += (kis(dy, -6, 6) - k.donme) * (1 - exp(-h / 0.14));
    k.wx = wx; k.wy = wy; k.wz = wz; k.yaw = yaw; k.zaman += dt; k.t0 += dt; k.vT += dt; k.yT += dt; k.gec = min(1, k.gec + dt / k.gecSure);
    if (k.serif) { k.nisan = k.nisanVar ? min(1, k.nisan + dt * 6.5) : max(0, k.nisan - dt * 4.5); k.tepme = max(0, k.tepme - dt * 5.5); k.horoz = max(0, k.horoz - dt * 7); k.topuzA += (k.topuzH - k.topuzA) * (1 - exp(-h / 0.05)); }
    adimlar(k, dt, mx, mz, sesli);
    // göz kırpma ve bakışlar
    k.kirpT -= dt; if (k.kirpT < 0) k.kirpT = 1.6 + random() * 4.2; k.kirp = 0.12 + (k.kirpT < 0.16 ? 0.88 * sin(k.kirpT / 0.16 * PI) : 0); k.bakT -= dt; if (k.bakT < 0) { k.bakT = 1.8 + random() * 4.5; k.bakX = random() < 0.35 ? 0 : (random() - 0.5) * 1.5; k.bakY = (random() - 0.6) * 0.24; }
    const b = k.X[BK], e = 1 - exp(-h / 0.22), g = 1 - exp(-h / 0.05); k.bakH += (k.bakX * b - k.bakH) * e; k.bakP += (k.bakY * b - k.bakP) * e; k.gozX += (kis((k.bakX * b - k.bakH) * 0.5, -0.32, 0.32) - k.gozX) * g; k.gozY += (kis(-(k.bakY * b - k.bakP) * 0.5, -0.12, 0.12) - k.gozY) * g;
  }

  // Duruşu hesapla (yalnız görünenler için): dt son hesaptan beri geçen süre, ay: 0 yakın 1 orta 2 uzak
  function coz(k, dt, ay) {
    if (k.olu) { oluCoz(k, dt); return; }
    const t = k.t, X = k.X, Y = k.XY, kb = t.kb, R = k.R, P = k.P, J = t.J, no = -1, yr = k.yurur, yurIs = k.is === yuru || k.is === dur; k.is(Y, k.t0, k);
    if (no === 9) nine(Y, k); else if (no === 5 && (yurIs || k.is === IS.goster || k.is === IS.ver)) { const sl = yr ? 0.5 : 1; kol(Y, 0, t.omx + 0.100, 0.815, kar(0.03, Y[KO[0] + 2], 1 - sl), 0.05, -1, 0.06, -0.05, 0.06, 1, 0, 0.90, 0.85, 0.6); }
    if (k.gec < 1) { const u = yum(0, 1, k.gec), S = k.XS; for (let i = 0; i < NX; i++) X[i] = S[i] + (Y[i] - S[i]) * u; for (let y = 0; y < 2; y++) { const o = AY[y]; X[o] = Y[o]; X[o + 1] = Y[o + 1]; X[o + 2] = Y[o + 2]; X[SER + y] = Y[SER + y]; } } else X.set(Y);
    k.vurC = 0; if (k.tasi > 0.001) tasi(X, k.tasi); if (k.sinsi > 0.001) sinsi(X, k, k.sinsi); if (k.yT < YSON) yedi(X, k); if (k.vT < VSON) vurus(X, k);
    // şerif: silahlı sağ kol iş görmez
    const N = k.nisan; k.nisanC = 0;
    if (k.serif) {
      const o = KO[1];
      if (yr) { const c = cos(k.faz * 2 * PI - 0.15) * k.guc; salla(X, k, 1, 0.02 + 0.20 * c, 0.32 + 0.95 * k.kos + 0.10 * c, 0.12, 0.9, 0.05); X[o + 11] = 0.40; X[o + 12] = 0.55; } else kol(X, 1, t.omx + 0.088, 0.862, 0.055, 0.04, -0.93, 0.36, -0.12, 0.36, 0.93, 0, 0.90, 0.40, 0.55);
      if (X[CER] > 0 && !yr) { nokta(k, GOGUS, X[o] * kb, X[o + 1] * kb, X[o + 2] * kb, TP); const c = X[CER]; X[o] = kar(X[o], TP[0] / kb, c); X[o + 1] = kar(X[o + 1], max(0.45, TP[1] / kb), c); X[o + 2] = kar(X[o + 2], TP[2] / kb + 0.05, c); }
      if (N > 0) {
        const w = yum(0, 1, N), tp = k.tepme * k.tepme, p = k.nisanEgim + tp * 0.42, g = tp * 0.05, ca = cos(p), sa = sin(p); X[GW] = kar(X[GW], 0.26 - X[KW], w); X[HW] = kar(X[HW], -0.24, w); X[HP] = kar(X[HP], -k.nisanEgim * 0.75 - X[GP] - X[BP] - X[KP], w); X[HR] = kar(X[HR], -0.04, w); X[GP] -= k.nisanEgim * 0.18 * w;
        X[o] = kar(X[o], -0.075, w); X[o + 1] = kar(X[o + 1], 1.435 + (0.47 - g) * sa, w); X[o + 2] = kar(X[o + 2], (0.475 - g) * ca, w); X[o + 3] = kar(X[o + 3], 0.015, w); X[o + 4] = kar(X[o + 4], sa, w); X[o + 5] = kar(X[o + 5], ca, w); X[o + 6] = kar(X[o + 6], 0.06, w); X[o + 7] = kar(X[o + 7], ca, w); X[o + 8] = kar(X[o + 8], -sa, w); X[o + 9] = kar(X[o + 9], 0.10, w); X[o + 11] = kar(X[o + 11], 0.62, w); k.nisanC = w;
      }
    }
    // nefes, bakış, dönüşe yatma
    const nf = X[NF] * (1 + 1.6 * k.kos), ns = sin(k.zaman * (1.55 + 1.2 * k.kos)) * nf, dn = kis(k.donme, -3, 3) * (yr ? 1 : 0.5); X[GP] -= 0.010 * ns; X[HP] += 0.007 * ns; X[KO[0] + 13] += 0.012 * ns; X[KO[1] + 13] += 0.012 * ns; X[GW] += dn * 0.055; X[HW] += dn * 0.085 + k.bakH; X[HP] += k.bakP; X[KR] -= dn * k.v * 0.020; X[BR] -= dn * k.v * 0.008;
    // ---- kalça ----
    const f = k.faz, r = k.kos, g = k.yg, cy = cos(k.yaw), sy = sin(k.yaw); let kx = X[KX] * kb, ky = X[KY] * kb, kz = X[KZ] * kb;
    if (g > 0.002) { const H = k.H, q = 4 * PI * f; kx += 0.018 * kb * (1 - 0.5 * r) * g * sin(2 * PI * (f - 0.06)); ky = kar(ky, (H[0] + H[1] * cos(q) + H[2] * sin(q) + H[3] * cos(2 * q) + H[4] * sin(2 * q) - 0.9365 + 0.003 - 0.045 * yum(0.08, 0.24, k.egim)) * kb, g); }
    euler(R, 0, X[KW], X[KP], X[KR]); P[0] = kx; P[1] = J[1] - 0.006 * kb + ky; P[2] = J[2] + kz;
    // bacak yetişsin diye kalça alçalır
    let en = 0; for (let i = 0; i < 2; i++) { const F = k.F[i], wx = F.ax - k.wx, wz = F.az - k.wz, u = UYL[i], lx = cy * wx - sy * wz, lz = sy * wx + cy * wz; F.lx = lx; F.lz = lz; if (F.kip) continue; cocuk(k, u, KALCA); const dx = P[u * 3] - lx, dz = P[u * 3 + 2] - lz, Lm = (t.Lb1 + t.Lb2) * 0.9985, q = Lm * Lm - dx * dx - dz * dz, m = F.ay + sqrt(max(0.04, q)) - P[u * 3 + 1]; if (m < en) en = m; }
    en = max(en, (yurIs ? -0.07 - 0.10 * yum(0.08, 0.24, k.egim) : -0.42) * kb); { const q = (en - k.en) * (1 - exp(-dt / (en < k.en ? 0.05 : 0.10))), m = (yurIs ? 0.55 + 0.25 * r : 2) * dt; en = k.en += kis(q, -m, m); } k.pelY = (P[UYL[0] * 3 + 1] + P[UYL[1] * 3 + 1]) / 2 + en; P[1] += en;
    // ---- omurga ----
    cocuk(k, BEL, KALCA); euler(TA, 0, X[BW], X[BP], X[BR]); carp(R, 9, R, 0, TA, 0); cocuk(k, GOGUS, BEL); euler(TA, 0, X[GW], X[GP], X[GR]); carp(R, 18, R, 9, TA, 0);
    cocuk(k, BOYUN, GOGUS); euler(TA, 0, X[HW] * 0.40, X[HP] * 0.45, X[HR] * 0.45); carp(R, 27, R, 18, TA, 0); cocuk(k, BAS, BOYUN); euler(TA, 0, X[HW] * 0.60, X[HP] * 0.55, X[HR] * 0.55); carp(R, 36, R, 27, TA, 0);
    for (let i = 0; i < 2; i++) { const F = k.F[i]; bacak(k, i, F.lx, F.ay, F.lz, acf(F.yon - k.yaw), F.eg, F.tEg, X[DZ + i] + (yr ? 0 : 0.06)); }
    // ---- kollar ----
    const ce0 = X[CER];
    for (let y = 0; y < 2; y++) {
      const o = KO[y], a = X[o] * kb, b = X[o + 1] * kb, c = X[o + 2] * kb; nokta(k, GOGUS, a, b, c, TP); const ce = y && k.vurC ? kar(X[CER], 1, yum(0, 0.3, k.vurC)) : X[CER]; if (y && k.vurC) X[CER] = ce; let ax = kar(TP[0], a, ce), ay2 = kar(TP[1], b, ce), az = kar(TP[2], c, ce); if (y && k.nisanC) { const q = k.nisanC; ax = kar(ax, a, q); ay2 = kar(ay2, b + P[7] - J[7], q); az = kar(az, c + P[8] - J[8], q); X[CER] = kar(ce, 1, q); }
      kolCoz(k, y, ax, ay2, az, X); X[CER] = ce0; if (ay < 2) parmaklar(k, y, X[o + 10], X[o + 11], X[o + 12]); else for (let q = 0; q < 5; q++) { cocuk(k, P1[y] + q, EL[y]); kop(k, P1[y] + q, EL[y]); }
    }
    // ---- şapka, silah parçaları, elde taşınanlar ----
    kop(k, SAPKA, BAS); P[SAPKA * 3] = P[12]; P[SAPKA * 3 + 1] = P[13]; P[SAPKA * 3 + 2] = P[14];
    if (no === 10) silahKemik(k, N > 0.5 && k.horoz <= 0 ? 1 : 0);
    if (no === 9) baston(k, dt); else if (no === 5) canta(k, dt);
    if (k.HP) { if (ay < 2) halka(k, dt, cy * k.vx - sy * k.vz, sy * k.vx + cy * k.vz, k.donme); else halka(k, 9, 0, 0, 0); }
  }
  // toplu ve horoz sağ eldeki silahla birlikte gider
  function silahKemik(k, kurulu) { const C = k.t.C.el[1], e = EL[1], R = k.R; cocuk(k, TOPUZ, e); eksen(TA, 0, C[0], C[1], C[2], k.topuzA); carp(R, TOPUZ * 9, R, e * 9, TA, 0); cocuk(k, HOROZ, e); eksen(TA, 0, C[6], C[7], C[8], 0.75 * kurulu); carp(R, HOROZ * 9, R, e * 9, TA, 0); }

  // ---------- Nine: beli bükük, sağ eli bastonda ----------
  const BASTON = cerceve(0, -1, 0, -1, 0, 0), CANTA = cerceve(0, -1, 0, 0, 0, 1), BBOY = 0.875 * 0.9727;
  const bastonElde = k => k.is === yuru || k.is === dur || k.is === IS.ver || k.is === IS.yas || k.is === IS.goster;
  function nine(X, k) {
    X[BP] += 0.17; X[GP] += 0.15; X[HP] -= 0.17; if (!bastonElde(k) || k.is === IS.ver || k.is === IS.goster) return;
    // baston sağ ayağın karşısında basar: el sapın üstünde, adımla ileri geri
    const ph = kesir(k.faz + 0.08), g = k.yurur ? k.guc : 0, z = kar(0.20, ph < 0.62 ? kar(0.30, 0.02, ph / 0.62) : kar(0.02, 0.30, yum(0.62, 1, ph)), g); tut(X, 1, 0.225, 0.985, z, 0.30, -0.90, 0.32, 0.05, 0.28, 1, 0.0, 0.80, 0.70, 0.55);
  }
  function baston(k, dt) {
    const P = k.P, R = k.R, t = k.t, bos = bastonElde(k) && k.is !== IS.ver && k.is !== IS.goster ? 0 : 1; k.ekK += (bos - k.ekK) * min(1, dt * 6); nokta(k, EL[1], t.AV[1][0], t.AV[1][1], t.AV[1][2], TP); const q = yum(0, 1, k.ekK), len = BBOY * t.kb;
    // uç yere değer: sapın yüksekliği boydan kısaysa baston yatar
    const ph = kesir(k.faz + 0.08), g = k.yurur ? k.guc : 0, kal = g * (ph < 0.62 ? 0 : sin((ph - 0.62) / 0.38 * PI) * 0.07), y = max(0.25, min(TP[1] - kal, len * 0.999)), eg = sqrt(max(0, len * len - y * y)); let dx = -0.35, dz = 0.94 * (ph < 0.62 ? 1 - 1.1 * g * ph / 0.62 : 1), l = 1 / hypot(dx, dz); dx *= l * eg; dz *= l * eg; let dy = -y;
    if (q > 0) { const e = ON[0] * 3, w = EL[0] * 3; TP[0] = kar(TP[0], kar(P[e], P[w], 0.45), q); TP[1] = kar(TP[1], kar(P[e + 1], P[w + 1], 0.45) + 0.012, q); TP[2] = kar(TP[2], kar(P[e + 2], P[w + 2], 0.45), q); dx = kar(dx, 0.02, q); dy = kar(dy, -1, q); dz = kar(dz, 0.02, q); }
    P[EK * 3] = TP[0]; P[EK * 3 + 1] = TP[1]; P[EK * 3 + 2] = TP[2]; yonla(R, EK * 9, BASTON, dx, dy, dz, -1, 0, 0);
  }
  // ---------- Doktorun çantası: sol elde sallanır; iki el gerekince yere bırakılır ----------
  function canta(k, dt) {
    const P = k.P, R = k.R, t = k.t, bos = k.is === yuru || k.is === dur || k.is === IS.goster || k.is === IS.ver || k.is === IS.bicak ? 0 : 1; k.ekK += (bos - k.ekK) * min(1, dt * 5); const q = yum(0, 1, k.ekK), sal = k.yurur ? 0.16 * sin(k.faz * 2 * PI + 0.7) * k.guc * (1 + k.kos) : 0; nokta(k, EL[0], t.AV[0][0], t.AV[0][1], t.AV[0][2], TP);
    P[EK * 3] = kar(TP[0], 0.36 * t.kb, q); P[EK * 3 + 1] = kar(TP[1], 0.265 * t.kb, q); P[EK * 3 + 2] = kar(TP[2], -0.02, q); yonla(R, EK * 9, CANTA, 0.03 * (1 - q), -1, -sal * (1 - q), 0, sal * -0.2, 1);
  }

  // ================= Yığılma (iskelet bebek) =================
  // noktalar: 0-1 kalça, 2 bel, 3 ense, 4-5 omuz, 6 baş, 7-8 dirsek, 9-10 bilek, 11-12 diz, 13-14 ayak bileği, 15-16 parmak kökü
  const NN = 17, YC = [0.095, 0.095, 0.100, 0.075, 0.075, 0.075, 0.098, 0.043, 0.043, 0.032, 0.032, 0.052, 0.052, 0.046, 0.046, 0.030, 0.030], IM = [0.45, 0.45, 0.4, 0.5, 0.6, 0.6, 0.7, 1, 1, 1.3, 1.3, 0.9, 0.9, 1.2, 1.2, 1.5, 1.5];
  const BAG = [[0, 1], [0, 2], [1, 2], [2, 3], [4, 5], [3, 4], [3, 5], [2, 4], [2, 5], [3, 6], [4, 7], [5, 8], [7, 9], [8, 10], [0, 11], [1, 12], [11, 13], [12, 14], [13, 15], [14, 16]];
  // eklem sınırları: [a, b, en az, en çok] (bağlama uzaklığının katı)
  const SINIR = [[6, 2, 0.86, 1.02], [6, 4, 0.80, 1.16], [6, 5, 0.80, 1.16], [0, 5, 0.86, 1.10], [1, 4, 0.86, 1.10], [0, 4, 0.80, 1.08], [1, 5, 0.80, 1.08], [0, 3, 0.80, 1.05], [1, 3, 0.80, 1.05], [0, 13, 0.42, 1], [1, 14, 0.42, 1], [4, 9, 0.42, 1], [5, 10, 0.42, 1], [11, 15, 0.80, 1.12], [12, 16, 0.80, 1.12], [11, 12, 0.55, 3.4], [13, 14, 0.40, 4.2], [0, 12, 0.85, 1.9], [1, 11, 0.85, 1.9]];
  const NB = BAG.length, NS = SINIR.length, BA = Uint8Array.from(BAG, b => b[0]), BB = Uint8Array.from(BAG, b => b[1]), SA = Uint8Array.from(SINIR, b => b[0]), SB = Uint8Array.from(SINIR, b => b[1]), MA = [0, 1, 4, 5], MB = [11, 12, 7, 8], MC = [13, 14, 9, 10], DUV = [2, 3, 6, 9, 10, 13, 14, 11, 12], PAY = [0.55, 0.55, 0.85, 1.15, 1.05, 1.05, 0.95, 0.7, 0.7, 0.4, 0.4, 0.15, 0.15, 0, 0, 0, 0];
  const KEMN = [UYL[0], UYL[1], BEL, BOYUN, KOL[0], KOL[1], BAS, ON[0], ON[1], EL[0], EL[1], BAL[0], BAL[1], AYA[0], AYA[1], PAR[0], PAR[1]];
  function oldur(k, vx, vz, bicak, hemen) {
    const t = k.t, J = t.J, sc = t.s, bs = (i, e) => (i === 6 ? [J[12], J[13] + 0.115 * sc, J[14] + 0.012][e] : J[KEMN[i] * 3 + e]), d = (a, b) => hypot(bs(a, 0) - bs(b, 0), bs(a, 1) - bs(b, 1), bs(a, 2) - bs(b, 2));
    const o = { p: new Float64Array(NN * 3), e: new Float64Array(NN * 3), L: Float64Array.from(BAG, ([a, b]) => d(a, b)), S1: Float64Array.from(SINIR, ([a, b, x]) => x * d(a, b)), S2: Float64Array.from(SINIR, ([a, b, , y]) => y * d(a, b)), sure: 0, don: false, sakin: 0, art: 0, hB: [Float64Array.of(1, 0, 0), Float64Array.of(1, 0, 0)], cy: cos(k.yaw), sy: sin(k.yaw), wx: k.wx, wz: k.wz, wy: k.wy, say: 0, ekY: null, ekV: 0, ekA: 0 };
    o.C = { ka: cerceve((J[39] + J[51]) / 2 - J[3], (J[40] + J[52]) / 2 - J[4], (J[41] + J[53]) / 2 - J[5], 1, 0, 0), go: cerceve(J[9] - J[3], J[10] - J[4], J[11] - J[5], 1, 0, 0), ba: cerceve(0, 0.115 * sc + J[13] - J[10], 0.012 + J[14] - J[11], 1, 0, 0), ay: [0, 1].map(y => cerceve(J[PAR[y] * 3] - J[AYA[y] * 3], J[PAR[y] * 3 + 1] - J[AYA[y] * 3 + 1], J[PAR[y] * 3 + 2] - J[AYA[y] * 3 + 2], 1, 0, 0)) };
    // başlangıç: şimdiki duruş (yerel uzay) + yürüme hızı + merminin itmesi
    const h = 1 / 120; for (let i = 0; i < NN; i++) { if (i === 6) nokta(k, BAS, J[12], J[13] + 0.115 * sc, J[14] + 0.012, o.p, 18); else for (let e = 0; e < 3; e++) o.p[i * 3 + e] = k.P[KEMN[i] * 3 + e]; }
    const ix = o.cy * vx - o.sy * vz, iz = o.sy * vx + o.cy * vz, gx = o.cy * k.vx - o.sy * k.vz, gz = o.sy * k.vx + o.cy * k.vz, kuv = bicak ? 1.0 : 2.5;
    for (let i = 0; i < NN; i++) {
      const a = PAY[i] * kuv, w = i > 12 ? 0.3 : 0.9; let ux = gx * w + ix * a, uy = i === 3 || i === 6 ? 0.1 : 0, uz = gz * w + iz * a; if (i === 11 || i === 12) { uz += 1.0; uy -= 0.5; ux += i === 11 ? 0.25 : -0.25; } if (i < 3) uy -= 0.7; if (!bicak && i === 4) { ux += iz * 0.9; uz -= ix * 0.9; } if (!bicak && i === 5) { ux -= iz * 0.9; uz += ix * 0.9; }
      ux += (random() - 0.5) * 0.35; uz += (random() - 0.5) * 0.35; o.e[i * 3] = o.p[i * 3] - ux * h; o.e[i * 3 + 1] = o.p[i * 3 + 1] - uy * h; o.e[i * 3 + 2] = o.p[i * 3 + 2] - uz * h;
    }
    k.olu = o; if (hemen) { for (let i = 0; i < 380 && !o.don; i++) oluAdim(k, o, h); oluKemik(k, o, 1); o.don = true; }
  }
  function mesafe(p, a, b, L, kat) { const i = a * 3, j = b * 3, x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], d = sqrt(x * x + y * y + z * z) || 1e-6, wa = IM[a], wb = IM[b], f = (d - L) / d / (wa + wb) * kat; p[i] += x * f * wa; p[i + 1] += y * f * wa; p[i + 2] += z * f * wa; p[j] -= x * f * wb; p[j + 1] -= y * f * wb; p[j + 2] -= z * f * wb; }
  function oluAdim(k, o, h) {      // o.vurdu: gövdenin yere çarpma hızı
    const p = o.p, e = o.e, sc = k.t.kb, tonus = max(0, 1 - o.sure / 0.45); o.sure += h; let hz = 0;
    for (let i = 0; i < NN; i++) { const q = i * 3, s = p[q + 1] < YC[i] * sc + 0.004 ? 0.80 : 0.9965, vx = (p[q] - e[q]) * s, vy = (p[q + 1] - e[q + 1]) * 0.997, vz = (p[q + 2] - e[q + 2]) * s; e[q] = p[q]; e[q + 1] = p[q + 1]; e[q + 2] = p[q + 2]; p[q] += vx; p[q + 1] += vy - 9.8 * h * h * (i > 2 && i < 7 ? 1 - 0.35 * tonus : 1); p[q + 2] += vz; hz = max(hz, abs(vx) + abs(vy) + abs(vz)); }
    for (let it = 0; it < 9; it++) {
      for (let i = 0; i < NB; i++) mesafe(p, BA[i], BB[i], o.L[i], 1);
      for (let i = 0; i < NS; i++) { const a = SA[i], b = SB[i], x = p[b * 3] - p[a * 3], y = p[b * 3 + 1] - p[a * 3 + 1], z = p[b * 3 + 2] - p[a * 3 + 2], d2 = x * x + y * y + z * z, mn = o.S1[i], mx = o.S2[i]; if (d2 < mn * mn) mesafe(p, a, b, mn, 0.6); else if (d2 > mx * mx) mesafe(p, a, b, mx, 0.6); }
      // diz yalnız öne, dirsek yalnız arkaya kırılır (öne bakan yön: kalça ekseni × omurga)
      const rx = p[0] - p[3], ry = p[1] - p[4], rz = p[2] - p[5], sx = p[9] - p[6], sy = p[10] - p[7], sz = p[11] - p[8]; let fx = ry * sz - rz * sy, fy = rz * sx - rx * sz, fz = rx * sy - ry * sx; const l = 1 / (sqrt(fx * fx + fy * fy + fz * fz) || 1e-6); fx *= l; fy *= l; fz *= l;
      for (let q = 0; q < 4; q++) { const a = MA[q] * 3, b = MB[q] * 3, c = MC[q] * 3, sg = q < 2 ? 1 : -1, d = ((p[b] - (p[a] + p[c]) / 2) * fx + (p[b + 1] - (p[a + 1] + p[c + 1]) / 2) * fy + (p[b + 2] - (p[a + 2] + p[c + 2]) / 2) * fz) * sg - 0.012; if (d < 0) { const w = -d * 0.35 * sg; p[b] += fx * w; p[b + 1] += fy * w; p[b + 2] += fz * w; p[a] -= fx * w * 0.2; p[a + 1] -= fy * w * 0.2; p[a + 2] -= fz * w * 0.2; p[c] -= fx * w * 0.5; p[c + 1] -= fy * w * 0.5; p[c + 2] -= fz * w * 0.5; } }
      for (let i = 0; i < NN; i++) { const q = i * 3 + 1, r = YC[i] * sc; if (p[q] < r) { if (!o.vurdu && (i < 4 || i === 6) && e[q] - p[q] > 0.5 * h) o.vurdu = (e[q] - p[q]) / h; p[q] = r; } }
    }
    // duvarlar: seyrek bakılır
    if ((++o.say & 7) === 0) for (let j = 0; j < 9; j++) { const i = DUV[j], x = p[i * 3], z = p[i * 3 + 2], wx = o.wx + o.cy * x + o.sy * z, wz = o.wz - o.sy * x + o.cy * z, y = Kasaba.it(wx, wz, YC[i] + 0.02, o.wy > 1.6 ? 1 : 0), dx = y.x - wx, dz = y.z - wz; if (dx || dz) { const kx = o.cy * dx - o.sy * dz, kz = o.sy * dx + o.cy * dz; if (abs(kx) + abs(kz) < 0.5) { p[i * 3] += kx; p[i * 3 + 2] += kz; o.e[i * 3] += kx; o.e[i * 3 + 2] += kz; } } }
    if (hz < 0.0011) o.sakin += h; else o.sakin = 0; if ((o.sakin > 0.35 && o.sure > 1.0) || o.sure > 7) o.don = true;
  }
  const YKR = cerceve(0, 1, 0, 1, 0, 0);
  const yer3 = (P, b, p, i) => { P[b * 3] = p[i * 3]; P[b * 3 + 1] = p[i * 3 + 1]; P[b * 3 + 2] = p[i * 3 + 2]; };
  function oluKemik(k, o, dt) {
    const p = o.p, P = k.P, R = k.R, t = k.t, J = t.J, C = o.C;
    // kalça
    const kx = p[0] - p[3], ky = p[1] - p[4], kz = p[2] - p[5], ox = p[12] - p[15], oy = p[13] - p[16], oz = p[14] - p[17], mx = (p[0] + p[3]) / 2, my = (p[1] + p[4]) / 2, mz = (p[2] + p[5]) / 2; yonla(R, 0, C.ka, mx - p[6], my - p[7], mz - p[8], kx, ky, kz);
    { const x = (J[39] + J[51]) / 2 - J[0], y = (J[40] + J[52]) / 2 - J[1], z = (J[41] + J[53]) / 2 - J[2]; P[0] = mx - (R[0] * x + R[1] * y + R[2] * z); P[1] = my - (R[3] * x + R[4] * y + R[5] * z); P[2] = mz - (R[6] * x + R[7] * y + R[8] * z); }
    // göğüs, bel (ikisinin ortası), boyun, baş
    yonla(R, 18, C.go, p[9] - p[6], p[10] - p[7], p[11] - p[8], ox, oy, oz); yer3(P, BEL, p, 2); yonla(R, 9, YKR, R[1] + R[19], R[4] + R[22], R[7] + R[25], kx + ox, ky + oy, kz + oz); { const x = J[9] - J[6], y = J[10] - J[7], z = J[11] - J[8]; P[6] = p[9] - (R[18] * x + R[19] * y + R[20] * z); P[7] = p[10] - (R[21] * x + R[22] * y + R[23] * z); P[8] = p[11] - (R[24] * x + R[25] * y + R[26] * z); }
    yer3(P, BOYUN, p, 3); yonla(R, 36, C.ba, p[18] - p[9], p[19] - p[10], p[20] - p[11], ox, oy, oz); yonla(R, 27, YKR, R[37] + R[19], R[40] + R[22], R[43] + R[25], ox, oy, oz); cocuk(k, BAS, BOYUN); kop(k, SAPKA, BAS); P[99] = P[12]; P[100] = P[13]; P[101] = P[14];
    for (let y = 0; y < 2; y++) {
      const a = (4 + y) * 3, b = (7 + y) * 3, c = (9 + y) * 3, kp = KOPRU[y], kl = KOL[y], on = ON[y], el = EL[y], hb = o.hB[y]; kop(k, kp, GOGUS); cocuk(k, kp, GOGUS); let ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], fx = p[c] - p[b], fy = p[c + 1] - p[b + 1], fz = p[c + 2] - p[b + 2], hx = uy * fz - uz * fy, hy = uz * fx - ux * fz, hz = ux * fy - uy * fx, l = hypot(hx, hy, hz) / (hypot(ux, uy, uz) * hypot(fx, fy, fz) + 1e-9); if (l > 0.12) { const n = 1 / hypot(hx, hy, hz); hb[0] = hx * n; hb[1] = hy * n; hb[2] = hz * n; } hx = hb[0]; hy = hb[1]; hz = hb[2];
      yer3(P, kl, p, 4 + y); yonla(R, kl * 9, t.C.kol[y], ux, uy, uz, hx, hy, hz); kop(k, KOLT[y], kl); yer3(P, KOLT[y], p, 4 + y); yer3(P, on, p, 7 + y); yonla(R, on * 9, t.C.on[y], fx, fy, fz, hx, hy, hz); kop(k, ONT[y], on); yer3(P, ONT[y], p, 7 + y); yer3(P, el, p, 9 + y); kop(k, el, on); parmaklar(k, y, 0.42, 0.34, 0.3);
      const h = y * 3, d = (11 + y) * 3, n = (13 + y) * 3, m = (15 + y) * 3; ux = p[d] - p[h]; uy = p[d + 1] - p[h + 1]; uz = p[d + 2] - p[h + 2]; fx = p[n] - p[d]; fy = p[n + 1] - p[d + 1]; fz = p[n + 2] - p[d + 2]; hx = uy * fz - uz * fy; hy = uz * fx - ux * fz; hz = ux * fy - uy * fx; l = hypot(hx, hy, hz) / (hypot(ux, uy, uz) * hypot(fx, fy, fz) + 1e-9); const w = yum(0.05, 0.25, l), n2 = 1 / (hypot(hx, hy, hz) || 1), kn = 1 / (hypot(kx, ky, kz) || 1); hx = kar(kx * kn, hx * n2, w); hy = kar(ky * kn, hy * n2, w); hz = kar(kz * kn, hz * n2, w);
      yer3(P, UYL[y], p, y); yonla(R, UYL[y] * 9, t.C.uy[y], ux, uy, uz, hx, hy, hz); yer3(P, BAL[y], p, 11 + y); yonla(R, BAL[y] * 9, t.C.ba[y], fx, fy, fz, hx, hy, hz); yer3(P, AYA[y], p, 13 + y); yonla(R, AYA[y] * 9, C.ay[y], p[m] - p[n], p[m + 1] - p[n + 1], p[m + 2] - p[n + 2], hx, hy, hz); yer3(P, PAR[y], p, 15 + y); kop(k, PAR[y], AYA[y]);
    }
    if (t.no === 10) silahKemik(k, 0);
    // baston ve çanta elden düşer
    if (t.no === 9 || t.no === 5) { const e = EK * 3, yer = t.no === 9 ? 0.012 : 0.265 * t.kb; if (o.ekY === null) { o.ekY = P[e + 1]; o.ekA = atan2(P[0], P[2] + 0.3); } if (dt >= 1) o.ekY = yer; o.ekV -= 9.8 * dt; o.ekY = max(yer, o.ekY + o.ekV * dt); if (o.ekY <= yer) o.ekV = 0; P[e + 1] = o.ekY; if (t.no === 9) { const q = yum(0.8, 0.05, o.ekY); yonla(R, EK * 9, BASTON, sin(o.ekA) * q, -1 + q, cos(o.ekA) * q, cos(o.ekA), 0, -sin(o.ekA)); } }
    if (k.HP) halka(k, dt, 0, 0, 0);
  }
  function oluCoz(k, dt) { const o = k.olu; if (!o.bitti) oluKemik(k, o, min(dt, 0.1)); if (o.don) o.bitti = (o.son = (o.son || 0) + 1) > 30; }
  // ölünün benzetimi: hâlâ kımıldıyorsa true
  function oluIlerle(k, dt) { const o = k.olu; if (o.don) return !o.bitti; o.art += min(dt, 0.05); const h = 1 / 120; while (o.art > h && !o.don) { o.art -= h; oluAdim(k, o, h); } return true; }

  // Eldeki eşyanın dönüşümü: y başparmak yönü, z parmak yönü (M: THREE.Matrix4 elemanları)
  function eldeki(k, y, M) {
    const C = k.t.C.el[y], q = EL[y] * 9, R = k.R, s = k.t.es, d = (e, i) => R[q + e * 3] * C[i] + R[q + e * 3 + 1] * C[i + 1] + R[q + e * 3 + 2] * C[i + 2]; nokta(k, EL[y], k.t.AV[y][0], k.t.AV[y][1], k.t.AV[y][2], TP);
    const zx = d(0, 0), zy = d(1, 0), zz = d(2, 0), yx = d(0, 3), yy = d(1, 3), yz = d(2, 3); M[0] = (yy * zz - yz * zy) * s; M[1] = (yz * zx - yx * zz) * s; M[2] = (yx * zy - yy * zx) * s; M[3] = 0; M[4] = yx * s; M[5] = yy * s; M[6] = yz * s; M[7] = 0; M[8] = zx * s; M[9] = zy * s; M[10] = zz * s; M[11] = 0; M[12] = TP[0]; M[13] = TP[1]; M[14] = TP[2]; M[15] = 1;
  }
  return { VUR, gecis, yum, ON, ONT, NK, kur, tipi, sec, ilerle, coz, oldur, oluIlerle, nokta, eldeki, kis, IS, dur, yuru, EL, SAPKA, BAS, GOGUS, KALCA, EK, P1, KO, KW };
})();
