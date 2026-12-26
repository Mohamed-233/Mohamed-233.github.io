// the road: one camera that never cuts. Every part of the scroll says where it is, which world it sees and which words stand beside it
import * as THREE from 'three';
import { again, get } from './net.js';
import { portrait } from './portrait.js';
import { room, makeWatch, WATCH } from './watch.js';
import { studio, brushed, EYE, makeHead, lerp, clamp, ease } from './worlds.js';
import { makeMovement } from './movement.js';
import { makeFinale } from './finale.js';
import { contact, listen } from './contact.js';
import { makeMind, loadHead } from './mind.js';
import { sound } from './sound.js';
const { renderer, view, xray, aim, look, small, u } = portrait, $ = s => document.querySelector(s), S = 774, HALF = Math.tan(12 * Math.PI / 180) * 8.4, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const loader = new THREE.TextureLoader(), projects = await get('projects.json').then(r => r.json());
const seg = (t, a, b) => ease((t - a) / (b - a)), lin = (t, a, b) => clamp((t - a) / (b - a));
const slow = (x, k = .74) => { const i = Math.floor(x), f = x - i; return i + lerp(f, f * f * f * (f * (f * 6 - 15) + 10), k); };      // lingers at every stop but never stands still
// a smooth curve through keys [t, value], without overshoot
const curve = keys => { const n = keys.length, X = keys.map(k => k[0]), Y = keys.map(k => k[1]), d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i])); for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] * .4 : i === n - 1 ? d[n - 2] * .4 : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); return t => { if (t <= X[0]) return Y[0]; if (t >= X[n - 1]) return Y[n - 1]; let i = 0; while (t > X[i + 1]) i++; const h = X[i + 1] - X[i], s = (t - X[i]) / h, s2 = s * s, s3 = s2 * s; return Y[i] * (2 * s3 - 3 * s2 + 1) + h * m[i] * (s3 - 2 * s2 + s) + Y[i + 1] * (3 * s2 - 2 * s3) + h * m[i + 1] * (s3 - s2); }; };

// ---------- the words ----------
const SKILLS = [
  ['Machine learning', 'I train models, test them on data they have never seen, and show why they decide.', ['scikit-learn', 'XGBoost', 'PyTorch', 'NumPy', 'pandas']],
  ['Reasoning and search', 'An ontology that infers the answer. A* written by hand, on real streets.', ['OWL', 'Protégé', 'HermiT', 'A* and Dijkstra', 'Naive Bayes']],
  ['Web and 3D', 'Interfaces people can use, and scenes that run live in the browser.', ['React', 'TypeScript', 'Tailwind', 'Three.js', 'Blender']],
  ['Backend', 'APIs, databases, and tests that run on every push.', ['Flask', 'FastAPI', 'SQL', 'Docker', 'GitHub Actions']]];
const MIND = [
  { h: 'Third-year AI student', p: 'I take an idea from the algorithm to a working product. Computers and Information, Artificial Intelligence, at Innovation University.', stats: [['2028', 'expected graduation'], ['B2', 'English, with native Arabic']] },
  { h: 'Certificates', p: 'Artificial Intelligence, Level 1, at the National Telecommunication Institute. And a certificate for presenting my project at the 3rd Course Project Fair, December 2026.', stats: [['120', 'hours of AI training']] },
  { h: 'I write the algorithm first', p: 'I wrote Naive Bayes from scratch, then built a help desk on it. My A* search is checked against Dijkstra on random routes.', stats: [['98.3%', 'Naive Bayes test accuracy'], ['400', 'random routes compared']] },
  { h: 'Every model gets tested', p: 'Each dial is one of my models, tested on records it was not trained on. I compare them side by side, then keep the one that earns it.', stats: [['97.7%', 'best of six models'], ['22', 'classes to tell apart']] },
  { h: 'My toolbox', p: 'Python, Java, JavaScript, TypeScript and SQL. Git, Docker, pytest and GitHub Actions, so every push is tested.', stats: [['3', 'products built end to end'], ['1,292', 'restaurants in the SaveBite catalogue']] },
  { h: 'Ready for the next one', p: 'I am looking for an internship in AI, machine learning or software engineering.', stats: [] }];

