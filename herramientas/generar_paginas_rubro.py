#!/usr/bin/env python3
"""Genera las páginas por rubro de freenortechile.github.io (una carpeta por rubro)."""
import json, os, html, urllib.parse

ROOT = '/home/claude/v2'
SITE = 'https://freenortechile.github.io'
WA = '56949424720'

STAR = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2.5l3.6 9.9 9.9 3.6-9.9 3.6L16 29.5l-3.6-9.9L2.5 16l9.9-3.6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="16" cy="16" r="2.6" fill="#FFE6A8"/></svg>'
WA_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.86 9.86 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91A9.85 9.85 0 0 0 12.04 2Zm5.8 14.03c-.25.69-1.44 1.32-1.98 1.37-.51.05-1.15.07-1.85-.12-.43-.13-.97-.31-1.67-.61-2.94-1.27-4.86-4.23-5-4.42-.15-.2-1.2-1.6-1.2-3.05 0-1.45.76-2.17 1.03-2.46.27-.3.59-.37.79-.37h.57c.18 0 .43-.07.67.51.25.59.84 2.04.91 2.19.07.15.12.32.02.52-.1.2-.15.32-.3.49-.15.17-.31.39-.44.52-.15.15-.3.31-.13.6.17.3.76 1.25 1.63 2.02 1.12 1 2.06 1.31 2.36 1.46.3.15.47.12.64-.07.17-.2.74-.86.94-1.16.2-.3.39-.25.66-.15.27.1 1.72.81 2.02.96.3.15.49.22.57.34.07.13.07.72-.18 1.42Z"/></svg>'

