// =============================================================
// Şaplak - masadaki bilgisayar: masaüstü, iş listesi, rol görevleri ve Claude uygulaması
// Ekran bir HTML katmanıdır; kendi fareni (ya da parmağını) bilgisayarın faresi gibi kullanırsın.
// =============================================================

const PC = (() => {
  const $ = id => document.getElementById(id);
  const kacis = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rnd = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  const karistir = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let kok, pencereler, cb = {}, rol = 'it', isler = [], aktif = null, para = 0;
  const claude = { yaziyor: false, gorev: null, hazir: null, kuyruk: '', hedefEl: null };

  const ROLLER = {
    muhendis: { ad: 'Mühendis', em: '📐', renk: '#3a7ae8' },
    mekanik: { ad: 'Mekanik', em: '🔧', renk: '#e8902a' },
    it: { ad: 'IT', em: '💻', renk: '#2aa860' },
  };
  const GOREVLER = {
    mekanik: [
      { tur: 'kablo', ad: 'Motorun kablolarını bağla', em: '🔌', odul: 70 },
      { tur: 'ariza', ad: 'Aşırı ısınan parçaları bul', em: '🌡️', odul: 60 },
      { tur: 'civata', ad: 'Cıvataları sırayla sık', em: '🔩', odul: 60 },
    ],
    muhendis: [
      { tur: 'hesap', ad: 'Yük hesaplarını yap', em: '🧮', odul: 80 },
      { tur: 'olcu', ad: 'Çizimdeki ölçüyü ayarla', em: '📏', odul: 50 },
      { tur: 'parca', ad: 'Eksik parçaları seç', em: '🧩', odul: 60 },
    ],
    it: [
      { tur: 'port', ad: 'Ağ kablolarını porta tak', em: '🌐', odul: 60 },
      { tur: 'sunucu', ad: 'Çöken sunucuları başlat', em: '🖥️', odul: 80 },
      { tur: 'sifre', ad: 'Şifre sıfırlama talebi', em: '🔑', odul: 70 },
    ],
  };
  const CLAUDE_ISLER = {
    muhendis: ['proje ilerleme raporu', 'statik hesap özeti', 'toplantı tutanağı'],
    mekanik: ['bakım raporu', 'yedek parça sipariş e-postası', 'arıza tutanağı'],
    it: ['sunucu kesintisi açıklaması', 'yeni şifre kuralları duyurusu', 'yedekleme betiği'],
  };
  const CLAUDE_ODUL = 150;

  function kur(r, geri) {
    rol = ROLLER[r] ? r : 'it'; cb = geri || {};
    kok = $('pcEkran');
    kok.innerHTML = `
      <div class="masaustu">
        <button class="ikon" data-ac="isler"><span>📋</span>İşler</button>
        <button class="ikon" data-ac="claude"><span class="claudeLogo">✻</span>Claude</button>
        <button class="ikon" data-ac="cop"><span>🗑️</span>Çöp</button>
        <div class="duvarYazi">${ROLLER[rol].em} ${ROLLER[rol].ad}</div>
      </div>
      <div id="pencereler"></div>
      <div class="gorevCubugu"><span class="baslat">⊞</span><span id="pcCubukIs"></span><span class="sag"><b id="pcPara">0 ₺</b> <span id="pcSaat"></span></span></div>`;
    pencereler = $('pencereler');
    kok.querySelectorAll('[data-ac]').forEach(b => { b.onclick = () => { if (b.dataset.ac === 'isler') islerAc(); else if (b.dataset.ac === 'claude') claudeAc(); else bildir('🗑️ Çöp kutusu boş. Patronun fikirleri gibi.'); }; });
    // her tıklama / tuş = çalışıyorsun
    ['pointerdown', 'keydown'].forEach(t => kok.addEventListener(t, () => cb.etkinlik?.(), true));
    kok.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key.length === 1) Ses.klavye(); });
    isler = [];
    while (isler.length < 3) isler.push(yeniIs());
    claude.yaziyor = false; claude.gorev = null; claude.hazir = null; claude.mesajlar = [];
    aktif = null; para = 0;
    paraGoster(0);
    islerAc();
  }
  function yeniIs() {
    const havuz = GOREVLER[rol].filter(g => !isler.some(i => i.tur === g.tur));
    const g = havuz[Math.floor(Math.random() * havuz.length)] || GOREVLER[rol][0];
    return { ...g, odul: g.odul + rnd(-10, 15) };
  }
  function paraGoster(n) { para = n; const e = $('pcPara'); if (e) e.textContent = n + ' ₺'; }
  function saatCiz(yazi) { const e = $('pcSaat'); if (e) e.textContent = yazi; }
  function bildir(yazi, tur) {
    const d = document.createElement('div'); d.className = 'pcBildirim ' + (tur || ''); d.textContent = yazi;
    kok.appendChild(d); setTimeout(() => d.remove(), 2600);
  }

  // ---------- Pencere ----------
  function pencere(baslik, icerik, sinif = '') {
    pencereler.innerHTML = '';
    const p = document.createElement('div'); p.className = 'pencere ' + sinif;
    p.innerHTML = `<div class="pBaslik"><span>${baslik}</span><button class="pKapat">✕</button></div><div class="pIcerik"></div>`;
    p.querySelector('.pKapat').onclick = () => { aktif = null; pencereler.innerHTML = ''; cubukCiz(); };
    const ic = p.querySelector('.pIcerik');
    if (typeof icerik === 'string') ic.innerHTML = icerik; else ic.appendChild(icerik);
    pencereler.appendChild(p);
    cubukCiz(baslik);
    return ic;
  }
  function cubukCiz(b) { const e = $('pcCubukIs'); if (e) e.innerHTML = b ? `<span class="acik">${b}</span>` : ''; }

  // ---------- İş listesi ----------
  function islerAc() {
    aktif = null;
    const cg = claude.gorev;
    const ic = pencere('📋 İş Listesi', `
      <div class="isListe">
        ${isler.map((g, i) => `<button class="isSatir" data-i="${i}"><span class="isEm">${g.em}</span><span class="isAd">${g.ad}</span><b>+${g.odul} ₺</b></button>`).join('')}
        <button class="isSatir claudeIs" data-c="1"><span class="isEm claudeLogo">✻</span><span class="isAd">${cg ? (claude.hazir ? `Claude'un yazdığı ${kacis(cg)} hazır: gönder!` : claude.yaziyor ? `Claude ${kacis(cg)} yazıyor…` : `Claude'a ${kacis(cg)} yazdır`) : `Claude'a ${kacis(claudeIsSec())} yazdır`}</span><b>+${CLAUDE_ODUL} ₺</b></button>
      </div>
      <p class="pIpucu">💡 Claude yazarken biraz boşta kalırsın… Ama koltuğun boş kalırsa patron görür!</p>`, 'islerP');
    ic.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => isBasla(+b.dataset.i); });
    ic.querySelector('[data-c]').onclick = () => claudeAc();
  }
  function claudeIsSec() { if (!claude.siradaki) { const l = CLAUDE_ISLER[rol]; claude.siradaki = l[Math.floor(Math.random() * l.length)]; } return claude.siradaki; }
  function isBitti(i) {
    const g = isler[i];
    cb.gorevBitti?.(g.odul, g.ad);
    Ses.para();
    bildir(`✅ ${g.ad}: +${g.odul} ₺`, 'iyi');
    isler[i] = yeniIs();
    setTimeout(islerAc, 700);
  }
  function isBasla(i) {
    const g = isler[i];
    aktif = g;
    const f = OYUNLAR[g.tur];
    const ic = pencere(`${g.em} ${g.ad}`, '<div class="mini"></div>', 'isP');
    f(ic.querySelector('.mini'), () => isBitti(i));
  }
  const hataSalla = el => { el.classList.remove('salla'); void el.offsetWidth; el.classList.add('salla'); Ses.hata(); };

  // ---------- Mini görevler ----------
  const RENKLER = [['#e84a3a', 'Kırmızı'], ['#3a7ae8', 'Mavi'], ['#f0c030', 'Sarı'], ['#40b060', 'Yeşil']];
  const OYUNLAR = {
    // Mekanik: soldaki kabloyu sağdaki aynı renkli uca bağla
    kablo(el, bitti) {
      const sag = karistir([0, 1, 2, 3]);
      el.innerHTML = `<p class="mYazi">Soldaki kabloya, sonra sağdaki aynı renk uca tıkla.</p>
        <div class="kablo"><svg class="kabloCiz"></svg>
          <div class="kSol">${RENKLER.map((r, i) => `<button class="uc" data-s="${i}" style="--r:${r[0]}"></button>`).join('')}</div>
          <div class="kMotor">⚙️</div>
          <div class="kSag">${sag.map(i => `<button class="uc" data-g="${i}" style="--r:${RENKLER[i][0]}"></button>`).join('')}</div></div>`;
      let secili = null; const bagli = new Set(); const svg = el.querySelector('svg');
      const ciz = () => {
        const r0 = el.querySelector('.kablo').getBoundingClientRect();
        svg.innerHTML = [...bagli].map(i => { const a = el.querySelector(`[data-s="${i}"]`).getBoundingClientRect(), b = el.querySelector(`[data-g="${i}"]`).getBoundingClientRect(); return `<line x1="${a.left + a.width / 2 - r0.left}" y1="${a.top + a.height / 2 - r0.top}" x2="${b.left + b.width / 2 - r0.left}" y2="${b.top + b.height / 2 - r0.top}" stroke="${RENKLER[i][0]}" stroke-width="7" stroke-linecap="round"/>`; }).join('');
      };
      el.querySelectorAll('[data-s]').forEach(b => { b.onclick = () => { if (bagli.has(+b.dataset.s)) return; el.querySelectorAll('[data-s]').forEach(x => x.classList.remove('sec')); secili = +b.dataset.s; b.classList.add('sec'); Ses.tik(); }; });
      el.querySelectorAll('[data-g]').forEach(b => { b.onclick = () => {
        if (secili === null) return;
        if (+b.dataset.g === secili) { bagli.add(secili); b.classList.add('tamam'); el.querySelector(`[data-s="${secili}"]`).classList.add('tamam'); secili = null; Ses.tik(); ciz(); if (bagli.size === 4) setTimeout(bitti, 300); }
        else { hataSalla(b); }
      }; });
    },
    // Mekanik: sıcaklığı 100 °C üstü olan 2 parçayı bul
    ariza(el, bitti) {
      const P = karistir(['⚙️', '🔩', '🛞', '🔋', '💡', '🧯', '🪛', '⛽', '🔧']);
      const bozuk = new Set(karistir([...Array(9).keys()]).slice(0, 2));
      const isi = P.map((_, i) => bozuk.has(i) ? rnd(104, 135) : rnd(42, 96));
      el.innerHTML = `<p class="mYazi">Sıcaklığı <b>100 °C'nin üstünde</b> olan 2 parçayı bul ve tıkla.</p><div class="ariza">${P.map((p, i) => `<button data-i="${i}"><span>${p}</span><small>${isi[i]} °C</small></button>`).join('')}</div>`;
      let bulunan = 0;
      el.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => {
        if (b.classList.contains('tamam')) return;
        if (bozuk.has(+b.dataset.i)) { b.classList.add('tamam'); Ses.tik(); if (++bulunan === 2) setTimeout(bitti, 300); } else hataSalla(b);
      }; });
    },
    // Mekanik: cıvatalar çapraz sırayla sıkılır (numaralara bak)
    civata(el, bitti) {
      const sira = [1, 4, 2, 5, 3, 6];
      el.innerHTML = `<p class="mYazi">Cıvataları <b>1'den 6'ya</b> sırayla sık.</p><div class="flans">${sira.map((n, i) => { const a = i / 6 * Math.PI * 2 - Math.PI / 2; return `<button data-n="${n}" style="left:${50 + Math.cos(a) * 36}%;top:${50 + Math.sin(a) * 36}%">${n}</button>`; }).join('')}<div class="flansOrta"></div></div>`;
      let beklenen = 1;
      el.querySelectorAll('[data-n]').forEach(b => { b.onclick = () => {
        if (+b.dataset.n === beklenen) { b.classList.add('tamam'); Ses.tik(); if (++beklenen > 6) setTimeout(bitti, 300); } else if (!b.classList.contains('tamam')) hataSalla(b);
      }; });
    },
    // Mühendis: 3 hesap sorusu
    hesap(el, bitti) {
      const sorular = Array.from({ length: 3 }, () => {
        const t = rnd(0, 2);
        if (t === 0) { const a = rnd(12, 48), b = rnd(3, 9); return [`Kiriş yükü: ${a} kN × ${b} m = ?`, a * b]; }
        if (t === 1) { const a = rnd(120, 480), b = rnd(40, 160); return [`Toplam beton: ${a} + ${b} m³ = ?`, a + b]; }
        const b = rnd(3, 9), s = rnd(8, 30); return [`${s * b} ton yük ${b} kolona eşit bölünürse, kolon başına = ?`, s];
      });
      let i = 0;
      const goster = () => {
        el.innerHTML = `<p class="mYazi">Soru ${i + 1} / 3</p><div class="hesap"><div class="soru">${sorular[i][0]}</div><input inputmode="numeric" class="cevap" autocomplete="off"><button class="onay">Onayla</button></div>`;
        const inp = el.querySelector('input'), ok = () => {
          if (+inp.value.trim() === sorular[i][1]) { Ses.tik(); if (++i === 3) bitti(); else goster(); }
          else { hataSalla(inp); inp.select(); }
        };
        el.querySelector('.onay').onclick = ok; inp.onkeydown = e => { if (e.key === 'Enter') ok(); };
        setTimeout(() => inp.focus(), 50);
      };
      goster();
    },
    // Mühendis: kaydırıcıyla ölçüyü tam ayarla
    olcu(el, bitti) {
      const hedef = rnd(60, 280);
      el.innerHTML = `<p class="mYazi">Parçanın boyunu tam <b>${hedef} mm</b> yap (±2).</p><div class="olcu"><div class="olcuParca"><div class="olcuCubuk"></div></div><div class="olcuDeger">0 mm</div><input type="range" min="0" max="300" value="${rnd(0, 300)}"><button class="onay">Onayla</button></div>`;
      const r = el.querySelector('input'), c = el.querySelector('.olcuCubuk'), d = el.querySelector('.olcuDeger');
      const ciz = () => { c.style.width = (r.value / 300 * 100) + '%'; d.textContent = r.value + ' mm'; };
      r.oninput = () => { ciz(); cb.etkinlik?.(); }; ciz();
      el.querySelector('.onay').onclick = () => { if (Math.abs(r.value - hedef) <= 2) bitti(); else hataSalla(d); };
    },
    // Mühendis: çizimde istenen 3 parçayı seç
    parca(el, bitti) {
      const S = ['⚪', '🟥', '🔺', '⬛', '🔷', '⭐', '🟢', '🟨'];
      const istenen = new Set(karistir([...S]).slice(0, 3));
      el.innerHTML = `<p class="mYazi">Teknik çizimde eksik olan parçaları seç:</p><div class="cizim">${[...istenen].map(s => `<span class="golge">${s}</span>`).join('')}</div><div class="parcalar">${karistir([...S]).map(s => `<button data-s="${s}">${s}</button>`).join('')}</div>`;
      let n = 0;
      el.querySelectorAll('[data-s]').forEach(b => { b.onclick = () => {
        if (b.classList.contains('tamam')) return;
        if (istenen.has(b.dataset.s)) { b.classList.add('tamam'); el.querySelectorAll('.golge').forEach(g => { if (g.textContent === b.dataset.s) g.classList.add('dolu'); }); Ses.tik(); if (++n === 3) setTimeout(bitti, 300); } else hataSalla(b);
      }; });
    },
    // IT: talepteki port numarasına kabloyu tak (3 kez)
    port(el, bitti) {
      const talepler = karistir([...Array(12).keys()].map(i => i + 1)).slice(0, 3);
      let i = 0;
      el.innerHTML = `<p class="mYazi">Talep: <b class="talep"></b></p><div class="portlar">${Array.from({ length: 12 }, (_, k) => `<button data-p="${k + 1}"><span>${k + 1}</span></button>`).join('')}</div>`;
      const yaz = () => { el.querySelector('.talep').textContent = `Muhasebe bilgisayarını PORT ${talepler[i]}'e tak (${i + 1}/3)`; };
      yaz();
      el.querySelectorAll('[data-p]').forEach(b => { b.onclick = () => {
        if (+b.dataset.p === talepler[i]) { b.classList.add('tamam'); Ses.tik(); if (++i === 3) setTimeout(bitti, 300); else yaz(); } else if (!b.classList.contains('tamam')) hataSalla(b);
      }; });
    },
    // IT: kırmızı ışıklı sunucuları seç, sonra yeniden başlat (bekle)
    sunucu(el, bitti) {
      const bozuk = new Set(karistir([...Array(8).keys()]).slice(0, 3));
      el.innerHTML = `<p class="mYazi">Kırmızı ışığı yanan sunucuları seç, sonra <b>Yeniden başlat</b>.</p><div class="sunucular">${Array.from({ length: 8 }, (_, k) => `<button data-s="${k}"><i class="${bozuk.has(k) ? 'kirmizi' : 'yesil'}"></i>SRV-0${k + 1}</button>`).join('')}</div><button class="onay">🔄 Yeniden başlat</button><div class="ilerleCubuk"><div></div></div>`;
      const sec = new Set();
      el.querySelectorAll('[data-s]').forEach(b => { b.onclick = () => { const k = +b.dataset.s; if (sec.has(k)) { sec.delete(k); b.classList.remove('sec'); } else { sec.add(k); b.classList.add('sec'); } Ses.tik(); }; });
      el.querySelector('.onay').onclick = () => {
        const dogru = sec.size === 3 && [...sec].every(k => bozuk.has(k));
        if (!dogru) return hataSalla(el.querySelector('.sunucular'));
        const c = el.querySelector('.ilerleCubuk div'); let p = 0;
        el.querySelector('.onay').disabled = true;
        const z = setInterval(() => { if (!el.isConnected) return clearInterval(z); p += 4; c.style.width = p + '%'; cb.etkinlik?.(); if (p >= 100) { clearInterval(z); el.querySelectorAll('i.kirmizi').forEach(i => i.className = 'yesil'); setTimeout(bitti, 300); } }, 120);
      };
    },
    // IT: yeni şifreyi aynen yaz
    sifre(el, bitti) {
      const k = ['Kedi', 'Simit', 'Lahmacun', 'Patron', 'Kahve', 'Ayran', 'Pide', 'Martı'][rnd(0, 7)];
      const sifre = `${k}-${rnd(100, 999)}${'!?#*'[rnd(0, 3)]}`;
      el.innerHTML = `<p class="mYazi">Ahmet Bey şifresini unutmuş 🙄 Yeni şifreyi aynen yaz:</p><div class="hesap"><div class="soru sifreYazi">${sifre}</div><input class="cevap" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="onay">Sıfırla</button></div>`;
      const inp = el.querySelector('input'), ok = () => { if (inp.value === sifre) bitti(); else { hataSalla(inp); } };
      el.querySelector('.onay').onclick = ok; inp.onkeydown = e => { if (e.key === 'Enter') ok(); };
      setTimeout(() => inp.focus(), 50);
    },
  };

  // ---------- Claude ----------
  function claudeAc() {
    aktif = 'claude';
    const ic = pencere('<span class="claudeLogo">✻</span> Claude', `
      <div class="cMesajlar"></div>
      <div class="cAlt">
        <div class="cGorev"></div>
        <div class="cGiris"><textarea rows="2" placeholder="Claude'a bir şey yaz…" spellcheck="false"></textarea><button class="cGonder" title="Gönder">➤</button></div>
      </div>`, 'claudeP');
    const ta = ic.querySelector('textarea');
    const gonder = () => { const y = ta.value.trim(); if (!y || claude.yaziyor) return; ta.value = ''; soru(y); };
    ic.querySelector('.cGonder').onclick = gonder;
    ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); gonder(); } };
    claudeCiz();
    setTimeout(() => ta.focus(), 50);
  }
  function claudeCiz() {
    if (aktif !== 'claude') return;
    const m = pencereler.querySelector('.cMesajlar'); if (!m) return;
    if (!claude.mesajlar.length) m.innerHTML = `<div class="cHos"><span class="claudeLogo buyuk">✻</span><div>Merhaba! Bugün sana nasıl yardımcı olabilirim?</div></div>`;
    else m.innerHTML = claude.mesajlar.map(x => `<div class="cMsj ${x.kim}">${x.kim === 'claude' ? '<span class="claudeLogo">✻</span>' : ''}<div class="cBalon">${bicimle(x.yazi)}${x === claude.akan ? '<span class="imlec">▍</span>' : ''}</div></div>`).join('');
    m.scrollTop = m.scrollHeight;
    const g = pencereler.querySelector('.cGorev');
    const is = claude.gorev || claudeIsSec();
    if (claude.hazir) g.innerHTML = `<button class="cTeslim">📤 ${kacis(is)} hazır, patrona gönder! (+${CLAUDE_ODUL} ₺)</button>`;
    else if (claude.yaziyor) g.innerHTML = `<span class="cDurum">✻ Claude yazıyor… (koltuğunda otur ki patron çalıştığını sansın 😉)</span>`;
    else g.innerHTML = `<span class="cDurum">📌 Görev: Claude'a <b>${kacis(is)}</b> yazdır. Ne istediğini yazıp gönder.</span>`;
    const t = g.querySelector('.cTeslim'); if (t) t.onclick = teslim;
  }
  const bicimle = s => kacis(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\n/g, '<br>');
  function soru(yazi) {
    claude.mesajlar.push({ kim: 'ben', yazi });
    const is = claude.gorev || claudeIsSec();
    // görevle ilgili mi? (kelime geçmese de Claude anlayışlıdır: ilk istek görevi başlatır)
    const gorevli = !claude.gorev && !claude.hazir;
    let cevap;
    if (gorevli) { claude.gorev = is; cevap = metinYaz(is, yazi); }
    else cevap = sohbet(yazi);
    const msj = { kim: 'claude', yazi: '' };
    claude.mesajlar.push(msj); claude.akan = msj; claude.kuyruk = cevap; claude.yaziyor = true; claude.gorevli = gorevli;
    cb.claude?.(true);
    claudeCiz();
  }
  // Her kare çağrılır: Claude harf harf yazar
  let birikim = 0, sesSay = 0;
  function kare(dt) {
    if (!claude.yaziyor) return;
    birikim += dt * 26;   // saniyede ~26 harf
    let n = Math.floor(birikim); if (!n) return; birikim -= n;
    const msj = claude.akan;
    msj.yazi += claude.kuyruk.slice(0, n); claude.kuyruk = claude.kuyruk.slice(n);
    if (++sesSay % 3 === 0 && aktifMi()) Ses.klavye();
    if (!claude.kuyruk) {
      claude.yaziyor = false; claude.akan = null;
      if (claude.gorevli) { claude.hazir = true; Ses.bildirim(); if (!aktifMi()) cb.bildirim?.(`✻ Claude ${claude.gorev} yazmayı bitirdi! Bilgisayara dön, gönder.`); }
      cb.claude?.(false);
    }
    if (aktif === 'claude') claudeCiz();
  }
  let aktifMi = () => true;
  function teslim() {
    if (!claude.hazir) return;
    cb.gorevBitti?.(CLAUDE_ODUL, `Claude: ${claude.gorev}`);
    Ses.para(); bildir(`📤 ${claude.gorev} gönderildi: +${CLAUDE_ODUL} ₺`, 'iyi');
    claude.hazir = false; claude.gorev = null; claude.siradaki = null; claude.mesajlar = [];
    claudeCiz();
  }
  function metinYaz(is, istek) {
    const kisa = istek.length > 60 ? istek.slice(0, 57) + '…' : istek;
    const sablon = {
      'proje ilerleme raporu': `Tabii, hemen hazırlıyorum! İşte **Proje İlerleme Raporu**:\n\n**1. Genel durum:** Proje planlanan takvimin %94'ünde ilerliyor. Temel betonu döküldü, kolon donatıları tamamlandı.\n**2. Riskler:** Kahve makinesinin bozulması ekip verimini %30 düşürebilir.\n**3. Sonraki adımlar:** Çatı statiği bu hafta onaylanacak, malzeme siparişi verilecek.\n\nİstersen tabloya da dökebilirim. 📊`,
      'statik hesap özeti': `Elbette! **Statik Hesap Özeti**:\n\n• Kiriş açıklığı: 6,2 m — sehim sınırın altında ✅\n• Kolon yükleri: en büyük 420 kN (K-7)\n• Deprem yönetmeliğine uygunluk: sağlanıyor\n• Not: K-7 kolonu biraz kalınlaştırılırsa içimiz daha rahat eder.\n\nHesap tablolarını da ekleyeyim mi?`,
      'toplantı tutanağı': `Hazır! **Toplantı Tutanağı**\n\n**Katılanlar:** Tüm ekip (Patron 12 dk geç kaldı)\n**Konuşulanlar:**\n1. Teslim tarihi bir hafta öne alındı. 😬\n2. Öğle arası 45 dakikaya indirildi.\n3. Ofiste "bir şey" şakırdıyor, kaynağı bulunamadı.\n**Kararlar:** Herkes daha çok çalışacak.\n\nBaşka eklemek istediğin bir madde var mı?`,
      'bakım raporu': `Tabii! **Aylık Bakım Raporu**\n\n• Pompa P-3: rulman sesi var, yağlandı 🛢️\n• Kompresör: filtre değişti, basınç normal\n• Konveyör bandı: gerginlik ayarlandı\n• Forklift: kornası hâlâ "düt düt" yerine "vıık" diyor\n\nGenel durum: **iyi**. Gelecek ay kayış değişimi öneriyorum.`,
      'yedek parça sipariş e-postası': `Hemen yazıyorum:\n\n**Konu:** Acil yedek parça siparişi\n\nMerhaba,\nAşağıdaki parçaları en kısa sürede göndermenizi rica ederiz:\n• 6205 rulman × 4\n• V kayışı B-48 × 2\n• Hidrolik conta seti × 1\n\nFatura bilgilerimiz ektedir. Şimdiden teşekkürler!\nSaygılarımla 🔧`,
      'arıza tutanağı': `Tabii! **Arıza Tutanağı**\n\n**Makine:** CNC-2\n**Saat:** 10:47\n**Belirti:** Makine çalışırken garip bir "şap" sesi duyuldu.\n**İnceleme:** Sesin makineden değil, ofisten geldiği anlaşıldı. 🤔\n**Yapılan işlem:** Kesici uç değiştirildi, test edildi.\n**Sonuç:** Makine çalışıyor.`,
      'sunucu kesintisi açıklaması': `Elbette, kullanıcı dostu bir açıklama yazdım:\n\n**Konu:** Bu sabahki kesinti hakkında\n\nDeğerli çalışma arkadaşlarımız,\nSaat 09:12–09:40 arasında e-posta sunucumuz kısa süreli erişilemez oldu. Sorun bir güncellemeden kaynaklandı ve **çözüldü** ✅\nVerilerde kayıp yoktur. Anlayışınız için teşekkür ederiz.\n\nBilgi İşlem Ekibi 💻`,
      'yeni şifre kuralları duyurusu': `Hazır! 🔐 **Yeni Şifre Kuralları**\n\n1. En az 12 karakter olmalı.\n2. Büyük harf, küçük harf, sayı ve sembol içermeli.\n3. "123456" ve "patron123" artık **yasak**.\n4. Şifreler 90 günde bir değişecek.\n5. Şifreni ekranın kenarına yapıştırma. Evet, sana diyorum. 🙂`,
      'yedekleme betiği': `Tabii! İşte basit bir yedekleme betiği:\n\n\`#!/bin/bash\`\n\`tarih=$(date +%F)\`\n\`tar -czf /yedek/ofis-$tarih.tar.gz /veriler\`\n\`find /yedek -mtime +30 -delete\`\n\nBu betik her gün verileri sıkıştırıp yedekler ve 30 günden eski yedekleri siler. Cron'a eklemek için: \`0 2 * * * /betik.sh\` ✅`,
    };
    return (sablon[is] || `Tabii, hemen hazırlıyorum: **${is}**.\n\nİsteğin: "${kisa}"\n\nGerekli bilgileri topladım, düzenledim ve özetledim. Umarım işini görür! ✨`);
  }
  function sohbet(yazi) {
    const y = yazi.toLocaleLowerCase('tr');
    if (/şaplak|saplak|ense/.test(y)) return 'Çalışma arkadaşlarına şaplak atmayı öneremem 😅 Ama iş listendeki görevlerde yardımcı olabilirim!';
    if (/patron/.test(y)) return 'Patronun şu an arkası dönük olabilir… ama yine de çalışıyor görünmekte fayda var. 😉';
    if (/merhaba|selam/.test(y)) return 'Merhaba! İş listende bekleyen görevler var, birlikte halledelim mi?';
    if (claude.hazir) return 'Yazdığım metin hazır duruyor; aşağıdaki **Gönder** düğmesiyle patrona yollayabilirsin! 📤';
    return ['Güzel soru! Bunu adım adım düşünelim: önce iş listesine bakalım. 🙂', 'Elbette yardımcı olabilirim. Biraz daha ayrıntı verir misin?', 'Anladım! Bu konuda sana birkaç öneri sunabilirim: bol su iç, sık mola ver, arkanı kolla. 👀'][rnd(0, 2)];
  }

  return {
    kur, kare, paraGoster, saatCiz, bildir, ROLLER,
    get claudeYaziyor() { return claude.yaziyor; },
    aktiflikFn(f) { aktifMi = f; },
  };
})();
