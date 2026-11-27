// =============================================================
// Şaplak - meslekler ve bilgisayar görevleri
// Her görev, aşağıdaki küçük "motorlardan" birini kendi içeriğiyle çalıştırır:
//   eslestir (iki sütunu eşle), sec (doğru olanların hepsini seç), sira (sırayla tıkla),
//   hesap (sayıyı yaz), kaydir (kaydırıcıyı ayarla), yaz (metni aynen yaz), quiz (doğru şık),
//   anahtar (anahtarları desene göre aç/kapat), satir (hatalı satırı bul), talep (istenen numarayı bul),
//   bekle (seç + ilerleme çubuğunu bekle)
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

  const CLAUDE_ISLER = {
    makine: ['proje ilerleme raporu', 'statik hesap özeti', 'toplantı tutanağı'],
    elektronik: ['devre test raporu', 'ürün kullanım kılavuzu', 'toplantı tutanağı'],
    bilgisayar: ['yedekleme betiği', 'kod inceleme notları', 'proje ilerleme raporu'],
    mekanik: ['bakım raporu', 'yedek parça sipariş e-postası', 'arıza tutanağı'],
    it: ['sunucu kesintisi açıklaması', 'yeni şifre kuralları duyurusu', 'yedekleme betiği'],
    satis: ['sütölçer teklif e-postası', 'müşteri toplantı daveti', 'fuar sonrası takip e-postası'],
    muhasebe: ['aylık gider raporu', 'ödeme hatırlatma e-postası', 'bütçe özeti'],
  };

  return { ROLLER, LISTE, CLAUDE_ISLER, etkinlikFn(f) { etkinlik = f; } };
})();