// ---------- the road, measured in screens ----------
const n = projects.length, ns = SKILLS.length, K = { skills: 1.2, step: 1.1 }; K.zoom = K.skills + (ns - 1) * K.step + .35; K.near = K.zoom + 1.35; K.turn = K.near - .15; K.open = K.turn + .85; K.dive = K.open + .46; K.in = K.dive + 1.0; K.first = K.in + .55; K.each = 1.2; K.last = K.first + (n - 1) * K.each; K.up = K.last + .55; K.out = K.up + 1.25; K.shut = K.out + .15; K.back = K.shut + .42; K.arm = K.back + .55; K.face = K.arm + 1.35; K.full = K.face + 1.75; K.eye = K.full + .25; K.through = K.eye + 1.45; K.mind = K.through + 1.25; K.each2 = 1.15; K.leave = K.mind + (MIND.length - 1) * K.each2 + 1.35; K.human = K.leave + 1.7; K.name = K.human + 1.25; K.end = K.name + .45;
$('#road').style.height = `${(K.end + 1) * 100}vh`;
// Phones: the address bar comes and goes while scrolling. The road is measured by the tallest screen and never changes; only the words step above the bar
let cur = 0, vel = 0, jumped = true, T = 0, STEP = 0;
let calmFor = 0, lastTo = 0, pull = 0, held = 0, leftAt = -9;
const unit = () => portrait.H, bar = () => { const h = Math.max(0, Math.round(portrait.H - innerHeight)); document.documentElement.style.setProperty('--bar', `${h < portrait.H * .3 ? h : 0}px`); };      // more than that is the keyboard
addEventListener('resize', () => { const at = cur; if (unit() !== bar.h) { if (bar.h && small) { scrollTo(0, at * unit()); jumped = true; } bar.h = unit(); } bar(); }); visualViewport?.addEventListener('resize', bar); bar.h = unit(); bar();
const words = [], esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
let count = 0; const split = (s, step = 1) => esc(s).split(' ').map(w => `<span class="m"><i style="--i:${(count += step).toFixed(1)}">${w}</i></span>`).join(' '), soft = (s, cls = '') => `<p class="${cls}">${esc(s).split(' ').map(w => `<i class="s" style="--i:${(count += .28).toFixed(1)}">${w}</i>`).join(' ')}</p>`;
const say = (cls, build, at, stay) => { count = 0; const e = document.createElement('section'); e.className = 'w ' + cls; e.innerHTML = build(); $('#words').append(e); words.push({ e, at, stay, nums: [...e.querySelectorAll('[data-n]')].map(q => [q, q.dataset.n]) }); };
const stats = a => a.length ? `<div class="stats">${a.map(([v, l]) => `<div><b><span class="m"><i data-n="${esc(v)}" style="--i:${(count += 2).toFixed(1)}">${esc(v)}</i></span></b>${soft(l)}</div>`).join('')}</div>` : '', side = i => i % 2 ? 'right' : 'left';
say('hero', () => soft('AI and Python developer'), 0, .42);
SKILLS.forEach(([h, t, l], i) => say('skill ' + side(i), () => `<h2>${split(h)}</h2>${soft(t)}<ul>${l.map(x => `<li><span class="m"><i style="--i:${(count += 1.3).toFixed(1)}">${esc(x)}</i></span></li>`).join('')}</ul>`, K.skills + i * K.step, .36));
say('low', () => `<h2>${split('What I do with my time')}</h2>`, K.open - .30, .26);
projects.forEach((p, i) => say('project left', () => `<h2>${split(p.name)}</h2>${soft(p.text)}<div class="n" style="--c:${esc(p.color)}"><span class="m"><i data-n="${esc(p.number)}" style="--i:${count += 1}">${esc(p.number)}</i></span></div>${soft(p.numberText)}${soft(p.tools, 'tools')}${/^https:/.test(p.link) ? `<a class="go" href="${esc(p.link)}" target="_blank" rel="noopener">See the code</a>` : ''}`, K.first + i * K.each, .37));
say('low', () => `<h2>${split('Now look inside my head')}</h2>`, K.face - .02, .34);
MIND.forEach((m, i) => say('mind ' + side(i), () => `<h2>${split(m.h)}</h2>${soft(m.p)}${stats(m.stats)}`, K.mind + i * K.each2, .36));
say('end', () => contact(split, soft), K.end, .5); listen(words.at(-1).e, () => W.finale?.cheer());
const goal = { 0: 0, skills: K.skills, projects: K.first, mind: K.mind, contact: K.end };
// numbers count up when they come in
const roll = (q, text) => { const m = text.match(/[\d,.]+/); if (!m || still) return; const v = +m[0].replace(/,/g, ''), dec = (m[0].split('.')[1] || '').length, t0 = performance.now(), f = now => { const k = 1 - Math.pow(1 - clamp((now - t0 - 250) / 1300), 4); q.textContent = text.replace(m[0], (v * k).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: m[0].includes(',') })); if (k < 1) requestAnimationFrame(f); else q.textContent = text; }; if (!/^20\d\d$/.test(text) && v > 9) requestAnimationFrame(f); };

// ---------- light and glow of the worlds: drawn apart, then laid over the portrait ----------
const RT = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, ...o }), full = RT({ samples: 4 }), b1 = RT({ depthBuffer: false }), b2 = RT({ depthBuffer: false });
const flat = new THREE.Camera(), page = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); page.frustumCulled = false; const pages = new THREE.Scene(); pages.add(page);
const pass = (uniforms, frag, o = {}) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 v; ' + frag, ...o });
const bright = pass({ m: { value: full.texture }, px: { value: new THREE.Vector2() } }, 'uniform sampler2D m; uniform vec2 px; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1. : 1., (i == 0 || i == 2) ? -1. : 1.); vec3 s = min(texture2D(m, v+o*px).rgb, vec3(3.)); c += s*smoothstep(1.05, 2.6, max(s.r, max(s.g, s.b))); } gl_FragColor = vec4(c*.25, 1.); }');
const blur = pass({ m: { value: null }, d: { value: new THREE.Vector2() } }, 'uniform sampler2D m; uniform vec2 d; void main(){ vec3 c = texture2D(m, v).rgb*.16; float w = .145; for (int i = 1; i < 6; i++) { c += (texture2D(m, v+d*float(i)).rgb+texture2D(m, v-d*float(i)).rgb)*w; w *= .72; } gl_FragColor = vec4(c, 1.); }');
const over = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const lay = pass({ m: { value: full.texture }, b: { value: b1.texture }, a: { value: 1 }, dark: { value: 0 }, gb: { value: 1 }, hole: { value: 0 }, dial: { value: new THREE.Matrix3() }, lid: { value: new THREE.Vector3(0, 0, 1) } }, `uniform sampler2D m, b; uniform float a, dark, gb; uniform float hole; uniform mat3 dial; uniform vec3 lid; vec3 film(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
  void main(){ vec4 c = texture2D(m, v); float k = clamp(c.a, 0., 1.); vec3 g = texture2D(b, v).rgb*gb; vec3 r = film(c.rgb/max(k, .001)*.82)*k; g = film(g*.42); r = r+g*(1.-r); float vg = 1.-dark*smoothstep(.35, .95, length(v-.5)); r = pow(r*vg, vec3(1./2.2)); r += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)))*43758.5453)-.5)/255.*k; k = max(k, max(g.r, max(g.g, g.b))); float o = a; if (hole > 0.) { vec3 h = dial*vec3(v*2.-1., 1.); float q = dot(h.xy/h.z, lid.xy); r *= mix(.07, 1., smoothstep(q-.55, q+.55, lid.z*3.2-1.6)); o *= h.z > 0. ? 1.-smoothstep(1.032, 1.044, length(h.xy/h.z)) : 0.; } gl_FragColor = vec4(r, k)*o; }`, over);
