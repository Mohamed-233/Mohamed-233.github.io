// the worlds behind the portrait: the watch on the wrist, the movement inside it, the robot's eye and the inside of its head.
// Everything here is built from code; only the robot's head and the project screenshots are pictures.
import * as THREE from 'three';
import { again, get } from './net.js';
const { PI, sin, cos, random, sqrt, min, max, abs } = Math, TAU = PI * 2, rnd = (a, b) => a + random() * (b - a), V = (x, y, z) => new THREE.Vector3(x, y, z);
const M4 = () => new THREE.Matrix4();

// ---------- shared: studio reflections, brushed metal, gears ----------
export function studio(renderer, tint = [1, 1, 1]) {      // a dark photo studio with soft boxes, seen only in reflections
  const s = new THREE.Scene(), box = (w, h, x, y, z, k, c = [1, 1, 1]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0] * k, c[1] * k, c[2] * k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new THREE.Color(.018 * tint[0], .018 * tint[1], .022 * tint[2]);
  box(5, 9, -9, 4, 6, 9); box(1.2, 10, 9, 2, 5, 11, [.86, .84, 1]); box(9, 2.5, 0, 10, 1, 8); box(3, 8, 8, 0, -8, 3.4, [.5, .32, 1]); box(3, 8, -8, -1, -8, 3, [.55, .45, 1]); box(10, 2, 0, -8, 7, 1.1, [1, .82, .7]); box(1, 6, -3, 1, 11, 4);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .02).texture; g.dispose(); return t;
}
function brushed(size = 512, along = 90, lo = 150, hi = 255) {      // fine scratches, used as roughness
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); x.fillStyle = '#c8c8c8'; x.fillRect(0, 0, size, size);
  for (let i = 0; i < 5200; i++) { const v = rnd(lo, hi) | 0; x.fillStyle = `rgba(${v},${v},${v},.22)`; x.fillRect(random() * size - along / 2, random() * size, rnd(along * .3, along * 1.6), 1); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
function metals(env, tex) {
  const m = (color, roughness, o = {}) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness, envMap: env, ...o });
  return { steel: m(0xc3c5cb, .34, { roughnessMap: tex }), dark: m(0x3a3b42, .42, { roughnessMap: tex }), polish: m(0xe2e3e8, .10), warm: m(0xcbb9a6, .30, { roughnessMap: tex }), ink: m(0x0b0b0e, .30, { metalness: .4 }),
    ruby: new THREE.MeshPhysicalMaterial({ color: 0xa00518, roughness: .06, clearcoat: 1, envMap: env, emissive: 0x3a0008 }), lume: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.2, 1.0) }) };
}
function gearShape(n, tooth = .055, spokes = 5, rim = .80, hub = .24, axle = .07) {      // radius 1
  const s = new THREE.Shape(); for (let i = 0; i < n; i++) for (const [f, r] of [[-.40, 1 - tooth], [-.19, 1 + tooth * .7], [.19, 1 + tooth * .7], [.40, 1 - tooth]]) { const a = (i + f) / n * TAU; i || f > -.4 ? s.lineTo(r * cos(a), r * sin(a)) : s.moveTo(r * cos(a), r * sin(a)); }
  s.closePath(); const h = new THREE.Path(); h.absarc(0, 0, axle, 0, TAU, true); s.holes.push(h);
  for (let i = 0; i < spokes; i++) { const a = (i + .13) / spokes * TAU, b = (i + .87) / spokes * TAU, p = new THREE.Path(); for (let k = 0; k <= 18; k++) { const t = a + (b - a) * k / 18; k ? p.lineTo(rim * cos(t), rim * sin(t)) : p.moveTo(rim * cos(t), rim * sin(t)); } for (let k = 0; k <= 8; k++) { const t = b - .16 - (b - a - .32) * k / 8; p.lineTo(hub * cos(t), hub * sin(t)); } p.closePath(); s.holes.push(p); }
  return s;
}
const gearGeo = (n, depth, o = {}) => { const g = new THREE.ExtrudeGeometry(gearShape(n, o.tooth ?? 2.6 / n, o.spokes ?? 5, o.rim, o.hub, o.axle), { depth, bevelEnabled: true, bevelThickness: .012, bevelSize: .010, bevelSegments: 2, curveSegments: 28 }); g.translate(0, 0, -depth / 2); return g; };
const lathe = (pts, m, seg = 128) => { const o = new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg), m); o.geometry.rotateX(PI / 2); return o; };      // profile (radius, height), axis towards the viewer