PAGES = [
  {
    'slug': 'ferreteria-iquique', 'sys': 'FerrePOS', 'video': 'ferrepos', 'vertical': True,
    'rubro': 'ferreterías', 'rubro1': 'ferretería',
    'title': 'Sistema de ventas para ferreterías en Iquique y Alto Hospicio | FerrePOS',
    'desc': 'FerrePOS: sistema de ventas para ferreterías en Iquique y Alto Hospicio. Venta por metro, kilo y litro, cotizaciones, fiado con límite y precio por mayor. Funciona sin internet. Desde $35.000.',
    'h1': 'Sistema de ventas para <em>ferreterías</em> en Iquique y Alto Hospicio',
    'lede': 'FerrePOS está hecho para el mesón de una ferretería: vendes por metro, kilo o litro, armas cotizaciones que pasan a venta con un toque y llevas el fiado de tus clientes con límite y abonos.',
    'chips': [('ruler', 'Metro, kilo y litro'), ('file-text', 'Cotizaciones'), ('wallet', 'Fiado con límite'), ('wifi-off', 'Sin internet')],
    'caption': 'FerrePOS en acción',
    'before': ['Calculas a mano 3,5 metros de cable o 2,3 kilos de clavos.', 'Las cotizaciones quedan en un papel que nadie encuentra.', 'El fiado de los maestros va en un cuaderno y se olvidan abonos.', 'No sabes cuánto stock queda de lo que más se vende.'],
    'after': ['Escribes 3,5 y el sistema calcula el total al tiro.', 'La cotización queda guardada y se manda por WhatsApp.', 'Cada cliente tiene su límite, su plazo y sus abonos registrados.', 'El stock baja solo con cada venta.'],
    'big': ('ruler', 'Vende por metro, kilo o litro', 'Cable, cadena, manguera, clavos a granel o pintura: escribes la cantidad con decimales y FerrePOS calcula el total y descuenta el stock exacto.',
            [('Cable 2,5 mm × 3,5 m', '$2.800'), ('Clavo 2" × 1,2 kg', '$3.360'), ('Látex blanco × 4 L', '$18.900')], ('TOTAL', '$25.060')),
    'feats': [
      ('file-text', 'Cotizaciones que pasan a venta', 'Arma la cotización, imprímela o mándala por WhatsApp. Cuando el cliente vuelve, la conviertes en venta sin escribir todo de nuevo.'),
      ('wallet', 'Fiado con límite y abonos', 'Cada cliente con su límite de crédito y plazo. El sistema avisa cuando una cuenta está vencida y registra cada abono en la caja.'),
      ('hard-hat', 'Precio por mayor', 'Precio especial desde cierta cantidad, ideal para maestros y contratistas que compran por volumen.'),
      ('barcode', 'Miles de productos, con o sin código', 'Vende con pistola o con la cámara. A lo que no trae código le creamos uno y te imprimimos las etiquetas.'),
    ],
    'faq': [
      ('¿Puedo vender 3,5 metros de cable o 1,2 kilos de clavos?', 'Sí. Al agregar un producto que se vende por metro, kilo o litro, escribes la cantidad con decimales y el sistema calcula el total y descuenta el stock exacto.'),
      ('¿Puedo llevar la cuenta de los maestros que pagan después?', 'Sí. Con el fiado le das a cada cliente un límite y un plazo. El sistema te avisa si una cuenta está vencida y cada abono queda registrado en la caja.'),
      ('Tengo miles de productos, ¿quién los carga?', 'Puedes cargarlos tú desde una planilla o te los cargamos nosotros con el servicio de inventario, que se cotiza aparte según la cantidad de productos.'),
      ('¿Qué pasa con los productos que no traen código de barras?', 'El sistema les crea un código interno a cada uno. Y por un pequeño costo adicional te imprimimos las etiquetas, listas para pegar y escanear.'),
      ('¿Emite boleta electrónica del SII?', 'No. FerrePOS emite comprobantes internos (impresos o por WhatsApp) que no reemplazan la boleta electrónica del SII.'),
      ('¿Funciona si se corta el internet?', 'Sí. Sigues vendiendo, cotizando y controlando el stock aunque se caiga la red en tu local.'),
    ],
    'pc': True, 'movil': True,
  },
  {
    'slug': 'botilleria-alto-hospicio', 'sys': 'BotiPOS', 'video': 'botipos', 'vertical': True,
    'rubro': 'botillerías', 'rubro1': 'botillería',
    'title': 'Sistema de ventas para botillerías en Alto Hospicio e Iquique | BotiPOS',
    'desc': 'BotiPOS: sistema de ventas para botillerías en Alto Hospicio e Iquique. Venta por pack o unidad, confirmación de mayoría de edad y control de retornables. Funciona sin internet. Desde $60.000.',
    'h1': 'Sistema de ventas para <em>botillerías</em> en Alto Hospicio e Iquique',
    'lede': 'BotiPOS está pensado para la botillería de barrio: vendes por pack o por unidad, el sistema te pide confirmar la mayoría de edad y llevas el control de los retornables sin cuaderno.',
    'chips': [('package', 'Pack o unidad'), ('id-card', 'Mayoría de edad'), ('recycle', 'Retornables'), ('wifi-off', 'Sin internet')],
    'caption': 'BotiPOS en acción',
    'before': ['El viernes en la noche se arma fila y se cobra a la rápida.', 'Vendes un six-pack y no sabes cuántas latas quedan sueltas.', 'Los envases retornables se anotan en un papel o no se anotan.', 'Al cerrar la caja de la noche no cuadra y no sabes por qué.'],
    'after': ['Cobras con la pistola o la cámara en segundos.', 'Vendes el pack y el stock baja en las unidades correctas.', 'Cada retornable queda registrado.', 'El arqueo te dice cuánto debería haber en la caja.'],
    'big': ('package', 'Vende por pack o por unidad', 'Six-pack, caja de 12 o lata suelta: el sistema descuenta las unidades correctas del stock, así siempre sabes cuánto te queda de verdad.',
            [('Cerveza lata × six-pack', '$5.990'), ('Cerveza lata × 2 sueltas', '$2.200'), ('Bebida 3 L retornable', '$2.500')], ('TOTAL', '$10.690')),
    'feats': [
      ('id-card', 'Confirmación de mayoría de edad', 'Al vender alcohol, el sistema pide confirmar que el cliente es mayor de edad antes de cobrar.'),
      ('recycle', 'Control de retornables', 'Lleva la cuenta de los envases retornables que entran y salen, sin anotar a mano.'),
      ('wallet', 'Caja con arqueo', 'Abres y cierras la caja cuando quieras. El arqueo te muestra cuánto debería haber al terminar el turno.'),
      ('scan-barcode', 'Cobro rápido con lector', 'Pistola USB o cámara: escaneas y cobras en segundos, aunque haya fila.'),
    ],
    'faq': [
      ('¿Cómo vendo un six-pack o una caja?', 'Vendes el pack como un solo producto y el sistema descuenta del stock las unidades que trae. Así también puedes vender latas sueltas sin descuadrar el inventario.'),
      ('¿El sistema pide confirmar la mayoría de edad?', 'Sí. Al vender alcohol aparece la confirmación de mayoría de edad antes de cobrar.'),
      ('¿Puedo llevar el control de los retornables?', 'Sí. BotiPOS registra los envases retornables para que no dependas de un cuaderno.'),
      ('¿Funciona en el celular?', 'BotiPOS hoy se instala en computador. Si lo necesitas en celular, escríbenos y lo vemos para tu caso.'),
      ('¿Emite boleta electrónica del SII?', 'No. BotiPOS emite comprobantes internos (impresos o por WhatsApp) que no reemplazan la boleta electrónica del SII.'),
      ('¿Funciona si se corta el internet?', 'Sí. Sigues vendiendo y controlando tu stock aunque se caiga la red.'),
    ],
    'pc': True, 'movil': False,
  },
  {
    'slug': 'minimarket-iquique', 'sys': 'VentaFácil', 'video': 'vid-ventafacil-celular', 'vertical': True,
    'rubro': 'minimarkets y almacenes', 'rubro1': 'minimarket',
    'title': 'Sistema de ventas para minimarkets y almacenes en Iquique y Alto Hospicio | VentaFácil',
    'desc': 'VentaFácil: sistema de ventas para minimarkets, almacenes y bazares en Iquique y Alto Hospicio. Vende con la cámara o pistola, calcula el vuelto y avisa el stock bajo. Celular $35.000, sin internet.',
    'h1': 'Sistema de ventas para <em>minimarkets</em> y almacenes en Iquique y Alto Hospicio',
    'lede': 'VentaFácil convierte tu celular o computador en una caja: escaneas con la cámara o la pistola, el sistema calcula el vuelto y te avisa cuando un producto se está acabando.',
    'chips': [('smartphone', 'En tu celular'), ('scan-barcode', 'Cámara o pistola'), ('bell', 'Aviso de stock bajo'), ('wifi-off', 'Sin internet')],
    'caption': 'VentaFácil en el celular',
    'before': ['Sumas con calculadora y das el vuelto a ojo.', 'Te das cuenta de que se acabó el aceite cuando un cliente lo pide.', 'El pan, la fruta o lo que no tiene código se cobra "de memoria".', 'A fin de mes no sabes cuánto vendiste ni cuánto ganaste.'],
    'after': ['El total y el vuelto se calculan solos.', 'El sistema avisa cuando un producto baja del mínimo.', 'Con "monto libre" cobras lo que no tiene código.', 'Al cerrar el día ves ventas, ganancia y lo más vendido.'],
    'big': ('smartphone', 'Tu celular es la caja', 'Sin comprar equipos: escaneas con la cámara del teléfono, cobras y entregas el comprobante. Si después quieres, conectas una pistola y una impresora.',
            [('Aceite 1 L', '$2.490'), ('Pan corriente (monto libre)', '$1.500'), ('Bebida 1,5 L', '$2.090')], ('TOTAL', '$6.080')),
    'feats': [
      ('calculator', 'Vuelto calculado', 'Escribes con cuánto pagan y el sistema te dice el vuelto. Efectivo, débito o transferencia.'),
      ('bell', 'Aviso de stock mínimo', 'Defines el mínimo de cada producto y el sistema te avisa antes de que se acabe.'),
      ('truck', 'Compras a proveedores', 'Registras lo que te llega y el stock sube solo, con el costo de cada producto.'),
      ('barcode', 'Productos sin código', 'Cobras con "monto libre" o les creamos un código interno e imprimimos sus etiquetas.'),
    ],
    'faq': [
      ('¿Necesito comprar una pistola lectora?', 'No. Puedes escanear con la cámara del celular. Si después quieres más rapidez, conectas una pistola USB y funciona igual.'),
      ('¿Cómo cobro el pan, la fruta o algo sin código?', 'Con "monto libre" escribes el valor y lo cobras sin que sea un producto del catálogo. También podemos crearles un código interno.'),
      ('¿Me avisa cuando se está acabando un producto?', 'Sí. Le pones un stock mínimo a cada producto y el sistema te avisa cuando queda menos.'),
      ('¿Cuánto cuesta?', 'En el celular (Android o iPhone) cuesta $35.000, pago único. En el computador, $60.000. Con 2 usuarios (administrador y vendedor), $100.000.'),
      ('¿Emite boleta electrónica del SII?', 'No. VentaFácil emite comprobantes internos (impresos o por WhatsApp) que no reemplazan la boleta electrónica del SII.'),
      ('¿Funciona si se corta el internet?', 'Sí. Sigues vendiendo y el stock se sigue descontando aunque no haya red.'),
    ],
    'pc': True, 'movil': True,
  },
]

