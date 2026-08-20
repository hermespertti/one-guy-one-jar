// 1 GUY 1 JAR — procedural WebAudio SFX. M to mute.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(ctx.destination);
    const len = ctx.sampleRate * 1;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  } catch { ctx = null; }
}

export function soundOn(): boolean {
  return localStorage.getItem('jar_sound') !== 'off';
}
export function toggleSound(): boolean {
  const on = !soundOn();
  localStorage.setItem('jar_sound', on ? 'on' : 'off');
  if (master) master.gain.value = on ? 0.8 : 0;
  return on;
}

function env(g: GainNode, t: number, a: number, d: number, peak = 1) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', peak = 0.3, slideTo?: number) {
  if (!ctx || !master) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  env(g, t, 0.005, dur, peak);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}

function noise(dur: number, peak = 0.3, filterFreq = 1200, type: BiquadFilterType = 'lowpass') {
  if (!ctx || !master || !noiseBuf) return;
  const t = ctx.currentTime;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = filterFreq;
  const g = ctx.createGain();
  env(g, t, 0.004, dur, peak);
  s.connect(f).connect(g).connect(master);
  s.start(t); s.stop(t + dur + 0.05);
}

export const sfx = {
  click() { tone(600, 0.05, 'triangle', 0.15); },
  // descending sit: long falling whoosh
  sitStart() { noise(0.5, 0.2, 500); tone(180, 0.5, 'sine', 0.14, 90); },
  sitCreak() { tone(2200 + Math.random() * 800, 0.06, 'sawtooth', 0.05, 1400); },
  heart() { tone(55, 0.16, 'sine', 0.5, 40); setTimeout(() => tone(50, 0.14, 'sine', 0.4, 36), 180); },
  // glass shatter: bright noise burst + scattered pings
  shatter() {
    noise(0.35, 0.5, 3800, 'highpass');
    noise(0.2, 0.35, 1500, 'bandpass');
    for (let i = 0; i < 9; i++) {
      setTimeout(() => tone(2400 + Math.random() * 2600, 0.09, 'sine', 0.09, 1200 + Math.random() * 800), i * 22 + Math.random() * 30);
    }
    tone(90, 0.3, 'sine', 0.4, 40);
  },
  // the wince
  groan() { tone(160, 0.7, 'sawtooth', 0.22, 70); tone(80, 0.9, 'sine', 0.3, 45); },
  plop() { tone(300, 0.08, 'sine', 0.2, 90); },
  perfect() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.2), i * 100)); },
};
