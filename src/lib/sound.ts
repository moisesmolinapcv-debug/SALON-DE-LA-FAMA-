// Efectos sintetizados con Web Audio: sin archivos de terceros, sin licencias (PLAN DE TRABAJO §5.5).

let ctx: AudioContext | null = null;
const MUTE_KEY = "sdlf:muted";

export function isMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setMuted(muted: boolean) {
  try {
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    // sin almacenamiento: el silencio dura solo esta sesión
  }
}

function audio(): AudioContext | null {
  if (typeof window === "undefined" || isMuted()) return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** Batazo: golpe seco de ruido filtrado. */
export function playBat() {
  const a = audio();
  if (!a) return;
  const len = Math.floor(a.sampleRate * 0.18);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6);
  const src = a.createBufferSource();
  src.buffer = buf;
  const hp = a.createBiquadFilter();
  hp.type = "bandpass";
  hp.frequency.value = 1800;
  hp.Q.value = 0.9;
  const g = a.createGain();
  g.gain.value = 0.9;
  src.connect(hp).connect(g).connect(a.destination);
  src.start();
  // Rugido corto de la tribuna
  crowd(a, 0.05, 0.9, 0.12);
}

/** Strike: zumbido grave descendente. */
export function playStrike() {
  const a = audio();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = "square";
  o.frequency.setValueAtTime(220, a.currentTime);
  o.frequency.exponentialRampToValueAtTime(90, a.currentTime + 0.35);
  g.gain.setValueAtTime(0.12, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.4);
  o.connect(g).connect(a.destination);
  o.start();
  o.stop(a.currentTime + 0.42);
}

/** Órgano de estadio: arpegio para los seguros y el final. */
export function playOrgan() {
  const a = audio();
  if (!a) return;
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    const t = a.currentTime + i * 0.13;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = "triangle";
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.14, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + 0.36);
  });
}

function crowd(a: AudioContext, delay: number, dur: number, vol: number) {
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const lp = a.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 900;
  const g = a.createGain();
  g.gain.value = vol;
  src.connect(lp).connect(g).connect(a.destination);
  src.start(a.currentTime + delay);
}


/** Rasgado del sobre: ruido de papel que se corta. */
export function playCorte() {
  const a = audio();
  if (!a) return;
  const len = Math.floor(a.sampleRate * 0.28);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2) * (0.6 + 0.4 * Math.sin(i / 9));
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = "highpass";
  f.frequency.value = 2400;
  const g = a.createGain();
  g.gain.value = 0.5;
  src.connect(f).connect(g).connect(a.destination);
  src.start();
}

/** Suspenso: un zumbido grave que sube mientras la carta asoma. */
export function playSuspenso(ms: number) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(110, t);
  o.frequency.exponentialRampToValueAtTime(330, t + ms / 1000);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.18, t + ms / 1000);
  g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000 + 0.05);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + ms / 1000 + 0.1);
}

/** Revelado: acorde ascendente; cuanto más rara la carta (1 a 5), más notas y más brillo. */
export function playRevela(rareza: number) {
  const a = audio();
  if (!a) return;
  const base = 392; // sol
  const notas = [0, 4, 7, 12, 16, 19, 24].slice(0, rareza + 2);
  notas.forEach((semi, i) => {
    const t = a.currentTime + i * 0.09;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = rareza >= 4 ? "triangle" : "sine";
    o.frequency.value = base * Math.pow(2, semi / 12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.2, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + 1);
  });
}
