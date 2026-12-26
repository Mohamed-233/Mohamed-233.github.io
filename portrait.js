// the approved portrait (v21) as a module: journey.js decides where the camera looks
import * as THREE from 'three';
import { again, get } from './net.js';
const GW = 360, GH = 480, S = 774;                       // depth grid, photo pixels per unit
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .1, 50), body = new THREE.Group(); scene.add(body);
const calm = false, small = Math.min(screen.width, screen.height) < 700;

const [buf, map, bbuf, bmap] = await Promise.all([
  get('assets/me3d-depth.bin').then(r => r.arrayBuffer()),
  again(() => new THREE.TextureLoader().loadAsync(`assets/me3d${small ? '-sm' : ''}.webp`)),
  get('assets/head-back.bin').then(r => r.arrayBuffer()), again(() => new THREE.TextureLoader().loadAsync('assets/head-back.webp'))]);
bmap.colorSpace = THREE.SRGBColorSpace; bmap.anisotropy = 8;
map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = renderer.capabilities.getMaxAnisotropy();

// nose, lips and brows get more depth along the line of sight: the straight view stays the same picture, a turn shows real volume and the outline of the face keeps its width
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, headW = (x, y) => sm(.40, .70, y) * sm(.75, .45, Math.abs(x));
const z = new Int16Array(buf), pos = new Float32Array(GW * GH * 3), uv = new Float32Array(GW * GH * 2), idx = [], pts = [];
for (let j = 0, k = 0; j < GH; j++) for (let i = 0; i < GW; i++, k++) {
  // every point sits on the line of sight of the straight view, so from the front the page shows the picture with its own proportions
  const on = z[k] > -32768, z0 = on ? z[k] / 32 / S : -.5, zz = z0 > 0 ? z0 + 1.7 * z0 * z0 / (z0 + .02) * headW((i * 6 - 1080) / S, (1440 - j * 6) / S) : z0, near = (8.4 - zz) / 8.4; pos.set([(i * 6 - 1080) / S * near, .12 + ((1440 - j * 6) / S - .12) * near, zz], k * 3); uv.set([(i * 6 + .5) / 2160, 1 - (j * 6 + .5) / 2880], k * 2);
  if (i < GW - 1 && j < GH - 1 && [k, k + 1, k + GW, k + GW + 1].every(n => z[n] > -32768)) idx.push(k, k + GW, k + 1, k + 1, k + GW, k + GW + 1);
}
const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();