// ---------- 3. the robot's head: three pictures of one render, each closer, so the zoom never runs out of detail ----------
export const EYE = [976.7, 567.6];
export async function makeHead(loader) {
  const [a, b, c, d] = await Promise.all(['head0', 'head1', 'head2', 'head-depth'].map(n => again(() => loader.loadAsync(`assets/${n}.webp`)))); for (const t of [a, b, c]) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }
  const u = { a: { value: a }, b: { value: b }, c: { value: c }, d: { value: d }, eye: { value: new THREE.Vector2(...EYE) }, mid: { value: new THREE.Vector2(1060, 560) }, per: { value: new THREE.Vector2() }, look: { value: new THREE.Vector2() }, k: { value: 0 }, portal: { value: 0 }, t: { value: 0 }, rush: { value: 0 } };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 s; void main(){ s = position.xy; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `
    uniform sampler2D a, b, c, d; uniform vec2 eye, mid, per, look; uniform float k, portal, t, rush; varying vec2 s;
    vec4 lay(sampler2D m, vec2 p, vec2 o, float w, out float e){ vec2 q = (p-o)/w; vec2 g = min(q, 1.-q); e = smoothstep(.0, .09, min(g.x, g.y)); return texture2D(m, vec2(q.x, 1.-q.y)); }
    vec4 at(vec2 p){ float e, f; vec4 r = lay(a, p, vec2(680., 170.), 760., e); r *= step(.0001, e); vec4 x = lay(b, p, vec2(882., 472.), 190., e); if (e > 0.) r = mix(r, x, e); x = lay(c, p, vec2(955., 545.), 44., f); if (f > 0.) r = mix(r, x, f); return r; }
    void main(){ vec2 p = mid+vec2(s.x, -s.y)*per; vec2 z = (p-vec2(680., 170.))/760.; float dp = texture2D(d, vec2(z.x, 1.-z.y)).r; p -= vec2(look.x, -look.y)*(dp-.55)*46.*smoothstep(20., 300., per.y);
      vec4 r = at(p); if (rush > .001) { r *= .34; for (int i = 1; i < 6; i++) r += at(mix(p, eye, float(i)*.05*rush))*.132; }
      float v = max(0., r.b-max(r.r, r.g)*1.0); r.rgb += vec3(.55, .30, 1.)*v*(.30+.35*sin(t*2.2));
      r *= 1.-smoothstep(790., 925., p.y); { float cl = 1.-smoothstep(150., 420., per.y); vec2 e2 = (p-eye)*vec2(p.x < eye.x ? 1.25 : .62, 1.); r.rgb *= 1.-.90*smoothstep(38., 128., length(e2))*cl; r.rgb = mix(r.rgb, r.rgb/(1.+.55*max(0., max(r.r, max(r.g, r.b))-.45)), cl); } float h = distance(p, eye); r *= mix(1., smoothstep(8.6, 9.5, h), portal); gl_FragColor = r*k;
      #include <colorspace_fragment>
    }` })); quad.material.blending = THREE.CustomBlending; quad.material.blendSrc = THREE.OneFactor; quad.material.blendDst = THREE.OneMinusSrcAlphaFactor; quad.frustumCulled = false;
  const scene = new THREE.Scene(), cam = new THREE.Camera(); scene.add(quad); return { scene, cam, u };
}

export { brushed, lerp, clamp, ease };
