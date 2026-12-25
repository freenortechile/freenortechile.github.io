/* Fuegos artificiales de Año Nuevo en el footer. Se activa solo del 20 dic al 10 ene. */
(function () {
  var cv = document.getElementById('ftfx'); if (!cv) return;
  var ny = document.getElementById('ftny');
  var d = new Date(), m = d.getMonth(), dia = d.getDate();
  var temporada = (m === 11 && dia >= 20) || (m === 0 && dia <= 10);
  if (!temporada) { if (ny) ny.remove(); cv.remove(); return; }
  var anio = m === 11 ? d.getFullYear() + 1 : d.getFullYear();
  if (ny) { ny.textContent = '¡Feliz ' + anio + '!'; }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { if (ny) ny.classList.add('on'); return; }
  var ctx = cv.getContext('2d'), W = 0, H = 0, dpr = Math.min(devicePixelRatio || 1, 2);
  var cols = ['#FFE6A8', '#FFD166', '#FF9F6B', '#ffffff', '#9fd3ff', '#f7b7ff'];
  var cohetes = [], chispas = [], activo = false, t0 = 0, raf = 0;
  function size() { var r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  function lanzar() {
    cohetes.push({ x: W * (0.1 + Math.random() * 0.8), y: H, vy: -(H * 0.018 + Math.random() * H * 0.008), ty: H * (0.12 + Math.random() * 0.35), c: cols[(Math.random() * cols.length) | 0] });
  }
  function explotar(x, y, c) {
    var n = 46 + (Math.random() * 30 | 0);
    for (var i = 0; i < n; i++) { var a = (i / n) * Math.PI * 2, v = 1.2 + Math.random() * 2.6;
      chispas.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: 1, c: Math.random() < .25 ? '#fff' : c }); }
  }
  function paso(ts) {
    raf = requestAnimationFrame(paso);
    if (ts - t0 > 650 + Math.random() * 600) { t0 = ts; lanzar(); }
    ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    for (var i = cohetes.length - 1; i >= 0; i--) { var k = cohetes[i]; k.y += k.vy;
      ctx.fillStyle = k.c; ctx.fillRect(k.x - 1, k.y, 2, 6);
      if (k.y <= k.ty) { explotar(k.x, k.y, k.c); cohetes.splice(i, 1); } }
    for (var j = chispas.length - 1; j >= 0; j--) { var p = chispas[j];
      p.x += p.vx; p.y += p.vy; p.vy += 0.035; p.vx *= 0.985; p.vy *= 0.985; p.vida -= 0.012;
      if (p.vida <= 0) { chispas.splice(j, 1); continue; }
      ctx.globalAlpha = p.vida; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, 1.6, 0, 6.283); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  size(); addEventListener('resize', size);
  new IntersectionObserver(function (e) {
    if (e[0].isIntersecting && !activo) { activo = true; if (ny) ny.classList.add('on'); raf = requestAnimationFrame(paso); }
    else if (!e[0].isIntersecting && activo) { activo = false; cancelAnimationFrame(raf); }
  }).observe(cv);
})();
