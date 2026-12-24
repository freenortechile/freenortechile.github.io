/* =========================================================
   FREENORTE · "Norte" (versión 2) — lógica del sitio
   Módulos: cielo estrellado, navegación, códigos EAN-13,
   terminal de venta con boleta, catálogo, pasos, bento,
   planes, etiquetas, preguntas, cotizador con chat.
   ========================================================= */
(function () {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const WA = '56949424720';
  const RM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clp = (n) => '$' + Math.round(n).toLocaleString('es-CL');
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icons = () => { if (window.lucide) window.lucide.createIcons(); };

  function toast(msg) {
    const box = $('#toasts');
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<i data-lucide="sparkle"></i><span>${esc(msg)}</span>`;
    box.appendChild(el); icons();
    setTimeout(() => { el.classList.add('bye'); setTimeout(() => el.remove(), 300); }, 2600);
  }

  /* ---------- Cielo de Atacama ---------- */
  function sky(canvas, density) {
    const ctx = canvas.getContext('2d');
    let w, h, stars = [], shoot = null, raf = 0, visible = true, t0 = performance.now();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    function resize() {
      const r = canvas.getBoundingClientRect();
      w = r.width; h = r.height;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round((w * h) / density);
      stars = Array.from({ length: n }, () => ({
        x: Math.random() * w, y: Math.random() * h * 0.92,
        r: Math.random() < 0.08 ? 1.4 + Math.random() * 0.8 : 0.4 + Math.random() * 0.8,
        a: 0.25 + Math.random() * 0.75, s: 0.4 + Math.random() * 1.6, p: Math.random() * 6.28,
        warm: Math.random() < 0.18
      }));
      draw(performance.now());
    }
    function draw(now) {
      const t = (now - t0) / 1000;
      ctx.clearRect(0, 0, w, h);
      // Vía Láctea muy tenue en diagonal
      const g = ctx.createLinearGradient(w * 0.1, 0, w * 0.9, h);
      g.addColorStop(0, 'rgba(169,193,255,0)'); g.addColorStop(0.5, 'rgba(169,193,255,0.045)'); g.addColorStop(1, 'rgba(169,193,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      for (const s of stars) {
        const tw = RM ? s.a : s.a * (0.55 + 0.45 * Math.sin(t * s.s + s.p));
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283);
        ctx.fillStyle = s.warm ? `rgba(255,230,168,${tw})` : `rgba(226,233,255,${tw})`;
        ctx.fill();
      }
      if (!RM) {
        if (!shoot && Math.random() < 0.004) shoot = { x: Math.random() * w * 0.7 + w * 0.2, y: Math.random() * h * 0.35, l: 0 };
        if (shoot) {
          shoot.l += 14;
          const len = 120, x2 = shoot.x - shoot.l, y2 = shoot.y + shoot.l * 0.45;
          const gr = ctx.createLinearGradient(x2, y2, x2 + len, y2 - len * 0.45);
          gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.strokeStyle = gr; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 + len, y2 - len * 0.45); ctx.stroke();
          if (shoot.l > w * 0.5) shoot = null;
        }
      }
    }
    function loop(now) { if (visible) draw(now); raf = requestAnimationFrame(loop); }
    resize();
    let to; window.addEventListener('resize', () => { clearTimeout(to); to = setTimeout(resize, 150); });
    if (!RM) {
      if ('IntersectionObserver' in window) new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(canvas);
      raf = requestAnimationFrame(loop);
    }
  }

  /* ---------- Navegación ---------- */
  function initNav() {
    const nav = $('#nav'), hero = $('#hero'), waf = $('#waf');
    const burger = $('#burger'), drawer = $('#drawer');
    const onScroll = () => {
      const y = window.scrollY, hb = hero.offsetHeight - 70;
      const open = !drawer.hidden;
      nav.classList.toggle('is-dark', !open && y > 10 && y < hb);
      nav.classList.toggle('is-light', open || y >= hb);
      waf.classList.toggle('hide', y < hb);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    const set = (open) => {
      drawer.hidden = !open;
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
      burger.innerHTML = `<i data-lucide="${open ? 'x' : 'menu'}" class="i"></i>`;
      icons(); onScroll();
    };
    burger.addEventListener('click', () => set(drawer.hidden));
    $$('a', drawer).forEach((a) => a.addEventListener('click', () => set(false)));
    // enlace activo
    const links = $$('.nav__links a');
    const map = new Map(links.map((a) => [a.hash.slice(1), a]));
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        if (e.isIntersecting) { links.forEach((l) => l.classList.remove('on')); const a = map.get(e.target.id); if (a) a.classList.add('on'); }
      }), { rootMargin: '-45% 0px -50% 0px' });
      map.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
    }
  }

  /* ---------- Código de barras EAN-13 ---------- */
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
  const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
  const PAR = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
  function checkDigit(d12) {
    let s = 0;
    for (let i = 0; i < 12; i++) s += +d12[i] * (i % 2 ? 3 : 1);
    return String((10 - (s % 10)) % 10);
  }
  function ean13(d12) {
    const code = d12 + checkDigit(d12);
    const p = PAR[+code[0]];
    let bits = '101';
    for (let i = 1; i <= 6; i++) bits += (p[i - 1] === 'L' ? L : G)[+code[i]];
    bits += '01010';
    for (let i = 7; i <= 12; i++) bits += R[+code[i]];
    bits += '101';
    return { code, bits };
  }
  function drawBars(svg, d12, color) {
    if (!svg) return '';
    const { code, bits } = ean13(d12);
    let x = 0, out = '';
    while (x < bits.length) {
      if (bits[x] === '1') { let w = 1; while (bits[x + w] === '1') w++; out += `<rect x="${x}" y="0" width="${w}" height="30"/>`; x += w; } else x++;
    }
    svg.setAttribute('viewBox', '0 0 95 30');
    svg.innerHTML = `<g fill="${color || 'currentColor'}">${out}</g>`;
    return code;
  }

  /* ---------- Terminal de venta ---------- */
  const POS = {
    products: [
      { id: 'p1', name: 'Café Molido 250g', price: 4500, stock: 12, code: '7801001' },
      { id: 'p2', name: 'Bebida 1.5L', price: 2200, stock: 24, code: '7801002' },
      { id: 'p3', name: 'Zapatilla Urbana', price: 34990, stock: 5, code: '7801003' },
      { id: 'p4', name: 'Audífono BT', price: 12990, stock: 8, code: '7801004' },
      { id: 'p5', name: 'Perfume 50ml', price: 19500, stock: 6, code: '7801005' },
      { id: 'p6', name: 'Pack Galletas', price: 1800, stock: 19, code: '7801006' }
    ],
    cart: {}, total: 84500, tickets: 14, n: 157,
    hist: [12000, 18500, 9500, 21000, 23500], labels: ['10h', '11h', '12h', '13h', 'Ahora'], chart: null
  };
  function rProds(flash) {
    $('#prods').innerHTML = POS.products.map((p) => `<button type="button" class="prod${p.id === flash ? ' flash' : ''}" data-add="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}><b>${esc(p.name)}</b><span class="f"><span>${clp(p.price)}</span><small>x${p.stock}</small></span></button>`).join('');
  }
  function add(id) {
    const p = POS.products.find((x) => x.id === id);
    const q = POS.cart[id] || 0;
    if (q >= p.stock) { toast(`Sin más stock de ${p.name}`); return; }
    POS.cart[id] = q + 1; rProds(id); rCart(true);
  }
  function rCart(bump) {
    const e = Object.entries(POS.cart).filter(([, q]) => q > 0);
    const n = e.reduce((a, [, q]) => a + q, 0);
    const t = e.reduce((a, [id, q]) => a + POS.products.find((x) => x.id === id).price * q, 0);
    $('#ccount').textContent = n;
    const tt = $('#ctot'); tt.textContent = clp(t);
    if (bump && !RM) { tt.classList.remove('bump'); void tt.offsetWidth; tt.classList.add('bump'); }
    $('#pay').disabled = !n;
    $('#clist').innerHTML = e.length ? e.map(([id, q]) => { const p = POS.products.find((x) => x.id === id); return `<div><span>${q}× ${esc(p.name)}</span><b>${clp(p.price * q)}</b></div>`; }).join('') : 'Agrega un producto para probar.';
  }
  function rInv() {
    $('#invlist').innerHTML = POS.products.map((p) => `<div class="r"><div><b>${esc(p.name)}</b><small>Cód: ${p.code} · ${clp(p.price)}</small></div><span class="st-pill ${p.stock <= 5 ? 'st-low' : 'st-ok'}">${p.stock} un.</span></div>`).join('');
  }
  function chart() {
    const c = $('#schart'); if (!c || !window.Chart) return;
    const g = c.getContext('2d').createLinearGradient(0, 0, 0, 168);
    g.addColorStop(0, 'rgba(194,84,31,.25)'); g.addColorStop(1, 'rgba(194,84,31,0)');
    POS.chart = new window.Chart(c, {
      type: 'line',
      data: { labels: POS.labels, datasets: [{ data: POS.hist, borderColor: '#C2541F', backgroundColor: g, borderWidth: 2.2, fill: true, tension: .4, pointRadius: 4, pointBackgroundColor: '#FFFDF8', pointBorderColor: '#C2541F', pointBorderWidth: 2 }] },
      options: {
        responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        plugins: { legend: { display: false }, tooltip: { backgroundColor: '#15171F', displayColors: false, padding: 10, callbacks: { label: (x) => clp(x.parsed.y) } } },
        scales: { x: { grid: { display: false }, border: { display: false }, ticks: { color: '#6E7180', font: { family: 'JetBrains Mono', size: 10 } } }, y: { grid: { color: 'rgba(21,23,31,.06)' }, border: { display: false }, ticks: { color: '#6E7180', font: { family: 'JetBrains Mono', size: 10 }, callback: (v) => '$' + v / 1000 + 'k' } } }
      }
    });
  }
  function tab(name) {
    const b = $$('.tabs3 [data-tab]'); const i = b.findIndex((x) => x.dataset.tab === name);
    b.forEach((x, k) => { x.classList.toggle('on', k === i); x.setAttribute('aria-selected', String(k === i)); });
    $('#pillx').style.transform = `translateX(${i * 100}%)`;
    ['vender', 'stock', 'resumen'].forEach((n) => { $('#pane-' + n).hidden = n !== name; });
    if (name === 'resumen' && POS.chart) POS.chart.resize();
  }
  function closeTicket() {
    const tk = $('#ticket'); tk.classList.remove('out');
    setTimeout(() => { $('#paper').hidden = true; }, RM ? 0 : 300);
  }
  function initPos() {
    $('#prods').addEventListener('click', (e) => { const b = e.target.closest('[data-add]'); if (b) add(b.dataset.add); });
    $$('.tabs3 [data-tab]').forEach((b) => b.addEventListener('click', () => tab(b.dataset.tab)));
    $('#scan').addEventListener('click', () => {
      const box = $('#scanbox'); box.hidden = false;
      setTimeout(() => {
        box.hidden = true;
        const av = POS.products.filter((p) => p.stock > (POS.cart[p.id] || 0));
        if (!av.length) { toast('No hay stock disponible para escanear'); return; }
        const p = av[Math.floor(Math.random() * av.length)];
        add(p.id); toast(`Escaneado: ${p.name}`);
      }, 800);
    });
    $('#cclear').addEventListener('click', () => { POS.cart = {}; rCart(); rProds(); });
    $('#restock').addEventListener('click', () => { POS.products.forEach((p) => { p.stock += 5; }); rProds(); rInv(); toast('Stock repuesto (+5 unidades por producto)'); });
    $('#pay').addEventListener('click', () => {
      const e = Object.entries(POS.cart).filter(([, q]) => q > 0); if (!e.length) return;
      let t = 0; const lines = [];
      e.forEach(([id, q]) => { const p = POS.products.find((x) => x.id === id); p.stock = Math.max(0, p.stock - q); const s = p.price * q; t += s; lines.push(`<div><span>${q}× ${esc(p.name)}</span><span>${clp(s)}</span></div>`); });
      POS.total += t; POS.tickets++; POS.n++; POS.hist[POS.hist.length - 1] += t;
      $('#dsales').textContent = clp(POS.total); $('#dtick').textContent = POS.tickets;
      if (POS.chart) POS.chart.update();
      $('#tdate').textContent = `N° 000${POS.n} · ` + new Date().toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' });
      $('#tlines').innerHTML = lines.join('');
      $('#ttot').textContent = clp(t);
      drawBars($('#tbc'), ('2000000' + String(POS.n).padStart(5, '0')).slice(-12), '#15171F');
      const paper = $('#paper'), tk = $('#ticket');
      paper.hidden = false; tk.classList.remove('out'); void tk.offsetWidth;
      requestAnimationFrame(() => tk.classList.add('out'));
      POS.cart = {}; rCart(); rProds(); rInv();
      toast('¡Venta registrada y stock descontado!');
      setTimeout(() => { const r = paper.getBoundingClientRect(); if (r.bottom > window.innerHeight) window.scrollBy({ top: Math.min(r.bottom - window.innerHeight + 24, 420), behavior: RM ? 'auto' : 'smooth' }); }, 500);
    });
    $('#tclose').addEventListener('click', closeTicket);
    $('#try-demo').addEventListener('click', () => { tab('vender'); setTimeout(() => { const f = $('.prod:not([disabled])'); if (f) f.focus({ preventScroll: true }); }, 600); });
    rProds(); rCart(); rInv(); chart();
  }

  /* ---------- Catálogo maestro-detalle ---------- */
  const SYS = window.SYSTEMS || [], PC = window.SYS_PC || [], MV = window.SYS_MOVIL || [], VID = window.SYS_VIDEOS || {};
  const th = (s) => (window.SYS_THEMES || {})[s.id] || { accent: '#C2541F', sub: s.cat };
  const C = { cat: 'Todos', plat: 'todos', q: '', sel: 'ventafacil' };
  const desk = window.matchMedia('(min-width: 1060px)');
  function filt() {
    const q = C.q.trim().toLowerCase();
    return SYS.filter((s) => (C.cat === 'Todos' || s.cat === C.cat)
      && (C.plat !== 'pc' || PC.includes(s.id)) && (C.plat !== 'movil' || MV.includes(s.id))
      && (!q || (s.name + ' ' + s.desc + ' ' + s.cat + ' ' + th(s).sub).toLowerCase().includes(q)));
  }
  function detailHTML(s) {
    const t = th(s), v = VID[s.id];
    const media = v
      ? `${v[1] ? `<img class="bg" src="assets/videos/${v[0]}.jpg" alt="">` : ''}<video class="${v[1] ? '' : 'wide'}" muted loop playsinline autoplay preload="metadata" poster="assets/videos/${v[0]}.jpg" aria-label="Video de ${esc(s.name)}"><source src="assets/videos/${v[0]}.mp4" type="video/mp4"></video>`
      : `<div class="nov"><i data-lucide="${s.icon}"></i>Video disponible por WhatsApp</div>`;
    const pc = PC.includes(s.id), mv = MV.includes(s.id), ml = s.price && s.ml;
    return `<div class="card-d__m">${media}</div>
      <div class="card-d__b">
        <span class="card-d__k">${esc(s.cat)} · ${esc(t.sub)}</span>
        <h3 class="card-d__t" id="sheet-t">${esc(s.name)}</h3>
        <p class="card-d__d">${esc(s.desc)}</p>
        <div class="tags">${s.tags.map((x) => `<span class="tag">${esc(x)}</span>`).join('')}</div>
        <div class="where">
          <div><span><i data-lucide="monitor" class="i-s" style="display:inline;vertical-align:-2px"></i> Computador (Windows)</span>${pc ? '<b>desde $60.000</b>' : '<span class="na">a pedido</span>'}</div>
          <div><span><i data-lucide="smartphone" class="i-s" style="display:inline;vertical-align:-2px"></i> Celular Android y iPhone</span>${mv ? `<b>${window.PRECIO_MOVIL}</b>` : '<span class="na">a pedido</span>'}</div>
        </div>
        <div class="acts${ml ? ' two' : ''}">
          ${ml ? `<a class="btn btn--ml" href="${s.ml}" target="_blank" rel="noopener"><img src="assets/img/logo/mercado-libre.webp" alt="" width="52" height="20" style="height:20px;width:auto"> Ver en Mercado Libre</a>` : ''}
          <a class="btn btn--cu" href="https://wa.me/${WA}?text=${encodeURIComponent('Hola Freenorte, quiero cotizar el sistema ' + s.name + ' para mi negocio.')}" target="_blank" rel="noopener"><i data-lucide="message-circle" class="i"></i> Cotizar ${esc(s.name)}</a>
        </div>
        ${(window.RUBRO_PAGES || {})[s.id] ? `<a class="link" style="display:inline-flex;gap:6px;align-items:center;margin-top:14px;font-size:14px" href="${window.RUBRO_PAGES[s.id]}">Ver todo sobre ${esc(s.name)} <i data-lucide="arrow-right" class="i-s"></i></a>` : ''}
      </div>`;
  }
  function showDetail(id) {
    const s = SYS.find((x) => x.id === id); if (!s) return;
    C.sel = id;
    $$('.it').forEach((b) => { b.classList.toggle('on', b.dataset.id === id); b.setAttribute('aria-pressed', String(b.dataset.id === id)); });
    if (desk.matches) {
      const d = $('#detail'); d.innerHTML = detailHTML(s); icons();
      const v = d.querySelector('video'); if (v && RM) v.removeAttribute('autoplay'), v.pause();
    } else {
      $('#sheetc').innerHTML = detailHTML(s); icons();
      openSheet();
    }
  }
  let lastF = null;
  function openSheet() { lastF = document.activeElement; $('#sheet').hidden = false; document.body.style.overflow = 'hidden'; $('#sheetx').focus({ preventScroll: true }); }
  function closeSheet() { const m = $('#sheet'); if (m.hidden) return; m.hidden = true; document.body.style.overflow = ''; const v = m.querySelector('video'); if (v) v.pause(); $('#sheetc').innerHTML = ''; if (lastF) lastF.focus({ preventScroll: true }); }
  function rList() {
    const L2 = filt();
    $('#cnt').textContent = `Mostrando ${L2.length} de ${SYS.length} sistemas`;
    $$('[data-n]').forEach((el) => { const c = el.dataset.n; el.textContent = SYS.filter((s) => (c === 'Todos' || s.cat === c) && (C.plat !== 'pc' || PC.includes(s.id)) && (C.plat !== 'movil' || MV.includes(s.id))).length; });
    const plat = (s) => `${PC.includes(s.id) ? '<i data-lucide="monitor" aria-label="PC"></i>' : ''}${MV.includes(s.id) ? '<i data-lucide="smartphone" aria-label="Celular"></i>' : ''}`;
    $('#list').innerHTML = L2.length ? L2.map((s) => `
      <button type="button" class="it${s.id === C.sel ? ' on' : ''}" data-id="${s.id}" aria-pressed="${s.id === C.sel}" style="--acc:${th(s).accent}">
        <span class="it__ic"><i data-lucide="${s.icon}"></i></span>
        <span style="min-width:0"><span class="it__n" style="display:block">${esc(s.name)}</span><span class="it__s" style="display:block">${esc(th(s).sub)}</span></span>
        <span class="it__p">${plat(s)}${desk.matches ? '' : '<i data-lucide="chevron-right" class="it__go"></i>'}</span>
      </button>`).join('') : `<div class="void">No encontramos "${esc(C.q)}". Prueba con otro rubro.</div>`;
    icons();
    if (desk.matches && L2.length && !L2.some((s) => s.id === C.sel)) showDetail(L2[0].id);
  }
  function initCatalog() {
    $$('#segcat button').forEach((b) => b.addEventListener('click', () => { C.cat = b.dataset.cat; $$('#segcat button').forEach((x) => x.classList.toggle('on', x === b)); rList(); }));
    $$('#segplat button').forEach((b) => b.addEventListener('click', () => { C.plat = b.dataset.plat; $$('#segplat button').forEach((x) => x.classList.toggle('on', x === b)); rList(); }));
    $('#q').addEventListener('input', (e) => { C.q = e.target.value; rList(); });
    $('#list').addEventListener('click', (e) => { const b = e.target.closest('.it'); if (b) showDetail(b.dataset.id); });
    $('#sheetx').addEventListener('click', closeSheet);
    $('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet') closeSheet(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
    desk.addEventListener('change', () => { rList(); if (desk.matches) { closeSheet(); showDetail(C.sel); } });
    rList();
    if (desk.matches) showDetail(C.sel);
  }

  /* ---------- Pasos con pantallas reales ---------- */
  function initTrack() {
    const tr = $('#track'); if (!tr) return;
    const steps = $$('.stp', tr);
    const stage = $('#stage'), dots = $$('#stagedots i');
    // En escritorio, cada figura se copia al teléfono fijo como una escena
    steps.forEach((s, i) => {
      const f = $('.stp__fig', s); if (!f || !stage) return;
      const sc = document.createElement('div'); sc.className = 'scene' + (i === 0 ? ' on' : ''); sc.dataset.i = i;
      sc.appendChild(f.cloneNode(true)); stage.appendChild(sc);
    });
    $$('.mini-bc').forEach((svg) => drawBars(svg, svg.dataset.bc, '#15171F'));
    let cur = -1;
    const setCur = (i) => {
      if (i === cur) return; cur = i;
      steps.forEach((s, k) => s.classList.toggle('cur', k === i));
      $$('.scene', stage).forEach((sc) => sc.classList.toggle('on', +sc.dataset.i === i));
      dots.forEach((d, k) => d.classList.toggle('on', k === i));
    };
    const upd = () => {
      const r = tr.getBoundingClientRect(), vh = window.innerHeight;
      const p = Math.max(0, Math.min(1, (vh * 0.55 - r.top) / r.height));
      tr.style.setProperty('--p', RM ? 1 : p);
      let a = 0;
      steps.forEach((s, i) => { const b = s.getBoundingClientRect(); if (b.top < vh * 0.6) a = i; s.classList.toggle('lit', RM || b.top < vh * 0.72); });
      setCur(a);
    };
    upd(); window.addEventListener('scroll', upd, { passive: true }); window.addEventListener('resize', upd);
  }

  /* ---------- Bento interactivo ---------- */
  function initBento() {
    // Sin internet
    const sw = $('#netsw'), log = $('#netlog'), st = $('#netstate'), lbl = $('#netlbl');
    let online = true, pending = 0, k = 0;
    const items = [['Bebida 1.5L', 2200], ['Pack Galletas', 1800], ['Café Molido', 4500], ['Audífono BT', 12990], ['Pan amasado', 1500]];
    const push = () => {
      const [n, p] = items[k++ % items.length];
      const d = document.createElement('div'); d.className = 'new';
      d.innerHTML = `<span>Venta · ${n}</span><em class="${online ? 'ok' : ''}">${clp(p)} ${online ? '✓' : '⏳'}</em>`;
      log.prepend(d); while (log.children.length > 3) log.lastChild.remove();
      if (!online) { pending++; st.textContent = `${pending} venta${pending > 1 ? 's' : ''} guardada${pending > 1 ? 's' : ''} en tu equipo`; }
    };
    for (let i = 0; i < 3; i++) push();
    log.querySelectorAll('.new').forEach((x) => x.classList.remove('new'));
    let iv = null;
    if ('IntersectionObserver' in window && !RM) {
      new IntersectionObserver((e) => { if (e[0].isIntersecting) { if (!iv) iv = setInterval(push, 2200); } else { clearInterval(iv); iv = null; } }).observe(sw);
    }
    sw.addEventListener('click', () => {
      online = !online;
      sw.setAttribute('aria-checked', String(online));
      lbl.textContent = online ? 'Internet conectado' : 'Internet caído';
      st.classList.toggle('ok', online);
      if (online) { st.textContent = pending ? `${pending} venta${pending > 1 ? 's' : ''} sincronizada${pending > 1 ? 's' : ''} ✓` : 'Todo sincronizado'; pending = 0; $$('em', log).forEach((e) => { e.className = 'ok'; e.textContent = e.textContent.replace('⏳', '✓'); }); }
      else st.textContent = 'Sin internet: sigues vendiendo igual';
      push();
    });
    // Dispositivos
    $$('#devs button').forEach((b) => b.addEventListener('click', () => { $$('#devs button').forEach((x) => x.classList.toggle('on', x === b)); $('#frame').dataset.d = b.dataset.d; }));
    // Lector
    drawBars($('#bxbars'), '780100100100', '#15171F');
    // Boletas de planes
    $$('[data-bc]').forEach((svg) => drawBars(svg, svg.dataset.bc.slice(0, 12)));
  }

  /* ---------- Planes ---------- */
  function initPlans() {
    const tabs = $$('.ptabs [data-p]');
    const set = (p, scroll) => {
      tabs.forEach((t) => { const on = t.dataset.p === p; t.classList.toggle('on', on); t.setAttribute('aria-selected', String(on)); });
      $('#pp-pos').hidden = p !== 'pos'; $('#pp-mkt').hidden = p !== 'mkt';
      if (scroll) $('#planes').scrollIntoView({ behavior: RM ? 'auto' : 'smooth' });
    };
    tabs.forEach((t) => t.addEventListener('click', () => set(t.dataset.p)));
    // Enlaces a #marketing abren la pestaña de marketing
    const goMkt = (e) => { e.preventDefault(); set('mkt', true); history.replaceState(null, '', '#marketing'); };
    $$('a[href="#marketing"]').forEach((a) => a.addEventListener('click', goMkt));
    if (location.hash === '#marketing') set('mkt', true);
    // Promo / normal
    const flip = $('#flip');
    $$('button', flip).forEach((b) => b.addEventListener('click', () => {
      const promo = b.dataset.m === 'promo'; flip.dataset.m = b.dataset.m;
      $$('button', flip).forEach((x) => x.classList.toggle('on', x === b));
      $$('.mp').forEach((el) => { el.textContent = promo ? el.dataset.promo : el.dataset.normal; });
      $$('.ms').forEach((el) => { const v = promo ? el.dataset.promo : el.dataset.normal; el.textContent = v; el.hidden = !v; });
    }));
  }

  /* ---------- Generador de etiquetas ---------- */
  function initLabel() {
    const n = $('#lbn'), p = $('#lbp');
    const hash = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 100000; return String(h).padStart(5, '0'); };
    const upd = () => {
      const name = n.value.trim() || 'Producto sin nombre';
      const price = parseInt(p.value.replace(/\D/g, ''), 10);
      $('#lbln').textContent = name;
      $('#lblp').textContent = isNaN(price) ? '$—' : clp(price);
      // Código interno: 200 + 4 dígitos de local + 5 del producto (EAN-13 de uso interno)
      const code = drawBars($('#lblbc'), '2004720' + hash(name.toLowerCase()), '#15171F');
      $('#lblc').textContent = code.replace(/^(\d)(\d{6})(\d{6})$/, '$1 $2 $3');
    };
    [n, p].forEach((el) => el.addEventListener('input', upd));
    upd();
  }

  /* ---------- Preguntas ---------- */
  function initFaq() {
    const box = $('#faq');
    box.innerHTML = (window.FAQS || []).map((f, i) => `
      <div class="qa__i" data-open="${i === 0}">
        <button type="button" class="qa__q" aria-expanded="${i === 0}" aria-controls="qa${i}"><span>${esc(f.q)}</span><span class="pm" aria-hidden="true"></span></button>
        <div class="qa__a" id="qa${i}" role="region"><div><p>${esc(f.a)}</p></div></div>
      </div>`).join('');
    box.addEventListener('click', (e) => {
      const q = e.target.closest('.qa__q'); if (!q) return;
      const it = q.parentElement, open = it.dataset.open !== 'true';
      it.dataset.open = String(open); q.setAttribute('aria-expanded', String(open));
    });
  }

  /* ---------- Cotizador con vista de chat ---------- */
  function initQuote() {
    const biz = $('#q-biz'), need = $('#q-need'), msg = $('#q-msg'), prev = $('#qprev'), typ = $('#qtyping');
    const now = () => new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
    const build = () => { const b = biz.value.trim() || 'mi negocio'; const x = msg.value.trim(); return `Hola Freenorte, tengo ${b}. Me interesa: ${need.value}.${x ? ' ' + x : ''}`; };
    let to;
    const upd = (typing) => {
      if (typing && !RM) { typ.hidden = false; prev.hidden = true; clearTimeout(to); to = setTimeout(() => { typ.hidden = true; prev.hidden = false; }, 550); }
      prev.innerHTML = `${esc(build())}<small>${now()} ✓✓</small>`;
    };
    [biz, msg].forEach((el) => el.addEventListener('input', () => upd(true)));
    need.addEventListener('change', () => upd(true));
    upd(false);
    $('#qform').addEventListener('submit', (e) => {
      e.preventDefault();
      const url = `https://wa.me/${WA}?text=${encodeURIComponent(build())}`;
      $('#qaltl').href = url; $('#qalt').hidden = false;
      window.open(url, '_blank', 'noopener');
      toast('Abriendo WhatsApp con tu cotización…');
    });
    const mail = 'contacto.freenorte@gmail.com';
    $('#copymail').addEventListener('click', () => {
      const fb = () => { const t = document.createElement('textarea'); t.value = mail; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); toast('Correo copiado'); } catch (_) { /* nada */ } t.remove(); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(mail).then(() => toast('Correo copiado'), fb); else fb();
    });
  }

  /* ---------- Cinta LED de rubros ---------- */
  function initLed() {
    const r = ['Bazares y minimarkets', 'Ropa y zapatillas', 'Ferreterías', 'Botillerías', 'Perfumerías', 'Joyerías', 'Servicio técnico', 'Farmacias', 'Ópticas', 'Clínicas dentales', 'Talleres mecánicos', 'Peluquerías y barberías', 'Gimnasios', 'Restaurantes', 'Bodegas mayoristas', 'Minería y contratistas', 'Verdulerías'];
    const h = r.map((x) => `<span>${x}</span>`).join('');
    $('#led').innerHTML = h + h.replace(/<span>/g, '<span aria-hidden="true">');
  }

  /* ---------- Aparición ---------- */
  function initReveal() {
    const els = $$('.rv');
    if (RM || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    els.forEach((e) => io.observe(e));
  }

  /* ---------- Inicio ---------- */
  icons();
  $$('canvas.sky').forEach((c) => sky(c, c.dataset.sky === 'hero' ? 2600 : 4200));
  initNav(); initLed(); initPos(); initCatalog(); initTrack(); initBento(); initPlans(); initLabel(); initFaq(); initQuote();
  icons();
  initReveal();
})();
