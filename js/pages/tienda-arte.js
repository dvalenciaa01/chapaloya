/* Dibujos de producto para la tienda: se usan mientras el producto no tiene
   foto (tienda_productos.fotos). Son referenciales, no el modelo exacto. */
const TiendaArte = (() => {
  const aspas = (cx, cy, r, n, color) => {
    let s = '';
    for (let i = 0; i < n; i++) s += `<path transform="rotate(${i * 360 / n} ${cx} ${cy})" d="M${cx} ${cy}C${cx - r * .5} ${cy - r * .35} ${cx - r * .42} ${cy - r * .95} ${cx + r * .08} ${cy - r * .92}C${cx + r * .42} ${cy - r * .8} ${cx + r * .22} ${cy - r * .3} ${cx} ${cy}Z" fill="${color}"/>`;
    return `<g class="aspas" style="transform-origin:${cx}px ${cy}px">${s}</g>`;
  };
  const rejilla = (cx, cy, r, n) => {
    let s = '';
    for (let i = 0; i < n; i++) {
      const a = i * 2 * Math.PI / n, b = a + .28;
      s += `<path d="M${(cx + Math.cos(a) * r * .24).toFixed(1)} ${(cy + Math.sin(a) * r * .24).toFixed(1)}L${(cx + Math.cos(b) * r).toFixed(1)} ${(cy + Math.sin(b) * r).toFixed(1)}"/>`;
    }
    return `<g fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round">${s}<circle cx="${cx}" cy="${cy}" r="${r * .62}"/></g>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#fff" stroke-width="9"/><circle cx="${cx}" cy="${cy}" r="${r * .22}" fill="#F4B62C"/>`;
  };
  const svg = (body) => `<svg viewBox="0 0 400 400" aria-hidden="true">${body}</svg>`;
  const D = {
    mosquitero: () => {
      let m = '';
      for (let i = 1; i < 9; i++) m += `<path d="M${52 + i * 33} 268C${70 + i * 29} 120 ${120 + i * 18} 92 200 84"/>`;
      for (let i = 0; i < 3; i++) m += `<path d="M${58 + i * 9} ${230 - i * 38}Q200 ${250 - i * 44} ${342 - i * 9} ${230 - i * 38}"/>`;
      return svg(`<rect x="62" y="236" width="276" height="70" rx="14" fill="#7FA6EE"/><rect x="76" y="214" width="92" height="38" rx="16" fill="#fff"/><path d="M150 252h188v40H130c0-24 6-34 20-40z" fill="#F4B62C"/>
        <path d="M52 296C52 150 110 84 200 84s148 66 148 212z" fill="#fff" fill-opacity=".18"/><g fill="none" stroke="#fff" stroke-width="1.6" opacity=".75">${m}</g>
        <path d="M52 296C52 150 110 84 200 84s148 66 148 212" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/><path d="M200 88v204" stroke="#fff" stroke-width="5"/><path d="M46 304h308" stroke="#fff" stroke-width="12" stroke-linecap="round"/><path d="M74 312v26M326 312v26" stroke="#0E2A66" stroke-width="12" stroke-linecap="round"/>`);
    },
    raqueta: () => {
      let m = '';
      for (let i = -4; i < 5; i++) { const h = Math.sqrt(1 - (i / 5) ** 2); m += `<path d="M${200 + i * 16} ${(136 - 98 * h).toFixed(1)}V${(136 + 98 * h).toFixed(1)}M${(200 - 80 * h).toFixed(1)} ${136 + i * 19.6}H${(200 + 80 * h).toFixed(1)}"/>`; }
      return svg(`<g transform="rotate(24 200 200)"><ellipse cx="200" cy="136" rx="82" ry="100" fill="#0E2A66"/><g stroke="#7FA6EE" stroke-width="3">${m}</g><ellipse cx="200" cy="136" rx="82" ry="100" fill="none" stroke="#fff" stroke-width="13"/><path d="M186 236h28l8 40h-44z" fill="#fff"/><rect x="180" y="272" width="40" height="104" rx="16" fill="#F4B62C"/><circle cx="200" cy="298" r="8" fill="#C8402F"/></g>`);
    },
    ventilador: () => svg(`<path d="M182 290h36l6 62h-48z" fill="#fff"/><rect x="118" y="346" width="164" height="30" rx="15" fill="#fff"/><circle cx="256" cy="361" r="6" fill="#C8402F"/>
      <circle cx="200" cy="168" r="140" fill="#0E2A66"/>${aspas(200, 168, 126, 5, '#7FA6EE')}${rejilla(200, 168, 140, 30)}`),
    mano: () => svg(`<rect x="176" y="232" width="48" height="136" rx="22" fill="#fff"/><circle cx="200" cy="300" r="9" fill="#C8402F"/>
      <circle cx="200" cy="146" r="98" fill="#0E2A66"/>${aspas(200, 146, 86, 4, '#7FA6EE')}${rejilla(200, 146, 98, 22)}`),
    cuello: () => svg(`<path d="M96 300C40 180 100 70 200 70s160 110 104 230" fill="none" stroke="#fff" stroke-width="46" stroke-linecap="round"/>
      <path d="M92 226c0-66 44-116 108-116s108 50 108 116" fill="none" stroke="#0E2A66" stroke-width="6" stroke-linecap="round" stroke-dasharray="2 14"/>
      <circle cx="98" cy="300" r="42" fill="#0E2A66"/>${aspas(98, 300, 36, 5, '#7FA6EE')}<circle cx="98" cy="300" r="42" fill="none" stroke="#fff" stroke-width="7"/>
      <circle cx="302" cy="300" r="42" fill="#0E2A66"/>${aspas(302, 300, 36, 5, '#7FA6EE')}<circle cx="302" cy="300" r="42" fill="none" stroke="#fff" stroke-width="7"/>`),
    placa: () => {
      let q = '';
      for (let y = 0; y < 13; y++) for (let x = 0; x < 13; x++) {
        const esq = (x < 4 && y < 4) || (x > 8 && y < 4) || (x < 4 && y > 8);
        if (!esq && (x * 7 + y * 11 + x * y * 3) % 5 < 2) q += `<rect x="${135 + x * 10}" y="${150 + y * 10}" width="10" height="10"/>`;
      }
      const ojo = (x, y) => `<path d="M${x} ${y}h30v30h-30zM${x + 6} ${y + 6}v18h18v-18z" fill-rule="evenodd"/><rect x="${x + 11}" y="${y + 11}" width="8" height="8"/>`;
      return svg(`<rect x="90" y="50" width="220" height="300" rx="22" fill="#fff"/><g fill="#0E2A66">${q}${ojo(135, 150)}${ojo(235, 150)}${ojo(135, 250)}</g>
        <rect x="135" y="86" width="130" height="16" rx="8" fill="#0E2A66"/><rect x="155" y="114" width="90" height="10" rx="5" fill="#7FA6EE"/><rect x="135" y="304" width="130" height="18" rx="9" fill="#F4B62C"/>`);
    }
  };
  return { svg: (k) => (D[k] || D.placa)() };
})();
