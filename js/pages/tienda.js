/* ==========================================================================
   Tienda pública (tienda.html)
   --------------------------------------------------------------------------
   Lee el catálogo con tienda_catalogo y crea pedidos con tienda_crear_pedido
   (migración 33). Los importes que se ven aquí son informativos: el precio,
   el envío y el stock definitivos los decide la base de datos.
   ========================================================================== */
(() => {
  const { esc, soles, rpc, wa, envios, marco, ZONAS } = Tienda;
  const CART = 'CHAPALOYA_CARRITO';
  const $ = (id) => document.getElementById(id);

  let T = null;             // catálogo
  let cart = {};            // { [producto_id]: cantidad }
  let datos = { zona: 'TRUJILLO', pago: 'CONTRAENTREGA', detalle: {} };   // lo escrito en el formulario
  let pedidoId = null;      // se conserva al reintentar para no duplicar el pedido

  try { cart = JSON.parse(localStorage.getItem(CART) || '{}') || {}; } catch (e) { cart = {}; }
  const guardar = () => { try { localStorage.setItem(CART, JSON.stringify(cart)); } catch (e) { /* sin almacenamiento */ } };

  const prod = (id) => T.productos.find((p) => p.id === id);
  const maximo = (p) => Math.min(99, p.stock == null ? 99 : p.stock);
  const agotado = (p) => maximo(p) < 1;
  const lineas = () => Object.keys(cart).map((id) => ({ p: prod(id), n: cart[id] }));
  const subtotal = () => lineas().reduce((s, l) => s + l.p.precio * l.n, 0);
  const tarifa = (z) => T['envio_' + z.toLowerCase()];
  const envio = (z) => (T.envio_gratis_desde != null && subtotal() >= T.envio_gratis_desde ? 0 : tarifa(z));
  const imagen = (p) => (p.fotos.length ? `<img src="${esc(p.fotos[0])}" alt="${esc(p.nombre)}" loading="lazy">` : TiendaArte.svg(p.arte));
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
    document.title = T.nombre + ' · ' + T.titular;
    const [h, ...resto] = T.productos;
    if (!h) return aviso('Estamos preparando los productos', 'Vuelve a visitarnos en unos días.');
    const gira = !h.fotos.length && h.arte === 'ventilador';
    $('hero').innerHTML = `<div class="wrap hero-g">
      <div class="hero-t"><h1>${esc(T.titular)}</h1><p class="bajada">${esc(T.bajada)}</p></div>
      <article class="oferta"><figure class="hero-i" data-vel="1"><button type="button" class="arte" data-ver="${esc(h.slug)}" aria-label="Ver detalle: ${esc(h.nombre)}">${imagen(h)}</button>
          ${gira ? `<div class="vel" role="group" aria-label="Velocidad del ventilador del dibujo">${[0, 1, 2, 3].map((v) => `<button type="button" data-v="${v}" aria-pressed="${v === 1}">${v}</button>`).join('')}</div>` : ''}
          ${h.fotos.length ? '' : '<figcaption>Dibujo referencial</figcaption>'}</figure>
        <div class="oferta-t"><h2>${esc(h.nombre)}</h2><p>${esc(h.resumen)}</p>${quedan(h)}<div class="prod-b"><p class="precio">${soles(h.precio)}</p>${boton(h)}</div><button type="button" class="lnk" data-ver="${esc(h.slug)}">Ver detalle y garantía</button></div></article></div>`;
    $('confia').innerHTML = `<div><h2>Pagas al recibir en Trujillo</h2><p>No adelantas dinero: pagas cuando el pedido llega a tu puerta.</p></div>
      <div><h2>Si llega fallado, respondemos</h2><p>Cambio, reparación o devolución de tu dinero. <a href="tienda-ayuda.html#cambios">Ver condiciones</a></p></div>
      <div><h2>Sabes a quién le compras</h2><p>${esc(T.razon_social)}${T.ruc ? ', RUC ' + esc(T.ruc) : ''}. <a href="tienda-ayuda.html#contacto">Ver datos de contacto</a></p></div>`;
    $('grid').innerHTML = resto.map((p) => `<article class="prod"><button type="button" class="arte" data-ver="${esc(p.slug)}" aria-label="Ver detalle: ${esc(p.nombre)}">${imagen(p)}</button>
      <div class="prod-t"><h3>${esc(p.nombre)}</h3><p>${esc(p.resumen)}</p>${quedan(p)}<button type="button" class="lnk" data-ver="${esc(p.slug)}" aria-label="Ver detalle: ${esc(p.nombre)}">Ver detalle</button></div>
      <div class="prod-b"><p class="precio">${soles(p.precio)}</p>${boton(p)}</div></article>`).join('');
    $('catalogo').hidden = !resto.length;
    $('pasos').innerHTML = ['<h3>Haces tu pedido</h3><p>Dejas tu celular y dirección. No pagas nada en la página.</p>', '<h3>Confirmamos por WhatsApp</h3><p>Coordinamos el día de entrega y resolvemos tus dudas.</p>',
      '<h3>Lo sigues hasta que llega</h3><p>Con tu número de pedido ves en qué estado está.</p>'].map((x) => `<li>${x}</li>`).join('');
    $('envios').innerHTML = envios(T);
    const P = [['¿Cómo pago?', 'En Trujillo, al recibir o por Yape o Plin. Para otras ciudades, por Yape o Plin antes del envío. No pedimos datos de tarjeta.'],
      ['¿Qué pasa si mi producto llega fallado?', 'Escríbenos con tu número de pedido y una foto. Puedes pedir la reparación, el cambio o la devolución de tu dinero, y el envío lo pagamos nosotros.'],
      T.dias_cambio ? ['¿Puedo cambiarlo si no me convence?', `Sí, dentro de ${T.dias_cambio} ${T.dias_cambio === 1 ? 'día' : 'días'} desde que lo recibes y sin uso. En ese caso el envío corre por tu cuenta.`] : null,
      ['¿Cómo sé que me escriben ustedes?', `Los pagos solo los coordinamos desde el ${T.whatsapp}. Nunca te pediremos claves ni códigos.`]].filter(Boolean);
    $('preguntas').innerHTML = P.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('') + `<p>¿Tienes otra duda? <a href="${wa(T)}" target="_blank" rel="noopener">Escríbenos por WhatsApp</a>.</p>`;
    $('resto').hidden = $('abrir-carrito').hidden = false;
    contador();
  }

  /* ---------------- Ficha: tienda.html#slug abre el producto (sirve para anuncios) ---------------- */
  function verFicha(slug) {
    const p = T && T.productos && T.productos.find((x) => x.slug === slug);
    if (!p) return;
    const car = p.caracteristicas.split('\n').map((l) => l.trim()).filter(Boolean);
    $('ficha-c').innerHTML = `<div class="ficha-g"><div><div class="arte" id="foto">${imagen(p)}</div>${p.fotos.length > 1 ? `<div class="minis">${p.fotos.map((f, i) => `<button type="button" data-foto="${esc(f)}" aria-label="Foto ${i + 1} de ${p.fotos.length}" aria-pressed="${!i}"><img src="${esc(f)}" alt=""></button>`).join('')}</div>` : ''}${p.fotos.length ? '' : '<p class="nota">Dibujo referencial</p>'}</div>
      <div class="ficha-t"><h2 id="ficha-t">${esc(p.nombre)}</h2><p class="precio">${soles(p.precio)}</p><p>${esc(p.resumen)}</p>${quedan(p)}${boton(p)}
        ${p.descripcion ? `<p class="desc">${esc(p.descripcion)}</p>` : ''}
        ${car.length ? `<h3>Características</h3><dl class="car">${car.map((l) => { const i = l.indexOf(':'); return i > 0 ? `<div><dt>${esc(l.slice(0, i))}</dt><dd>${esc(l.slice(i + 1).trim())}</dd></div>` : `<div class="una"><dd>${esc(l)}</dd></div>`; }).join('')}</dl>` : ''}
        <h3>Garantía</h3><p>${p.garantia ? esc(p.garantia) + '. ' : ''}Si llega fallado, puedes pedir cambio, reparación o devolución de tu dinero.</p>
        <h3>Envío</h3>${envios(T)}<p><a href="${wa(T, 'Hola, tengo una consulta sobre: ' + p.nombre)}" target="_blank" rel="noopener">Preguntar por este producto</a></p></div></div>`;
    if (!$('ficha').open) $('ficha').showModal();
    $('ficha').scrollTop = 0;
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
        <p class="nota">Le compras a ${esc(T.razon_social)}${T.ruc ? ', RUC ' + esc(T.ruc) : ''}. Usamos tus datos para entregar y atender este pedido. <a href="tienda-ayuda.html#privacidad" target="_blank">Cómo los cuidamos</a></p>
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
      $('panel-c').innerHTML = `<div class="listo" role="status"><p class="num">N.° ${esc(r.numero)}</p><p>Total: <strong>${soles(r.total)}</strong></p><p>Guarda este número: con él y tu celular puedes <a href="tienda-ayuda.html#pedido">seguir tu pedido</a>.</p>
        <p>${datos.pago === 'YAPE' ? 'Escríbenos para enviarte el número de Yape o Plin y coordinar el envío.' : 'Pagas al recibir. Escríbenos para coordinar la hora de entrega.'}</p>
        <a class="btn btn-sol" href="${wa(T, texto)}" target="_blank" rel="noopener">Confirmar por WhatsApp</a></div>`;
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
      pedidoId = null; guardar(); contador(); pintarPanel(); $('ficha').close(); $('panel').showModal();
    } else if (d.mas || d.menos) {
      leerForm();
      const id = d.mas || d.menos;
      cart[id] = Math.min(cart[id] + (d.mas ? 1 : -1), maximo(prod(id)));
      if (cart[id] < 1) delete cart[id];
      pedidoId = null; guardar(); contador(); pintarPanel();
      const f = $('panel-c').querySelector(`[data-${d.mas ? 'mas' : 'menos'}="${id}"]:not(:disabled)`) || $('panel').querySelector('[data-cerrar]');
      f.focus();
    } else if (d.ver) {
      if (location.hash === '#' + d.ver) verFicha(d.ver); else location.hash = d.ver;
    } else if (d.foto) {
      $('foto').innerHTML = `<img src="${esc(d.foto)}" alt="">`;
      b.parentNode.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    } else if ('cerrar' in d) {
      b.closest('dialog').close();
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
  $('ficha').addEventListener('close', () => { if (location.hash && location.hash !== '#main') history.replaceState(null, '', location.pathname + location.search); });
  addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h && h !== 'main') verFicha(h); else $('ficha').close(); });
  $('panel').addEventListener('close', leerForm);

  async function cargar(silencioso) {
    try {
      const d = await rpc('tienda_catalogo');
      marco(d);
      if (!d.activa) {
        $('resto').hidden = $('abrir-carrito').hidden = true;
        if ($('panel').open && silencioso !== true) $('panel').close();
        return aviso('Abrimos pronto', 'Estamos terminando de preparar la tienda. Vuelve a visitarnos en unos días.');
      }
      T = d;
      limpiarCarrito();
      pintar();
      if (silencioso !== true && location.hash) verFicha(location.hash.slice(1));
    } catch (e) {
      if (silencioso !== true) aviso('No pudimos cargar la tienda', 'Revisa tu conexión e inténtalo de nuevo.', true);
    }
  }
  cargar();
})();
