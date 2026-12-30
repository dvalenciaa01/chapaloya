/* ==========================================================================
   Panel de la tienda (tienda-admin.html) · solo superadministrador
   --------------------------------------------------------------------------
   Usa la misma sesión que la consola de Reservalope. Quien decide qué se
   puede leer o cambiar es la base de datos (RLS de la migración 33).
   ========================================================================== */
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const soles = (n) => 'S/ ' + Number(n).toFixed(2);
  const ESTADOS = { NUEVO: 'Nuevo', PAGADO: 'Pagado', ENVIADO: 'Enviado', ENTREGADO: 'Entregado', CANCELADO: 'Cancelado' };
  const ZONAS = { TRUJILLO: 'Trujillo', LIMA: 'Lima', PROVINCIA: 'Otra ciudad' };
  let tab = 'resumen', aj = null, prods = [], peds = [], recs = [], fotos = [], timer;

  const aviso = (t) => { $('aviso').textContent = t; clearTimeout(timer); timer = setTimeout(() => { $('aviso').textContent = ''; }, 5000); };
  const texto = (e) => {
    const m = String((e && e.message) || '');
    if (/tienda_activa_completa/.test(m)) return 'Para abrir la tienda completa nombre del vendedor, dirección, correo y WhatsApp.';
    if (/_ruc_check/.test(m)) return 'El RUC tiene 11 dígitos y empieza con 10, 15, 17 o 20.';
    if (/_correo_check/.test(m)) return 'Escribe un correo válido.';
    if (/duplicate key/.test(m)) return 'Ya hay un producto con un nombre muy parecido. Cambia el nombre.';
    return (e && e.code === '22023' && m) || 'No se pudo guardar. Revisa los datos y tu conexión.';
  };
  const tabla = (n) => DB.client().from(n);
  const costoDe = (p) => p.items.reduce((s, i) => (s == null || i.costo == null ? null : s + i.costo * i.cantidad), 0);

  async function cargar() {
    const [a, b, c, d] = await Promise.all([
      tabla('tienda_ajustes').select('*').single(),
      tabla('tienda_productos').select('*').order('orden').order('created_at'),
      tabla('tienda_pedidos').select('*').order('created_at', { ascending: false }).limit(1000),
      tabla('tienda_reclamos').select('*').order('created_at', { ascending: false }).limit(1000)
    ]);
    const e = a.error || b.error || c.error || d.error;
    if (e) throw e;
    aj = a.data; prods = b.data; peds = c.data; recs = d.data;
  }

  // 15 días hábiles (lunes a viernes; no descuenta feriados)
  const vence = (iso) => { const d = new Date(iso); for (let n = 0; n < 15;) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) n++; } return d; };
  const dia = (d) => new Date(d).toLocaleDateString('es-PE', { timeZone: 'America/Lima' });
  const faltan = () => [['razon_social', 'nombre del vendedor'], ['direccion', 'dirección'], ['correo', 'correo'], ['whatsapp', 'WhatsApp de ventas']].filter(([k]) => !aj[k]).map((x) => x[1]);

  const V = {
    resumen() {
      const cobrados = peds.filter((p) => ['PAGADO', 'ENVIADO', 'ENTREGADO'].includes(p.estado));
      const ventas = cobrados.reduce((s, p) => s + Number(p.subtotal), 0);
      const sinCosto = cobrados.some((p) => costoDe(p) == null);
      const ganancia = cobrados.reduce((s, p) => s + Number(p.subtotal) - (costoDe(p) || 0), 0);
      const pend = [];
      recs.filter((x) => !x.respondido_at).forEach((x) => pend.push(`Responde el reclamo N.° ${x.numero} antes del ${dia(vence(x.created_at))}.`));
      if (faltan().length) pend.push('Completa en Ajustes: ' + faltan().join(', ') + '.');
      if (['trujillo', 'lima', 'provincia'].some((z) => !aj['entrega_' + z])) pend.push('Escribe en Ajustes en cuánto tiempo entregas en cada zona.');
      const pub = prods.filter((p) => p.estado === 'PUBLICADO');
      if (!pub.length) pend.push('Publica al menos un producto cuando ya tengas stock.');
      prods.filter((p) => p.costo == null).forEach((p) => pend.push(`Falta el costo de “${p.nombre}”.`));
      pub.filter((p) => !p.fotos.length).forEach((p) => pend.push(`Falta una foto real de “${p.nombre}”.`));
      pub.filter((p) => p.stock != null && p.stock <= 3).forEach((p) => pend.push(`Quedan ${p.stock} de “${p.nombre}”.`));
      if (!aj.activa) pend.push('La tienda está cerrada. Ábrela en Ajustes cuando todo esté listo.');
      return `<h2>Resumen</h2><dl class="kpis"><div><dt>Pedidos nuevos</dt><dd>${peds.filter((p) => p.estado === 'NUEVO').length}</dd></div>
        <div><dt>Ventas cobradas</dt><dd>${soles(ventas)}</dd></div>
        <div><dt>Ganancia sobre el costo</dt><dd>${sinCosto ? '—' : soles(ganancia)}</dd></div></dl>
        <p class="nota">Ventas sin contar el envío. La ganancia todavía no descuenta publicidad ni impuestos.${sinCosto ? ' No se puede calcular porque hay ventas de productos sin costo registrado.' : ''}${peds.length === 1000 ? ' Se muestran los últimos 1000 pedidos.' : ''}</p>
        <h2 style="margin-top:36px">Por hacer</h2>${pend.length ? `<ul class="lista">${pend.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p>Todo al día.</p>'}`;
    },
    pedidos() {
      const cab = '<div class="cab"><h2>Pedidos</h2><button type="button" class="lnk" data-recargar>Actualizar</button></div>';
      if (!peds.length) return cab + '<p>Todavía no hay pedidos. Aparecerán aquí apenas alguien compre.</p>';
      return cab + `<div class="tabla"><table><thead><tr><th>Pedido</th><th>Cliente</th><th>Productos</th><th class="n">Total</th><th>Estado</th></tr></thead><tbody>
        ${peds.map((p) => `<tr><td><strong>N.° ${p.numero}</strong><small>${new Date(p.created_at).toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' })}</small></td>
        <td>${esc(p.nombre)}<small><a href="https://wa.me/51${esc(p.celular)}?text=${encodeURIComponent('Hola ' + p.nombre.split(' ')[0] + ', te escribimos de ' + aj.nombre + ' por tu pedido N.° ' + p.numero + '.')}" target="_blank" rel="noopener">${esc(p.celular)}</a></small><small>${ZONAS[p.zona]}: ${esc(p.direccion)}</small></td>
        <td>${p.items.map((i) => `${Number(i.cantidad)} × ${esc(i.nombre)}${i.detalle ? `<small>${esc(i.detalle)}</small>` : ''}`).join('<br>')}</td>
        <td class="n">${soles(p.total)}<small>${p.pago === 'YAPE' ? 'Yape o Plin' : 'Al recibir'}</small></td>
        <td>${p.estado === 'CANCELADO' ? 'Cancelado' : `<select data-estado="${p.id}" aria-label="Estado del pedido ${p.numero}">${Object.keys(ESTADOS).map((k) => `<option value="${k}" ${k === p.estado ? 'selected' : ''}>${ESTADOS[k]}</option>`).join('')}</select>`}</td></tr>`).join('')}</tbody></table></div>`;
    },
    reclamos() {
      const cab = '<h2>Reclamos</h2>';
      if (!recs.length) return cab + '<p>No hay reclamos. Si llega uno, tienes 15 días hábiles para responder.</p>';
      return cab + `<ul class="lista">${recs.map((x) => `<li><h3>${x.tipo === 'QUEJA' ? 'Queja' : 'Reclamo'} N.° ${x.numero} · ${esc(x.descripcion)}</h3>
        <p>${dia(x.created_at)} · ${esc(x.nombre)}, documento ${esc(x.documento)} · <a href="mailto:${esc(x.correo)}">${esc(x.correo)}</a> · ${esc(x.celular)}${x.pedido ? ' · Pedido ' + esc(x.pedido) : ''}${x.monto != null ? ' · ' + soles(x.monto) : ''}</p>
        <p>Domicilio: ${esc(x.domicilio)}${x.apoderado ? ' · Apoderado: ' + esc(x.apoderado) : ''}</p><p><strong>Qué pasó:</strong> ${esc(x.detalle)}</p><p><strong>Solicita:</strong> ${esc(x.solicitud)}</p>
        ${x.respondido_at ? `<p><strong>Respondido el ${dia(x.respondido_at)}:</strong> ${esc(x.respuesta)}</p><a href="mailto:${esc(x.correo)}?subject=${encodeURIComponent('Respuesta a tu hoja de reclamación N.° ' + x.numero)}&body=${encodeURIComponent(x.respuesta)}">Enviar la respuesta por correo</a>`
          : `<form data-reclamo="${x.id}"><label>Respuesta (vence el ${dia(vence(x.created_at))})<textarea name="respuesta" rows="3" minlength="10" maxlength="3000" required></textarea></label><button class="btn btn-sol" type="submit">Guardar respuesta</button></form>`}</li>`).join('')}</ul>`;
    },
    productos() {
      return `<div class="cab"><h2>Productos</h2><button type="button" class="btn btn-sol" data-editar="">Agregar producto</button></div>
        ${prods.length ? `<div class="tabla"><table><thead><tr><th>Producto</th><th>Estado</th><th class="n">Precio</th><th class="n">Costo</th><th class="n">Margen</th><th class="n">Stock</th><th></th></tr></thead><tbody>${prods.map((p) => `<tr><td><strong>${esc(p.nombre)}</strong><small>${esc(p.resumen)}</small></td>
        <td>${p.estado === 'PUBLICADO' ? 'Publicado' : 'Borrador'}</td><td class="n">${soles(p.precio)}</td><td class="n">${p.costo == null ? 'Falta' : soles(p.costo)}</td>
        <td class="n">${p.costo == null ? '—' : Math.round((p.precio - p.costo) / p.precio * 100) + ' %'}</td><td class="n">${p.stock == null ? 'Sin límite' : p.stock}</td>
        <td><button type="button" class="lnk" data-editar="${p.id}" aria-label="Editar ${esc(p.nombre)}">Editar</button></td></tr>`).join('')}</tbody></table></div>` : '<p>No hay productos. Agrega el primero.</p>'}`;
    },
    ajustes() {
      const n = (k, l) => `<label>${l}<input name="${k}" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(aj[k])}"></label>`;
      return `<h2>Ajustes</h2><form class="ajustes" id="f-ajustes"><label class="chk"><input type="checkbox" name="activa" ${aj.activa ? 'checked' : ''}>Tienda abierta: el público puede comprar</label>
        <label>Nombre de la tienda<input name="nombre" maxlength="40" value="${esc(aj.nombre)}" required></label>
        <label>Título de la portada<input name="titular" maxlength="80" value="${esc(aj.titular)}" required></label>
        <label>Texto de la portada<textarea name="bajada" maxlength="200" rows="2">${esc(aj.bajada)}</textarea></label>
        <h3>Datos del vendedor</h3><p class="nota">Aparecen en la tienda. Para abrirla necesitas nombre, dirección, correo y WhatsApp.</p>
        <label>Nombre del vendedor o razón social<input name="razon_social" maxlength="120" value="${esc(aj.razon_social)}"></label>
        <div class="dos"><label>RUC (opcional)<input name="ruc" inputmode="numeric" pattern="(10|15|17|20)[0-9]{9}" title="11 dígitos" value="${esc(aj.ruc)}"></label>
        <label>WhatsApp de ventas (9 dígitos)<input name="whatsapp" type="tel" inputmode="numeric" pattern="9[0-9]{8}" title="9 dígitos, empieza con 9" value="${esc(aj.whatsapp)}"></label></div>
        <label>Dirección<input name="direccion" maxlength="160" value="${esc(aj.direccion)}"></label>
        <div class="dos"><label>Correo de atención<input name="correo" type="email" maxlength="160" value="${esc(aj.correo)}"></label>
        <label>Horario de atención<input name="horario" maxlength="80" value="${esc(aj.horario)}"></label></div>
        <h3>Envíos y cambios</h3><div class="dos">${[['trujillo', 'Trujillo'], ['lima', 'Lima'], ['provincia', 'otras ciudades']].map(([k, l]) => `<label>Plazo a ${l}<input name="entrega_${k}" maxlength="60" value="${esc(aj['entrega_' + k])}"></label>`).join('')}
        <label>Días para cambiar de opinión<input name="dias_cambio" type="number" min="1" max="90" step="1" value="${esc(aj.dias_cambio)}"></label></div>
        <div class="dos">${n('envio_trujillo', 'Envío Trujillo (S/)')}${n('envio_lima', 'Envío Lima (S/)')}${n('envio_provincia', 'Envío otras ciudades (S/)')}${n('envio_gratis_desde', 'Envío gratis desde (S/)')}</div>
        <p class="nota">Deja vacíos “Envío gratis desde” y “Días para cambiar de opinión” si no los ofreces.</p><button class="btn btn-sol" type="submit">Guardar ajustes</button></form>`;
    }
  };

  function pintar() {
    document.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    $('vista').innerHTML = V[tab]();
  }

  const num = (v) => (String(v).trim() === '' ? null : Number(v));

  function editar(id) {
    const p = prods.find((x) => x.id === id) || { nombre: '', resumen: '', descripcion: '', precio: '', costo: null, fotos: [], caracteristicas: '', garantia: '', detalle: '', stock: 0, estado: 'BORRADOR', orden: prods.length + 1 };
    fotos = p.fotos.slice();
    $('panel-t').textContent = id ? 'Editar producto' : 'Nuevo producto';
    $('panel-c').innerHTML = `<form id="f-producto" data-id="${esc(id)}">
      <label>Nombre<input name="nombre" minlength="2" maxlength="80" value="${esc(p.nombre)}" required></label>
      <label>Resumen<input name="resumen" maxlength="160" value="${esc(p.resumen)}"></label>
      <label>Descripción<textarea name="descripcion" maxlength="2000" rows="4">${esc(p.descripcion)}</textarea></label>
      <div class="dos"><label>Precio de venta (S/)<input name="precio" type="number" min="0.01" step="0.01" value="${esc(p.precio)}" required></label>
      <label>Costo por unidad (S/)<input name="costo" type="number" min="0" step="0.01" value="${esc(p.costo)}"></label>
      <label>Publicidad por venta (S/)<input name="publicidad" type="number" min="0" step="0.01" value="0"></label>
      <label>Stock (vacío = sin límite)<input name="stock" type="number" min="0" step="1" value="${esc(p.stock)}"></label></div>
      <p class="margen" id="margen" role="status"></p>
      <div><label for="subir">Fotos reales (hasta 6; la primera es la principal)</label><div class="minis" id="fotos"></div><input type="file" id="subir" accept="image/*" multiple><p class="nota" id="subiendo" role="status"></p></div>
      <label>Características, una por línea (ejemplo: “Medida: 2 plazas”)<textarea name="caracteristicas" maxlength="1000" rows="4">${esc(p.caracteristicas)}</textarea></label>
      <label>Garantía que da el proveedor (ejemplo: “3 meses por fallas de fábrica”)<input name="garantia" maxlength="120" value="${esc(p.garantia)}"></label>
      <label>Dato que se pide al comprar (opcional)<input name="detalle" maxlength="80" value="${esc(p.detalle)}"></label>
      <label>Orden en la tienda (el 1 va en la portada)<input name="orden" type="number" step="1" value="${esc(p.orden)}" required></label>
      <label class="chk"><input type="checkbox" name="publicado" ${p.estado === 'PUBLICADO' ? 'checked' : ''}>Publicado</label>
      <p class="error" role="alert" id="error"></p><button class="btn btn-sol" type="submit">Guardar producto</button></form>`;
    margen(); pintarFotos();
    $('panel').showModal();
  }

  function pintarFotos() {
    $('fotos').innerHTML = fotos.map((f, i) => `<div><img src="${esc(f)}" alt="Foto ${i + 1}"><button type="button" class="lnk" data-quitar="${i}" aria-label="Quitar foto ${i + 1}">Quitar</button></div>`).join('');
    $('subir').disabled = fotos.length >= 6;
  }

  // Reduce la foto a 1200 px y la guarda como JPEG (las del celular pesan demasiado)
  async function reducir(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.src = url; await img.decode();
      const k = Math.min(1, 1200 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      return await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('foto'))), 'image/jpeg', .85));
    } finally { URL.revokeObjectURL(url); }
  }

  async function subir(files) {
    const b = $('f-producto').querySelector('[type=submit]'), destino = fotos;   // si se abre otro producto, no se mezclan
    b.disabled = true; $('subir').disabled = true; $('subiendo').textContent = 'Subiendo fotos…';
    let mal = 0;
    for (const f of Array.from(files).slice(0, 6 - destino.length)) {
      try {
        const st = DB.client().storage.from('tienda'), ruta = crypto.randomUUID() + '.jpg', { error } = await st.upload(ruta, await reducir(f), { contentType: 'image/jpeg' });
        if (error) throw error;
        destino.push(st.getPublicUrl(ruta).data.publicUrl);
      } catch (e) { mal++; }
    }
    if (destino !== fotos || !$('subir')) return;
    b.disabled = false; $('subir').value = ''; pintarFotos();
    $('subiendo').textContent = mal ? 'No se pudo subir ' + (mal === 1 ? 'una foto' : mal + ' fotos') + '. Prueba con JPG o PNG.' : 'Listo. Guarda el producto para publicar las fotos.';
  }

  // La publicidad es solo para la simulación: no se guarda
  function margen() {
    const f = $('f-producto').elements, precio = num(f.precio.value), costo = num(f.costo.value), pub = num(f.publicidad.value) || 0;
    $('margen').textContent = !precio || costo == null ? 'Escribe precio y costo para ver cuánto ganas por unidad.'
      : `Ganas ${soles(precio - costo - pub)} por unidad, antes de impuestos.`;
  }

  async function guardarProducto(form) {
    const f = form.elements, id = form.dataset.id;
    const d = { nombre: f.nombre.value.trim(), resumen: f.resumen.value.trim(), descripcion: f.descripcion.value.trim(), precio: num(f.precio.value), costo: num(f.costo.value),
      fotos, caracteristicas: f.caracteristicas.value.trim(), garantia: f.garantia.value.trim(), detalle: f.detalle.value.trim(), orden: num(f.orden.value), estado: f.publicado.checked ? 'PUBLICADO' : 'BORRADOR' };
    // El stock solo se envía si se cambió: una venta pudo bajarlo con el formulario abierto
    if (!id || f.stock.value !== f.stock.defaultValue) d.stock = num(f.stock.value);
    if (d.estado === 'PUBLICADO' && d.costo == null) { $('error').textContent = 'Escribe el costo antes de publicar, para no vender perdiendo.'; return; }
    if (!id) d.slug = Routes.sectionSlug(d.nombre) || 'producto-' + Date.now();
    const q = id ? tabla('tienda_productos').update(d).eq('id', id) : tabla('tienda_productos').insert(d);
    const { error } = await q.select().single();
    if (error) { $('error').textContent = texto(error); return; }
    $('panel').close(); await cargar(); pintar(); aviso('Producto guardado.');
  }

  async function guardarAjustes(form) {
    const f = form.elements, d = { activa: f.activa.checked };
    ['nombre', 'titular', 'bajada', 'whatsapp', 'razon_social', 'ruc', 'direccion', 'correo', 'horario', 'entrega_trujillo', 'entrega_lima', 'entrega_provincia'].forEach((k) => { d[k] = f[k].value.trim(); });
    ['envio_trujillo', 'envio_lima', 'envio_provincia'].forEach((k) => { d[k] = num(f[k].value) || 0; });
    d.dias_cambio = num(f.dias_cambio.value) || null;
    d.envio_gratis_desde = num(f.envio_gratis_desde.value) || null;
    const { data, error } = await tabla('tienda_ajustes').update(d).eq('id', true).select().single();
    if (error) return aviso(texto(error));
    aj = data; pintar(); aviso('Ajustes guardados.');
  }

  async function responder(form) {
    const { error } = await tabla('tienda_reclamos').update({ respuesta: form.elements.respuesta.value.trim() }).eq('id', form.dataset.reclamo).select().single();
    if (error) return aviso(texto(error));
    await cargar(); pintar(); aviso('Respuesta guardada. Ahora envíala por correo.');
  }

  document.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.tab) { tab = b.dataset.tab; pintar(); }
    else if (b.dataset.quitar) { fotos.splice(Number(b.dataset.quitar), 1); pintarFotos(); }
    else if ('editar' in b.dataset) editar(b.dataset.editar);
    else if ('recargar' in b.dataset) { try { await cargar(); pintar(); aviso('Pedidos actualizados.'); } catch (e) { aviso('No se pudo actualizar. Revisa tu conexión.'); } }
  });
  document.addEventListener('input', (ev) => { if (ev.target.closest('#f-producto')) margen(); });
  document.addEventListener('change', async (ev) => {
    if (ev.target.id === 'subir') return subir(ev.target.files);
    const id = ev.target.dataset.estado;
    if (!id) return;
    const p = peds.find((x) => x.id === id), estado = ev.target.value;
    if (estado === 'CANCELADO' && !confirm('¿Cancelar el pedido N.° ' + p.numero + '? El stock vuelve a la tienda y no se puede reabrir.')) { ev.target.value = p.estado; return; }
    const { error } = await tabla('tienda_pedidos').update({ estado }).eq('id', id).select().single();
    if (error) { ev.target.value = p.estado; return aviso(texto(error)); }
    await cargar().catch(() => { p.estado = estado; });
    pintar(); aviso('Pedido actualizado.');
  });
  document.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const b = ev.target.querySelector('[type=submit]');
    b.disabled = true;
    try { await (ev.target.id === 'f-producto' ? guardarProducto : ev.target.dataset.reclamo ? responder : guardarAjustes)(ev.target); }
    catch (e) { aviso(texto(e)); }
    b.disabled = false;
  });
  $('cerrar').onclick = () => $('panel').close();

  (async () => {
    $('volver').href = Routes.admin();
    try {
      const u = await Auth.requireSession();
      if (!u) return;
      if (u.role !== 'SUPERADMIN') { $('vista').innerHTML = '<h2>Sin acceso</h2><p>Solo el superadministrador puede administrar la tienda.</p>'; return; }
      await cargar();
      pintar();
    } catch (e) {
      const falta = /PGRST205|42P01/.test(String(e && e.code));
      $('vista').innerHTML = falta ? '<h2>Falta preparar la base de datos</h2><p>Ejecuta <strong>supabase/migrations/20261229000033_tienda.sql</strong> en el SQL Editor de Supabase y vuelve a abrir esta página.</p>'
        : '<h2>No se pudo cargar</h2><p>Revisa tu conexión y vuelve a abrir esta página.</p>';
    }
  })();
})();
