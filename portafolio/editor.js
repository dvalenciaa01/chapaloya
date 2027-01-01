// El editor flotante: las piezas se escriben como código y vuelan hasta armar cada sección.
import { T, mat, caja, cil, pon, acerca, clamp, suave } from './base.js';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';

const C = { v: '#a88bff', n: '#ff7a59', a: '#ffd02e', c: '#4cc9ff', g: '#35d08b', b: '#ffffff', r: '#ff8fc0', s: '#6a619a' };
const N = 52, R = .055;
const azar = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

// Cada pieza: [x, y, ancho, alto, color, capa]
function codigo(semilla) {
  const r = azar(semilla * 977 + 31), p = [], col = 'vnacgbbr'; let sangria = 0;
  for (let f = 0; f < 13; f++) {
    let x = -3.85 + sangria * .5;
    for (let k = 0; k < 4; k++) { const w = .35 + r() * (k === 2 ? 1.35 : .8); p.push([x + w / 2, 2.05 - f * .375, w, .22, col[Math.floor(r() * 8)]]); x += w + .15; }
    sangria = clamp(sangria + Math.floor(r() * 3) - 1 + (f === 0), 0, 3);
  }
  return p;
}
const tarjeta = (x, c) => [[x, -1.72, 2.4, 1.6, c], [x, -1.42, 2, .68, 'b', 1], [x - .35, -2.02, 1.3, .16, 'b', 1], [x - .55, -2.27, .9, .13, 'b', 1]];
const web = [[-3.35, 1.98, 1, .32, 'n'], [1.3, 1.98, .6, .16, 's'], [2.1, 1.98, .6, .16, 's'], [3.35, 1.98, 1.1, .36, 'a'], [-2.45, 1.2, 2.8, .38, 'b'], [-2.75, .7, 2.2, .38, 'b'], [-2.55, .27, 2.6, .13, 's'], [-2.85, .04, 2, .13, 's'], [-3.15, -.42, 1.4, .42, 'n'], [-1.65, -.42, 1.2, .42, 'v'],
  [2, .5, 3.9, 2.25, 'v'], [1, .5, 1.3, 1.6, 'c', 1], [2.75, .95, 1.8, .65, 'a', 1], [2.28, .12, .86, .75, 'r', 1], [3.22, .12, .86, .75, 'g', 1], ...tarjeta(-2.7, 'c'), ...tarjeta(0, 'r'), ...tarjeta(2.7, 'g')];
const ficha = [[-2.5, .55, 2.7, 3.1, 'v'], [-2.5, 1.05, 1.05, 1.05, 'a', 1], [-2.5, -.25, 1.9, .95, 'b', 1], [1.05, 1.75, 3.7, .5, 'b'], [.45, 1.15, 2.5, .26, 'a'], [1.35, .62, 4.3, .16, 's'], [1.2, .34, 4, .16, 's'], [1.35, .06, 4.3, .16, 's'], [.65, -.22, 2.9, .16, 's'],
  [-.3, -.78, 1, .42, 'c'], [.95, -.78, 1.2, .42, 'g'], [2.3, -.78, 1.2, .42, 'r'], [-2.5, -1.45, 2.7, .5, 'n'], ...[0, 1, 2, 3].map(i => [-.15 + i * 1.05, -1.9 + [.0, .18, .36, .6][i] / 2, .85, .5 + [.0, .18, .36, .6][i], 'vcga'[i]]), [-2.5, -2.15, 2.7, .5, 's']];