const veil = pass({ a: { value: 1 }, c: { value: new THREE.Vector3() } }, 'uniform float a; uniform vec3 c; void main(){ gl_FragColor = vec4(c*a, a); }', { ...over }), fade = pass({ a: { value: 1 } }, 'uniform float a; void main(){ gl_FragColor = vec4(0., 0., 0., a); }', { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
const shade = pass({ a: { value: 1 } }, 'uniform float a; void main(){ gl_FragColor = vec4(0., 0., 0., a); }', { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), OUT = [1131.5, 567.5], DAWN = 3.9, LIDS = curve([[1.15, 1], [1.50, .70], [1.78, .84], [2.30, .26], [2.62, .10], [2.95, 0], [3.38, 0], [3.47, 1], [3.51, 1], [3.66, .22], [3.80, 0]]); let dawn = DAWN;      // dawn: seconds since the light began to rise
const line = pass({ x: { value: 0 }, a: { value: 0 }, asp: { value: 1 }, t: { value: 0 } }, 'uniform float x, a, asp, t; void main(){ float d = abs(v.x-x)*asp; float k = (exp(-d*700.)*.9+exp(-d*46.)*.30)*a*smoothstep(0., .22, v.y)*smoothstep(1., .78, v.y)*(.85+.15*sin(v.y*30.+t*5.)); gl_FragColor = vec4(vec3(.72, .55, 1.)*k, k*.6); }', over);
// the wrist of the picture in two layers: hand below the watch, sleeve and trousers above it. It goes out of focus as the camera comes close, like a real lens
const [w0, w1, w2] = await Promise.all([0, 1, 2].map(i => again(() => loader.loadAsync(`assets/wrist${i}.webp`)))); for (const t of [w0, w1, w2]) { t.colorSpace = THREE.NoColorSpace; t.premultiplyAlpha = true; t.anisotropy = 8; }
const wrist = pass({ w0: { value: w0 }, w1: { value: w1 }, w2: { value: w2 }, mid: { value: new THREE.Vector2() }, per: { value: new THREE.Vector2() }, half: { value: 0 }, foc: { value: 0 }, a: { value: 1 }, lit: { value: 1 } }, `uniform sampler2D w0, w1, w2; uniform vec2 mid, per; uniform float half_, foc, a, lit; void main(){ vec2 s = v*2.-1., p = (mid+vec2(s.x, -s.y)*per-vec2(1170., 1860.))/900.; vec2 g = min(p, 1.-p); float e = smoothstep(0., .10, min(g.x, g.y)); if (e <= 0.) discard; vec2 q = vec2((clamp(p.x, .001, .999)+half_)*.5, 1.-p.y); vec4 c = foc < 1. ? mix(texture2D(w0, q), texture2D(w1, q), foc) : mix(texture2D(w1, q), texture2D(w2, q), foc-1.); gl_FragColor = vec4(c.rgb*lit, c.a)*e*a; }`, over); wrist.uniforms.half_ = wrist.uniforms.half; delete wrist.uniforms.half;
const draw = (mat, to = null) => { page.material = mat; renderer.setRenderTarget(to); renderer.render(pages, flat); };
let RW = 0, RH = 0, quality = 1;
function sizes() { const p = renderer.getPixelRatio(), w = Math.round(portrait.W * p * quality), h = Math.round(portrait.H * p * quality); if (w === RW && h === RH) return; RW = w; RH = h; full.setSize(w, h); b1.setSize(w >> 2, h >> 2); b2.setSize(w >> 2, h >> 2); bright.uniforms.px.value.set(1 / w, 1 / h); }
function world(w, a, dark, { glow = 1, dial = null, lid = 1 } = {}) {
  renderer.autoClear = true; renderer.setRenderTarget(full); renderer.render(w.scene, w.cam); draw(bright, b1);
  for (const s of [1, 2.6]) { blur.uniforms.m.value = b1.texture; blur.uniforms.d.value.set(s * 4 / RW, 0); draw(blur, b2); blur.uniforms.m.value = b2.texture; blur.uniforms.d.value.set(0, s * 4 / RH); draw(blur, b1); }
  renderer.autoClear = false; lay.uniforms.a.value = a; lay.uniforms.dark.value = dark; lay.uniforms.gb.value = glow; lay.uniforms.hole.value = dial ? 1 : 0; if (dial) { lay.uniforms.dial.value.copy(dial); lay.uniforms.lid.value.set(W.watch.side.x, W.watch.side.y, lid); } draw(lay);
}

// ---------- build the worlds while the visitor reads the first screens ----------
const W = {}, breathe = () => new Promise(r => setTimeout(r, 30)), front = new THREE.Quaternion(), zero = new THREE.Vector2();
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const warm = async w => { sizes(); renderer.setRenderTarget(full); const made = renderer.compileAsync(w.scene, w.cam); renderer.setRenderTarget(null); await made; const o = renderer.autoClear; renderer.autoClear = true; renderer.setRenderTarget(full); renderer.render(w.scene, w.cam); renderer.setRenderTarget(null); renderer.autoClear = o; await breathe(); };
const step = window.loading?.step || (() => {}); step(.25);
const upright = innerWidth < innerHeight, headFilm = loadHead(renderer, small, upright);      // the big file starts first and arrives while the rest is built
const ready = (async () => {
  await Promise.all(["800 100px 'Big Shoulders Display'", '500 40px Alexandria'].map(f => document.fonts.load(f).catch(() => {}))); await breathe();
  $('#shades').classList.add('pre'); for (const q of words) { q.e.classList.add('pre'); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); q.e.classList.remove('pre'); } $('#shades').classList.remove('pre'); step(.32);      // the browser draws every text once, unseen, so none of them stops the camera later
  const watch = await makeWatch(renderer, room(renderer)), at = o => watch.update({ T: 0, ratio: .3, nx: 0, ny: 0, q: front, o, aspect: 1 }); at(.4); await warm(watch); at(0); await warm(watch); W.watch = watch; step(.45);
  const env = studio(renderer), brush = brushed(); await breathe(); const move = makeMovement(env, brush, projects, small); await warm(move); W.move = move; step(.60);
  const head = await makeHead(loader); await warm(head); W.head = head; step(.66);
  const mind = await makeMind(renderer, small, upright, headFilm); await renderer.compileAsync(mind.scene, mind.cam); await renderer.compileAsync(mind.space, mind.cam); W.mind = mind; await breathe(); const fin = await makeFinale(env, ['MOHAMED', 'AHMED'], small); await warm(fin); W.finale = fin; step(.74); renderer.shadowMap.autoUpdate = !small;
  // the pictures of the head: all of them on a normal line; on a very slow one the rest follows quietly after the page is open
  const t0 = performance.now(), film = mind.film; let all = false; film.done.then(() => all = true, () => all = true); while (!all && !(performance.now() > 14000 && film.part > .25) && performance.now() - t0 < 40000) { step(.74 + .22 * film.part); await new Promise(r => setTimeout(r, 120)); }
})(); ready.catch(e => console.error(e));

// ---------- the camera ----------
const seen = (v, px, py) => { const k = v.s * portrait.fit / (S * HALF); return [(px - v.fx) * k / (portrait.W / portrait.H) + v.nx, -(py - v.fy) * k + v.ny]; };      // where a point of the picture stands on the screen
let road = null, roadFor = '';
function shots() {
  const w = portrait.W, h = portrait.H; if (roadFor === w + 'x' + h) return road; roadFor = w + 'x' + h; const tall = w < h, one = 39.9 / S * portrait.fit / (2 * HALF), at = (fx, fy, nx, ny, s) => ({ fx, fy, nx, ny, s }), sR = r => r / one;
  const stops = tall ? [at(1060, 620, .14, .30, 1.45), at(1080, 1480, -.14, .30, 1.2), at(1000, 1960, .16, .26, 1.45), at(1330, 2080, -.10, .26, 1.6)] : [at(1060, 760, .36, .04, 1.62), at(1080, 1460, -.36, 0, 1.32), at(1010, 1960, .36, 0, 1.62), at(1250, 2130, -.34, 0, 1.95)], hero = tall ? at(1080, 1347, 0, -.05, 1) : at(1080, 1347, 0, 0, 1);
  // each view is written from the watch, so that the way from one to the next is one single line
  const from = v => { const [x, y] = seen(v, WATCH.px, WATCH.py); return [x, y, Math.log(v.s)]; }, R = tall ? .168 : .285, near = [0, tall ? .10 : 0, Math.log(sR(R))], faceA = at(1060, 560, 0, tall ? .10 : .04, tall ? 1.7 : 1.85), faceB = at(1060, 560, 0, tall ? .10 : .04, tall ? 1.95 : 2.15);
  const keys = [[0, ...from(hero)], ...stops.map((v, i) => [K.skills + i * K.step, ...from(v)]), [K.zoom + .62, 0, tall ? .16 : .02, Math.log(sR(R * .30))], [K.near, ...near], [K.dive, near[0], near[1], Math.log(sR(R * 1.35))], [K.back + .15, near[0], near[1], Math.log(sR(R * 1.0))], [K.arm, .06, tall ? .02 : -.12, Math.log(sR(R * .52))], [K.arm + .72, ...((a, b) => a.map((q, i) => lerp(q, b[i], [.55, .42, .74][i])))([0, 0, Math.log(sR(R * .52))], from(faceA))], [K.face, ...from(faceA)], [K.eye + .1, ...from(faceB)]];
  const c = [1, 2, 3].map(j => curve(keys.map(k => [k[0], k[j]]))); road = { tall, one, R, faceB, at(t) { const q = t < K.zoom ? K.skills + slow((t - K.skills) / K.step, .62) * K.step : t, s = t < K.skills ? lerp(0, K.skills, lerp(t / K.skills, ease((t / K.skills - .12) / .88), .8)) : q; return { fx: WATCH.px, fy: WATCH.py, nx: c[0](s), ny: c[1](s), s: Math.exp(c[2](s)) }; } }; return road;
}
const parts = [[1060, 330, .12], [1110, 1500, .25], [985, 1990, .2], [1180, 2270, .3]];

// ---------- one frame ----------
function frameAt(t, dt) {
  const { W: w, H: h } = portrait, aspect = w / h, sh = shots(), { tall } = sh, U = wrist.uniforms; T += dt; STEP = dt; sizes(); if (!renderer.shadowMap.autoUpdate && (frameAt.n = (frameAt.n | 0) + 1) % 3 === 0) renderer.shadowMap.needsUpdate = true;      // phones redraw the shadows every third frame
  const v = sh.at(t), away = lin(t, 0, K.skills);
  const hand = still ? 0 : seg(t, K.zoom, K.near) * (1 - seg(t, K.back, K.arm + .4)) * (1 - .75 * seg(t, K.dive, K.in) * (1 - seg(t, K.out, K.back))); v.nx += (Math.sin(T * .47) * .0042 + Math.sin(T * 1.13 + 2) * .0016) * hand * away / Math.max(1, aspect * .7); v.ny += (Math.sin(T * .61 + 1) * .0055 + Math.sin(T * 1.37) * .0018) * hand * away;       // the hand that holds the camera
  // towards the robot's eye: head, neck and shoulders stay together, the camera comes closer to all of them
  const z = lin(t, K.eye, K.through), per0 = HALF * S / (v.s * portrait.fit), e = z * z * (1.7 - .7 * z), per = z > 0 ? Math.exp(lerp(Math.log(per0), Math.log(3.0 / Math.max(1, aspect * .6)), e)) : per0, near_ = z > 0 ? clamp((1 - per / per0) * 1.02) : 0, midX = lerp(v.fx - v.nx * per0 * aspect, EYE[0], near_), midY = lerp(v.fy + v.ny * per0, EYE[1], near_);
  if (z > 0) Object.assign(view, { fx: midX, fy: midY, nx: 0, ny: 0, s: HALF * S / (per * portrait.fit) }); else Object.assign(view, v);
  // the round door was a pupil: the camera comes out of it and finds the man again
  const home = t > K.leave - .1, back_ = lin(t, K.leave, K.human), end_ = seg(t, K.human + .5, K.name + .1); if (home) { const s1 = lerp(tall ? 1.15 : 1.22, tall ? 1.05 : 1.12, end_), big = HALF * S / (s1 * portrait.fit), x = 1 - Math.pow(1 - back_, 2.1), p = Math.exp(lerp(Math.log(tall ? 34 : 25), Math.log(big), x)), k = p / big, my = lerp(tall ? 1230 : 1090, tall ? 1330 : 1180, end_); Object.assign(view, { fx: lerp(OUT[0], 1075, k), fy: lerp(OUT[1], my, k), nx: 0, ny: 0, s: HALF * S / (p * portrait.fit) }); if (back_ > .80 && !frameAt.home) { frameAt.home = true; portrait.eyes.b = 0; } if (back_ < .5) frameAt.home = false; }
  const ratio = sh.one * v.s, closeUp = t > K.zoom && t < K.face, turn = seg(t, K.turn, K.open + .10) * (1 - seg(t, K.back - .05, K.arm + .15)), o = seg(t, K.open - .04, K.dive + .12) * (1 - seg(t, K.out - .10, K.back)), twin = W.watch && closeUp ? seg(ratio, .030, .046) : 0;
  const plunge = Math.pow(lin(t, K.dive - .16, K.in - .06), 1.5), rise = Math.pow(1 - lin(t, K.up + .50, K.shut + .15), 1.5), dive = t < K.last ? plunge : rise, grow = Math.exp(dive * GROW[tall ? 1 : 0]), under = dive >= .999, world_ = t > K.open && t < K.back;
  // the picture
  const photo = under ? 0 : closeUp ? 1 - seg(ratio, .10, .15) : t < K.eye + 1.0 || home ? 1 : 0; u.foot.value = seg(t, .15, .8); const alive = t < K.zoom + .25; xray.live = alive; portrait.arm(alive); const b = Math.round((t - K.skills) / K.step), rest = b >= 0 && b < ns && Math.abs(t - K.skills - b * K.step) < .36; xray.auto = rest && alive ? parts[b] : null; if (!alive) { xray.on = false; xray.auto = null; }
  // while the camera climbs the arm, a line of light turns half of the picture into the robot, and at the face it goes over the rest
  const nose = portrait.toScreen(1060, 600)[0] / w, a1 = seg(t, K.face + .38, K.face + .92), a2 = seg(t, K.face + 1.16, K.full), cx = a2 > 0 ? lerp(nose, 1.12, a2) : lerp(-.12, nose, a1), cutting = t > K.arm + .3 && a1 > 0 && t < K.leave - .1, pr = renderer.getPixelRatio(); u.cut.value.set(cutting ? Math.max(.5, cx * w * pr) : -1, h * pr * .10); if (cutting && cx < 0) u.cut.value.x = -1;
  if (t > K.arm) look.multiplyScalar(.9);
  renderer.setRenderTarget(null); renderer.autoClear = true; if (photo > .002) portrait.draw(dt); else renderer.clear(); renderer.autoClear = false; if (photo < 1 && photo > .002) { fade.uniforms.a.value = 1 - photo; draw(fade); }
  if (home) { const a = Math.max(1 - seg(t, K.leave - .10, K.leave + .14), end_ * .80); if (a > 0) { shade.uniforms.a.value = a; draw(shade); } } else if (dawn < DAWN && photo > 0) { shade.uniforms.a.value = 1 - seg(dawn, .8, 2.9); draw(shade); }
  if (cutting && cx > 0 && cx < 1.05) { line.uniforms.x.value = cx; line.uniforms.asp.value = aspect; line.uniforms.t.value = T; line.uniforms.a.value = Math.min(1, a1 * 3) * (1 - seg(cx, .9, 1.05)); draw(line); }
  if (W.watch && !frameAt.warm) { frameAt.warm = true; world(W.watch, 0, 0); fade.uniforms.a.value = 0; draw(fade); line.uniforms.a.value = 0; draw(line); U.a.value = 0; draw(wrist); }      // prepare the passes before they are needed
  // hand, watch, sleeve; behind the dial the world of the wheels is already moving
  const open = (o > .002 && world_) || (twin > 0 && W.watch.swing.at > .0005), move = W.move && (open || (t > K.dive && t < K.back));
  if (W.watch && twin <= 0) Object.assign(W.watch.swing, { at: 0, v: 0, up: false });      // out of sight it is always shut
  if (twin > 0 && !under) {
    // the watch stays on the wrist exactly as it is worn; only the camera moves, straight towards the dial and through it
    const r = ratio * grow, per = HALF * S / (v.s * portrait.fit * grow), fov = lerp(12, 30, turn), light = 1 - .22 * turn; U.per.value.set(per * aspect, per); U.mid.value.set(v.fx - v.nx * per * aspect, v.fy + v.ny * per); U.foc.value = clamp(Math.log(r / .05) / Math.log(4.4), 0, 1.18) * 1.7; U.lit.value = light;
    const layer = i => { U.half_.value = i; U.a.value = twin * seg(ratio, .034, .06); if (U.a.value > .003 && dive < .8) draw(wrist); }; layer(0);
    W.watch.update({ T, ratio: r, nx: v.nx, ny: v.ny, q: WATCH.pose, fov, o, aspect, exposure: light, dt, snap: jumped || still });
    if (move) { gears(t, dt, aspect, tall, eyeOf(r, fov, v), inside(t, ratio, tall, aspect)); follow(W.move.cam, W.watch); world(W.move, 1, .3, { glow: .42, dial: dialOf(W.watch), lid: Math.min(1, W.watch.swing.at * 1.6) }); }
    world(W.watch, twin, 0, { glow: lerp(.55, .05, turn) * seg(ratio, .05, .12) }); layer(1);
  } else if (move) { const r = ratio * Math.min(grow, 40); gears(t, dt, aspect, tall, eyeOf(r, 30, v), inside(t, ratio, tall, aspect)); world(W.move, 1, .5, { glow: .42 }); }
  // the robot's eye, sharper the closer it comes, and through it into the head
  if (W.head && t > K.full - .35 && t < K.through + .1) {
    const H = W.head.u; H.per.value.set(per * aspect, per); H.mid.value.set(midX, midY); H.look.value.set(0, 0); H.k.value = seg(t, K.full - .3, K.full + .05); H.t.value = T; H.portal.value = W.mind ? seg(per, 40, 15) : 0; H.rush.value = still ? 0 : Math.sin(z * Math.PI) * .13;
    if (H.portal.value > 0) mindFrame(t, aspect, tall); renderer.setRenderTarget(null); renderer.render(W.head.scene, W.head.cam);
  } else if (W.mind && t >= K.through + .1 && !home) mindFrame(t, aspect, tall);
  if (home) ending(t, aspect);
  // page: name, glow, words. With the address bar open the picture makes room for the text, most of all where the text is long
  if (small) { const pr_ = seg(t, K.in + .16, K.first - .08) * (1 - seg(t, K.up - .22, K.up + .12)), up = tall && aspect > .52 ? Math.round(pr_ * 44) : 0; if (up !== frameAt.up) { frameAt.up = up; portrait.canvas.style.setProperty('--up', up + 'px'); } const l = Math.round((.5 * seg(t, .3, K.skills) + .5 * pr_ - .4 * seg(t, K.name - .9, K.name - .3)) * 20) / 20; if (l !== frameAt.lift) { frameAt.lift = l; portrait.canvas.style.setProperty('--lift', l); } }
  const g = $('#glow').style, title = $('h1').style; title.transform = `translate3d(0,${-t * h * .62}px,0)`; title.visibility = t < 1.6 ? 'visible' : 'hidden'; g.visibility = (t > K.through + .3 && !home) || (world_ && dive > .5) ? 'hidden' : 'visible';
  g.opacity = home ? seg(back_, .45, 1) * (1 - .55 * end_) : dawn < DAWN && t < 1 ? .15 + .85 * seg(dawn, .1, 1.7) : t < K.open ? (1 - .35 * lin(t, 0, 1)) * (1 - .55 * seg(t, K.zoom, K.near)) : world_ && dive > .5 ? 0 : .45 + .15 * seg(t, K.arm, K.face) - .6 * seg(t, K.eye, K.eye + .6); g.transform = `translate3d(${(v.nx - (t < K.zoom ? 0 : v.nx)) * 0 + (t < K.zoom ? (portrait.toScreen(1060, 1300)[0] / w - .5) * 60 : 0)}vw,0,0) scale(${1 + .15 * Math.sin(t * 1.3)})`;
  const c = $('#shades').style; let left = 0, right = 0, floor = 0;
  for (const q of words) { const d = t - q.at, near_ = Math.abs(d) <= q.stay || (q.at === K.end && d > 0), on = near_ && (!small || q.st === 'in' || (T - leftAt > .26 && Math.abs(vel) < 2.6)), st = on ? 'in' : d < 0 || near_ ? 'before' : 'after'; if (st !== q.st) { if (q.st === 'in') leftAt = T; const first = q.st === undefined; q.e.classList.remove('in', 'before', 'after'); q.e.classList.add(st); if (st === 'in' && !first) q.nums.forEach(([e, s]) => roll(e, s)); q.st = st; } const m = clamp(1 - (Math.abs(d) - q.stay) / .4); if (/left/.test(q.e.className)) left = Math.max(left, m); if (/right/.test(q.e.className)) right = Math.max(right, m); if (!/hero/.test(q.e.className)) floor = Math.max(floor, m * (/low|end/.test(q.e.className) ? .7 : 1)); }
  const now = [left.toFixed(3), right.toFixed(3), floor.toFixed(3)]; now.forEach((x, i) => { if (x !== frameAt.shade?.[i]) c.setProperty(['--l', '--r', '--f'][i], x); }); frameAt.shade = now;
}
// the camera that looks at the watch, told in the measures of the wheels inside it (a dial is DIAL times larger there)
const DIAL = 12.6, GROW = [3.0, 3.6], into = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -.25, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0))), back = WATCH.pose.clone().invert(), eye = { at: new THREE.Vector3(), to: into.clone().multiply(back), fov: 30, nx: 0, ny: 0, far: 0 }, mvp = new THREE.Matrix4(), plane = new THREE.Matrix3();
function eyeOf(r, fov, v) { const raw = .5 / (Math.tan(fov * Math.PI / 360) * r), low = 15 / DIAL, D = low + .16 * Math.log1p(Math.exp(Math.min(40, (raw - low) / .16))); eye.deep = raw - D; eye.at.set(0, 0, D * DIAL).applyQuaternion(eye.to); eye.at.y += 1.5 + .115 * DIAL; eye.fov = fov; eye.nx = v.nx; eye.ny = v.ny; eye.far = D * DIAL; return eye; }
// the same camera looks at the watch too, also while it already turns towards the projects
const un = eye.to.clone().invert(), step_ = new THREE.Vector3();
function follow(from, { cam }) { cam.position.copy(from.position); cam.position.y -= 1.5 + .115 * DIAL; cam.position.applyQuaternion(un).divideScalar(DIAL); cam.quaternion.multiplyQuaternions(un, from.quaternion); cam.position.add(step_.set(0, 0, eye.deep).applyQuaternion(cam.quaternion)); const a = cam.projectionMatrix.elements, b = from.projectionMatrix.elements; for (const i of [0, 5, 8, 9]) a[i] = b[i]; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
// 0 while any part of the rim is on the screen, 1 when the camera is on its own way among the wheels
function inside(t, ratio, tall, aspect) { const need = Math.log(Math.hypot(1, aspect) * .84 / ratio) / GROW[tall ? 1 : 0], l = Math.pow(clamp(need, .05, .95), 1 / 1.5); return t < K.last ? seg(t, lerp(K.dive - .16, K.in - .06, l) - .20, K.first - .20) : 1 - seg(t, K.up - .15, lerp(K.shut + .15, K.up + .50, l) + .20); }
// where the opening of the dial lies on the screen, whatever the angle: from the screen back to the plane of the dial
function dialOf({ cam, g }) { cam.updateMatrixWorld(); g.updateMatrixWorld(); const m = mvp.copy(cam.projectionMatrix).multiply(cam.matrixWorldInverse).multiply(g.matrixWorld).elements, z = -.115; return plane.set(m[0], m[4], m[8] * z + m[12], m[1], m[5], m[9] * z + m[13], m[3], m[7], m[11] * z + m[15]).invert(); }
function gears(t, dt, aspect, tall, eye, own) { const down = 1 - lin(t, K.dive - .1, K.first - .1), up = lin(t, K.up, K.out + .25), top = t < K.last ? down : up; W.move.update(T, dt, { q: slow(clamp((t - K.first) / K.each, 0, n - 1), .8), top: ease(top), turn: t < K.last ? 1 : -1, aspect, look, tall, eye, own }); }
function mindFrame(t, aspect, tall) { const l = MIND.length - 1, m = (t - K.mind) / K.each2, way = K.mind + l * K.each2, q = t < K.mind ? -Math.pow(lin(K.mind - t, 0, K.mind - K.eye - .75), 1.12) : m < l ? slow(m, .70) : l + lin(t, way, K.leave - .22); renderer.setRenderTarget(null); W.mind.draw(T, { q, form: 0, aspect, look, H: portrait.H * renderer.getPixelRatio(), stops: MIND.length, push: Math.pow(lin(t, K.leave - .75, K.leave - .1), 3) }); const f = seg(t, K.leave - .22, K.leave - .1); if (f > 0) { shade.uniforms.a.value = f; draw(shade); } }
function ending(t, aspect) { const f = lin(t, K.name - .95, K.end - .1); if (W.finale && f > 0) { W.finale.update(T, STEP, { form: f, aspect, look, H: RH, still }); world(W.finale, 1, 0, { glow: .8 }); } }
let last = performance.now(), slowMs = 0, open = false;
// behind the loading screen the camera goes once past everything, so nothing is drawn for the first time in front of the visitor
async function enter() {
  if (scrollY / unit() < .25 && !still) document.documentElement.classList.add('dawn');
  await Promise.race([ready.catch(() => {}), new Promise(r => setTimeout(r, 70000))]); const raf = () => new Promise(requestAnimationFrame); scrollTo(0, scrollY);
  const t0 = clamp(scrollY / unit(), 0, K.end), tour = [0, .6, K.skills, K.zoom, K.near - .3, K.near, K.open + .1, K.dive, K.dive + .6, K.first, K.last, K.up + .4, K.out, K.back, K.arm + .4, K.face, K.full, K.eye + .5, K.through - .1, K.through + .2, K.mind, K.leave - .2, K.leave + .3, K.human, K.name, K.end, K.through + .2, t0, t0];
  try { for (const t of tour) { frameAt(t, .016); await raf(); } } catch (e) { console.error(e); }
  for (const q of words) { q.st = undefined; q.e.classList.remove('in', 'before', 'after'); } leftAt = -9; cur = t0; vel = 0; xray.r = 0; step(1);
  for (let i = 0, calm = 0, a = performance.now(); i < 60 && calm < 6; i++) { const b = await raf(); calm = b - a < 40 ? calm + 1 : 0; a = b; frameAt(t0, .016); }
  for (const q of words) { q.st = undefined; q.e.classList.remove('in', 'before', 'after'); } await gate(); open = true; if (t0 < .25 && !still) { dawn = 0; window.eyeHold = [0, 0, 1]; } else document.documentElement.classList.remove('dawn'); last = performance.now(); requestAnimationFrame(loop); await raf(); await raf(); window.loading?.end();
}
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000), real = now - last; last = now; let to = clamp(scrollY / unit(), 0, K.end); if (small) { calmFor = Math.abs(to - lastTo) < .0015 && !xray.down ? calmFor + dt : 0; lastTo = to; let s = null; for (const q of words) if (Math.abs(q.at - to) < q.stay + .10 && (!s || Math.abs(q.at - to) < Math.abs(s.at - to))) s = q; pull += ((s && calmFor > .12 ? 1 : 0) - pull) * (1 - Math.exp(-dt * (calmFor > 0 ? 5 : 9))); if (s) held = s.at; to += clamp(held - to, -.5, .5) * pull; }
  if (jumped || still) { cur = to; vel = 0; } else for (let i = 0; i < 4; i++) { const h = dt / 4, w = 6.2; vel += ((to - cur) * w * w - 2 * w * vel) * h; cur += vel * h; }      // a spring: the camera speeds up and slows down like something with weight
  jumped = false; if (dawn < DAWN) { dawn = cur > .3 ? DAWN : dawn + dt; const e = portrait.eyes, m = dawn > 3.48 ? 1 : 0, wake = seg(dawn, 1.9, 2.75); window.eyeHold = [e.x * m, lerp(lerp(-3.1, 0, wake), e.y, m), LIDS(dawn)]; if (dawn >= DAWN) { window.eyeHold = null; e.b = -1; portrait.u.blink.value = 0; e.blinkAt = portrait.u.t.value + 2.6; } if (dawn > 2.7) document.documentElement.classList.remove('dawn'); }
  if (W.watch) { const mq = (cur - K.mind) / K.each2, ms = Math.round(mq), pq = (cur - K.first) / K.each; sound.frame({ T, t: cur, K, speed: vel, stop: ms >= 0 && ms < MIND.length && Math.abs(mq - ms) < .30 && cur < K.leave - .3 ? ms : null, project: pq > -.45 && pq < n - .5 ? Math.max(0, Math.round(pq)) : null, lid: W.watch.swing.up }); }
  portrait.tick(dt); if (W.mind && real < 200) { slowMs = slowMs * .97 + real * .03; if (slowMs > (small ? 48 : 30) && quality > .5) { quality -= .12; slowMs = 16; } }      // a slow phone gets fewer pixels, not fewer frames
  frameAt(clamp(cur, 0, K.end), dt); const here = cur < K.skills - .6 ? '0' : cur < K.open - .2 ? 'skills' : cur < K.back ? 'projects' : cur < K.name - .4 ? 'mind' : 'contact'; if (loop.here !== here) { loop.here = here; document.querySelectorAll('header nav a').forEach(a => a.classList.toggle('on', a.dataset.go === here)); } const wide = clamp(cur / K.end).toFixed(4); if (wide !== loop.wide) { loop.wide = wide; (loop.bar ||= $('#bar')).style.transform = `scaleX(${wide})`; };
  requestAnimationFrame(loop);
}
const speaker = $('#sound'), muted = () => { try { return localStorage.sound === 'off'; } catch { return false; } }, tell = v => { sound.set(v); speaker.setAttribute('aria-pressed', v); speaker.setAttribute('aria-label', v ? 'Mute the sound' : 'Turn the sound on'); speaker.lastElementChild.textContent = v ? 'Mute' : 'Sound'; };
speaker.addEventListener('click', () => { const v = !sound.on; try { localStorage.sound = v ? 'on' : 'off'; } catch {} tell(v); });
// browsers let a page speak only after a touch. Where the page is not allowed yet, the last step of loading is one button, so that the first moment is never lost
const heard = muted() ? null : sound.prepare();
async function gate() { if (!heard) return tell(false); let free = false; try { free = await heard; } catch { return tell(false); } window.loading?.step(1); if (!free) { const b = $('#enter'); $('#load').classList.add('ready'); b.hidden = false; b.focus({ preventScroll: true }); await new Promise(r => b.addEventListener('click', r, { once: true })); } tell(true); }
window.film = { sound };
enter();
document.querySelectorAll('[data-go]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const to = goal[a.dataset.go]; if (Math.abs(to - cur) < 1.6) return scrollTo({ top: to * unit() }); $('#dip').classList.add('on'); setTimeout(() => { scrollTo(0, to * unit()); jumped = true; $('#dip').classList.remove('on'); }, 340); }));
window.eyesTest = portrait; window.journey = { K, W, ready, words, go(t) { scrollTo(0, t * unit()); jumped = true; }, get t() { return cur; }, get open() { return open; }, get quality() { return quality; }, renderer, draw, world, front, WATCH };
sessionStorage.removeItem('again');
