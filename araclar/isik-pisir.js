// =============================================================
// Ofisin ışığını önceden hesaplar (yol izleme): pencereden giren gökyüzü, güneşin sabah/öğle/akşam duvarlardan
// sekmesi, tavandaki ışık panelleri. Kullanım: node araclar/isik-pisir.js [örnek=3000]  →  ../isik-veri.js
// Duvar, pencere, büyük eşya ya da panel yerleri değişirse yeniden çalıştırılır.
// =============================================================
const { Worker, isMainThread, workerData } = require('worker_threads'), fs = require('fs'), path = require('path'), os = require('os');
const A0 = [-8.75, 0.2, -6.25], B0 = [8.75, 3.0, 6.25], NX = 36, NY = 8, NZ = 26, N = NX * NY * NZ;
// güneş yönleri (güneşe doğru): sahne.js GUN ile aynı açılar
const YON = [[42, 24], [0, 40], [-44, 15]].map(([az, el]) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]; }), SET = 2 + YON.length;      // 0 gök, 1 lamba, 2.. güneş
const K = [], kutu = (x1, y1, z1, x2, y2, z2, r, isik = 0) => K.push([x1, y1, z1, x2, y2, z2, r, isik]);
const DUV = [0.74, 0.71, 0.65], HALI = [0.10, 0.125, 0.165], TAV = [0.80, 0.80, 0.78], MESE = [0.50, 0.34, 0.20], KOYU = [0.10, 0.06, 0.04], GRI = [0.42, 0.43, 0.45], BEY = [0.75, 0.75, 0.74], SIY = [0.05, 0.05, 0.055], YES = [0.07, 0.16, 0.05];
kutu(-9.4, -0.4, -6.9, 9.4, 0, 9.2, HALI); kutu(-9.4, 3.2, -6.9, 9.4, 3.6, 9.2, TAV);
kutu(-9.4, 0, -6.9, -9, 3.2, 6.9, DUV); kutu(9, 0, -6.9, 9.4, 3.2, 6.9, DUV);
kutu(-9, 0, 6.5, 4.9, 3.2, 6.8, DUV); kutu(6.1, 0, 6.5, 9, 3.2, 6.8, DUV); kutu(4.9, 0, 6.5, 6.1, 3.2, 6.6, MESE);
// kuzey duvarı: dört pencere boşluğu
kutu(-9, 0, -6.8, 9, 0.95, -6.5, DUV); kutu(-9, 2.55, -6.8, 9, 3.2, -6.5, DUV); [[-9, -7.35], [-4.65, -3.35], [-0.65, 0.65], [3.35, 4.65], [7.35, 9]].forEach(([a, b]) => kutu(a, 0.95, -6.8, b, 2.55, -6.5, DUV)); [-6, -2, 2, 6].forEach(x => kutu(x - 0.03, 0.95, -6.7, x + 0.03, 2.55, -6.64, BEY));
for (let x = -6; x <= 6; x += 4) for (let z = -3.5; z <= 3.5; z += 3.5) kutu(x - 0.6, 3.185, z - 0.3, x + 0.6, 3.21, z + 0.3, BEY, 1);
// büyük eşyalar
kutu(-2.4, 0.71, -0.95, 4.4, 0.76, 0.95, MESE); kutu(-2.25, 0.76, -0.02, 4.25, 1.06, 0.02, GRI); [-1.2, 1, 3.2].forEach(x => [-1, 1].forEach(s => { kutu(x - 0.31, 0.98, s * 0.5 - 0.02, x + 0.31, 1.37, s * 0.5 + 0.02, SIY); kutu(x - 0.25, 0.42, s * 1.5 - 0.24, x + 0.25, 0.5, s * 1.5 + 0.24, SIY); kutu(x - 0.23, 0.55, s * 1.75 - 0.03, x + 0.23, 1.1, s * 1.75 + 0.03, SIY); }));
kutu(-8.6, 0, -1.3, -7.4, 0.78, 1.3, KOYU); kutu(-7, 0.4, -0.3, -6.4, 0.5, 0.3, SIY); kutu(7.65, 0, 4.7, 8.85, 1.1, 6.3, BEY); kutu(8.25, 0, -1, 8.88, 1.8, 1, GRI); kutu(6.6, 0, -6.4, 8.9, 0.95, -5.3, BEY); kutu(2.25, 0, 5.92, 2.75, 1.45, 6.4, BEY); kutu(-3.6, 0, -6.4, -2.6, 1.0, -5.9, GRI); kutu(0.95, 0, -6.4, 2.05, 1.45, -5.76, GRI); [5.65, -5.65].forEach(z => { kutu(-8.85, 0, z - 0.25, -8.35, 0.45, z + 0.25, MESE); kutu(-8.9, 0.8, z - 0.35, -8.25, 1.9, z + 0.35, YES); });

