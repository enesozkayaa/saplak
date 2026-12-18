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
  // Genel görevler (rol listesi + Claude işleri) gün boyu TEKRAR GELMEZ: biten listeden silinir, hepsi bitince iş kalmaz.
  // Sonradan gelen işler (e-posta görevi, yazıcı çıktısı, acil iş, toplantı, 3D baskı, telefon) ara sıra gelmeye devam eder.
  let yapilan = new Set(), claudeYapilan = new Set(), gelenT = 0, hepsiBittiDendi = false;
  const ozelIs = g => g && (g.mail || g.yazdir);
  const claude = { yaziyor: false, gorev: null, hazir: null, kuyruk: '', hedefEl: null };

  const ROLLER = Gorevler.ROLLER, GOREVLER = Gorevler.LISTE, CLAUDE_ISLER = Gorevler.CLAUDE_ISLER;
  const IS_SAYI = 8;   // iş listesinde aynı anda kaç iş görünür
  const CLAUDE_ODUL = 150;

  function kur(r, geri) {
    rol = ROLLER[r] ? r : 'it'; cb = geri || {};
    Gorevler.etkinlikFn(() => cb.etkinlik?.());
    kok = $('pcEkran');
    kok.innerHTML = `
      <div class="masaustu">
        <button class="ikon" data-ac="isler"><span>📋</span>İşler</button>
        <button class="ikon" data-ac="claude"><span class="claudeLogo">✻</span>Claude</button>
        <button class="ikon" data-ac="posta"><span>📧</span>Posta<i id="postaRozet" class="rozet gizli">0</i></button>
        <button class="ikon" data-ac="chrome"><span class="tarayiciIkon">🌐</span>Chrome</button>
        <button class="ikon" data-ac="cop"><span>🗑️</span>Çöp</button>
        <div class="duvarYazi">${ROLLER[rol].em} ${ROLLER[rol].ad}</div>
      </div>
      <div id="pencereler"></div>
      <div class="gorevCubugu"><span class="baslat">⊞</span><span id="pcCubukIs"></span><span class="sag"><b id="pcPara">0 ₺</b> <span id="pcSaat"></span></span></div>`;
    pencereler = $('pencereler');
    kok.querySelectorAll('[data-ac]').forEach(b => { b.onclick = () => { if (b.dataset.ac === 'isler') islerAc(); else if (b.dataset.ac === 'claude') claudeAc(); else if (b.dataset.ac === 'posta') postaAc(); else if (b.dataset.ac === 'chrome') chromeAc(); else bildir('🗑️ Çöp kutusu boş. Patronun fikirleri gibi.'); }; });
    // her tıklama / tuş = çalışıyorsun
    ['pointerdown', 'keydown'].forEach(t => kok.addEventListener(t, () => cb.etkinlik?.(), true));
    kok.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key.length === 1) Ses.klavye(); });
    isler = []; yapilan = new Set(); claudeYapilan = new Set(); hepsiBittiDendi = false;
    gelenT = performance.now() + rnd(15, 30) * 1000;
    doldur();
    claude.yaziyor = false; claude.gorev = null; claude.hazir = null; claude.mesajlar = [];
    aktif = null; para = 0;
    paraGoster(0);
    mailler = []; toplanti = { durum: 'yok' }; acil = null; mailSonKontrol = 0;
    mailEkle({ kimden: 'İnsan Kaynakları', eposta: 'ik' + (cb.alan?.() || '@sirket.com'), konu: `${cb.sirketAd?.() || 'Şirket'} ailesine hoş geldin! 👋`, metin: 'Mesai 08:00\'de başlar, 17:00\'de biter. 12:00-13:00 öğle arası (Metin Usta Kebap geliyor 🥙).\nİş listesindeki görevleri yap, Claude\'u kullan, patronu kızdırma.\nVe lütfen ofiste şaplak atmayın. 🙏' }, true);
    islerAc();
  }

  // ---------- Posta ve online toplantı ----------
  let mailler = [], toplanti = { durum: 'yok' };   // durum: yok → davet → acik → katildi → bitti
  const dkYazi = dk => `${String(Math.floor(dk / 60)).padStart(2, '0')}:${String(dk % 60).padStart(2, '0')}`;
  function rozetCiz() { const n = mailler.filter(m => !m.okundu).length, e = $('postaRozet'); if (e) { e.textContent = n; e.classList.toggle('gizli', !n); } }
  function mailEkle(m, sessiz) { mailler.unshift({ ...m, okundu: false }); rozetCiz(); if (!sessiz) { bildir('📧 Yeni e-posta: ' + m.konu); if (aktif === 'posta') postaAc(); } }
  function postaAc(secili = 0) {
    aktif = 'posta';
    const m = mailler[secili];
    const ic = pencere('📧 Posta', `<div class="postaUst"><span>📮 <span class="eposta">${kacis(cb.benimEposta?.() || '')}</span></span><button class="yeniMail">✉️ Yeni e-posta</button></div><div class="posta"><div class="pListe">${mailler.map((x, i) => `<button data-m="${i}" class="${i === secili ? 'secili' : ''} ${x.okundu ? '' : 'yeni'}"><b>${kacis(x.kimden)}</b><span>${kacis(x.konu)}</span></button>`).join('')}</div><div class="pOku"></div></div>`, 'postaP');
    ic.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => postaAc(+b.dataset.m); });
    ic.querySelector('.yeniMail').onclick = () => mailYaz();
    if (m) {
      m.okundu = true; rozetCiz();
      const o = ic.querySelector('.pOku');
      o.innerHTML = `<div class="pUst"><b>${kacis(m.konu)}</b><small>Kimden: ${kacis(m.kimden)}${m.eposta ? ` &lt;<span class="eposta">${kacis(m.eposta)}</span>&gt;` : ''}${m.dk != null ? ` · ${dkYazi(m.dk)}` : ''}</small></div><div class="pMetin">${kacis(m.metin).replace(/\n/g, '<br>')}</div>`;
      if (m.toplanti) {
        const d = document.createElement('div'); d.className = 'pToplanti';
        const T = toplanti;
        if (T.durum === 'davet') d.innerHTML = `<button disabled>📹 Toplantıya katıl</button><small>Toplantı saat ${dkYazi(T.basDk)}'de başlayınca bu düğme açılır.</small>`;
        else if (T.durum === 'acik') d.innerHTML = `<button class="katil">📹 Toplantıya katıl</button><small>Toplantı başladı! Katılmazsan maaşından ${200} ₺ kesilir.</small>`;
        else if (T.durum === 'katildi') d.innerHTML = `<button class="goster">📹 Toplantıyı göster</button><small>✅ Toplantıdasın. Bitene kadar masandan kalkma!</small>`;
        else d.innerHTML = `<small>Bu toplantı bitti.</small>`;
        o.appendChild(d);
        d.querySelector('.katil')?.addEventListener('click', () => { cb.toplantiKatil?.(); });
        d.querySelector('.goster')?.addEventListener('click', () => toplantiAc());
      }
    }
  }
  // motor → oyun → PC
  function toplantiDavet(basDk, sonDk) {
    toplanti = { durum: 'davet', basDk, sonDk };
    const P = cb.patron?.() || { ad: 'Patron', eposta: '' };
    mailEkle({ kimden: P.ad, eposta: P.eposta, konu: `📹 Online toplantı: bugün ${dkYazi(basDk)}`, toplanti: true,
      metin: `Merhaba ekip,\nBugün saat ${dkYazi(basDk)} - ${dkYazi(sonDk)} arası ONLINE toplantı yapacağız. Gündem: çeyrek hedefleri ve verimlilik.\nSaati gelince bu e-postadaki "Toplantıya katıl" düğmesine basın.\nKatılan herkese prim var (+150 ₺). Katılmayanın maaşından keserim (−200 ₺)!\nToplantı bitene kadar kimse masasından kalkmasın.\n\n${P.ad}` });
  }
  function toplantiBasladi() { toplanti.durum = 'acik'; if (aktif === 'posta') postaAc(mailler.findIndex(m => m.toplanti)); }
  function toplantiKatildi() { toplanti.durum = 'katildi'; toplantiAc(); }
  function toplantiDustu() { if (toplanti.durum === 'katildi') toplanti.durum = 'acik'; if (aktif === 'toplanti') postaAc(mailler.findIndex(m => m.toplanti)); }
  function toplantiBitti() { toplanti.durum = 'bitti'; if (aktif === 'toplanti') islerAc(); }
  const PATRON_SOZ = ['Herkes beni duyuyor mu? Mikrofonlar kapalı olsun.', 'Bu çeyrek hedefimiz %200 büyüme!', 'Sütölçer satışları güzel gidiyor, devam!', 'Kamerası kapalı olanları görüyorum…', 'Kahve molalarını kısaltıyoruz.', 'Sorusu olan? … Yok. Güzel.', 'Raporları cuma gününe kadar bekliyorum.', 'Bir de ofiste garip sesler duyuyorum… şaplak gibi?'];
  function toplantiAc() {
    aktif = 'toplanti';
    const kisiler = cb.toplantiKisiler?.() || [];
    const ic = pencere('📹 Online Toplantı · Çeyrek hedefleri', `<div class="toplanti"><div class="tGrid"><div class="tKutu patronK"><span class="tYuz">👔</span><b>${kacis(cb.patron?.().ad || 'Patron')}</b><i class="konusuyor">🔊</i></div>${kisiler.map(k => `<div class="tKutu ${k.ben ? 'benK' : ''}">${k.resim ? `<img src="${k.resim}" alt="">` : '<span class="tYuz">🙂</span>'}<b>${kacis(k.ad)}${k.ben ? ' (sen)' : ''}</b></div>`).join('')}</div><div class="tAltyazi">…</div><div class="tAlt">🎤 Sessiz · 📷 Kapalı · ✅ Toplantıdasın, masandan kalkma!</div></div>`, 'toplantiP');
    const a = ic.querySelector('.tAltyazi'); let i = Math.floor(Math.random() * PATRON_SOZ.length);
    const yaz = () => { a.textContent = (cb.patron?.().ad || 'Patron') + ': "' + PATRON_SOZ[i++ % PATRON_SOZ.length] + '"'; };
    yaz(); const z = setInterval(() => { if (!a.isConnected) return clearInterval(z); yaz(); }, 3200);
  }
  // ---------- E-posta yazma ----------
  const MAIL_KONULAR = ['Haftalık rapor', 'Toplantı notları', 'Sütölçer teklifi', 'Fatura onayı', 'İzin talebi', 'Proje planı', 'Müşteri listesi', 'Bakım takvimi', 'Fan siparişi', 'Küpe stok durumu', 'Bütçe özeti', 'Kebap siparişi'];
  const sade = s => String(s || '').toLocaleLowerCase('tr').replace(/[^a-zçğıöşü0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  function mailYaz(gorev) {
    aktif = 'yaz';
    const kisiler = cb.mailKisileri?.() || [];
    let secili = null;
    const ic = pencere('✉️ Yeni e-posta', `
      ${gorev ? `<div class="mailGorev">📌 Görev: <b>${kacis(gorev.kimeAd)}</b> kişisine konusu <b>"${kacis(gorev.konu)}"</b> olan bir e-posta gönder (⏰ en geç ${dkYazi(gorev.sonDk)}) · +${gorev.odul} ₺</div>` : ''}
      <div class="mailForm">
        <div class="mSatir"><span>Kimden:</span><span class="eposta">${kacis(cb.benimEposta?.() || '')}</span></div>
        <div class="mSatir"><span>Kime:</span><div class="kimeListe">${kisiler.map((k, i) => `<button data-k="${i}">${k.patron ? '👔 ' : ''}${kacis(k.ad)}<small class="eposta">${kacis(k.eposta)}</small></button>`).join('') || '<small>Gönderilecek kimse yok.</small>'}</div></div>
        <div class="mSatir"><span>Konu:</span><input class="mKonu" maxlength="60" autocomplete="off" placeholder="Konu"></div>
        <textarea class="mMetin" rows="4" maxlength="400" placeholder="Mesajını yaz…"></textarea>
        <div class="mAlt"><button class="mIptal">↩ Posta</button><button class="mGonder onay">📤 Gönder</button></div>
      </div>`, 'postaP yazP');
    ic.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => { secili = kisiler[+b.dataset.k]; ic.querySelectorAll('[data-k]').forEach(x => x.classList.toggle('secili', x === b)); Ses.tik(); }; });
    ic.querySelector('.mIptal').onclick = () => postaAc();
    ic.querySelector('.mGonder').onclick = () => {
      const konu = ic.querySelector('.mKonu').value.trim(), metin = ic.querySelector('.mMetin').value;
      if (!secili) { bildir('✋ Önce kime gideceğini seç.'); Ses.hata(); return; }
      if (!konu) { bildir('✋ Konu yazmadın.'); Ses.hata(); ic.querySelector('.mKonu').focus(); return; }
      cb.mailGonder?.(secili.no, konu, metin);
      Ses.bildirim(); bildir(`📤 Gönderildi: ${secili.ad} — "${konu}"`, 'iyi');
      // e-posta görevi tuttu mu? (doğru kişi + konuda istenen ifade + saatinde)
      const simdi = cb.saatDk?.() ?? 0;
      const i = isler.findIndex(g => g && g.mail && g.kime === secili.no && sade(konu).includes(sade(g.konu)) && simdi <= g.sonDk);
      if (i >= 0) isBitti(i); else setTimeout(() => postaAc(), 500);
    };
    setTimeout(() => ic.querySelector('.mKonu')?.focus(), 50);
  }
  // E-posta görevi: listeden seçilen birine, belli saate kadar, belli konuda e-posta
  function mailIsYap() {
    const kisiler = cb.mailKisileri?.() || [];
    if (!kisiler.length || !cb.saatDk) return null;
    const k = kisiler[Math.floor(Math.random() * kisiler.length)], simdi = cb.saatDk();
    const sonDk = Math.min(16 * 60 + 55, Math.ceil((simdi + 60 + rnd(0, 60)) / 5) * 5);
    if (sonDk <= simdi + 20) return null;
    const konu = MAIL_KONULAR[Math.floor(Math.random() * MAIL_KONULAR.length)];
    return { mail: true, em: '📧', kime: k.no, kimeAd: k.ad, konu, sonDk, odul: rnd(70, 95) + (k.patron ? 20 : 0), ad: `${k.ad} için "${konu}" e-postası` };
  }
  let mailSonKontrol = 0;
  function mailGorevKontrol() {   // süresi geçen e-posta görevi yenisiyle değişir
    if (!cb.saatDk || performance.now() - mailSonKontrol < 1000) return; mailSonKontrol = performance.now();
    const simdi = cb.saatDk(); let degisti = false;
    isler.forEach((g, i) => { if (g && g.mail && simdi > g.sonDk) { bildir(`⌛ "${g.konu}" e-postasının süresi geçti.`); isler[i] = null; degisti = true; } });
    if (gelenKontrol()) degisti = true;
    if (degisti && aktif === null) islerAc();
  }
  // Ara sıra yeni "gelen iş": e-posta görevi (herkes), yazıcı çıktısı (İK). Aynı anda en fazla 2'şer.
  function gelenKontrol() {
    if (performance.now() < gelenT || kok?.querySelector('.molaKapak')) return false;
    gelenT = performance.now() + rnd(35, 70) * 1000;
    let y = null;
    if (rol === 'ik' && isler.filter(g => g && g.yazdir).length < 2 && Math.random() < 0.5) y = yazdirIsYap();
    else if (isler.filter(g => g && g.mail).length < 2) y = mailIsYap();
    if (!y) return false;
    yerlestir(y); Ses.bildirim(); bildir(`📥 Yeni iş geldi: ${y.ad}`);
    if (!aktifMi()) cb.bildirim?.(`📥 Bilgisayarına yeni iş geldi: ${y.ad}`);
    return true;
  }
  function yerlestir(y) { const bos = isler.indexOf(null); if (bos >= 0) isler[bos] = y; else isler.push(y); }
  // görünen genel iş sayısını IS_SAYI'ya tamamla (havuzda iş kaldıkça)
  function doldur() {
    while (isler.filter(g => g && !ozelIs(g)).length < IS_SAYI) { const y = yeniIs(); if (!y) break; yerlestir(y); }
  }
  // ---------- Yazıcı görevleri (İnsan Kaynakları) ----------
  // 1) yazıcıya kağıt koy  2) bilgisayardan Yazdır  3) yazıcıya gidip çıktını al → para (oda sahibi öder)
  const BELGELER = ['İş sözleşmesi', 'İzin formu', 'Bordro', 'Performans raporu', 'Eğitim sertifikası', 'Zimmet tutanağı', 'Mesai çizelgesi'];
  function yazdirIsYap() {
    const belge = BELGELER.filter(b => !isler.some(g => g && g.belge === b))[Math.floor(Math.random() * 4)] || BELGELER[rnd(0, BELGELER.length - 1)];
    return { yazdir: true, em: '🖨️', belge, durum: 'bekliyor', odul: rnd(80, 110), ad: `"${belge}" çıktısı al` };
  }
  const YAZDIR_DURUM = { bekliyor: '', gonderildi: '⏳ gönderiliyor…', yaziliyor: '🖨️ yazdırılıyor…', hazir: '📄 yazıcıda seni bekliyor!' };
  let acikYazdir = null;
  function yazdirAc(i) {
    const g = isler[i]; aktif = 'yazdir'; acikYazdir = i;
    const kagit = cb.yaziciKagit?.() ?? 0;
    const ic = pencere(`🖨️ ${kacis(g.belge)} çıktısı`, `
      <div class="yazdir">
        <div class="ydBelge">📄 <b>${kacis(g.belge)}</b>.pdf · 1 sayfa</div>
        <ol class="ydAdim">
          <li class="${kagit > 0 ? 'tamam' : ''}">Yazıcıya kağıt koy <small>(yazıcının önünde <b>E</b>) · yazıcıda kağıt: <b class="ydKagit">${kagit}</b></small></li>
          <li class="${g.durum !== 'bekliyor' ? 'tamam' : ''}">Buradan <b>Yazdır</b>'a bas</li>
          <li class="${g.durum === 'hazir' ? 'simdi' : ''}">Yazıcıya git, <b>E</b> ile çıktını al → <b>+${g.odul} ₺</b></li>
        </ol>
        ${g.durum !== 'bekliyor' ? `<p class="ydDurum">${YAZDIR_DURUM[g.durum]}</p>` : '<button class="onay ydTus">🖨️ Yazdır</button>'}
      </div>`, 'isP');
    const t = ic.querySelector('.ydTus');
    if (t) t.onclick = () => {
      if ((cb.yaziciKagit?.() ?? 0) <= 0) { bildir('🖨️ Yazıcıda kağıt yok! Önce kalk, yazıcıya git ve E ile kağıt koy.'); Ses.hata(); return; }
      g.durum = 'gonderildi'; cb.yazdir?.(g.belge, g.odul); Ses.tik(); yazdirAc(i);
    };
  }
  function yazdirDurum(belge, durum, odul) {
    const i = isler.findIndex(g => g && g.yazdir && g.belge === belge && g.durum !== 'bekliyor') ;
    const j = i >= 0 ? i : isler.findIndex(g => g && g.yazdir && g.belge === belge);
    if (j < 0) return;
    const g = isler[j];
    if (durum === 'alindi') {
      Ses.para(); bildir(`✅ "${belge}" çıktısı alındı: +${odul ?? g.odul} ₺`, 'iyi');
      isler[j] = null;
      if (aktif === null || aktif === 'yazdir') islerAc();
      return;
    }
    g.durum = durum;
    if (aktif === 'yazdir') yazdirAc(j); else if (aktif === null) islerAc();
  }
  // ---------- 3D yazıcı (Makine Mühendisi koyar, Mekanik çıkarır; biri yoksa diğeri ikisini de yapar) ----------
  const ROL_AD = { makine: 'Makine Mühendisi', mekanik: 'Mekanik' };
  function baskiBilgi() { const B = cb.baski?.(); return B && (rol === 'makine' || rol === 'mekanik') && (B.koyucu || B.alici) ? B : null; }
  function baskiSatir() {
    const B = baskiBilgi(); if (!B) return '';
    let yazi, odul = '';
    if (B.durum === 'bos') { if (rol === B.koyucu) { yazi = '<b>3D yazıcıda parça bas:</b> kalk, 3D yazıcıya git, E ile parçayı koy'; odul = `+${B.koyOdul + (rol === B.alici ? B.alOdul : 0)} ₺`; } else { yazi = `3D yazıcı boş — ${ROL_AD[B.koyucu]} parça koyunca, çıkan parçayı sen alacaksın`; odul = `+${B.alOdul} ₺`; } }
    else if (B.durum === 'basiyor') yazi = `"${kacis(B.parca)}" basılıyor… <small class="sonSaat">⏳ bitiş ${dkYazi(B.bitDk)}</small>`;
    else if (rol === B.alici) { yazi = `<b>"${kacis(B.parca)}" çıktı!</b> Kalk, 3D yazıcıya git, E ile parçayı al`; odul = `+${B.alOdul + (B.koyan === B.benNo ? B.koyOdul : 0)} ₺`; }
    else yazi = `"${kacis(B.parca)}" çıktı, ${ROL_AD[B.alici]} alacak`;
    return `<button class="isSatir baskiSatir" data-baski="1"><span class="isEm">🧊</span><span class="isAd">${yazi}</span><b>${odul}</b></button>`;
  }
  function baskiIpucu() {
    const B = baskiBilgi(); if (!B) return '';
    if (B.durum === 'bos') return rol === B.koyucu ? '🧊 Kalk (Boşluk), kuzey duvarındaki 3D yazıcıya git, E ile parçayı koy. Baskı 1 saat sürer.' : `🧊 Parçayı ${ROL_AD[B.koyucu]} koyacak. Baskı bitince sana e-posta gelir.`;
    if (B.durum === 'basiyor') return `🧊 Baskının bitişi: ${dkYazi(B.bitDk)}. Bitince e-posta gelir.`;
    return rol === B.alici ? '🧊 Kalk, 3D yazıcıya git ve E ile parçayı al!' : `🧊 Parçayı ${ROL_AD[B.alici]} alacak.`;
  }
  function baskiGuncelle() { if (pencereler?.querySelector('.islerP')) islerAc(); }
  function yaziciGuncelle() { if (aktif === 'yazdir' && isler[acikYazdir]?.yazdir) yazdirAc(acikYazdir); }

  function yeniIs() {   // sadece daha önce yapılmamış genel görev; kalmadıysa null
    const havuz = GOREVLER[rol].filter(g => !yapilan.has(g.ad) && !isler.some(i => i && i.ad === g.ad));
    if (!havuz.length) return null;
    const g = havuz[Math.floor(Math.random() * havuz.length)];
    return { ...g, odul: g.odul + rnd(-10, 15) };
  }
  function paraGoster(n) { para = n; const e = $('pcPara'); if (e) e.textContent = n + ' ₺'; }
  function saatCiz(yazi) { const e = $('pcSaat'); if (e) e.textContent = yazi; }
  function bildir(yazi, tur) {
    const d = document.createElement('div'); d.className = 'pcBildirim ' + (tur || ''); d.textContent = yazi;
    kok.appendChild(d); setTimeout(() => d.remove(), 2600);
  }

  // ---------- Pencere ----------
  // ---------- Açık görev takibi (patron izlerken görevi bırakmak / şaplakla yarıda kalmak) ----------
  let acikGorev = null;
  function gorevAcildi(ad) { acikGorev = ad; cb.gorevde?.(true, 'ac'); }
  function gorevKapandi(neden) { if (!acikGorev) return; acikGorev = null; cb.gorevde?.(false, neden); }
  // şaplak yiyince elindeki görev yarıda kalır (baştan başlaman gerekir)
  function gorevKes() {
    if (!acikGorev || !kok) return;
    const ad = acikGorev;
    gorevKapandi('saplak');
    aktif = null; pencereler.innerHTML = ''; cubukCiz();
    bildir(`💥 Şaplak yedin! "${ad}" yarıda kaldı, baştan başla.`, 'kotu');
    setTimeout(() => { if (aktif === null) islerAc(); }, 1200);
  }
  function izleniyor(v) {
    if (!kok) return;
    kok.querySelector('.izlemeRozet')?.remove();
    if (v) { const d = document.createElement('div'); d.className = 'izlemeRozet'; d.textContent = '👀 Patron arkanda, seni izliyor! Görevi bitir…'; kok.appendChild(d); }
  }
  function pencere(baslik, icerik, sinif = '') {
    gorevKapandi('birakti');
    pencereler.innerHTML = '';
    const p = document.createElement('div'); p.className = 'pencere ' + sinif;
    p.innerHTML = `<div class="pBaslik"><span>${baslik}</span><button class="pKapat">✕</button></div><div class="pIcerik"></div>`;
    p.querySelector('.pKapat').onclick = () => { gorevKapandi('birakti'); aktif = null; pencereler.innerHTML = ''; cubukCiz(); };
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
        ${acil ? `<button class="isSatir acilSatir" data-acil="1"><span class="isEm">🚨</span><span class="isAd"><b>ACİL:</b> ${acil.is.ad} <small class="acilSayac"></small></span><b>+${acil.odul} ₺</b></button>` : ''}
        ${baskiSatir()}
        ${isler.map((g, i) => !g ? '' : `<button class="isSatir" data-i="${i}"><span class="isEm">${g.em}</span><span class="isAd">${g.ad}${g.mail ? ` <small class="sonSaat">⏰ en geç ${dkYazi(g.sonDk)}</small>` : ''}${g.yazdir && g.durum !== 'bekliyor' ? ` <small class="sonSaat">${YAZDIR_DURUM[g.durum]}</small>` : ''}</span><b>+${g.odul} ₺</b></button>`).join('')}
        ${cg || claudeIsSec() ? `<button class="isSatir claudeIs" data-c="1"><span class="isEm claudeLogo">✻</span><span class="isAd">${cg ? (claude.hazir ? `Claude'un yazdığı ${kacis(cg)} hazır: gönder!` : claude.yaziyor ? `Claude ${kacis(cg)} yazıyor…` : `Claude'a ${kacis(cg)} yazdır`) : `Claude'a ${kacis(claudeIsSec())} yazdır`}</span><b>+${CLAUDE_ODUL} ₺</b></button>` : ''}
        ${isKalmadi() ? `<div class="isBitti">🎉 <b>Bugünkü genel işlerinin hepsi bitti!</b><br>Mesai bitene kadar yeni iş gelirse burada görünür (e-posta, acil iş…).<br>Şimdilik… şaplak zamanı 😏</div>` : ''}
      </div>
      <p class="pIpucu">💡 Claude yazarken biraz boşta kalırsın… Ama koltuğun boş kalırsa patron görür!</p>`, 'islerP');
    ic.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => isBasla(+b.dataset.i); });
    const c = ic.querySelector('[data-c]'); if (c) c.onclick = () => claudeAc();
    if (isKalmadi() && !hepsiBittiDendi) { hepsiBittiDendi = true; cb.bildirim?.('🎉 Bugünkü genel işlerinin hepsi bitti! Artık sadece gelen işler (e-posta, acil, toplantı…) ve… şaplak 😏'); }
    const a = ic.querySelector('[data-acil]'); if (a) a.onclick = acilBasla;
    const b3 = ic.querySelector('[data-baski]'); if (b3) b3.onclick = () => bildir(baskiIpucu());
    acilSayacCiz();
  }
  // ---------- Patronun acil işi ----------
  let acil = null;   // { is, odul, bitis (performance.now ms) }
  function acilIs(sure, odul) {
    const l = GOREVLER[rol].filter(g => !g.ozelOdeme);
    acil = { is: l[Math.floor(Math.random() * l.length)], odul, bitis: performance.now() + sure * 1000 };
    bildir(`🚨 Patrondan ACİL iş: ${acil.is.ad} (${sure} sn)`);
    if (aktif === null || aktif === 'posta') islerAc();
  }
  function acilBasla() {
    if (!acil) return;
    aktif = 'acil';
    const ic = pencere(`🚨 ACİL: ${acil.is.em} ${acil.is.ad}`, '<div class="acilUst"><span class="acilSayac"></span></div><div class="mini"></div>', 'isP acilP');
    gorevAcildi('ACİL: ' + acil.is.ad);
    const mini = ic.querySelector('.mini');
    acil.is.kur(mini, () => { if (!acil || !mini.isConnected) return; cb.gorevBitti?.(acil.odul, 'ACİL: ' + acil.is.ad, true); if (acikGorev) { acikGorev = null; cb.gorevde?.(false, 'bitti'); } bildir('📤 Acil iş patrona gönderildi!', 'iyi'); setTimeout(islerAc, 700); });
    acilSayacCiz();
  }
  function acilBitti(ok) {
    acil = null;
    if (aktif === 'acil') gorevKapandi(ok ? 'bitti' : 'sure');
    if (ok) Ses.para(); else bildir('⌛ Acil işin süresi doldu!');
    if (aktif === 'acil' || aktif === null) islerAc();
  }
  function acilSayacCiz() {
    if (!kok) return;
    const k = acil ? Math.max(0, Math.ceil((acil.bitis - performance.now()) / 1000)) : 0;
    kok.querySelectorAll('.acilSayac').forEach(e => { e.textContent = acil ? `⏱ ${k} sn` : ''; e.classList.toggle('az', k <= 10); });
  }
  function claudeIsSec() { if (!claude.siradaki) { const l = CLAUDE_ISLER[rol].filter(x => !claudeYapilan.has(x)); claude.siradaki = l.length ? l[Math.floor(Math.random() * l.length)] : null; } return claude.siradaki; }
  // genel iş kalmadı mı? (listede hiç iş yok + Claude'a verilecek iş de yok)
  const isKalmadi = () => !isler.some(Boolean) && !claude.gorev && !claudeIsSec();
  function isBitti(i) {
    const g = isler[i];
    if (!g) return;
    if (!g.ozelOdeme) cb.gorevBitti?.(g.odul, g.ad);   // ozelOdeme: parayı oda sahibi kendisi hesaplar (ör. Multinet)
    if (acikGorev) { acikGorev = null; cb.gorevde?.(false, 'bitti'); }
    if (!g.ozelOdeme) { Ses.para(); bildir(`✅ ${g.ad}: +${g.odul} ₺`, 'iyi'); }
    if (!ozelIs(g)) yapilan.add(g.ad);   // genel görev bir daha gelmez
    isler[i] = null; doldur();
    setTimeout(islerAc, 700);
  }
  function isBasla(i) {
    const g = isler[i];
    if (g.mail) return mailYaz(g);
    if (g.yazdir) return yazdirAc(i);
    aktif = g;
    const ic = pencere(`${g.em} ${g.ad}`, '<div class="mini"></div>', `isP${g.bulmaca ? ' bulmacaP' : ''}`);
    gorevAcildi(g.ad);
    const mini = ic.querySelector('.mini');
    g.kur(mini, () => { if (mini.isConnected) isBitti(i); });   // şaplakla kapanan pencereden geç gelen "bitti" sayılmaz
  }
  const hataSalla = el => { el.classList.remove('salla'); void el.offsetWidth; el.classList.add('salla'); Ses.hata(); };

  // ---------- Chrome (tarayıcı) ----------
  // Sadece cowealthy.net açılır (https://, www., prod. ve /home kabul); başka her adres "sayfa görüntülenemedi".
  const SUNUCULAR = ['api.cowealthy.net', 'db-01 (veritabanı)', 'mqtt-broker', 'sütölçer-gateway', 'rapor-servisi', 'auth (giriş)', 'dosya-depolama', 'bildirim-servisi'];
  let tarayici = null;   // { gorev: { bitti, sunucular: [{ ad, acik }] } | null }
  function adresKabul(adres) {
    const a = String(adres || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^(www\.|prod\.)/, '').replace(/\/(home)?\/?$/, '');
    return a === 'cowealthy.net';
  }
  function chromeAc(gorev) {
    aktif = 'chrome';
    tarayici = { gorev: gorev || (tarayici && tarayici.gorev) || null };
    const ic = pencere('🌐 Chrome', `
      <div class="krSekme"><span class="krSekmeAd">Yeni sekme</span><span class="krArti">+</span></div>
      <div class="krCubuk"><span class="krTus">←</span><span class="krTus">→</span><span class="krTus krYenile">⟳</span>
        <input class="krAdres" placeholder="Google'da arayın veya bir URL yazın" autocomplete="off" autocapitalize="off" spellcheck="false"><span class="krTus">☆</span></div>
      ${tarayici.gorev ? '<div class="mailGorev">📌 Görev: Adres çubuğuna <b>cowealthy.net</b> yaz, sunucu durumuna bak. <b>Kapalı (🔴)</b> olanları işaretle ve <b>Durumu bildir</b>\'e bas.</div>' : ''}
      <div class="krSayfa"><div class="krBos"><div class="krBosLogo">🌐</div><div>Adres çubuğuna bir site adresi yaz ve Enter'a bas.</div></div></div>`, 'chromeP');
    const adres = ic.querySelector('.krAdres');
    const git = () => sayfaAc(ic, adres.value);
    adres.onkeydown = e => { if (e.key === 'Enter') git(); };
    ic.querySelector('.krYenile').onclick = git;
    setTimeout(() => adres.focus(), 50);
  }
  function sayfaAc(ic, adres) {
    const s = ic.querySelector('.krSayfa'), ad = ic.querySelector('.krSekmeAd');
    if (!String(adres).trim()) return;
    Ses.tik();
    if (!adresKabul(adres)) {
      ad.textContent = String(adres).trim().slice(0, 24);
      s.innerHTML = `<div class="krHata"><div class="krHataIkon">📄</div><h3>Bu siteye ulaşılamıyor</h3><p><b>${kacis(String(adres).trim().slice(0, 60))}</b> sayfası görüntülenemedi.</p><p>Adresi kontrol edin ve tekrar deneyin.</p><small>DNS_PROBE_FINISHED_NXDOMAIN</small></div>`;
      return;
    }
    ic.querySelector('.krAdres').value = 'cowealthy.net/home';
    ad.textContent = 'Cowealthy';
    s.innerHTML = cowealthySayfa();
    sunucuCiz(s);
  }
  function cowealthySayfa() {
    const gun = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], deger = [2, 1, 1, 2, 1, 2, 3];
    const cubuk = gun.map((g, i) => `<div class="cwCubukKol"><div class="cwCubuk" style="height:${deger[i] / 3 * 100}%"></div><small>${g}</small></div>`).join('');
    const rapor = ['Reproduction · Fertility', 'Reproduction · Heat alerts', 'Herd · Comparison', 'Health · Daily treatments', 'Health · Veterinary checks', 'Milk · Daily yield', 'Health · Medicine usage'];
    return `<div class="cw">
      <div class="cwUst"><span class="cwMarka">🐄 cowealthy</span><span class="cwCiftlik">Uluova Farm <span class="cwKisa">🔍 Ctrl+K</span></span><span class="cwSag">⚙️ 🔔 ↪</span></div>
      <div class="cwSekme">Tab 1 ⌄ <span>+</span><span class="cwEkle">+ Add module</span></div>
      <div class="cwIzgara">
        <div class="cwKolon">
          <div class="cwModul cwSunucu"><h5>🖥️ Server Status</h5><div class="cwSunucular"></div></div>
          <div class="cwModul"><h5>Margin Per Cow <i>Sample data</i></h5><div class="cwMarj"><div><span>Day</span><b>121,00 ₺</b><em class="kirmizi">+7%</em></div><div><span>Month</span><b>3.217,00 ₺</b><em>+7%</em></div></div></div>
        </div>
        <div class="cwKolon">
          <div class="cwModul"><h5>Milk</h5><p class="cwVeriYok">No data available to display.</p></div>
          <div class="cwModul"><h5>Rumination <i>Sample data</i></h5><div class="cwGrafik">${cubuk}</div></div>
        </div>
        <div class="cwKolon">
          <div class="cwModul"><h5>Reports</h5><ul class="cwRapor">${rapor.map(x => `<li>${x}</li>`).join('')}</ul><span class="cwTus">All Reports</span></div>
          <div class="cwModul"><h5>Task Timeline</h5><div class="cwFiltre">Filter By Personnel ⌄</div></div>
        </div>
      </div></div>`;
  }
  // Sunucu listesi: görev varken kapalılar işaretlenir ve bildirilir
  function sunucuCiz(s) {
    const kutu = s.querySelector('.cwSunucular'); if (!kutu) return;
    const G = tarayici.gorev;
    const liste = G ? G.sunucular : SUNUCULAR.slice(0, 6).map(ad => ({ ad, acik: true }));
    kutu.innerHTML = liste.map((x, i) => `<label class="cwSunucuSatir ${x.acik ? '' : 'kapali'}">${G ? `<input type="checkbox" data-s="${i}">` : ''}<i class="${x.acik ? 'yesil' : 'kirmizi'}"></i><span>${x.ad}</span><b>${x.acik ? 'Active' : 'Down'}</b></label>`).join('')
      + (G ? '<button class="onay cwBildir">📤 Durumu bildir</button>' : '<small class="cwHepsi">All systems operational ✅</small>');
    const b = kutu.querySelector('.cwBildir');
    if (b) b.onclick = () => {
      const sec = new Set([...kutu.querySelectorAll('[data-s]')].filter(c => c.checked).map(c => +c.dataset.s));
      const dogru = G.sunucular.every((x, i) => sec.has(i) === !x.acik);
      if (!dogru) { kutu.classList.remove('salla'); void kutu.offsetWidth; kutu.classList.add('salla'); Ses.hata(); bildir('❌ Yanlış! Kırmızı (Down) olanların hepsini, sadece onları işaretle.'); return; }
      const bitti = G.bitti; tarayici.gorev = null; bildir('✅ Sunucu durumu IT ekibine bildirildi!', 'iyi'); bitti?.();
    };
  }
  // Bilgisayar Mühendisi görevi: Chrome'dan cowealthy.net'e girip sunucuları kontrol et
  GOREVLER.bilgisayar.push({
    ad: 'cowealthy.net sunucularını kontrol et', em: '🌐', odul: 90,
    kur: (el, bitti) => {
      el.innerHTML = '<p class="mYazi">🌐 <b>Chrome</b>\'u aç, adres çubuğuna <b>cowealthy.net</b> yaz. Paneldeki <b>Server Status</b> kutusunda kapalı (🔴 Down) sunucuları işaretleyip bildir.</p><button class="onay chromeAcTus">🌐 Chrome\'u aç</button>';
      el.querySelector('.chromeAcTus').onclick = () => {
        const sunucular = karistir([...SUNUCULAR]).slice(0, 6).map(ad => ({ ad, acik: true }));
        karistir([...sunucular.keys()]).slice(0, rnd(1, 3)).forEach(i => { sunucular[i].acik = false; });
        chromeAc({ bitti, sunucular });
      };
    },
  });

  // ---------- Muhasebe: Multinet yemek parası ----------
  const sayiOku = s => { let v = String(s || '').replace(/[₺\s]/g, '').replace(/tl$/i, ''); if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(v)) v = v.replace(/\./g, ''); return +v.replace(',', '.'); };
  GOREVLER.muhasebe.push({
    ad: "Multinet'lere yemek parası yatır", em: '🍽️', odul: 130, ozelOdeme: true,
    kur: (el, bitti) => {
      const kisiler = cb.calisanlar?.() || [];
      el.innerHTML = `<p class="mYazi">💳 Ofisteki <b>herkesin</b> (sen dahil) Multinet kartına kişi başı <b>9.500 ₺</b> yemek parası yatır. Yatırınca herkese e-posta gider.</p>
        <div class="multinet">
          <div class="mnBaslik"><span>Çalışanlar</span><button class="mnHepsi">Hepsini seç</button></div>
          <div class="mnListe">${kisiler.map(k => `<label><input type="checkbox" data-no="${k.no}"> <b>${kacis(k.ad)}${k.ben ? ' (sen)' : ''}</b> <small class="eposta">${kacis(k.eposta || '')}</small></label>`).join('')}</div>
          <label class="mnTutar">Kişi başı tutar: <input class="cevap" inputmode="decimal" autocomplete="off" placeholder="0"> ₺</label>
          <button class="onay mnYatir">💳 Yatır</button>
        </div>`;
      el.querySelector('.mnHepsi').onclick = () => { el.querySelectorAll('[data-no]').forEach(c => { c.checked = true; }); Ses.tik(); };
      el.querySelector('.mnYatir').onclick = () => {
        const secilen = [...el.querySelectorAll('[data-no]')].filter(c => c.checked).map(c => +c.dataset.no);
        const tutar = sayiOku(el.querySelector('.mnTutar input').value);
        if (!secilen.length) { bildir('✋ Kimseyi seçmedin.'); Ses.hata(); return; }
        if (!(tutar > 0)) { bildir('✋ Tutarı yaz.'); Ses.hata(); return; }
        cb.multinet?.(secilen, Math.round(tutar));
        bildir(`💳 ${secilen.length} kişiye ${Math.round(tutar).toLocaleString('tr-TR')} ₺ yatırıldı.`, 'iyi');
        bitti();
      };
    },
  });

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
    else if (is) g.innerHTML = `<span class="cDurum">📌 Görev: Claude'a <b>${kacis(is)}</b> yazdır. Ne istediğini yazıp gönder.</span>`;
    else g.innerHTML = `<span class="cDurum">✅ Claude'a verilecek işin kalmadı. Sohbet edebilirsin.</span>`;
    const t = g.querySelector('.cTeslim'); if (t) t.onclick = teslim;
  }
  const bicimle = s => kacis(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\n/g, '<br>');
  function soru(yazi) {
    claude.mesajlar.push({ kim: 'ben', yazi });
    const is = claude.gorev || claudeIsSec();
    // görevle ilgili mi? (kelime geçmese de Claude anlayışlıdır: ilk istek görevi başlatır)
    const gorevli = !claude.gorev && !claude.hazir && !!is;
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
    if (acil) acilSayacCiz();
    mailGorevKontrol();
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
    claudeYapilan.add(claude.gorev);   // aynı Claude işi bir daha gelmez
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
      'devre test raporu': `Hazırladım! ⚡ **Devre Test Raporu**\n\n• Besleme gerilimi: 5,02 V ✅\n• Akım tüketimi: 120 mA (sınırın altında)\n• Osiloskop: 1 kHz kare dalga temiz, gürültü yok\n• Sorun: R7 direnci biraz ısınıyor, 1/2 W'lık ile değiştirilmeli\n\n**Sonuç:** Kart seri üretime uygun. 👍`,
      'ürün kullanım kılavuzu': `Tabii! 📘 **Kullanım Kılavuzu**\n\n**1. Kurulum:** Cihazı düz bir yüzeye koyun, adaptörü takın.\n**2. Açma:** Güç düğmesine 2 saniye basılı tutun. Yeşil ışık yanar.\n**3. Uyarı:** Cihazı suya sokmayın. Patrona da vermeyin. 🙂\n**4. Sorun giderme:** Çalışmazsa kapatıp açın.\n\nGaranti süresi: 2 yıl.`,
      'iş ilanı metni': `Hazır! 📢 **İş İlanı: Satış Temsilcisi**\n\n**Aranan nitelikler:**\n• En az 3 yıl satış deneyimi\n• Hayvancılık sektörünü bilen\n• B sınıfı ehliyet\n\n**Sunduklarımız:** Prim sistemi, öğle yemeği (Metin Usta Kebap 🥙), eğitim imkânları.\n\nBaşvurular için: ik${cb.alan?.() || "@sirket.com"}`,
      'yeni çalışan karşılama e-postası': `Tabii! 👋\n\n**Konu:** Aramıza hoş geldin!\n\nMerhaba,\nYarın 08:00'de seni kapıda karşılayacağız. Giriş kartın, bilgisayarın ve e-posta hesabın hazır.\nİlk gün ofisi gezip ekiple tanışacaksın, öğlen de birlikte yemek yiyeceğiz.\n\nSorun olursa İK her zaman yanında. 🙂`,
      'izin politikası duyurusu': `Hazırladım! 🏖️ **Yıllık İzin Politikası**\n\n1. İzin talepleri en az 1 hafta önceden İK'ya bildirilir.\n2. Aynı ekipten aynı anda en fazla 2 kişi izne çıkabilir.\n3. Kullanılmayan izinler bir sonraki yıla devredilir.\n4. Mesai saatinde şaplak atmak izin sayılmaz. 😄`,
      'sütölçer teklif e-postası':`Tabii! 📨\n\n**Konu:** Sütölçer Teklifi\n\nSayın Yetkili,\nGörüşmemizin ardından sağım ünitelerinize uygun sütölçer teklifimizi ekte sunuyoruz.\n• Her ineğin süt miktarını sağım anında ölçer 🥛\n• Verileri telefondan takip edebilirsiniz\n• Kurulum ve 2 yıl garanti dahildir\n\nTeklifimiz 15 gün geçerlidir. Sorularınız için her zaman buradayım.\nSaygılarımla 💼`,
      'müşteri toplantı daveti': `Hazırladım! 📅\n\n**Konu:** Tanışma Toplantısı Daveti\n\nMerhaba,\nÇiftliğiniz için fan, sütölçer ve akıllı küpe çözümlerimizi anlatmak isteriz.\n**Önerilen zaman:** Salı 14:00 (yaklaşık 30 dk)\n**Yer:** Çiftliğinizde ya da çevrim içi\n\nSize uygun değilse başka bir saat önermeniz yeterli.\nİyi çalışmalar!`,
      'fuar sonrası takip e-postası': `Tabii! 🤝\n\n**Konu:** Fuarda Tanışmamızın Ardından\n\nMerhaba,\nFuarda standımızı ziyaret ettiğiniz için teşekkür ederiz. Konuştuğumuz **akıllı küpe** ile sürünüzü tek tek takip edebilirsiniz.\nİsterseniz size özel bir teklif hazırlayalım; hayvan sayınızı yazmanız yeterli.\n\nGörüşmek dileğiyle 🙂`,
      'aylık gider raporu': `Hazır! 🧾 **Aylık Gider Raporu**\n\n• Kira: 45.000 ₺\n• Personel: 380.000 ₺\n• Elektrik / su / internet: 12.400 ₺\n• Ofis malzemesi: 3.150 ₺\n• Yemek (Metin Usta Kebap 🥙): 9.800 ₺\n\n**Toplam:** 450.350 ₺. Geçen aya göre %4 artış var; en büyük artış yemek giderinde. 😄`,
      'ödeme hatırlatma e-postası': `Tabii, kibar bir hatırlatma yazdım:\n\n**Konu:** Ödeme Hatırlatması - Fatura #1047\n\nSayın Yetkili,\n05.12 vadeli 24.000 ₺ tutarındaki faturamızın ödemesi henüz hesabımıza geçmemiştir.\nÖdemeyi yaptıysanız bu e-postayı dikkate almayınız. 🙏\n\nİyi çalışmalar,\nMuhasebe Birimi`,
      'bütçe özeti': `Elbette! 📊 **Çeyrek Bütçe Özeti**\n\n• Planlanan gelir: 2.400.000 ₺ — gerçekleşen: 2.150.000 ₺\n• Planlanan gider: 1.700.000 ₺ — gerçekleşen: 1.640.000 ₺\n• **Kâr:** 510.000 ₺ ✅\n\nÖneri: Satış ekibinin sütölçer kampanyası hedefe yaklaştırabilir.`,
      'kod inceleme notları':`Hemen! 🔍 **Kod İnceleme Notları**\n\n1. \`hesapla()\` fonksiyonu çok uzun, ikiye bölünebilir.\n2. Değişken adı \`x\` yerine \`toplamMaas\` daha anlaşılır olur.\n3. Döngüde gereksiz bir \`console.log\` kalmış.\n4. Testler geçiyor ✅\n\n**Karar:** Küçük düzeltmelerle onaylanabilir.`,
      'yedekleme betiği':`Tabii! İşte basit bir yedekleme betiği:\n\n\`#!/bin/bash\`\n\`tarih=$(date +%F)\`\n\`tar -czf /yedek/ofis-$tarih.tar.gz /veriler\`\n\`find /yedek -mtime +30 -delete\`\n\nBu betik her gün verileri sıkıştırıp yedekler ve 30 günden eski yedekleri siler. Cron'a eklemek için: \`0 2 * * * /betik.sh\` ✅`,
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

  // Öğle arasında ekranın üstüne "mola" perdesi iner (iş yapılamaz; Claude yazmaya devam eder)
  function mola(v) {
    if (!kok) return;
    let k = kok.querySelector('.molaKapak:not(.kovulduKapak)');
    if (v && !k) {
      k = document.createElement('div'); k.className = 'molaKapak';
      k.innerHTML = '<div class="molaEm">🥙🥤</div><b>Öğle arası!</b><span>Metin Usta Kebap geldi, afiyet olsun.<br>İşler 13:00\'te devam ediyor.</span><small>Patron da yemekte… etrafta gezmek serbest 😏</small>';
      kok.appendChild(k);
    } else if (!v && k) k.remove();
  }

  return {
    // kovulunca bilgisayar kilitlenir (gün sonuna kadar)
    kovuldu(patronAd) {
      if (!kok) return;
      acil = null;
      const k = document.createElement('div'); k.className = 'molaKapak kovulduKapak';
      k.innerHTML = `<div class="molaEm">🚫📦</div><b>Kovuldun!</b><span>${kacis(patronAd)} seni işten kovdu. Hesabın kapatıldı, paran sıfırlandı.</span><small>Gün sonuna kadar para kazanamazsın… ama ofiste dolaşmaya devam edebilirsin 😏</small>`;
      kok.appendChild(k);
    },
    yazdirDurum, yaziciGuncelle, baskiGuncelle, gorevKes, izleniyor, get gorevAcik() { return !!acikGorev; }, mailAl: m => mailEkle(m), acilIs, acilBitti, toplantiDavet, toplantiBasladi, toplantiKatildi, toplantiDustu, toplantiBitti, get toplantida() { return toplanti.durum === 'katildi'; },
    mola, kur, kare, paraGoster, saatCiz, bildir, ROLLER,
    get claudeYaziyor() { return claude.yaziyor; },
    aktiflikFn(f) { aktifMi = f; },
  };
})();
