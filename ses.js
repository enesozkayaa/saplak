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

  return {
    baslat, degistir, get acik() { return acik; },
    // ŞAPLAK! keskin çatlama + ten şakırtısı + tok gümleme + odada yankı, ardından "Ah!"
    saplak(k = 1, ah = true) {
      gurultu(0.07, 1.0 * k, 3200, 'bandpass', 0, 0.7, 1800, 0, true);
      gurultu(0.035, 0.8 * k, 6500, 'highpass', 0, 0.5, null, 0, true);
      gurultu(0.16, 0.6 * k, 900, 'lowpass', 0.004, 0.9, 300, 0, true);
      ton(160, 0.13, 'sine', 0.55 * k, 55, 0.003);
      gurultu(0.4, 0.12 * k, 1700, 'bandpass', 0.03, 1.2, 900, 0, true);
      if (ah) { const p = 0.9 + Math.random() * 0.4; sesli(260 * p, 800, 1250, 0.45, 0.2 * k, 0.14, 170 * p); }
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