def e(t):
    return html.escape(t, quote=True)

def wa(msg):
    return f'https://wa.me/{WA}?text=' + urllib.parse.quote(msg)

def page(p, others):
    url = f"{SITE}/{p['slug']}/"
    wamsg = wa(f"Hola Freenorte, tengo una {p['rubro1']} y quiero cotizar {p['sys']}.")
    h1_plain = html.unescape(p['h1'].replace('<em>', '').replace('</em>', ''))
    jsonld = [
      {"@context": "https://schema.org", "@type": "SoftwareApplication", "name": p['sys'], "applicationCategory": "BusinessApplication",
       "operatingSystem": "Windows, Android, iOS" if p['movil'] else "Windows", "description": p['desc'],
       "offers": [{"@type": "Offer", "price": "60000", "priceCurrency": "CLP", "name": "En tu computador"}] + ([{"@type": "Offer", "price": "35000", "priceCurrency": "CLP", "name": "En tu celular"}] if p['movil'] else []),
       "provider": {"@type": "LocalBusiness", "name": "Freenorte", "telephone": "+56949424720", "url": SITE + "/",
                    "address": {"@type": "PostalAddress", "addressLocality": "Alto Hospicio", "addressRegion": "Tarapacá", "addressCountry": "CL"},
                    "areaServed": ["Iquique", "Alto Hospicio", "Pozo Almonte", "Arica"]}},
      {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in p['faq']]},
      {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "Freenorte", "item": SITE + "/"},
        {"@type": "ListItem", "position": 2, "name": f"Sistema para {p['rubro']}", "item": url}]},
    ]
    chips = ''.join(f'<span><i data-lucide="{i}"></i> {e(t)}</span>' for i, t in p['chips'])
    bi, bt, bd, rows, tot = p['big']
    ex = ''.join(f'<div><span>{e(a)}</span><span>{e(b)}</span></div>' for a, b in rows) + f'<div class="t"><span>{tot[0]}</span><span>{tot[1]}</span></div>'
    feats = ''.join(f'<div class="rf rv" style="--d:{k+1}"><span class="rf__ic"><i data-lucide="{i}"></i></span><h3>{e(t)}</h3><p>{e(d)}</p></div>' for k, (i, t, d) in enumerate(p['feats']))
    before = ''.join(f'<li><i data-lucide="x-circle"></i><span>{e(x)}</span></li>' for x in p['before'])
    after = ''.join(f'<li><i data-lucide="check-circle-2"></i><span>{e(x)}</span></li>' for x in p['after'])
    faq = ''.join(f'<div class="qa__i" data-open="{"true" if k == 0 else "false"}"><button type="button" class="qa__q" aria-expanded="{"true" if k == 0 else "false"}" aria-controls="qa{k}"><span>{e(q)}</span><span class="pm" aria-hidden="true"></span></button><div class="qa__a" id="qa{k}" role="region"><div><p>{e(a)}</p></div></div></div>' for k, (q, a) in enumerate(p['faq']))
    vid = p['video']
    tix = [('smartphone', 'En tu celular', 'Android o iPhone, mismo precio.', '$35.000', wa(f"Hola Freenorte, quiero {p['sys']} en el celular para mi {p['rubro1']}."), False)] if p['movil'] else []
    tix += [('laptop', 'En tu computador', 'Sistema completo en PC' + (' + acceso móvil incluido.' if p['movil'] else ', compatible con pistola e impresora.'), '$60.000', wa(f"Hola Freenorte, quiero {p['sys']} en el computador para mi {p['rubro1']}."), True),
            ('users', 'Computador con 2 usuarios', 'Administrador y vendedor con permisos separados.', '$100.000', wa(f"Hola Freenorte, quiero {p['sys']} con 2 usuarios para mi {p['rubro1']}."), False)]
    cards = ''
    for ic, t, d, pr, link, rec in tix:
        cards += f'''<article class="tk{' tk--rec' if rec else ''} rv"><div class="tk__in">
          <div class="tk__h">{'<span class="rec"><i data-lucide="star"></i> Recomendado</span>' if rec else '<span>PAGO ÚNICO</span>'}<i data-lucide="{ic}"></i></div>
          <h3>{e(t)}</h3><p class="tk__d">{e(d)}</p>
          <div class="tk__p"><strong>{pr}</strong></div><p class="tk__note">Pago único · el sistema queda tuyo</p>
          <div class="tk__cut"></div>
          <ul class="tk__l"><li><i data-lucide="check"></i>Instalación y capacitación</li><li><i data-lucide="check"></i>Manual PDF y videos tutoriales</li><li><i data-lucide="check"></i>Asesoría por WhatsApp</li></ul>
          <a class="btn {'btn--cu' if rec else 'btn--line'} btn--full" href="{link}" target="_blank" rel="noopener">Cotizar este plan</a>
        </div></article>'''
    other = ''.join(f'<a href="../{o["slug"]}/"><i data-lucide="arrow-right"></i> Sistema para {e(o["rubro"])}</a>' for o in others)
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
  <meta property="og:image" content="{SITE}/assets/videos/{vid}.jpg">
  <meta property="og:url" content="{url}">
  <meta property="og:locale" content="es_CL">
  <meta name="theme-color" content="#0A0F1F">
  <link rel="icon" href="../assets/img/logo/favicon.svg" type="image/svg+xml">
  <link rel="preload" href="../assets/fonts/bricolage-grotesque-latin-800-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="../assets/css/norte.css?v=2">
  <script type="application/ld+json">{json.dumps(jsonld, ensure_ascii=False)}</script>