// the relief as a texture, so nose, brows and chin cast real shadows on the face
const hf = new Uint16Array(GW * GH); for (let k = 0; k < z.length; k++) hf[k] = THREE.DataUtils.toHalfFloat(z[k] > -32768 ? z[k] / 32 : -400);
const relief = new THREE.DataTexture(hf, GW, GH, THREE.RedFormat, THREE.HalfFloatType); relief.minFilter = relief.magFilter = THREE.LinearFilter; relief.needsUpdate = true;
// lids as measured on the picture (photo pixels): upper and lower edge for every column of both eyes
const LID0 = 920, LIDN = 260, lids = new Float32Array(LIDN * 4), edges = [[[[941.47, 578.1], [948.15, 571.95], [957.6, 566.03], [965.18, 562.95], [975.22, 562.12], [984.6, 563.33], [992.32, 566.7], [1000.05, 571.95], [1008.53, 581.03]], [[941.55, 578.85], [948.9, 583.86], [958.5, 588.65], [965.93, 591.2], [975.53, 592.92], [984.53, 591.73], [992.1, 588.49], [999.82, 585.66], [1008.53, 581.92]]], [[[1094.78, 578.62], [1101.68, 572.7], [1110.3, 566.78], [1118.7, 562.28], [1126.95, 560.4], [1135.05, 560.03], [1143, 561.45], [1150.95, 564.6], [1159.12, 569.55], [1165.95, 573.67]], [[1094.7, 579.53], [1101.3, 582.87], [1109.62, 585.1], [1117.95, 587.75], [1126.35, 589.78], [1134.68, 590.08], [1143, 588.28], [1151.25, 584.2], [1159.5, 579.28], [1166.03, 574.5]]]];
for (const [up, lo] of edges) for (let i = 0; i < LIDN; i++) { const x = LID0 + i, at = q => { let k = 1; while (k < q.length - 1 && q[k][0] < x) k++; const [a, b] = [q[k - 1], q[k]], f = (x - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * f; }; if (x > up[0][0] && x < up[up.length - 1][0]) lids.set([at(up) - 500, at(lo) - 500, 1, 1], i * 4); }
for (let n = 0; n < 6; n++) for (let i = 1, s = lids.slice(); i < LIDN - 1; i++) if (s[i * 4 - 2] && s[i * 4 + 6]) for (const c of [0, 1]) lids[i * 4 + c] = (s[i * 4 + c - 4] + 2 * s[i * 4 + c] + s[i * 4 + c + 4]) / 4;
const lidMap = new THREE.DataTexture(Uint16Array.from(lids, THREE.DataUtils.toHalfFloat), LIDN, 1, THREE.RGBAFormat, THREE.HalfFloatType); lidMap.minFilter = lidMap.magFilter = THREE.LinearFilter; lidMap.needsUpdate = true;
for (let n = 0; n < 60; n++) { const c = lids.slice(); for (let i = 1; i < LIDN - 1; i++) if (c[i * 4 + 2] && c[i * 4 - 2] && c[i * 4 + 6]) for (const k of [0, 1]) lids[i * 4 + k] = (c[i * 4 + k] * 2 + c[i * 4 - 4 + k] + c[i * 4 + 4 + k]) / 4; }      // smooth lid lines
lidMap.image.data.set(Uint16Array.from(lids, THREE.DataUtils.toHalfFloat)); lidMap.needsUpdate = true;
const [iris, white, glint, lid, chin] = await Promise.all(['iris', 'eye-white', 'eye-glint', 'eye-lid', 'chin'].map(n => again(() => new THREE.TextureLoader().loadAsync(`assets/${n}.png`)))); for (const t of [iris, white, glint, lid]) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }
chin.colorSpace = THREE.NoColorSpace;
// the robot inside loads after the portrait, so the page opens as fast as before
const none = new THREE.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true;
const u = { cut: { value: new THREE.Vector2(-1, 1) }, foot: { value: 0 }, dark: { value: 1 }, bot: { value: none }, botLight: { value: none }, botDepth: { value: none }, lens: { value: new THREE.Vector4(0, 0, 0, 0) }, look: { value: new THREE.Vector2() }, chin: { value: chin }, iris: { value: iris }, white: { value: white }, glint: { value: glint }, lid: { value: lid }, lidMap: { value: lidMap }, blink: { value: 0 }, gaze: { value: new THREE.Vector2() },  relief: { value: relief }, sun: { value: new THREE.Vector3(0, 0, 1) }, map: { value: map }, t: { value: 0 }, head: { value: new THREE.Vector2() }, light: { value: new THREE.Vector2() } };
// the head turns further than the body, about the neck; the chest breathes
const pose = `uniform float t; uniform vec2 head;
vec3 turn(vec3 p, float w){ vec3 c = vec3(-.01, .72, -.26); p -= c; float a = head.x*w, b = head.y*w; p.xz = mat2(cos(a), -sin(a), sin(a), cos(a))*p.xz; p.yz = mat2(cos(b), sin(b), -sin(b), cos(b))*p.yz; return p+c; }
float hw(vec3 p){ return smoothstep(.76, 1.02, p.y)*smoothstep(.75, .45, abs(p.x)); }
vec3 breathe(vec3 p){ return p; }      // the figure is solid: face, neck and shirt never move against each other
`;
const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, defines: { SHADE: '.26', LOD: small ? '3.9' : '4.9' },
  vertexShader: `${pose} varying vec2 q; varying vec3 n, v; varying float sx;
  void main(){ q = uv; sx = hw(position)*(normalMatrix*(turn(vec3(1., 0., 0.), 1.)-turn(vec3(0.), 1.))).z; float w = hw(position); vec3 p = turn(breathe(position), w); vec3 m = turn(normal, w)-turn(vec3(0.), w);
    vec4 e = modelViewMatrix*vec4(p, 1.); n = normalMatrix*m; v = -e.xyz; gl_Position = projectionMatrix*e; }`,
  // the approved picture as it is; only the irises slide, the lids close and hair and shirt get a violet edge. Looking straight ahead the eyes are the photo itself
  fragmentShader: `uniform sampler2D map, iris, white, glint, lid, lidMap, chin; uniform vec2 cut; uniform float foot, dark, blink, t; uniform vec2 gaze, head, look; uniform sampler2D bot, botLight, botDepth; uniform vec4 lens; varying vec2 q; varying vec3 n, v; varying float sx;
  vec3 at(sampler2D s, vec2 p){ vec2 k = clamp((p-vec2(190., 585.))/vec2(330., 60.), .002, .998); return texture2D(s, vec2(k.x, 1.-k.y)).rgb; }
  vec3 eyeball(vec2 p, vec2 g, bool lf){ vec2 d = p-(lf ? vec2(250.3, 610.4) : vec2(462., 606.7))-g; float R = lf ? 20.7 : 20.; d.x /= 1.-.09*abs(g.x)/10.; vec2 k = clamp(d/R/1.3*.5+.5, .01, .99);
    return mix(at(white, p), texture2D(iris, vec2((k.x+(lf ? 0. : 1.))*.5, 1.-k.y)).rgb, 1.-smoothstep(.93, 1.07, length(d)/R)); }
  float shade(vec2 p){ vec2 k = clamp((p-vec2(100., 780.))/vec2(560., 420.), .002, .998); float d = max(0., (texture2D(chin, vec2(k.x, 1.-k.y)).g-.25)*200.); return SHADE*exp(-d/34.); }
  float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1., 0.)), f.x), mix(hash(i+vec2(0., 1.)), hash(i+1.), f.x), f.y); }
  float fbm(vec2 p){ return vn(p)*.55+vn(p*2.1+7.)*.29+vn(p*4.3+3.)*.16; }
  float A(vec2 p){ return textureLod(map, p, LOD).a; }
  void main(){ vec2 w = vec2(q.x, 1.-q.y)*vec2(2160., 2880.), P = w/.75-vec2(1050., 150.);
    vec4 ld = texture2D(lidMap, vec2((w.x-920.+.5)/260., .5)); float on = step(.99, ld.b), yt = ld.r+500., yb = ld.g+500., f = clamp(blink, 0., 1.), yl = mix(yt, yb-.2, f), ball = 0.;
    vec4 c = texture2D(map, q); vec3 o = c.rgb; if (on > .5 && w.y < yb+.6 && w.y > yt-2.) ball = smoothstep(-.8, .8, w.y-yl)*smoothstep(-.6, .5, yb-w.y);
    if (ball > 0.) { vec2 g = vec2(gaze.x, -gaze.y)/.75; bool lf = P.x < 356.; vec3 g0 = at(glint, P), rest = o-eyeball(P, vec2(0.), lf)-g0;        // rest: what is left of the photo after the layers, so gaze 0 gives the photo back exactly
      vec3 e = eyeball(P, g, lf)+at(glint, P-g*.45)+rest*exp(-dot(g, g)*.35); e *= min(1., mix(.25, 1., smoothstep(-.5, 6., w.y-yl))/mix(.25, 1., smoothstep(-.5, 6., w.y-yt))); c.rgb = mix(c.rgb, max(e, 0.), ball); }
    if (f > .001 && P.x > 191. && P.x < 519. && P.y > 586. && P.y < 644.) { vec2 k = (P-vec2(190., 585.))/vec2(330., 60.); vec4 L = texture2D(lid, vec2(k.x, 1.-k.y)); float ends = P.x < 356. ? smoothstep(205.5, 224., P.x)*smoothstep(294.5, 280., P.x) : smoothstep(410., 426., P.x)*smoothstep(504., 484., P.x), far = smoothstep(.25, .85, f), over = on > .5 ? mix(far*(1.-smoothstep(-.7, .7, w.y-yl)), mix(smoothstep(0., .30, f), 1., smoothstep(-1.5, .5, w.y-yt))*(1.-smoothstep(-.7, .7, w.y-yl)), ends) : far;
      vec3 skin = L.rgb; if (on > .5) { float m = clamp((w.y-yt)/max(yb-yt, 1.), 0., 1.); skin *= mix(1., .80-.20*(1.-smoothstep(0., .30, m))+.13*exp(-pow((m-.52)/.24, 2.))-.16*smoothstep(.70, 1., m), smoothstep(.1, .7, f)); } c.rgb = mix(c.rgb, skin, L.a*over);
      if (on > .5) { bool lf = P.x < 356.; float e = lf ? (P.x-205.)/92. : (P.x-410.)/96., tp = smoothstep(0., .22, e)*smoothstep(1.02, .72, e), d = w.y-yl+.6, h = (.9+1.5*tp)*(.95+.05*sin(P.x*1.3))*(1.+.95*smoothstep(.35, 1., f)*(d > 0. ? 1.5 : .8)); c.rgb *= 1.-.86*exp(-d*d/(h*h))*smoothstep(.0, .10, f)*(.25+.75*tp); } }      // lash line, thicker in the middle
    // soft shadow of the jaw on the neck; it slides with the head and never touches the face
    if (P.x > 100. && P.x < 660. && P.y > 780. && P.y < 1200.) { vec2 k = (P-vec2(100., 780.))/vec2(560., 420.); float m = texture2D(chin, vec2(k.x, 1.-k.y)).r; if (m > .003) c.rgb *= mix(vec3(1.), vec3(1.)-vec3(.86, 1., 1.05)*shade(P-vec2(head.x*330., head.y*420.)), m); }
    // violet light from behind: a thin edge on hair and shirt only, never on skin
    vec2 s = vec2(14./2160., 14./2880.), d = vec2(A(q-vec2(s.x, 0.))-A(q+vec2(s.x, 0.)), A(q-vec2(0., s.y))-A(q+vec2(0., s.y))); float rim = pow(clamp((1.-A(q))*1.9, 0., 1.), 2.), side = dot(normalize(d+1e-5), normalize(vec2(.75, .55)));
    rim *= (1.-smoothstep(1., 1.05, w.y/505.)+smoothstep(1., 1.06, w.y/830.))*(1.-smoothstep(.03, .10, c.r-c.b)); c.rgb += vec3(.30, .10, .95)*rim*(.16+.60*smoothstep(-.4, .9, side));
    // x-ray: inside the lens the skin and cloth turn to a faint violet ghost and the robot shows, set a little deeper than the skin
    // no drawn outline: the skin thins out unevenly, like light passing through it, until the robot is clear
    if (lens.z > 1. || cut.x > 0.) { float r = cut.x > 0. ? .75+(gl_FragCoord.x-cut.x)/cut.y : distance(gl_FragCoord.xy, lens.xy)/lens.z;
      if (r < 1.25) { float n = fbm(q*vec2(30., 40.)+vec2(t*.05, -t*.04)), in_ = 1.-smoothstep(.50, 1., r+(n-.5)*.34); in_ *= cut.x > 0. ? 1. : lens.w;
        float dp = texture2D(botDepth, q).r; vec2 k = q+vec2(look.x, look.y*.75)*.0065*(1.-dp); vec4 B = texture2D(bot, k); vec3 G = texture2D(botLight, k).rgb; float lum = dot(o, vec3(.3, .6, .1));
        vec3 x = vec3(.006, .003, .016)+vec3(.30, .13, .75)*(sqrt(max(lum, 0.))*.17+pow(clamp((1.-A(q))*1.7, 0., 1.), 2.)*.55); x = mix(x, B.rgb*1.25, B.a); x += G*vec3(.72, .50, 1.1)*(.82+.14*sin(t*1.7)+.22*pow(.5+.5*sin(q.y*26.+t*2.6), 6.));
        c.rgb = mix(c.rgb*mix(vec3(1.), vec3(.80, .66, .98), smoothstep(0., .5, in_)), x, in_); } }
    c.rgb *= dark; float a = c.a*mix(smoothstep(0., .15, q.y), 1., foot); if (a < .02) discard; gl_FragColor = vec4(c.rgb, a);
    #include <colorspace_fragment>
  }` });
