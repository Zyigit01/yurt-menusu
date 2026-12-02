(function(){
  'use strict';
  const DATA = window.MENU;
  const Y = DATA.y, M = DATA.m - 1, N = DATA.days.length;
  const MON = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'][M];
  const MON3 = MON.slice(0, 3);
  const DAYS = DATA.days; const byD = {}; DAYS.forEach(x => byD[x.d] = x);
  const SHORT = {Pazartesi:'Pzt',Salı:'Sal',Çarşamba:'Çar',Perşembe:'Per',Cuma:'Cum',Cumartesi:'Cmt',Pazar:'Paz'};
  const TAGS = {
    hamburger:{t:'Hamburger çıkabilir', d:'Izgara köfte yerine hamburger verilebilir. Hamburger verilirse pilav/makarna yerine ketçap ve mayonezle 150 g patates kızartması gelir. Köfte yurt mutfağında hazırlanır.'},
    balik:{t:'Balık çıkabilir', d:'Kemiksiz tavuk yemeği yerine balık verilebilir. Balık verilirse pilav/makarna yerine helva tatlısı gelir.'},
    kofte:{t:'Köfte değişebilir', d:'Bu köftenin yerine 60 g etli sebze yemeği verilebilir.'}
  };
  const BREAD = 128;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

  const now = new Date();
  const TODAY = (now.getFullYear() === Y && now.getMonth() === M) ? now.getDate() : null;
  const before = now < new Date(Y,M,1);
  let sel = TODAY ?? (before ? 1 : N);
  let view = 'day';

  /* ---- ikonlar ---- */
  const ICON_SUN = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 18h16M7 18a5 5 0 0 1 10 0"/><path d="M12 6v3M5.6 9.6l1.8 1.8M18.4 9.6l-1.8 1.8M2.5 14.5h2M19.5 14.5h2"/></svg>';
  const ICON_MOON = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/><path d="M16 3.5v3M14.5 5h3"/></svg>';
  const ICON_INFO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';

  /* ---- yardımcılar ---- */
  function rel(d){
    if (TODAY == null) return '';
    const k = d - TODAY;
    if (k === 0) return 'Bugün'; if (k === 1) return 'Yarın'; if (k === -1) return 'Dün';
    return k > 0 ? k + ' gün sonra' : (-k) + ' gün önce';
  }
  function proteinWord(name){
    if (/palamut|balık/i.test(name)) return 'balık';
    if (/tavuk/i.test(name)) return 'tavuk';
    return 'et';
  }
  function dinnerRange(day){
    let lo = BREAD, hi = BREAD;
    for (const c of day.a.courses){
      const ks = c.opts.map(o => o.kcal);
      if (ks.some(k => typeof k !== 'number')) return null;
      lo += Math.min(...ks); hi += Math.max(...ks);
    }
    return [lo, hi];
  }
  const fmt = n => n.toLocaleString('tr-TR');

  /* ---- yerel ayarlar (yalnızca bu tarayıcıda) ---- */
  const store = {
    get(k, def){ try { const v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch(e){ return def; } },
    set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }
  };
  const foldName = s => String(s).toLocaleLowerCase('tr-TR').replace(/[çğıöşüâî]/g, c => ({'ç':'c','ğ':'g','ı':'i','ö':'o','ş':'s','ü':'u','â':'a','î':'i'}[c])).replace(/\s+/g,' ').trim();
  let FAV = new Set((store.get('yurt-fav', []) || []).filter(x => typeof x === 'string').slice(0, 200));
  const dishNames = x => [...x.k.items.filter(it => it.cat !== 'Zeytin').map(it => it.name), ...x.a.courses.flatMap(c => c.opts.map(o => o.name))];
  const favsOf = x => [...new Set(dishNames(x).filter(n => FAV.has(foldName(n))))];
  const ICON_STAR = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/></svg>';
  function favBtn(name){
    const on = FAV.has(foldName(name));
    return `<button class="fav${on?' on':''}" type="button" data-fav="${esc(name)}" aria-pressed="${on}" aria-label="${esc(name)}: ${on?'favorilerden çıkar':'favorilere ekle'}">${ICON_STAR}</button>`;
  }
  function toggleFav(name){
    const k = foldName(name);
    if (FAV.has(k)) FAV.delete(k); else FAV.add(k);
    store.set('yurt-fav', [...FAV]);
    toast(FAV.has(k) ? `“${name}” favorilere eklendi` : `“${name}” favorilerden çıkarıldı`);
    renderDay(false); refreshFavMarks();
  }
  function refreshFavMarks(){
    document.querySelectorAll('#strip .day').forEach(b => b.classList.toggle('has-fav', favsOf(byD[+b.dataset.d]).length > 0));
    document.querySelectorAll('#grid .cell[data-d]').forEach(c => {
      const f = favsOf(byD[+c.dataset.d]); c.classList.toggle('has-fav', f.length > 0);
      const el = c.querySelector('.cfav'); if (el) el.textContent = f.length ? '★ ' + f.join(', ') : '';
    });
  }

  /* ---- bildirim baloncuğu ---- */
  let toastT;
  function toast(msg){
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.hidden = true, 250); }, 2200);
  }

  /* ---- şerit ---- */
  function buildStrip(){
    const s = $('#strip'); let h = '';
    DAYS.forEach(x => {
      if (x.wd === 'Pazartesi' && x.d !== 1) h += '<span class="wk" aria-hidden="true"></span>';
      const cls = ['day']; if (x.d === TODAY) cls.push('is-today'); if (TODAY && x.d < TODAY) cls.push('past');
      h += `<button class="${cls.join(' ')}" data-d="${x.d}" aria-label="${x.d} ${MON} ${x.wd}${x.d===TODAY?', bugün':''}">`+
           (x.a.tag ? `<span class="dot ${x.a.tag}" aria-hidden="true"></span>` : '') +
           `<span class="w">${SHORT[x.wd]}</span><span class="n">${x.d}</span></button>`;
    });
    s.innerHTML = h;
    s.addEventListener('click', e => { const b = e.target.closest('.day'); if (b) go(+b.dataset.d, true); });
  }
  function syncStrip(smooth){
    const s = $('#strip');
    s.querySelectorAll('.day').forEach(b => b.setAttribute('aria-current', +b.dataset.d === sel ? 'true' : 'false'));
    const p = s.querySelector(`.day[data-d="${sel}"]`);
    if (p) s.scrollTo({left: p.offsetLeft - s.clientWidth/2 + p.offsetWidth/2, behavior: smooth ? 'smooth' : 'auto'});
  }

  /* ---- gün ---- */
  function metaHTML(o){
    const parts = [];
    if (o.g) parts.push(`<span>${esc(o.g)}</span>`);
    if (o.meat) parts.push(`<span>${esc(o.meat)} ${proteinWord(o.name)}</span>`);
    if (typeof o.kcal === 'number') parts.push(`<span class="k">${o.kcal} kcal</span>`);
    return parts.length ? `<div class="meta">${parts.join('')}</div>` : '';
  }
  function subHTML(o){
    const bits = [];
    if (o.with) bits.push('Yanında ' + o.with);
    if (o.note) bits.push(o.note);
    return bits.length ? `<span class="sub">${esc(bits.join(' · '))}</span>` : '';
  }
  function breakfastHTML(x){
    const rows = x.k.items.map(it => `<li class="row"><span class="cat">${it.cat}</span><div>`+
      `<div class="nm">${esc(it.name)}${it.yoresel ? '<span class="badge">Yöresel sıcak ürün</span>' : ''}${it.cat !== 'Zeytin' ? favBtn(it.name) : ''}</div>`+
      `<div class="meta"><span>${esc(it.g)}</span></div></div></li>`).join('');
    return `<article class="meal sun" aria-labelledby="hK">
      <div class="mhead"><div class="micon" aria-hidden="true">${ICON_SUN}</div>
        <div class="mtitle"><h2 id="hK">Kahvaltı</h2><p>${x.k.items.length} çeşit + ekmek, su ve çay</p></div>
        <div class="kcal"><b>${esc((x.k.kcal||'').replace('~','≈ '))} kcal</b><small>Listede yazan</small></div></div>
      <ul class="rows">${rows}</ul>
      <div class="fixed"><b>Her gün</b><span>Çeyrek ekmek</span><span>500 ml su</span><span>Çay ya da bitki çayı</span></div>
    </article>`;
  }
  function dinnerHTML(x){
    const r = dinnerRange(x);
    const tag = x.a.tag ? `<div class="tag ${x.a.tag}">${ICON_INFO}<div><b>${TAGS[x.a.tag].t}</b><span>${TAGS[x.a.tag].d}</span></div></div>` : '';
    const rows = x.a.courses.map(c => {
      const one = o => `<div class="nm">${esc(o.name)}${favBtn(o.name)}</div>${subHTML(o)}${metaHTML(o)}`;
      const inner = c.opts.length === 1 ? one(c.opts[0])
        : `<div class="opts">${c.opts.map(o => `<div class="opt">${one(o)}</div>`).join('')}</div>`;
      return `<li class="row"><span class="cat">${c.cat}</span><div>${inner}</div></li>`;
    }).join('');
    const kcal = r ? `<b>≈ ${fmt(r[0])}–${fmt(r[1])} kcal</b><small>Hesaplanan</small>` : '';
    return `<article class="meal dusk" aria-labelledby="hA">
      <div class="mhead"><div class="micon" aria-hidden="true">${ICON_MOON}</div>
        <div class="mtitle"><h2 id="hA">Akşam yemeği</h2><p>${x.a.courses.length} kap · seçenekli öğünlerden birini al</p></div>
        <div class="kcal">${kcal}</div></div>
      ${tag}
      <ul class="rows">${rows}</ul>
      <div class="fixed"><b>Her gün</b><span>Çeyrek ekmek (50 g, 128 kcal)</span><span>500 ml su</span></div>
    </article>`;
  }
  function syncNav(){
    const inDay = view === 'day';
    $('#prev').disabled = $('#bPrev').disabled = !inDay || sel <= 1;
    $('#next').disabled = $('#bNext').disabled = !inDay || sel >= N;
  }
  function renderDay(animate, dir){
    const x = byD[sel];
    $('#dhWd').textContent = x.wd;
    $('#dhTitle').innerHTML = `${x.d} <span>${MON}</span>`;
    const r = rel(x.d); const re = $('#dhRel'); re.textContent = r; re.hidden = !r;
    $('#goToday').hidden = !(TODAY && sel !== TODAY);
    syncNav();
    const f = favsOf(x); const fb = $('#favNote');
    fb.hidden = !f.length; fb.innerHTML = f.length ? `${ICON_STAR}<span>${rel(x.d) === 'Bugün' ? 'Bugün' : 'Bu gün'} favorin çıkıyor: <b>${esc(f.join(', '))}</b></span>` : '';
    const m = $('#meals');
    m.innerHTML = breakfastHTML(x) + dinnerHTML(x);
    if (animate){
      m.classList.remove('swap','swap-l','swap-r'); void m.offsetWidth;
      m.classList.add(dir > 0 ? 'swap-l' : dir < 0 ? 'swap-r' : 'swap');
    }
  }

  /* ---- ay ---- */
  function buildGrid(){
    let h = '';
    const lead = (new Date(Y,M,1).getDay() + 6) % 7; // Pazartesi = 0
    for (let i=0;i<lead;i++) h += '<div class="cell blank" aria-hidden="true"></div>';
    const join = arr => {
      const v = arr.filter(Boolean);
      if (!v.length) return '';
      if (v.every(a => a === v[0])) return v[0];
      const m = v.map(a => /^(\d+) (g|ml)$/.exec(a));
      if (m.every(Boolean) && m.every(x => x[2] === m[0][2])) return m.map(x => x[1]).join(' / ') + ' ' + m[0][2];
      return v.join(' / ');
    };
    const metaLine = opts => {
      const g = join(opts.map(o => o.g));
      const k = opts.map(o => typeof o.kcal === 'number' ? o.kcal : null);
      const kk = k.some(v => v != null) ? k.map(v => v ?? '–').join(' / ') + ' kcal' : '';
      return [g, kk].filter(Boolean).join(' · ');
    };
    DAYS.forEach(x => {
      const main = x.a.courses.find(c => c.cat === 'Ana yemek');
      const mains = main ? main.opts.map(o => o.name).join(' / ') : '';
      const ek = x.k.items[1];
      const r = dinnerRange(x);
      h += `<button class="cell${x.d===TODAY?' is-today':''}" data-d="${x.d}" aria-label="${x.d} ${MON} ${x.wd} menüsünü aç">`+
        `<div class="ctop"><span class="cd">${x.d}</span><span class="cw">${x.wd}</span>${x.d===TODAY?'<span class="ctoday">Bugün</span>':''}</div>`+
        (x.a.tag ? `<span class="dot ${x.a.tag}" aria-hidden="true"></span>` : '') +
        `<span class="cl s"><i></i><span class="cx"><em>${esc(ek.name)}</em><small class="cm">${esc(ek.g)}</small></span></span>`+
        `<span class="cl d"><i></i><span class="cx"><em>${esc(mains)}</em><small class="cm">${esc(main ? metaLine(main.opts) : '')}</small></span></span>`+
        `<span class="cfav"></span>`+
        `<span class="ctot"><span>Kahvaltı</span><b>${esc((x.k.kcal||'').replace('~','≈'))}</b>${r ? `<span>Akşam</span><b>≈${fmt(r[0])}–${fmt(r[1])}</b>` : ''}</span></button>`;
    });
    const g = $('#grid'); g.innerHTML = h;
    g.addEventListener('click', e => { const b = e.target.closest('.cell[data-d]'); if (b){ go(+b.dataset.d); setView('day'); window.scrollTo({top:0}); } });
    gridBuilt = true;
    refreshFavMarks();
    applyMonthFilter(fold($('#q').value.trim()));
  }
  let gridBuilt = false;

  /* ---- arama ---- */
  const fold = s => s.toLocaleLowerCase('tr-TR').replace(/[çğıöşüâî]/g, c => ({'ç':'c','ğ':'g','ı':'i','ö':'o','ş':'s','ü':'u','â':'a','î':'i'}[c]));
  const INDEX = [];
  DAYS.forEach(x => {
    x.k.items.forEach(it => { if (it.cat !== 'Zeytin') INDEX.push({d:x.d, meal:'k', name:it.name}); });
    x.a.courses.forEach(c => c.opts.forEach(o => INDEX.push({d:x.d, meal:'a', name:o.name})));
  });
  INDEX.forEach(e => e.f = fold(e.name));
  function hl(name, q){
    const i = fold(name).indexOf(q);
    if (i < 0) return esc(name);
    return esc(name.slice(0,i)) + '<mark>' + esc(name.slice(i, i+q.length)) + '</mark>' + esc(name.slice(i+q.length));
  }
  const SUGG = ['Mantı','Baklava','Hamburger','Menemen','Pankek','Köfte','Pişi','Kuru Fasulye','Tiramisu'];
  function search(raw){
    const q = fold(raw.trim()); const box = $('#results');
    applyMonthFilter(q);
    if (!q){
      if (document.activeElement === $('#q') || $('#searchBox').classList.contains('open')){
        const from = TODAY || 1;
        const fd = DAYS.filter(x => x.d >= from && favsOf(x).length);
        const favPart = FAV.size
          ? `<div class="res-head">Favorilerinin çıktığı günler</div>` + (fd.length
              ? `<div class="chips sugg">${fd.map(x => `<button class="chip fav-chip${x.d===TODAY?' today':''}" data-d="${x.d}">★ ${x.d} ${MON3} ${SHORT[x.wd]} · ${esc(favsOf(x).join(', '))}</button>`).join('')}</div>`
              : `<div class="res-empty">Bu ay kalan günlerde favorin yok.</div>`)
          : `<div class="res-empty">Yemeklerin yanındaki ☆ işaretine dokunursan favorilerin burada listelenir.</div>`;
        box.innerHTML = favPart + `<div class="res-head">Hızlı arama</div><div class="chips sugg">${SUGG.map(s => `<button class="chip" data-q="${s}">${s}</button>`).join('')}</div>`;
        box.hidden = false;
      } else box.hidden = true;
      return;
    }
    const groups = new Map();
    INDEX.filter(e => e.f.includes(q)).forEach(e => {
      const key = e.f; if (!groups.has(key)) groups.set(key, {name:e.name, meals:new Set(), days:new Set()});
      const g = groups.get(key); g.meals.add(e.meal); g.days.add(e.d);
    });
    const list = [...groups.values()].sort((a,b) => b.days.size - a.days.size).slice(0, 10);
    if (!list.length){ box.innerHTML = `<div class="res-empty">“${esc(raw.trim())}” bu ayın menüsünde yok.</div>`; box.hidden = false; return; }
    const total = new Set(INDEX.filter(e => e.f.includes(q)).map(e => e.d)).size;
    box.innerHTML = `<div class="res-head">${total} günde geçiyor</div>` + list.map(g =>
      `<div class="res"><div class="res-name">${hl(g.name,q)}${g.meals.has('k')?'<span class="pill sun">Kahvaltı</span>':''}${g.meals.has('a')?'<span class="pill dusk">Akşam</span>':''}</div>`+
      `<div class="chips">${[...g.days].sort((a,b)=>a-b).map(d => `<button class="chip${d===TODAY?' today':''}" data-d="${d}">${d} ${MON3} ${SHORT[byD[d].wd]}${d===TODAY?' · bugün':''}</button>`).join('')}</div></div>`
    ).join('');
    box.hidden = false;
  }
  function applyMonthFilter(q){
    const hits = q ? new Set(INDEX.filter(e => e.f.includes(q)).map(e => e.d)) : null;
    document.querySelectorAll('#grid .cell[data-d]').forEach(c => {
      const d = +c.dataset.d;
      c.classList.toggle('dim', !!hits && !hits.has(d));
      c.classList.toggle('hit', !!hits && hits.has(d));
    });
  }

  /* ---- gezinme ---- */
  function setHash(){
    const h = view === 'month' ? '#ay' : '#gun-' + sel;
    try { history.replaceState(null, '', h); } catch(e){}
  }
  function go(d, smooth){
    d = Math.max(1, Math.min(N, d));
    const dir = Math.sign(d - sel); sel = d;
    renderDay(dir !== 0, dir); syncStrip(smooth !== false); setHash();
  }
  function setView(v){
    view = v;
    if (v === 'month' && !gridBuilt) buildGrid();
    $('#dayView').hidden = v !== 'day'; $('#monthView').hidden = v !== 'month';
    $('#stripWrap').hidden = v !== 'day';
    document.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
    syncNav();
    if (v === 'day') syncStrip(false);
    setHash();
  }
  function readHash(){
    const h = location.hash.slice(1);
    if (h === 'ay') return {v:'month'};
    const m = /^gun-(\d{1,2})$/.exec(h);
    if (m && +m[1] >= 1 && +m[1] <= N) return {v:'day', d:+m[1]};
    return null;
  }

  function notesHTML(){
    const groups = [['Kahvaltı','i-sun'],['Akşam','i-dusk'],['Genel','i-brand']];
    return groups.map(([m,col]) => {
      const items = DATA.notes.filter(n => n.m === m).map(n => {
        const t = esc(n.t).replace(/^(\*+|NOT \d+:|Not \d+:)/i, '<b>$1</b>');
        return `<li>${t}</li>`;
      }).join('');
      return `<div class="ncol"><h3><i class="${col}"></i>${m === 'Akşam' ? 'Akşam yemeği' : m}</h3><ul>${items}</ul></div>`;
    }).join('');
  }

  /* ---- paylaş ---- */
  function shareText(x){
    const L = [`${x.d} ${MON} ${x.wd} · Yurt menüsü`, '', '☀ Kahvaltı'];
    x.k.items.forEach(it => L.push('• ' + it.name + (it.g ? ` (${it.g})` : '')));
    L.push('', '☾ Akşam yemeği');
    x.a.courses.forEach(c => L.push('• ' + c.opts.map(o => o.name + (o.with ? ' + ' + o.with : '')).join(' ya da ')));
    if (x.a.tag) L.push('', 'Not: ' + TAGS[x.a.tag].t);
    L.push('', location.href.split('#')[0] + '#gun-' + x.d);
    return L.join('\n');
  }
  async function share(){
    const x = byD[sel], text = shareText(x);
    if (navigator.share && matchMedia('(pointer:coarse)').matches){
      try { await navigator.share({title: `${x.d} ${MON} menüsü`, text}); return; } catch(e){ if (e && e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(text); toast('Menü panoya kopyalandı'); }
    catch(e){ toast('Kopyalanamadı'); }
  }

  /* ---- tema ---- */
  const THEMES = ['auto','light','dark'], THEME_LBL = {auto:'Tema: sistem', light:'Tema: açık', dark:'Tema: koyu'};
  function applyTheme(t){
    if (t === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t);
    const b = $('#themeBtn'); b.dataset.t = t; b.setAttribute('aria-label', THEME_LBL[t] + ' (değiştir)'); b.title = THEME_LBL[t];
  }
  let theme = store.get('yurt-tema', 'auto'); if (!THEMES.includes(theme)) theme = 'auto';
  applyTheme(theme);
  $('#themeBtn').onclick = () => { theme = THEMES[(THEMES.indexOf(theme) + 1) % 3]; store.set('yurt-tema', theme); applyTheme(theme); toast(THEME_LBL[theme]); };

  /* ---- başlat ---- */
  $('#brandMonth').textContent = MON + ' ' + Y;
  $('#monthTitle').textContent = MON + ' ' + Y;
  document.title = MON + ' ' + Y + ' Yurt Menüsü';
  buildStrip();
  $('#notes').innerHTML = notesHTML();
  const init = readHash();
  if (init && init.d) sel = init.d;
  renderDay(false);
  setView(init ? init.v : 'day');
  requestAnimationFrame(() => syncStrip(false));

  $('#prev').onclick = $('#bPrev').onclick = () => go(sel - 1);
  $('#next').onclick = $('#bNext').onclick = () => go(sel + 1);
  $('#goToday').onclick = () => go(TODAY);
  $('#shareBtn').onclick = share;
  $('#meals').addEventListener('click', e => { const b = e.target.closest('[data-fav]'); if (b) toggleFav(b.dataset.fav); });
  refreshFavMarks();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { if (view !== b.dataset.v){ setView(b.dataset.v); window.scrollTo({top:0}); } });
  window.addEventListener('hashchange', () => { const h = readHash(); if (!h) return; if (h.d) go(h.d, false); setView(h.v); });
  let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => syncStrip(false), 150); }, {passive:true});

  const q = $('#q'), sBox = $('#searchBox');
  function openSearch(){
    sBox.classList.add('open'); document.documentElement.style.overflow = 'hidden';
    q.focus(); search(q.value);
  }
  function closeSearch(){
    const wasOpen = sBox.classList.contains('open');
    sBox.classList.remove('open'); document.documentElement.style.overflow = '';
    $('#results').hidden = true; if (wasOpen) q.blur();
  }
  $('#sOpen').onclick = openSearch;
  $('#sClose').onclick = closeSearch;
  q.addEventListener('input', () => search(q.value));
  q.addEventListener('focus', () => search(q.value));
  q.addEventListener('keydown', e => { if (e.key === 'Enter') q.blur(); });
  $('#results').addEventListener('click', e => {
    const s = e.target.closest('[data-q]');
    if (s){ q.value = s.dataset.q; search(q.value); return; }
    const c = e.target.closest('[data-d]'); if (!c) return;
    go(+c.dataset.d, false); setView('day'); closeSearch();
    if (matchMedia('(max-width:620px)').matches){ q.value = ''; applyMonthFilter(''); }
    window.scrollTo({top:0});
  });
  document.addEventListener('click', e => { if (!e.target.closest('#searchBox, #sOpen')) $('#results').hidden = true; });
  document.addEventListener('keydown', e => {
    const typing = /INPUT|TEXTAREA/.test(document.activeElement.tagName);
    if (e.key === 'Escape'){ closeSearch(); if (typing) q.blur(); return; }
    if (typing) return;
    if (e.key === '/'){ e.preventDefault(); matchMedia('(max-width:620px)').matches ? openSearch() : q.focus(); return; }
    if (view !== 'day') return;
    if (e.key === 'ArrowLeft') go(sel - 1);
    if (e.key === 'ArrowRight') go(sel + 1);
  });

  // telefonda kaydırarak gün değiştir
  let tx = null, ty = null, t0 = 0;
  const dv = $('#dayView');
  dv.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) { tx = null; return; }
    tx = e.touches[0].clientX; ty = e.touches[0].clientY; t0 = Date.now();
  }, {passive:true});
  dv.addEventListener('touchend', e => {
    if (tx == null) return;
    const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.8 && Date.now() - t0 < 600) go(sel + (dx < 0 ? 1 : -1));
    tx = ty = null;
  }, {passive:true});
})();