</head>
<body>
<header class="nav" id="nav">
  <div class="wrap nav__in">
    <a class="brand" href="../" aria-label="Freenorte, ir al inicio">{STAR}<span>FREE<b>NORTE</b></span></a>
    <nav class="nav__links" aria-label="Principal">
      <a href="../#rubros">Todos los rubros</a><a href="#funciones">Funciones</a><a href="#precios">Precios</a><a href="#preguntas">Preguntas</a>
    </nav>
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
      </div>
      <figure class="rb-vid" style="margin:0">
        <img class="bg" src="../assets/videos/{vid}.jpg" alt="">
        <video muted loop playsinline autoplay preload="metadata" poster="../assets/videos/{vid}.jpg" aria-label="Video de {e(p['sys'])}"><source src="../assets/videos/{vid}.mp4" type="video/mp4"></video>
        <figcaption><i data-lucide="play-circle"></i> {e(p['caption'])}</figcaption>
      </figure>
    </div>
    <div class="dunes" aria-hidden="true"><svg viewBox="0 0 1440 180" preserveAspectRatio="none"><path d="M0 120 C 180 60, 300 40, 470 70 S 760 130, 900 80 S 1180 20, 1440 70 L1440 180 L0 180Z" fill="#141C3A"/><path d="M0 140 C 220 100, 420 110, 620 128 S 980 150, 1160 118 S 1360 100, 1440 112 L1440 180 L0 180Z" fill="#2B2A45"/><path d="M0 160 C 260 138, 520 150, 760 156 S 1180 142, 1440 150 L1440 180 L0 180Z" fill="#F3ECE0"/></svg></div>
  </section>

  <section class="sec" style="padding-top:56px">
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
      <div class="head rv"><span class="eyebrow">Funciones para {e(p['rubro'])}</span><h2 class="h2">Hecho para cómo trabaja una {e(p['rubro1'])}</h2>
        <p class="lede">Además trae todo lo de cualquier sistema Freenorte: funciona sin internet, caja con arqueo, usuarios y permisos, impresión y envío por WhatsApp, y respaldos.</p></div>
      <div class="rb-feats">
        <div class="rf rf--big rv"><span class="rf__ic"><i data-lucide="{bi}"></i></span><h3>{e(bt)}</h3><p>{e(bd)}</p><div class="rf__ex" aria-label="Ejemplo de venta">{ex}</div></div>
        {feats}
      </div>
    </div>
  </section>

  <section class="sec" id="precios">
    <div class="wrap">
      <div class="head rv"><span class="eyebrow">Precios en CLP · pago único</span><h2 class="h2">¿Cuánto cuesta {e(p['sys'])}?</h2>
        <p class="lede">Todos incluyen instalación, capacitación, manual PDF, videos tutoriales y asesoría por WhatsApp. <em>(La carga de productos se cotiza aparte).</em></p></div>
      <div class="tix">{cards}</div>
      <div class="more2 rv" style="margin-top:28px">
        <div class="box"><div class="pays"><b style="font:700 15px var(--f-body)">Medios de pago:</b><span>Mercado Pago (cuotas)</span><span>Débito</span><span>Transferencia</span><span>Efectivo</span></div></div>
        <div class="box"><div class="cov" style="margin-top:0"><i data-lucide="map-pin"></i><span><strong>Funcionando en un día:</strong> presencial en Iquique, Alto Hospicio, Pozo Almonte y Arica, y a distancia en todo Chile.</span></div></div>
      </div>
    </div>
  </section>

  <section class="sec how" id="preguntas">
    <div class="wrap faqw">
      <div class="head rv"><span class="eyebrow">Preguntas de {e(p['rubro'])}</span><h2 class="h2">Lo que más nos preguntan</h2>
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
      <div style="margin-top:44px"><span class="eyebrow">Otros rubros</span><div class="rb-other">{other}<a href="../#rubros"><i data-lucide="layout-grid"></i> Todos los rubros</a></div></div>
    </div>
  </section>
