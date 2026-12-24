#!/usr/bin/env python3
"""Genera las páginas por rubro de freenortechile.github.io (una carpeta por rubro),
el sitemap.xml y robots.txt. Uso: python3 herramientas/generar_paginas_rubro.py
El contenido de cada rubro está en herramientas/rubros_datos.py."""
import json, os, html, urllib.parse, importlib.util

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
spec = importlib.util.spec_from_file_location('datos', os.path.join(HERE, 'rubros_datos.py'))
D = importlib.util.module_from_spec(spec); spec.loader.exec_module(D)
PAGES, COMMON_FAQ, ML, SHORT = D.PAGES, D.COMMON_FAQ, D.ML, D.SHORT

SITE = 'https://freenortechile.github.io'
WA = '56949424720'
VERTICAL = {"vid-ventafacil-celular": True, "sportpos": True, "ferrepos": True, "botipos": True, "perfumeria": False, "joya": True, "tecno": True, "farmacia": False, "optica": False, "dentalnorte": True, "taller": True, "belleza": True, "gymnorte": True, "bodega": True, "mineria": False, "restauranpos": False}
ICONS = {"ventafacil":"store","sportnorte":"footprints","ferrepos":"hammer","botipos":"wine","perfumeria":"sparkles","joyapos":"gem","tecnopos":"smartphone","verdunorte":"leaf","farmanorte":"pill","visionpos":"glasses","dentalnorte":"stethoscope","tallerpro":"wrench","bellezapro":"scissors","gymnorte":"dumbbell","bodegapro":"warehouse","faenapro":"hard-hat","restauranpos":"utensils"}
STAR = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2.5l3.6 9.9 9.9 3.6-9.9 3.6L16 29.5l-3.6-9.9L2.5 16l9.9-3.6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="16" cy="16" r="2.6" fill="#FFE6A8"/></svg>'
WA_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.86 9.86 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91A9.85 9.85 0 0 0 12.04 2Zm5.8 14.03c-.25.69-1.44 1.32-1.98 1.37-.51.05-1.15.07-1.85-.12-.43-.13-.97-.31-1.67-.61-2.94-1.27-4.86-4.23-5-4.42-.15-.2-1.2-1.6-1.2-3.05 0-1.45.76-2.17 1.03-2.46.27-.3.59-.37.79-.37h.57c.18 0 .43-.07.67.51.25.59.84 2.04.91 2.19.07.15.12.32.02.52-.1.2-.15.32-.3.49-.15.17-.31.39-.44.52-.15.15-.3.31-.13.6.17.3.76 1.25 1.63 2.02 1.12 1 2.06 1.31 2.36 1.46.3.15.47.12.64-.07.17-.2.74-.86.94-1.16.2-.3.39-.25.66-.15.27.1 1.72.81 2.02.96.3.15.49.22.57.34.07.13.07.72-.18 1.42Z"/></svg>'
SOCIALS = [('https://www.instagram.com/contacto.freenorte/', 'instagram', 'Instagram'), ('https://www.tiktok.com/@freenorte.chile', 'tiktok', 'TikTok'),
           ('https://www.facebook.com/profile.php?id=61594966167310', 'facebook', 'Facebook'), (f'https://wa.me/{WA}', 'whatsapp', 'WhatsApp')]

def e(t): return html.escape(t, quote=True)
def wa(msg): return f'https://wa.me/{WA}?text=' + urllib.parse.quote(msg)
def soc(light=False):
    return f'<div class="socimg{" socimg--lt" if light else ""}">' + ''.join(f'<a href="{u}" target="_blank" rel="noopener" aria-label="{n}"><img src="../assets/img/logo/{f}.png" alt="" width="24" height="24" loading="lazy"></a>' for u, f, n in SOCIALS) + '</div>'