const NK = K.length;
function izle(ox, oy, oz, dx, dy, dz, o) {
  const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12); let t = 1e9, k = -1, e = 0;
  for (let i = 0; i < NK; i++) { const b = K[i], a0 = (b[0] - ox) * ix, a1 = (b[3] - ox) * ix, b0 = (b[1] - oy) * iy, b1 = (b[4] - oy) * iy, c0 = (b[2] - oz) * iz, c1 = (b[5] - oz) * iz, A = a0 < a1 ? a0 : a1, B = b0 < b1 ? b0 : b1, C = c0 < c1 ? c0 : c1, g = A > B ? (A > C ? A : C) : (B > C ? B : C), c = Math.min(a0 < a1 ? a1 : a0, b0 < b1 ? b1 : b0, c0 < c1 ? c1 : c0); if (g > c || g < 1e-5 || g >= t) continue; t = g; k = i; e = g === A ? 0 : g === B ? 1 : 2; }
  o[0] = k; o[1] = e; return t;
}
const acik = (ox, oy, oz, d) => { const ix = 1 / (d[0] || 1e-12), iy = 1 / d[1], iz = 1 / d[2]; for (let i = 0; i < NK; i++) { const b = K[i], a0 = (b[0] - ox) * ix, a1 = (b[3] - ox) * ix, b0 = (b[1] - oy) * iy, b1 = (b[4] - oy) * iy, c0 = (b[2] - oz) * iz, c1 = (b[5] - oz) * iz; if (Math.max(Math.min(a0, a1), Math.min(b0, b1), Math.min(c0, c1)) <= Math.min(Math.max(a0, a1), Math.max(b0, b1), Math.max(c0, c1)) && Math.max(a0, a1) > 1e-4 && Math.max(b0, b1) > 1e-4 && Math.max(c0, c1) > 1e-4) return false; } return true; };
const ic = (x, y, z) => K.some(b => x > b[0] - 0.01 && x < b[3] + 0.01 && y > b[1] - 0.01 && y < b[4] + 0.01 && z > b[2] - 0.01 && z < b[5] + 0.01);
const G = SET * 6 + 1, W3 = [0.30, 0.59, 0.11];