</main>

<footer class="ft">
  <canvas class="sky" aria-hidden="true"></canvas>
  <div class="wrap">
    <div class="ft__bot" style="border-top:0;padding-top:0">
      <span>© 2026 Freenorte · Sistemas de venta para negocios del norte de Chile · <a href="../" style="text-decoration:underline">Inicio</a></span>
      <span>+56 9 4942 4720 · contacto.freenorte@gmail.com · Alto Hospicio · Iquique · Pozo Almonte · Arica</span>
    </div>
  </div>
</footer>

<a class="waf hide" id="waf" href="{wamsg}" target="_blank" rel="noopener" aria-label="Escribir por WhatsApp">{WA_SVG}</a>

<script src="../assets/vendor/lucide.min.js"></script>
<script src="../assets/js/rubro.js?v=1"></script>
</body>
</html>
'''

for p in PAGES:
    others = [o for o in PAGES if o is not p]
    d = os.path.join(ROOT, p['slug']); os.makedirs(d, exist_ok=True)
    open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(page(p, others))
    print('ok', p['slug'])

# sitemap + robots
urls = [SITE + '/'] + [f"{SITE}/{p['slug']}/" for p in PAGES]
sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>{u}</loc><lastmod>2026-12-24</lastmod></url>\n' for u in urls) + '</urlset>\n'
open(os.path.join(ROOT, 'sitemap.xml'), 'w').write(sm)
open(os.path.join(ROOT, 'robots.txt'), 'w').write(f'User-agent: *\nAllow: /\n\nSitemap: {SITE}/sitemap.xml\n')
print('sitemap ok')
