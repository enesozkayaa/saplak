// =============================================================
// Şaplak - oyuncu tarafı: menüler, bekleme odası, kontroller, kamera, ekran yazıları.
// Herkes kendi karakterini kendi bilgisayarında yürütür ve konumunu oda sahibine gönderir;
// patronu, şüpheyi, şaplakları ve parayı oda sahibindeki motor yönetir (motor.js).
// =============================================================

const Oyun = (() => {
  const SURUM = 29;   // sw.js ONBELLEK numarasıyla aynı tut
  const $ = id => document.getElementById(id);
  const OF = Ofis, K = Karakter;
  const dokun = matchMedia('(pointer: coarse)').matches;
  if (dokun) document.body.classList.add('dokun');
  $('surumYazi').textContent = 'Sürüm ' + SURUM;
  const kacis = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const hex = n => '#' + n.toString(16).padStart(6, '0');
  const renkHex = no => hex(Sahne.RENKLER[no % Sahne.RENKLER.length]);
  const AZAMI = 6, ASGARI = 3;
  // Oyundaki e-posta adresleri: isim@sirketadi.com (şirket adını oda sahibi lobide yazar; Türkçe harfler sadeleşir, boşluk nokta olur)
  const adSlug = ad => String(ad || '').toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, c => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' }[c])).replace(/\s+/g, '.').replace(/[^a-z0-9.]/g, '').replace(/\.+/g, '.').replace(/^\.|\.$/g, '') || 'calisan';
  const patronAdi = () => (lobi.ayar.patronAd || '').trim() || 'Patron';
  const sirketAdi = ayar => (ayar?.sirketAd || '').trim() || 'Şirket';
  // "Öz Kaynak A.Ş." → "@ozkaynakas.com"
  const alanAdi = ayar => '@' + (adSlug(sirketAdi(ayar)).replace(/\./g, '') || 'sirket') + '.com';
  // herkesin adresi (aynı isim varsa sonuna numara eklenir)
  function epostalar(oyuncular, alan, patronAd) {
    const kullanilan = new Set([adSlug(patronAd)]), sonuc = {};
    oyuncular.forEach(p => { let s = adSlug(p.ad), n = 2; while (kullanilan.has(s)) s = adSlug(p.ad) + (n++); kullanilan.add(s); sonuc[p.no] = s + alan; });
    return sonuc;
  }
  const YEREL_TEST = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /test/.test(location.search);
  const ANIM = ['otur', 'oturBos', 'dur', 'yuru', 'arka', 'azar', 'sinsi'];
  const HIZ = 2.7, SINSI_HIZ = 1.25;
  const ARKA_SURE = 2.5, ARKA_BEKLE = 8, KALK_BEKLE = 10;   // arkaya bakış süresi / tekrar bakma beklemesi / oturduktan sonra kalkma beklemesi (sn)

  Sahne.kur($('sahne'));
  { const g = $('grafik'); try { g.value = localStorage.getItem('saplak.grafik') || 'oto'; } catch (e) { } if (!g.value) g.value = 'oto'; g.onchange = () => Gorsel.kaliteAyarla(g.value); }
  let mod = null;   // 'ev' | 'misafir' | 'yerel'(sadece test)
  let lobi = { ayar: { sure: 300, huy: 'normal' }, secim: {}, kariyer: {}, ayinElemani: null };
  // Kariyer (terfi): oyunlar boyunca biriken para → ünvan. Oda sahibinin tarayıcısında saklanır (oyuncu adına göre).
  const UNVANLAR = [[0, 'Stajyer'], [500, 'Uzman Yardımcısı'], [1500, 'Uzman'], [3000, 'Kıdemli Uzman'], [5000, 'Şef'], [8000, 'Müdür'], [12000, 'Genel Müdür']];
  const unvan = toplam => { let u = UNVANLAR[0][1]; UNVANLAR.forEach(([s, a]) => { if ((toplam || 0) >= s) u = a; }); return u; };
  const unvanAd = isim => unvan(lobi.kariyer?.[isim]);
  function kariyerYukle() {
    try { lobi.kariyer = JSON.parse(localStorage.getItem('sp.kariyer') || '{}') || {}; } catch (e) { lobi.kariyer = {}; }
    try { lobi.ayinElemani = JSON.parse(localStorage.getItem('sp.ayin') || 'null'); } catch (e) { lobi.ayinElemani = null; }
  }
  let cerceveAnahtar = null;
  function cerceveCiz() {
    const A = lobi.ayinElemani; if (!A) return;
    const k = JSON.stringify(A); if (k === cerceveAnahtar) return; cerceveAnahtar = k;
    if (!hazirMi) { cerceveAnahtar = null; return; }
    Sahne.ayinElemani(giyResmi(A.kar, A.giy, true), A.ad, A.unvan);
  }
  try { const k = JSON.parse(localStorage.getItem('sp.ayar') || 'null'); if (k) lobi.ayar = { ...lobi.ayar, ...k }; } catch (e) { }
  let benimSecim = {};
  try { benimSecim = JSON.parse(localStorage.getItem('sp.secim') || '{}') || {}; } catch (e) { }
  if (benimSecim.rol === 'muhendis') benimSecim.rol = 'makine';   // eski sürümdeki tek mühendis
  let O = null;
  let adim = '';

  // ---------- Karakter resimleri (bekleme odası için bir kez çizilir) ----------
  const resimler = [];
  const yuzler = [];      // yalnız yüz (tahmin düğmeleri)
  let onizCizici = null, hazirMi = false;
  // Portre stüdyosu: kişi oyunun kendi modeliyle küçük bir tuvale çizilir. yuz: yalnız baş ve omuzlar
  function giyResmi(kar, giy, yuz) {
    if (!hazirMi) return '';
    try {
      if (!onizCizici) { const sc = new THREE.Scene(); sc.userData.kucuk = true; sc.userData.poz = 1.0; isiklar(sc); onizCizici = { sc, cam: new THREE.PerspectiveCamera(24, 0.8, 0.1, 20), c: Object.assign(document.createElement('canvas'), { width: 320, height: 400 }) }; }
      const { sc, cam, c } = onizCizici, g = K.yap(kar, giy), b = g.userData.boy; g.rotation.y = yuz ? 0.25 : 0.35; sc.add(g); for (let i = 0; i < 8; i++) K.guncelle(g, 'dur', 0.05, 0, 1);
      if (yuz) { cam.position.set(0, 1.66 * b, 1.55); cam.lookAt(0, 1.60 * b, 0); } else { cam.position.set(0, 1.0 * b, 4.75 * b); cam.lookAt(0, 0.935 * b, 0); }
      cam.updateProjectionMatrix(); sc.updateMatrixWorld(true); Gorsel.kucukCiz(sc, cam, c); K.sil(g); return c.toDataURL();
    } catch (e) { console.warn('portre', e); return resimler[kar] || ''; }
  }
  function isiklar(sc) { sc.add(new THREE.HemisphereLight(0xe8f0ff, 0x8a7a6a, 2.2)); [[2.2, 2.6, 3.2, 3.6, 0xfff0dc], [-3, 2.2, -1.6, 3.2, 0xbfd8ff]].forEach(([x, y, z, g, r]) => { const d = new THREE.DirectionalLight(r, g); d.position.set(x, y, z); sc.add(d); }); }
  const resim = (i, yuz) => (yuz ? yuzler : resimler)[i] ? `<img src="${(yuz ? yuzler : resimler)[i]}" alt="">` : `<span class="buyukEm">${K.TIPLER[i].em}</span>`;
  const GIY_VARSAYILAN = { ust: -1, alt: -1, ayk: -1, aks: 0 };

  // ---------- Giriş ----------
  try { $('adim').value = localStorage.getItem('sp.ad') || ''; } catch (e) { }
  function adAl() {
    const ad = $('adim').value.trim().slice(0, 14);
    if (!ad) { $('girisDurum').textContent = 'Önce adını yaz.'; $('adim').focus(); return null; }
    try { localStorage.setItem('sp.ad', ad); } catch (e) { }
    Ses.baslat(); adim = ad;
    return ad;
  }
  $('odaKurBtn').onclick = () => { const ad = adAl(); if (!ad) return; mod = 'ev'; lobi.secim = {}; $('girisDurum').textContent = 'Oda açılıyor…'; Ag.odaAc(ad); };
  $('katilBtn').onclick = () => {
    const ad = adAl(); if (!ad) return;
    const kod = $('odaKoduGir').value.trim().toUpperCase();
    if (kod.length < 5) { $('girisDurum').textContent = 'Oda kodunu yaz (5 harf).'; return; }
    mod = 'misafir'; $('girisDurum').textContent = 'Bağlanılıyor…'; Ag.katil(kod, ad);
  };
  $('odaKoduGir').addEventListener('keydown', e => { if (e.key === 'Enter') $('katilBtn').click(); });
  function ekranGoster(ad) {
    ['giris', 'lobi', 'sonuc'].forEach(e => $(e).classList.toggle('gizli', e !== ad));
    $('hud').classList.toggle('gizli', !['hud', 'sonuc'].includes(ad));
    if (ad !== 'hud' && document.pointerLockElement) document.exitPointerLock?.();
  }

  // ---------- Ağ ----------
  const sahteler = [];   // yerel test: sahte oyuncular
  const benimId = () => (mod === 'yerel' ? 'ben' : Ag.benimId);
  const insanlar = () => (mod === 'yerel' ? [{ id: 'ben', ad: adim }, ...sahteler] : Ag.oyuncular);
  const yonetici = () => mod === 'ev' || mod === 'yerel';
  function yay(m) { if (mod === 'yerel') mesaj(m); else Ag.yayinla(m); }
  function eve(m) { if (mod === 'yerel' || mod === 'ev') { if (m.tip === 'ah') ahGeldi(benimId(), m.veri); else if (O && !O.bitti) Motor.girdi(benimId(), m); else if (m.tip === 'sec') lobiSec(benimId(), m); } else Ag.eveGonder(m); }
  function kisiye(id, m) { if (id === benimId()) mesaj(m); else if (mod === 'ev') Ag.gonderId(id, m); }
  const motorCikis = { herkese: m => yay(m), kisiye };
  Ag.kabulKurali(n => {
    if (O && !O.bitti) return 'Mesai başladı; bitince tekrar dene.';
    if (n >= AZAMI) return `Oda dolu (en fazla ${AZAMI} kişi).`;
    return true;
  });
  Ag.on('oda', ({ kod, ev }) => { $('lobiKod').textContent = kod; ekranGoster('lobi'); if (ev) { lobi.secim = {}; ahSesleri = {}; kariyerYukle(); cerceveCiz(); lobiSec(Ag.benimId, benimSecim); } else eve({ tip: 'sec', ...benimSecim }); if (benimAh) eve({ tip: 'ah', veri: benimAh }); lobiCiz(); mikCiz(); });
  Ag.on('hata', m => { $('girisDurum').textContent = m; $('lobiDurum').textContent = m; });
  Ag.on('oyuncular', () => { if (mod === 'ev') { secimDuzelt(); lobiYay(); } lobiCiz(); });
  Ag.on('mesaj', m => mesaj(m));
  Ag.on('evMesaj', (m, id) => { if (m.tip === 'oyundanCik') { if (O && !O.bitti) Motor.cikis(id); return; } if (m.tip === 'ah') { ahGeldi(id, m.veri); return; } if (m.tip === 'sec') { if (!O || O.bitti) lobiSec(id, m); return; } if (O && !O.bitti) Motor.girdi(id, m); });
  Ag.on('katildi', () => { if (mod === 'ev') ahYay(); });
  Ag.on('koptu', o => { if (mod === 'ev' && O && !O.bitti) Motor.cikis(o.id); });
  Ag.on('evKoptu', () => menuyeDon('Oda sahibiyle bağlantı koptu.'));

  // ---------- "Ah!" sesleri ----------
  // Herkes bekleme odasında kendi "AH!" sesini kaydeder. Oda sahibi tüm sesleri toplar ve herkese gönderir;
  // şaplak yiyen kişinin kendi sesi herkeste çalınır.
  const AH_SURE = 5000, AH_SINIR = 400000;   // kayıt süresi (ms) ve en büyük ses verisi (karakter)
  let benimAh = null, ahSesleri = {};
  try { benimAh = localStorage.getItem('sp.ah'); } catch (e) { }
  function ahDurumCiz(y) { $('ahDurum').textContent = y || (benimAh ? '✅ Sesin kayıtlı (istersen yeniden kaydet)' : 'Henüz kayıt yok: Kaydet de, 5 saniye içinde "AH!" de (istersen birkaç kez).'); $('ahDurum').classList.toggle('var', !!benimAh && !y); }
  ahDurumCiz();
  function ahGeldi(id, veri) {
    if (!yonetici()) return;
    if (veri != null && (typeof veri !== 'string' || !veri.startsWith('data:audio') || veri.length > AH_SINIR)) return;
    if (veri) ahSesleri[id] = veri; else delete ahSesleri[id];
    ahYay();
  }
  function ahYay() {
    const idler = new Set(insanlar().map(o => o.id));
    Object.keys(ahSesleri).forEach(id => { if (!idler.has(id)) delete ahSesleri[id]; });
    yay({ tip: 'ahSesleri', sesler: ahSesleri });
  }
  $('ahKaydetBtn').onclick = async () => {
    const b = $('ahKaydetBtn'); if (b.disabled) return;
    Ses.baslat(); b.disabled = true; b.classList.add('kayitta');
    // 5 saniye kayıt, düğmede geri sayım
    let kalan = AH_SURE / 1000; b.textContent = `🎙️ "AH!" de… ${kalan}`;
    const sayac = setInterval(() => { kalan--; if (kalan > 0) b.textContent = `🎙️ "AH!" de… ${kalan}`; }, 1000);
    try {
      let veri; try { veri = await Ses.ahKaydet(AH_SURE); } finally { clearInterval(sayac); }
      if (veri.length > AH_SINIR) throw new Error('uzun');
      const ok = await Ses.ahYukle('onizleme', veri);
      if (!ok) { ahDurumCiz('🤔 Ses duyulamadı, biraz daha yüksek sesle tekrar dene.'); }
      else {
        benimAh = veri; try { localStorage.setItem('sp.ah', veri); } catch (e) { }
        ahDurumCiz(); Ses.ahCal('onizleme');
        if (mod) eve({ tip: 'ah', veri });
      }
    } catch (e) { ahDurumCiz('🎤 Mikrofona izin verilmedi ya da kayıt yapılamadı.'); }
    b.disabled = false; b.classList.remove('kayitta'); b.textContent = '🔴 Kaydet';
  };
  $('ahDinleBtn').onclick = async () => {
    if (!benimAh) return ahDurumCiz('Önce kaydet.');
    Ses.baslat(); await Ses.ahYukle('onizleme', benimAh); if (!Ses.ahCal('onizleme')) ahDurumCiz('Ses çalınamadı (oyun sesi kapalı olabilir 🔇).');
  };

  // ---------- Bekleme odası ----------
  // Seçimler (karakter, koltuk, meslek) oda sahibinde tutulur; aynı karakter / koltuk iki kişiye verilmez.
  function lobiSec(id, m) {
    if (!insanlar().some(o => o.id === id)) return;
    const s = lobi.secim[id] ||= {};
    const baskasi = (alan, v) => Object.entries(lobi.secim).some(([oid, x]) => oid !== id && x[alan] === v);
    if (Number.isInteger(m.kar) && m.kar >= 0 && m.kar < K.TIPLER.length && !baskasi('kar', m.kar)) s.kar = m.kar;
    if (Number.isInteger(m.koltuk) && m.koltuk >= 0 && m.koltuk < 6 && !baskasi('koltuk', m.koltuk)) s.koltuk = m.koltuk;
    if (PC.ROLLER[m.rol]) s.rol = m.rol;
    if (m.giy && typeof m.giy === 'object') {
      const G = K.GIYIM, sinir = (v, n) => (Number.isInteger(v) && v >= -1 && v < n ? v : -1);
      s.giy = { ust: sinir(m.giy.ust, G.ust.length), alt: sinir(m.giy.alt, G.alt.length), ayk: sinir(m.giy.ayk, G.ayk.length), aks: Math.max(0, sinir(m.giy.aks, G.aks.length)) };
    }
    secimDuzelt();
    lobiDegisti();
  }
  // ayrılanların seçimini sil, herkese boş bir karakter/koltuk ver
  function secimDuzelt() {
    const idler = new Set(insanlar().map(o => o.id));
    Object.keys(lobi.secim).forEach(id => { if (!idler.has(id)) delete lobi.secim[id]; });
    insanlar().forEach(o => {
      const s = lobi.secim[o.id] ||= {};
      const dolu = alan => new Set(Object.values(lobi.secim).filter(x => x !== s).map(x => x[alan]));
      if (s.kar == null) { const d = dolu('kar'); s.kar = [...Array(6).keys()].find(i => !d.has(i)); }
      if (s.koltuk == null) { const d = dolu('koltuk'); s.koltuk = [0, 3, 1, 4, 2, 5].find(i => !d.has(i)); }
      if (!s.rol) s.rol = 'it';
    });
  }
  function lobiYay() { if (mod === 'ev') Ag.yayinla({ tip: 'lobi', lobi, surum: SURUM }); }
  function lobiDegisti() { try { localStorage.setItem('sp.ayar', JSON.stringify(lobi.ayar)); } catch (e) { } if (mod === 'ev') lobiYay(); lobiCiz(); }
  function benSec(m) {
    Object.assign(benimSecim, m);
    try { localStorage.setItem('sp.secim', JSON.stringify(benimSecim)); } catch (e) { }
    Ses.tik(); eve({ tip: 'sec', ...m });
  }
  // ---------- Giydirme ----------
  function giyCiz(benS) {
    const G = K.GIYIM, giy = { ...GIY_VARSAYILAN, ...(benS.giy || benimSecim.giy || {}) };
    const sec = alan => v => { benSec({ giy: { ...giy, [alan]: v } }); };
    const renkSatiri = (el, liste, alan) => {
      $(el).innerHTML = `<button class="kendi ${giy[alan] === -1 ? 'secili' : ''}" data-v="-1" title="Karakterin kendi rengi"></button>` + liste.map((c, i) => `<button style="--r:${c}" class="${giy[alan] === i ? 'secili' : ''}" data-v="${i}"></button>`).join('');
      $(el).querySelectorAll('[data-v]').forEach(b => { b.onclick = () => sec(alan)(+b.dataset.v); });
    };
    renkSatiri('giyUst', G.ust, 'ust'); renkSatiri('giyAlt', G.alt, 'alt');
    $('giyAyk').innerHTML = `<button data-v="-1" class="${giy.ayk === -1 ? 'secili' : ''}">Kendi</button>` + G.ayk.map((a, i) => `<button data-v="${i}" class="${giy.ayk === i ? 'secili' : ''}">${a.ad}</button>`).join('');
    $('giyAyk').querySelectorAll('[data-v]').forEach(b => { b.onclick = () => sec('ayk')(+b.dataset.v); });
    $('giyAks').innerHTML = G.aks.map((a, i) => `<button data-v="${i}" class="${giy.aks === i ? 'secili' : ''}">${a.em} ${a.ad}</button>`).join('');
    $('giyAks').querySelectorAll('[data-v]').forEach(b => { b.onclick = () => sec('aks')(+b.dataset.v); });
    const anahtar = JSON.stringify([benS.kar, giy]);
    if (benS.kar != null && $('giyOnizleme').dataset.k !== anahtar) { $('giyOnizleme').dataset.k = anahtar; $('giyOnizleme').src = giyResmi(benS.kar, giy); }
  }
  function lobiCiz() {
    const L = insanlar(), ben = benimId();
    const sahibi = (alan, v) => L.find(o => lobi.secim[o.id]?.[alan] === v);
    $('lobiBaslik').textContent = mod === 'yerel' ? '🧪 Test odası' : 'Bekleme odası';
    $('lobiListe').innerHTML = L.map((p, i) => {
      const s = lobi.secim[p.id] || {};
      return `<li style="--r:${renkHex(i)}"><span>${p.id === ben ? '⭐ ' : ''}${kacis(p.ad)}${p.ses ? ' 🎤' : ''} <small class="unvan">🎖️ ${unvanAd(p.ad)}</small></span><small>${s.kar != null ? K.TIPLER[s.kar].em : ''} ${s.rol ? PC.ROLLER[s.rol].em : ''} ${s.koltuk != null ? '🪑' + (s.koltuk + 1) : ''}</small></li>`;
    }).join('');
    const benS = lobi.secim[ben] || {};
    $('karakterSec').innerHTML = K.TIPLER.map((t, i) => {
      const o = sahibi('kar', i), benim = o?.id === ben;
      return `<button data-k="${i}" class="${benim ? 'secili' : o ? 'dolu' : ''}">${o && !benim ? `<span class="sahip">${kacis(o.ad)}</span>` : ''}${resim(i)}<b>${t.ad}</b><small>${t.aciklama}</small></button>`;
    }).join('');
    $('karakterSec').querySelectorAll('[data-k]').forEach(b => { b.onclick = () => { const i = +b.dataset.k; if (sahibi('kar', i) && sahibi('kar', i).id !== ben) return; benSec({ kar: i }); }; });
    // koltuk planı: üstte 3-5, altta 0-2; solda patron
    const kx = i => 38 + (i % 3) * 25, ky = i => (i < 3 ? 82 : 18);
    $('koltukSec').innerHTML = `<div class="kPatron">PAT<br>RON</div><div class="kMasa"></div>` + OF.KOLTUKLAR.map(k => {
      const o = sahibi('koltuk', k.no), benim = o?.id === ben;
      return `<button data-y="${k.no}" class="${benim ? 'secili' : o ? 'dolu' : ''}" style="left:${kx(k.no)}%;top:${ky(k.no)}%">${o ? kacis(o.ad.slice(0, 6)) : k.no + 1}</button>`;
    }).join('');
    $('koltukSec').querySelectorAll('[data-y]').forEach(b => { b.onclick = () => { const i = +b.dataset.y; if (sahibi('koltuk', i) && sahibi('koltuk', i).id !== ben) return; benSec({ koltuk: i }); }; });
    $('rolSec').innerHTML = Object.entries(PC.ROLLER).map(([k, r]) => `<button data-r="${k}" class="${benS.rol === k ? 'secili' : ''}"><span class="buyukEm">${r.em}</span><small>${r.ad}</small></button>`).join('');
    $('rolSec').querySelectorAll('[data-r]').forEach(b => { b.onclick = () => benSec({ rol: b.dataset.r }); });
    giyCiz(benS);
    [['secSure', 'sure', Number], ['secHuy', 'huy', String]].forEach(([el, k]) => $(el).querySelectorAll('button').forEach(b => { b.classList.toggle('secili', b.dataset.v === String(lobi.ayar[k])); b.disabled = !yonetici(); }));
    const pai = $('patronAdGir'); pai.disabled = !yonetici(); if (document.activeElement !== pai) pai.value = lobi.ayar.patronAd || '';
    const sai = $('sirketAdGir'); sai.disabled = !yonetici(); if (document.activeElement !== sai) sai.value = lobi.ayar.sirketAd || '';
    epostaYaz();
    $('odaBilgi').classList.toggle('gizli', mod === 'yerel');
    $('lobiMikBtn').classList.toggle('gizli', mod === 'yerel');
    $('baslaBtn').classList.toggle('gizli', !yonetici());
    if (yonetici()) $('lobiDurum').textContent = L.length < ASGARI ? `En az ${ASGARI} kişi gerekli (şu an ${L.length}). Oda kodunu arkadaşlarına gönder.` : 'Herkes seçimini yapınca mesaiyi başlat.';
    else if (!/Sürümün/.test($('lobiDurum').textContent)) $('lobiDurum').textContent = 'Oda sahibi mesaiyi başlatacak…';
  }
  [['secSure', 'sure', Number], ['secHuy', 'huy', String]].forEach(([el, k, f]) => $(el).querySelectorAll('button').forEach(b => { b.onclick = () => { if (!yonetici()) return; lobi.ayar[k] = f(b.dataset.v); Ses.tik(); lobiDegisti(); }; }));
  // Şirketin ve patronun adı (oda sahibi yazar): e-postalar ad@sirketadi.com olur
  function epostaYaz() {
    const alan = alanAdi(lobi.ayar), ben = adSlug($('adim').value || 'ben');
    $('sirketEposta').textContent = `Senin adresin: ${ben}${alan}`;
    $('patronEposta').textContent = adSlug(patronAdi()) + alan;
  }
  let patronAdZaman = null;
  [['patronAdGir', 'patronAd', 16], ['sirketAdGir', 'sirketAd', 24]].forEach(([el, k, uz]) => $(el).addEventListener('input', () => {
    if (!yonetici()) return;
    lobi.ayar[k] = $(el).value.replace(/[<>]/g, '').slice(0, uz);
    epostaYaz();
    clearTimeout(patronAdZaman); patronAdZaman = setTimeout(lobiDegisti, 400);
  }));
  $('kodKopyalaBtn').onclick = () => { navigator.clipboard?.writeText(Ag.kod).then(() => { $('lobiDurum').textContent = 'Kod kopyalandı.'; }).catch(() => {}); };
  $('lobiCikBtn').onclick = () => { if (mod === 'yerel' || confirm(mod === 'ev' ? 'Odayı kapatıp çıkılsın mı? Herkesin bağlantısı kopar.' : 'Odadan tamamen çıkılsın mı? Geri dönmek için kodu yeniden girmen gerekir.')) menuyeDon(''); };
  $('lobiMikBtn').onclick = mikDegistir;
  $('baslaBtn').onclick = baslat;
  function baslat() {
    if (!yonetici()) return;
    const L = insanlar();
    if (L.length < ASGARI) { if (O) { oyunTemizle(); ekranGoster('lobi'); lobiCiz(); } $('lobiDurum').textContent = `En az ${ASGARI} kişi gerekli.`; return; }
    secimDuzelt();
    Ses.baslat();
    Motor.baslat(L.map(p => ({ id: p.id, ad: p.ad, ...lobi.secim[p.id] })), { ...lobi.ayar }, motorCikis);
  }
  function menuyeDon(neden) {
    Motor.durdur(); Ag.kapat(); oyunTemizle();
    mod = null; ekranGoster('giris');
    $('girisDurum').textContent = neden || ''; mikCiz();
  }
  $('lobiyeBtn').onclick = () => {
    if (mod === 'ev') { Motor.durdur(); Ag.yayinla({ tip: 'lobiyeDon' }); }
    else if (mod === 'yerel') { Motor.durdur(); oyunTemizle(); ekranGoster('lobi'); lobiCiz(); }
    else { oyunTemizle(); ekranGoster('lobi'); lobiCiz(); }
  };
  $('tekrarBtn').onclick = () => { if (yonetici()) baslat(); };
  // 🚪 oyundayken: odadan ÇIKMAZ, bekleme odasına döner (bağlantı kalır, kodu yeniden girmek gerekmez)
  $('cikBtn').onclick = () => {
    if (document.pointerLockElement) document.exitPointerLock();
    const lobiyeGec = yazi => { oyunTemizle(); ekranGoster('lobi'); lobiCiz(); if (yazi) $('lobiDurum').textContent = yazi; };
    if (!O || O.bitti) { if (mod === 'ev') Ag.yayinla({ tip: 'lobiyeDon' }); else lobiyeGec(); return; }
    if (yonetici()) {
      if (!confirm('Mesaiyi bitirip herkesi bekleme odasına götürmek ister misin?\n(Kimse odadan çıkmaz; aynı odada yeniden başlatabilirsin.)')) return;
      Motor.durdur();
      if (mod === 'ev') Ag.yayinla({ tip: 'lobiyeDon' }); else lobiyeGec();
    } else {
      if (!confirm('Bekleme odasına dönülsün mü?\n(Odada kalırsın, kod girmen gerekmez; sonraki mesaiye otomatik katılırsın.)')) return;
      Ag.eveGonder({ tip: 'oyundanCik' });
      lobiyeGec('Bekleme odasındasın. Diğerlerinin mesaisi bitince oda sahibi yenisini başlatacak.');
    }
  };
  $('sesBtn').onclick = () => { const a = Ses.degistir(); $('sesBtn').textContent = a ? '🔊' : '🔇'; };
  $('sesBtn').textContent = Ses.acik ? '🔊' : '🔇';
  // 💡 Işık: az → orta → çok (sadece görüntü; her oyuncu kendi ekranında ayarlar)
  const ISIK_SIRA = ['az', 'orta', 'cok'], ISIK_AD = { az: 'Az', orta: 'Orta', cok: 'Çok' };
  let isikSeviye = 'orta';
  try { isikSeviye = ISIK_SIRA.includes(localStorage.getItem('sp.isik')) ? localStorage.getItem('sp.isik') : 'orta'; } catch (e) { }
  function isikCiz() { Sahne.isikAyarla(isikSeviye); $('isikBtn').textContent = { az: '🔅', orta: '💡', cok: '🔆' }[isikSeviye]; $('isikBtn').title = 'Işık: ' + ISIK_AD[isikSeviye]; }
  $('isikBtn').onclick = () => {
    isikSeviye = ISIK_SIRA[(ISIK_SIRA.indexOf(isikSeviye) + 1) % 3];
    try { localStorage.setItem('sp.isik', isikSeviye); } catch (e) { }
    isikCiz(); Ses.tik(); akis(`💡 Işık: ${ISIK_AD[isikSeviye]}`);
  };
  isikCiz();
  $('mikBtn').onclick = mikDegistir;
  $('tamEkranBtn').onclick = () => { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.().catch(() => {}); };
  document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) navigator.keyboard?.lock?.().catch(() => {}); else navigator.keyboard?.unlock?.(); });
  async function mikDegistir() {
    if (mod === 'yerel' || !mod) return;
    if (Ag.sesAcik) Ag.sesKapat(); else if (!(await Ag.sesAc())) { akis('🎤 Mikrofona izin verilmedi.', 'kotu'); $('lobiDurum').textContent = 'Mikrofona izin verilmedi.'; }
    mikCiz();
  }
  function mikCiz() {
    const a = Ag.sesAcik;
    $('lobiMikBtn').textContent = a ? '🎤 Mikrofon açık' : '🎤 Mikrofon kapalı';
    $('mikBtn').classList.toggle('acik', a); $('mikBtn').classList.toggle('kapali', !a);
    $('mikBtn').classList.toggle('gizli', mod === 'yerel');
  }

  // ---------- Küçük yardımcılar ----------
  function akis(yazi, tur) {
    const d = document.createElement('div'); d.textContent = yazi; if (tur) d.className = tur;
    $('akis').prepend(d);
    while ($('akis').children.length > 5) $('akis').lastChild.remove();
    setTimeout(() => d.remove(), 7000);
  }
  let buyukZaman = null;
  function buyuk(yazi, alt, sure = 1800) {
    $('buyukYazi').innerHTML = kacis(yazi) + (alt ? `<small>${kacis(alt)}</small>` : '');
    $('buyukYazi').classList.add('goster');
    clearTimeout(buyukZaman); buyukZaman = setTimeout(() => $('buyukYazi').classList.remove('goster'), sure);
  }
  function flas() { const f = $('kirmiziFlas'); f.classList.remove('ac'); void f.offsetWidth; f.classList.add('ac'); }
  const ad = no => O?.oyuncular[no]?.ad || '?';
  function sesGucu(x, z) { const c = Sahne.camera.position; const d = Math.hypot(c.x - x, c.z - z); return Math.max(0.12, Math.min(1, 1.2 - d / 14)); }

  // ---------- Oyun kurulumu ----------
  function oyunTemizle() {
    if (O) {
      O.govdeler.forEach(c => { K.sil(c.K); Sahne.spriteSil(c.et); });
      if (O.patron) { K.sil(O.patron.K); Sahne.spriteSil(O.patron.isaret); Sahne.spriteSil(O.patron.balon); Sahne.spriteSil(O.patron.et); Sahne.scene.remove(O.patron.koni); }
      OF.KOLTUKLAR.forEach(k => Sahne.ekranCiz(k.no, 'kapali'));
      if (O.kurye) { K.sil(O.kurye.K); Sahne.spriteSil(O.kurye.balon); }
      Sahne.yemekGoster(false); PC.mola(false); PC.izleniyor(false); Sahne.kapiAc(0);
      if (O.yerIsaret) { Sahne.spriteSil(O.yerIsaret.yazi); Sahne.scene.remove(O.yerIsaret.halka); }
      O.telefonlar?.forEach(T => Sahne.telefonKaldir(T.t));
      Sahne.yaziciDurum(0, 0); Sahne.baskiGuncelle('bos', 0);
      $('telefonPanel').classList.add('gizli');
    }
    O = null;
    $('pc').classList.add('gizli'); $('tahminPanel').classList.add('gizli'); $('eylemYazi').classList.add('gizli');
    document.body.classList.remove('pcAcik');
    kontrolGoster(false);
    $('akis').innerHTML = ''; $('ipucu').textContent = '';
    if (document.pointerLockElement) document.exitPointerLock?.();
  }
  function oyunKur(m) {
    oyunTemizle(); menuSil();
    const benNo = m.oyuncular.findIndex(p => p.id === benimId());
    O = { oyuncular: m.oyuncular, ayar: m.ayar, benNo, t: m.t, govdeler: new Map(), ben: null, para: 0, suphe: 0, uyari: {}, cikti: new Set(), kovulan: new Set(), azardaki: null, tahmin: null, bitti: false, sonGonder: 0, sonEtkinlik: -99, adimT: 0, saplakBekle: 0, kalkHazir: 0, arkaHazir: 0 };
    m.oyuncular.forEach(p => {
      const k = OF.KOLTUKLAR[p.koltuk];
      const g = K.yap(p.kar, p.giy); g.position.set(k.x, 0, k.z); g.rotation.y = k.yaw; Sahne.scene.add(g);
      const et = Sahne.etiketYap(`${p.ad} · ${unvanAd(p.ad)}`, renkHex(p.no)); et.visible = p.no !== benNo;
      O.govdeler.set(p.no, { K: g, et, s: { x: k.x, z: k.z, yaw: k.yaw, a: 0 }, hedef: { x: k.x, z: k.z, yaw: k.yaw, a: 0 }, adimT: Math.random() });
      O.uyari[p.no] = 0;
      Sahne.ekranCiz(p.koltuk, 'is');
    });
    // Patron
    const P = OF.PATRON;
    const pK = K.yap('patron'); pK.position.set(P.koltuk.x, 0, P.koltuk.z); pK.rotation.y = P.sirtYaw; Sahne.scene.add(pK);
    const koni = bakisKonisi(); Sahne.scene.add(koni);
    O.patron = { K: pK, s: { x: P.koltuk.x, z: P.koltuk.z, yaw: P.sirtYaw }, hedef: { x: P.koltuk.x, z: P.koltuk.z, yaw: P.sirtYaw }, durum: 'oturuyor', hedefNo: -1, isaret: null, isaretTur: null, balon: null, balonT: 0, koni };
    O.patronAd = (m.ayar.patronAd || '').trim() || 'Patron';
    O.patron.et = Sahne.etiketYap('👔 ' + O.patronAd, '#ffd84a');
    O.yazici = { kagit: 0, bekleyen: [] }; Sahne.yaziciDurum(0, 0);
    O.baski = { durum: 'bos', koyan: -1, parca: '', basT: 0, bitT: 0, koyucu: null, alici: null };
    // satışçıların masasında cep telefonu
    O.telefonlar = new Map();
    m.oyuncular.forEach(p => { if (p.rol === 'satis') { const t = Sahne.telefonEkle(p.koltuk); if (t) O.telefonlar.set(p.no, { t, durum: 'bekliyor', zilT: 0, k: OF.KOLTUKLAR[p.koltuk] }); } });
    O.sirketAd = sirketAdi(m.ayar); O.alan = alanAdi(m.ayar);
    O.eposta = epostalar(m.oyuncular, O.alan, O.patronAd); O.patronEposta = adSlug(O.patronAd) + O.alan;
    if (benNo >= 0) {
      const p = m.oyuncular[benNo], k = OF.KOLTUKLAR[p.koltuk];
      O.ben = { x: k.x, z: k.z, yaw: k.yaw, oturuyor: true, koltuk: k, arka: false, sinsi: false, hareket: false };
      kam.yaw = k.yaw; kam.pitch = 0.3;
      PC.kur(p.rol, {
        etkinlik: () => { if (O) O.sonEtkinlik = O.t; },
        gorevBitti: (k2, isAd, acil) => eve({ tip: 'gorev', k: k2, ad: isAd, acil: !!acil }),
        claude: () => {},
        bildirim: y => akis(y, 'sari'),
        toplantiKatil: () => eve({ tip: 'toplantiKatil' }),
        // e-posta: alıcı listesi (ben hariç herkes + patron), gönderme, oyun saati
        mailKisileri: () => O ? [{ no: 'patron', ad: O.patronAd, eposta: O.patronEposta, patron: true }, ...O.oyuncular.filter(p => p.no !== O.benNo && !O.cikti.has(p.no)).map(p => ({ no: p.no, ad: p.ad, eposta: O.eposta[p.no] }))] : [],
        benimEposta: () => O?.eposta?.[O.benNo] || '',
        alan: () => O?.alan || '@sirket.com',
        sirketAd: () => O?.sirketAd || 'Şirket',
        patron: () => ({ ad: O?.patronAd || 'Patron', eposta: O?.patronEposta || '' }),
        mailGonder: (kime, konu, metin) => eve({ tip: 'mail', kime, konu, metin }),
        yazdir: (belge, odul) => eve({ tip: 'yazdir', belge, odul }),
        calisanlar: () => O ? O.oyuncular.filter(p => !O.cikti.has(p.no)).map(p => ({ no: p.no, ad: p.ad, eposta: O.eposta[p.no], ben: p.no === O.benNo })) : [],
        multinet: (kisiler, tutar) => eve({ tip: 'multinet', kisiler, tutar }),
        gorevde: (acik, neden) => eve({ tip: 'gorevde', acik, neden }),
        yaziciKagit: () => O?.yazici?.kagit ?? 0,
        baski: () => O?.baski ? { ...O.baski, benNo: O.benNo, bitDk: Math.round(OF.saatDk(O.baski.bitT, O.ayar.sure)), koyOdul: Motor.BASKI.koyOdul, alOdul: Motor.BASKI.alOdul } : null,
        saatDk: () => (O ? Math.floor(OF.saatDk(Math.max(0, O.t), O.ayar.sure)) : 480),
        toplantiKisiler: () => O ? O.oyuncular.filter(p => !O.cikti.has(p.no)).map(p => ({ ad: p.ad, resim: resimler[p.kar], ben: p.no === O.benNo })) : [],
      });
      PC.aktiflikFn(() => O?.ben?.oturuyor);
    }
    ekranGoster('hud');
    oturmaGorunumu();
    oyuncuCiz();
    buyuk('🏢 MESAİ BAŞLIYOR!', 'Çalış, para kazan… ve fırsat kolla 😏', 3000);
    Ses.basla();
  }
  // Patronun bakış alanı: yerde yarı saydam kırmızı dilim
  function bakisKonisi() {
    const P = OF.PATRON, r = 14;   // patronun görüş mesafesine yakın
    // -y yönünde çizilen dilim, x ekseninde -90° döndürülünce +z'ye (patronun önüne) bakar
    const geo = new THREE.CircleGeometry(r, 24, -Math.PI / 2 - P.gorusAci, P.gorusAci * 2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.05, 0.04), transparent: true, opacity: 0.0, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.02;
    const g = new THREE.Group(); g.add(m); g.userData.m = m; return g;
  }
  function kahveCiz() {
    const k = O ? Math.ceil(((O.kahveBitis || 0) - performance.now()) / 1000) : 0;
    $('kahveYazi').textContent = k > 0 ? `☕ Kahve bonusu: ${k} sn` : '';
  }
  function oyuncuCiz() {
    if (!O) return;
    $('oyuncuTablo').innerHTML = O.oyuncular.map(p => {
      const u = O.uyari[p.no] || 0;
      return `<li class="${p.no === O.benNo ? 'ben' : ''} ${O.cikti.has(p.no) ? 'cikti' : ''}" style="--r:${renkHex(p.no)}"><span><i></i>${K.TIPLER[p.kar].em} ${kacis(p.ad)}</span><span>${O.kovulan.has(p.no) ? '🚫' : ''}${O.azardaki === p.no ? '😡' : ''}${'⚠️'.repeat(u)}</span></li>`;
    }).join('');
    $('benimPara').textContent = (O.para < 0 ? '−' : '') + Math.abs(O.para) + ' ₺';
    $('benimPara').classList.toggle('eksi', O.para < 0);
    $('supheDolu').style.width = O.suphe + '%';
    kahveCiz();
    $('benimUyari').textContent = O.benNo >= 0 ? ((O.uyari[O.benNo] || 0) ? `⚠️ Uyarı: ${O.uyari[O.benNo]}/2 (2'de azar!)` : '') : '';
  }

  // ---------- Mesajlar ----------
  function mesaj(m) {
    switch (m.tip) {
      case 'lobi':
        if (yonetici()) return;
        lobi = m.lobi; lobi.kariyer ||= {}; cerceveCiz();
        if (m.surum !== SURUM) $('lobiDurum').textContent = `⚠️ Sürümün farklı (sen ${SURUM}, oda ${m.surum}). Sayfayı yenile.`;
        lobiCiz(); return;
      case 'ahSesleri': Object.entries(m.sesler || {}).forEach(([id, v]) => Ses.ahYukle(id, v)); return;
      case 'lobiyeDon': oyunTemizle(); ekranGoster('lobi'); lobiCiz(); return;
      case 'basla': oyunKur(m); return;
    }
    if (!O) return;
    switch (m.tip) {
      case 'd': durumGeldi(m); break;
      case 'benim': O.suphe = m.suphe; O.uyari[O.benNo] = m.uyari; oyuncuCiz(); break;
      case 'para': {
        O.para = m.para; oyuncuCiz(); PC.paraGoster(m.para);
        const e = $('benimPara'); e.classList.remove('zipla'); void e.offsetWidth; e.classList.add('zipla');
        const Y = { saplak: ['🖐️ Şaplak attın: +', 'iyi'], cakmadi: ['🤫 Çaktırmadın! Bonus: +', 'iyi'], bildin: ['🎯 Doğru bildin: +', 'iyi'], bilindi: ['😬 Seni bildi! Ceza: ', 'kotu'], yakalandi: ['🚨 Patron yakaladı! Ceza: ', 'kotu'], azar: ['😡 Maaşından kesildi: ', 'kotu'], toplanti: ['📹 Toplantıya katıldın, prim: +', 'iyi'], toplantiKacti: ['📹 Toplantıya katılmadın! Kesinti: ', 'kotu'], gorevKahve: ['☕ Kahveli görev (+%50): +', 'iyi'], acil: ['🚨 Acil işi yetiştirdin! Prim: +', 'iyi'], acilKacti: ['🚨 Acil işi yetiştiremedin! Kesinti: ', 'kotu'], kovuldu: ['🚫 Kovuldun! Paran sıfırlandı: ', 'kotu'], telefon: ['📱 Müşteri memnun, satış geldi: +', 'iyi'], cikti: ['🖨️ Çıktını aldın, görev tamam: +', 'iyi'], multinet: ['🍽️ Multinet\'ler doğru yattı, prim: +', 'iyi'], baskiKoy: ['🧊 Koyduğun 3D parça basılıp alındı: +', 'iyi'], baskiAl: ['🧊 3D parçayı yazıcıdan çıkardın: +', 'iyi'], izlendi: ['👀 Patron izlerken işi bitirdin, prim: +', 'iyi'], multinetKotu: ['🍽️ Multinet\'ler yanlış/eksik yattı, az prim: +', 'sari'], telefonKotu: ['📱 Müşteri pek memnun kalmadı: +', ''] }[m.neden];
        if (Y) akis(Y[0] + m.k + ' ₺', Y[1]);
        if (m.k < 0) Ses.kesinti(); else if (m.neden !== 'gorev') Ses.para();
        break;
      }
      case 'olmaz':   // 'red' adı ağ katmanında oda reddi demek, kullanma!
      akis('✋ ' + m.neden, 'sari'); Ses.hata(); break;
      case 'saplak': saplakGeldi(m); break;
      case 'tahminSor': tahminAc(m.sure); break;
      case 'tahminSonuc': {
        if (m.h === O.benNo) { $('tahminPanel').classList.add('gizli'); O.tahmin = null; }
        if (m.dogru) { akis(`🎯 ${ad(m.h)} doğru bildi! Vuran: ${ad(m.vuran)}`, 'sari'); if (m.h === O.benNo) { buyuk('🎯 DOĞRU!', `Vuran ${ad(m.vuran)} idi`); Ses.dogru(); } }
        else if (m.tahmin >= 0) { akis(`🤫 ${ad(m.h)} "${ad(m.tahmin)}" dedi ama yanıldı! Vuran gizli kaldı.`, 'sari'); if (m.h === O.benNo) { buyuk('❌ YANLIŞ!', 'Vuran gizli kaldı…'); Ses.yanlis(); } }
        else { akis(`🤷 ${ad(m.h)} tahmin edemedi. Vuran gizli kaldı.`, 'sari'); if (m.h === O.benNo) Ses.yanlis(); }
        break;
      }
      case 'gicir': { const p = O.patron.s; Ses.gicirti(sesGucu(p.x, p.z) * (m.geri ? 0.6 : 1)); break; }
      case 'supheli':
        if (m.no === O.benNo) { buyuk('🤨 PATRON SENDEN ŞÜPHELENDİ!', O.ben?.oturuyor ? 'Yanına geliyor… çalışıyor görün!' : 'Yanına geliyor! Hemen masana dön ve çalış!', 2600); Ses.uyari(); }
        else akis(`🤨 Patron ${ad(m.no)}'dan şüphelendi, yanına gidiyor…`, 'sari');
        Ses.hmm();
        break;
      case 'kontrol': Ses.hmm(); break;
      // ---------- Patron başında dikilip görevini izliyor ----------
      case 'izlemeyeGeliyor':
        if (m.no === O.benNo) { buyuk('👀 PATRON SANA GELİYOR!', 'Görevini izleyecek… bitir, bırakma!', 2400); Ses.uyari(); }
        else akis(`👀 Patron ${ad(m.no)}'ın işini izlemeye gidiyor…`, 'sari');
        break;
      case 'izliyor':
        Ses.hmm();
        if (m.no === O.benNo) { PC.izleniyor(true); akis('👀 Patron arkanda! Görevi bitirene kadar izleyecek. Kalkma, görevi kapatma!', 'sari'); }
        else akis(`👀 Patron ${ad(m.no)}'ın arkasında dikilmiş, izliyor. (Patron o tarafa bakıyor!)`, 'sari');
        break;
      case 'izlemeBitti':
        if (m.no === O.benNo) {
          PC.izleniyor(false);
          if (m.iyi === true) { buyuk('👍 AFERİN!', 'Patron: "İşte böyle çalışılır!"', 2000); Ses.dogru(); }
          else if (m.iyi === null && !m.sessiz) akis('😮‍💨 Patron sıkılıp masasına döndü.', 'sari');
        } else if (m.iyi === true) akis(`👍 Patron ${ad(m.no)}'ı tebrik etti.`);
        break;
      case 'temiz': if (m.no === O.benNo) { buyuk('👍 KURTULDUN!', 'Patron: "Hmm… iyi, çalış böyle."', 2000); Ses.dogru(); } else akis(`👍 Patron ${ad(m.no)}'ı çalışırken buldu.`); break;
      case 'uyari': {
        O.uyari[m.no] = m.n;
        const neden = m.neden === 'saplak' ? 'şaplak atarken yakaladı' : m.neden === 'birakti' ? 'izlerken işini yarım bıraktı diye uyardı' : 'çalışmıyor diye uyardı';
        if (m.no === O.benNo) { buyuk(`⚠️ UYARI! (${m.n}/2)`, `Patron seni ${neden}${m.n >= 2 ? '' : '. Bir daha olursa azar!'}`, 2400); Ses.uyari(); }
        else akis(`⚠️ Patron ${ad(m.no)}'ı ${neden} (${m.n}/2)`, 'kotu');
        Ses.hey(); oyuncuCiz();
        break;
      }
      case 'cagir': {
        O.uyari[m.no] = 0; O.azardaki = m.no;
        if (m.no === O.benNo) azaraGit();
        else akis(`😡 Patron ${ad(m.no)}'ı odasına çağırdı!`, 'kotu');
        oyuncuCiz();
        break;
      }
      case 'azarBasla': O.azardaki = m.no; break;
      case 'kahveIctin':
        O.kahveBitis = performance.now() + m.sure * 1000;
        buyuk('☕ KAHVE İÇTİN!', `${m.sure} saniye boyunca görevler %50 fazla para veriyor. Hadi masana!`, 2400);
        break;
      case 'kahveSesi': Ses.kahve(sesGucu(m.x, m.z)); break;
      // ---------- Patron odadan çıkıyor ----------
      case 'patronCikiyor': {
        const pa = O.patron; Sahne.spriteSil(pa.balon); pa.balon = Sahne.baloncuk(m.yazi); pa.balonT = 2.6;
        akis(m.neden === 'kahve' ? '☕ Patron kahve almaya çıkıyor! Ne zaman döneceği belli değil…' : '📞 Patronun telefonu çaldı, dışarı çıkıyor! Kapıya kulak ver…', 'sari');
        Ses.hmm();
        break;
      }
      case 'patronDonuyor': break;   // haber yok: kapının gıcırtısı tek uyarı!
      // ---------- Acil iş ----------
      case 'acilIs':
        PC.acilIs(m.sure, m.odul);
        buyuk('🚨 ACİL İŞ!', `Patron sana acil iş verdi: ${m.sure} sn içinde bitir! +${m.odul} ₺ (bitiremezsen −${m.ceza} ₺)`, 3200);
        Ses.uyari();
        break;
      case 'acilDuyuru': if (m.no !== O.benNo) akis(`🚨 Patron ${ad(m.no)}'a acil iş verdi!`, 'sari'); break;
      case 'telefon': telefonGeldi(m); break;
      // ---------- 3D yazıcı ----------
      case 'baski': O.baski = { ...O.baski, ...m }; PC.baskiGuncelle?.(); break;
      case 'baskiBasladi': akis(`🧊 "${m.parca}" baskısı başladı, bitiş ${saatYazi(m.bitDk)}. Bitince bilgisayarlara e-posta gelecek.`, 'iyi'); Ses.yazici(1); break;
      case 'baskiBitti': Ses.yazici(sesGucu(OF.YAZICI3D.x, OF.YAZICI3D.z)); break;
      case 'baskiAlindi': akis(`🧊 ${ad(m.alan)} 3D yazıcıdan "${m.parca}" parçasını çıkardı.`, 'iyi'); break;
      case 'multinetYatti': akis(`🍽️ ${ad(m.no)}, ${m.sayi} kişinin Multinet kartına ${Number(m.tutar).toLocaleString('tr-TR')} ₺ yatırdı!`, 'iyi'); break;
      // ---------- Ortak yazıcı ----------
      case 'yazici':
        O.yazici = { kagit: m.kagit, bekleyen: m.bekleyen };
        Sahne.yaziciDurum(m.kagit, m.bekleyen.length); PC.yaziciGuncelle?.(m.kagit);
        break;
      case 'kagitSesi': Ses.kagit(sesGucu(OF.YAZICI.x, OF.YAZICI.z)); break;
      case 'yaziciCalisiyor': Ses.yazici(sesGucu(OF.YAZICI.x, OF.YAZICI.z)); break;
      case 'yazdiriliyor': PC.yazdirDurum(m.belge, 'yaziliyor'); akis(`🖨️ "${m.belge}" yazdırılıyor…`); break;
      case 'yazdirOlmadi': PC.yazdirDurum(m.belge, 'bekliyor'); akis('🖨️ ' + m.neden, 'sari'); Ses.hata(); break;
      case 'ciktiHazir': PC.yazdirDurum(m.belge, 'hazir'); akis(`📄 "${m.belge}" çıktın yazıcıda! Git, E ile al.`, 'sari'); Ses.bildirim(); break;
      case 'ciktiAlindi': PC.yazdirDurum(m.belge, 'alindi', m.odul); break;
      case 'kovuldu': {   // 16:30'dan sonra uyarı → işten kovuldu
        O.kovulan.add(m.no); O.uyari[m.no] = 0;
        const benim = m.no === O.benNo;
        buyuk(`🚫 ${benim ? 'KOVULDUN!' : ad(m.no) + ' İŞTEN KOVULDU!'}`, `${ad(m.no)}, ${O.patronAd} tarafından işten kovuldu. Kazandığı para sıfırlandı!`, 4200);
        akis(`🚫 ${ad(m.no)}, ${O.patronAd} tarafından işten kovuldu!`, 'kotu');
        const pa = O.patron; Sahne.spriteSil(pa.balon); pa.balon = Sahne.baloncuk(benim ? 'Kovuldun! Eşyalarını topla!' : `${ad(m.no)}, kovuldun! Eşyalarını topla!`); pa.balonT = 3;
        Ses.hey(); Ses.kovuldu();
        if (benim) PC.kovuldu(O.patronAd);
        oyuncuCiz();
        break;
      }
      case 'mailGeldi': {
        const kimden = m.kimden === 'patron' ? { ad: O.patronAd, eposta: O.patronEposta } : m.kimden === 'baski' ? { ad: '3D Yazıcı', eposta: '3dyazici' + O.alan } : { ad: ad(m.kimden), eposta: O.eposta[m.kimden] };
        PC.mailAl({ kimden: kimden.ad, eposta: kimden.eposta, konu: m.konu, metin: m.metin, dk: m.dk });
        Ses.bildirim();
        if (!O.ben?.oturuyor) akis(`📧 Yeni e-posta: ${kimden.ad} — "${m.konu}"`, 'sari');
        break;
      }
      case 'acilBitti':
        if (m.no === O.benNo) PC.acilBitti(m.ok);
        else akis(m.ok ? `✅ ${ad(m.no)} acil işi yetiştirdi.` : `❌ ${ad(m.no)} acil işi yetiştiremedi!`, m.ok ? '' : 'sari');
        break;
      // ---------- Günlük online toplantı ----------
      case 'toplantiMail':
        O.toplanti = { basDk: m.basDk, sonDk: m.sonDk, hatirlatildi: false };
        PC.toplantiDavet(m.basDk, m.sonDk);
        akis(`📧 Patrondan e-posta: bugün ${saatYazi(m.basDk)}'de ONLINE TOPLANTI var! (Bilgisayar → Posta)`, 'sari'); Ses.bildirim();
        break;
      case 'toplantiBasla':
        PC.toplantiBasladi();
        buyuk('📹 TOPLANTI BAŞLADI!', 'Bilgisayarında Posta → "Toplantıya katıl". Katılmazsan maaşından kesilir!', 3200);
        Ses.toplantiCal();
        break;
      case 'toplantiTamam': PC.toplantiKatildi(); akis('📹 Toplantıya katıldın. Bitene kadar masandan kalkma!', 'iyi'); break;
      case 'toplantiDustu': PC.toplantiDustu(); akis('📹 Masandan kalktığın için toplantıdan düştün! Otur ve yeniden katıl.', 'kotu'); Ses.hata(); break;
      case 'toplantiBitti': {
        PC.toplantiBitti();
        const kacan = O.oyuncular.filter(p => !O.cikti.has(p.no) && !m.katilan.includes(p.no)).map(p => p.ad);
        akis(kacan.length ? `📹 Toplantı bitti. Katılmayanlar: ${kacan.join(', ')} 😬` : '📹 Toplantı bitti. Herkes katıldı, patron mutlu! 👍', kacan.length ? 'sari' : 'iyi');
        break;
      }
      case 'soz': {
        const pa = O.patron; Sahne.spriteSil(pa.balon); pa.balon = Sahne.baloncuk(m.yazi); pa.balonT = 2.3;
        Ses.azar();
        break;
      }
      case 'azarBitti':
        if (O.azardaki === m.no) O.azardaki = null;
        if (m.no === O.benNo && O.ben) { O.ben.azar = false; O.ben.x = OF.PATRON.azarYeri.x; O.ben.z = OF.PATRON.azarYeri.z; buyuk('😮‍💨 AZAR BİTTİ', 'Hadi masana dön, E ile otur!', 2200); oturmaGorunumu(); }
        oyuncuCiz();
        break;
      case 'cikti': {
        O.cikti.add(m.no); akis(`🚪 ${ad(m.no)} oyundan çıktı`, 'kotu');
        const c = O.govdeler.get(m.no); if (c) { c.K.visible = false; c.et.visible = false; }
        oyuncuCiz(); break;
      }
      case 'son': oyunSonu(m); break;
    }
  }
  function durumGeldi(m) {
    const fark = m.t - O.t;
    if (Math.abs(fark) > 0.5) O.t = m.t; else O.t += fark * 0.2;
    m.l.forEach(([no, x, z, yaw, a]) => {
      if (no === O.benNo && O.ben && !O.ben.azar) return;
      const c = O.govdeler.get(no); if (!c) return;
      if (Math.hypot(c.hedef.x - x, c.hedef.z - z) > 4) { c.s.x = x; c.s.z = z; }
      c.hedef = { x, z, yaw, a };
      if (no === O.benNo && O.ben?.azar) { O.ben.x = x; O.ben.z = z; O.ben.yaw = yaw; }
    });
    const [px, pz, pyaw, durum, hedefNo] = m.p, pa = O.patron;
    if (Math.hypot(pa.hedef.x - px, pa.hedef.z - pz) > 4) { pa.s.x = px; pa.s.z = pz; }
    pa.hedef = { x: px, z: pz, yaw: pyaw }; pa.durum = durum; pa.hedefNo = hedefNo;
  }

  // ---------- Şaplak ----------
  function saplakGeldi(m) {
    const v = O.govdeler.get(m.v), h = O.govdeler.get(m.h);
    let en = null; if (h) { en = K.ense(h.K); h.vurYon = v && Math.sin(h.s.yaw) * (v.s.z - h.s.z) - Math.cos(h.s.yaw) * (v.s.x - h.s.x) > 0 ? 1 : -1; }
    if (v) K.saplakAt(v.K, en ? en.y : 1.5, en ? Math.hypot(en.x - v.s.x, en.z - v.s.z) : 1);
    setTimeout(() => {
      if (!O) return;
      if (h) { K.ense(h.K, en); K.saplakYe(h.K, h.vurYon); Sahne.sapEfekt(en.x, en.y, en.z, m.h === O.benNo ? 0 : 1); const ko = OF.KOLTUKLAR[O.oyuncular[m.h].koltuk]; if (h.s.a <= 1 || h.s.a === 4) Sahne.kagitUcur(ko.x, OF.MASA.h, Math.sign(ko.z) * 0.6, 8); }
      if (m.v === O.benNo) { O.vurusT = 0.55; Sahne.sarsinti(0.10, 0.22); navigator.vibrate?.(40); }
      const benYedim = m.h === O.benNo;
      const kel = K.TIPLER[O.oyuncular[m.h]?.kar]?.sac === 'kel';   // kel kafaya şaplak daha gür çıkar
      Ses.saplak(benYedim || m.v === O.benNo ? 1 : Math.min(1, sesGucu(m.x, m.z) * (kel ? 1.4 : 1)), O.oyuncular[m.h]?.id, kel);
      if (kel && h && !benYedim) Sahne.sarsinti(0.10);
      if (benYedim) PC.gorevKes();   // elindeki görev yarıda kalır
      if (benYedim) { O.yedimT = 1.3; Sahne.sarsinti(0.22, 0.6); navigator.vibrate?.([70, 40, 90]); flas(); buyuk('🖐️ ŞAAAP!', m.gordu ? `${ad(m.v)} vurdu… ve patron gördü!` : 'Ensen yandı! Kim vurdu?', 1500); }
      if (m.gordu) { akis(`🚨 Patron gördü! ${ad(m.v)}, ${ad(m.h)}'a şaplak attı!`, 'kotu'); Ses.hey(); }
      else if (!benYedim && m.v !== O.benNo) akis(`🖐️ ${ad(m.h)} şaplak yedi! Kim vurdu acaba? 🤭`);
      else if (m.v === O.benNo) buyuk('🖐️ ŞAAAP!', 'Hemen masana dön, çaktırma! 🤫', 1400);
    }, 170);
  }
  function tahminAc(sure) {
    O.tahmin = { bitis: performance.now() + sure * 1000, sure };
    const secenek = O.oyuncular.filter(p => p.no !== O.benNo && !O.cikti.has(p.no));
    $('tahminSecenek').innerHTML = secenek.map(p => `<button data-no="${p.no}" style="--r:${renkHex(p.no)}">${resim(p.kar, true)}<span>${kacis(p.ad)}</span></button>`).join('');
    $('tahminSecenek').querySelectorAll('[data-no]').forEach(b => { b.onclick = () => { eve({ tip: 'tahmin', no: +b.dataset.no }); $('tahminPanel').classList.add('gizli'); O.tahmin = null; Ses.tik(); }; });
    $('tahminPanel').classList.remove('gizli'); tekrarBasla();
    if (document.pointerLockElement) document.exitPointerLock();
  }
  // ---------- Ağır çekim tekrar: vuran hep aynı kara gölge, kim olduğu anlaşılmaz ----------
  let tek = null;
  function tekrarBasla() {
    tekrarBitir(); const p = O.oyuncular[O.benNo], sc = new THREE.Scene(); sc.userData.kucuk = true; sc.userData.poz = 0.95; isiklar(sc);
    const kur = K.yap(p.kar, p.giy), gol = K.yap(2), kara = new THREE.MeshBasicMaterial({ color: 0x06070a }); gol.traverse(o => { if (o.isMesh) { o.material = kara; o.onBeforeRender = o.name === 'kisi-govde' ? o.onBeforeRender : o.onBeforeRender; } });
    gol.position.set(-0.16, 0, -0.98); const s = Sahne.koltukG[0].clone(); s.position.set(0, 0, 0); s.rotation.set(0, 0, 0); sc.add(kur, gol, s); for (let i = 0; i < 20; i++) { K.guncelle(kur, 'oturBos', 0.05, 0, 1); K.guncelle(gol, 'dur', 0.05, 0, 1); }
    tek = { sc, kur, gol, kara, cam: new THREE.PerspectiveCamera(34, 1.7, 0.1, 20), c: $('tekrarTuval'), t: 0, b: 0, vur: false, ye: false, bk: 0 };
  }
  function tekrarBitir() { if (!tek) return; K.sil(tek.kur); K.sil(tek.gol); tek.kara.dispose(); tek = null; }
  function tekrarKare(dt) {
    if (!tek) return; if (!O?.tahmin) { tekrarBitir(); return; } const k = tek; k.bk += dt; if (k.bk < (Gorsel.kalite === 'dusuk' ? 0.09 : 0.045)) return; const g = Math.min(0.1, k.bk); k.bk = 0; k.t += g; const yavas = k.t > 0.35 && k.t < 2.9 ? 0.20 : 1, a = g * yavas; k.b += a;
    if (!k.vur && k.t > 0.35) { k.vur = true; k.b = 0; const e = K.ense(k.kur); K.saplakAt(k.gol, e.y, Math.hypot(e.x - k.gol.position.x, e.z - k.gol.position.z)); } if (k.vur && !k.ye && k.b >= 0.17) { k.ye = true; K.saplakYe(k.kur, 1, 6); }
    K.guncelle(k.kur, 'oturBos', a, 0, 1); K.guncelle(k.gol, 'dur', a, 0, 1); const d = 1.95 - 0.10 * k.t; k.cam.position.set(Math.cos(0.15 + k.t * 0.07) * d, 1.42, -0.22 + Math.sin(0.15 + k.t * 0.07) * d * 0.6); k.cam.lookAt(0, 1.24, -0.42); k.sc.updateMatrixWorld(true); Gorsel.kucukCiz(k.sc, k.cam, k.c); if (k.t > 4.2) { k.t = 0; k.vur = k.ye = false; }
  }
  // yakındaki şaplaklanabilir kişi (arkasında olduğun)
  function saplakHedefi() {
    if (!O?.ben || O.ben.oturuyor || O.ben.azar) return null;
    let en = null, ed = 99;
    O.govdeler.forEach((c, no) => {
      if (no === O.benNo || O.cikti.has(no) || c.hedef.a === 5) return;
      const d = Math.hypot(c.s.x - O.ben.x, c.s.z - O.ben.z);
      if (d < ed && OF.arkasinda(O.ben.x, O.ben.z, c.s.x, c.s.z, c.s.yaw)) { ed = d; en = no; }
    });
    return en;
  }
  function yaziciyaYakin() { const b = O?.ben; return !!(b && !b.oturuyor && !b.azar && Math.hypot(b.x - OF.YAZICI.x, b.z - OF.YAZICI.z) < OF.YAZICI.menzil); }
  function baskiyaYakin() { const b = O?.ben; return !!(b && !b.oturuyor && !b.azar && Math.hypot(b.x - OF.YAZICI3D.x, b.z - OF.YAZICI3D.z) < OF.YAZICI3D.menzil); }
  function baskiEylemYazi() {
    const B = O.baski, rol = O.oyuncular[O.benNo]?.rol, AD = { makine: 'Makine Mühendisi', mekanik: 'Mekanik' };
    if (!B.koyucu) return ['ℹ️', '3D yazıcıyı Makine Mühendisi ve Mekanik kullanır', false];
    if (B.durum === 'bos') return rol === B.koyucu ? ['🧊', '3D yazıcıya parça koy (baskı başlat)', true] : ['ℹ️', `3D yazıcı: parçayı ${AD[B.koyucu]} koyar`, false];
    if (B.durum === 'basiyor') { const p = Math.max(0, Math.min(1, (O.t - B.basT) / Math.max(0.1, B.bitT - B.basT))); return ['⏳', `3D baskı sürüyor: %${Math.round(p * 100)} (bitiş ${saatYazi(Math.round(OF.saatDk(B.bitT, O.ayar.sure)))})`, false]; }
    return rol === B.alici ? ['🧊', `3D parçayı çıkar: "${B.parca}"`, true] : ['ℹ️', `Parça hazır, ${AD[B.alici]} alacak`, false];
  }
  function kahveyeYakin() { const b = O?.ben; return !!(b && !b.oturuyor && !b.azar && Math.hypot(b.x - OF.KAHVE.x, b.z - OF.KAHVE.z) < OF.KAHVE.menzil); }
  function koltugaYakin() { const b = O?.ben; if (!b || b.oturuyor || b.azar) return false; const y = OF.kalkYeri(b.koltuk); return Math.hypot(b.x - y.x, b.z - y.z) < 1.1 || Math.hypot(b.x - b.koltuk.x, b.z - b.koltuk.z) < 0.9; }
  function eylem() {
    if (!O?.ben || O.bitti || O.ben.azar) return;
    if (O.ben.oturuyor) return;
    const h = saplakHedefi();
    if (h !== null) {
      if (performance.now() < O.saplakBekle) return;
      O.saplakBekle = performance.now() + 1200;
      eve({ tip: 'sapla', h });
      // kendi kolum hemen kalksın (ev cevabı gelince ses çıkar)
      return;
    }
    if (kahveyeYakin()) { eve({ tip: 'kahve' }); return; }
    if (yaziciyaYakin()) { eve({ tip: O.yazici.bekleyen.includes(O.benNo) ? 'ciktiAl' : 'kagitKoy' }); return; }
    if (baskiyaYakin()) { const [, yazi, yapar] = baskiEylemYazi(); if (yapar) eve({ tip: 'baski3d' }); else akis(yazi, 'sari'); return; }
    if (koltugaYakin()) return otur();
    akis('🖐️ Şaplak için birinin ARKASINA geç. Oturmak için koltuğuna git.', 'sari');
  }

  // ---------- Oturma / kalkma ----------
  function otur() {
    const b = O.ben; if (!b) return;
    const k = b.koltuk; b.oturuyor = true; b.x = k.x; b.z = k.z; b.yaw = k.yaw; b.arka = false;
    O.sonEtkinlik = O.t;
    O.kalkHazir = performance.now() + KALK_BEKLE * 1000;   // oturduktan sonra bir süre kalkamazsın
    oturmaGorunumu(); Ses.tik();
  }
  function kalk() {
    const b = O?.ben; if (!b || !b.oturuyor || b.azar || O.bitti) return;
    const kalan = Math.ceil((O.kalkHazir - performance.now()) / 1000);
    if (kalan > 0) { akis(`🪑 Yeni oturdun: ${kalan} sn daha kalkamazsın.`, 'sari'); Ses.hata(); return; }
    if (b.arka) arkaBas(false);
    const y = OF.kalkYeri(b.koltuk); b.oturuyor = false; b.x = y.x; b.z = y.z; b.arka = false;
    kam.yaw = b.yaw; kam.pitch = 0.45;  // masaya (arkadaşlarına) doğru bak
    oturmaGorunumu(); Ses.salla();
  }
  function azaraGit() {
    const b = O.ben; if (!b) return;
    b.azar = true; b.oturuyor = false; b.arka = false;
    const Y = OF.PATRON.azarYeri; b.x = Y.x; b.z = Y.z; b.yaw = -Math.PI / 2;
    oturmaGorunumu(); kontrolGoster(false);
    buyuk('😡 PATRON SENİ ODASINA ÇAĞIRDI!', '2 uyarı aldın. Şimdi azar yiyeceksin…', 3000);
    Ses.uyari();
  }
  function oturmaGorunumu() {
    const b = O?.ben; const pcAcik = !!(b && b.oturuyor && !b.arka && !O.bitti);
    $('pc').classList.toggle('gizli', !pcAcik);
    document.body.classList.toggle('pcAcik', pcAcik);
    kontrolGoster(!!(b && !b.oturuyor && !b.azar && !O.bitti));
    const c = O?.govdeler.get(O.benNo); if (c) c.K.visible = !(b && b.oturuyor);
    if (b && b.oturuyor && document.pointerLockElement) document.exitPointerLock();
    ipucuCiz();
  }
  $('kalkBtn').onclick = () => kalk();
  // Arkana bakış: en fazla ARKA_SURE sn sürer, bitince ARKA_BEKLE sn tekrar bakamazsın
  let arkaZaman = null;
  function arkaBas(v) {
    const b = O?.ben; if (!b || !b.oturuyor) return;
    if (v === b.arka) return;
    if (v) {
      const kalan = Math.ceil((O.arkaHazir - performance.now()) / 1000);
      if (kalan > 0) { akis(`👀 Tekrar arkana bakmak için ${kalan} sn bekle.`, 'sari'); Ses.hata(); return; }
      clearTimeout(arkaZaman); arkaZaman = setTimeout(() => arkaBas(false), ARKA_SURE * 1000);
    } else { clearTimeout(arkaZaman); O.arkaHazir = performance.now() + ARKA_BEKLE * 1000; }
    b.arka = v; $('arkaBtn').classList.toggle('basili', v); oturmaGorunumu();
  }
  // düğmelerde kalan süre
  function beklemeCiz() {
    if (!O?.ben) return;
    const simdi = performance.now(), k = Math.ceil((O.kalkHazir - simdi) / 1000), a = Math.ceil((O.arkaHazir - simdi) / 1000);
    const kb = $('kalkBtn'), ab = $('arkaBtn'), kbk = dokun ? '' : ' <kbd>Boşluk</kbd>', abk = dokun ? '' : ' <kbd>Q</kbd>';
    const ky = k > 0 ? `🚶 Kalk (${k})` : '🚶 Kalk' + kbk, ay = a > 0 && !O.ben.arka ? `👀 Arkana bak (${a})` : '👀 Arkana bak' + abk;
    if (kb.dataset.y !== ky) { kb.dataset.y = ky; kb.innerHTML = ky; kb.classList.toggle('bekliyor', k > 0); }
    if (ab.dataset.y !== ay) { ab.dataset.y = ay; ab.innerHTML = ay; ab.classList.toggle('bekliyor', a > 0 && !O.ben.arka); }
  }
  $('arkaBtn').addEventListener('pointerdown', e => { e.preventDefault(); arkaBas(true); });
  // arkaya bakarken PC kapanır; bırakınca geri dönmek için ekrana dokun / Q'yu bırak
  ['pointerup', 'pointercancel'].forEach(t => $('arkaBtn').addEventListener(t, () => {}));

  // ---------- Klavye / fare / dokunmatik ----------
  const kam = { yaw: 0, pitch: 0.3 };
  const tus = new Set();
  const joy = { x: 0, y: 0, id: null };
  let sinsiDokun = false;
  addEventListener('keydown', e => {
    const yaziAlani = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName);
    const k = e.key.toLowerCase();
    if (!O || O.bitti || $('hud').classList.contains('gizli')) return;
    const b = O.ben;
    // bilgisayardayken tuşlar bilgisayara gider; sadece Boşluk (yazı alanı dışında) ve Q oyunundur
    if (b?.oturuyor && !b.arka) {
      if (yaziAlani) return;
      if (k === ' ') { e.preventDefault(); kalk(); return; }
      if (k === 'q' && !e.repeat) { arkaBas(true); return; }
      return;
    }
    if (b?.oturuyor && b.arka) { if (k === ' ') { e.preventDefault(); arkaBas(false); kalk(); } return; }
    if (yaziAlani) return;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.ctrlKey) e.preventDefault();
    if (!e.repeat) {
      if (k === 'e' || k === 'f') eylem();
      if (k === 'm') mikDegistir();
    }
    tus.add(k);
  });
  addEventListener('keyup', e => { const k = e.key.toLowerCase(); tus.delete(k); if (k === 'q' && O?.ben?.arka) arkaBas(false); });
  addEventListener('blur', () => { tus.clear(); joy.x = joy.y = 0; if (O?.ben?.arka) arkaBas(false); });
  const kanvas = $('sahne');
  let surukle = null;
  const yuruyor = () => O && !O.bitti && O.ben && !O.ben.oturuyor && !$('hud').classList.contains('gizli');
  kanvas.addEventListener('pointerdown', e => {
    Ses.baslat();
    if (O?.ben?.arka) { arkaBas(false); return; }
    if (!yuruyor()) return;
    if (e.pointerType === 'mouse') {
      if (document.pointerLockElement === kanvas) { if (e.button === 0) eylem(); return; }
      if (!O.ben.azar) try { kanvas.requestPointerLock?.(); } catch (x) { }
    }
    surukle = { id: e.pointerId, x: e.clientX, y: e.clientY };
    try { kanvas.setPointerCapture(e.pointerId); } catch (x) { }
  });
  kanvas.addEventListener('pointermove', e => {
    if (document.pointerLockElement === kanvas) return;
    if (!surukle || surukle.id !== e.pointerId) return;
    kameraCevir(e.clientX - surukle.x, e.clientY - surukle.y, e.pointerType === 'touch' ? 1.5 : 1);
    surukle.x = e.clientX; surukle.y = e.clientY;
  });
  const birak = e => { if (surukle && surukle.id === e.pointerId) surukle = null; };
  kanvas.addEventListener('pointerup', birak); kanvas.addEventListener('pointercancel', birak);
  kanvas.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('mousemove', e => { if (document.pointerLockElement === kanvas && yuruyor()) kameraCevir(e.movementX, e.movementY, 0.9); });
  document.addEventListener('pointerlockchange', ipucuCiz);
  function kameraCevir(dx, dy, k = 1) {
    kam.yaw -= dx * 0.0042 * k;
    kam.pitch = Math.max(-0.35, Math.min(1.2, kam.pitch + dy * 0.0036 * k));
  }
  // joystick
  const J = $('joystick'), JT = $('joyTop');
  J.addEventListener('pointerdown', e => { e.preventDefault(); Ses.baslat(); joy.id = e.pointerId; try { J.setPointerCapture(e.pointerId); } catch (x) { } joyAyarla(e); });
  J.addEventListener('pointermove', e => { if (joy.id === e.pointerId) joyAyarla(e); });
  const joyBirak = e => { if (joy.id !== e.pointerId) return; joy.id = null; joy.x = joy.y = 0; JT.style.transform = ''; };
  J.addEventListener('pointerup', joyBirak); J.addEventListener('pointercancel', joyBirak); J.addEventListener('lostpointercapture', joyBirak);
  function joyAyarla(e) {
    const r = J.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = r.width / 2;
    let dx = (e.clientX - cx) / R, dy = (e.clientY - cy) / R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    joy.x = dx; joy.y = dy; JT.style.transform = `translate(${dx * R * 0.6}px, ${dy * R * 0.6}px)`;
  }
  $('eylemBtn').addEventListener('pointerdown', e => { e.preventDefault(); eylem(); });
  $('sinsiBtn').addEventListener('pointerdown', e => { e.preventDefault(); sinsiDokun = !sinsiDokun; $('sinsiBtn').classList.toggle('basili', sinsiDokun); });
  function kontrolGoster(v) { document.querySelectorAll('.kontrol').forEach(e => e.classList.toggle('gizli2', !v)); }
  kontrolGoster(false);
  function ipucuCiz() {
    if (!O || dokun) { $('ipucu').textContent = ''; return; }
    const b = O.ben;
    if (!b) { $('ipucu').textContent = ''; return; }
    if (b.azar) { $('ipucu').textContent = '😡 Azar yiyorsun… bekle.'; return; }
    if (b.oturuyor) { $('ipucu').textContent = b.arka ? 'Q bırak: bilgisayara dön · Boşluk: kalk' : 'Fareyle bilgisayarı kullan · Boşluk: kalk · Q basılı: arkana bak'; return; }
    const kilit = document.pointerLockElement === kanvas;
    $('ipucu').textContent = `WASD yürü · Ctrl/C basılı: sessiz yürü · E / sol tık: şaplak (arkasından) · Koltuğunda E: otur · ${kilit ? 'Esc: fareyi bırak' : 'Sahneye tıkla: fareyle bak'}`;
  }

  // ---------- Her kare ----------
  function benimKare(dt) {
    const b = O.ben;
    if (b.oturuyor || b.azar) { b.hareket = false; return; }
    const v = k => tus.has(k);
    let ileri = (v('w') || v('arrowup') ? 1 : 0) - (v('s') || v('arrowdown') ? 1 : 0);
    let yan = (v('d') || v('arrowright') ? 1 : 0) - (v('a') || v('arrowleft') ? 1 : 0);
    if (joy.id !== null) { ileri = -joy.y; yan = joy.x; }
    const l = Math.hypot(ileri, yan);
    b.sinsi = v('control') || v('c') || sinsiDokun;
    b.hareket = l > 0.1;
    if (b.hareket) {
      if (l > 1) { ileri /= l; yan /= l; }
      const hiz = (b.sinsi ? SINSI_HIZ : HIZ) * Math.min(1, l);
      // kamera yönüne göre: ileri = kameranın baktığı yön
      const fx = Math.sin(kam.yaw), fz = Math.cos(kam.yaw), sx = -Math.cos(kam.yaw), sz = Math.sin(kam.yaw);
      const mx = fx * ileri + sx * yan, mz = fz * ileri + sz * yan;
      b.x += mx * hiz * dt; b.z += mz * hiz * dt;
      const hedefYaw = Math.atan2(mx, mz);
      b.yaw += OF.aciFark(b.yaw, hedefYaw) * Math.min(1, dt * 12);
      OF.it(b);
      // diğer oyuncuların ve patronun içinden geçme
      const it2 = (x, z, r = 0.6) => { const dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz); if (d < r && d > 1e-4) { b.x = x + dx / d * r; b.z = z + dz / d * r; } };
      O.govdeler.forEach((c, no) => { if (no !== O.benNo && !O.cikti.has(no)) it2(c.s.x, c.s.z); });
      it2(O.patron.s.x, O.patron.s.z);
      // sandalyelerin içinden geçme (boş olanlar biraz geride durur)
      Sahne.koltukG.forEach(kg => { if (kg) it2(kg.position.x, kg.position.z, OF.SANDALYE_R + OF.GOVDE_R); });
      OF.it(b);
      if (!b.sinsi) { O.adimT -= dt; if (O.adimT <= 0) { O.adimT = 0.42; Ses.adim(0.7); } }
    }
  }
  function animKodu() {
    const b = O.ben;
    if (b.azar) return 5;
    if (b.oturuyor) { if (b.arka) return 4; const cal = O.t - O.sonEtkinlik < 1.5 || PC.claudeYaziyor || PC.toplantida; return cal ? 0 : 1; }
    return b.hareket ? (b.sinsi ? 6 : 3) : 2;
  }
  function govdeKare(dt) {
    O.govdeler.forEach((c, no) => {
      if (O.cikti.has(no)) return;
      if (no === O.benNo && O.ben) {
        const b = O.ben; c.s.x = b.x; c.s.z = b.z; c.s.yaw = b.yaw; c.s.a = animKodu();
      } else {
        const h = c.hedef, k = Math.min(1, dt * 10);
        c.s.x += (h.x - c.s.x) * k; c.s.z += (h.z - c.s.z) * k; c.s.yaw += OF.aciFark(c.s.yaw, h.yaw) * k; c.s.a = h.a;
        // başkasının ayak sesi (sinsi yürümüyorsa)
        if (h.a === 3) { c.adimT -= dt; if (c.adimT <= 0) { c.adimT = 0.42; Ses.adim(sesGucu(c.s.x, c.s.z) * 0.9); } }
      }
      const s = c.s, oturan = s.a <= 1 || s.a === 4;
      // oturan biri koltuğunda: koltuğa yapıştır
      const ko = OF.KOLTUKLAR[O.oyuncular[no].koltuk];
      if (oturan) { c.K.position.set(ko.x, 0, ko.z); c.K.rotation.y = ko.yaw; }
      else { c.K.position.set(s.x, 0, s.z); c.K.rotation.y = s.yaw; }
      const hiz = s.a === 6 ? 1.2 : s.a === 3 ? 2.6 : 0;
      const ck = Sahne.camera.position; K.basGizle(c.K, no === O.benNo && !!O.ben?.oturuyor); K.guncelle(c.K, ANIM[s.a] || 'dur', dt, hiz, Math.hypot(ck.x - c.K.position.x, ck.z - c.K.position.z));
      c.et.position.set(c.K.position.x, (c.K.userData.boy || 1) * (oturan ? 1.62 : 2.08), c.K.position.z);
      // koltuk: kalkınca biraz geride dursun
      const kg = Sahne.koltukG[ko.no];
      if (kg) { const geri = oturan ? 0 : 0.35; kg.position.set(ko.x, 0, ko.z + Math.sign(ko.z) * geri); }
      Sahne.ekranCiz(ko.no, oturan ? (no === O.benNo && PC.claudeYaziyor ? 'claude' : 'is') : 'kapali');
    });
  }
  const GOREN = new Set(['bakiyor', 'yuruyor', 'kontrol', 'azarliyor', 'izliyor']);
  function patronKare(dt) {
    const pa = O.patron, h = pa.hedef, k = Math.min(1, dt * 8);
    pa.s.x += (h.x - pa.s.x) * k; pa.s.z += (h.z - pa.s.z) * k; pa.s.yaw += OF.aciFark(pa.s.yaw, h.yaw) * k;
    const oturuyor = ['oturuyor', 'donuyor', 'bakiyor', 'geriDonuyor'].includes(pa.durum);
    pa.K.position.set(pa.s.x, 0, pa.s.z); pa.K.rotation.y = pa.s.yaw;
    const anim = oturuyor ? (pa.durum === 'oturuyor' ? 'otur' : 'oturBos') : pa.durum === 'yuruyor' ? 'yuru' : pa.durum === 'kontrol' || pa.durum === 'izliyor' ? 'bel' : pa.durum === 'azarliyor' ? 'isaret' : 'dur';
    K.guncelle(pa.K, anim, dt, 1.9, Math.hypot(Sahne.camera.position.x - pa.s.x, Sahne.camera.position.z - pa.s.z));
    // koltuk patronla birlikte döner
    const pk = Sahne.patronKoltuk;
    if (oturuyor) { pk.rotation.y = pa.s.yaw; pk.position.set(OF.PATRON.koltuk.x, 0, OF.PATRON.koltuk.z); }
    // bakış alanı
    const gor = GOREN.has(pa.durum), km = pa.koni.userData.m;
    if (gor && !O.koniAnlatildi && O.t > 0) { O.koniAnlatildi = true; akis('🔴 Yerdeki kırmızı alan = patronun GÖRDÜĞÜ yer. O alanda ayakta durma, şaplak atma!', 'sari'); }
    km.material.opacity += ((gor ? 0.13 : 0) - km.material.opacity) * Math.min(1, dt * 6);
    pa.koni.position.set(pa.s.x, 0, pa.s.z); pa.koni.rotation.y = pa.s.yaw;
    // kafasının üstünde ❓ / ❗
    const isaret = pa.durum === 'azarliyor' ? '❗' : pa.durum === 'izliyor' ? '👀' : (pa.hedefNo >= 0 && (pa.durum === 'yuruyor' || pa.durum === 'kontrol' || pa.durum === 'kalkiyor')) ? '❓' : null;
    if (isaret !== pa.isaretTur) { Sahne.spriteSil(pa.isaret); pa.isaret = isaret ? Sahne.etiketYap(isaret + (pa.hedefNo >= 0 && isaret === '❓' ? ' ' + ad(pa.hedefNo) : ''), '#ffd84a') : null; pa.isaretTur = isaret; }
    if (pa.isaret) pa.isaret.position.set(pa.s.x, 2.33 + Math.sin(performance.now() / 150) * 0.05, pa.s.z);
    if (pa.et) { const otur = ['oturuyor', 'donuyor', 'bakiyor', 'geriDonuyor'].includes(pa.durum); pa.et.position.set(pa.s.x, otur ? 1.68 : 2.10, pa.s.z); pa.et.visible = pa.durum !== 'disarida'; }
    if (pa.balon) { pa.balonT -= dt; pa.balon.position.set(pa.s.x, 2.62, pa.s.z); if (pa.balonT <= 0) { Sahne.spriteSil(pa.balon); pa.balon = null; } }
  }
  const camHedef = new THREE.Vector3(), camPoz = new THREE.Vector3(), _goz = new THREE.Vector3();
  // vuruş anında görüntü hedefe doğru sıçrar, sinsi yürürken hafif daralır
  function fovKare(cam, dt, taban) { let f = taban; if (O.vurusT > 0) { O.vurusT -= dt; const x = 0.55 - Math.max(0, O.vurusT); f -= 15 * Math.exp(-x * 7) * Math.min(1, x * 40); } O.fov = (O.fov || taban) + (f - (O.fov || taban)) * Math.min(1, dt * (O.vurusT > 0 ? 40 : 6)); if (Math.abs(cam.fov - O.fov) > 0.01) { cam.fov = O.fov; cam.updateProjectionMatrix(); } }
  function kameraKare(dt) {
    const cam = Sahne.camera, b = O.ben; if (!b?.oturuyor) { O.otKam = false; O.basYaw = 0; }
    if (!b) {   // izleyici: yukarıdan
      camPoz.set(0, 7, 8); camHedef.set(0, 0, 0);
    } else if (b.oturuyor) {
      // kendi gözünden: Q ile baş omzun üstünden arkaya döner; ensene yiyince baş öne savrulur
      const g = O.govdeler.get(O.benNo)?.K; if (g) K.goz(g, _goz); else _goz.set(b.koltuk.x, 1.25, b.koltuk.z);
      const hd = b.arka ? 2.72 : 0; O.basYaw = (O.basYaw || 0) + (hd - (O.basYaw || 0)) * (1 - Math.exp(-dt * 9)); if (O.yedimT > 0) O.yedimT -= dt; const y = 1.3 - Math.max(0, O.yedimT || 0), sav = O.yedimT > 0 ? Math.exp(-y * 3.4) * Math.sin(Math.min(1, y * 9) * Math.PI / 2) : 0, ya = b.koltuk.yaw + O.basYaw, yt = -0.13 - 0.55 * sav + 0.10 * Math.sin(Math.min(Math.PI, O.basYaw));
      const ont = 0.06, bx = Math.sin(b.koltuk.yaw), bz = Math.cos(b.koltuk.yaw); camPoz.set(_goz.x - bx * (0.10 * (O.basYaw / 2.72)) + Math.sin(ya) * ont, _goz.y + 0.02, _goz.z - bz * (0.10 * (O.basYaw / 2.72)) + Math.cos(ya) * ont);
      const k = O.otKam ? 1 - Math.exp(-dt * 30) : 1 - Math.exp(-dt * 8); cam.position.lerp(camPoz, k); if (!O.otKam && cam.position.distanceTo(camPoz) < 0.03) O.otKam = true;
      camHedef.set(cam.position.x + Math.sin(ya) * Math.cos(yt) * 3, cam.position.y + Math.sin(yt) * 3, cam.position.z + Math.cos(ya) * Math.cos(yt) * 3); O.bakis ||= camHedef.clone(); O.bakis.lerp(camHedef, O.otKam ? 1 : k); cam.lookAt(O.bakis); fovKare(cam, dt, 62); return;
    } else if (b.azar) {
      // yandan: hem sen hem patron görünür
      camPoz.set(b.x + 0.6, 2.3, b.z + 3.4); camHedef.set((b.x + OF.PATRON.koltuk.x) / 2, 1.4, b.z);
    } else {
      const uz = 3.8, cp = Math.cos(kam.pitch), sp = Math.sin(kam.pitch);
      const hx = b.x, hz = b.z, hy = 1.7;
      let d = uz;
      // duvar ve tavana çarpmasın
      const dx = -Math.sin(kam.yaw) * cp, dz = -Math.cos(kam.yaw) * cp;
      const R = OF.ODA, pay = 0.25;
      const lim = (p, dd, a, b2) => dd > 1e-4 ? (b2 - pay - p) / dd : dd < -1e-4 ? (a + pay - p) / dd : 99;
      d = Math.min(d, lim(hx, dx, R.x1, R.x2), lim(hz, dz, R.z1, R.z2), sp > 0.01 ? (R.h - 0.25 - hy) / sp : 99);
      d = Math.max(0.4, d);
      // omuz kamerası: biraz sağdan bakar ki önündeki kişiyi kendi gövden kapatmasın
      const rx = -Math.cos(kam.yaw) * 0.6, rz = Math.sin(kam.yaw) * 0.6;
      const ox = Math.max(R.x1 + pay, Math.min(R.x2 - pay, hx + dx * d + rx)), oz = Math.max(R.z1 + pay, Math.min(R.z2 - pay, hz + dz * d + rz));
      camPoz.set(ox, hy + sp * d, oz);
      camHedef.set(hx - dx * 1.6 + rx, hy - 0.2, hz - dz * 1.6 + rz);
    }
    const k = Math.min(1, dt * 14);
    cam.position.lerp(camPoz, k);
    O.bakis ||= camHedef.clone(); O.bakis.lerp(camHedef, k);
    cam.lookAt(O.bakis); fovKare(cam, dt, b?.sinsi ? 57 : 62);
  }
  // yakındaki eylemi göster: şaplak ya da otur
  function eylemCiz() {
    const b = O.ben, e = $('eylemYazi');
    if (!b || b.oturuyor || b.azar || O.bitti) { e.classList.add('gizli'); $('eylemBtn').textContent = '🖐️'; return; }
    const h = saplakHedefi();
    if (h !== null) { e.textContent = (dokun ? '🖐️ ' : 'E: ') + `ŞAPLAK! (${ad(h)})`; e.className = 'saplak'; $('eylemBtn').textContent = '🖐️'; }
    else if (yaziciyaYakin()) { const benim = O.yazici.bekleyen.includes(O.benNo); e.textContent = (dokun ? (benim ? '📄 ' : '🖨️ ') : 'E: ') + (benim ? 'Çıktını al' : `Yazıcıya kağıt koy (kağıt: ${O.yazici.kagit})`); e.className = ''; $('eylemBtn').textContent = benim ? '📄' : '🖨️'; }
    else if (baskiyaYakin()) { const [em, yazi, yapar] = baskiEylemYazi(); e.textContent = (dokun ? em + ' ' : (yapar ? 'E: ' : '')) + yazi; e.className = ''; $('eylemBtn').textContent = em; }
    else if (kahveyeYakin()) { e.textContent = (dokun ? '☕ ' : 'E: ') + 'Kahve iç (görevler +%50)'; e.className = ''; $('eylemBtn').textContent = '☕'; }
    else if (koltugaYakin()) { e.textContent = (dokun ? '🪑 ' : 'E: ') + 'Otur ve çalış'; e.className = ''; $('eylemBtn').textContent = '🪑'; }
    else { e.classList.add('gizli'); $('eylemBtn').textContent = '🖐️'; }
  }
  const saatYazi = dk => `${String(Math.floor(dk / 60)).padStart(2, '0')}:${String(dk % 60).padStart(2, '0')}`;
  function saatCiz() {
    const sure = O.ayar.sure, t = Math.max(0, Math.min(sure, O.t));
    const dk = Math.floor(OF.saatDk(t, sure));   // 08:00 → 17:00
    const s = `${String(Math.floor(dk / 60)).padStart(2, '0')}:${String(dk % 60).padStart(2, '0')}`;
    $('saatYazi').textContent = O.t < 0 ? '07:59' : s;
    Sahne.saatAyarla(O.t < 0 ? 7 * 60 + 59 : dk);
    const kalan = Math.max(0, Math.ceil(sure - O.t));
    const mola = OF.molaMi(O.t, sure);
    $('kalanYazi').textContent = O.t < 0 ? `Mesai ${Math.ceil(-O.t)} sn sonra başlıyor` : mola ? '🍽️ Öğle arası · 13:00\'te işbaşı' : `Mesainin bitmesine ${Math.floor(kalan / 60)}:${String(kalan % 60).padStart(2, '0')}`;
    PC.saatCiz(s);
    // toplantıya 15 dakika kala hatırlatma
    const T = O.toplanti;
    if (T && !T.hatirlatildi && O.t >= 0 && dk >= T.basDk - 15 && dk < T.basDk) { T.hatirlatildi = true; akis(`⏰ ${saatYazi(T.basDk)}'de online toplantı var! Masanda ol.`, 'sari'); Ses.bildirim(); }
    if (O.tahmin) { const k = Math.max(0, (O.tahmin.bitis - performance.now()) / (O.tahmin.sure * 1000)); $('tahminSureDolu').style.width = (k * 100) + '%'; }
  }

  // ---------- Öğle arası: Metin Usta Kebap kuryesi ----------
  // Herkeste aynı oyun saatine göre çalışır (ağdan mesaj gerekmez).
  // kapının dışındaki koridordan (z 8.4) girer, kapıdan geçer, masaya gelir
  const KURYE_YOL = [[5.5, 8.4], [5.5, 6.1], [5.5, 2.75], [1.0, 2.75]], KURYE_HIZ = 2.2, KURYE_BEKLE = 2.6;
  const yolUz = KURYE_YOL.slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - KURYE_YOL[i][0], p[1] - KURYE_YOL[i][1]), 0);
  function yolNokta(d) {   // yol üzerinde d metre ilerideki nokta ve yön
    for (let i = 1; i < KURYE_YOL.length; i++) {
      const a = KURYE_YOL[i - 1], b = KURYE_YOL[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d <= l || i === KURYE_YOL.length - 1) { const k = Math.min(1, d / l); return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) }; }
      d -= l;
    }
  }
  function molaKare(dt) {
    const sure = O.ayar.sure, tBas = OF.dkdenT(OF.MESAI.molaBas, sure), tSon = OF.dkdenT(OF.MESAI.molaSon, sure);
    const mola = OF.molaMi(O.t, sure);
    // mola başladı / bitti duyuruları
    if (mola !== !!O.molada) {
      O.molada = mola;
      if (mola) { buyuk('🍽️ ÖĞLE ARASI!', 'Saat 12:00 · Yemek geldi, afiyet olsun! Patron da yemekte 😏', 3200); Ses.bildirim(); }
      else if (O.t > tSon - 0.5) { buyuk('⏰ MOLA BİTTİ!', 'Saat 13:00 · Herkes işinin başına!', 2600); Ses.zil(); }
      PC.mola(mola);
    }
    // kurye: molanın 3 sn öncesinde kapıdan girer, yemeği masaya bırakır, geri çıkar
    const tau = O.t - (tBas - 3), gelis = yolUz / KURYE_HIZ, toplam = gelis * 2 + KURYE_BEKLE;
    const gorunur = tau >= 0 && tau <= toplam && O.t < tSon;
    if (gorunur && !O.kurye) {
      const K2 = K.yap('kurye'); Sahne.scene.add(K2);
      const kutu = Sahne.paket(); K2.add(kutu); K.tasi(K2, true);
      O.kurye = { K: K2, kutu, birakti: false, balon: null };
      Ses.zil();
    }
    if (O.kurye) {
      const ku = O.kurye;
      if (!gorunur) { K.sil(ku.K); Sahne.spriteSil(ku.balon); O.kurye = null; }
      else {
        let p, durum = 'yuru';
        if (tau < gelis) p = yolNokta(tau * KURYE_HIZ);
        else if (tau < gelis + KURYE_BEKLE) { p = yolNokta(yolUz); p.yaw = Math.PI; durum = 'dur'; }
        else { p = yolNokta(Math.max(0, yolUz - (tau - gelis - KURYE_BEKLE) * KURYE_HIZ)); p.yaw += Math.PI; }
        ku.K.position.set(p.x, 0, p.z); ku.K.rotation.y = p.yaw;
        // kolları kutuyu taşır gibi önde
        K.guncelle(ku.K, durum, dt, KURYE_HIZ, Math.hypot(Sahne.camera.position.x - p.x, Sahne.camera.position.z - p.z));
        if (!ku.birakti) {
          const e = K.eller(ku.K, _goz); ku.kutu.position.set(0, e.y + 0.075, e.z + 0.03);   // kutu avuçların üstünde durur
        }
        if (!ku.birakti && tau >= gelis + 0.6) {
          ku.birakti = true; ku.kutu.visible = false; K.tasi(ku.K, false);
          ku.balon = Sahne.baloncuk('Metin Usta Kebap! Afiyet olsun! 🥙'); 
          Ses.para();
        }
        if (ku.balon) ku.balon.position.set(p.x, 2.45, p.z);
      }
    }
    // kapı: kurye kapıya yakınken ya da koridordayken açılır, uzaklaşınca / gidince kapanır
    const pa = O.patron, patronKapida = pa && pa.s.z > 4.9 && pa.durum !== 'disarida';
    const kapiHedef = (O.kurye && O.kurye.K.position.z > 4.9) || patronKapida ? 1 : 0;
    if (kapiHedef !== (O.kapiHedef || 0)) { O.kapiHedef = kapiHedef; Ses.kapi(kapiHedef === 1, sesGucu(5.5, 6.4)); }
    const ka = Sahne.kapiAci; if (ka !== kapiHedef) Sahne.kapiAc(ka + Math.sign(kapiHedef - ka) * Math.min(Math.abs(kapiHedef - ka), dt * 2.4));
    // tabaklar: kurye bıraktıktan sonra molanın sonuna kadar masada
    const yemek = tau >= gelis + 0.6 && O.t < tSon;
    if (yemek !== !!O.yemekVar) { O.yemekVar = yemek; Sahne.yemekGoster(yemek); }
  }

  // ---------- Satışçının cep telefonu ----------
  const MUSTERILER = [
    { kim: 'Yıldız Çiftliği · Ahmet Bey', soru: 'Merhaba, sütölçer fiyatınız ne kadar?', cevap: ['Size özel bir teklif hazırlayıp hemen e-postayla göndereyim.', 'Bilmiyorum, sonra arayın.', 'Çok pahalı, bence almayın.'] },
    { kim: 'Bereket Mandıra · Ayşe Hanım', soru: 'Geçen ay aldığımız fan çok ses yapıyor!', cevap: ['Çok üzgünüm, yarın servis ekibimizi gönderiyorum.', 'Fanlar zaten ses yapar.', 'Telefonu kapatmam lazım.'] },
    { kim: 'Akdağ Hayvancılık · Mehmet Bey', soru: '300 başlık sürümüz var, küpe kaç günde gelir?', cevap: ['Stokta var, 3 iş günü içinde teslim ederiz.', 'Belki gelir, belki gelmez.', '300 çok fazla, 30 alın.'] },
    { kim: 'Ova Besi · Hasan Bey', soru: 'Sütölçeri denemeden almak istemiyorum.', cevap: ['Size bir hafta ücretsiz demo cihaz bırakalım.', 'Denemek yok, alırsınız ya da almazsınız.', 'Rakibe sorun.'] },
    { kim: 'Pınar Ahır · Zeynep Hanım', soru: 'Ödemeyi taksitle yapabilir miyiz?', cevap: ['Tabii, 6 taksit seçeneğimiz var, detayları göndereyim.', 'Hayır, peşin ödeyin.', 'Bilmem, muhasebeye sorun.'] },
    { kim: 'Toros Süt · Mustafa Bey', soru: 'Rakip firma daha ucuz teklif verdi.', cevap: ['Garanti ve servis farkımızı anlatayım, size özel indirim de bakarım.', 'O zaman onlardan alın.', 'Onlar kötü bir firma.'] },
    { kim: 'Kardelen Çiftlik · Elif Hanım', soru: 'Ahırımız yazın çok ısınıyor, ne önerirsiniz?', cevap: ['Ahır fanlarımızı öneririm, keşif için yarın gelebiliriz.', 'Kapıları açın.', 'Sütölçer alın.'] },
  ];
  function telefonGeldi(m) {
    const T = O.telefonlar.get(m.no); if (!T) return;
    T.durum = m.durum; T.zilT = 0;
    if (m.durum !== 'caliyor') { T.t.g.rotation.z = 0; T.t.ekranM.color.setHex(m.durum === 'gorusme' ? 0x3aa860 : 0x20262e); }
    if (m.no !== O.benNo) return;
    const P = $('telefonPanel');
    if (m.durum === 'caliyor') {
      O.arama = MUSTERILER[Math.floor(Math.random() * MUSTERILER.length)];
      P.innerHTML = `<div class="tlUst">📱 Gelen arama</div><div class="tlKim">${kacis(O.arama.kim)}</div><div class="tlTuslar"><button class="tlAc">📞 Aç</button><button class="tlRed">❌ Reddet</button></div><small class="tlNot">Telefon masanda: açmak için koltuğunda otur.</small>`;
      P.classList.remove('gizli');
      P.querySelector('.tlAc').onclick = () => eve({ tip: 'telefonAc' });
      P.querySelector('.tlRed').onclick = () => { eve({ tip: 'telefonKapat' }); Ses.tik(); };
    } else if (m.durum === 'gorusme') {
      const A = O.arama || MUSTERILER[0], sira = [0, 1, 2].sort(() => Math.random() - 0.5);
      P.innerHTML = `<div class="tlUst">📞 Görüşmede · ${kacis(A.kim)}</div><div class="tlSoru">"${kacis(A.soru)}"</div><div class="tlCevaplar">${sira.map(i => `<button data-c="${i}">${kacis(A.cevap[i])}</button>`).join('')}</div>`;
      P.classList.remove('gizli');
      P.querySelectorAll('[data-c]').forEach(b => { b.onclick = () => { P.querySelectorAll('[data-c]').forEach(x => { x.disabled = true; }); eve({ tip: 'telefonSonuc', dogru: +b.dataset.c === 0 }); Ses.tik(); }; });
    } else {
      P.classList.add('gizli'); O.arama = null;
      if (m.neden === 'cevapsiz') akis('📱 Cevapsız arama! Müşteri telefonu kapattı.', 'sari');
      else if (m.neden === 'reddetti') akis('📱 Aramayı reddettin.');
    }
  }
  function telefonKare(dt) {
    O.telefonlar?.forEach((T, no) => {
      if (T.durum !== 'caliyor') return;
      const t = performance.now() / 1000;
      T.t.g.rotation.z = Math.sin(t * 60) * 0.12;   // titreşim
      T.t.ekranM.color.setHex(Math.floor(t * 4) % 2 ? 0x6ab8ff : 0x20262e);
      T.zilT -= dt;
      if (T.zilT <= 0) { T.zilT = 1.4; Ses.telefon(no === O.benNo ? 1 : sesGucu(T.k.x, T.k.z * 0.6)); }
    });
  }

  // ---------- "Senin masan" işareti ----------
  // Ayaktayken kendi koltuğunun üstünde zıplayan sarı yazı (duvarların arkasından da görünür) ve yerde parlayan halka
  function yerIsaretKare() {
    const b = O.ben;
    if (!b) return;
    if (!O.yerIsaret) {
      const yazi = Sahne.etiketYap(`👇 SENİN MASAN (${b.koltuk.no + 1})`, '#ffd84a'); yazi.scale.set(2.0, 0.5, 1);
      const halka = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.5, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.5, 0.25), transparent: true, opacity: 0.7, depthWrite: false }));
      halka.rotation.x = -Math.PI / 2; Sahne.scene.add(halka);
      O.yerIsaret = { yazi, halka };
    }
    const goster = !b.oturuyor && !b.azar && !O.bitti, Y = O.yerIsaret;
    Y.yazi.visible = Y.halka.visible = goster;
    if (!goster) return;
    const k = b.koltuk, y = OF.kalkYeri(k), t = performance.now() / 1000;
    Y.yazi.position.set(k.x, 1.75 + Math.abs(Math.sin(t * 3)) * 0.25, k.z);
    Y.halka.position.set(y.x, 0.02, y.z);
    const s = 1 + Math.sin(t * 4) * 0.12; Y.halka.scale.set(s, s, s);
    // koltuğuna yaklaşınca yazı küçülür (zaten oradasın)
    const yakin = Math.hypot(b.x - y.x, b.z - y.z) < 1.2;
    Y.yazi.material.opacity = yakin ? 0.55 : 1;
  }

  let son = performance.now();
  function dongu(simdi) {
    const dt = Math.min(0.1, (simdi - son) / 1000); son = simdi;
    kare(dt);
    requestAnimationFrame(dongu);
  }
  function kare(dt) {
    if (O) {
      O.t += dt;
      if (O.ben && !O.bitti) {
        benimKare(dt);
        PC.kare(dt);
        if (O.t - O.sonGonder > 0.1) {
          O.sonGonder = O.t;
          const b = O.ben, a = animKodu();
          eve({ tip: 'ben', x: +b.x.toFixed(2), z: +b.z.toFixed(2), yaw: +b.yaw.toFixed(2), a, c: a === 0 ? 1 : 0 });
        }
        eylemCiz(); beklemeCiz(); kahveCiz();
      }
      { const B = O.baski; Sahne.baskiGuncelle(B.durum, (O.t - B.basT) / Math.max(0.1, B.bitT - B.basT), dt); }
      govdeKare(dt); patronKare(dt); molaKare(dt); yerIsaretKare(); telefonKare(dt); kameraKare(dt); saatCiz();
    } else {
      // menüde ofisi yavaşça gez
      menuKare(dt);
    }
    tekrarKare(dt); Sahne.render(dt, O?.ben || null);
  }
  // ---------- Canlı menü: herkes çalışır, patron arkası dönük, sinsi biri fırsat kollar ----------
  let menu = null; const M_SURE = 11;
  function menuKur() { menu = { L: [], t: 0, sahne: Math.floor(Math.random() * 6) }; OF.KOLTUKLAR.forEach((k, i) => { const g = K.yap([0, 1, 5, 3, 4, 2][i]); g.position.set(k.x, 0, k.z); g.rotation.y = k.yaw; Sahne.scene.add(g); menu.L.push(g); Sahne.ekranCiz(k.no, i % 3 === 2 ? 'claude' : 'is'); }); const P = OF.PATRON, p = K.yap('patron'); p.position.set(P.koltuk.x, 0, P.koltuk.z); p.rotation.y = P.sirtYaw; Sahne.scene.add(p); menu.p = p; Sahne.patronKoltuk.rotation.y = P.sirtYaw; }
  function menuSil() { if (!menu) return; menu.L.forEach(K.sil); K.sil(menu.p); menu = null; }
  function menuKare(dt) {
    if (!hazirMi) return;
    if (!menu) { menuKur(); Sahne.saatAyarla(16 * 60 + 5); } const m = menu, cam = Sahne.camera; m.t += dt; if (m.t > M_SURE) { m.t = 0; m.sahne = (m.sahne + 1) % 6; m.vur = m.ye = false; }
    // vuran: 4 numaralı koltuktaki; kurban: 0-2 sırasından biri
    const kb = m.sahne % 3, K0 = OF.KOLTUKLAR[4], K1 = OF.KOLTUKLAR[kb], v = m.L[4], yol = [[K0.x, K0.z - 0.55], [4.95, -1.9], [5.1, 1.2], [4.6, 2.7], [K1.x + 0.5, 2.75], [K1.x, 2.52]], u = []; let top = 0; for (let i = 1; i < yol.length; i++) { const q = Math.hypot(yol[i][0] - yol[i - 1][0], yol[i][1] - yol[i - 1][1]); u.push(q); top += q; }
    const git = top / 1.75; let d = Math.min(top, m.t * 1.75), i = 0; while (i < u.length - 1 && d > u[i]) d -= u[i++]; const a = yol[i], b = yol[i + 1], q = Math.min(1, d / u[i]), yr = m.t < git; v.position.set(a[0] + (b[0] - a[0]) * q, 0, a[1] + (b[1] - a[1]) * q); const hy = yr ? Math.atan2(b[0] - a[0], b[1] - a[1]) : Math.PI; v.rotation.y += OF.aciFark(v.rotation.y, hy) * Math.min(1, dt * 7);
    const kur = m.L[kb]; if (!m.vur && m.t > git + 0.45) { m.vur = true; const e = K.ense(kur); K.saplakAt(v, e.y, Math.hypot(e.x - v.position.x, e.z - v.position.z)); m.vt = m.t; } if (m.vur && !m.ye && m.t > m.vt + 0.17) { m.ye = true; const e = K.ense(kur); K.saplakYe(kur, 1); Sahne.sapEfekt(e.x, e.y, e.z); Sahne.kagitUcur(K1.x, OF.MASA.h, 0.6, 7); }
    const c = cam.position; m.L.forEach((g, j) => K.guncelle(g, j === 4 ? (yr ? 'sinsi' : 'dur') : j === kb && m.ye ? 'oturBos' : 'otur', dt, 1.75, Math.hypot(c.x - g.position.x, c.z - g.position.z))); K.guncelle(m.p, 'otur', dt, 0, 9); Sahne.koltukG.forEach((s, j) => { const k = OF.KOLTUKLAR[j]; s.position.set(k.x, 0, k.z + Math.sign(k.z) * (j === 4 ? 0.35 : 0)); });
    const z = performance.now() / 14000, w = m.sahne % 2 ? 1 : -1; cam.position.set(1.6 + Math.sin(z) * 3.4 * w, 1.85 + 0.25 * Math.sin(z * 1.7), 5.1 + 0.5 * Math.cos(z)); cam.lookAt(0.6 + 0.5 * Math.sin(z * 0.8), 1.02, 0.2); if (cam.fov !== 55) { cam.fov = 55; cam.updateProjectionMatrix(); }
  }
  // ---------- Yükleme ----------
  const hazirSoz = (async () => {
    const cub = k => { $('yukDolu').style.width = Math.round(k * 100) + '%'; };
    try { await K.hazirla(k => cub(k * 0.55)); await Sahne.hazirla(k => cub(0.55 + k * 0.35)); hazirMi = true; menuKur(); menuKare(0.016); Sahne.isit(); for (let i = 0; i < K.TIPLER.length; i++) { resimler[i] = giyResmi(i); yuzler[i] = giyResmi(i, null, true); cub(0.92 + 0.08 * (i + 1) / 6); await new Promise(r => setTimeout(r)); } cerceveCiz(); isikCiz(); }
    catch (e) { console.error(e); $('yukYazi').textContent = 'Görüntü açılamadı. Sayfayı yenile; olmazsa giriş ekranındaki "eski görünüm" ile oyna.'; $('yukleme').classList.add('hata'); return; }
    $('yukleme').classList.add('bitti'); setTimeout(() => $('yukleme').remove(), 900);
  })();
  requestAnimationFrame(dongu);

  // ---------- Gün sonu ----------
  function oyunSonu(m) {
    O.bitti = true;
    const S = m.sonuc;
    oturmaGorunumu(); $('tahminPanel').classList.add('gizli'); $('eylemYazi').classList.add('gizli');
    const sira = [...S].sort((a, b) => b.para - a.para);
    const enCok = (f, min = 1) => { let en = null; S.forEach(s => { if (f(s) >= min && (!en || f(s) > f(en))) en = s; }); return en; };
    const odul = (em, baslik, s, deger) => s ? `<div class="odul">${em} <b>${baslik}</b>${kacis(ad(s.no))} · ${deger}</div>` : '';
    $('oduller').innerHTML = [
      odul('🏆', 'Ayın Elemanı', sira[0], sira[0].para + ' ₺'),
      odul('🖐️', 'Şaplak Ustası', enCok(s => s.ist.saplak), enCok(s => s.ist.saplak)?.ist.saplak + ' şaplak'),
      odul('💼', 'En Çalışkan', enCok(s => s.ist.gorevPara), enCok(s => s.ist.gorevPara)?.ist.gorevPara + ' ₺ iş'),
      odul('🎯', 'Dedektif', enCok(s => s.ist.dogruTahmin), enCok(s => s.ist.dogruTahmin)?.ist.dogruTahmin + ' doğru tahmin'),
      odul('🤫', 'Sinsi', enCok(s => s.ist.cakmadi), enCok(s => s.ist.cakmadi)?.ist.cakmadi + ' kez çaktırmadı'),
      odul('🥴', 'Ensesi Kızaran', enCok(s => s.ist.yedi), enCok(s => s.ist.yedi)?.ist.yedi + ' şaplak yedi'),
      odul('😡', 'Patronun Kara Listesi', enCok(s => s.ist.uyari), enCok(s => s.ist.uyari)?.ist.uyari + ' uyarı'),
    ].join('');
    // terfiler: eski toplam + bu günün parası
    const kar = lobi.kariyer || {}, terfi = [];
    S.forEach(s => { const isim = O.oyuncular[s.no].ad, eski = kar[isim] || 0, yeni = eski + s.para; s.unvan = unvan(yeni); if (unvan(yeni) !== unvan(eski)) terfi.push({ s, eski: unvan(eski), yeni: unvan(yeni), yukari: yeni > eski }); });
    $('oduller').innerHTML += terfi.map(t => `<div class="odul terfi">${t.yukari ? '🎉' : '📉'} <b>${t.yukari ? 'Terfi!' : 'Rütbe düştü'}</b>${kacis(ad(t.s.no))}: ${t.eski} → ${t.yeni}</div>`).join('');
    $('sonucTablo').innerHTML = '<tr><th>Çalışan</th><th>Ünvan</th><th>Para</th><th>🖐️ Attı</th><th>🥴 Yedi</th><th>💼 İş</th><th>⚠️</th></tr>' + sira.map(s => {
      const p = O.oyuncular[s.no];
      return `<tr class="${s.no === O.benNo ? 'ben' : ''}"><td class="ad" style="--r:${renkHex(s.no)}">${K.TIPLER[p.kar].em} ${kacis(p.ad)}${s.cikti ? ' 🚪' : ''}${s.kovuldu ? ' <b class="kovuldu">🚫 Kovuldu</b>' : ''}</td><td><small>🎖️ ${s.unvan}</small></td><td class="para">${s.para} ₺</td><td>${s.ist.saplak}</td><td>${s.ist.yedi}</td><td>${s.ist.gorev}</td><td>${s.ist.uyari}</td></tr>`;
    }).join('');
    // oda sahibi: kariyeri ve ayın elemanını kaydedip herkese duyurur
    if (yonetici()) {
      S.forEach(s => { const isim = O.oyuncular[s.no].ad; kar[isim] = (kar[isim] || 0) + s.para; });
      const k0 = O.oyuncular[sira[0].no];
      lobi.kariyer = kar; lobi.ayinElemani = { ad: k0.ad, kar: k0.kar, giy: k0.giy || null, unvan: unvan(kar[k0.ad]) };
      try { localStorage.setItem('sp.kariyer', JSON.stringify(kar)); localStorage.setItem('sp.ayin', JSON.stringify(lobi.ayinElemani)); } catch (e) { }
      cerceveCiz(); lobiYay();
    }
    const kazandim = sira[0].no === O.benNo;
    $('sonucBaslik').textContent = kazandim ? 'AYIN ELEMANI SENSİN!' : 'MESAİ BİTTİ!';
    $('tekrarBtn').classList.toggle('gizli', !yonetici());
    $('sonucBekle').classList.toggle('gizli', yonetici());
    Ses.zil(); if (kazandim) setTimeout(() => Ses.kazandi(), 900);
    setTimeout(() => { if (O?.bitti) ekranGoster('sonuc'); }, 1200);
  }

  // ---------- Yerel test (sadece localhost?test) ----------
  if (YEREL_TEST) {
    window.spTest = { hazir: hazirSoz,
      // sahte oyuncularla tek sekmede test odası aç
      ac(n = 2) {
        $('adim').value ||= 'Test'; if (!adAl()) return;
        mod = 'yerel'; sahteler.length = 0;
        for (let i = 0; i < n; i++) sahteler.push({ id: 'sahte-' + i, ad: ['Ali', 'Veli', 'Ayşe', 'Fatma', 'Can'][i] });
        lobi.secim = {}; secimDuzelt(); ekranGoster('lobi'); lobiCiz();
      },
      baslat, get O() { return O; }, get M() { return Motor.M; }, kare, kam,
      girdi: (id, m) => Motor.girdi(id, m),
      kalk, otur, eylem, tus, eve: m => eve(m),
    };
  }
  return { get O() { return O; } };
})();
