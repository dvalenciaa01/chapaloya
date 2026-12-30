/* Libro de Reclamaciones virtual (tienda_crear_reclamo, migración 33) */
(() => {
  const { esc, rpc, marco } = Tienda;
  const $ = (id) => document.getElementById(id);
  const vendedor = (T) => `<strong>${esc(T.razon_social || T.nombre)}</strong>${T.ruc ? `<br>RUC ${esc(T.ruc)}` : ''}${T.direccion ? `<br>${esc(T.direccion)}` : ''}`;
  let T = null, id = null;                                  // el id se conserva al reintentar para no duplicar la hoja

  $('f-reclamo').addEventListener('input', () => { id = null; });
  $('f-reclamo').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target, b = f.querySelector('[type=submit]'), mal = f.querySelector('input:invalid, textarea:invalid');
    if (mal) {
      const l = mal.name === 'conforme' ? 'Marca la casilla de conformidad para enviar.' : 'Revisa el campo “' + mal.closest('label').firstChild.textContent.trim() + '”.';
      $('error').textContent = l; mal.focus(); return;
    }
    const d = Object.fromEntries(new FormData(f)); delete d.conforme;
    id = id || crypto.randomUUID();
    b.disabled = true; $('error').textContent = '';
    try {
      const r = await rpc('tienda_crear_reclamo', { p_id: id, p_datos: d });
      const fila = (k, v) => (v ? `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>` : '');
      $('hoja').innerHTML = `<div class="constancia"><p role="status"><strong>Recibimos tu hoja de reclamación.</strong> Guárdala como constancia.</p>
        <h2>Hoja de Reclamación N.° ${String(r.numero).padStart(6, '0')}</h2>
        <dl>${fila('Fecha', new Date(r.fecha).toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'long', timeStyle: 'short' }))}${fila('Tipo', d.tipo === 'QUEJA' ? 'Queja' : 'Reclamo')}${fila('Nombre', d.nombre)}${fila('Documento', d.documento)}${fila('Domicilio', d.domicilio)}${fila('Teléfono', d.celular)}${fila('Correo', d.correo)}${fila('Apoderado', d.apoderado)}${fila('Bien contratado', d.bien === 'SERVICIO' ? 'Servicio' : 'Producto')}${fila('Descripción', d.descripcion)}${fila('Monto', d.monto && 'S/ ' + d.monto)}${fila('Pedido', d.pedido)}${fila('Detalle', d.detalle)}${fila('Solicitud', d.solicitud)}</dl>
        <p>Te responderemos a ${esc(d.correo)} en un plazo máximo de 15 días hábiles. Presentar un reclamo aquí no te impide acudir a otras vías ni es requisito para denunciar ante el Indecopi.</p>
        <button type="button" class="btn btn-sol no-imprimir" id="imprimir">Imprimir o guardar en PDF</button></div>`;
      $('imprimir').onclick = () => window.print();
      $('main').focus(); window.scrollTo(0, 0);
    } catch (e) {
      $('error').textContent = e.rechazo ? e.message : 'No pudimos confirmar el envío. Revisa tu conexión y vuelve a intentar; no se duplicará.';
      b.disabled = false;
    }
  });

  rpc('tienda_catalogo').then((d) => { T = d; marco(T); document.title = 'Libro de Reclamaciones · ' + T.nombre; $('proveedor').innerHTML = vendedor(T); })
    .catch(() => { $('proveedor').textContent = 'No pudimos cargar los datos de la tienda, pero puedes enviar tu hoja.'; });
})();