const reservas = [[0, 2, 8, .4, 'n'], [-1.5, 1.35, 4.9, .4, 'b'], ...Array.from({ length: 28 }, (_, i) => [-3.6 + (i % 7) * .7, .65 - Math.floor(i / 7) * .62, .56, .48, i === 17 ? 'g' : [3, 8, 11, 20, 25].includes(i) ? 'n' : 's']), [-1.5, -2.05, 4.9, .5, 'a'], [2.65, -.35, 2.7, 3.9, 'v'], [2.65, .95, 2.2, .7, 'b', 1], [2.3, .25, 1.5, .18, 'b', 1], [2.5, -.1, 1.9, .18, 'b', 1], [2.2, -.45, 1.3, .18, 'b', 1], [2.65, -1.7, 2.2, .55, 'g', 1]];
const crm = [[-3.3, -.25, 1.5, 4.9, 'v'], ...[0, 1, 2, 3, 4, 5].map(i => [-3.3, 1.7 - i * .5, 1.1, .22, i === 1 ? 'a' : 'b', 1]), [-.9, 1.95, 2.6, .4, 'b'], [3.2, 1.95, 1.5, .4, 'n'], ...[0, 1, 2, 3, 4, 5].flatMap(i => { const y = 1.2 - i * .68; return [[.75, y, 6.3, .54, 's'], [-2, y, .36, .36, 'acrgnv'[i], 1], [-.6, y, 1.8, .16, 'b', 1], [1.5, y, 1, .16, 'b', 1], [3.2, y, .9, .28, 'gagnga'[i], 1]]; })];
const consola = [[-3.3, -.25, 1.5, 4.9, 's'], ...[0, 1, 2, 3, 4].map(i => [-3.3, 1.7 - i * .5, 1.1, .22, i ? 'b' : 'a', 1]), [-1, 1.95, 2.9, .42, 'b'], [-.95, .5, 3, 2, 'v'], [-1.35, .75, 1.8, .5, 'a', 1], [-1.6, .2, 1.2, .2, 'g', 1], ...[0, 1, 2, 3].map(i => [1.55 + (i % 2) * 1.68, 1.03 - Math.floor(i / 2) * 1.06, 1.5, .92, 'cgrn'[i]]), ...Array.from({ length: 11 }, (_, i) => { const h = .45 + ((i * 7) % 5) * .17 + i * .05; return [-2.1 + i * .58, -2.65 + h / 2, .4, h, i === 10 ? 'a' : 'c']; })];
const chat = [[-3.5, 1.85, .7, .7, 'g'], [-2, 2, 1.8, .22, 'b'], [-2.3, 1.68, 1.2, .16, 's'], [-1.7, .75, 4.4, 1.15, 's'], [-2, 1, 3.3, .17, 'b', 1], [-2.2, .7, 2.9, .17, 'b', 1], [-2.7, .42, 1.9, .17, 'b', 1], [2.3, -.3, 3.1, .66, 'g'], [2.3, -.3, 2.2, .2, 'b', 1], [-1.9, -1.3, 4, .95, 's'], [-2.1, -1.1, 3.1, .17, 'b', 1], [-2.5, -1.45, 2.3, .17, 'b', 1], [-.6, -2.4, 6.8, .46, 'b'], [3.45, -2.4, .8, .46, 'a']];
const cursos = [[-3.3, -.25, 1.5, 4.9, 'v'], ...[0, 1, 2, 3].map(i => [-3.3, 1.7 - i * .5, 1.1, .22, i ? 'b' : 'a', 1]), [-.9, 1.95, 2.8, .42, 'b'], [3.3, 1.95, 1.3, .42, 'g'], ...[0, 1, 2, 3, 4, 5].flatMap(i => { const x = -1.15 + (i % 3) * 2.25, y = .55 - Math.floor(i / 3) * 2.15, c = 'cnragv'[i]; return [[x, y, 2, 1.9, 's'], [x, y + .45, 1.7, .75, c, 1], [x - .2, y - .18, 1.3, .15, 'b', 1], [x - .1, y - .6, 1.5, .2, 'b', 1], [x - .5 + .05 * i, y - .6, .7 + .1 * i, .2, 'g', 2]]; })];
const pila = ['c', 'a', 'g', 'r', 'n'].flatMap((c, i) => { const y = 1.75 - i * .97; return [[0, y, 7.8, .8, c], [-3.2, y, .5, .5, 'b', 1], [-1.7, y + .06, 1.9, .24, 'b', 1], ...[0, 1, 2, 3].map(k => [.55 + k * .88, y, .7, .46, k <= (i * 3 + 1) % 4 ? 'b' : 's', 1])]; });
const hola = []; ['X.X,X.X,XXX,X.X,X.X', 'XXX,X.X,X.X,X.X,XXX', 'X..,X..,X..,X..,XXX', 'XXX,X.X,XXX,X.X,X.X'].forEach((l, q) => l.split(',').forEach((f, y) => [...f].forEach((k, x) => k === 'X' && hola.push([-3.55 + q * 2.05 + x * .56, 1.1 - y * .66, .48, .56, 'nacg'[q]]))));
const planos = [web, ficha, reservas, crm, consola, chat, cursos, pila, null, hola];

