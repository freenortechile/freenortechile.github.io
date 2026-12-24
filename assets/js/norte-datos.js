/* =========================================================
   FREENORTE · Datos del sitio (v2) (sistemas, preguntas, videos)
   Edita aquí precios, rubros o preguntas sin tocar el diseño.
   ========================================================= */
'use strict';

window.SYSTEMS = [
      { id: 'ventafacil', name: 'VentaFácil', cat: 'Comercio', icon: 'store', desc: 'Bazares, minimarkets y almacenes. Vende rápido con cámara o pistola y controla tu caja diaria.', tags: ['Cámara/USB', 'Stock automático', 'Caja diaria'], price: null, ml: null },
      { id: 'gestionapos', name: 'GESTIONA POS', cat: 'Comercio', icon: 'shirt', desc: 'Tiendas de ropa, calzado y accesorios con control por tallas y colores y respaldo en la nube.', tags: ['Tallas y colores', 'Nube', 'Caso Tienda Glam'], price: null, ml: null },
      { id: 'sportnorte', name: 'SportNorte', cat: 'Comercio', icon: 'footprints', desc: 'Especializado para tiendas de zapatillas y ropa deportiva con stock detallado.', tags: ['Zapatillas', 'Ropa deportiva', 'App móvil'], price: '$35.000', ml: 'https://articulo.mercadolibre.cl/MLC-4647162654' },
      { id: 'marknorte', name: 'MarkNorte', cat: 'Comercio', icon: 'shopping-bag', desc: 'Bazares, minimarkets, librerías y ferreterías. Rápido, liviano y fácil de aprender.', tags: ['Demo en vivo', 'Offline', 'App móvil'], price: '$25.000', ml: 'https://articulo.mercadolibre.cl/MLC-2390826405' },
      { id: 'ferrepos', name: 'FerrePOS', cat: 'Comercio', icon: 'hammer', desc: 'Para ferreterías: cotizaciones que pasan a venta, fiado a clientes con límite y abonos, precio mayorista y venta por metro, kilo o litro.', tags: ['Cotizaciones', 'Fiado', 'Metro/kilo/litro'], price: null, ml: null },
      { id: 'botipos', name: 'BotiPOS', cat: 'Comercio', icon: 'wine', desc: 'Diseñado para botillerías con venta por pack, confirmación de mayoría de edad y retornables.', tags: ['Pack', 'Mayoría de edad', 'Retornables'], price: null, ml: null },
      { id: 'perfumeria', name: 'POS Perfumería', cat: 'Comercio', icon: 'sparkles', desc: 'Perfumerías y tiendas de fragancias con gestión de decants y temas noche/oro o blanco/rosa.', tags: ['Decants', 'Temas visuales', 'Stock'], price: null, ml: null },
      { id: 'joyapos', name: 'JoyaPOS', cat: 'Comercio', icon: 'gem', desc: 'Joyerías y compra de oro: precios por metal, reparaciones y control exacto de piezas.', tags: ['Oro/Plata', 'Compra de oro', 'App móvil'], price: '$55.000', ml: 'https://articulo.mercadolibre.cl/MLC-2391218477' },
      { id: 'tecnopos', name: 'TecnoPOS', cat: 'Comercio', icon: 'smartphone', desc: 'Electrónica y repuestos de celulares con servicio técnico y seguimiento por IMEI.', tags: ['Servicio técnico', 'IMEI', 'Repuestos'], price: '$55.000', ml: 'https://articulo.mercadolibre.cl/MLC-4646338532' },
      { id: 'verdunorte', name: 'VerduNorte', cat: 'Comercio', icon: 'leaf', desc: 'Verdulerías y fruterías con cobro rápido por kilo o monto y stock controlado en kilos.', tags: ['Por kilo', 'Por monto', 'Stock kilos'], price: null, ml: null },
      { id: 'farmanorte', name: 'FarmaNorte', cat: 'Salud', icon: 'pill', desc: 'Farmacias y droguerías con control de lotes, vencimientos y recetas.', tags: ['Lotes', 'Vencimientos', 'Recetas'], price: '$55.000', ml: 'https://articulo.mercadolibre.cl/MLC-2391706501' },
      { id: 'visionpos', name: 'VisiónPOS', cat: 'Salud', icon: 'glasses', desc: 'Ópticas: órdenes con receta óptica y avisos de retiro directo por WhatsApp.', tags: ['Recetas', 'Órdenes', 'Aviso WhatsApp'], price: '$55.000', ml: 'https://articulo.mercadolibre.cl/MLC-2391701833' },
      { id: 'dentalnorte', name: 'DentalNorte', cat: 'Salud', icon: 'stethoscope', desc: 'Clínicas dentales con gestión de citas, odontograma y presupuestos.', tags: ['Citas', 'Odontograma', 'Presupuestos'], price: null, ml: null },
      { id: 'tallerpro', name: 'TallerPro', cat: 'Servicios', icon: 'wrench', desc: 'Talleres mecánicos: órdenes de trabajo, historial y aviso automático de mantención.', tags: ['Órdenes', 'Mantención', 'PC + móvil'], price: '$55.000', ml: 'https://articulo.mercadolibre.cl/MLC-4646514268' },
      { id: 'bellezapro', name: 'BellezaPro', cat: 'Servicios', icon: 'scissors', desc: 'Peluquerías, uñas, estética y barberías con agenda con seña e historial de clientes.', tags: ['Agenda con seña', 'Historial', 'Caja'], price: '$55.000', ml: 'https://articulo.mercadolibre.cl/MLC-2391568841' },
      { id: 'gymnorte', name: 'GymNorte', cat: 'Servicios', icon: 'dumbbell', desc: 'Gimnasios: gestión de socios, membresías, control de acceso y casilleros.', tags: ['Socios', 'Membresías', 'Acceso'], price: null, ml: null },
      { id: 'bodegapro', name: 'BodegaPro', cat: 'Industria', icon: 'warehouse', desc: 'Bodegas mayoristas y distribuidoras con inventario, compras y cuentas por cobrar.', tags: ['Inventario', 'Compras', 'Por cobrar'], price: null, ml: null },
      { id: 'faenapro', name: 'FaenaPro', cat: 'Industria', icon: 'hard-hat', desc: 'Minería y contratistas: control de producción, equipos, combustible y seguridad.', tags: ['Producción', 'Equipos', 'Combustible'], price: null, ml: null },
      { id: 'restauranpos', name: 'RestauranPOS', cat: 'Servicios', icon: 'utensils', desc: 'Restaurantes y locales de comida: comandas por mesa, cocina y caja en un solo sistema.', tags: ['Mesas', 'Comandas', 'Cocina'], price: null, ml: null }
    ];

