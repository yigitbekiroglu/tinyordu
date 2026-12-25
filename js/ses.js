// Sesler: stadyumda tezahürat, i20 N'nin motoru ve egzoz patlaması. Tarayıcı ilk dokunuştan önce ses açtırmaz.
import { clamp } from './world.js';
export const S = { on: true, crowd: 0, car: 0, ac: null, out: null };
let clip, crowdG, crowdF, next = 0, osc, engG, engF, noise;
export function wake() {
  if (!S.on) return; if (S.ac) { if (S.ac.state != 'running') S.ac.resume(); return; }
  try { const ac = S.ac = new AudioContext(); S.out = ac.createGain(); S.out.gain.value = .75; const lim = S.lim = ac.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 14; lim.knee.value = 4; lim.attack.value = .001; lim.release.value = .12; S.out.connect(lim).connect(ac.destination);
    crowdF = ac.createBiquadFilter(); crowdF.type = 'lowpass'; crowdF.frequency.value = 900; crowdG = ac.createGain(); crowdG.gain.value = 0; crowdF.connect(crowdG).connect(S.out);
    engG = ac.createGain(); engG.gain.value = 0; engF = ac.createBiquadFilter(); engF.type = 'lowpass'; engF.frequency.value = 320; engF.Q.value = 3; osc = [1, .5, 2.01].map((k, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = i == 2 ? 'square' : 'sawtooth'; o.frequency.value = 52 * k; g.gain.value = [.5, .5, .16][i]; o.connect(g).connect(engF); o.start(); return [o, k]; }); engF.connect(engG).connect(S.out);
    noise = ac.createBuffer(1, ac.sampleRate * .3, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    fetch('ses/tezahurat.mp3').then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => ac.decodeAudioData(b)).then(b => clip = b).catch(e => console.warn('tezahürat yüklenemedi', e));
  } catch (e) { S.ac = null; }
}
for (const e of ['pointerup', 'keydown', 'click']) addEventListener(e, wake, true);
document.addEventListener('visibilitychange', () => { if (S.ac) document.hidden ? S.ac.suspend() : S.on && S.ac.resume(); });
export function mute(v) { S.on = v; if (!v) S.ac?.suspend(); else wake(); }
export function bang(p) { // tek patlama: tok vuruş + çatırtı
  const ac = S.ac; if (!ac || ac.state != 'running' || S.car < .01) return; const t = ac.currentTime, v = S.car * p, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), o = ac.createOscillator(), h = ac.createGain();
  n.buffer = noise; n.playbackRate.value = .7 + Math.random() * .6; f.type = 'lowpass'; f.frequency.setValueAtTime(5200, t); f.frequency.exponentialRampToValueAtTime(500, t + .13); g.gain.setValueAtTime(v * .95, t); g.gain.exponentialRampToValueAtTime(.0005, t + .16); n.connect(f).connect(g).connect(S.out); n.start(t); n.stop(t + .2);
  o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(42, t + .11); h.gain.setValueAtTime(v * .9, t); h.gain.exponentialRampToValueAtTime(.0005, t + .15); o.connect(h).connect(S.out); o.start(t); o.stop(t + .17);
}
export function sound(crowd, car, rev) { // 0..1 yakınlıklar, devir 0..1
  S.crowd = crowd; S.car = car; const ac = S.ac; if (!ac || ac.state != 'running') return; const t = ac.currentTime;
  crowdG.gain.setTargetAtTime(crowd * .95, t, .25); crowdF.frequency.setTargetAtTime(700 + 15000 * crowd ** 2, t, .25); engG.gain.setTargetAtTime(car * (.10 + .16 * rev), t, .06); engF.frequency.setTargetAtTime(280 + 1500 * rev, t, .05); for (const [o, k] of osc) o.frequency.setTargetAtTime((52 + 150 * rev) * k, t, .05);
  if (clip && crowd > .005 && t > next - .1) { const X = .5, a = Math.max(t, next), n = ac.createBufferSource(), g = ac.createGain(), e = a + clip.duration; n.buffer = clip; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(1, a + X); g.gain.setValueAtTime(1, e - X); g.gain.linearRampToValueAtTime(0, e); n.connect(g).connect(crowdF); n.start(a); next = e - X; } // geçişli döngü
}
export const near = (d, full, end) => clamp(1 - (d - full) / (end - full), 0, 1) ** 1.6;
