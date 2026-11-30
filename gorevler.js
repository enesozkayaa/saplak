// =============================================================
// Şaplak - meslekler ve bilgisayar görevleri
// Her görev, aşağıdaki küçük "motorlardan" birini kendi içeriğiyle çalıştırır:
//   eslestir (iki sütunu eşle), sec (doğru olanların hepsini seç), sira (sırayla tıkla),
//   hesap (sayıyı yaz), kaydir (kaydırıcıyı ayarla), yaz (metni aynen yaz), quiz (doğru şık),
//   anahtar (anahtarları desene göre aç/kapat), satir (hatalı satırı bul), talep (istenen numarayı bul),
//   bekle (seç + ilerleme çubuğunu bekle)
// BULMACALAR (el işi görevleri, B.*): boru (parçaları döndürüp hattı bağla), kaydirmaca (3x3 kaydırmalı yapboz),
//   isik (bastığın düğme ve komşuları değişir, hepsini yak), kilit (şifreyi 🟢/⬆️/⬇️ ipuçlarıyla bul)
// Yeni görev eklemek için LISTE'deki rolün dizisine { ad, em, odul, kur: el => motor(...) } ekle.
// =============================================================

const Gorevler = (() => {
  const rnd = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  const sec1 = a => a[Math.floor(Math.random() * a.length)];
  const karistir = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const kacis = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const tik = () => window.Ses?.tik();
  const hataSalla = el => { el.classList.remove('salla'); void el.offsetWidth; el.classList.add('salla'); window.Ses?.hata(); };
  let etkinlik = () => {};

  const ROLLER = {
    makine: { ad: 'Makine Mühendisi', em: '⚙️' },
    elektronik: { ad: 'Elektronik Mühendisi', em: '🔌' },
    bilgisayar: { ad: 'Bilgisayar Mühendisi', em: '🖥️' },
    mekanik: { ad: 'Mekanik', em: '🔧' },
    it: { ad: 'IT', em: '💻' },
    satis: { ad: 'İş Geliştirme / Satış', em: '💼' },
    muhasebe: { ad: 'Muhasebe', em: '🧾' },
    ik: { ad: 'İnsan Kaynakları', em: '🧑‍💼' },
  };
  const tl = n => Number(n).toLocaleString('tr-TR');   // 12500 → "12.500"

  // ---------------- Motorlar ----------------
  const M = {
    // sol[i] ↔ sag[i] eşleşir; sag karışık gösterilir. renk verilirse uçlar renkli düğme olur
    eslestir(el, bitti, { yazi, ciftler, renkli }) {
      const n = ciftler.length, sira = karistir([...Array(n).keys()]);
      const uc = (i, yan) => renkli ? `<button class="uc" data-${yan}="${i}" style="--r:${ciftler[i][0]}"></button>` : `<button class="uc yazili" data-${yan}="${i}">${kacis(ciftler[i][yan === 's' ? 0 : 1])}</button>`;
      el.innerHTML = `<p class="mYazi">${yazi}</p><div class="kablo ${renkli ? '' : 'yaziliK'}"><svg class="kabloCiz"></svg>
        <div class="kSol">${ciftler.map((_, i) => uc(i, 's')).join('')}</div>
        <div class="kSag">${sira.map(i => uc(i, 'g')).join('')}</div></div>`;
      let secili = null; const bagli = new Set(); const svg = el.querySelector('svg');
      const renk = i => renkli ? ciftler[i][0] : ['#e84a3a', '#3a7ae8', '#f0c030', '#40b060', '#a050e0', '#20c0c0'][i % 6];
      const ciz = () => {
        const r0 = el.querySelector('.kablo').getBoundingClientRect();
        svg.innerHTML = [...bagli].map(i => { const a = el.querySelector(`[data-s="${i}"]`).getBoundingClientRect(), b = el.querySelector(`[data-g="${i}"]`).getBoundingClientRect(); return `<line x1="${a.right - r0.left - 4}" y1="${a.top + a.height / 2 - r0.top}" x2="${b.left - r0.left + 4}" y2="${b.top + b.height / 2 - r0.top}" stroke="${renk(i)}" stroke-width="6" stroke-linecap="round"/>`; }).join('');
      };
      el.querySelectorAll('[data-s]').forEach(b => { b.onclick = () => { if (bagli.has(+b.dataset.s)) return; el.querySelectorAll('[data-s]').forEach(x => x.classList.remove('sec')); secili = +b.dataset.s; b.classList.add('sec'); tik(); }; });
      el.querySelectorAll('[data-g]').forEach(b => { b.onclick = () => {
        if (secili === null || b.classList.contains('tamam')) return;
        if (+b.dataset.g === secili) { bagli.add(secili); b.classList.add('tamam'); el.querySelector(`[data-s="${secili}"]`).classList.add('tamam'); secili = null; tik(); ciz(); if (bagli.size === n) setTimeout(bitti, 300); }
        else hataSalla(b);
      }; });
    },
    // ogeler: [{ em, alt, dogru }] — doğruların hepsi seçilince biter
    sec(el, bitti, { yazi, ogeler, sutun = 3 }) {
      const toplam = ogeler.filter(o => o.dogru).length;
      el.innerHTML = `<p class="mYazi">${yazi}</p><div class="ariza" style="grid-template-columns:repeat(${sutun},1fr)">${ogeler.map((o, i) => `<button data-i="${i}"><span>${o.em || ''}</span><small>${kacis(o.alt || '')}</small></button>`).join('')}</div>`;
      let n = 0;
      el.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => {
        if (b.classList.contains('tamam')) return;
        if (ogeler[+b.dataset.i].dogru) { b.classList.add('tamam'); tik(); if (++n === toplam) setTimeout(bitti, 300); } else hataSalla(b);
      }; });
    },
    // ogeler doğru sırayla verilir, karışık gösterilir; daire: cıvata flanşı gibi çember
    sira(el, bitti, { yazi, ogeler, daire, gosterim }) {
      const n = ogeler.length, yer = daire ? [...Array(n).keys()] : karistir([...Array(n).keys()]);
      const etiket = i => gosterim ? gosterim(ogeler[i], i) : kacis(ogeler[i]);
      el.innerHTML = `<p class="mYazi">${yazi}</p>` + (daire
        ? `<div class="flans">${yer.map((i, k) => { const a = k / n * Math.PI * 2 - Math.PI / 2; return `<button data-n="${i}" style="left:${50 + Math.cos(a) * 36}%;top:${50 + Math.sin(a) * 36}%">${etiket(i)}</button>`; }).join('')}<div class="flansOrta"></div></div>`
        : `<div class="siraG">${yer.map(i => `<button data-n="${i}">${etiket(i)}</button>`).join('')}</div>`);
      let beklenen = 0;
      el.querySelectorAll('[data-n]').forEach(b => { b.onclick = () => {
        if (b.classList.contains('tamam')) return;
        if (+b.dataset.n === beklenen) { b.classList.add('tamam'); tik(); if (++beklenen === n) setTimeout(bitti, 300); } else hataSalla(b);
      }; });
    },
    // sorular: [[soru, cevap]] (sayı ya da yazı)
    hesap(el, bitti, { sorular, ipucu }) {
      let i = 0;
      const goster = () => {
        el.innerHTML = `<p class="mYazi">Soru ${i + 1} / ${sorular.length}${ipucu ? ` · <small>${ipucu}</small>` : ''}</p><div class="hesap"><div class="soru">${sorular[i][0]}</div><input class="cevap" autocomplete="off" autocapitalize="off" spellcheck="false" ${typeof sorular[i][1] === 'number' ? 'inputmode="decimal"' : ''}><button class="onay">Onayla</button></div>`;
        const inp = el.querySelector('input'), ok = () => {
          const c = sorular[i][1], ham = inp.value.trim();
          // "12.500", "12 500", "1.500,50 ₺" gibi Türkçe yazımları da kabul et
          let v = ham.replace(/[₺\s]/g, '').replace(/tl$/i, '');
          if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(v)) v = v.replace(/\./g, '');
          v = v.replace(',', '.');
          const dogru = typeof c === 'number' ? v !== '' && Math.abs(+v - c) < 0.011 : ham.toLocaleUpperCase('tr') === String(c).toLocaleUpperCase('tr');
          if (dogru) { tik(); if (++i === sorular.length) bitti(); else goster(); } else { hataSalla(inp); inp.select(); }
        };
        el.querySelector('.onay').onclick = ok; inp.onkeydown = e => { if (e.key === 'Enter') ok(); };
        setTimeout(() => inp.focus(), 50);
      };
      goster();
    },
    kaydir(el, bitti, { yazi, min = 0, max = 300, hedef, tol = 2, birim = '', renk = '#4aa0f0' }) {
      el.innerHTML = `<p class="mYazi">${yazi}</p><div class="olcu"><div class="olcuParca"><div class="olcuCubuk" style="background:${renk}aa"></div></div><div class="olcuDeger">0</div><input type="range" min="${min}" max="${max}" value="${rnd(min, max)}"><button class="onay">Onayla</button></div>`;
      const r = el.querySelector('input'), c = el.querySelector('.olcuCubuk'), d = el.querySelector('.olcuDeger');
      const ciz = () => { c.style.width = ((r.value - min) / (max - min) * 100) + '%'; d.textContent = r.value + ' ' + birim; };
      r.oninput = () => { ciz(); etkinlik(); }; ciz();
      el.querySelector('.onay').onclick = () => { if (Math.abs(r.value - hedef) <= tol) bitti(); else hataSalla(d); };
    },
    yaz(el, bitti, { yazi, metin, kod }) {
      el.innerHTML = `<p class="mYazi">${yazi}</p><div class="hesap"><div class="soru sifreYazi ${kod ? 'kodYazi' : ''}">${kacis(metin)}</div><input class="cevap genisCevap" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="onay">Tamam</button></div>`;
      const inp = el.querySelector('input'), ok = () => { if (inp.value.trim() === metin) bitti(); else hataSalla(inp); };
      el.querySelector('.onay').onclick = ok; inp.onkeydown = e => { if (e.key === 'Enter') ok(); };
      setTimeout(() => inp.focus(), 50);
    },
    // banka: [[soru, [şıklar], doğruIndex]] — içinden adet kadar rastgele soru
    quiz(el, bitti, { banka, adet = 3 }) {
      const sorular = karistir(banka).slice(0, adet);
      let i = 0;
      const goster = () => {
        const [s, siklar, d] = sorular[i], sira = karistir([...siklar.keys()]);
        el.innerHTML = `<p class="mYazi">Soru ${i + 1} / ${sorular.length}</p><div class="quiz"><div class="soru">${s}</div><div class="siklar">${sira.map(k => `<button data-k="${k}">${kacis(siklar[k])}</button>`).join('')}</div></div>`;
        el.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => { if (+b.dataset.k === d) { b.classList.add('tamam'); tik(); setTimeout(() => { if (++i === sorular.length) bitti(); else goster(); }, 250); } else hataSalla(b); }; });
      };
      goster();
    },
    // anahtarları hedef desene getir (lambalar yansın)
    anahtar(el, bitti, { yazi, n = 6 }) {
      let hedef; do { hedef = Array.from({ length: n }, () => Math.random() < 0.5); } while (!hedef.some(Boolean));
      const durum = Array.from({ length: n }, () => Math.random() < 0.5);
      el.innerHTML = `<p class="mYazi">${yazi}</p><div class="anahtarlar"><div class="aEtiket">🎯 Hedef: bu lambalar yansın</div><div class="lambalar">${hedef.map(h => `<i class="lamba ${h ? 'yan' : ''}"></i>`).join('')}</div><div class="aEtiket">🎚️ Anahtarlar (I = açık, O = kapalı)</div><div class="satirA">${durum.map((d, i) => `<button data-i="${i}" class="${d ? 'acik' : ''}">${d ? 'I' : 'O'}</button>`).join('')}</div></div>`;
      el.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => {
        const i = +b.dataset.i; durum[i] = !durum[i]; b.classList.toggle('acik', durum[i]); b.textContent = durum[i] ? 'I' : 'O'; tik();
        if (durum.every((d, k) => d === hedef[k])) setTimeout(bitti, 300);
      }; });
    },
    // kod satırlarından hatalı olanı bul
    satir(el, bitti, { yazi, satirlar, hatali }) {
      el.innerHTML = `<p class="mYazi">${yazi}</p><div class="kodSatir">${satirlar.map((s, i) => `<button data-i="${i}"><b>${i + 1}</b> ${kacis(s)}</button>`).join('')}</div>`;
      el.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => { if (+b.dataset.i === hatali) { b.classList.add('tamam'); tik(); setTimeout(bitti, 350); } else hataSalla(b); }; });
    },
    // ızgarada sırayla istenen öğeyi bul (ör. port numarası)
    talep(el, bitti, { ogeler, istekler, kalip }) {
      let i = 0;
      el.innerHTML = `<p class="mYazi">Talep: <b class="talep"></b></p><div class="portlar">${ogeler.map((o, k) => `<button data-p="${k}"><span>${kacis(o)}</span></button>`).join('')}</div>`;
      const yaz = () => { el.querySelector('.talep').textContent = `${kalip(ogeler[istekler[i]])} (${i + 1}/${istekler.length})`; };
      yaz();
      el.querySelectorAll('[data-p]').forEach(b => { b.onclick = () => {
        if (+b.dataset.p === istekler[i]) { b.classList.add('tamam'); tik(); if (++i === istekler.length) setTimeout(bitti, 300); else yaz(); } else if (!b.classList.contains('tamam')) hataSalla(b);
      }; });
    },
    // kırmızıları seç, sonra düğmeye bas ve ilerleme çubuğu dolsun
    bekle(el, bitti, { yazi, ogeler, dugme, n = 8, bozukSay = 3 }) {
      const bozuk = new Set(karistir([...Array(n).keys()]).slice(0, bozukSay));
      el.innerHTML = `<p class="mYazi">${yazi}</p><div class="sunucular">${Array.from({ length: n }, (_, k) => `<button data-s="${k}"><i class="${bozuk.has(k) ? 'kirmizi' : 'yesil'}"></i>${kacis(ogeler(k))}</button>`).join('')}</div><button class="onay">${dugme}</button><div class="ilerleCubuk"><div></div></div>`;
      const sec = new Set();
      el.querySelectorAll('[data-s]').forEach(b => { b.onclick = () => { const k = +b.dataset.s; if (sec.has(k)) { sec.delete(k); b.classList.remove('sec'); } else { sec.add(k); b.classList.add('sec'); } tik(); }; });
      el.querySelector('.onay').onclick = () => {
        const dogru = sec.size === bozuk.size && [...sec].every(k => bozuk.has(k));
        if (!dogru) return hataSalla(el.querySelector('.sunucular'));
        const c = el.querySelector('.ilerleCubuk div'); let p = 0;
        el.querySelector('.onay').disabled = true;
        const z = setInterval(() => { if (!el.isConnected) return clearInterval(z); p += 4; c.style.width = p + '%'; etkinlik(); if (p >= 100) { clearInterval(z); el.querySelectorAll('i.kirmizi').forEach(i => { i.className = 'yesil'; }); setTimeout(bitti, 300); } }, 110);
      };
    },
  };

  // ---------------- Bulmaca motorları (el işi görevleri) ----------------
  // Yönler bit olarak: K=1 (kuzey), D=2 (doğu), G=4 (güney), B=8 (batı)
  const YON = [[0, -1, 1], [1, 0, 2], [0, 1, 4], [-1, 0, 8]];
  const ters = b => ({ 1: 4, 2: 8, 4: 1, 8: 2 }[b]);
  const dondur = m => ((m << 1) | (m >> 3)) & 15;   // saat yönünde 90°
  const B = {
    // Soldaki kaynaktan sağdaki hedefe hat kur: parçaya tıkla, döner.
    boru(el, bitti, { yazi, n = 4, bas = '💧', son = '🚿', renk = '#3a9ae8', zemin = '#26323e', ince = false }) {
      // rastgele, kendini kesmeyen yol: sol kenardan sağ kenara
      let yol = null;
      for (let deneme = 0; deneme < 200 && !yol; deneme++) {
        const r0 = rnd(0, n - 1), gez = new Set([`0,${r0}`]), p = [[0, r0]];
        const dfs = () => {
          const [x, y] = p[p.length - 1];
          if (x === n - 1 && p.length >= n + 2) return true;
          for (const [dx, dy] of karistir(YON)) {
            const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
            if (nx < 0 || ny < 0 || nx >= n || ny >= n || gez.has(k)) continue;
            gez.add(k); p.push([nx, ny]); if (dfs()) return true; p.pop(); gez.delete(k);
          }
          return false;
        };
        if (dfs() && p.length <= n * n - 2) yol = p;
      }
      const parca = Array.from({ length: n * n }, () => Math.random() < 0.5 ? 5 : 3);   // boş hücreler: düz (K-G) ya da köşe (K-D)
      yol.forEach(([x, y], i) => {
        const once = i === 0 ? [x - 1, y] : yol[i - 1], sonra = i === yol.length - 1 ? [x + 1, y] : yol[i + 1];
        const yonu = ([ax, ay]) => YON.find(([dx, dy]) => dx === ax - x && dy === ay - y)[2];
        parca[y * n + x] = yonu(once) | yonu(sonra);
      });
      for (let i = 0; i < parca.length; i++) for (let k = rnd(0, 3); k > 0; k--) parca[i] = dondur(parca[i]);
      const basY = yol[0][1], sonY = yol[yol.length - 1][1];
      // kaynaktan akış: hangi hücrelere su gidiyor, hedefe ulaştı mı?
      const akis = () => {
        const dolu = new Set(); let x = 0, y = basY, gel = 8;
        for (let adim = 0; adim <= n * n; adim++) {
          if (x < 0 || y < 0 || x >= n || y >= n) return { dolu, bitti: x === n && y === sonY };
          const m = parca[y * n + x]; if (!(m & gel) || dolu.has(y * n + x)) return { dolu, bitti: false };
          dolu.add(y * n + x);
          const v = YON.find(q => q[2] === (m & ~gel)); if (!v) return { dolu, bitti: false };
          x += v[0]; y += v[1]; gel = ters(v[2]);
        }
        return { dolu, bitti: false };
      };
      if (akis().bitti) { const [x1, y1] = yol[1]; parca[y1 * n + x1] = dondur(parca[y1 * n + x1]); }   // hazır çözülmüş gelmesin
      const cizgi = m => [[1, '50,50 50,0'], [2, '50,50 100,50'], [4, '50,50 50,100'], [8, '50,50 0,50']].filter(([b]) => m & b).map(([, p]) => `<polyline points="${p}"/>`).join('');
      el.innerHTML = `<p class="mYazi">${yazi}</p><div class="boruAlan" style="--zemin:${zemin};--renk:${renk};grid-template-rows:repeat(${n},1fr)">
        <div class="boruUc" style="grid-row:${basY + 1}">${bas}</div>
        <div class="boruIzgara" style="grid-row:1 / span ${n};grid-template-columns:repeat(${n},1fr)">${parca.map((_, i) => `<button data-i="${i}"><svg viewBox="0 0 100 100" class="${ince ? 'ince' : ''}"></svg></button>`).join('')}</div>
        <div class="boruUc son" style="grid-row:${sonY + 1}">${son}</div></div>`;
      const tuslar = [...el.querySelectorAll('[data-i]')];
      let bitmis = false;
      const ciz = () => {
        const a = akis();
        tuslar.forEach((t, i) => { t.querySelector('svg').innerHTML = cizgi(parca[i]); t.classList.toggle('dolu', a.dolu.has(i)); });
        el.querySelector('.boruUc.son').classList.toggle('dolu', a.bitti);
        if (a.bitti && !bitmis) { bitmis = true; tuslar.forEach(t => t.disabled = true); window.Ses?.dogru?.(); setTimeout(bitti, 700); }
      };
      tuslar.forEach((t, i) => { t.onclick = () => { if (bitmis) return; parca[i] = dondur(parca[i]); tik(); etkinlik(); ciz(); }; });
      ciz();
    },
    // 3x3 kaydırmalı yapboz: boşluğun yanındaki parçaya tıkla, kayar. Hedef: 1'den 8'e sıralı.
    kaydirmaca(el, bitti, { yazi, parcalar, renk = '#e8a040' }) {
      const hedef = [0, 1, 2, 3, 4, 5, 6, 7, -1];
      const d = hedef.slice(); let bos = 8, onceki = -1;
      const komsu = i => [i - 3, i + 3, i % 3 ? i - 1 : -1, i % 3 < 2 ? i + 1 : -1].filter(k => k >= 0 && k < 9);
      for (let k = 0; k < 14 || d.every((v, i) => v === hedef[i]); k++) {   // 14 rastgele kaydırma: en fazla 14 hamlede çözülür
        const sec = komsu(bos).filter(x => x !== onceki), j = sec[Math.floor(Math.random() * sec.length)];
        d[bos] = d[j]; d[j] = -1; onceki = bos; bos = j;
      }
      el.innerHTML = `<p class="mYazi">${yazi}</p><div class="kayAlan"><div class="kayIzgara" style="--renk:${renk}"></div>
        <div class="kayHedef"><small>Hedef</small><div>${hedef.map(v => `<i>${v < 0 ? '' : `<b>${v + 1}</b>${parcalar[v]}`}</i>`).join('')}</div></div></div><p class="mYazi kayHamle"></p>`;
      const izg = el.querySelector('.kayIzgara'); let hamle = 0, bitmis = false;
      const ciz = () => {
        izg.innerHTML = d.map((v, i) => v < 0 ? '<span class="kayBos"></span>' : `<button data-i="${i}" class="${v === hedef[i] ? 'yerinde' : ''}"><b>${v + 1}</b>${parcalar[v]}</button>`).join('');
        el.querySelector('.kayHamle').textContent = `Hamle: ${hamle}`;
        izg.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => {
          if (bitmis) return;
          const i = +b.dataset.i, bo = d.indexOf(-1);
          if (!komsu(bo).includes(i)) return hataSalla(b);
          d[bo] = d[i]; d[i] = -1; hamle++; tik(); etkinlik(); ciz();
          if (d.every((v, k) => v === hedef[k])) { bitmis = true; izg.classList.add('cozuldu'); window.Ses?.dogru?.(); setTimeout(bitti, 700); }
        }; });
      };
      ciz();
    },
    // Işık paneli: bastığın lamba ve dört komşusu değişir. Hepsini yak.
    isik(el, bitti, { yazi, n = 3, acik = '💡', kapali = '⚫', renk = '#ffe24a' }) {
      const d = Array(n * n).fill(true);
      const bas = i => { const x = i % n, y = Math.floor(i / n); [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < n && b < n) d[b * n + a] = !d[b * n + a]; }); };
      karistir([...Array(n * n).keys()]).slice(0, rnd(2, n === 3 ? 3 : 4)).forEach(bas);   // çözümden geriye bozulur: her zaman çözülebilir
      if (d.every(Boolean)) bas(0);
      el.innerHTML = `<p class="mYazi">${yazi}</p><div class="isikPano" style="grid-template-columns:repeat(${n},1fr);--renk:${renk}"></div><p class="mYazi isikIpucu">💡 Bastığın düğme ve sağı, solu, üstü, altı birlikte değişir.</p>`;
      const p = el.querySelector('.isikPano'); let bitmis = false;
      const ciz = () => {
        p.innerHTML = d.map((v, i) => `<button data-i="${i}" class="${v ? 'yan' : ''}">${v ? acik : kapali}</button>`).join('');
        p.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => {
          if (bitmis) return;
          bas(+b.dataset.i); tik(); etkinlik(); ciz();
          if (d.every(Boolean)) { bitmis = true; p.classList.add('cozuldu'); window.Ses?.dogru?.(); setTimeout(bitti, 700); }
        }; });
      };
      ciz();
    },
    // Şifreli kilit: rakamları çevir, "Dene"ye bas; her hane için 🟢 doğru, ⬆️ daha büyük, ⬇️ daha küçük.
    kilit(el, bitti, { yazi, hane = 3, em = '🔒', ad = 'Kilit' }) {
      const sifre = Array.from({ length: hane }, () => rnd(0, 9)), d = Array(hane).fill(0);
      el.innerHTML = `<p class="mYazi">${yazi}</p><div class="kilit"><div class="kilitBas">${em} ${kacis(ad)}</div>
        <div class="kilitCarklar">${d.map((_, i) => `<div class="cark"><button data-y="${i}">▲</button><b data-r="${i}">0</b><button data-a="${i}">▼</button><i data-p="${i}"></i></div>`).join('')}</div>
        <button class="onay kilitDene">🔑 Dene</button><div class="kilitGecmis"></div></div>`;
      const yaz = i => { el.querySelector(`[data-r="${i}"]`).textContent = d[i]; };
      el.querySelectorAll('[data-y]').forEach(b => { b.onclick = () => { const i = +b.dataset.y; d[i] = (d[i] + 1) % 10; yaz(i); tik(); etkinlik(); }; });
      el.querySelectorAll('[data-a]').forEach(b => { b.onclick = () => { const i = +b.dataset.a; d[i] = (d[i] + 9) % 10; yaz(i); tik(); etkinlik(); }; });
      const gecmis = el.querySelector('.kilitGecmis'); let bitmis = false;
      el.querySelector('.kilitDene').onclick = () => {
        if (bitmis) return;
        const isaret = d.map((v, i) => v === sifre[i] ? '🟢' : v < sifre[i] ? '⬆️' : '⬇️');
        d.forEach((_, i) => { el.querySelector(`[data-p="${i}"]`).textContent = isaret[i]; });
        gecmis.insertAdjacentHTML('afterbegin', `<div><b>${d.join(' ')}</b> → ${isaret.join(' ')}</div>`);
        etkinlik();
        if (d.every((v, i) => v === sifre[i])) { bitmis = true; el.querySelector('.kilit').classList.add('acildi'); el.querySelector('.kilitBas').textContent = '🔓 Açıldı!'; window.Ses?.dogru?.(); setTimeout(bitti, 700); }
        else hataSalla(el.querySelector('.kilitCarklar'));
      };
    },
  };

  // ---------------- Ortak içerik yardımcıları ----------------
  const RENK4 = [['#e84a3a'], ['#3a7ae8'], ['#f0c030'], ['#40b060']];
  const sayiSirala = (yazi, n = 6, a = 1, b = 99) => { const s = new Set(); while (s.size < n) s.add(rnd(a, b)); return { yazi, ogeler: [...s].sort((x, y) => x - y) }; };

  // ---------------- Görev listeleri ----------------
  const LISTE = {
    mekanik: [
      { ad: 'Motorun kablolarını bağla', em: '🔌', odul: 70, kur: (e, b) => M.eslestir(e, b, { yazi: 'Soldaki kabloya, sonra sağdaki aynı renk uca tıkla.', ciftler: RENK4, renkli: true }) },
      { ad: 'Aşırı ısınan parçaları bul', em: '🌡️', odul: 60, kur: (e, b) => { const P = karistir(['⚙️', '🔩', '🛞', '🔋', '💡', '🧯', '🪛', '⛽', '🔧']), boz = new Set(karistir([...Array(9).keys()]).slice(0, 2)); M.sec(e, b, { yazi: "Sıcaklığı <b>100 °C'nin üstünde</b> olan 2 parçayı bul.", ogeler: P.map((p, i) => ({ em: p, alt: (boz.has(i) ? rnd(104, 135) : rnd(42, 96)) + ' °C', dogru: boz.has(i) })) }); } },
      { ad: 'Cıvataları çapraz sırayla sık', em: '🔩', odul: 60, kur: (e, b) => M.sira(e, b, { yazi: "Cıvataları <b>1'den 6'ya</b> sırayla sık.", ogeler: [1, 2, 3, 4, 5, 6], daire: true, gosterim: (o) => o }) },
      { ad: 'Motor yağını seviyeye getir', em: '🛢️', odul: 50, kur: (e, b) => { const h = rnd(55, 85); M.kaydir(e, b, { yazi: `Yağ çubuğunda seviye tam <b>%${h}</b> olsun (±2).`, min: 0, max: 100, hedef: h, birim: '%', renk: '#c8901a' }); } },
      { ad: 'Lastik basıncını ayarla', em: '🛞', odul: 50, kur: (e, b) => { const h = rnd(28, 40); M.kaydir(e, b, { yazi: `Kamyonun lastik basıncını <b>${h} psi</b> yap (±1).`, min: 0, max: 60, hedef: h, tol: 1, birim: 'psi', renk: '#555' }); } },
      { ad: 'Doğru anahtarı seç', em: '🔧', odul: 60, kur: (e, b) => M.quiz(e, b, { banka: [
        ['M8 cıvata başı genelde kaç mm anahtarla sökülür?', ['13 mm', '8 mm', '22 mm', '30 mm'], 0],
        ['Bijon somununu sökmek için en uygun alet?', ['Bijon anahtarı', 'Tornavida', 'Pense', 'Çekiç'], 0],
        ['Yıldız uçlu vida için hangisi?', ['Yıldız tornavida', 'Düz tornavida', 'Alyan', 'Kerpeten'], 0],
        ['İç altıgen başlı cıvata hangi aletle sıkılır?', ['Alyan anahtarı', 'Kurbağacık', 'Pense', 'Keski'], 0],
        ['Cıvatayı belirli kuvvetle sıkmak için?', ['Tork anahtarı', 'Çekiç', 'Matkap', 'Eğe'], 0],
        ['Rulman çıkarmak için hangisi kullanılır?', ['Çektirme', 'Tornavida', 'Testere', 'Zımpara'], 0],
      ] }) },
      { ad: 'Şanzımanı sökme sırası', em: '🧰', odul: 70, kur: (e, b) => M.sira(e, b, { yazi: 'Parçaları <b>doğru sökme sırasıyla</b> tıkla.', ogeler: ['🔋 Aküyü ayır', '🛢️ Yağı boşalt', '🔌 Kabloları çıkar', '🔩 Cıvataları sök', '⚙️ Şanzımanı indir'] }) },
      { ad: 'Kayış gerginliğini ayarla', em: '➰', odul: 55, kur: (e, b) => { const h = rnd(8, 14); M.kaydir(e, b, { yazi: `V kayışında esneme <b>${h} mm</b> olsun (±1).`, min: 0, max: 25, hedef: h, tol: 1, birim: 'mm', renk: '#333' }); } },
      { ad: 'Yedek parça siparişi', em: '📦', odul: 65, kur: (e, b) => { const ad = sec1(['RULMAN', 'KAYIS', 'CONTA', 'FILTRE', 'BUJI']); M.yaz(e, b, { yazi: 'Sipariş formuna parça kodunu aynen yaz:', metin: `${ad}-${rnd(1000, 9999)}-${sec1(['A', 'B', 'X', 'K'])}`, kod: true }); } },
      { ad: 'Arıza lambalarını söndür', em: '🚨', odul: 75, kur: (e, b) => M.bekle(e, b, { yazi: 'Kırmızı yanan makineleri seç, sonra <b>Sıfırla</b>.', ogeler: k => ['Pres', 'Torna', 'Freze', 'Kaynak', 'Kompresör', 'Vinç', 'Konveyör', 'Pompa'][k], dugme: '🔁 Sıfırla' }) },
    ],
    makine: [
      { ad: 'Yük hesaplarını yap', em: '🧮', odul: 80, kur: (e, b) => M.hesap(e, b, { sorular: Array.from({ length: 3 }, () => { const t = rnd(0, 2); if (t === 0) { const a = rnd(12, 48), c = rnd(3, 9); return [`Kiriş yükü: ${a} kN × ${c} m = ?`, a * c]; } if (t === 1) { const a = rnd(120, 480), c = rnd(40, 160); return [`Toplam: ${a} + ${c} kg = ?`, a + c]; } const c = rnd(3, 9), s = rnd(8, 30); return [`${s * c} ton yük ${c} kolona eşit bölünürse, kolon başına = ?`, s]; }) }) },
      { ad: 'Çizimdeki ölçüyü ayarla', em: '📏', odul: 50, kur: (e, b) => { const h = rnd(60, 280); M.kaydir(e, b, { yazi: `Parçanın boyunu tam <b>${h} mm</b> yap (±2).`, hedef: h, birim: 'mm' }); } },
      { ad: 'Eksik parçaları seç', em: '🧩', odul: 60, kur: (e, b) => { const S = ['⚪', '🟥', '🔺', '⬛', '🔷', '⭐', '🟢', '🟨']; const ist = new Set(karistir(S).slice(0, 3)); M.sec(e, b, { yazi: `Teknik çizimde eksik olan parçaları seç: <span class="cizimMini">${[...ist].join(' ')}</span>`, ogeler: karistir(S).map(s => ({ em: s, dogru: ist.has(s) })), sutun: 4 }); } },
      { ad: 'Tork hesabı', em: '🔄', odul: 75, kur: (e, b) => M.hesap(e, b, { ipucu: 'Tork = Kuvvet × Kol', sorular: Array.from({ length: 3 }, () => { const f = rnd(5, 40) * 10, r = sec1([0.2, 0.25, 0.5, 1, 2]); return [`${f} N kuvvet, ${String(r).replace('.', ',')} m kol → kaç N·m?`, +(f * r).toFixed(2)]; }) }) },
      { ad: 'Dişli oranı hesapla', em: '⚙️', odul: 75, kur: (e, b) => M.hesap(e, b, { ipucu: 'Oran = büyük dişli / küçük dişli', sorular: Array.from({ length: 3 }, () => { const k = sec1([10, 12, 15, 20]), o = sec1([2, 3, 4, 5]); return [`Küçük dişli ${k} diş, büyük dişli ${k * o} diş. Oran kaç?`, o]; }) }) },
      { ad: 'Malzeme seçimi', em: '🧱', odul: 65, kur: (e, b) => M.quiz(e, b, { banka: [
        ['Hafif ve paslanmayan uçak gövdesi malzemesi?', ['Alüminyum', 'Dökme demir', 'Kurşun', 'Ahşap'], 0],
        ['Mutfak tezgâhı için paslanmaz malzeme?', ['Paslanmaz çelik', 'Bakır', 'Karton', 'Çinko'], 0],
        ['Elektriği en iyi ileten?', ['Bakır', 'Plastik', 'Cam', 'Kauçuk'], 0],
        ['Yüksek sıcaklıkta dayanıklı fırın astarı?', ['Seramik', 'PVC', 'Alüminyum folyo', 'Naylon'], 0],
        ['Çok sert, kesici takım malzemesi?', ['Karbür', 'Kalay', 'Kurşun', 'Bakır'], 0],
        ['Titreşimi sönümleyen takoz?', ['Kauçuk', 'Cam', 'Çelik', 'Granit'], 0],
      ] }) },
      { ad: 'Tolerans kontrolü', em: '🎯', odul: 55, kur: (e, b) => { const n = rnd(20, 60); const ol = Array.from({ length: 9 }, () => { const iyi = Math.random() < 0.6; return { v: iyi ? +(n + (Math.random() * 0.1 - 0.05)).toFixed(2) : +(n + (Math.random() < 0.5 ? -1 : 1) * (0.08 + Math.random() * 0.2)).toFixed(2), iyi }; }); if (!ol.some(o => !o.iyi)) ol[0] = { v: +(n + 0.2).toFixed(2), iyi: false }; M.sec(e, b, { yazi: `Ölçü <b>${n},00 ± 0,05 mm</b>. Tolerans <b>dışındaki</b> parçaları ayıkla.`, ogeler: ol.map(o => ({ em: '🔩', alt: String(o.v).replace('.', ',') + ' mm', dogru: !o.iyi })) }); } },
      { ad: 'Basınç birimleri', em: '🌀', odul: 60, kur: (e, b) => M.hesap(e, b, { ipucu: '1 bar = 100 kPa', sorular: Array.from({ length: 3 }, () => { const x = rnd(2, 12); return Math.random() < 0.5 ? [`${x} bar kaç kPa?`, x * 100] : [`${x * 100} kPa kaç bar?`, x]; }) }) },
      { ad: 'Montaj sırası', em: '🏗️', odul: 70, kur: (e, b) => M.sira(e, b, { yazi: 'Pompayı <b>doğru montaj sırasıyla</b> kur.', ogeler: ['🧱 Kaideyi yerleştir', '⚙️ Gövdeyi oturt', '🔩 Cıvataları tak', '🔗 Kaplini bağla', '💧 Suyu aç, test et'] }) },
      { ad: 'Isıl genleşme', em: '🔥', odul: 70, kur: (e, b) => M.quiz(e, b, { banka: [
        ['Isınan metal çubuk ne olur?', ['Uzar', 'Kısalır', 'Değişmez', 'Erir'], 0],
        ['Ray aralarında boşluk neden bırakılır?', ['Genleşme için', 'Süs için', 'Ucuz olsun diye', 'Ses için'], 0],
        ['Su kaç °C\'de kaynar (deniz seviyesi)?', ['100', '90', '120', '80'], 0],
        ['Isı iletimi en kötü olan?', ['Strafor', 'Bakır', 'Alüminyum', 'Demir'], 0],
        ['Termometrede birim?', ['°C', 'kg', 'N', 'Pa'], 0],
      ] }) },
    ],
    elektronik: [
      { ad: 'Devredeki lambaları yak', em: '💡', odul: 65, kur: (e, b) => M.anahtar(e, b, { yazi: 'Anahtarları aç/kapat: <b>sadece üstte yanan lambalar</b> yansın.', n: 6 }) },
      { ad: 'Ohm kanunu hesabı', em: '⚡', odul: 75, kur: (e, b) => M.hesap(e, b, { ipucu: 'V = I × R', sorular: Array.from({ length: 3 }, () => { const I = sec1([0.5, 1, 2, 3, 4]), R = sec1([10, 20, 47, 100, 220]), t = rnd(0, 2); if (t === 0) return [`I = ${String(I).replace('.', ',')} A, R = ${R} Ω → V = ? (volt)`, +(I * R).toFixed(2)]; if (t === 1) return [`V = ${I * R} V, R = ${R} Ω → I = ? (amper)`, I]; return [`V = ${I * R} V, I = ${String(I).replace('.', ',')} A → R = ? (ohm)`, R]; }) }) },
      { ad: 'Direnç renk kodu', em: '🌈', odul: 70, kur: (e, b) => M.quiz(e, b, { banka: [
        ['Kahverengi-Siyah-Kırmızı direnç kaç Ω?', ['1 kΩ', '10 Ω', '100 Ω', '10 kΩ'], 0],
        ['Kırmızı-Kırmızı-Kahverengi kaç Ω?', ['220 Ω', '22 Ω', '2,2 kΩ', '200 Ω'], 0],
        ['Sarı-Mor-Kırmızı kaç Ω?', ['4,7 kΩ', '470 Ω', '47 Ω', '47 kΩ'], 0],
        ['Kahverengi-Siyah-Turuncu kaç Ω?', ['10 kΩ', '1 kΩ', '100 kΩ', '100 Ω'], 0],
        ['Renk kodunda "Siyah" hangi sayı?', ['0', '1', '9', '5'], 0],
        ['Renk kodunda "Kırmızı" hangi sayı?', ['2', '1', '3', '7'], 0],
        ['Altın renkli son bant neyi gösterir?', ['%5 tolerans', '%50 tolerans', 'Gerilimi', 'Akımı'], 0],
      ] }) },
      { ad: 'Lehim noktalarını sırayla yap', em: '🔥', odul: 60, kur: (e, b) => M.sira(e, b, { yazi: "Lehim noktalarını <b>1'den 8'e</b> sırayla lehimle.", ogeler: [1, 2, 3, 4, 5, 6, 7, 8], daire: true, gosterim: o => o }) },
      { ad: 'Yanık bileşeni bul', em: '💥', odul: 60, kur: (e, b) => { const P = ['🔋', '💡', '📟', '🎛️', '🔌', '📡', '🧲', '🔊', '⏲️']; const boz = new Set(karistir([...Array(9).keys()]).slice(0, 2)); M.sec(e, b, { yazi: 'Devre kartında <b>0 V</b> ölçülen (yanmış) 2 bileşeni bul.', ogeler: P.map((p, i) => ({ em: p, alt: boz.has(i) ? '0 V' : (rnd(15, 120) / 10).toFixed(1).replace('.', ',') + ' V', dogru: boz.has(i) })) }); } },
      { ad: 'Osiloskop frekansını ayarla', em: '📈', odul: 55, kur: (e, b) => { const h = rnd(20, 180) * 10; M.kaydir(e, b, { yazi: `Sinyal üretecini tam <b>${h} Hz</b> yap (±10).`, min: 0, max: 2000, hedef: h, tol: 10, birim: 'Hz', renk: '#20c060' }); } },
      { ad: 'Mantık kapıları', em: '🔣', odul: 75, kur: (e, b) => M.quiz(e, b, { banka: [
        ['1 AND 0 = ?', ['0', '1'], 0], ['1 OR 0 = ?', ['1', '0'], 0], ['NOT 1 = ?', ['0', '1'], 0],
        ['1 XOR 1 = ?', ['0', '1'], 0], ['0 NOR 0 = ?', ['1', '0'], 0], ['1 NAND 1 = ?', ['0', '1'], 0],
        ['0 AND 0 = ?', ['0', '1'], 0], ['0 XOR 1 = ?', ['1', '0'], 0],
      ] }) },
      { ad: 'Bileşenleri ayaklarına eşle', em: '🦵', odul: 65, kur: (e, b) => M.eslestir(e, b, { yazi: 'Her bileşeni doğru ayak adıyla eşle.', ciftler: karistir([['LED', 'Anot / Katot'], ['Transistör', 'Beyz / Kolektör / Emiter'], ['Diyot', 'Anot / Katot (çizgi)'], ['Kondansatör', '+ / − (elektrolitik)'], ['MOSFET', 'Gate / Drain / Source']]).slice(0, 4).sort((x, y) => x[0] === 'Diyot' && y[0] === 'LED' ? 1 : 0) }) },
      { ad: 'Kondansatörleri ayıkla', em: '🔋', odul: 55, kur: (e, b) => { const esik = sec1([47, 100, 220]); const v = Array.from({ length: 9 }, () => sec1([1, 4.7, 10, 22, 47, 100, 220, 470, 1000])); if (!v.some(x => x > esik)) v[0] = 1000; M.sec(e, b, { yazi: `Kutudan <b>${esik} µF'tan büyük</b> olan kondansatörleri seç.`, ogeler: v.map(x => ({ em: '🫙', alt: String(x).replace('.', ',') + ' µF', dogru: x > esik })) }); } },
      { ad: 'Seri direnç toplamı', em: '➕', odul: 70, kur: (e, b) => M.hesap(e, b, { ipucu: 'Seri: R = R1 + R2 + R3', sorular: Array.from({ length: 3 }, () => { const r = [sec1([10, 22, 47]), sec1([100, 220, 330]), sec1([1, 2, 5]) * 100]; return [`${r.join(' Ω + ')} Ω = ? (ohm)`, r[0] + r[1] + r[2]]; }) }) },
    ],
    bilgisayar: [
      { ad: 'Koddaki hatayı bul', em: '🐞', odul: 75, kur: (e, b) => { const ornek = sec1([
        { s: ['function topla(a, b) {', '  let sonuc = a + b', '  return sonuc;', '}', 'console.log(topla(2, 3));'], h: 1 },
        { s: ['let sayilar = [1, 2, 3];', 'for (let i = 0; i <= sayilar.length; i++) {', '  console.log(sayilar[i]);', '}'], h: 1 },
        { s: ['if (yas >= 18) {', '  console.log("Reşit");', '} else {', '  console.log("Reşit değil")', '}'], h: 3 },
        { s: ['def kare(x):', '    return x * x', 'print(kare("5"))'], h: 2 },
        { s: ['let isim = "Ali";', 'cosnole.log("Merhaba " + isim);', 'let yas = 30;'], h: 1 },
        { s: ['const pi = 3.14;', 'pi = 3.1416;', 'console.log(pi);'], h: 1 },
      ]); M.satir(e, b, { yazi: 'Bu kod çalışmıyor. <b>Hatalı satıra</b> tıkla.', satirlar: ornek.s, hatali: ornek.h }); } },
      { ad: 'İkilik sayıyı çevir', em: '0️⃣', odul: 70, kur: (e, b) => M.hesap(e, b, { ipucu: 'İkilik → onluk', sorular: Array.from({ length: 3 }, () => { const n = rnd(3, 31); return [`${n.toString(2)} (ikilik) = ? (onluk)`, n]; }) }) },
      { ad: 'Diziyi sırala', em: '📊', odul: 60, kur: (e, b) => M.sira(e, b, sayiSirala('Sayıları <b>küçükten büyüğe</b> sırayla tıkla (sıralama algoritmasısın 😄).', 7)) },
      { ad: 'Kod satırını yaz', em: '⌨️', odul: 70, kur: (e, b) => M.yaz(e, b, { yazi: 'Bu satırı editöre <b>aynen</b> yaz:', metin: sec1(['let maas = 1000;', 'console.log("Merhaba Patron");', 'if (x > 5) return true;', 'const kahve = [];', 'print("Mesai bitti")', 'git commit -m "duzeltme"']), kod: true }) },
      { ad: 'Başarısız testleri yeniden çalıştır', em: '🧪', odul: 80, kur: (e, b) => M.bekle(e, b, { yazi: 'Kırmızı (başarısız) testleri seç, sonra <b>Yeniden çalıştır</b>.', ogeler: k => ['giris', 'kayit', 'sepet', 'odeme', 'profil', 'arama', 'mesaj', 'cikis'][k] + '.test', dugme: '▶️ Yeniden çalıştır' }) },
      { ad: 'Yazılım soruları', em: '💡', odul: 65, kur: (e, b) => M.quiz(e, b, { banka: [
        ['Veritabanından veri okuyan SQL komutu?', ['SELECT', 'DELETE', 'DROP', 'PRINT'], 0],
        ['Git\'te değişiklikleri kaydetmek için?', ['git commit', 'git sil', 'git kapat', 'git uyu'], 0],
        ['HTML neyin kısaltması?', ['HyperText Markup Language', 'Hızlı Teknoloji Makine Dili', 'High Tech Modern Language', 'Home Tool Markup Language'], 0],
        ['Sonsuz döngüye ne sebep olur?', ['Hiç sağlanmayan bitiş koşulu', 'Çok yorum satırı', 'Kısa değişken adı', 'Boşluk karakteri'], 0],
        ['1 bayt kaç bittir?', ['8', '4', '16', '10'], 0],
        ['Python\'da ekrana yazdırma?', ['print()', 'echo()', 'yaz()', 'cout'], 0],
        ['İkili aramanın şartı nedir?', ['Dizi sıralı olmalı', 'Dizi boş olmalı', 'Sadece metin olmalı', 'Hiçbiri'], 0],
      ] }) },
      { ad: 'Değişkenleri türleriyle eşle', em: '🏷️', odul: 65, kur: (e, b) => M.eslestir(e, b, { yazi: 'Her değeri doğru veri türüyle eşle.', ciftler: [['42', 'tam sayı (int)'], ['"Patron"', 'metin (string)'], ['true', 'mantıksal (bool)'], ['3.14', 'ondalık (float)']] }) },
      { ad: 'Algoritma adımları', em: '🧭', odul: 70, kur: (e, b) => M.sira(e, b, { yazi: 'Bir hatayı düzeltmenin adımlarını <b>doğru sırayla</b> tıkla.', ogeler: ['🐞 Hatayı tekrar et', '🔍 Kaynağını bul', '✏️ Kodu düzelt', '🧪 Testleri çalıştır', '🚀 Yayına al'] }) },
      { ad: 'Onaltılık renk kodu', em: '🎨', odul: 60, kur: (e, b) => M.quiz(e, b, { banka: [
        ['#FF0000 hangi renk?', ['Kırmızı', 'Yeşil', 'Mavi', 'Siyah'], 0], ['#00FF00 hangi renk?', ['Yeşil', 'Kırmızı', 'Mavi', 'Beyaz'], 0],
        ['#0000FF hangi renk?', ['Mavi', 'Sarı', 'Kırmızı', 'Mor'], 0], ['#FFFFFF hangi renk?', ['Beyaz', 'Siyah', 'Gri', 'Sarı'], 0],
        ['#000000 hangi renk?', ['Siyah', 'Beyaz', 'Mavi', 'Kırmızı'], 0], ['FF onluk sistemde kaç?', ['255', '100', '16', '99'], 0],
      ] }) },
      { ad: 'Kod incelemesi onayı', em: '✅', odul: 55, kur: (e, b) => { const iyi = new Set(karistir([...Array(8).keys()]).slice(0, 3)); M.sec(e, b, { yazi: 'Testleri <b>geçen</b> (✔) 3 değişikliği onayla.', ogeler: Array.from({ length: 8 }, (_, i) => ({ em: iyi.has(i) ? '✔️' : '❌', alt: `PR #${rnd(100, 999)}`, dogru: iyi.has(i) })), sutun: 4 }); } },
    ],
    it: [
      { ad: 'Ağ kablolarını porta tak', em: '🌐', odul: 60, kur: (e, b) => M.talep(e, b, { ogeler: Array.from({ length: 12 }, (_, k) => String(k + 1)), istekler: karistir([...Array(12).keys()]).slice(0, 3), kalip: o => `Muhasebe bilgisayarını PORT ${o}'e tak` }) },
      { ad: 'Çöken sunucuları başlat', em: '🖥️', odul: 80, kur: (e, b) => M.bekle(e, b, { yazi: 'Kırmızı ışığı yanan sunucuları seç, sonra <b>Yeniden başlat</b>.', ogeler: k => `SRV-0${k + 1}`, dugme: '🔄 Yeniden başlat' }) },
      { ad: 'Şifre sıfırlama talebi', em: '🔑', odul: 70, kur: (e, b) => { const k = sec1(['Kedi', 'Simit', 'Lahmacun', 'Patron', 'Kahve', 'Ayran', 'Pide', 'Martı']); M.yaz(e, b, { yazi: 'Ahmet Bey şifresini unutmuş 🙄 Yeni şifreyi aynen yaz:', metin: `${k}-${rnd(100, 999)}${sec1(['!', '?', '#', '*'])}` }); } },
      { ad: 'Virüslü dosyaları sil', em: '🦠', odul: 65, kur: (e, b) => { const temiz = ['rapor.docx', 'maas.xlsx', 'foto.jpg', 'sunum.pptx', 'notlar.txt', 'logo.png', 'fatura.pdf']; const virus = ['bedava_para.exe', 'patron_maasi.scr', 'ODUL_KAZAN.bat', 'kedi_video.exe.vbs']; const v = karistir(virus).slice(0, 3); M.sec(e, b, { yazi: 'Şüpheli (virüslü) <b>3 dosyayı</b> seç ve sil.', ogeler: karistir([...karistir(temiz).slice(0, 6).map(f => ({ em: '📄', alt: f })), ...v.map(f => ({ em: '📄', alt: f, dogru: true }))]) }); } },
      { ad: 'Yazıcı kağıt sıkışması', em: '🖨️', odul: 55, kur: (e, b) => M.sira(e, b, { yazi: 'Kağıt sıkışmasını <b>doğru sırayla</b> çöz.', ogeler: ['⏻ Yazıcıyı kapat', '📂 Kapağı aç', '📄 Kağıdı çek', '📂 Kapağı kapat', '⏻ Yazıcıyı aç'] }) },
      { ad: 'IP adresi tanımla', em: '🔢', odul: 65, kur: (e, b) => M.yaz(e, b, { yazi: 'Yeni bilgisayara bu IP adresini ver:', metin: `192.168.${rnd(0, 9)}.${rnd(2, 254)}`, kod: true }) },
      { ad: 'Cihazları bağla', em: '🔗', odul: 60, kur: (e, b) => M.eslestir(e, b, { yazi: 'Her cihazı doğru kabloyla eşle.', ciftler: [['🖥️ Monitör', 'HDMI'], ['🌐 Modem', 'Ethernet (RJ45)'], ['🖱️ Fare', 'USB'], ['🔌 Bilgisayar', 'Güç kablosu']] }) },
      { ad: 'Diski temizle', em: '🧹', odul: 55, kur: (e, b) => { const d = Array.from({ length: 9 }, () => sec1([0.2, 0.5, 1, 3, 8, 12, 25, 40])); if (!d.some(x => x >= 10)) d[0] = 25; M.sec(e, b, { yazi: '<b>10 GB ve üstü</b> gereksiz dosyaları sil.', ogeler: d.map((x, i) => ({ em: sec1(['🎞️', '📦', '🗂️']), alt: `yedek_${i + 1} · ${String(x).replace('.', ',')} GB`, dogru: x >= 10 })) }); } },
      { ad: 'Yardım masası soruları', em: '☎️', odul: 65, kur: (e, b) => M.quiz(e, b, { banka: [
        ['Bilgisayar dondu. İlk ne denenir?', ['Yeniden başlatmak', 'Camdan atmak', 'Su dökmek', 'Patrona söylemek'], 0],
        ['İnternet yok. Önce neye bakılır?', ['Modem ışıkları ve kablo', 'Fare pili', 'Klavye rengi', 'Ekran parlaklığı'], 0],
        ['Güçlü şifre hangisi?', ['K3d!-Sim1t#29', '123456', 'sifre', 'patron'], 0],
        ['Şüpheli e-postadaki ek ne yapılır?', ['Açılmaz, bildirilir', 'Hemen açılır', 'Herkese iletilir', 'Yazdırılır'], 0],
        ['Yedek almanın amacı nedir?', ['Veri kaybını önlemek', 'Hızlandırmak', 'Ekranı büyütmek', 'Sesi açmak'], 0],
        ['Wi-Fi şifresi nerede paylaşılmaz?', ['Herkese açık sosyal medyada', 'Yetkili kişiyle', 'Kilitli belgede', 'Yöneticiyle'], 0],
      ] }) },
      { ad: 'Kullanıcı hesabı aç', em: '👤', odul: 60, kur: (e, b) => { const ad = sec1(['ayse', 'mehmet', 'zeynep', 'can', 'elif', 'burak']), soy = sec1(['yilmaz', 'kaya', 'demir', 'sahin', 'celik']); M.yaz(e, b, { yazi: 'Yeni çalışanın e-posta hesabını aynen yaz:', metin: `${ad}.${soy}@sirket.com`, kod: true }); } },
    ],
    satis: [
      { ad: 'Ahır fanı teklifi hazırla', em: '🌀', odul: 85, kur: (e, b) => { const adet = sec1([4, 6, 8, 10, 12]), fiyat = sec1([4500, 6000, 7500, 9000]), ara = adet * fiyat; M.hesap(e, b, { ipucu: 'KDV %20', sorular: [[`${adet} adet ahır fanı × ${tl(fiyat)} ₺ = ? (₺)`, ara], [`Ara toplam ${tl(ara)} ₺ + %20 KDV = ? (₺)`, ara * 1.2]] }); } },
      { ad: 'Sütölçer teklifi hazırla', em: '🥛', odul: 85, kur: (e, b) => { const adet = sec1([8, 12, 16, 20, 24]), fiyat = sec1([3000, 3500, 4000, 5000]), kur2 = sec1([5000, 7500, 10000]), ara = adet * fiyat; M.hesap(e, b, { sorular: [[`${adet} sağım ünitesine sütölçer × ${tl(fiyat)} ₺ = ? (₺)`, ara], [`Cihazlar ${tl(ara)} ₺ + kurulum ${tl(kur2)} ₺ = ? (₺)`, ara + kur2]] }); } },
      { ad: 'Hayvan küpesi teklifi hazırla', em: '🏷️', odul: 80, kur: (e, b) => { const adet = sec1([100, 200, 250, 400, 500]), fiyat = sec1([10, 12, 15, 20]), ara = adet * fiyat; M.hesap(e, b, { ipucu: 'Büyük siparişe %10 indirim', sorular: [[`${adet} adet akıllı küpe × ${fiyat} ₺ = ? (₺)`, ara], [`${tl(ara)} ₺ tutara %10 indirim yapınca = ? (₺)`, ara * 0.9]] }); } },
      { ad: 'Müşteri e-postalarını yanıtla', em: '📧', odul: 70, kur: (e, b) => M.quiz(e, b, { banka: [
        ['Müşteri: "Sütölçer fiyatınız çok yüksek." En iyi cevap?', ['Sütteki kazancı ve garantiyi anlatıp ödeme seçenekleri sunmak', '"O zaman almayın" demek', 'Cevap vermemek', 'Rakibi kötülemek'], 0],
        ['Müşteri teklifi 3 gündür cevaplamadı. Ne yaparsın?', ['Kibar bir takip e-postası atarım', 'Teklifi iptal ederim', 'Her saat ararım', 'Fiyatı ikiye katlarım'], 0],
        ['Müşteri fanın teslim tarihini soruyor, bilmiyorsun. Ne yazarsın?', ['"Hemen kontrol edip bugün dönüyorum"', '"Bilmiyorum"', '"Yarın gelir" diye uydururum', 'Hiç yazmam'], 0],
        ['E-postanın konu satırı nasıl olmalı?', ['Kısa ve net: "Küpe Teklifi - Yıldız Çiftliği"', '"merhaba"', 'Boş', '"ACİL!!!!!!"'], 0],
        ['Kızgın müşteriye ilk ne yazılır?', ['Yaşadığı sorun için özür ve çözüm sözü', 'Onun hatası olduğu', 'Şaka', 'Fatura'], 0],
        ['Teklif e-postasına ne eklenir?', ['PDF teklif ve geçerlilik tarihi', 'Patronun tatil fotoğrafı', 'Hiçbir şey', 'Rakip fiyat listesi'], 0],
      ] }) },
      { ad: 'Müşteriyle toplantı ayarla', em: '📅', odul: 65, kur: (e, b) => { const gunler = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum'], saatler = ['09:00', '11:00', '14:00', '16:00']; const hedefG = sec1(gunler), hedefS = sec1(saatler); const slotlar = karistir(gunler.flatMap(g => saatler.map(s => [g, s]))).slice(0, 8); if (!slotlar.some(([g, s]) => g === hedefG && s === hedefS)) slotlar[0] = [hedefG, hedefS]; M.sec(e, b, { yazi: `Müşteri <b>${hedefG} ${hedefS}</b> saatinde müsait. Takvimden o saati seç.`, ogeler: karistir(slotlar).map(([g, s]) => ({ em: '🗓️', alt: `${g} ${s}`, dogru: g === hedefG && s === hedefS })), sutun: 4 }); } },
      { ad: 'İhtiyaca uygun ürünü öner', em: '🤝', odul: 70, kur: (e, b) => M.eslestir(e, b, { yazi: 'Her müşterinin isteğini doğru ürünle eşle.', ciftler: [['"Ahırımız yazın çok sıcak"', '🌀 Ahır fanı'], ['"Her ineğin sütünü ölçelim"', '🥛 Sütölçer'], ['"Hayvanları tek tek takip edelim"', '🏷️ Akıllı küpe'], ['"Yemleme kendiliğinden olsun"', '🤖 Yem robotu']] }) },
      { ad: 'Teklif e-postası gönder', em: '📨', odul: 65, kur: (e, b) => { const ciftlik = sec1(['Yıldız', 'Bereket', 'Akdağ', 'Gökçe', 'Kardelen']), urun = sec1(['Sütölçer', 'Fan', 'Küpe']); M.yaz(e, b, { yazi: 'E-postanın konu satırını aynen yaz:', metin: `${urun} Teklifi - ${ciftlik} Çiftliği` }); } },
      { ad: 'Satış adımları', em: '🪜', odul: 60, kur: (e, b) => M.sira(e, b, { yazi: 'Bir satışı <b>doğru sırayla</b> yap.', ogeler: ['📞 Müşteriyi ara', '👂 İhtiyacını dinle', '🖥️ Ürünü tanıt (demo)', '📄 Teklif gönder', '✍️ Sözleşmeyi imzala'] }) },
      { ad: 'Sıcak müşterileri seç', em: '🔥', odul: 60, kur: (e, b) => { const adlar = karistir(['Yıldız Çiftliği', 'Bereket Süt', 'Akdağ Hayvancılık', 'Gökçe Tarım', 'Kardelen Çiftlik', 'Ova Besi', 'Pınar Ahır', 'Toros Süt', 'Yeşilvadi']); const puan = adlar.map(() => rnd(10, 99)); if (!puan.some(p => p >= 70)) puan[0] = 85; M.sec(e, b, { yazi: 'Satın alma ihtimali <b>%70 ve üstü</b> olan müşterileri seç.', ogeler: adlar.map((a, i) => ({ em: puan[i] >= 70 ? '🙂' : '😐', alt: `${a} · %${puan[i]}`, dogru: puan[i] >= 70 })) }); } },
      { ad: 'Fuarda kartvizit topla', em: '🪪', odul: 55, kur: (e, b) => { const adlar = ['Yıldız', 'Bereket', 'Akdağ', 'Gökçe', 'Kardelen', 'Ova', 'Pınar', 'Toros', 'Yeşilvadi', 'Çamlık', 'Ilgaz', 'Meriç']; M.talep(e, b, { ogeler: adlar, istekler: karistir([...adlar.keys()]).slice(0, 3), kalip: o => `${o} Çiftliği'nin kartvizitini bul` }); } },
    ],
    muhasebe: [
      { ad: 'Fatura toplamını hesapla', em: '🧾', odul: 70, kur: (e, b) => M.hesap(e, b, { sorular: Array.from({ length: 3 }, () => { const k = Array.from({ length: 3 }, () => rnd(2, 40) * 50); return [`Fatura kalemleri: ${k.map(tl).join(' + ')} ₺ = ? (₺)`, k[0] + k[1] + k[2]]; }) }) },
      { ad: 'KDV hesapla', em: '💯', odul: 70, kur: (e, b) => M.hesap(e, b, { ipucu: 'KDV %20', sorular: Array.from({ length: 3 }, () => { const n = rnd(2, 60) * 100; return Math.random() < 0.5 ? [`${tl(n)} ₺ tutarın %20 KDV'si = ? (₺)`, n * 0.2] : [`${tl(n)} ₺ + %20 KDV = ? (₺)`, n * 1.2]; }) }) },
      { ad: 'Bordro hazırla', em: '💵', odul: 75, kur: (e, b) => M.hesap(e, b, { ipucu: 'Net = Brüt − Kesintiler', sorular: Array.from({ length: 3 }, () => { const brut = rnd(30, 90) * 1000, sgk = rnd(30, 120) * 50, vergi = rnd(20, 100) * 50; return [`Brüt ${tl(brut)} ₺ − SGK ${tl(sgk)} ₺ − Vergi ${tl(vergi)} ₺ = Net ? (₺)`, brut - sgk - vergi]; }) }) },
      { ad: 'Giderleri sınıflandır', em: '🗂️', odul: 65, kur: (e, b) => M.eslestir(e, b, { yazi: 'Her gideri doğru hesap grubuyla eşle.', ciftler: [['⚡ Elektrik faturası', 'Genel gider'], ['🖊️ Kırtasiye', 'Ofis malzemesi'], ['👥 Personel maaşı', 'Personel gideri'], ['🥙 Metin Usta Kebap', 'Temsil / yemek gideri']] }) },
      { ad: 'Hatalı faturaları bul', em: '🔍', odul: 75, kur: (e, b) => { const f = Array.from({ length: 6 }, (_, i) => { const ara = rnd(5, 50) * 100, kdv = ara * 0.2; return { no: 1040 + i, ara, kdv, top: ara + kdv }; }); karistir([...f.keys()]).slice(0, 2).forEach(i => { f[i].top += sec1([100, 200, -100, 500]); f[i].yanlis = true; }); M.sec(e, b, { yazi: 'Ara toplam + KDV, toplamı <b>tutmayan</b> 2 faturayı bul.', ogeler: f.map(x => ({ em: '🧾', alt: `#${x.no}: ${tl(x.ara)} + ${tl(x.kdv)} = ${tl(x.top)}`, dogru: !!x.yanlis })), sutun: 2 }); } },
      { ad: 'Ödemeleri vade sırasına koy', em: '📆', odul: 60, kur: (e, b) => { const isler = karistir(['Kira', 'Elektrik', 'SGK primi', 'Vergi', 'Tedarikçi', 'İnternet', 'Su']).slice(0, 5); const gunler = karistir([...Array(28).keys()].map(x => x + 1)).slice(0, 5).sort((x, y) => x - y); M.sira(e, b, { yazi: 'Ödemeleri <b>vade tarihine göre</b> (en erken önce) öde.', ogeler: isler.map((s, i) => `${String(gunler[i]).padStart(2, '0')}.12 · ${s}`) }); } },
      { ad: 'Tahsilatları işaretle', em: '🏦', odul: 55, kur: (e, b) => { const k = Array.from({ length: 9 }, () => ({ gelen: Math.random() < 0.45, t: rnd(5, 90) * 100 })); if (!k.some(x => x.gelen)) k[0].gelen = true; M.sec(e, b, { yazi: 'Banka ekstresinde müşterilerden <b>gelen</b> (+) paraları seç.', ogeler: k.map(x => ({ em: x.gelen ? '⬇️' : '⬆️', alt: `${x.gelen ? '+' : '−'}${tl(x.t)} ₺`, dogru: x.gelen })) }); } },
      { ad: 'Tedarikçi IBAN\'ını gir', em: '🏧', odul: 65, kur: (e, b) => { const d = () => String(rnd(0, 9999)).padStart(4, '0'); M.yaz(e, b, { yazi: 'Ödeme için IBAN\'ı aynen yaz (boşluklarla birlikte):', metin: `TR${rnd(10, 99)} ${d()} ${d()} ${d()} ${d()} ${d()} ${String(rnd(0, 99)).padStart(2, '0')}`, kod: true }); } },
      { ad: 'Kasa sayımı', em: '💰', odul: 60, kur: (e, b) => M.hesap(e, b, { sorular: Array.from({ length: 2 }, () => { const a = rnd(1, 9), c = rnd(1, 12), d = rnd(1, 15); return [`Kasada ${a} × 200 ₺, ${c} × 100 ₺, ${d} × 50 ₺ var. Toplam = ? (₺)`, a * 200 + c * 100 + d * 50]; }) }) },
      { ad: 'Muhasebe soruları', em: '📚', odul: 65, kur: (e, b) => M.quiz(e, b, { banka: [
        ['Türkiye\'de genel KDV oranı yüzde kaç?', ['20', '8', '1', '50'], 0],
        ['Malın teslim edildiğini gösteren belge?', ['İrsaliye', 'Bordro', 'Bilanço', 'Kartvizit'], 0],
        ['Şirketin varlık ve borçlarını gösteren tablo?', ['Bilanço', 'Menü', 'Takvim', 'Fatura'], 0],
        ['Kasaya para girerse kasa hesabı ne olur?', ['Borçlanır (artar)', 'Alacaklanır', 'Kapanır', 'Değişmez'], 0],
        ['Çalışanın maaş dökümüne ne denir?', ['Bordro', 'İrsaliye', 'Çek', 'Senet'], 0],
        ['Gider fişi neden saklanır?', ['Vergi ve denetim için', 'Süs için', 'Kağıt biriksin diye', 'Gerek yok'], 0],
      ] }) },
    ],
  };

  // ---------------- Ek görevler (her mesleğe 5 tane daha) ----------------
  const EK = {
    mekanik: [
      { ad: 'Fren balatalarını kontrol et', em: '🛑', odul: 60, kur: (e, b) => { const v = Array.from({ length: 9 }, () => sec1([1.5, 2, 2.5, 4, 5, 6, 7, 8])); if (!v.some(x => x < 3)) v[0] = 2; M.sec(e, b, { yazi: 'Kalınlığı <b>3 mm\'nin altına</b> düşmüş balataları seç (değişecek).', ogeler: v.map(x => ({ em: '🟫', alt: String(x).replace('.', ',') + ' mm', dogru: x < 3 })) }); } },
      { ad: 'Zayıf aküleri bul', em: '🔋', odul: 55, kur: (e, b) => { const v = Array.from({ length: 9 }, () => sec1([11.6, 11.9, 12.1, 12.4, 12.6, 12.7, 12.8])); if (!v.some(x => x < 12.4)) v[0] = 11.9; M.sec(e, b, { yazi: 'Voltajı <b>12,4 V\'un altında</b> olan zayıf aküleri seç.', ogeler: v.map(x => ({ em: '🔋', alt: String(x).replace('.', ',') + ' V', dogru: x < 12.4 })) }); } },
      { ad: 'Yağ filtresi değişimi', em: '🛢️', odul: 60, kur: (e, b) => M.sira(e, b, { yazi: 'Yağ ve filtre değişimini <b>doğru sırayla</b> yap.', ogeler: ['🔥 Motoru biraz ısıt', '🔩 Karter tapasını aç', '🛢️ Eski yağı boşalt', '🔧 Filtreyi değiştir', '🫗 Yeni yağı doldur'] }) },
      { ad: 'Hidrolik basıncı ayarla', em: '💧', odul: 55, kur: (e, b) => { const h = rnd(80, 180); M.kaydir(e, b, { yazi: `Hidrolik presin basıncını <b>${h} bar</b> yap (±2).`, min: 0, max: 250, hedef: h, birim: 'bar', renk: '#2a7ae8' }); } },
      { ad: 'Parçaya uygun aleti eşle', em: '🧰', odul: 60, kur: (e, b) => M.eslestir(e, b, { yazi: 'Her parçayı sökmek için doğru aletle eşle.', ciftler: [['🛞 Bijon somunu', 'Bijon anahtarı'], ['⚡ Buji', 'Buji anahtarı'], ['🛢️ Yağ filtresi', 'Filtre anahtarı'], ['⚙️ Rulman', 'Çektirme']] }) },
    ],
    makine: [
      { ad: 'Konveyör hız hesabı', em: '🏃', odul: 70, kur: (e, b) => M.hesap(e, b, { ipucu: 'Hız = Yol / Zaman', sorular: Array.from({ length: 3 }, () => { const v = rnd(2, 12), t = rnd(2, 10); return [`${v * t} m yol ${t} saniyede alınırsa hız = ? (m/s)`, v]; }) }) },
      { ad: 'Motor gücü hesabı', em: '⚡', odul: 75, kur: (e, b) => M.hesap(e, b, { ipucu: 'Güç = Kuvvet × Hız', sorular: Array.from({ length: 3 }, () => { const f = rnd(2, 30) * 100, v = rnd(1, 5); return [`${tl(f)} N kuvvet, ${v} m/s hız → güç = ? (W)`, f * v]; }) }) },
      { ad: 'Kaynak işlemi sırası', em: '🔥', odul: 60, kur: (e, b) => M.sira(e, b, { yazi: 'Kaynak işini <b>güvenli sırayla</b> yap.', ogeler: ['🥽 Maske ve eldiven tak', '🧽 Yüzeyi temizle', '📐 Parçaları hizala', '🔥 Kaynağı yap', '❄️ Soğumasını bekle'] }) },
      { ad: 'Birim dönüşümü', em: '📐', odul: 60, kur: (e, b) => M.hesap(e, b, { sorular: Array.from({ length: 3 }, () => { const t = rnd(0, 2), n = rnd(2, 90); return t === 0 ? [`${n} cm kaç mm?`, n * 10] : t === 1 ? [`${n * 1000} mm kaç m?`, n] : [`${n} m kaç cm?`, n * 100]; }) }) },
      { ad: 'Doğru rulmanı seç', em: '⚙️', odul: 65, kur: (e, b) => M.quiz(e, b, { banka: [
        ['Hem eksenel hem radyal yük taşıyan rulman?', ['Konik makaralı rulman', 'Plastik burç', 'Lastik takoz', 'Yay'], 0],
        ['Rulmanın ömrünü en çok ne kısaltır?', ['Yağsız ve kirli çalışma', 'Boyamak', 'Etiket yapıştırmak', 'Az kullanmak'], 0],
        ['Yüksek devirli küçük motor için?', ['Sabit bilyalı rulman', 'Kaymalı yatak (kurşun)', 'Halat', 'Zincir'], 0],
        ['Rulman takarken nereye vurulur?', ['Sıkı geçen bileziğe, takma aparatıyla', 'Bilyelere', 'Kafesine', 'Hiçbir yere bakmadan'], 0],
        ['6205 kodundaki "05" neyi gösterir?', ['Mil çapını (25 mm)', 'Rengi', 'Fiyatı', 'Ağırlığı'], 0],
      ] }) },
    ],
    elektronik: [
      { ad: 'Paralel direnç hesabı', em: '🔀', odul: 75, kur: (e, b) => M.hesap(e, b, { ipucu: 'İki eşit direnç paralel: R / 2', sorular: Array.from({ length: 3 }, () => { const r = sec1([10, 20, 44, 100, 220, 470, 1000]); return [`${r} Ω ile ${r} Ω paralel bağlanırsa = ? (ohm)`, r / 2]; }) }) },
      { ad: 'Güç tüketimi hesabı', em: '🔌', odul: 70, kur: (e, b) => M.hesap(e, b, { ipucu: 'P = V × I', sorular: Array.from({ length: 3 }, () => { const v = sec1([5, 12, 24, 220]), i = sec1([0.5, 1, 2, 3]); return [`${v} V gerilim, ${String(i).replace('.', ',')} A akım → güç = ? (W)`, v * i]; }) }) },
      { ad: 'Doğru sigortayı seç', em: '🧯', odul: 60, kur: (e, b) => M.quiz(e, b, { banka: [
        ['Normalde 2 A çeken cihaza hangi sigorta?', ['2,5 A', '0,5 A', '20 A', 'Sigortasız'], 0],
        ['Sigorta attıysa ilk ne yapılır?', ['Sebebi (kısa devre) aranır', 'Tel sarılır', 'Daha büyüğü takılır', 'Hiçbir şey'], 0],
        ['Sigorta devreye nasıl bağlanır?', ['Seri', 'Paralel', 'Bağlanmaz', 'Toprağa'], 0],
        ['Kısa devre ne demek?', ['Akımın dirençsiz yoldan geçmesi', 'Kablo kısalığı', 'Elektrik kesintisi', 'Pil bitmesi'], 0],
        ['Kaçak akım rölesi neyi korur?', ['İnsanı elektrik çarpmasından', 'Lambayı', 'Faturayı', 'Kabloyu boyadan'], 0],
      ] }) },
      { ad: 'Kablo renklerini eşle', em: '🌈', odul: 60, kur: (e, b) => M.eslestir(e, b, { yazi: 'Her kablo rengini görevine eşle.', ciftler: [['🟤 Kahverengi', 'Faz'], ['🔵 Mavi', 'Nötr'], ['🟢🟡 Sarı-yeşil', 'Toprak'], ['🔴 Kırmızı (DC)', 'Artı (+)']] }) },
      { ad: 'Havya sıcaklığını ayarla', em: '🌡️', odul: 50, kur: (e, b) => { const h = sec1([300, 320, 340, 350, 370]); M.kaydir(e, b, { yazi: `Lehim istasyonunu <b>${h} °C</b> yap (±5).`, min: 150, max: 450, hedef: h, tol: 5, birim: '°C', renk: '#e84a3a' }); } },
    ],
    bilgisayar: [
      { ad: 'Döngünün çıktısını bil', em: '🔁', odul: 65, kur: (e, b) => M.quiz(e, b, { banka: [
        ['for (i = 0; i < 3; i++) yaz(i) → ekranda ne çıkar?', ['0 1 2', '1 2 3', '0 1 2 3', '3'], 0],
        ['x = 5; x = x + 2; yaz(x) → ?', ['7', '5', '52', '2'], 0],
        ['"Ali" + "Can" → ?', ['"AliCan"', '"Ali Can"', 'Hata', '0'], 0],
        ['10 % 3 (mod) → ?', ['1', '3', '0', '3,33'], 0],
        ['[4, 8, 15][1] → ?', ['8', '4', '15', 'Hata'], 0],
        ['true && false → ?', ['false', 'true', '1', 'Hata'], 0],
      ] }) },
      { ad: 'Onaltılık sayıyı çevir', em: '🔢', odul: 70, kur: (e, b) => M.hesap(e, b, { ipucu: 'A=10 … F=15, 0x10 = 16', sorular: Array.from({ length: 3 }, () => { const n = rnd(10, 255); return [`0x${n.toString(16).toUpperCase()} (onaltılık) = ? (onluk)`, n]; }) }) },
      { ad: 'Fonksiyon adını yaz', em: '✍️', odul: 60, kur: (e, b) => M.yaz(e, b, { yazi: 'Yeni fonksiyonun adını <b>aynen</b> yaz:', metin: sec1(['maasHesapla()', 'sutOlcumuKaydet()', 'patronGeliyorMu()', 'kahveMolasiVer()', 'saplakSayisiniGetir()', 'raporuGonder()']), kod: true }) },
      { ad: 'Yavaş sorguları bul', em: '🐢', odul: 65, kur: (e, b) => { const v = Array.from({ length: 9 }, () => sec1([12, 35, 80, 140, 320, 650, 900, 1500])); if (!v.some(x => x >= 500)) v[0] = 900; M.sec(e, b, { yazi: '<b>500 ms ve üstü</b> süren yavaş SQL sorgularını seç.', ogeler: v.map((x, i) => ({ em: '🗄️', alt: `sorgu_${i + 1} · ${x} ms`, dogru: x >= 500 })) }); } },
      { ad: 'Kodu GitHub\'a gönder', em: '🚀', odul: 60, kur: (e, b) => M.sira(e, b, { yazi: 'Değişikliği <b>doğru git sırasıyla</b> gönder.', ogeler: ['git pull', 'git add .', 'git commit -m "..."', 'git push'] }) },
    ],
    it: [
      { ad: 'Yazıcı tonerini değiştir', em: '🖨️', odul: 55, kur: (e, b) => M.sira(e, b, { yazi: 'Toneri <b>doğru sırayla</b> değiştir.', ogeler: ['📂 Ön kapağı aç', '⬅️ Eski toneri çıkar', '🔄 Yeni toneri salla', '➡️ Yeni toneri tak', '📂 Kapağı kapat'] }) },
      { ad: 'Spam e-postaları ayıkla', em: '🗑️', odul: 60, kur: (e, b) => { const iyi = ['Toplantı notları', 'Fatura #1047', 'Sütölçer siparişi', 'İzin talebi', 'Haftalık rapor', 'Müşteri sorusu']; const spam = ['BEDAVA iPhone kazandınız!!!', 'Prens mirası sizi bekliyor', 'Şifrenizi hemen doğrulayın', 'ZAYIFLAMA mucizesi']; const s = karistir(spam).slice(0, 3); M.sec(e, b, { yazi: '<b>Spam</b> (sahte) e-postaları seç ve sil.', ogeler: karistir([...karistir(iyi).slice(0, 6).map(x => ({ em: '✉️', alt: x })), ...s.map(x => ({ em: '✉️', alt: x, dogru: true }))]) }); } },
      { ad: 'Lisans anahtarını gir', em: '🗝️', odul: 60, kur: (e, b) => { const p = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTVWXYZ23456789'[rnd(0, 29)]).join(''); M.yaz(e, b, { yazi: 'Ofis programının lisans anahtarını aynen gir:', metin: `${p()}-${p()}-${p()}`, kod: true }); } },
      { ad: 'Wi-Fi sinyalini ayarla', em: '📶', odul: 50, kur: (e, b) => { const h = rnd(40, 95); M.kaydir(e, b, { yazi: `Modemin yayın gücünü <b>%${h}</b> yap (±2).`, min: 0, max: 100, hedef: h, birim: '%', renk: '#2aa860' }); } },
      { ad: 'Kısayol soruları', em: '⌨️', odul: 60, kur: (e, b) => M.quiz(e, b, { banka: [
        ['Ctrl + C ne yapar?', ['Kopyalar', 'Kapatır', 'Siler', 'Yazdırır'], 0],
        ['Ctrl + Z ne yapar?', ['Son işlemi geri alır', 'Kaydeder', 'Yakınlaştırır', 'Kapatır'], 0],
        ['Windows + L ne yapar?', ['Bilgisayarı kilitler', 'Kapatır', 'Hesap makinesi açar', 'Sesi kapatır'], 0],
        ['Ctrl + S ne yapar?', ['Kaydeder', 'Siler', 'Seçer', 'Arar'], 0],
        ['Alt + Tab ne yapar?', ['Açık pencereler arasında geçer', 'Kapatır', 'Kopyalar', 'Yazdırır'], 0],
        ['Ctrl + F ne yapar?', ['Metin içinde arar', 'Kaydeder', 'Yeni dosya açar', 'Yazdırır'], 0],
      ] }) },
    ],
    satis: [
      { ad: 'Satış primini hesapla', em: '🤑', odul: 70, kur: (e, b) => M.hesap(e, b, { ipucu: 'Prim = satış × %5', sorular: Array.from({ length: 3 }, () => { const s = rnd(2, 40) * 1000; return [`${tl(s)} ₺ satıştan %5 prim = ? (₺)`, s * 0.05]; }) }) },
      { ad: 'Yıllık bakım sözleşmesi', em: '📑', odul: 70, kur: (e, b) => M.hesap(e, b, { sorular: Array.from({ length: 2 }, () => { const a = sec1([750, 1000, 1250, 1500, 2000]); return [`Sütölçer bakımı aylık ${tl(a)} ₺. Yıllık sözleşme = ? (₺)`, a * 12]; }) }) },
      { ad: 'Kampanya listesini hazırla', em: '📣', odul: 55, kur: (e, b) => { const sut = ['Yıldız Süt Çiftliği', 'Bereket Mandıra', 'Akdağ Süt', 'Pınar Ahır', 'Ova Süt Çiftliği']; const diger = ['Mavi Kırtasiye', 'Lezzet Pastanesi', 'Hızlı Kargo', 'Tekno Market', 'Güneş Oto']; M.sec(e, b, { yazi: 'Sütölçer kampanyası sadece <b>süt çiftliklerine</b> gidecek. Onları seç.', ogeler: karistir([...karistir(sut).slice(0, 4).map(x => ({ em: '🐄', alt: x, dogru: true })), ...karistir(diger).slice(0, 5).map(x => ({ em: '🏢', alt: x }))]) }); } },
      { ad: 'Müşteri itirazını karşıla', em: '🗣️', odul: 65, kur: (e, b) => M.quiz(e, b, { banka: [
        ['"Fan çok ses yapar mı?" diyen müşteriye?', ['Sessiz modelin desibel değerini ve videosunu göstermek', '"Bilmem"', '"Kulaklık takın"', 'Konuyu değiştirmek'], 0],
        ['"Şimdi bütçemiz yok" diyen müşteriye?', ['Taksit / kiralama seçeneği sunmak', 'Israr edip tekrar tekrar aramak', 'Fiyatı gizlemek', 'Kızmak'], 0],
        ['"Rakip daha ucuz" diyen müşteriye?', ['Garanti, servis ve verim farkını anlatmak', '"O zaman ondan alın"', 'Rakibi kötülemek', 'Hemen %50 indirim'], 0],
        ['"Düşüneyim" diyen müşteriye?', ['Hangi konuda tereddüt ettiğini sormak', 'Telefonu kapatmak', 'Hemen sözleşme göndermek', 'Bir daha aramamak'], 0],
        ['"Küpe hayvanı rahatsız eder mi?" sorusuna?', ['Hafif ve hayvan dostu olduğunu, referansları anlatmak', '"Eder ama olsun"', 'Cevapsız bırakmak', 'Şaka yapmak'], 0],
      ] }) },
      { ad: 'Müşteri telefonunu kaydet', em: '📱', odul: 55, kur: (e, b) => { const d = n => String(rnd(0, 10 ** n - 1)).padStart(n, '0'); M.yaz(e, b, { yazi: 'Fuarda tanıştığın çiftçinin numarasını rehbere aynen kaydet:', metin: `05${rnd(30, 55)} ${d(3)} ${d(2)} ${d(2)}`, kod: true }); } },
    ],
    muhasebe: [
      { ad: 'Döviz çevirisi', em: '💱', odul: 70, kur: (e, b) => M.hesap(e, b, { sorular: Array.from({ length: 3 }, () => { const usd = rnd(5, 120) * 10, kur = sec1([32, 34, 35, 36, 40]); return [`${tl(usd)} dolar, kur ${kur} ₺ → kaç ₺?`, usd * kur]; }) }) },
      { ad: 'Amortisman hesabı', em: '📉', odul: 75, kur: (e, b) => M.hesap(e, b, { ipucu: 'Yıllık amortisman = Fiyat / Ömür', sorular: Array.from({ length: 3 }, () => { const omur = sec1([4, 5, 8, 10]), yil = rnd(5, 60) * 1000; return [`${tl(yil * omur)} ₺'lik makine, ${omur} yıl ömür → yıllık amortisman = ? (₺)`, yil]; }) }) },
      { ad: 'Faturaları tarihe göre diz', em: '🗃️', odul: 55, kur: (e, b) => { const g = karistir([...Array(28).keys()].map(x => x + 1)).slice(0, 5).sort((x, y) => x - y); const ay = sec1(['01', '02', '03', '10', '11']); M.sira(e, b, { yazi: 'Faturaları dosyaya <b>en eski tarihten</b> başlayarak yerleştir.', ogeler: g.map(x => `🧾 ${String(x).padStart(2, '0')}.${ay}.2026 · #${rnd(1000, 1999)}`) }); } },
      { ad: 'Belgeleri eşleştir', em: '📎', odul: 60, kur: (e, b) => M.eslestir(e, b, { yazi: 'Her belgeyi ne işe yaradığıyla eşle.', ciftler: [['🧾 Fatura', 'Satışın belgesi'], ['🚚 İrsaliye', 'Malın sevk belgesi'], ['🏦 Dekont', 'Banka işlem belgesi'], ['💵 Bordro', 'Maaş belgesi']] }) },
      { ad: 'Stok sayımı', em: '📦', odul: 60, kur: (e, b) => M.hesap(e, b, { ipucu: 'Kalan = Başlangıç + Giren − Çıkan', sorular: Array.from({ length: 3 }, () => { const bas = rnd(20, 200), gir = rnd(10, 100), cik = rnd(5, bas); const urun = sec1(['sütölçer', 'ahır fanı', 'akıllı küpe', 'yem robotu']); return [`Depoda ${bas} ${urun} vardı, ${gir} geldi, ${cik} satıldı. Kalan = ?`, bas + gir - cik]; }) }) },
    ],
  };
  Object.entries(EK).forEach(([r, l]) => LISTE[r].push(...l));

  // ---------------- Ek görevler 2 (her mesleğe 5 tane daha → 20'şer) ----------------
  const EK2 = {
    mekanik: [
      { ad: 'Zincir gerginliğini ayarla', em: '⛓️', odul: 55, kur: (e, b) => { const h = rnd(15, 35); M.kaydir(e, b, { yazi: `Konveyör zincirinde boşluk <b>${h} mm</b> olsun (±1).`, min: 0, max: 50, hedef: h, tol: 1, birim: 'mm', renk: '#666' }); } },
      { ad: 'Kirli filtreleri değiştir', em: '🌫️', odul: 55, kur: (e, b) => { const v = Array.from({ length: 9 }, () => rnd(10, 98)); if (!v.some(x => x >= 70)) v[0] = 85; M.sec(e, b, { yazi: 'Kirliliği <b>%70 ve üstü</b> olan kompresör filtrelerini seç.', ogeler: v.map(x => ({ em: x >= 70 ? '🟤' : '⚪', alt: `%${x} kirli`, dogru: x >= 70 })) }); } },
      { ad: 'Lastik değiştir', em: '🛞', odul: 60, kur: (e, b) => M.sira(e, b, { yazi: 'Forkliftin lastiğini <b>doğru sırayla</b> değiştir.', ogeler: ['🔓 Bijonları biraz gevşet', '⬆️ Kriko ile kaldır', '🔩 Bijonları sök', '🛞 Yeni lastiği tak', '⬇️ İndir ve bijonları sık'] }) },
      { ad: 'Arızayı sebebiyle eşle', em: '🩺', odul: 65, kur: (e, b) => M.eslestir(e, b, { yazi: 'Her arıza belirtisini en olası sebebiyle eşle.', ciftler: [['🌡️ Motor çok ısınıyor', 'Soğutma suyu az'], ['🔊 Frende cızırtı', 'Balata bitmiş'], ['🔋 Akü sürekli bitiyor', 'Şarj dinamosu arızalı'], ['📳 Makine titriyor', 'Balans / ayar bozuk']] }) },
      { ad: 'İş güvenliği soruları', em: '🦺', odul: 60, kur: (e, b) => M.quiz(e, b, { banka: [
        ['Taşlama yaparken mutlaka ne takılır?', ['Koruyucu gözlük', 'Kravat', 'Saat', 'Kolye'], 0],
        ['Bakım öncesi makineye ne yapılır?', ['Enerjisi kesilip kilitlenir', 'Hızlandırılır', 'Boyanır', 'Hiçbir şey'], 0],
        ['Ağır parça nasıl kaldırılır?', ['Dizler bükülerek, sırt düz', 'Belden eğilerek', 'Tek elle', 'Fırlatarak'], 0],
        ['Yağ dökülen zemin ne yapılır?', ['Hemen temizlenip uyarı konur', 'Bırakılır', 'Üstüne halı serilir', 'Patrona söylenmez'], 0],
        ['Yangın tüpü nerede durmalı?', ['Görünür ve kolay ulaşılır yerde', 'Dolapta kilitli', 'Bodrumda', 'Arabada'], 0],
      ] }) },
    ],
    makine: [
      { ad: 'Tank hacmini hesapla', em: '🛢️', odul: 70, kur: (e, b) => M.hesap(e, b, { ipucu: 'Hacim = en × boy × yükseklik', sorular: Array.from({ length: 3 }, () => { const a = rnd(1, 5), c = rnd(1, 4), h = rnd(1, 3); return [`${a} m × ${c} m × ${h} m tank = ? (m³)`, a * c * h]; }) }) },
      { ad: 'Sac plaka alanı', em: '⬜', odul: 60, kur: (e, b) => M.hesap(e, b, { ipucu: 'Alan = en × boy', sorular: Array.from({ length: 3 }, () => { const a = rnd(2, 12), c = rnd(2, 12); return [`${a} m × ${c} m sac plaka = ? (m²)`, a * c]; }) }) },
      { ad: 'Basınç hesabı', em: '🗜️', odul: 75, kur: (e, b) => M.hesap(e, b, { ipucu: 'Basınç = Kuvvet / Alan', sorular: Array.from({ length: 3 }, () => { const p = rnd(2, 40) * 10, a = sec1([2, 4, 5, 10]); return [`${tl(p * a)} N kuvvet ${a} m² alana uygulanırsa basınç = ? (Pa)`, p]; }) }) },
      { ad: 'Teknik resim soruları', em: '📘', odul: 65, kur: (e, b) => M.quiz(e, b, { banka: [
        ['Teknik resimde gizli kenarlar nasıl çizilir?', ['Kesik çizgiyle', 'Kalın çizgiyle', 'Kırmızıyla', 'Hiç çizilmez'], 0],
        ['Eksen çizgisi hangi çizgi tipidir?', ['Noktalı-kesik (ince)', 'Kalın sürekli', 'Dalgalı', 'Zikzak'], 0],
        ['Ölçek 1:2 ne demek?', ['Çizim gerçeğin yarısı kadar', 'Çizim iki kat büyük', 'Gerçek boyut', 'Ölçü yok'], 0],
        ['Ø işareti neyi gösterir?', ['Çap', 'Açı', 'Yarıçap', 'Derinlik'], 0],
        ['R işareti neyi gösterir?', ['Yarıçap', 'Çap', 'Yüzey', 'Malzeme'], 0],
        ['Ön görünüşün üstünde hangi görünüş yer alır (Avrupa yöntemi)?', ['Alt görünüş', 'Sol görünüş', 'Arka görünüş', 'Hiçbiri'], 0],
      ] }) },
      { ad: 'Parça ağırlığını hesapla', em: '⚖️', odul: 70, kur: (e, b) => M.hesap(e, b, { ipucu: 'Ağırlık = Hacim × Yoğunluk', sorular: Array.from({ length: 3 }, () => { const v = sec1([0.5, 1, 2, 3, 4]), y = sec1([1000, 2700, 7850]); const ad = { 1000: 'su', 2700: 'alüminyum', 7850: 'çelik' }[y]; return [`${String(v).replace('.', ',')} m³ ${ad} (yoğunluk ${tl(y)} kg/m³) = ? (kg)`, v * y]; }) }) },
    ],
    elektronik: [
      { ad: 'Pil ömrünü hesapla', em: '🔋', odul: 70, kur: (e, b) => M.hesap(e, b, { ipucu: 'Saat = mAh / mA', sorular: Array.from({ length: 3 }, () => { const s = sec1([2, 4, 5, 10, 20]), i = sec1([50, 100, 200, 250]); return [`${tl(s * i)} mAh pil, cihaz ${i} mA çekiyor → kaç saat?`, s]; }) }) },
      { ad: 'LED direnci hesapla', em: '💡', odul: 75, kur: (e, b) => M.hesap(e, b, { ipucu: 'R = (Besleme − LED gerilimi) / Akım', sorular: Array.from({ length: 3 }, () => { const v = sec1([5, 9, 12]), vl = 2, i = sec1([0.01, 0.02]); return [`${v} V besleme, LED 2 V, akım ${i * 1000} mA → direnç = ? (ohm)`, (v - vl) / i]; }) }) },
      { ad: 'Multimetre soruları', em: '📟', odul: 60, kur: (e, b) => M.quiz(e, b, { banka: [
        ['Gerilim ölçerken multimetre nasıl bağlanır?', ['Paralel', 'Seri', 'Bağlanmaz', 'Toprağa'], 0],
        ['Akım ölçerken multimetre nasıl bağlanır?', ['Seri', 'Paralel', 'Kısa devre', 'Ters'], 0],
        ['Direnç ölçerken devrede ne olmalı?', ['Enerji kesik', 'Enerji açık', 'Su', 'Fan çalışıyor'], 0],
        ['"Bip" sesi veren ölçüm modu?', ['Süreklilik (kısa devre) testi', 'Gerilim', 'Frekans', 'Sıcaklık'], 0],
        ['V~ simgesi neyi ölçer?', ['Alternatif gerilim', 'Doğru akım', 'Direnç', 'Kapasite'], 0],
      ] }) },
      { ad: 'Devre sembollerini eşle', em: '🔣', odul: 60, kur: (e, b) => M.eslestir(e, b, { yazi: 'Her şema sembolünü doğru parçayla eşle.', ciftler: [['—▷|—', 'Diyot'], ['—/\\/\\/—', 'Direnç'], ['—| |—', 'Kondansatör'], ['⏚', 'Toprak']] }) },
      { ad: 'Arızalı LED\'leri bul', em: '🚥', odul: 55, kur: (e, b) => { const v = Array.from({ length: 9 }, () => (Math.random() < 0.25 ? 0 : rnd(15, 22))); if (!v.some(x => x === 0)) v[0] = 0; M.sec(e, b, { yazi: 'Panelde <b>0 mA</b> çeken (yanmayan) LED\'leri seç.', ogeler: v.map(x => ({ em: x ? '🟢' : '⚫', alt: `${x} mA`, dogru: x === 0 })) }); } },
    ],
    bilgisayar: [
      { ad: 'Algoritma hızı soruları', em: '⏱️', odul: 70, kur: (e, b) => M.quiz(e, b, { banka: [
        ['Sıralı dizide ikili arama hızı?', ['O(log n)', 'O(n²)', 'O(n!)', 'O(2ⁿ)'], 0],
        ['İç içe iki döngü genelde?', ['O(n²)', 'O(1)', 'O(log n)', 'O(n)'], 0],
        ['Dizinin ilk elemanına erişim?', ['O(1)', 'O(n)', 'O(n²)', 'O(log n)'], 0],
        ['Sırasız dizide bir eleman aramak?', ['O(n)', 'O(1)', 'O(log n)', 'O(n³)'], 0],
        ['Hangisi daha hızlı büyür?', ['O(n²)', 'O(n)', 'O(log n)', 'O(1)'], 0],
      ] }) },
      { ad: 'Güçlü şifreleri seç', em: '🔐', odul: 60, kur: (e, b) => { const guclu = ['T4v!k-Sut#29', 'Kebap_2026!Q', 'mY$Fan8-Ahir', 'Q9!x-Kupe-71', 'Ofis#Saplak5']; const zayif = ['123456', 'sifre', 'patron', 'qwerty', 'ahmet1', '111111', 'admin']; M.sec(e, b, { yazi: 'Sadece <b>güçlü</b> şifreleri seç.', ogeler: karistir([...karistir(guclu).slice(0, 3).map(x => ({ em: '🔑', alt: x, dogru: true })), ...karistir(zayif).slice(0, 6).map(x => ({ em: '🔑', alt: x }))]) }); } },
      { ad: 'Hatalı satırı bul (2)', em: '🐛', odul: 75, kur: (e, b) => { const o = sec1([
        { s: ['let toplam = 0;', 'for (let i = 0; i < 5; i++)', '  toplam += i;', 'console.log(Toplam);'], h: 3 },
        { s: ['function selam(ad) {', '  return "Merhaba " + ad;', '}', 'selam("Ali";'], h: 3 },
        { s: ['let liste = [1, 2, 3];', 'liste.push(4);', 'console.log(liste.lenght);'], h: 2 },
        { s: ['if x > 10:', '    print("Büyük")', 'else:', '    print("Küçük")'], h: 0 },
        { s: ['const maas = 1000;', 'let zam = maas * 0.1;', 'maas = maas + zam;'], h: 2 },
      ]); M.satir(e, b, { yazi: 'Bu kodda bir hata var. <b>Hatalı satıra</b> tıkla.', satirlar: o.s, hatali: o.h }); } },
      { ad: 'Dosya boyutu hesabı', em: '💾', odul: 65, kur: (e, b) => M.hesap(e, b, { ipucu: '1 KB = 1024 bayt, 1 MB = 1024 KB', sorular: Array.from({ length: 3 }, () => { const n = rnd(2, 16), t = rnd(0, 1); return t ? [`${n} KB kaç bayt?`, n * 1024] : [`${n * 1024} KB kaç MB?`, n]; }) }) },
      { ad: 'HTTP kodlarını eşle', em: '🌐', odul: 60, kur: (e, b) => M.eslestir(e, b, { yazi: 'Her HTTP durum kodunu anlamıyla eşle.', ciftler: [['200', 'Başarılı (OK)'], ['404', 'Sayfa bulunamadı'], ['500', 'Sunucu hatası'], ['403', 'Erişim yasak']] }) },
    ],
    it: [
      { ad: 'Patch paneli test et', em: '🔌', odul: 55, kur: (e, b) => { const ogeler = Array.from({ length: 12 }, (_, k) => `P${k + 1}`); M.talep(e, b, { ogeler, istekler: karistir([...Array(12).keys()]).slice(0, 4), kalip: o => `Test cihazını ${o} noktasına tak` }); } },
      { ad: 'Envanter sayımı', em: '📋', odul: 60, kur: (e, b) => M.hesap(e, b, { sorular: Array.from({ length: 2 }, () => { const a = rnd(5, 30), c = rnd(2, 15), d = rnd(1, 10); return [`Depoda ${a} laptop, ${c} monitör, ${d} yazıcı var. Toplam cihaz = ?`, a + c + d]; }) }) },
      { ad: 'Antivirüsü güncelle', em: '🛡️', odul: 70, kur: (e, b) => M.bekle(e, b, { yazi: 'Antivirüsü <b>eski</b> (kırmızı) olan bilgisayarları seç, sonra <b>Güncelle</b>.', ogeler: k => ['Muhasebe-PC', 'Satış-PC', 'Patron-PC', 'Depo-PC', 'IT-PC', 'Toplantı-PC', 'Resepsiyon', 'Laptop-07'][k], dugme: '⬆️ Güncelle' }) },
      { ad: 'Arızaya çözüm eşle', em: '🧑‍🔧', odul: 60, kur: (e, b) => M.eslestir(e, b, { yazi: 'Her şikâyeti ilk denenecek çözümle eşle.', ciftler: [['🖱️ Fare çalışmıyor', 'Pilini değiştir'], ['🖥️ Ekran kapkara', 'Kabloyu kontrol et'], ['🌐 İnternet yok', 'Modemi yeniden başlat'], ['🖨️ Yazıcı basmıyor', 'Kağıt ve toneri kontrol et']] }) },
      { ad: 'Yedekleme saatini ayarla', em: '⏰', odul: 50, kur: (e, b) => { const h = sec1([1, 2, 3, 4, 22, 23]); M.kaydir(e, b, { yazi: `Gece yedeklemesini saat <b>${String(h).padStart(2, '0')}:00</b>'a ayarla.`, min: 0, max: 23, hedef: h, tol: 0, birim: ':00', renk: '#3a7ae8' }); } },
    ],
    satis: [
      { ad: 'Fuar standını hazırla', em: '🎪', odul: 60, kur: (e, b) => M.sira(e, b, { yazi: 'Tarım fuarındaki standı <b>doğru sırayla</b> kur.', ogeler: ['📦 Ürünleri getir', '🧱 Standı kur', '🐄 Sütölçer ve küpeyi sergile', '📄 Broşürleri diz', '☕ Ziyaretçilere çay ikram et'] }) },
      { ad: 'Teklifin son gününü bul', em: '🗓️', odul: 55, kur: (e, b) => M.hesap(e, b, { sorular: Array.from({ length: 3 }, () => { const g = rnd(1, 12), s = sec1([5, 7, 10, 15]); return [`Teklif ayın ${g}'inde verildi, ${s} gün geçerli. Ayın kaçında biter?`, g + s]; }) }) },
      { ad: 'Müşteriye doğru paketi öner', em: '🎁', odul: 65, kur: (e, b) => M.eslestir(e, b, { yazi: 'Her çiftliği ona en uygun paketle eşle.', ciftler: [['🐄 200 inekli süt çiftliği', 'Sütölçer paketi'], ['☀️ Çok sıcak bölgedeki ahır', 'Fan paketi'], ['🐂 Büyükbaş besi çiftliği', 'Akıllı küpe paketi'], ['🏡 Küçük aile işletmesi', 'Başlangıç paketi']] }) },
      { ad: 'Aylık ciroyu hesapla', em: '📈', odul: 75, kur: (e, b) => M.hesap(e, b, { sorular: Array.from({ length: 2 }, () => { const s = rnd(2, 9) * 10000, f = rnd(1, 6) * 10000, k = rnd(1, 9) * 1000; return [`Bu ay: sütölçer ${tl(s)} ₺ + fan ${tl(f)} ₺ + küpe ${tl(k)} ₺ = ciro ? (₺)`, s + f + k]; }) }) },
      { ad: 'Bugün aranacak müşteriler', em: '☎️', odul: 55, kur: (e, b) => { const adlar = ['Yıldız', 'Bereket', 'Akdağ', 'Gökçe', 'Kardelen', 'Ova', 'Pınar', 'Toros', 'Yeşilvadi', 'Çamlık', 'Ilgaz', 'Meriç']; M.talep(e, b, { ogeler: adlar, istekler: karistir([...adlar.keys()]).slice(0, 4), kalip: o => `CRM: bugün ${o} Çiftliği geri aranacak, kartını aç` }); } },
    ],
    muhasebe: [
      { ad: 'Kâr / zarar hesabı', em: '📊', odul: 75, kur: (e, b) => M.hesap(e, b, { ipucu: 'Kâr = Gelir − Gider', sorular: Array.from({ length: 3 }, () => { const g = rnd(20, 90) * 1000, d = rnd(5, g / 1000 - 5) * 1000; return [`Gelir ${tl(g)} ₺, gider ${tl(d)} ₺ → kâr = ? (₺)`, g - d]; }) }) },
      { ad: 'Kredi faizi hesabı', em: '🏦', odul: 70, kur: (e, b) => M.hesap(e, b, { ipucu: 'Basit faiz = Anapara × Oran', sorular: Array.from({ length: 3 }, () => { const a = rnd(2, 50) * 10000, o = sec1([5, 10, 20, 25]); return [`${tl(a)} ₺ kredi, yıllık %${o} faiz → bir yıllık faiz = ? (₺)`, a * o / 100]; }) }) },
      { ad: 'Masraf fişlerini onayla', em: '✅', odul: 55, kur: (e, b) => { const v = Array.from({ length: 9 }, () => ({ fis: Math.random() < 0.5, t: rnd(2, 60) * 10, ad: sec1(['Taksi', 'Yemek', 'Otopark', 'Kırtasiye', 'Kargo', 'Yakıt']) })); if (!v.some(x => x.fis)) v[0].fis = true; M.sec(e, b, { yazi: 'Sadece <b>fişi olan</b> (🧾) masrafları onayla.', ogeler: v.map(x => ({ em: x.fis ? '🧾' : '❓', alt: `${x.ad} · ${x.t} ₺`, dogru: x.fis })) }); } },
      { ad: 'Vergi takvimi soruları', em: '📅', odul: 60, kur: (e, b) => M.quiz(e, b, { banka: [
        ['KDV beyannamesi ne sıklıkla verilir (genelde)?', ['Her ay', 'On yılda bir', 'Hiç', 'Her saat'], 0],
        ['Maaştan kesilen vergi hangisidir?', ['Gelir vergisi', 'ÖTV', 'Emlak vergisi', 'Gümrük vergisi'], 0],
        ['SGK primi kimin için ödenir?', ['Çalışanlar için', 'Müşteriler için', 'Patronun kedisi için', 'Kimse için'], 0],
        ['Fatura kaybolursa ne yapılır?', ['Satıcıdan suret / onaylı kopya istenir', 'Yenisi uydurulur', 'Unutulur', 'Yırtılır'], 0],
        ['Gecikmiş vergi ödemesinde ne olur?', ['Gecikme faizi / zammı eklenir', 'İndirim yapılır', 'Hiçbir şey', 'Vergi silinir'], 0],
      ] }) },
      { ad: 'Çek kaydını gir', em: '🧾', odul: 55, kur: (e, b) => M.yaz(e, b, { yazi: 'Gelen çekin kayıt numarasını aynen gir:', metin: `ÇK-${rnd(100000, 999999)}-${sec1(['A', 'B', 'C', 'D'])}`, kod: true }) },
    ],
  };
  Object.entries(EK2).forEach(([r, l]) => LISTE[r].push(...l));

  // ---------------- Bulmacalı el işi görevleri (her birinin kendine özel bulmacası) ----------------
  const BULMACA = {
    mekanik: [
      { ad: 'Hidrolik hortumları bağla', em: '🛢️', odul: 95, bulmaca: true, kur: (e, b) => B.boru(e, b, { yazi: 'Pompadan pistona yağ gitsin: hortum parçalarına tıkla, döndür, hattı bağla.', bas: '🛢️', son: '⚙️', renk: '#f0a020', zemin: '#3a3226' }) },
      { ad: 'Kontrol panelini sıfırla', em: '🎛️', odul: 90, bulmaca: true, kur: (e, b) => B.isik(e, b, { yazi: 'Pres makinesinin panelindeki <b>bütün lambaları yeşil yak</b>.', acik: '🟢', kapali: '🔴', renk: '#40d060' }) },
      { ad: 'Alet çekmecesinin kilidi', em: '🧰', odul: 85, bulmaca: true, kur: (e, b) => B.kilit(e, b, { yazi: 'Usta şifreyi unutmuş! Rakamları çevir, <b>Dene</b>: 🟢 doğru, ⬆️ büyüt, ⬇️ küçült.', em: '🧰', ad: 'Alet çekmecesi' }) },
    ],
    elektronik: [
      { ad: 'Devre yolunu tamamla', em: '⚡', odul: 95, bulmaca: true, kur: (e, b) => B.boru(e, b, { yazi: 'Pilden lambaya akım gitsin: devre parçalarına tıkla, döndür.', bas: '🔋', son: '💡', renk: '#ffd23a', zemin: '#1f4a2a', ince: true }) },
      { ad: 'Sigorta panosunu aç', em: '🔌', odul: 95, bulmaca: true, kur: (e, b) => B.isik(e, b, { yazi: 'Panodaki <b>bütün sigortaları kaldır</b> (hepsi yansın).', n: 4, acik: '⚡', kapali: '▫️', renk: '#ffe24a' }) },
      { ad: 'Osiloskop frekans kodu', em: '📟', odul: 85, bulmaca: true, kur: (e, b) => B.kilit(e, b, { yazi: 'Doğru frekans kodunu bul. Her denemede 🟢 doğru, ⬆️ büyüt, ⬇️ küçült.', em: '📟', ad: 'Osiloskop' }) },
    ],
    makine: [
      { ad: 'Dişli kutusunu monte et', em: '⚙️', odul: 100, bulmaca: true, kur: (e, b) => B.kaydirmaca(e, b, { yazi: "Parçaları <b>1'den 8'e</b> sırala: boşluğun yanındaki parçaya tıkla, kayar.", parcalar: ['⚙️', '🔩', '🛞', '🪛', '🔧', '🧲', '🪝', '📐'], renk: '#9aa8b8' }) },
      { ad: 'Soğutma kanalını döşe', em: '❄️', odul: 95, bulmaca: true, kur: (e, b) => B.boru(e, b, { yazi: 'Soğutucudan kalıba soğuk hava gitsin: kanal parçalarını döndür.', bas: '❄️', son: '🏭', renk: '#7ad8ff', zemin: '#2a3440' }) },
    ],
    bilgisayar: [
      { ad: 'Anakartı topla', em: '🧩', odul: 100, bulmaca: true, kur: (e, b) => B.kaydirmaca(e, b, { yazi: "Bileşenleri <b>1'den 8'e</b> doğru yerlerine kaydır.", parcalar: ['🧠', '💾', '🎮', '🔌', '🌀', '📀', '🔋', '📡'], renk: '#3a8a5a' }) },
      { ad: 'Sıvı soğutmayı bağla', em: '💧', odul: 95, bulmaca: true, kur: (e, b) => B.boru(e, b, { yazi: 'Pompadan işlemciye sıvı gitsin: boru parçalarını döndür.', bas: '🌀', son: '🧠', renk: '#40a0ff', zemin: '#1e2430' }) },
    ],
    it: [
      { ad: "Ağ kablosunu switch'e çek", em: '🌐', odul: 95, bulmaca: true, kur: (e, b) => B.boru(e, b, { yazi: "Bilgisayardan switch'e kablo çek: kablo parçalarına tıkla, döndür.", n: 5, bas: '🖥️', son: '🗄️', renk: '#4ad0a0', zemin: '#232a33', ince: true }) },
      { ad: 'Sunucu odası kapı kodu', em: '🚪', odul: 90, bulmaca: true, kur: (e, b) => B.kilit(e, b, { yazi: 'Sunucu odasının kapı kodu sıfırlanmış. 4 haneyi bul: 🟢 doğru, ⬆️ büyüt, ⬇️ küçült.', hane: 4, em: '🗄️', ad: 'Sunucu odası' }) },
    ],
    satis: [
      { ad: 'Numune kutusunu paketle', em: '📦', odul: 90, bulmaca: true, kur: (e, b) => B.kaydirmaca(e, b, { yazi: "Fuar numunelerini kutuya <b>1'den 8'e</b> sırayla diz.", parcalar: ['🥛', '🌀', '🏷️', '📏', '📘', '🔌', '🧴', '🎁'], renk: '#c89a5a' }) },
    ],
    muhasebe: [
      { ad: 'Kasayı aç', em: '💰', odul: 95, bulmaca: true, kur: (e, b) => B.kilit(e, b, { yazi: 'Şirket kasasının 4 haneli şifresini bul: 🟢 doğru, ⬆️ büyüt, ⬇️ küçült.', hane: 4, em: '💰', ad: 'Şirket kasası' }) },
    ],
    ik: [
      { ad: 'Arşiv dolabının şifresi', em: '🗄️', odul: 85, bulmaca: true, kur: (e, b) => B.kilit(e, b, { yazi: 'Personel arşivinin kilidini aç: 🟢 doğru, ⬆️ büyüt, ⬇️ küçült.', em: '🗂️', ad: 'Arşiv dolabı' }) },
    ],
  };


  // ---------------- İnsan Kaynakları (yazıcı görevleri pc.js'te) ----------------
  LISTE.ik = [
    { ad: 'Uygun CV\'leri seç', em: '📄', odul: 65, kur: (e, b) => { const adaylar = ['Ayşe K.', 'Burak T.', 'Ceren S.', 'Deniz Y.', 'Emre A.', 'Fatma D.', 'Gökhan B.', 'Hande Ç.', 'İlker M.']; const v = adaylar.map(a => ({ a, yil: rnd(0, 9) })); if (!v.some(x => x.yil >= 3)) v[0].yil = 5; M.sec(e, b, { yazi: 'Satış pozisyonu için <b>en az 3 yıl deneyimi</b> olan adayları seç.', ogeler: v.map(x => ({ em: '🧑', alt: `${x.a} · ${x.yil} yıl`, dogru: x.yil >= 3 })) }); } },
      { ad: 'Yıllık izin hesabı', em: '🏖️', odul: 70, kur: (e, b) => M.hesap(e, b, { ipucu: 'Kalan izin = Hak − Kullanılan', sorular: Array.from({ length: 3 }, () => { const hak = sec1([14, 20, 26]), kul = rnd(1, hak - 1); return [`Yıllık izin hakkı ${hak} gün, ${kul} gün kullanılmış. Kalan = ? (gün)`, hak - kul]; }) }) },
      { ad: 'Fazla mesai hesabı', em: '⏰', odul: 75, kur: (e, b) => M.hesap(e, b, { ipucu: 'Fazla mesai = saat × saatlik ücret × 1,5', sorular: Array.from({ length: 2 }, () => { const s = rnd(2, 10), u = sec1([100, 120, 150, 200]); return [`${s} saat fazla mesai, saatlik ücret ${u} ₺ → ödenecek = ? (₺)`, s * u * 1.5]; }) }) },
      { ad: 'Mülakat soruları', em: '🎤', odul: 60, kur: (e, b) => M.quiz(e, b, { banka: [
        ['Mülakatta adaya hangisi sorulmaz?', ['Evlenmeyi düşünüyor musunuz?', 'Neden bu işi istiyorsunuz?', 'Güçlü yönleriniz neler?', 'Önceki işinizde ne yaptınız?'], 0],
        ['Adayı değerlendirirken en önemlisi?', ['İş için gereken beceri ve deneyim', 'Kıyafetinin rengi', 'Hangi takımı tuttuğu', 'Burcu'], 0],
        ['Mülakat sonrası adaya ne yapılır?', ['Olumlu ya da olumsuz geri dönüş yapılır', 'Hiç aranmaz', 'Engellenir', 'Şaplak atılır'], 0],
        ['Referans kontrolü neden yapılır?', ['Adayın önceki iş performansını doğrulamak için', 'Eğlence için', 'Maaşı düşürmek için', 'Gerek yok'], 0],
        ['İyi bir iş ilanında ne olmalı?', ['Görev tanımı ve aranan nitelikler', 'Sadece "eleman aranıyor"', 'Patronun fotoğrafı', 'Hiçbir şey'], 0],
      ] }) },
      { ad: 'Yeni çalışan karşılama', em: '🤝', odul: 60, kur: (e, b) => M.sira(e, b, { yazi: 'Yeni çalışanın ilk gününü <b>doğru sırayla</b> planla.', ogeler: ['🪪 Giriş kartını ver', '💻 Bilgisayar ve e-posta hesabını aç', '🏢 Ofisi gezdir', '👥 Ekiple tanıştır', '🥙 Öğle yemeğine götür'] }) },
      { ad: 'Personel dosyası aç', em: '🗂️', odul: 60, kur: (e, b) => { const ad = sec1(['Ayşe Yılmaz', 'Mehmet Kaya', 'Zeynep Demir', 'Can Şahin', 'Elif Çelik']); M.yaz(e, b, { yazi: 'Yeni personel dosyasının adını aynen yaz:', metin: `PER-${rnd(1000, 9999)} ${ad}` }); } },
      { ad: 'Eğitimleri eşleştir', em: '🎓', odul: 60, kur: (e, b) => M.eslestir(e, b, { yazi: 'Her çalışana uygun eğitimi eşle.', ciftler: [['🔧 Mekanik', 'İş güvenliği eğitimi'], ['💼 Satış', 'Müşteri ilişkileri eğitimi'], ['🧾 Muhasebe', 'Yeni vergi mevzuatı eğitimi'], ['💻 IT', 'Siber güvenlik eğitimi']] }) },
      { ad: 'Performans puanı gir', em: '⭐', odul: 50, kur: (e, b) => { const h = rnd(40, 98); M.kaydir(e, b, { yazi: `Çalışanın yıllık performans puanını <b>${h}</b> olarak gir (±1).`, min: 0, max: 100, hedef: h, tol: 1, birim: 'puan', renk: '#f0a020' }); } },
      { ad: 'Doğum günü listesi', em: '🎂', odul: 55, kur: (e, b) => { const ay = sec1(['Ocak', 'Mart', 'Mayıs', 'Ekim', 'Aralık']), ad = ['Ali', 'Veli', 'Ayşe', 'Can', 'Elif', 'Mert', 'Deniz', 'Selin', 'Burak']; const v = ad.map(a => ({ a, ay: Math.random() < 0.35 ? ay : sec1(['Şubat', 'Nisan', 'Haziran', 'Temmuz', 'Eylül']) })); if (!v.some(x => x.ay === ay)) v[0].ay = ay; M.sec(e, b, { yazi: `Pasta siparişi için doğum günü <b>${ay}</b> ayında olanları seç.`, ogeler: v.map(x => ({ em: '🎂', alt: `${x.a} · ${x.ay}`, dogru: x.ay === ay })) }); } },
      { ad: 'İK soruları', em: '📚', odul: 60, kur: (e, b) => M.quiz(e, b, { banka: [
        ['Deneme süresi genelde en fazla kaç ay?', ['2 ay', '2 yıl', '1 hafta', '10 yıl'], 0],
        ['Yıllık ücretli izin neye göre artar?', ['Kıdeme (çalışma yılına)', 'Boy uzunluğuna', 'Masa numarasına', 'Kahve sayısına'], 0],
        ['İşe girişte SGK bildirimi ne zaman yapılır?', ['İşe başlamadan önce', 'Bir yıl sonra', 'Hiç', 'İşten çıkınca'], 0],
        ['Bordroda ne yazar?', ['Brüt maaş, kesintiler ve net maaş', 'Yemek tarifi', 'Hava durumu', 'Futbol skoru'], 0],
        ['Çalışan memnuniyeti nasıl ölçülür?', ['Anketle', 'Tahminle', 'Şaplakla', 'Ölçülmez'], 0],
      ] }) },
  ];

  // bulmacalı görevler (İK listesi yukarıda tanımlandıktan sonra eklenir)
  Object.entries(BULMACA).forEach(([r, l]) => LISTE[r].push(...l));

  const CLAUDE_ISLER = {
    makine: ['proje ilerleme raporu', 'statik hesap özeti', 'toplantı tutanağı'],
    elektronik: ['devre test raporu', 'ürün kullanım kılavuzu', 'toplantı tutanağı'],
    bilgisayar: ['yedekleme betiği', 'kod inceleme notları', 'proje ilerleme raporu'],
    mekanik: ['bakım raporu', 'yedek parça sipariş e-postası', 'arıza tutanağı'],
    it: ['sunucu kesintisi açıklaması', 'yeni şifre kuralları duyurusu', 'yedekleme betiği'],
    satis: ['sütölçer teklif e-postası', 'müşteri toplantı daveti', 'fuar sonrası takip e-postası'],
    muhasebe: ['aylık gider raporu', 'ödeme hatırlatma e-postası', 'bütçe özeti'],
    ik: ['iş ilanı metni', 'yeni çalışan karşılama e-postası', 'izin politikası duyurusu'],
  };

  return { ROLLER, LISTE, CLAUDE_ISLER, etkinlikFn(f) { etkinlik = f; } };
})();