window.FAQS = [
      { q: '¿Puedo probar el sistema antes de comprarlo?', a: 'Sí. Te mostramos una demostración en vivo o en video para que veas exactamente cómo funciona en tu rubro antes de decidir.' },
      { q: '¿Qué equipos necesito para usar Freenorte?', a: 'Funciona en cualquier computador, tablet o celular que ya tengas (Android o iPhone como app). No necesitas comprar equipos costosos.' },
      { q: '¿Funciona sin internet?', a: 'Sí. Puedes seguir vendiendo, escaneando y controlando tu stock aunque se corte el internet en tu local.' },
      { q: '¿Puedo usar una pistola lectora de códigos de barras?', a: 'Sí, es compatible con pistolas lectoras por USB y también puedes escanear directamente con la cámara de tu celular.' },
      { q: '¿Sirve para varios equipos o sucursales?', a: 'Sí. Tenemos planes con múltiples usuarios (administrador y vendedor) y soluciones a medida para más equipos o sucursales.' },
      { q: '¿Emite boleta electrónica del SII?', a: 'El sistema emite comprobantes internos de venta (impresos o por WhatsApp), los cuales no reemplazan la boleta electrónica del SII. Además te asesoramos para conectarte si lo necesitas.' },
      { q: '¿Puedo pagar mes a mes en vez de un solo pago?', a: 'Sí. Con el plan mensual pagas $20.000 de entrada y $9.990 al mes, con nube, soporte y actualizaciones incluidas. No hay permanencia mínima: si dejas de pagar, el sistema sigue funcionando en tu equipo y tus datos siguen siendo tuyos.' },
      { q: '¿Cómo puedo pagar? ¿Hay cuotas?', a: 'Aceptamos crédito en cuotas mediante Mercado Pago, débito, transferencia bancaria y efectivo al momento de la visita.' },
      { q: '¿Cuánto demora la instalación?', a: 'En un día queda funcionando e instalado en tu negocio, junto con la capacitación y manual PDF.' },
      { q: '¿Mis datos están seguros y respaldados?', a: 'Sí. Los datos quedan bajo tu control y puedes realizar respaldos periódicos (o sumar el plan opcional de soporte y respaldo de $5.000/mes).' },
      { q: '¿Se puede personalizar según mi rubro?', a: 'Claro. Partimos de uno de nuestros 19 sistemas especializados y también desarrollamos funciones a la medida si tu operación lo requiere.' },
      { q: '¿Las cuentas de Mercado Libre y redes sociales quedan a mi nombre?', a: 'Sí, siempre son de tu propiedad. Nosotros las gestionamos y te ayudamos a hacerlas crecer con total transparencia.' }
    ];

