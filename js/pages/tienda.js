/* ==========================================================================
   Tienda pública (tienda.html)
   --------------------------------------------------------------------------
   Lee el catálogo con tienda_catalogo y crea pedidos con tienda_crear_pedido
   (migración 33). Los importes que se ven aquí son informativos: el precio,
   el envío y el stock definitivos los decide la base de datos.
   ========================================================================== */
(() => {
  const cfg = window.RESERVALOPE_CONFIG || {};
  const CART = 'CHAPALOYA_CARRITO';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const soles = (n) => 'S/ ' + Number(n).toFixed(2).replace(/\.00$/, '');
  const ZONAS = { TRUJILLO: 'Trujillo', LIMA: 'Lima', PROVINCIA: 'Otra ciudad' };

  let T = null;             // catálogo
  let cart = {};            // { [producto_id]: cantidad }
  let datos = { zona: 'TRUJILLO', pago: 'CONTRAENTREGA', detalle: {} };   // lo escrito en el formulario
  let pedidoId = null;      // se conserva al reintentar para no duplicar el pedido

  try { cart = JSON.parse(localStorage.getItem(CART) || '{}') || {}; } catch (e) { cart = {}; }
  const guardar = () => { try { localStorage.setItem(CART, JSON.stringify(cart)); } catch (e) { /* sin almacenamiento */ } };

  async function rpc(fn, body) {
    const r = await fetch(cfg.supabaseUrl + '/rest/v1/rpc/' + fn, {
      method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cfg.supabaseKey }, body: JSON.stringify(body || {})
    });
    const d = await r.json().catch(() => null);
    if (!r.ok) {
      const e = new Error((d && d.message) || '');
      e.rechazo = !!d && (d.code === '22023' || d.code === 'P0001');   // mensajes escritos para el cliente
      throw e;
    }
    return d;
  }

  const prod = (id) => T.productos.find((p) => p.id === id);
  const maximo = (p) => Math.min(99, p.stock == null ? 99 : p.stock);
  const agotado = (p) => maximo(p) < 1;
  const lineas = () => Object.keys(cart).map((id) => ({ p: prod(id), n: cart[id] }));
  const subtotal = () => lineas().reduce((s, l) => s + l.p.precio * l.n, 0);
  const tarifa = (z) => T['envio_' + z.toLowerCase()];
  const envio = (z) => (T.envio_gratis_desde != null && subtotal() >= T.envio_gratis_desde ? 0 : tarifa(z));
  const imagen = (p) => (p.image_url ? `<img src="${esc(p.image_url)}" alt="${esc(p.nombre)}" loading="lazy">` : TiendaArte.svg(p.arte));
  const boton = (p) => `<button type="button" class="btn btn-sol" data-add="${esc(p.id)}" ${agotado(p) ? 'disabled' : ''}>${agotado(p) ? 'Agotado' : 'Agregar al carrito'}</button>`;
  const quedan = (p) => (p.stock != null && p.stock > 0 && p.stock <= 5 ? `<p class="quedan">Quedan ${p.stock}</p>` : '');

  function limpiarCarrito() {
    Object.keys(cart).forEach((id) => {
      const p = prod(id), n = Math.min(Math.floor(Number(cart[id])) || 0, p ? maximo(p) : 0);
      if (n > 0) cart[id] = n; else delete cart[id];
    });
    guardar();
  }

  function contador() { $('carrito-n').textContent = Object.values(cart).reduce((a, b) => a + b, 0); }

  function pintar() {
    document.querySelectorAll('[data-nombre]').forEach((e) => { e.textContent = T.nombre; });
    document.title = T.nombre + ' · ' + T.titular;
    const [h, ...resto] = T.productos;
    if (!h) return aviso('Estamos preparando los productos', 'Vuelve a visitarnos en unos días.');
    const gira = !h.image_url && h.arte === 'ventilador';
    $('hero').innerHTML = `<div class="wrap hero-g">
      <div class="hero-t"><h1>${esc(T.titular)}</h1><p class="bajada">${esc(T.bajada)}</p>
        <div class="oferta"><div><h2>${esc(h.nombre)}</h2><p>${esc(h.resumen)}</p>${h.descripcion ? `<p class="desc">${esc(h.descripcion)}</p>` : ''}${quedan(h)}</div>
        <p class="precio">${soles(h.precio)}</p>${boton(h)}</div></div>
      <figure class="hero-i" data-vel="1"><div class="arte">${imagen(h)}</div>
        ${gira ? `<div class="vel" role="group" aria-label="Velocidad del ventilador del dibujo">${[0, 1, 2, 3].map((v) => `<button type="button" data-v="${v}" aria-pressed="${v === 1}">${v}</button>`).join('')}</div>` : ''}
        ${h.image_url ? '' : '<figcaption>Dibujo referencial</figcaption>'}</figure></div>`;
    $('grid').innerHTML = resto.map((p) => `<article class="prod"><div class="arte">${imagen(p)}</div>
      <div class="prod-t"><h3>${esc(p.nombre)}</h3><p>${esc(p.resumen)}</p>${p.descripcion ? `<details><summary>Ver detalle</summary><p>${esc(p.descripcion)}</p></details>` : ''}${quedan(p)}</div>
      <div class="prod-b"><p class="precio">${soles(p.precio)}</p>${boton(p)}</div></article>`).join('');
    $('catalogo').hidden = !resto.length;
    $('envios').innerHTML = `<table><caption>Costo de envío</caption><tbody>${Object.keys(ZONAS).map((z) => `<tr><th scope="row">${ZONAS[z]}</th><td>${Number(tarifa(z)) ? soles(tarifa(z)) : 'Gratis'}</td></tr>`).join('')}</tbody></table>
      ${T.envio_gratis_desde != null ? `<p>Envío gratis desde ${soles(T.envio_gratis_desde)}.</p>` : ''}`;
    $('pie-wa').innerHTML = `<a href="https://wa.me/51${esc(T.whatsapp)}" target="_blank" rel="noopener">Escríbenos por WhatsApp</a>`;
    $('pasos').hidden = $('abrir-carrito').hidden = false;
    contador();
  }

  function aviso(titulo, texto, reintentar) {
    $('hero').innerHTML = `<div class="wrap estado"><h1>${esc(titulo)}</h1><p>${esc(texto)}</p>${reintentar ? '<button type="button" class="btn btn-sol" id="reintentar">Reintentar</button>' : ''}</div>`;
    if (reintentar) $('reintentar').onclick = cargar;
  }

  /* ---------------- Carrito y pedido ---------------- */
  function leerForm() {
    const f = $('form-pedido');
    if (!f) return;
    const d = new FormData(f);
    ['nombre', 'celular', 'zona', 'direccion', 'pago'].forEach((k) => { if (d.get(k) != null) datos[k] = d.get(k); });
    f.querySelectorAll('[data-detalle]').forEach((i) => { datos.detalle[i.dataset.detalle] = i.value; });
  }

  function pintarPanel(error) {
    const ls = lineas();
    $('panel-t').textContent = 'Tu pedido';
    if (!ls.length) {
      $('panel-c').innerHTML = '<p>Tu carrito está vacío.</p>' + (error ? `<p class="error" role="alert">${esc(error)}</p>` : '');
      return;
    }
    if (datos.zona !== 'TRUJILLO') datos.pago = 'YAPE';
    const env = envio(datos.zona);
    const radio = (name, v, t) => `<label class="op"><input type="radio" name="${name}" value="${v}" ${datos[name] === v ? 'checked' : ''}><span>${t}</span></label>`;
    $('panel-c').innerHTML = `<ul class="lineas">${ls.map(({ p, n }) => `<li><div><strong>${esc(p.nombre)}</strong><span>${soles(p.precio * n)}</span></div>
        <div class="cant"><button type="button" data-menos="${esc(p.id)}" aria-label="Quitar uno: ${esc(p.nombre)}">−</button><span>${n}</span><button type="button" data-mas="${esc(p.id)}" aria-label="Agregar uno: ${esc(p.nombre)}" ${n >= maximo(p) ? 'disabled' : ''}>+</button></div></li>`).join('')}</ul>
      <form id="form-pedido" novalidate>
        ${ls.filter((l) => l.p.detalle).map(({ p }) => `<label>${esc(p.detalle)}<input data-detalle="${esc(p.id)}" maxlength="300" value="${esc(datos.detalle[p.id])}"></label>`).join('')}
        <fieldset><legend>¿A dónde lo enviamos?</legend>${Object.keys(ZONAS).map((z) => radio('zona', z, ZONAS[z])).join('')}</fieldset>
        <label>Nombre<input name="nombre" autocomplete="name" maxlength="80" value="${esc(datos.nombre)}"></label>
        <label>Celular<input name="celular" type="tel" inputmode="tel" autocomplete="tel" value="${esc(datos.celular)}"></label>
        <label>${datos.zona === 'TRUJILLO' ? 'Dirección y referencia' : 'Ciudad, dirección y referencia'}<input name="direccion" autocomplete="street-address" maxlength="200" value="${esc(datos.direccion)}"></label>
        <fieldset><legend>¿Cómo pagas?</legend>${datos.zona === 'TRUJILLO' ? radio('pago', 'CONTRAENTREGA', 'Al recibir') : ''}${radio('pago', 'YAPE', 'Yape o Plin')}</fieldset>
        <dl><div><dt>Productos</dt><dd>${soles(subtotal())}</dd></div><div><dt>Envío</dt><dd>${env ? soles(env) : 'Gratis'}</dd></div><div class="tot"><dt>Total</dt><dd>${soles(subtotal() + Number(env))}</dd></div></dl>
        <p class="error" role="alert" id="error">${esc(error)}</p>
        <button class="btn btn-sol" type="submit" id="enviar">Hacer pedido</button>
        <p class="nota">Usamos tus datos solo para coordinar y entregar este pedido.</p>
      </form>`;
  }

  async function enviar(ev) {
    ev.preventDefault();
    leerForm();
    const cel = String(datos.celular || '').replace(/\D/g, '').replace(/^51(?=9\d{8}$)/, '');
    const falta = (name, msg) => { $('error').textContent = msg; $('form-pedido').querySelector(name).focus(); };
    if (String(datos.nombre || '').trim().length < 2) return falta('[name=nombre]', 'Escribe tu nombre.');
    if (!/^9\d{8}$/.test(cel)) return falta('[name=celular]', 'Escribe un celular de 9 dígitos que empiece con 9.');
    if (String(datos.direccion || '').trim().length < 5) return falta('[name=direccion]', 'Escribe la dirección de entrega.');
    const ls = lineas();
    const sin = ls.find((l) => l.p.detalle && !String(datos.detalle[l.p.id] || '').trim());
    if (sin) return falta(`[data-detalle="${sin.p.id}"]`, 'Completa: ' + sin.p.detalle + '.');
    const b = $('enviar');
    b.disabled = true; b.textContent = 'Enviando…'; $('error').textContent = '';
    pedidoId = pedidoId || crypto.randomUUID();
    try {
      const r = await rpc('tienda_crear_pedido', {
        p_id: pedidoId, p_nombre: datos.nombre, p_celular: cel, p_zona: datos.zona, p_pago: datos.pago, p_direccion: datos.direccion,
        p_items: ls.map(({ p, n }) => ({ producto_id: p.id, cantidad: n, detalle: p.detalle ? datos.detalle[p.id] : '' }))
      });
      const texto = `Hola, hice el pedido N.° ${r.numero} en ${T.nombre} (${ls.map((l) => l.n + ' × ' + l.p.nombre).join(', ')}). Total: ${soles(r.total)}.`;
      cart = {}; guardar(); contador(); pedidoId = null;
      $('panel-t').textContent = 'Pedido recibido';
      $('panel-c').innerHTML = `<div class="listo" role="status"><p class="num">N.° ${esc(r.numero)}</p><p>Total: <strong>${soles(r.total)}</strong></p>
        <p>${datos.pago === 'YAPE' ? 'Escríbenos para enviarte el número de Yape o Plin y coordinar el envío.' : 'Pagas al recibir. Escríbenos para coordinar la hora de entrega.'}</p>
        <a class="btn btn-sol" href="https://wa.me/51${esc(T.whatsapp)}?text=${encodeURIComponent(texto)}" target="_blank" rel="noopener">Confirmar por WhatsApp</a></div>`;
      cargar(true);
    } catch (e) {
      if (e.rechazo) {                         // la base lo rechazó: el pedido no existe; puede haber cambiado stock o precio
        pedidoId = null;
        await cargar(true);
        if ($('panel').open && T) pintarPanel(e.message);
      } else {                                 // sin respuesta: se reintenta con el mismo id
        $('error').textContent = 'No pudimos confirmar el envío. Revisa tu conexión y vuelve a intentar; no se duplicará.';
        b.disabled = false; b.textContent = 'Reintentar';
      }
    }
  }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.add) {
      const p = prod(d.add);
      cart[d.add] = Math.min((cart[d.add] || 0) + 1, maximo(p));
      pedidoId = null; guardar(); contador(); pintarPanel(); $('panel').showModal();
    } else if (d.mas || d.menos) {
      leerForm();
      const id = d.mas || d.menos;
      cart[id] = Math.min(cart[id] + (d.mas ? 1 : -1), maximo(prod(id)));
      if (cart[id] < 1) delete cart[id];
      pedidoId = null; guardar(); contador(); pintarPanel();
      const f = $('panel-c').querySelector(`[data-${d.mas ? 'mas' : 'menos'}="${id}"]:not(:disabled)`) || $('cerrar');
      f.focus();
    } else if (d.v) {
      b.closest('.hero-i').dataset.vel = d.v;
      b.parentNode.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    }
  });
  document.addEventListener('change', (ev) => {
    if (ev.target.name !== 'zona') return;
    leerForm(); pintarPanel();
    $('form-pedido').querySelector('[name=zona]:checked').focus();
  });
  // Cambiar cualquier dato después de un intento fallido es un pedido distinto
  document.addEventListener('input', (ev) => { if (ev.target.closest('#form-pedido')) pedidoId = null; });
  document.addEventListener('submit', (ev) => { if (ev.target.id === 'form-pedido') enviar(ev); });
  $('abrir-carrito').onclick = () => { pintarPanel(); $('panel').showModal(); };
  $('cerrar').onclick = () => $('panel').close();
  $('panel').addEventListener('close', leerForm);

  async function cargar(silencioso) {
    try {
      const d = await rpc('tienda_catalogo');
      if (!d || !d.activa) {
        if ($('panel').open && silencioso !== true) $('panel').close();
        return aviso('Abrimos pronto', 'Estamos terminando de preparar la tienda. Vuelve a visitarnos en unos días.');
      }
      T = d;
      limpiarCarrito();
      pintar();
    } catch (e) {
      if (silencioso !== true) aviso('No pudimos cargar la tienda', 'Revisa tu conexión e inténtalo de nuevo.', true);
    }
  }
  cargar();
})();