export function crearEditor(renderer, quieto) {
  const g = new T.Group(), marco = new T.Group(); g.add(marco);
  pon(caja(8.6, 5.9, .3, mat('#2a2447', { roughness: .5 }), .24, 4), 0, 0, -.2, marco); pon(caja(8.6, .5, .36, mat('#3f3670'), .2), 0, 2.7, -.17, marco);
  ['#ff6a5b', '#ffd02e', '#35d08b'].forEach((c, i) => { const b = cil(.1, .12, mat(c)); b.rotation.x = Math.PI / 2; pon(b, -3.95 + i * .32, 2.7, .05, marco); });

  // Una sola malla instanciada; el borde redondeado no se deforma porque el tamaño se aplica en la GPU
  const geo = new RoundedBoxGeometry(1, 1, 1, 3, R), tam = new T.InstancedBufferAttribute(new Float32Array(N * 3), 3); tam.setUsage(T.DynamicDrawUsage); geo.setAttribute('tam', tam);
  const parche = sh => { sh.vertexShader = 'attribute vec3 tam;\n' + sh.vertexShader.replace('#include <begin_vertex>', `vec3 nuc=clamp(position,vec3(${-.5 + R}),vec3(${.5 - R}));vec3 transformed=nuc/${.5 - R}*max(tam*.5-${R},vec3(0.))+(position-nuc);`); };
  const m = mat('#fff', { roughness: .36 }), md = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); m.onBeforeCompile = md.onBeforeCompile = parche;
  const im = new T.InstancedMesh(geo, m, N); im.customDepthMaterial = md; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; marco.add(im);

  // Captura real: se descubre de izquierda a derecha, como si terminara de compilar
  const cargador = new T.TextureLoader(), capturas = {};
  [['reservas', 2], ['crm', 3], ['consola', 4]].forEach(([n, i]) => cargador.load(`capturas/${n}.webp`, t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; renderer.initTexture(t); capturas[i] = t; }));
  const AN = 8.2, AL = 5.125, foto = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ toneMapped: false })); foto.visible = false; foto.position.y = -.17; marco.add(foto);
  const barra = caja(.1, 5.1, .2, mat('#ffd02e', { emissive: '#ffd02e', emissiveIntensity: .7 }), .04); barra.visible = false; marco.add(barra);

  const pz = Array.from({ length: N }, (_, i) => ({ a: { x: 0, y: 0, z: 0, w: 0, h: 0, c: new T.Color('#fff') }, b: { x: 0, y: 0, z: 0, w: 0, h: 0, c: new T.Color('#fff') }, x: 0, y: 0, z: 0, w: 0, h: 0, c: new T.Color('#fff'), alza: 0, r: (i * .6180339) % 1 }));
  let t0 = 9, dur = 1, gira = 0, cola = [], zona = -1, rev = 0, revA = 0, quietas = false, semilla = 1;
  function vuela(plano, d, giro, escribe) {
    pz.forEach((p, i) => {
      for (const k of ['x', 'y', 'z', 'w', 'h']) p.a[k] = p[k]; p.a.c.copy(p.c);
      const q = plano[i]; if (q) { p.b.x = q[0]; p.b.y = q[1]; p.b.z = (q[5] || 0) * .17; p.b.w = q[2]; p.b.h = q[3]; p.b.c.set(C[q[4]]); } else { p.b.w = p.b.h = 0; p.b.z = -.2; }
      // Al escribir, cada pieza crece desde la izquierda en su turno
      p.demora = escribe ? i / N : p.r; if (escribe && p.a.w < .01) { p.a.x = p.b.x - p.b.w / 2; p.a.y = p.b.y; p.a.z = 0; p.a.h = p.b.h; p.a.c.copy(p.b.c); }
    });
    t0 = 0; dur = d; gira = giro; quietas = false;
  }
  function escena(z) {
    zona = z; cola = []; revA = 0; if (!planos[z]) return;
    if (quieto) { vuela(planos[z], .01, 0); cola = [[.1, () => revA = 1]]; return; }
    vuela(codigo(++semilla), rev > .1 || pz[0].w > .01 ? .9 : 1.5, .5, true);
    cola = [[1.9, () => vuela(planos[z], 1.5, 1)], [1.9, () => revA = 1]];
    if (z === 0) cola.push([4.5, () => escena(0)]);
  }
  const M = new T.Matrix4(), Q = new T.Quaternion(), e = new T.Euler(), U = new T.Vector3(1, 1, 1), P = new T.Vector3(), plano = new T.Plane(), nor = new T.Vector3(), ori = new T.Vector3(), raton = new T.Vector3(99, 0, 0);
  return {
    grupo: g, marco, escena, repetir() { if (zona >= 0) escena(zona); }, lista: () => rev > .6,
    // Devuelve true si el puntero está sobre la ventana
    puntero(rayo) { marco.getWorldPosition(ori); nor.set(0, 0, 1).transformDirection(marco.matrixWorld); plano.setFromNormalAndCoplanarPoint(nor, ori); if (!rayo.ray.intersectPlane(plano, raton)) return false; marco.worldToLocal(raton); return Math.abs(raton.x) < 4.3 && Math.abs(raton.y) < 2.95 && g.scale.x > .3; },
    update(t, dt, mx, my) {
      if (g.scale.x < .02) return;
      marco.rotation.y = acerca(marco.rotation.y, -.16 + mx * .13, 4, dt); marco.rotation.x = acerca(marco.rotation.x, -.02 - my * .07, 4, dt); marco.position.y = quieto ? 0 : Math.sin(t * .9) * .06;
      if (cola.length && (cola[0][0] -= dt) < 0) cola.shift()[1]();
      const meta = revA && capturas[zona] ? 1 : 0; rev = meta ? Math.min(1, rev + dt / (quieto ? .01 : .85)) : Math.max(0, rev - dt / .25);
      foto.visible = rev > 0; barra.visible = rev > 0 && rev < 1 && !!meta;
      if (foto.visible) { const tx = capturas[zona] || foto.material.map; if (meta && foto.material.map !== tx) { foto.material.map = tx; foto.material.needsUpdate = true; } const u = suave(rev); foto.scale.set(AN * u, AL, 1); foto.position.x = -AN / 2 + AN * u / 2; foto.position.z = .44; foto.material.map?.repeat.set(u, 1); barra.position.set(-AN / 2 + AN * u, -.17, .46); }
      t0 += dt; const activo = t0 < dur + .1; let mueve = false;
      if (activo || !quietas) {
        pz.forEach((p, i) => {
          const u = suave((t0 - p.demora * dur * .55) / (dur * .45)), arco = Math.sin(u * Math.PI) * gira, { a, b } = p;
          for (const k of ['x', 'y', 'z', 'w', 'h']) p[k] = a[k] + (b[k] - a[k]) * u; p.c.copy(a.c).lerp(b.c, u);
          const dd = rev ? 9 : Math.hypot(raton.x - p.x, raton.y - p.y), al = dd < 1.1 && !activo ? (1.1 - dd) * .45 : 0; p.alza = acerca(p.alza, al, 11, dt); if (Math.abs(p.alza - al) > .002 || al) mueve = true;
          P.set(p.x + arco * Math.sin(p.r * 40) * .6, p.y + arco * Math.cos(p.r * 31) * .45, .12 + p.z + arco * (1 + p.r * 1.4) + p.alza);
          e.set(arco * (p.r - .5) * 3, arco * (p.r * 2 - 1) * 2.2, arco * (p.r - .5) * 2); M.compose(P, Q.setFromEuler(e), U); if (p.w < .02 || p.h < .02) M.makeScale(0, 0, 0);
          im.setMatrixAt(i, M); tam.setXYZ(i, p.w, p.h, .2); im.setColorAt(i, p.c);
        });
        im.instanceMatrix.needsUpdate = tam.needsUpdate = im.instanceColor.needsUpdate = true; quietas = !activo && !mueve;
      }
      if (quietas && !rev && raton.x < 5 && Math.abs(raton.y) < 3.5) quietas = false;
    }
  };
}
