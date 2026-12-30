/* Utilidades que comparten las páginas públicas de la tienda: texto seguro,
   llamadas a la base y pie con los datos del vendedor (los de Ajustes). */
const Tienda = (() => {
  const cfg = window.RESERVALOPE_CONFIG || {};
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const soles = (n) => 'S/ ' + Number(n).toFixed(2).replace(/\.00$/, '');
  const fecha = (d) => new Date(d).toLocaleDateString('es-PE', { timeZone: 'America/Lima', day: 'numeric', month: 'long', year: 'numeric' });
  const ZONAS = { TRUJILLO: 'Trujillo', LIMA: 'Lima', PROVINCIA: 'Otra ciudad' };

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

  const wa = (T, texto) => 'https://wa.me/51' + encodeURIComponent(T.whatsapp) + (texto ? '?text=' + encodeURIComponent(texto) : '');

  function envios(T) {
    const plazo = Object.keys(ZONAS).some((z) => T['entrega_' + z.toLowerCase()]);
    return `<table><thead><tr><th scope="col">Destino</th>${plazo ? '<th scope="col">Llega en</th>' : ''}<th scope="col">Costo</th></tr></thead><tbody>${Object.keys(ZONAS).map((z) => {
      const k = z.toLowerCase(), c = Number(T['envio_' + k]);
      return `<tr><th scope="row">${ZONAS[z]}</th>${plazo ? `<td>${esc(T['entrega_' + k] || 'Por coordinar')}</td>` : ''}<td>${c ? soles(c) : 'Gratis'}</td></tr>`;
    }).join('')}</tbody></table>${T.envio_gratis_desde != null ? `<p>Envío gratis en compras desde ${soles(T.envio_gratis_desde)}.</p>` : ''}`;
  }

  // Cada dato aparece solo si está escrito en Ajustes: nunca se inventa
  function marco(T) {
    document.querySelectorAll('[data-nombre]').forEach((e) => { e.textContent = T.nombre; });
    document.getElementById('pie').innerHTML = `<div class="wrap pie-g">
      <div><p class="wordmark">${esc(T.nombre)}</p>${T.razon_social ? `<p>${esc(T.razon_social)}${T.ruc ? '<br>RUC ' + esc(T.ruc) : ''}</p>` : ''}${T.direccion ? `<p>${esc(T.direccion)}</p>` : ''}</div>
      <div><h2>Contacto</h2><ul>${T.whatsapp ? `<li><a href="${wa(T)}" target="_blank" rel="noopener">WhatsApp ${esc(T.whatsapp)}</a></li>` : ''}${T.correo ? `<li><a href="mailto:${esc(T.correo)}">${esc(T.correo)}</a></li>` : ''}${T.horario ? `<li>${esc(T.horario)}</li>` : ''}</ul></div>
      <div><h2>Ayuda</h2><ul><li><a href="tienda-ayuda.html#pedido">Seguir mi pedido</a></li><li><a href="tienda-ayuda.html#cambios">Cambios y garantía</a></li><li><a href="tienda-ayuda.html#privacidad">Tus datos</a></li><li><a href="tienda-ayuda.html#condiciones">Condiciones</a></li></ul></div>
      <a class="libro" href="tienda-reclamos.html"><svg viewBox="0 0 48 40" aria-hidden="true"><path d="M24 8C18 3 10 3 4 5v28c6-2 14-2 20 3 6-5 14-5 20-3V5c-6-2-14-2-20 3zm0 0v28" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>Libro de Reclamaciones</a></div>`;
  }
  return { esc, soles, fecha, rpc, wa, envios, marco, ZONAS };
})();
