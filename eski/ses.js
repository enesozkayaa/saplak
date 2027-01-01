// =============================================================
// Şaplak - oyun sesleri (hepsi kodla üretilir, dosya yok)
// =============================================================

const Ses = (() => {
  let ctx = null, ana = null, acik = true, yanki = null;
  try { acik = localStorage.getItem('sp.ses') !== '0'; } catch (e) { }
  const SEVIYE = 0.6;
  function baslat() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        ana = ctx.createGain(); ana.gain.value = acik ? SEVIYE : 0; ana.connect(ctx.destination);
        // küçük oda yankısı (şaplak odada çınlasın)
        yanki = ctx.createConvolver(); const n = ctx.sampleRate * 0.5, b = ctx.createBuffer(2, n, ctx.sampleRate);
        for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
        yanki.buffer = b; const yg = ctx.createGain(); yg.gain.value = 0.35; yanki.connect(yg).connect(ana);
      } catch (e) { return; }
      ambiyans();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }
  function degistir() { acik = !acik; if (ana) ana.gain.value = acik ? SEVIYE : 0; try { localStorage.setItem('sp.ses', acik ? '1' : '0'); } catch (e) { } return acik; }
  function ton(f, sure, tip = 'sine', ses = 0.3, f2 = null, gecikme = 0, hedef = null) {
    if (!ctx || !acik || ses < 0.003) return;
    const t = ctx.currentTime + gecikme, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tip; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + sure);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(ses, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + sure);
    o.connect(g).connect(hedef || ana); o.start(t); o.stop(t + sure + 0.02);
  }
  let gB = null;
  function gurultuB() { if (!gB) { gB = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = gB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return gB; }
  function gurultu(sure, ses = 0.3, fGecis = 1200, tip = 'bandpass', gecikme = 0, q = 1, f2 = null, atak = 0, yankiyla = false) {
    if (!ctx || !acik || ses < 0.003) return;
    const t = ctx.currentTime + gecikme, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = gurultuB(); f.type = tip; f.frequency.setValueAtTime(fGecis, t); if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + sure); f.Q.value = q;
    if (atak) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(ses, t + atak); } else g.gain.setValueAtTime(ses, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + sure);
    s.connect(f).connect(g); g.connect(ana); if (yankiyla && yanki) g.connect(yanki);
    s.start(t, Math.random()); s.stop(t + sure + 0.02);
  }
  // Ünlü sesi ("Ah!", "Hmm") : testere dişi + iki formant süzgeci
  function sesli(f0, f1, f2v, sure, ses = 0.2, gecikme = 0, fBit = null) {
    if (!ctx || !acik) return;
    const t = ctx.currentTime + gecikme, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(fBit || f0 * 0.7, t + sure);
    const v = ctx.createOscillator(), vg = ctx.createGain(); v.frequency.value = 6; vg.gain.value = f0 * 0.03; v.connect(vg).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(ses, t + 0.03); g.gain.setValueAtTime(ses, t + sure * 0.6); g.gain.exponentialRampToValueAtTime(0.001, t + sure);
    [f1, f2v].forEach((ff, i) => { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = 6; const bg = ctx.createGain(); bg.gain.value = i ? 0.6 : 1; o.connect(b).connect(bg).connect(g); });
    g.connect(ana);
    o.start(t); v.start(t); o.stop(t + sure + 0.05); v.stop(t + sure + 0.05);
  }
  // Ofis uğultusu (klima)
  function ambiyans() {
    const s = ctx.createBufferSource(); s.buffer = gurultuB(); s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180;
    const g = ctx.createGain(); g.gain.value = 0.035;
    s.connect(f).connect(g).connect(ana); s.start();
  }

  // ---------- Oyuncuların kendi kaydettiği "Ah!" sesleri ----------
  // Kayıt olduğu gibi çalınır (kalınlaştırma / inceltme yok); sadece baştaki ve sondaki sessizlik kırpılır.
  const ahlar = new Map();   // oyuncu id → { veri, buf }
  async function ahYukle(id, veri) {
    baslat(); if (!ctx || !veri) { ahlar.delete(id); return false; }
    if (ahlar.get(id)?.veri === veri) return true;
    try {
      const ikili = Uint8Array.from(atob(veri.split(',')[1]), c => c.charCodeAt(0)).buffer;
      const buf = await new Promise((ok, red) => ctx.decodeAudioData(ikili, ok, red));
      const kirp = sessizlikKirp(buf);
      if (!kirp) return false;
      ahlar.set(id, { veri, buf: kirp });
      return true;
    } catch (e) { return false; }
  }
  function sessizlikKirp(buf) {
    const d = buf.getChannelData(0); let tepe = 0;
    for (let i = 0; i < d.length; i++) tepe = Math.max(tepe, Math.abs(d[i]));
    if (tepe < 0.01) return null;   // hiç ses yok
    const esik = tepe * 0.08, sr = buf.sampleRate;
    let bas = 0, son = d.length - 1;
    while (bas < d.length && Math.abs(d[bas]) < esik) bas++;
    while (son > bas && Math.abs(d[son]) < esik) son--;
    bas = Math.max(0, bas - Math.floor(sr * 0.02)); son = Math.min(d.length - 1, son + Math.floor(sr * 0.12));
    const n = son - bas + 1, yeni = ctx.createBuffer(buf.numberOfChannels, n, sr);
    for (let k = 0; k < buf.numberOfChannels; k++) yeni.getChannelData(k).set(buf.getChannelData(k).subarray(bas, son + 1));
    return yeni;
  }
  function ahCal(id, k = 1, gecikme = 0) {
    const a = ahlar.get(id); if (!a || !ctx || !acik) return false;
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = a.buf; g.gain.value = 1.6 * k;   // ana ses seviyesi 0.6 olduğu için kayıt biraz yükseltilir
    s.connect(g).connect(ana); s.start(ctx.currentTime + gecikme);
    return true;
  }
  // Mikrofondan kayıt: 5 sn. Sonuç: data: adresi (base64)
  async function ahKaydet(sure = 5000) {
    const akis = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const tip = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'].find(t => window.MediaRecorder?.isTypeSupported?.(t));
    const kayit = new MediaRecorder(akis, { ...(tip ? { mimeType: tip } : {}), audioBitsPerSecond: 32000 });
    const parcalar = [];
    kayit.ondataavailable = e => { if (e.data.size) parcalar.push(e.data); };
    const bitti = new Promise(ok => { kayit.onstop = ok; });
    kayit.start();
    await new Promise(ok => setTimeout(ok, sure));
    kayit.stop(); await bitti;
    akis.getTracks().forEach(t => t.stop());
    const blob = new Blob(parcalar, { type: kayit.mimeType || tip || 'audio/webm' });
    return await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
  }

  return {
    baslat, degistir, get acik() { return acik; }, ahYukle, ahCal, ahKaydet, ahVar: id => ahlar.has(id),
    // ŞAPLAK! keskin çatlama + ten şakırtısı + tok gümleme + odada yankı, ardından "Ah!"
    // ahId: şaplağı yiyen oyuncu; kendi kaydettiği "ah" çalınır, kaydı yoksa yapay ses
    // kel: kel kafaya şaplak — daha gür, tok ve çınlayan (karpuz gibi "TOK" + yankı)
    saplak(k = 1, ahId = null, kel = false) {
      if (kel) {
        gurultu(0.09, 1.3 * k, 2600, 'bandpass', 0, 0.6, 1400, 0, true);    // çok daha sert şak
        gurultu(0.05, 1.0 * k, 7000, 'highpass', 0, 0.5, null, 0, true);
        ton(240, 0.45, 'sine', 0.7 * k, 150, 0.004);                         // kafatası "TOK" çınlaması
        ton(480, 0.3, 'sine', 0.3 * k, 300, 0.004);
        ton(95, 0.3, 'sine', 0.6 * k, 45, 0.004);                             // gövdede gümleme
        gurultu(0.9, 0.22 * k, 1500, 'bandpass', 0.05, 1, 700, 0, true);     // odada uzun yankı
      }
      gurultu(0.07, 1.0 * k, 3200, 'bandpass', 0, 0.7, 1800, 0, true);
      gurultu(0.035, 0.8 * k, 6500, 'highpass', 0, 0.5, null, 0, true);
      gurultu(0.16, 0.6 * k, 900, 'lowpass', 0.004, 0.9, 300, 0, true);
      ton(160, 0.13, 'sine', 0.55 * k, 55, 0.003);
      gurultu(0.4, 0.12 * k, 1700, 'bandpass', 0.03, 1.2, 900, 0, true);
      if (!ahCal(ahId, k, 0.12)) {   // kayıt yoksa: daha doğal, insan sesine yakın "Ah!"
        const p = 0.92 + Math.random() * 0.16;
        sesli(330 * p, 850, 1350, 0.4, 0.16 * k, 0.13, 250 * p);
      }
    },
    // kahve makinesi: vızıltı + akan kahve + yudum
    kahve(k = 1) {
      gurultu(1.0, 0.1 * k, 400, 'bandpass', 0, 2, 600, 0.1); ton(110, 1.0, 'sawtooth', 0.03 * k, 115);
      gurultu(0.8, 0.08 * k, 2500, 'bandpass', 0.6, 3, 1800, 0.1);
      sesli(150, 400, 800, 0.15, 0.06 * k, 1.6, 130);
    },
    // yazıcı: mekanik vızıltı + kağıt çekme sesleri
    yazici(k = 1) { for (let i = 0; i < 6; i++) { gurultu(0.25, 0.1 * k, 900 + i * 60, 'bandpass', i * 0.45, 3); ton(140, 0.25, 'sawtooth', 0.025 * k, 120, i * 0.45); } gurultu(0.3, 0.12 * k, 3500, 'bandpass', 2.6, 2, 1500, 0.05); },
    kagit(k = 1) { gurultu(0.35, 0.12 * k, 3000, 'bandpass', 0, 1.2, 1500, 0.05); gurultu(0.12, 0.15 * k, 300, 'lowpass', 0.3); },
    // cep telefonu zili: hızlı iki tonlu "dırırın dırırın"
    telefon(k = 1) { for (let i = 0; i < 8; i++) ton(i % 2 ? 1320 : 1560, 0.07, 'square', 0.045 * k, null, i * 0.075); },
    // kovuldu: üzgün trombon "vah vah vah vaaah"
    kovuldu() { [392, 370, 349, 330].forEach((f, i) => ton(f, i === 3 ? 0.9 : 0.32, 'sawtooth', 0.09, i === 3 ? 300 : null, i * 0.34)); },
    // görüntülü arama zil sesi (toplantı başladı)
    toplantiCal() { for (let i = 0; i < 2; i++) { [659, 880, 1047].forEach((f, j) => ton(f, 0.16, 'sine', 0.14, null, i * 0.9 + j * 0.13)); } },
    // kapı: açılırken menteşe gıcırtısı, kapanırken tok "küt"
    kapi(acik, k = 1) {
      if (acik) { ton(420, 0.5, 'sawtooth', 0.03 * k, 680); gurultu(0.45, 0.05 * k, 1800, 'bandpass', 0, 6, 2600, 0.05); }
      else { gurultu(0.18, 0.35 * k, 260, 'lowpass', 0.05); ton(90, 0.18, 'sine', 0.25 * k, 50, 0.05); gurultu(0.05, 0.12 * k, 2500, 'bandpass', 0.05, 3); }
    },
    salla() { gurultu(0.14, 0.12, 1200, 'bandpass', 0, 1.5, 3000, 0.08); },
    adim(k = 1) { gurultu(0.06, 0.05 * k, 600 + Math.random() * 300, 'lowpass', 0, 1); },
    klavye() { gurultu(0.025, 0.07, 3500 + Math.random() * 1500, 'bandpass', 0, 3); },
    tik() { gurultu(0.02, 0.12, 4500, 'bandpass', 0, 4); ton(1800, 0.02, 'square', 0.03); },
    // patron sandalyesiyle dönüyor: gıcırtı
    gicirti(k = 1) {
      for (let i = 0; i < 3; i++) { ton(620 + i * 70, 0.18, 'sawtooth', 0.035 * k, 900 + i * 60, i * 0.16); gurultu(0.16, 0.06 * k, 2400, 'bandpass', i * 0.16, 8); }
    },
    para() { ton(1320, 0.08, 'square', 0.1); ton(1760, 0.3, 'square', 0.1, null, 0.07); gurultu(0.2, 0.12, 6000, 'highpass', 0.05); },
    kesinti() { ton(300, 0.25, 'sawtooth', 0.12, 150); ton(200, 0.35, 'sawtooth', 0.1, 90, 0.15); },
    uyari() { [0, 0.22].forEach(g => { ton(880, 0.16, 'square', 0.12, null, g); ton(660, 0.16, 'square', 0.1, null, g + 0.08); }); },
    // patron: "Hmm?" (şüphelendi) / "HEY!" (yakaladı) / azar homurtusu
    hmm() { sesli(130, 500, 900, 0.5, 0.18, 0, 160); },
    hey() { sesli(190, 700, 1150, 0.35, 0.3, 0, 140); },
    azar() { for (let i = 0; i < 4; i++) { const f = 120 + Math.random() * 60; sesli(f, 650 + Math.random() * 200, 1100 + Math.random() * 300, 0.22, 0.2, i * 0.26, f * 0.8); } },
    dogru() { [660, 880, 1100].forEach((f, i) => ton(f, 0.18, 'triangle', 0.15, null, i * 0.08)); },
    yanlis() { ton(330, 0.3, 'square', 0.1, 200); ton(220, 0.4, 'square', 0.08, 140, 0.15); },
    bildirim() { ton(988, 0.1, 'sine', 0.12); ton(1318, 0.2, 'sine', 0.12, null, 0.08); },
    hata() { ton(180, 0.2, 'square', 0.08); },
    basla() { [523, 659, 784].forEach((f, i) => ton(f, 0.2, 'triangle', 0.15, null, i * 0.1)); },
    zil() { for (let i = 0; i < 6; i++) ton(1400, 0.12, 'square', 0.06, null, i * 0.14); },
    kazandi() { [523, 659, 784, 1046, 1318].forEach((f, i) => ton(f, 0.35, 'triangle', 0.16, null, i * 0.11)); },
    geriSayim() { ton(660, 0.12, 'square', 0.1); },
  };
})();
