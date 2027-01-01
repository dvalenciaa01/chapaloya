/* Recorrido por la placa.
   - La cámara fue animada en Blender: cuadros/000.webp … 200.webp.
   - El scroll decide qué cuadro se ve.
   - Los pulsos de luz se dibujan en vivo: ruta.js trae las pistas en 3D, la
     cámara de cada cuadro y qué puntos quedan tapados por un componente. */
{
  const R = window.RUTA, ANCHO = 1600, ALTO = 900, LENTE = 50 / 36;
  const lienzo = document.getElementById('placa'), g = lienzo.getContext('2d', { alpha: false });
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  const secciones = [...document.querySelectorAll('[data-parada]')];
  const enlaces = [...document.querySelectorAll('nav a')];
  const pasos = [...document.querySelectorAll('.pasos li')];
  const limitar = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---- Cuadros: primero las paradas, luego de lo grueso a lo fino ---- */
  const archivos = new Array(R.frames).fill(null), mapas = new Map();
  const orden = [...new Set([0, ...R.stops, ...[16, 8, 4, 2, 1].flatMap(p => Array.from({ length: Math.ceil(R.frames / p) }, (_, i) => i * p))])];
  let siguiente = 0;
  function cargar() {
    if (siguiente >= orden.length) return;
    const i = orden[siguiente++], im = new Image();
    im.onload = () => { archivos[i] = im; sucio = true; cargar(); };
    im.onerror = cargar;
    im.src = `cuadros/${String(i).padStart(3, '0')}.webp`;
  }
  function cercano(f) {
    for (let d = 0; d < R.frames; d++) {
      if (archivos[f - d]) return f - d;
      if (archivos[f + d]) return f + d;
    }
    return -1;
  }
  // Se decodifican por adelantado solo los cuadros vecinos, para no llenar la memoria
  function preparar(f) {
    for (let d = 0; d <= 8; d++) for (const i of [f + d, f - d]) {
      if (!archivos[i] || mapas.has(i)) continue;
      mapas.set(i, null);
      createImageBitmap(archivos[i]).then(b => { mapas.has(i) ? mapas.set(i, b) : b.close(); }, () => mapas.delete(i));
    }
    for (const [i, b] of mapas) if (Math.abs(i - f) > 14) { b?.close(); mapas.delete(i); }
  }

  /* ---- Scroll → cuadro ---- */
  let tramos = [];
  function medir() {
    const alto = innerHeight, y0 = scrollY;
    tramos = secciones.map(s => {
      const r = s.getBoundingClientRect(), y = r.top + y0;
      const a = R.stops[+s.dataset.parada], b = R.stops[+(s.dataset.hasta ?? s.dataset.parada)];
      return { y, fin: Math.max(y, y + r.height - alto), a, b };
    });
    const dpr = Math.min(devicePixelRatio || 1, 2);
    lienzo.width = lienzo.clientWidth * dpr; lienzo.height = lienzo.clientHeight * dpr;
    sucio = true;
  }
  function cuadroPara(y) {
    for (let i = 0; i < tramos.length; i++) {
      const t = tramos[i], n = tramos[i + 1];
      if (y <= t.fin || !n) return t.a + (t.b - t.a) * (t.fin > t.y ? limitar((y - t.y) / (t.fin - t.y), 0, 1) : 0);
      if (y < n.y) return t.b + (n.a - t.b) * (y - t.fin) / (n.y - t.fin);
    }
  }

  /* ---- Encuadre: horizontal cubre todo; vertical muestra la pieza arriba ---- */
  function encuadre(f) {
    const w = lienzo.width, h = lienzo.height;
    if (w > h) {
      const e = Math.max(w / ANCHO, h / ALTO);
      return { e, x: (w - ANCHO * e) * limitar(R.foco[f] / ANCHO, 0, 1), y: (h - ALTO * e) / 2 };
    }
    const e = Math.max(w / 1060, h * .4 / ALTO);
    return { e, x: limitar(w / 2 - R.foco[f] * e, w - ANCHO * e, 0), y: h * .085 };
  }

  /* ---- Pulsos de luz ---- */
  const bits = Uint8Array.from(atob(R.vis), c => c.charCodeAt(0));
  const total = R.paths.reduce((s, p) => s + p.length, 0);
  let base = 0;
  const pistas = R.paths.map((p, i) => {
    let largo = 0;
    const acumulado = p.map((q, j) => (largo += j ? Math.hypot(q[0] - p[j - 1][0], q[1] - p[j - 1][1]) : 0));
    const o = { p, base, largo, acumulado, fase: (i * .618) % 1, activa: i % 5 !== 3 };
    base += p.length;
    return o;
  });
  const brillo = document.createElement('canvas');
  brillo.width = brillo.height = 64;
  { const c = brillo.getContext('2d'), d = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    d.addColorStop(0, 'rgb(250 255 214)'); d.addColorStop(.18, 'rgb(216 255 90 / .95)'); d.addColorStop(.42, 'rgb(190 255 70 / .3)'); d.addColorStop(1, 'rgb(160 255 60 / 0)');
    c.fillStyle = d; c.fillRect(0, 0, 64, 64); }
  function pulsos(f, t, v) {
    const c = R.cams[f], cola = 7;
    g.globalCompositeOperation = 'lighter';
    for (const k of pistas) {
      if (!k.activa) continue;
      const ciclo = k.largo + 5, cabeza = (t * 3.4 + k.fase * ciclo) % ciclo;
      for (let q = 0; q < cola; q++) {
        const d = cabeza - q * .13;
        if (d < 0 || d > k.largo) continue;
        let j = 1; while (j < k.p.length - 1 && k.acumulado[j] < d) j++;
        const a = k.p[j - 1], b = k.p[j], tramo = k.acumulado[j] - k.acumulado[j - 1] || 1, u = limitar((d - k.acumulado[j - 1]) / tramo, 0, 1);
        const n = f * total + k.base + (u < .5 ? j - 1 : j);
        if (!(bits[n >> 3] >> (n & 7) & 1)) continue;
        const x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, z = a[2];
        const cx = c[0] * x + c[1] * y + c[2] * z + c[3], cy = c[4] * x + c[5] * y + c[6] * z + c[7], cz = -(c[8] * x + c[9] * y + c[10] * z + c[11]);
        if (cz <= .1) continue;
        const px = (.5 + cx / cz * LENTE) * ANCHO, py = ALTO / 2 - cy / cz * LENTE * ANCHO;
        const r = .21 * (1 - q * .1) / cz * LENTE * ANCHO * v.e;
        g.globalAlpha = 1 - q / cola;
        g.drawImage(brillo, v.x + px * v.e - r, v.y + py * v.e - r, r * 2, r * 2);
      }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }

  /* ---- Bucle ---- */
  let actual = 0, sucio = true, ultimo = -1, antes = 0, seccion = null;
  function interfaz(f) {
    const y = scrollY + innerHeight * .5;
    let id = '';
    for (let i = 0; i < secciones.length; i++) if (tramos[i].y <= y && secciones[i].id) id = secciones[i].id;
    if (id !== seccion) {
      seccion = id;
      for (const a of enlaces) {
        const es = a.hash === '#' + id;
        es ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
        if (es) a.parentElement.scrollLeft = a.offsetLeft - a.parentElement.clientWidth / 2 + a.offsetWidth / 2;
      }
    }
    const ini = R.stops[7];
    pasos.forEach((p, i) => p.classList.toggle('listo', f >= ini + i * 4 + 1));
  }
  function dibujar(ahora) {
    requestAnimationFrame(dibujar);
    if (document.hidden || !tramos.length) return;
    const dt = Math.min(.1, (ahora - antes) / 1000); antes = ahora;
    let meta = cuadroPara(scrollY);
    if (quieto.matches) meta = R.stops.reduce((a, b) => Math.abs(b - meta) < Math.abs(a - meta) ? b : a);
    actual = quieto.matches ? meta : actual + (meta - actual) * (1 - Math.exp(-dt * 9));
    if (Math.abs(meta - actual) < .05) actual = meta;
    const f = cercano(limitar(Math.round(actual), 0, R.frames - 1));
    if (f < 0) return;
    if (f !== ultimo) { ultimo = f; sucio = true; preparar(f); }
    interfaz(actual);
    if (quieto.matches && !sucio) return;
    const v = encuadre(f), im = mapas.get(f) || archivos[f];
    g.fillStyle = '#07503d'; g.fillRect(0, 0, lienzo.width, lienzo.height);
    g.drawImage(im, v.x, v.y, ANCHO * v.e, ALTO * v.e);
    if (lienzo.width <= lienzo.height) {          // funde el borde superior de la imagen con la placa
      const d = g.createLinearGradient(0, v.y, 0, v.y + 90 * v.e);
      d.addColorStop(0, '#07503d'); d.addColorStop(1, 'rgb(7 80 61 / 0)'); g.fillStyle = d; g.fillRect(0, v.y, lienzo.width, 90 * v.e);
    }
    if (!quieto.matches) pulsos(f, ahora / 1000, v);
    sucio = false;
  }

  /* ---- Visor de capturas ---- */
  const visor = document.getElementById('visor'), grande = visor.querySelector('img');
  for (const b of document.querySelectorAll('.captura')) b.addEventListener('click', () => {
    grande.src = b.dataset.grande; grande.alt = b.querySelector('img').alt; visor.showModal();
  });
  document.getElementById('cerrar').addEventListener('click', () => visor.close());
  visor.addEventListener('click', e => { if (e.target === visor) visor.close(); });

  addEventListener('resize', medir);
  new ResizeObserver(medir).observe(document.querySelector('main'));
  medir(); actual = cuadroPara(scrollY) || 0;
  for (let i = 0; i < 6; i++) cargar();
  requestAnimationFrame(dibujar);
}