if (isMainThread) {
  const ornek = +(process.argv[2] || 3000), is = Math.max(1, Math.min(12, os.cpus().length - 3)), t0 = Date.now(), pay = new SharedArrayBuffer(N * G * 4), say = new SharedArrayBuffer(4), R = new Float32Array(pay); let bit = 0;
  for (let i = 0; i < is; i++) new Worker(__filename, { workerData: { ornek, pay, say, toh: i + 1 } }).on('error', e => { throw e; }).on('exit', () => { if (++bit === is) bitir(); });
  function bitir() {
    const ix = (x, y, z) => (y * NZ + z) * NX + x, KOM = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], her = f => { for (let y = 0; y < NY; y++) for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) f(x, y, z, ix(x, y, z)); }, var_ = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < NX && y < NY && z < NZ;
    for (let t = 0; t < 8; t++) { const Y = []; her((x, y, z, i) => { if (R[i * G + G - 1]) return; const v = new Float64Array(G - 1); let n = 0; for (const [a, b, c] of KOM) if (var_(x + a, y + b, z + c)) { const j = ix(x + a, y + b, z + c); if (!R[j * G + G - 1]) continue; n++; for (let k = 0; k < G - 1; k++) v[k] += R[j * G + k]; } if (n) Y.push([i, v, n]); }); if (!Y.length) break; for (const [i, v, n] of Y) { for (let k = 0; k < G - 1; k++) R[i * G + k] = v[k] / n; R[i * G + G - 1] = 1; } }
    const S = new Float32Array(R); her((x, y, z, i) => { for (let k = 0; k < G - 1; k++) { let t = R[i * G + k] * 4, n = 4; for (const [a, b, c] of KOM) if (var_(x + a, y + b, z + c)) { t += R[ix(x + a, y + b, z + c) * G + k]; n++; } S[i * G + k] = t / n; } });
    const V = new Uint8Array(N * SET * 7), b8 = v => Math.max(0, Math.min(255, Math.round(v * 255))), k = [], ort = [];
    for (let s = 0; s < SET; s++) {
      const L = Array.from({ length: N }, (_, i) => (S[i * G + s * 6] * W3[0] + S[i * G + s * 6 + 1] * W3[1] + S[i * G + s * 6 + 2] * W3[2]) / 4), q = L.slice().sort((a, b) => a - b)[Math.floor(N * 0.996)] || 1; k.push(+q.toPrecision(5)); ort.push(+(L.reduce((a, b) => a + b, 0) / N).toPrecision(3));
      for (let i = 0; i < N; i++) { const o = (s * N + i) * 7, f = 4 * L[i] || 1, l = f || 1; for (let j = 0; j < 3; j++) { V[o + j] = b8(S[i * G + s * 6 + 3 + j] / f * 0.5 + 0.5); V[o + 4 + j] = b8(S[i * G + s * 6 + j] / l / 3); } V[o + 3] = b8(Math.sqrt(Math.min(1, L[i] / q))); }
    }
    const y = path.join(__dirname, '..', 'isik-veri.js'); fs.writeFileSync(y, `// Ofisin içindeki ışık: araclar/isik-pisir.js hesapladı (elle değiştirme). Küme: gök, tavan panelleri, sabah/öğle/akşam güneşi.\nconst IsikVeri = ${JSON.stringify({ n: [NX, NY, NZ], a: A0, b1: B0, set: SET, k, b: Buffer.from(V).toString('base64') })};\n`);
    console.log('nokta', N, 'kutu', NK, 'ölçek', k.join(' '), '| ortalama', ort.join(' '), '|', Math.round(fs.statSync(y).size / 1024) + ' KB', ((Date.now() - t0) / 1000).toFixed(1) + ' sn');
  }
} else {
  const { ornek, pay, say, toh } = workerData, R = new Float32Array(pay), S = new Int32Array(say), o = [0, 0], ALT = Math.PI * (3 - Math.sqrt(5)); let r0 = (toh * 2654435761) >>> 0; const rnd = () => { r0 ^= r0 << 13; r0 >>>= 0; r0 ^= r0 >>> 17; r0 ^= r0 << 5; r0 >>>= 0; return r0 / 4294967296; };
  const gok = dy => (dy > 0 ? 1 - 0.25 * dy : 0.34);      // ufuk parlak, aşağıda şehir koyu
  for (;;) {
    const i = Atomics.add(S, 0, 1); if (i >= N) break; const P = [A0[0] + (i % NX) * (B0[0] - A0[0]) / (NX - 1), A0[1] + Math.floor(i / NX / NZ) * (B0[1] - A0[1]) / (NY - 1), A0[2] + (Math.floor(i / NX) % NZ) * (B0[2] - A0[2]) / (NZ - 1)]; if (ic(...P)) continue;
    const a = new Float64Array(SET * 6), don = rnd() * 6.283, kay = rnd(), w = 4 * Math.PI / ornek, L = new Float64Array(SET * 3);
    for (let s = 0; s < ornek; s++) {
      const h = 1 - 2 * ((s + kay) / ornek), q = Math.sqrt(1 - h * h), D = [Math.cos(s * ALT + don) * q, h, Math.sin(s * ALT + don) * q]; let [x, y, z] = P, [dx, dy, dz] = D, t0 = 1, t1 = 1, t2 = 1; L.fill(0);
      for (let b = 0; b < 7; b++) {
        const t = izle(x, y, z, dx, dy, dz, o); if (o[0] < 0) { const g = gok(dy); L[0] += t0 * g * 0.88; L[1] += t1 * g; L[2] += t2 * g * 1.16; break; }
        const k = K[o[0]], e = o[1], n = (e === 0 ? dx : e === 1 ? dy : dz) > 0 ? -1 : 1; if (k[7]) { L[3] += t0; L[4] += t1; L[5] += t2; break; }
        x += dx * t; y += dy * t; z += dz * t; if (e === 0) x += n * 1e-3; else if (e === 1) y += n * 1e-3; else z += n * 1e-3; t0 *= k[6][0]; t1 *= k[6][1]; t2 *= k[6][2];
        for (let g = 0; g < YON.length; g++) { const c = YON[g][e] * n; if (c > 0 && z > -6.9 && acik(x, y, z, YON[g])) { const m = c / Math.PI; L[6 + g * 3] += t0 * m; L[7 + g * 3] += t1 * m; L[8 + g * 3] += t2 * m; } }
        if (b > 2) { const p = Math.min(0.95, Math.max(t0, t1, t2) * 1.5); if (rnd() > p) break; t0 /= p; t1 /= p; t2 /= p; }
        const u = rnd(), f = rnd() * 6.283185, r = Math.sqrt(u), nn = Math.sqrt(1 - u) * n, A = Math.cos(f) * r, B = Math.sin(f) * r; if (e === 0) { dx = nn; dy = A; dz = B; } else if (e === 1) { dx = A; dy = nn; dz = B; } else { dx = A; dy = B; dz = nn; }
      }
      for (let g = 0; g < SET; g++) { const l = L[g * 3] * W3[0] + L[g * 3 + 1] * W3[1] + L[g * 3 + 2] * W3[2]; for (let j = 0; j < 3; j++) { a[g * 6 + j] += L[g * 3 + j] * w; a[g * 6 + 3 + j] += l * D[j] * w; } }
    }
    for (let j = 0; j < SET * 6; j++) R[i * G + j] = a[j]; R[i * G + G - 1] = 1;
  }
}
