// the sound of the film. Every world has one channel of its own, and a channel is shut before the next one opens.
// A quiet bed of music in the same key runs under all of them from the first moment to the last, so there is never a silent stretch.
// The sound is on by itself; the button mutes it and the choice is remembered
const FILES = ['start', 'tick0', 'tick1', 'tick2', 'tick3', 'open', 'shut', 'wheels', 'gears', 'robot', 'eye', 'beat', 'brain', 'pulse0', 'pulse1', 'stop0', 'stop1', 'stop2', 'stop3', 'stop4', 'stop5', 'heart', 'warm', 'end', 'warm0', 'dark0', 'deep0', 'skill0', 'skill1', 'skill2', 'skill3'], LOOPS = { wheels: 8, eye: 6, brain: 10, warm: 6, warm0: 16, dark0: 16, deep0: 16 };
let ac = null, out, master, on = false, ready = false, loaded = null; const S = {}, bus = {}, level = {}, was = {}; let heart = 0;
const ramp = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a))), win = (x, a, b, c, d) => Math.min(ramp(x, a, b), 1 - ramp(x, c, d));
async function load(n) {
  for (let i = 0; ; i++) try { const r = await fetch(new URL(`./assets/sound/${n}.m4a`, import.meta.url)); if (!r.ok) throw 0; S[n] = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(await r.arrayBuffer()); break; } catch (e) { if (i > 2) return; await new Promise(q => setTimeout(q, 500 * (i + 1))); }
  if (LOOPS[n]) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = S[n]; s.loop = true; s.loopStart = .15; s.loopEnd = .15 + LOOPS[n]; g.gain.value = 0; s.connect(g); g.connect(bus[{ wheels: 'projects', eye: 'eye', brain: 'brain', warm: 'human' }[n] || 'thread']); s.start(0, .15); level[n] = g.gain; }
  else { const d = S[n].getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < .002) i++; S[n].from = Math.max(0, i / S[n].sampleRate - .003); }      // the file format adds a breath of silence in front
}
function build() {
  ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0; out = ac.createDynamicsCompressor(); out.threshold.value = -6; out.ratio.value = 8; out.attack.value = .003; out.release.value = .2; master.connect(out); out.connect(ac.destination);
  for (const n of ['start', 'watch', 'lid', 'projects', 'robot', 'eye', 'brain', 'human', 'end', 'skills', 'thread']) { bus[n] = ac.createGain(); bus[n].gain.value = 0; bus[n].connect(master); }
  loaded = Promise.all(FILES.map(load)).then(() => ready = true);
  document.addEventListener('visibilitychange', () => document.hidden ? ac.suspend() : on && ac.resume()); for (const e of ['pointerup', 'keydown']) addEventListener(e, () => { if (on && !document.hidden && ac.state !== 'running') ac.resume(); }, { passive: true });      // a hidden tab is silent; a phone call gives the sound back
}
function play(n, to, vol = 1, pan = 0, rate = 1) { const b = S[n]; if (!b) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); if (pan) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(bus[to]); } else g.connect(bus[to]); s.start(0, b.from || 0); return s; }
const once = (key, now) => { const y = now && was[key] !== now; was[key] = now; return y; };
export const sound = {
  get on() { return on; }, get ready() { return ready; }, get tap() { return ac && { ac, out, bus }; },
  get running() { return !!ac && ac.state === 'running'; },
  // before the film starts: everything is in memory, and we know whether the browser lets a page speak by itself
  async prepare() { if (!ac) build(); await Promise.race([loaded, new Promise(r => setTimeout(r, 9000))]); ac.resume().catch(() => {}); await new Promise(r => setTimeout(r, 120)); return ac.state === 'running'; },
  set(v) { on = v; if (v && !ac) build(); if (!ac) return; ac.resume(); master.gain.setTargetAtTime(v ? 1 : 0, ac.currentTime, .12); if (!v) for (const k in was) if (k !== 'lid') delete was[k]; },
  frame({ T, t, K, speed, lid, stop, project }) {
    if (!ready || !on) return; const now = ac.currentTime, to = (p, v, k = .06) => p.setTargetAtTime(v, now, k), s = Math.min(1, Math.abs(speed) / 2);
    const G = { start: 1 - ramp(t, .5, 1), watch: Math.max(win(t, K.zoom - .1, K.near - .2, K.open + .05, K.open + .25), win(t, K.shut + .12, K.back - .05, K.back + .1, K.arm + .1)), lid: Math.max(win(t, K.open - .4, K.open - .3, K.dive + .25, K.dive + .45), win(t, K.up + .55, K.up + .75, K.arm, K.arm + .3)), projects: win(t, K.dive + .45, K.in, K.up + .2, K.up + .55), robot: win(t, K.arm + .5, K.arm + .7, K.eye + .1, K.eye + .3), eye: win(t, K.eye + .3, K.eye + .4, K.mind - .8, K.mind - .6), brain: win(t, K.mind - .6, K.mind - .15, K.leave - .5, K.leave - .2), human: win(t, K.leave - .1, K.leave + .1, K.name - .75, K.name - .6), end: ramp(t, K.name - .6, K.name - .55), skills: win(t, .6, .8, K.zoom, K.zoom + .4), thread: 1 };
    for (const n in G) to(bus[n].gain, G[n]);
    if (once('start', t < .5)) play('start', 'start', 1.2);
    const light = Math.max(1 - ramp(t, K.zoom - .3, K.near - .3), ramp(t, K.leave - .15, K.leave + .25)), inside = win(t, K.through - .12, K.through - .1, K.leave - .3, K.leave + .1); to(level.warm0, light * (t < .5 ? .55 : t > K.leave - .2 ? .75 : 1), .35); to(level.dark0, (1 - light) * (t < K.through - .12 ? .9 : 0), t < K.through - .12 ? .35 : .012); to(level.deep0, inside * .75, .30);
    const sk = Math.round((t - K.skills) / K.step); if (once('skill', sk >= 0 && sk < 4 && Math.abs(t - K.skills - sk * K.step) < .38 ? 'k' + sk : null)) play('skill' + sk, 'skills', .8);
    // the real clock, on the jump of the wheel that is on the screen
    const beat = Math.floor((T * 2.5 + .5) / 2); if (beat !== was.beat) { was.beat = beat; if (G.watch > .02) play('tick' + (beat & 3), 'watch', 1.5); }
    if (was.lid !== undefined && lid !== was.lid && G.lid > .02) play(lid ? 'open' : 'shut', 'lid', .9); was.lid = lid;
    to(level.wheels, .7 + .5 * s, .3); if (once('project', project === null ? null : 'p' + project)) play('gears', 'projects', 1);
    // one plate after another, once each time the line crosses the face
    if (once('robot', t > K.face + .4 && t < K.eye)) play('robot', 'robot', .95);
    // it grows with the way that is left, and is gone in the moment the camera goes through the eye
    const way = ramp(t, K.eye + .35, K.through - .12), gone = t > K.through - .12; to(level.eye, gone ? 0 : .05 + .72 * way * way * way, gone ? .012 : .07); if (once('after', gone && t < K.mind - .7)) play('beat', 'eye', .9);
    to(level.brain, .8, .3); const pulse = Math.floor(T * 5.2 / 17); if (pulse !== was.pulse) { was.pulse = pulse; if (G.brain > .3) play('pulse' + (pulse & 1), 'brain', .9, Math.sin(pulse * 2.4) * .7); }
    if (once('stop', stop === null ? null : 's' + stop) && G.brain > .05) play('stop' + stop, 'brain', .95);
    to(level.warm, .55, .8); if (G.human > .05 && now > heart) { play('heart', 'human', 1); heart = now + .98; }
    if (once('end', t > K.name - .58)) play('end', 'end', 1.5);
  } };
