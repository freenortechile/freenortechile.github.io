/* FREENORTE · páginas por rubro: menú, cielo, video, preguntas y aparición */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const RM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const icons = () => { if (window.lucide) window.lucide.createIcons(); };
  function sky(c, density) {
    const ctx = c.getContext('2d'); let w, h, st = [];
    const dpr = Math.min(window.devicePixelRatio || 1, 2); let vis = true;
    const rs = () => { const r = c.getBoundingClientRect(); w = r.width; h = r.height; c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      st = Array.from({ length: Math.round(w * h / density) }, () => ({ x: Math.random() * w, y: Math.random() * h, r: Math.random() < .08 ? 1.5 : .4 + Math.random() * .8, a: .3 + Math.random() * .7, s: .4 + Math.random() * 1.5, p: Math.random() * 6.3, wm: Math.random() < .18 })); };
    const dr = (t) => { ctx.clearRect(0, 0, w, h); for (const s of st) { const a = RM ? s.a : s.a * (.55 + .45 * Math.sin(t / 1000 * s.s + s.p)); ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fillStyle = s.wm ? `rgba(255,230,168,${a})` : `rgba(226,233,255,${a})`; ctx.fill(); } };
    rs(); dr(0); window.addEventListener('resize', () => { rs(); dr(performance.now()); });
    if (!RM) { if ('IntersectionObserver' in window) new IntersectionObserver((e) => { vis = e[0].isIntersecting; }).observe(c); const lp = (t) => { if (vis) dr(t); requestAnimationFrame(lp); }; requestAnimationFrame(lp); }
  }
  icons();
  $$('canvas.sky').forEach((c) => sky(c, 3000));
  // Navegación
  const nav = $('#nav'), hero = $('.rb-hero'), burger = $('#burger'), drawer = $('#drawer'), waf = $('#waf');
  const onS = () => { const y = scrollY, hb = hero ? hero.offsetHeight - 70 : 0, open = !drawer.hidden;
    nav.classList.toggle('is-dark', !open && y > 10 && y < hb); nav.classList.toggle('is-light', open || y >= hb); if (waf) waf.classList.toggle('hide', y < hb); };
  onS(); addEventListener('scroll', onS, { passive: true });
  const set = (o) => { drawer.hidden = !o; burger.setAttribute('aria-expanded', String(o)); burger.setAttribute('aria-label', o ? 'Cerrar menú' : 'Abrir menú'); burger.innerHTML = `<i data-lucide="${o ? 'x' : 'menu'}" class="i"></i>`; icons(); onS(); };
  burger.addEventListener('click', () => set(drawer.hidden));
  $$('a', drawer).forEach((a) => a.addEventListener('click', () => set(false)));
  // Video: solo corre cuando se ve
  const v = $('.rb-vid video');
  if (v) { if (RM) v.removeAttribute('autoplay'); else if ('IntersectionObserver' in window) new IntersectionObserver((e) => { if (e[0].isIntersecting) { const p = v.play(); if (p) p.catch(() => {}); } else v.pause(); }, { threshold: .4 }).observe(v); }
  // Preguntas
  const qa = $('#faq');
  if (qa) qa.addEventListener('click', (e) => { const q = e.target.closest('.qa__q'); if (!q) return; const it = q.parentElement, o = it.dataset.open !== 'true'; it.dataset.open = String(o); q.setAttribute('aria-expanded', String(o)); });
  // Aparición
  const els = $$('.rv');
  if (RM || !('IntersectionObserver' in window)) els.forEach((e) => e.classList.add('in'));
  else { const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 }); els.forEach((e) => io.observe(e)); }
})();
