import * as T from 'three';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';
export { T };
export const clamp = T.MathUtils.clamp, lerp = T.MathUtils.lerp;
export const suave = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export const rebote = x => { x = clamp(x, 0, 1); return 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2; };
// Acercamiento independiente de los cuadros por segundo: igual de suave a 60, 120 o 144 Hz
export const acerca = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .45, ...o });
const geos = new Map();
export function caja(w, h, d, m, r = .08, seg = 3) {
  const k = [w, h, d, r, seg].join();
  if (!geos.has(k)) geos.set(k, new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01)));
  return malla(geos.get(k), m);
}
export function cil(r, h, m, r2 = r, s = 40) { return malla(new T.CylinderGeometry(r, r2, h, s), m); }
export function malla(g, m) { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; }
export function pon(o, x, y, z, padre) { o.position.set(x, y, z); padre?.add(o); return o; }
export function letrero(texto, { w = 512, h = 256, fondo = null, tinta = '#fff', letra = '900 150px Shoulders', dibuja } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  if (fondo) { g.fillStyle = fondo; g.fillRect(0, 0, w, h); }
  g.fillStyle = tinta; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = letra;
  dibuja ? dibuja(g, w, h) : g.fillText(texto, w / 2, h * .53, w * .9);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function calco(tex, w, h) { const o = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false })); return o; }
export function escenario(fondo, { piso = fondo, luz = [-5, 10, 6], alcance = 9 } = {}) {
  const s = new T.Scene(); s.background = new T.Color(fondo);
  const k = new T.DirectionalLight('#ffffff', 2.35); k.position.set(...luz); k.castShadow = true;
  k.shadow.mapSize.set(1024, 1024); k.shadow.radius = 5; k.shadow.bias = -.0004; k.shadow.normalBias = .03;
  const c = k.shadow.camera; c.left = c.bottom = -alcance; c.right = c.top = alcance; c.near = 1; c.far = 32;
  s.add(k, k.target);
  // El piso solo recibe la sombra, así el fondo es un color parejo sin horizonte
  const p = new T.Mesh(new T.PlaneGeometry(90, 90), new T.ShadowMaterial({ opacity: .24 })); p.rotation.x = -Math.PI / 2; p.receiveShadow = true; s.add(p);
  s.userData.piso = p; return s;
}
