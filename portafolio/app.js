// Portafolio en 3D en tiempo real. El scroll solo decide la sección: la cámara viaja por tiempo, no por cuadros.
import { T, mat, caja, pon, malla, acerca, clamp } from './base.js';
import { crearEditor } from './editor.js';

const raiz = document.documentElement, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const secciones = $$('main section'), textos = $$('.texto'), enlaces = $$('nav a'), nav = $('nav'), pasos = $$('.pasos li'), visor = $('#visor');
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PROCESO = 8;   // sección «Cómo trabajo»: se ve el flujo completo en vez de la ventana
let zona = -1, alCambiar = () => {};

// ---------- Página: funciona aunque no haya 3D ----------
function marca(z) {
  zona = z; raiz.dataset.zona = z; let id = ''; for (let i = z; i > 0 && !id; i--) id = enlaces.some(a => a.hash === '#' + secciones[i].id) ? secciones[i].id : '';
  enlaces.forEach(a => { const si = a.hash === '#' + id; si ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); if (si && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: a.offsetLeft - nav.clientWidth / 2 + a.offsetWidth / 2, behavior: quieto ? 'auto' : 'smooth' }); });
  alCambiar(z);
}
let pendiente = false;
function leeScroll() {
  pendiente = false; const h = innerHeight, tops = textos.map(x => (x.getBoundingClientRect().top - (x._top || 0)) / h); let z = 0;
  tops.forEach((y, i) => { if (Math.abs(y) < Math.abs(tops[z])) z = i; });
  textos.forEach((x, i) => { const o = clamp(1.25 - Math.abs(tops[i]) * 3.2, 0, 1); if (x._o !== o) { x.style.opacity = x._o = o; } });
  if (z !== zona) marca(z);
}
const pide = () => { if (!pendiente) { pendiente = true; requestAnimationFrame(leeScroll); } };
addEventListener('scroll', pide, { passive: true }); 
// Un texto más alto que la pantalla se fija por abajo, para que nada quede cortado
const fija = () => { textos.forEach(x => x.style.top = (x._top = Math.min(0, innerHeight - x.offsetHeight)) + 'px'); pide(); };
addEventListener('resize', fija); document.fonts.ready.then(fija); fija();
function amplia(b) { const im = visor.querySelector('img'); im.src = b.dataset.grande; im.alt = b.dataset.alt; visor.showModal(); }
$$('[data-grande]').forEach(b => b.addEventListener('click', () => amplia(b)));
$('#cerrar').addEventListener('click', () => visor.close()); visor.addEventListener('click', e => { if (e.target === visor) visor.close(); });
leeScroll();