const mesh = new THREE.Mesh(geo, mat); body.add(mesh);

// sides and back of the head, seen when it turns
{ const P = new Int16Array(bbuf), NP = 97, NY = P.length / 3 / NP, p = new Float32Array(P.length), t = new Float32Array(NY * NP * 2), f = [];
  for (let k = 0; k < NY * NP; k++) { p.set([(P[k * 3] - 1080) / S, (1440 - P[k * 3 + 1]) / S, P[k * 3 + 2] / S], k * 3); const i = k % NP, j = (k - i) / NP; t.set([i / (NP - 1), 1 - j / (NY - 1)], k * 2); if (i < NP - 1 && j < NY - 1) f.push(k, k + 1, k + NP, k + 1, k + NP + 1, k + NP); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(t, 2)); g.setIndex(f); g.computeVertexNormals();
  const back = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...u, map: { value: bmap } }, side: THREE.FrontSide, transparent: true, depthWrite: false,   // always behind the portrait
   
    vertexShader: `${pose} varying vec2 q; varying vec3 n, v; void main(){ q = uv; float w = hw(position); vec3 p = turn(breathe(position), w), m = turn(normal, w)-turn(vec3(0.), w); vec4 e = modelViewMatrix*vec4(p, 1.); n = normalMatrix*m; v = -e.xyz; gl_Position = projectionMatrix*e; }`,
    fragmentShader: `uniform sampler2D map; uniform vec2 light; varying vec2 q; varying vec3 n, v; void main(){ vec4 c = texture2D(map, q); vec3 N = normalize(n), V = normalize(v);
      float hair = (1.-c.a)*2., nv = max(dot(N, V), 0.);
      vec3 key = normalize(vec3(-.7+light.x*.8, .6+light.y*.5, .9)); vec3 col = c.rgb*(.70+.52*max(dot(N, key), 0.)); col += vec3(.30, .10, .95)*pow(1.-nv, 5.)*.03*(1.-hair)*smoothstep(-.1, .9, N.x); gl_FragColor = vec4(col, smoothstep(.0, .30, nv));
      #include <colorspace_fragment>
    }` })); back.renderOrder = -1; body.add(back); }