def page(p):
    url = f"{SITE}/{p['slug']}/"
    art = p['un']
    wamsg = wa(f"Hola Freenorte, tengo {art} {p['rubro1']} y quiero cotizar {p['sys']}.")
    faqs = p['faq'] + [(q, a.format(sys=p['sys'])) for q, a in COMMON_FAQ]
    priced = p['pc'] or p['movil']
    offers = ([{"@type": "Offer", "price": "35000", "priceCurrency": "CLP", "name": "En tu celular"}] if p['movil'] else []) + \
             ([{"@type": "Offer", "price": "60000", "priceCurrency": "CLP", "name": "En tu computador"}] if p['pc'] else [])
    app = {"@context": "https://schema.org", "@type": "SoftwareApplication", "name": p['sys'], "applicationCategory": "BusinessApplication",
           "operatingSystem": "Windows, Android, iOS" if p['movil'] else "Windows", "description": p['desc'],
           "provider": {"@type": "LocalBusiness", "name": "Freenorte", "telephone": "+56949424720", "url": SITE + "/",
                        "address": {"@type": "PostalAddress", "addressLocality": "Alto Hospicio", "addressRegion": "Tarapacá", "addressCountry": "CL"},
                        "areaServed": ["Iquique", "Alto Hospicio", "Pozo Almonte", "Arica"],
                        "sameAs": [u for u, _, _ in SOCIALS[:3]]}}
    if offers: app["offers"] = offers
    jsonld = [app,
      {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faqs]},
      {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "Freenorte", "item": SITE + "/"},
        {"@type": "ListItem", "position": 2, "name": f"Sistema para {p['rubro']}", "item": url}]}]
    chips = ''.join(f'<span><i data-lucide="{i}"></i> {e(t)}</span>' for i, t in p['chips'])
    bi, bt, bd, rows, tot = p['big']
    ex = ''.join(f'<div><span>{e(a)}</span><span>{e(b)}</span></div>' for a, b in rows) + f'<div class="t"><span>{e(tot[0])}</span><span>{e(tot[1])}</span></div>'
    feats = ''.join(f'<div class="rf rv" style="--d:{k+1}"><span class="rf__ic"><i data-lucide="{i}"></i></span><h3>{e(t)}</h3><p>{e(d)}</p></div>' for k, (i, t, d) in enumerate(p['feats']))
    before = ''.join(f'<li><i data-lucide="x-circle"></i><span>{e(x)}</span></li>' for x in p['before'])
    after = ''.join(f'<li><i data-lucide="check-circle-2"></i><span>{e(x)}</span></li>' for x in p['after'])
    faq = ''.join(f'<div class="qa__i" data-open="{"true" if k == 0 else "false"}"><button type="button" class="qa__q" aria-expanded="{"true" if k == 0 else "false"}" aria-controls="qa{k}"><span>{e(q)}</span><span class="pm" aria-hidden="true"></span></button><div class="qa__a" id="qa{k}" role="region"><div><p>{e(a)}</p></div></div></div>' for k, (q, a) in enumerate(faqs))
    # Medio: video del sistema o pantalla real
    if p.get('video'):
        v = p['video']; og = f"{SITE}/assets/videos/{v}.jpg"
        wide = not VERTICAL.get(v, True)
        media = f'''<figure class="rb-vid{' rb-vid--wide' if wide else ''}" style="margin:0"><img class="bg" src="../assets/videos/{v}.jpg" alt=""><video muted loop playsinline autoplay preload="metadata" poster="../assets/videos/{v}.jpg" aria-label="Video de {e(p['sys'])}"><source src="../assets/videos/{v}.mp4" type="video/mp4"></video><figcaption><i data-lucide="play-circle"></i> {e(p['sys'])} en acción</figcaption></figure>'''
    else:
        og = f"{SITE}/{p['image']}"
        media = f'''<figure class="rb-shot" style="margin:0"><img src="../{p['image']}" alt="Pantalla de {e(p['sys'])}"><figcaption class="fig-tag"><i data-lucide="monitor-smartphone"></i> Pantalla real de {e(p['sys'])}</figcaption></figure>'''
    # Disponible en
    ml_main = p['ml_cel'] or p['ml_pc']
    avail = '<div class="avail"><span class="avail__l">DISPONIBLE EN</span>'
    if ml_main:
        avail += f'<a class="ml-badge" href="{ML}{ml_main}" target="_blank" rel="noopener" aria-label="Ver {e(p["sys"])} en Mercado Libre"><img src="../assets/img/logo/mercado-libre.webp" alt="Mercado Libre" width="73" height="28"><span>Compra<br>protegida</span></a>'
    avail += soc() + '</div>'
    # Planes
    if priced:
        tix = [('smartphone', 'En tu celular', 'Android o iPhone, mismo precio.', '$35.000', wa(f"Hola Freenorte, quiero {p['sys']} en el celular para mi {p['rubro1']}."), False)] if p['movil'] else []
        tix += [('laptop', 'En tu computador', 'Sistema completo en PC' + (' + acceso móvil incluido.' if p['movil'] else ', compatible con pistola e impresora.'), '$60.000', wa(f"Hola Freenorte, quiero {p['sys']} en el computador para mi {p['rubro1']}."), True),
                ('users', 'Computador con 2 usuarios', 'Administrador y vendedor con permisos separados.', '$100.000', wa(f"Hola Freenorte, quiero {p['sys']} con 2 usuarios para mi {p['rubro1']}."), False)]
        cards = ''.join(f'''<article class="tk{' tk--rec' if rec else ''} rv"><div class="tk__in">
          <div class="tk__h">{'<span class="rec"><i data-lucide="star"></i> Recomendado</span>' if rec else '<span>PAGO ÚNICO</span>'}<i data-lucide="{ic}"></i></div>
          <h3>{e(t)}</h3><p class="tk__d">{e(d)}</p>
          <div class="tk__p"><strong>{pr}</strong></div><p class="tk__note">Pago único · el sistema queda tuyo</p>
          <div class="tk__cut"></div>
          <ul class="tk__l"><li><i data-lucide="check"></i>Instalación y capacitación</li><li><i data-lucide="check"></i>Manual PDF y videos tutoriales</li><li><i data-lucide="check"></i>Asesoría por WhatsApp</li></ul>
          <a class="btn {'btn--cu' if rec else 'btn--line'} btn--full" href="{link}" target="_blank" rel="noopener">Cotizar este plan</a>
        </div></article>''' for ic, t, d, pr, link, rec in tix)
        prices = f'''<div class="head rv"><span class="eyebrow">Precios en CLP · pago único</span><h2 class="h2">¿Cuánto cuesta {e(p['sys'])}?</h2>
        <p class="lede">Todos incluyen instalación, capacitación, manual PDF, videos tutoriales y asesoría por WhatsApp. <em>(La carga de productos se cotiza aparte).</em></p></div>
      <div class="tix">{cards}</div>'''
    else:
        prices = f'''<div class="head rv"><span class="eyebrow">Precio según tu operación</span><h2 class="h2">¿Cuánto cuesta {e(p['sys'])}?</h2>
        <p class="lede">{e(p['sys'])} se adapta a cada empresa, por eso lo cotizamos según tus productos, usuarios y procesos. Incluye instalación, capacitación y asesoría por WhatsApp.</p>
        <a class="btn btn--cu" style="margin-top:24px" href="{wamsg}" target="_blank" rel="noopener"><i data-lucide="message-circle" class="i"></i> Pedir cotización</a></div>'''
    # Mercado Libre
    mlsec = ''
    if ml_main:
        btns = ''
        if p['ml_cel']: btns += f'<a class="btn btn--mlb btn--full" href="{ML}{p["ml_cel"]}" target="_blank" rel="noopener"><i data-lucide="smartphone" class="i"></i> Versión celular</a>'
        if p['ml_pc']: btns += f'<a class="btn {"btn--mlw" if p["ml_cel"] else "btn--mlb"} btn--full" href="{ML}{p["ml_pc"]}" target="_blank" rel="noopener"><i data-lucide="monitor" class="i"></i> Versión computador</a>'
        mlsec = f'''<section class="sec" style="padding-block:0 84px"><div class="wrap"><div class="mlbox rv">
        <img src="../assets/img/logo/mercado-libre.webp" alt="Mercado Libre" width="157" height="60" loading="lazy">
        <div><h3>También puedes comprarlo en Mercado Libre</h3><p>Paga con tus medios de siempre y con la compra protegida de Mercado Libre. Después coordinamos la instalación por la mensajería.</p></div>
        <div class="mlbox__a">{btns}</div></div></div></section>'''
    def col(cats):
        out = ''
        for c in cats:
            items = ''.join(f'<li><a href="../{o["slug"]}/"{' class="here" aria-current="page"' if o is p else ''}>{e(SHORT[o["id"]][0])}</a></li>' for o in PAGES if SHORT[o["id"]][1] == c)
            out += f'<h4>{c}</h4><ul class="ftx__l">{items}</ul>'
        return out
    fcols = f'<div>{col(["Comercio"])}</div><div>{col(["Salud", "Servicios"])}</div><div>{col(["Industria"])}<h4>Contacto</h4><ul class="ftx__l"><li><a href="https://wa.me/{WA}" target="_blank" rel="noopener">+56 9 4942 4720</a></li><li>contacto.freenorte@gmail.com</li><li>Alto Hospicio, Iquique,<br>Pozo Almonte y Arica</li></ul></div>'
    return f'''<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>{e(p['title'])}</title>
  <meta name="description" content="{e(p['desc'])}">
  <link rel="canonical" href="{url}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="{e(p['title'])}">
  <meta property="og:description" content="{e(p['desc'])}">
  <meta property="og:image" content="{og}">
  <meta property="og:url" content="{url}">
  <meta property="og:locale" content="es_CL">
  <meta name="theme-color" content="#0A0F1F">
  <link rel="icon" href="../assets/img/logo/favicon.svg" type="image/svg+xml">
  <link rel="preload" href="../assets/fonts/bricolage-grotesque-latin-800-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="../assets/css/norte.css?v=4">
  <script type="application/ld+json">{json.dumps(jsonld, ensure_ascii=False)}</script>
</head>
<body>
<header class="nav" id="nav">
  <div class="wrap nav__in">
    <a class="brand" href="../" aria-label="Freenorte, ir al inicio">{STAR}<span>FREE<b>NORTE</b></span></a>
    <nav class="nav__links" aria-label="Principal"><a href="../#rubros">Todos los rubros</a><a href="#funciones">Funciones</a><a href="#precios">Precios</a><a href="#preguntas">Preguntas</a></nav>
    <div class="nav__r">
      <a class="btn btn--cu btn--sm nav__cta" href="{wamsg}" target="_blank" rel="noopener">Cotizar</a>
      <button class="burger" id="burger" type="button" aria-label="Abrir menú" aria-expanded="false" aria-controls="drawer"><i data-lucide="menu" class="i"></i></button>
    </div>
  </div>
  <div class="drawer" id="drawer" hidden><div class="wrap">
    <a class="lnk" href="#funciones">Funciones <i data-lucide="arrow-down-right" class="i"></i></a>
    <a class="lnk" href="#precios">Precios <i data-lucide="arrow-down-right" class="i"></i></a>
    <a class="lnk" href="#preguntas">Preguntas <i data-lucide="arrow-down-right" class="i"></i></a>
    <a class="lnk" href="../#rubros">Todos los rubros <i data-lucide="arrow-up-right" class="i"></i></a>
    <a class="btn btn--cu btn--full" href="{wamsg}" target="_blank" rel="noopener"><i data-lucide="message-circle" class="i"></i> Cotizar por WhatsApp</a>
  </div></div>
</header>

<main>
  <section class="rb-hero">
    <canvas class="sky" aria-hidden="true"></canvas>
    <div class="wrap rb-hero__g">
      <div>
        <nav class="crumbs" aria-label="Ruta"><a href="../">Freenorte</a><span>/</span><span>Sistema para {e(p['rubro'])}</span></nav>
        <h1>{p['h1']}</h1>
        <p class="rb-hero__lede">{e(p['lede'])}</p>
        <div class="rb-hero__ctas">
          <a class="btn btn--cu" href="{wamsg}" target="_blank" rel="noopener"><i data-lucide="message-circle" class="i"></i> Cotizar {e(p['sys'])} por WhatsApp</a>
          <a class="btn btn--ghost-dk" href="#precios">Ver precios</a>
        </div>
        <div class="rb-chips">{chips}</div>
        {avail}
      </div>
      {media}
    </div>
    <div class="dunes" aria-hidden="true"><svg viewBox="0 0 1440 180" preserveAspectRatio="none"><path d="M0 120 C 180 60, 300 40, 470 70 S 760 130, 900 80 S 1180 20, 1440 70 L1440 180 L0 180Z" fill="#141C3A"/><path d="M0 140 C 220 100, 420 110, 620 128 S 980 150, 1160 118 S 1360 100, 1440 112 L1440 180 L0 180Z" fill="#2B2A45"/><path d="M0 160 C 260 138, 520 150, 760 156 S 1180 142, 1440 150 L1440 180 L0 180Z" fill="#F3ECE0"/></svg></div>
  </section>

  <section class="trust"><div class="wrap"><div class="trust__g">
    <div class="trust__i"><i data-lucide="map-pin"></i><span><b>Instalación presencial</b>Iquique, Alto Hospicio, Pozo Almonte y Arica</span></div>
    <div class="trust__i"><i data-lucide="zap"></i><span><b>Funcionando en un día</b>Con capacitación incluida</span></div>
    <div class="trust__i"><i data-lucide="wifi-off"></i><span><b>Funciona sin internet</b>Sigues trabajando si se cae la red</span></div>
    <div class="trust__i"><i data-lucide="badge-check"></i><span><b>Pago único</b>Sin mensualidad obligatoria</span></div>
  </div></div></section>

  <section class="clients--rb"><div class="wrap"><div class="clients rv">
    <span class="eyebrow">Negocios que ya venden con Freenorte</span>
    <div class="clients__g">
      <figure class="cl"><img src="../assets/img/clientes/comercial-rommy.webp" alt="Logo de Comercial Rommy" width="279" height="400" loading="lazy"><figcaption><b>Comercial Rommy</b><span>Artículos de cumpleaños y repostería, al detalle y por mayor.</span><small><i data-lucide="check-circle-2"></i> Vende con VentaFácil</small></figcaption></figure>
      <figure class="cl"><img src="../assets/img/clientes/tienda-glam.webp" alt="Logo de Tienda Glam" width="358" height="400" loading="lazy"><figcaption><b>Tienda Glam</b><span>Venta de zapatillas originales y más.</span><small><i data-lucide="check-circle-2"></i> Stock por talla y color</small></figcaption></figure>
    </div>
  </div></div></section>

  <section class="sec" style="padding-top:64px">
    <div class="wrap">
      <div class="head rv"><span class="eyebrow">Antes y después</span><h2 class="h2">Así cambia tu {e(p['rubro1'])}</h2></div>
      <div class="rb-pain">
        <div class="pain pain--before rv"><h3><i data-lucide="notebook-pen"></i> Con cuaderno</h3><ul>{before}</ul></div>
        <div class="pain pain--after rv" style="--d:1"><h3><i data-lucide="sparkles"></i> Con {e(p['sys'])}</h3><ul>{after}</ul></div>
      </div>
    </div>
  </section>

  <section class="sec how" id="funciones">
    <div class="wrap">
      <div class="head rv"><span class="eyebrow">Funciones para {e(p['rubro'])}</span><h2 class="h2">Hecho para cómo trabaja {art} {e(p['rubro1'])}</h2>
        <p class="lede">Además trae todo lo de cualquier sistema Freenorte: funciona sin internet, caja con arqueo, usuarios y permisos, impresión y envío por WhatsApp, y respaldos.</p></div>
      <div class="rb-feats">
        <div class="rf rf--big rv"><span class="rf__ic"><i data-lucide="{bi}"></i></span><h3>{e(bt)}</h3><p>{e(bd)}</p><div class="rf__ex" aria-label="Ejemplo">{ex}</div></div>
        {feats}
      </div>
    </div>
  </section>

  <section class="sec" id="precios">
    <div class="wrap">
      {prices}
      <div class="more2 rv" style="margin-top:28px">
        <div class="box"><div class="pays"><b style="font:700 15px var(--f-body)">Medios de pago:</b><span>Mercado Pago (cuotas)</span><span>Débito</span><span>Transferencia</span><span>Efectivo</span></div></div>
        <div class="box"><div class="cov" style="margin-top:0"><i data-lucide="map-pin"></i><span><strong>Funcionando en un día:</strong> presencial en Iquique, Alto Hospicio, Pozo Almonte y Arica, y a distancia en todo Chile.</span></div></div>
      </div>
    </div>
  </section>
  {mlsec}
  <section class="sec how" id="preguntas">
    <div class="wrap faqw">
      <div class="head rv"><span class="eyebrow">Preguntas sobre {e(p['sys'])}</span><h2 class="h2">Lo que más nos preguntan</h2>
        <p class="lede">¿Otra duda? Escríbenos y te respondemos por WhatsApp.</p>
        <a class="btn btn--line" style="margin-top:24px" href="{wamsg}" target="_blank" rel="noopener"><i data-lucide="message-circle" class="i"></i> Hacer una pregunta</a></div>
      <div class="qa rv" id="faq">{faq}</div>
    </div>
  </section>

  <section class="sec">
    <div class="wrap">
      <div class="rb-cta rv">
        <canvas class="sky" aria-hidden="true"></canvas>
        <div><span class="eyebrow" style="color:var(--star)">Atención presencial en Tarapacá y Arica</span>
          <h2 style="margin-top:14px">Te dejamos {e(p['sys'])} funcionando en tu {e(p['rubro1'])} en un día</h2>
          <p>Vamos a tu local en Iquique, Alto Hospicio, Pozo Almonte o Arica, lo instalamos y te enseñamos a usarlo.</p></div>
        <div class="rb-cta__a">
          <a class="btn btn--cu btn--full" href="{wamsg}" target="_blank" rel="noopener"><i data-lucide="message-circle" class="i"></i> Cotizar por WhatsApp</a>
          <a class="btn btn--ghost-dk btn--full" href="../#rubros">Ver los 17 sistemas</a>
        </div>
      </div>
    </div>
  </section>
</main>

<footer class="ftx">
  <canvas class="sky" aria-hidden="true"></canvas>
  <div class="wrap">
    <div class="ftx__g">
      <div><a class="brand" href="../">{STAR}<span>FREE<b style="color:var(--star)">NORTE</b></span></a>
        <p>Sistemas de venta, inventario y marketing digital para negocios del norte de Chile.</p>{soc()}
        <a class="btn btn--cu btn--sm" style="margin-top:20px" href="{wamsg}" target="_blank" rel="noopener"><i data-lucide="message-circle" class="i-s"></i> Cotizar por WhatsApp</a></div>
      {fcols}
    </div>
    <div class="ft__bot"><span>© 2026 Freenorte. Hecho en Iquique, Chile.</span><span>Atención presencial en Tarapacá y Arica · Soporte remoto en todo Chile</span></div>
  </div>
</footer>

<a class="waf hide" id="waf" href="{wamsg}" target="_blank" rel="noopener" aria-label="Escribir por WhatsApp">{WA_SVG}</a>
<script src="../assets/vendor/lucide.min.js"></script>
<script src="../assets/js/rubro.js?v=2"></script>
</body>
</html>
'''

if __name__ == '__main__':
    for p in PAGES:
        d = os.path.join(ROOT, p['slug']); os.makedirs(d, exist_ok=True)
        open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(page(p))
    urls = [SITE + '/'] + [f"{SITE}/{p['slug']}/" for p in PAGES]
    open(os.path.join(ROOT, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>{u}</loc><lastmod>2026-12-24</lastmod></url>\n' for u in urls) + '</urlset>\n')
    open(os.path.join(ROOT, 'robots.txt'), 'w').write(f'User-agent: *\nAllow: /\n\nSitemap: {SITE}/sitemap.xml\n')
    # mapa para el catálogo de la página principal
    print(json.dumps({p['id']: p['slug'] + '/' for p in PAGES}, ensure_ascii=False))