// ---------- Mundo ----------
async function mundo() {
  const [{ GLTFLoader }, { RoomEnvironment }, { default: b64 }] = await Promise.all([import('./lib/GLTFLoader.js'), import('./lib/RoomEnvironment.js'), import('./modelos.js')]);
  const lienzo = $('#lienzo'), r = new T.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true, powerPreference: 'high-performance' });
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.NoToneMapping; r.setClearColor(0, 0);
  const s = new T.Scene(); s.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture; s.environmentIntensity = .42;
  const sol = new T.DirectionalLight('#fff', 2.35); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); sol.shadow.radius = 5; sol.shadow.bias = -.0004; sol.shadow.normalBias = .03;
  const sc = sol.shadow.camera; sc.left = sc.bottom = -9; sc.right = sc.top = 9; sc.near = 1; sc.far = 36; s.add(sol, sol.target);
  const piso = new T.Mesh(new T.PlaneGeometry(260, 80), new T.ShadowMaterial({ opacity: .22 })); piso.rotation.x = -Math.PI / 2; piso.position.x = 50; piso.receiveShadow = true; s.add(piso);

  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), glb = await new GLTFLoader().parseAsync(bytes.buffer, '');
  // [modelo, x, z, sección]. Las cinco del proceso van juntas en zigzag.
  const D = [['codigo', -3, 2.2, 0], ['perfil', 11, 2.2, 1], ['reservas', 25, 2.2, 2], ['crm', 39, 2.2, 3], ['consola', 53, 2.2, 4], ['bot', 67, 2.2, 5], ['aula', 81, 2.2, 6], ['tecno', 95, 2.2, 7],
    ['entender', 109.2, 1.9, 8], ['disenar', 111.6, -2, 8], ['construir', 114, 1.9, 8], ['probar', 116.4, -2, 8], ['publicar', 118.8, 1.9, 8], ['contacto', 132, 2.2, 9]];
  const noche = mat('#17163a'), blanco = mat('#fff', { roughness: .35 }), bola = new T.IcosahedronGeometry(.26, 3), est = D.map(([n, x, z, sec]) => {
    const g = pon(new T.Group(), x, 0, z, s), b = glb.scene.getObjectByName(n); b.position.set(0, .22, 0); g.add(b); pon(caja(2.24, .3, 2.24, noche, .14), 0, .15, 0, g);
    const luz = pon(malla(new T.SphereGeometry(.09, 16, 12), new T.MeshStandardMaterial({ color: '#39407a', emissive: '#d8ff5a', emissiveIntensity: 0 })), .9, .3, 1.1, g);
    b.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); g.traverse(o => o.userData.e = g); return Object.assign(g, { b, luz, sec, golpe: 9, baja: 0 });
  });
  const cables = est.slice(1).map((B, i) => {
    const A = est[i].position, b = B.position, corto = b.x - A.x < 5, a0 = corto ? 0 : 1.1, k = corto ? .5 : 5;
    const c = new T.CubicBezierCurve3(new T.Vector3(A.x + a0, .16, A.z), new T.Vector3(A.x + a0 + k, .16, A.z + (corto ? 0 : 1.8)), new T.Vector3(b.x - a0 - k, .16, b.z - (corto ? 0 : 1.8)), new T.Vector3(b.x - a0, .16, b.z));
    s.add(malla(new T.TubeGeometry(c, corto ? 24 : 70, .08, 8), blanco)); return { c, l: c.getLength(), B, proceso: corto };
  });
  const tonos = ['#ff7a50', '#ffd02e', '#ff8fc0', '#d8ff5a'].map(c => mat(c, { roughness: .25 })), viajes = [];
  cables.forEach((c, i) => { if (!c.proceso) for (let q = 0; q < 2; q++) viajes.push({ c, u: q / 2 + i * .13 % .5, o: s.add(malla(bola, tonos[(i + q) % 4])).children.at(-1) }); });
  const senal = malla(bola, tonos[1]); s.add(senal);
  const ed = crearEditor(r, quieto); s.add(ed.grupo);

  // Encuadre de cada sección: centro x, mirada y cámara
  const X = [0, 14, 28, 42, 56, 70, 84, 98, 114, 135], cam = new T.PerspectiveCamera(30, 1, .1, 140), mira = new T.Vector3();
  const vista = { y: 2.95, alto: 3.4, lejos: 17 }, proceso = { y: .2, alto: 11, lejos: 15 };
  let fx = X[zona], vx = 0, mz = zona === PROCESO ? 1 : 0, ex = fx, dens = Math.min(devicePixelRatio || 1, 1.5), px = 0, py = 0, sx = 0, sy = 0, t = 0, sombra = true, ancho, alto;
  const medir = () => { ancho = lienzo.clientWidth; alto = lienzo.clientHeight; r.setPixelRatio(dens); r.setSize(ancho, alto, false); cam.aspect = ancho / alto; };
  const coloca = dt => {
    const v = cam.aspect < 1, meta = X[zona];
    if (quieto) { fx = meta; mz = zona === PROCESO ? 1 : 0; } else {   // resorte críticamente amortiguado: arranca y frena suave
      const w = 4.2, d = fx - meta, q = (vx + w * d) * dt, e = Math.exp(-w * dt); vx = (vx - w * q) * e; fx = meta + (d + q) * e; mz = acerca(mz, zona === PROCESO ? 1 : 0, 3.2, dt);
    }
    const L = (a, b) => a + (b - a) * mz, tan = Math.tan(cam.fov * Math.PI / 360), hueco = v ? 1 : .57, W = L(v ? 10.2 : 9.6, 13.6), ini = 106, fin = alto * (alto < 760 ? .43 : .46), H = v ? L(7.1, 6) * alto / (fin - ini) : L(8.2, 8.6);
    const D = Math.max(W / (2 * tan * cam.aspect * hueco), H / (2 * tan)) + Math.min(Math.abs(vx) * .22, 7), y = L(vista.y, proceso.y);
    const dir = new T.Vector3(L(.1, .02), L(.16, .85), 1).normalize(); mira.set(fx, y, 0); cam.position.copy(mira).addScaledVector(dir, D); cam.position.x += sx * .7; cam.position.y += sy * .4; cam.lookAt(mira);
    v ? cam.setViewOffset(ancho, alto, 0, alto / 2 - (ini + fin) / 2 - (1 - mz) * alto * .012, ancho, alto) : cam.setViewOffset(ancho, alto, -ancho * .205, -alto * .02, ancho, alto); cam.updateMatrixWorld();
    sol.target.position.set(fx, 0, 0); sol.position.set(fx - 5, 13, 11);
    // La ventana viaja un poco atrasada y se esconde mientras se ve el proceso
    ex = quieto ? meta : acerca(ex, fx, 9, dt); const k = Math.max(0, 1 - mz * 1.6); ed.grupo.position.set(ex + .2, 3.5 + mz * 5, -1.2); ed.grupo.scale.setScalar(Math.max(.001, .93 * k)); ed.grupo.visible = k > .02; ed.grupo.rotation.z = clamp(-vx * .006, -.16, .16);
  };
  alCambiar = z => { ed.escena(z); est.forEach(e => { if (e.sec === z && z !== PROCESO) e.golpe = -.35; }); };

  const rayo = new T.Raycaster(), ptr = new T.Vector2(), libre = e => !visor.open && !e.target.closest?.('a,button,header,.texto>*'), halla = () => { let m = null; rayo.setFromCamera(ptr, cam); const h = rayo.intersectObjects(est.filter(e => Math.abs(e.position.x - fx) < 16), true)[0]; if (h) m = h.object.userData.e; return m; };
  const apunta = e => { px = e.clientX / innerWidth * 2 - 1; py = 1 - e.clientY / innerHeight * 2; ptr.set(e.clientX / ancho * 2 - 1, 1 - e.clientY / alto * 2); };
  let porVer = null; addEventListener('pointermove', e => { if (e.pointerType !== 'touch') porVer = e; }, { passive: true });
  addEventListener('click', e => {
    if (!libre(e)) return; apunta(e); const g = halla();
    if (g) { g.golpe = 0; if (g.sec !== zona) secciones[g.sec].scrollIntoView(); else if (g.sec !== PROCESO) ed.repetir(); return; }
    if (ed.puntero(rayo)) { const b = secciones[zona].querySelector('[data-grande]'); b && ed.lista() ? amplia(b) : ed.repetir(); }
  });
  addEventListener('resize', medir); medir();

  const P = new T.Vector3(); let previo = -1;
  function paso(dt) {
    t += dt; sx = acerca(sx, quieto ? 0 : px, 3, dt); sy = acerca(sy, quieto ? 0 : py, 3, dt); coloca(dt);
    if (porVer) { const e = porVer; porVer = null; apunta(e); if (libre(e)) { const g = halla(), w = ed.puntero(rayo); est.forEach(x => x.sobre = x === g); raiz.style.cursor = g || w ? 'pointer' : ''; } else { est.forEach(x => x.sobre = false); raiz.style.cursor = ''; } }
    ed.update(t, dt, sx, sy);
    for (const v of viajes) { if (!quieto) v.u += dt * 3.4 / v.c.l; if (v.u >= 1) { v.u -= 1; v.c.B.golpe = 0; } v.o.visible = Math.abs(v.c.B.position.x - 7 - fx) < 22; if (v.o.visible) { v.c.c.getPointAt(v.u, P); v.o.position.set(P.x, .44, P.z); v.o.scale.setScalar(Math.min(1, Math.min(v.u, 1 - v.u) * 14)); } }
    // Proceso: una señal recorre los cinco pasos y enciende la lista
    const f = quieto ? 5 : (t * .8) % 7, n = Math.min(4, Math.floor(f)); senal.visible = f < 4; if (f < 4) { const u = f % 1; cables[8 + n].c.getPointAt(u, P); senal.position.set(P.x, .46, P.z); senal.scale.setScalar(Math.min(1, Math.min(u, 1 - u) * 6)); }
    if (n !== previo) { previo = n; est[8 + n].golpe = 0; pasos.forEach((p, i) => p.classList.toggle('listo', i <= n)); est.slice(8, 13).forEach((e, i) => e.fija = i <= n); }
    for (const g of est) { if (Math.abs(g.position.x - fx) > 22) continue; g.golpe += dt; const k = quieto || g.golpe < 0 ? 0 : Math.exp(-g.golpe * 5) * Math.cos(g.golpe * 17); g.baja = acerca(g.baja, g.sobre ? .12 : 0, 14, dt); g.b.position.y = .22 - k * .16 - g.baja; g.b.scale.set(1 + k * .06, 1 - k * .17, 1 + k * .06); const l = g.luz.material; l.emissiveIntensity = acerca(l.emissiveIntensity, g.fija || (g.golpe > 0 && g.golpe < .5) ? 3 : 0, 10, dt); }
  }
  let antes = 0, suma = 0, cuenta = 0;
  function cuadro(a) {
    requestAnimationFrame(cuadro); const real = (a - antes) / 1000; antes = a; 
    // Si el equipo va justo, baja primero la nitidez y después las sombras; nunca la fluidez
    if (real < .25) { suma += real; if (++cuenta === 40) { const m = suma / 40; cuenta = suma = 0; if (m > .0195) { if (dens > .7) { dens = Math.max(.7, dens * .82); medir(); } else if (sombra) { sombra = false; r.shadowMap.autoUpdate = false; sol.castShadow = false; } } } }
    paso(clamp(real, .0005, .04)); r.render(s, cam);   // siempre al final: cambiar el tamaño borra el lienzo
  }
  alCambiar(zona); coloca(.016); await r.compileAsync(s, cam); r.render(s, cam);
  // Calienta la GPU con todo visible para que el primer viaje no dé tirones
  s.traverse(o => { if (o.isMesh) { o._f = o.frustumCulled; o.frustumCulled = false; } }); r.render(s, cam); s.traverse(o => { if (o.isMesh) o.frustumCulled = o._f; });
  lienzo.classList.add('lista'); requestAnimationFrame(a => { antes = a; cuadro(a + 1); });
  window.__p = { avanza(q) { for (let i = 0; i < q * 60; i++) paso(1 / 60); }, mide() { const a = performance.now(); for (let i = 0; i < 300; i++) paso(1 / 60); return ((performance.now() - a) / 300).toFixed(3); }, info: () => `${dens.toFixed(2)} dibujos ${r.info.render.calls} tri ${r.info.render.triangles}` };
}
mundo().catch(e => { console.error(e); pasos.forEach(p => p.classList.add('listo')); });