let W, H, free, fit; const size = () => { const w0 = innerWidth, h0 = canvas.clientHeight; if (w0 === W && h0 === H) return; W = w0; H = h0; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(W, H, false); cam.aspect = W / H; const tall = W < H; cam.position.z = 8.4; fit = tall ? 8.4 / 10.2 : 1; free = tall ? .28 : Math.min(1.9, W / H * 1.05); body.position.set(0, -.12, 0); };
// put a point of the picture (2160x2880 pixels) at a point of the screen (-1..1), at size s. Only the finished view moves, so the face keeps its proportions
const HALF = Math.tan(12 * Math.PI / 180) * 8.4, view = { fx: 1080, fy: 1347, nx: 0, ny: 0, s: 1 };
const place = (px, py) => [(px - 1080) / S, (1440 - py) / S - .12];
function frame() {
  cam.updateProjectionMatrix(); const e = cam.projectionMatrix.elements, [X, Y] = place(view.fx, view.fy), k = view.s * fit; e[0] *= k; e[5] *= k; e[8] = X * k / (HALF * cam.aspect) - view.nx; e[9] = Y * k / HALF - view.ny; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
}
const toScreen = (px, py) => { const [X, Y] = place(px, py), [A, B] = place(view.fx, view.fy), k = view.s * fit; return [((X - A) * k / (HALF * cam.aspect) + view.nx + 1) / 2 * W, (1 - (Y - B) * k / HALF - view.ny) / 2 * H]; };
addEventListener('resize', size); size();
const tex = async (n, srgb) => { const t = await again(() => new THREE.TextureLoader().loadAsync(`assets/${n}.webp`)); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; renderer.initTexture(t); return t; };
const robot = Promise.all([tex(`robot18${small ? '-sm' : ''}`, 1), tex(`robot18-light${small ? '-sm' : ''}`, 1), tex('robot18-depth')]).then(([b, l, d]) => { u.bot.value = b; u.botLight.value = l; u.botDepth.value = d; xray.ready = true; });
// the lens follows the mouse, opens when it moves over the page and closes when it leaves.
// Touch: a finger may land anywhere on the screen. The lens is larger and rises above the finger so the finger does not hide it. Holding still first and then moving explores the body without scrolling.
const xray = { ready: false, on: false, x: 0, y: 0, px: 0, py: 0, r: 0, off: 0, touch: false, down: false, t0: 0, sx: 0, sy: 0, mode: '', lift: 0, up: 0, live: true, auto: null, last: -9 }, HOLD = 150;
const shut = () => { xray.on = false; aim.set(0, 0); };
const spot = (e, touch) => { if (!xray.live) return; xray.last = u.t.value; const b = canvas.getBoundingClientRect(); xray.touch = touch; xray.px = e.clientX - b.left; xray.py = e.clientY - b.top; if (xray.r < .02) { xray.x = xray.px; xray.y = xray.py; xray.lift = 0; } xray.on = true; clearTimeout(xray.off); };
addEventListener('pointermove', e => { if (e.pointerType !== 'touch') spot(e, false); }); addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') spot(e, false); });
document.documentElement.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') shut(); });
const stage = canvas.parentElement;
// The robot shows while the finger is on the picture from the moment it lands, follows it, and is gone the moment it lifts. A swipe up or down scrolls as well; sideways, or after a short rest, the page stays put
const drop = () => { xray.down = false; if (xray.touch) { xray.quick = true; shut(); } };
document.addEventListener('touchstart', e => { const l = xray; if (e.touches.length > 1) return drop(); if (!l.live || e.target.closest('input, textarea')) return; const p = e.touches[0]; l.down = true; l.t0 = performance.now(); l.sx = p.clientX; l.sy = p.clientY; l.mode = ''; l.up = 0; l.quick = false; l.link = !!e.target.closest('a, button'); if (l.r < .06) l.r = 0; if (!l.link) spot(p, true); }, { passive: true });
const moved = e => { const p = e.touches[0], l = xray; if (e.touches.length > 1 || !l.live || !l.down) return; const dx = p.clientX - l.sx, dy = p.clientY - l.sy;
  // sideways, after a short rest, or downwards at the very top there is nothing to scroll: the finger only moves the lens
  if (!l.mode && (Math.hypot(dx, dy) > 3 || performance.now() - l.t0 > HOLD)) l.mode = performance.now() - l.t0 > HOLD || Math.abs(dx) > Math.abs(dy) * 1.2 || (dy > 0 && scrollY <= 1) ? 'look' : 'scroll';
  if (l.mode === 'look' && e.cancelable) e.preventDefault(); if (l.mode) { l.link = false; aim.set(p.clientX / W * 2 - 1, 1 - p.clientY / H * 2); } if (!l.link) spot(p, true); };