// Color y subtítulo de cada sistema
window.SYS_THEMES = {
  ventafacil: { accent: '#16a34a', sub: 'Bazares, minimarkets y almacenes' },
  gestionapos: { accent: '#c99732', sub: 'Ropa, calzado y accesorios' },
  sportnorte: { accent: '#7c3aed', sub: 'Zapatillas y ropa deportiva' },
  marknorte: { accent: '#2563eb', sub: 'Bazares, librerías y ferreterías' },
  ferrepos: { accent: '#d97706', sub: 'Ferreterías' },
  botipos: { accent: '#9333ea', sub: 'Botillerías' },
  perfumeria: { accent: '#ca8a04', sub: 'Perfumerías y fragancias' },
  joyapos: { accent: '#eab308', sub: 'Joyerías y compra de oro' },
  tecnopos: { accent: '#0284c7', sub: 'Electrónica y servicio técnico' },
  verdunorte: { accent: '#16a34a', sub: 'Verdulerías y fruterías' },
  farmanorte: { accent: '#059669', sub: 'Farmacias y droguerías' },
  visionpos: { accent: '#0ea5e9', sub: 'Ópticas' },
  dentalnorte: { accent: '#0891b2', sub: 'Clínicas dentales' },
  tallerpro: { accent: '#ea580c', sub: 'Talleres mecánicos' },
  bellezapro: { accent: '#e11d48', sub: 'Peluquerías, uñas y barberías' },
  gymnorte: { accent: '#f97316', sub: 'Gimnasios' },
  bodegapro: { accent: '#4f46e5', sub: 'Bodegas mayoristas' },
  faenapro: { accent: '#d97706', sub: 'Minería y contratistas' }
};

// Dónde funciona cada sistema: pc = instalador Windows, movil = app Android y iPhone
window.SYS_PC = ['ventafacil','gestionapos','sportnorte','ferrepos','perfumeria','joyapos','tecnopos','verdunorte','farmanorte','visionpos','dentalnorte','tallerpro','bellezapro','gymnorte','faenapro','restauranpos'];
window.SYS_MOVIL = ['ventafacil','sportnorte','ferrepos','perfumeria','joyapos','tecnopos','farmanorte','visionpos','tallerpro','bellezapro','faenapro'];
window.PRECIO_MOVIL = '$35.000';

// Video de cada sistema: [archivo en assets/videos, es vertical]
window.SYS_VIDEOS = {
      ventafacil: ['vid-ventafacil-celular', true], gestionapos: ['gestiona', false], sportnorte: ['sportpos', true],
      marknorte: ['articulos', false], ferrepos: ['ferrepos', true], botipos: ['botipos', true],
      perfumeria: ['perfumeria', false], joyapos: ['joya', true], tecnopos: ['tecno', true],
      farmanorte: ['farmacia', false], visionpos: ['optica', false], dentalnorte: ['dentalnorte', true],
      tallerpro: ['taller', true], bellezapro: ['belleza', true], gymnorte: ['gymnorte', true],
      bodegapro: ['bodega', true], faenapro: ['mineria', false], restauranpos: ['restauranpos', false]
    };
