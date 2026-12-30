/* Ayuda de la tienda: seguimiento del pedido y condiciones según Ajustes */
(() => {
  const { esc, soles, fecha, rpc, wa, envios, marco } = Tienda;
  const $ = (id) => document.getElementById(id);
  const PASOS = [['NUEVO', 'Recibido'], ['PAGADO', 'Confirmado'], ['ENVIADO', 'En camino'], ['ENTREGADO', 'Entregado']];

  function pintar(T) {
    marco(T);
    document.title = 'Ayuda · ' + T.nombre;
    const quien = T.razon_social ? `${esc(T.razon_social)}${T.ruc ? ', con RUC ' + esc(T.ruc) : ''}` : esc(T.nombre);
    $('info').innerHTML = `
      <section id="envios"><h2>Envíos y pagos</h2>${envios(T)}
        <p>Después de tu pedido te escribimos por WhatsApp para confirmar el día de entrega.</p>
        <ul><li><strong>En Trujillo:</strong> pagas al recibir, o antes por Yape o Plin.</li><li><strong>A otras ciudades:</strong> pagas por Yape o Plin antes del envío.</li></ul></section>
      <section id="cambios"><h2>Cambios y garantía</h2>
        <p><strong>Si llega fallado, incompleto o no es lo que pediste,</strong> escríbenos con tu número de pedido y una foto. Puedes pedir la reparación, el cambio o la devolución de tu dinero. En ese caso el envío lo pagamos nosotros.</p>
        ${T.dias_cambio ? `<p><strong>Si cambiaste de opinión,</strong> tienes ${esc(T.dias_cambio)} ${T.dias_cambio === 1 ? 'día' : 'días'} desde que lo recibes para pedir un cambio, con el producto sin uso. En ese caso el envío corre por tu cuenta.</p>` : ''}
        <p>Si un producto tiene garantía adicional, el plazo aparece en su ficha. Guarda tu número de pedido.</p></section>
      <section id="seguridad"><h2>Compra segura</h2><p>Quien vende es ${quien}.${T.ruc ? ' Puedes comprobarlo en la <a href="https://e-consultaruc.sunat.gob.pe/" target="_blank" rel="noopener">consulta RUC de la SUNAT</a>.' : ''}</p>
        <ul><li>No pedimos ni guardamos datos de tu tarjeta.</li><li>Nunca te pediremos la clave de Yape, la de tu banco ni códigos que te lleguen por mensaje.</li>${T.whatsapp ? `<li>Los pagos solo los coordinamos desde el ${esc(T.whatsapp)}. Si otro número te cobra en nuestro nombre, no pagues y avísanos.</li>` : ''}</ul></section>
      <section id="privacidad"><h2>Tus datos</h2><p>${quien} es responsable de los datos que dejas aquí.</p>
        <ul><li><strong>Qué pedimos:</strong> nombre, celular, dirección y los datos de tu pedido. En el Libro de Reclamaciones, también tu documento y correo.</li><li><strong>Para qué:</strong> entregar tu pedido, atender cambios y responder reclamos. No los vendemos ni los usamos para publicidad.</li><li><strong>Quién más los ve:</strong> el courier o proveedor que entrega tu pedido, solo lo necesario, y los servicios que alojan esta tienda, que pueden estar fuera del Perú.</li><li><strong>Cuánto tiempo:</strong> mientras sea necesario para tu pedido, su garantía y las obligaciones legales.</li></ul>
        <p>Puedes pedir ver, corregir o eliminar tus datos, u oponerte a su uso, ${T.correo ? `escribiendo a <a href="mailto:${esc(T.correo)}">${esc(T.correo)}</a>` : 'por nuestros medios de contacto'}. También puedes acudir a la Autoridad Nacional de Protección de Datos Personales.</p></section>
      <section id="condiciones"><h2>Condiciones</h2><ul><li>Los precios están en soles. El costo de envío se muestra antes de confirmar.</li><li>El pedido queda registrado cuando ves tu número. Si no podemos atenderlo, te avisamos y devolvemos lo que hayas pagado.</li><li>Puedes cancelar sin costo antes de que salga el envío.</li><li>Estas condiciones no limitan los derechos que te da la ley peruana.</li></ul>
        <p>¿Tuviste un problema? Usa el <a href="tienda-reclamos.html">Libro de Reclamaciones</a>.</p></section>
      <section id="contacto"><h2>Contacto</h2><ul>${T.whatsapp ? `<li><a href="${wa(T)}" target="_blank" rel="noopener">WhatsApp ${esc(T.whatsapp)}</a></li>` : ''}${T.correo ? `<li><a href="mailto:${esc(T.correo)}">${esc(T.correo)}</a></li>` : ''}${T.direccion ? `<li>${esc(T.direccion)}</li>` : ''}${T.horario ? `<li>${esc(T.horario)}</li>` : ''}</ul>${T.whatsapp || T.correo ? '' : '<p>Publicaremos aquí nuestros datos cuando abra la tienda.</p>'}</section>`;
    const h = location.hash.slice(1);                       // el contenido llegó después que el enlace
    if (h && $(h)) $(h).scrollIntoView();
  }

  $('f-seguir').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target.elements, out = $('estado-pedido'), b = ev.target.querySelector('button');
    if (!f.numero.value.trim() || f.celular.value.replace(/\D/g, '').length < 9) { out.innerHTML = '<p class="error">Escribe el número de pedido y tu celular de 9 dígitos.</p>'; return; }
    b.disabled = true;
    try {
      const p = await rpc('tienda_consultar_pedido', { p_numero: f.numero.value.replace(/\D/g, ''), p_celular: f.celular.value });
      if (!p) out.innerHTML = '<p class="error">No encontramos un pedido con esos datos. Revisa el número y el celular.</p>';
      else {
        const n = PASOS.findIndex((x) => x[0] === p.estado);
        out.innerHTML = `<div class="seguimiento"><p><strong>Pedido N.° ${esc(p.numero)}</strong> del ${fecha(p.fecha)}</p><p>${p.productos.map((i) => `${esc(i.cantidad)} × ${esc(i.nombre)}`).join(', ')}. Total: ${soles(p.total)}</p>
          ${n < 0 ? '<p class="error">Este pedido fue cancelado.</p>' : `<ol class="linea">${PASOS.map((x, i) => `<li class="${i <= n ? 'hecho' : ''}" ${i === n ? 'aria-current="step"' : ''}>${x[1]}</li>`).join('')}</ol>`}</div>`;
      }
    } catch (e) { out.innerHTML = '<p class="error">No pudimos consultar. Revisa tu conexión e inténtalo de nuevo.</p>'; }
    b.disabled = false;
  });

  rpc('tienda_catalogo').then(pintar).catch(() => { $('info').innerHTML = '<p class="error">No pudimos cargar la información. Vuelve a abrir la página en un momento.</p>'; });
})();