let armed = false; const arm = on => { if (on === armed) return; armed = on; document[on ? 'addEventListener' : 'removeEventListener']('touchmove', moved, { passive: false }); }; arm(true);      // past the portrait the browser scrolls without asking the page
for (const n of ['touchend', 'touchcancel']) document.addEventListener(n, e => { if (!e.touches.length) drop(); });
stage.addEventListener('contextmenu', e => { if (xray.touch) e.preventDefault(); });
function animateLens(dt) {
  // while the visitor's hand is away, the journey itself opens the robot at the part it talks about
  const auto = xray.auto && u.t.value - xray.last > 1.6 ? xray.auto : null; if (auto) { const [x, y] = toScreen(auto[0], auto[1]); xray.px = x; xray.py = y; if (xray.r < .02) { xray.x = x; xray.y = y; } xray.on = true; xray.quick = false; xray.lift = xray.up = 0; } else if (xray.wasAuto) xray.on = xray.live && u.t.value - xray.last < .2; xray.wasAuto = !!auto; xray.big = (xray.big || 0) + ((auto ? auto[2] : 0) - (xray.big || 0)) * (1 - Math.exp(-dt * 5));
  const l = xray, k = 1 - Math.exp(-dt * 16), pr = renderer.getPixelRatio(), size = (l.touch ? Math.min(H * .165, W * .36) : Math.min(H * .118, W * .23)) * (1 + xray.big);
  if (l.down && performance.now() - l.t0 > HOLD) l.up = 1; l.lift += (l.up - l.lift) * (1 - Math.exp(-dt * 9)); l.x += (l.px - l.x) * k; l.y += (l.py - (l.touch ? l.lift * size * .5 : 0) - l.y) * k; l.r += ((l.on && l.ready ? 1 : 0) - l.r) * (1 - Math.exp(-dt * (l.quick && !l.on ? 34 : l.touch && l.on ? 15 : 7))); if (l.quick && !l.on && l.r < .06) l.r = 0;
  const R = size * (1 + (calm ? 0 : .012 * Math.sin(u.t.value * 2.1))); u.lens.value.set(l.x * pr, (H - l.y) * pr, l.r < .01 ? 0 : R * pr * (.35 + .65 * l.r), l.r); u.look.value.copy(look).multiplyScalar(l.wasAuto || u.cut.value.x >= 0 ? 0 : 1);
}
const aim = new THREE.Vector2(), look = new THREE.Vector2(); addEventListener('pointermove', e => aim.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2)); document.addEventListener('pointerleave', () => aim.set(0, 0));
// living eyes: they reach the mouse before the head does, rest on the visitor when it is still, make tiny jumps and blink
const eyes = { x: 0, y: 0, jx: 0, jy: 0, next: 1, blinkAt: 1.8, b: -1, moved: -9, px: 0, face: new THREE.Vector3() };
function animateEyes(dt, view) {
  const T = u.t.value, e = eyes; if (Math.abs(aim.x - e.px) > .004) { e.moved = T; e.px = aim.x; }
  e.face.set(-.04, .96, .3).applyMatrix4(body.matrixWorld).project(cam); const follow = THREE.MathUtils.clamp(3.2 - (T - e.moved), 0, 1), far = Math.random() < .22;
  if (!calm && T > e.next) { e.jx = (Math.random() - .5) * (far ? 7 : 1.1); e.jy = (Math.random() - .5) * (far ? 1.6 : .5); e.next = T + (far ? .7 : .5 + Math.random() * 1.9); }
  const mx = Math.tanh((aim.x - e.face.x) * 1.5) * 8, my = Math.tanh((aim.y - e.face.y) * 1.1) * 3.4, still = 1 - follow;
  const gx = THREE.MathUtils.clamp(mx * follow + (-view * 14 + e.jx) * still, -8, 8), gy = THREE.MathUtils.clamp(my * follow + (-look.y * .8 + e.jy) * still, -3.4, 3.2), jump = Math.abs(gx - e.x);
  const k = 1 - Math.exp(-dt * (jump > 2 ? 22 : 13)); e.x += (gx - e.x) * k; e.y += (gy - e.y) * k; u.gaze.value.set(e.x, e.y);
  if (!calm && T > e.blinkAt) { e.b = 0; e.blinkAt = T + (Math.random() < .15 ? .42 : 2.4 + Math.random() * 3.6); }
  if (e.b >= 0) { e.b += dt; const b = e.b; u.blink.value = b < .085 ? Math.pow(b / .085, 1.6) : b < .115 ? 1 : Math.pow(Math.max(0, 1 - (b - .115) / .23), 1.9); if (b > .35) { e.b = -1; u.blink.value = 0; } }
}

export const portrait = { renderer, canvas, stage, u, eyes, xray, robot, view, aim, look, small, toScreen, arm, pose: { body: 0, tilt: 0 }, get W() { return W; }, get H() { return H; }, get fit() { return fit; },
  tick(dt) { look.lerp(aim, (1 - Math.exp(-dt * 5)) * .8); u.t.value += dt; },
  draw(dt) {
    const o = portrait.pose; frame(); body.rotation.set(o.tilt, o.body, 0); body.updateMatrixWorld(); const v = 0; u.head.value.set(0, 0);      // the road turns the whole figure as one solid thing; in the face only the irises and the lids move
    animateEyes(dt, v); animateLens(dt); if (window.eyeHold) { u.gaze.value.set(eyeHold[0], eyeHold[1]); u.blink.value = eyeHold[2]; }
    renderer.render(scene, cam);
  } };
