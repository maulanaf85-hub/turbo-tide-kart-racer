// Synthesized WebAudio: engine hum that follows speed, item chimes,
// boost whoosh, spin-out wobble, countdown beeps and a finish fanfare.
// No audio files, no network — oscillators and filtered noise only.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let musicTimer = null;
let musicStep = 0;

export function unlockAudio() {
  if (ctx) {
    if (ctx.state === "suspended") ctx.resume();
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  ctx = new AudioCtor();
  engineOsc = ctx.createOscillator();
  engineOsc.type = "sawtooth";
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 620;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
  engineOsc.start();
}

export function updateEngineSound(speedRatio, boosting, racing) {
  if (!ctx || !engineOsc) return;
  const now = ctx.currentTime;
  const pitch = 62 + Math.abs(speedRatio) * 165 + (boosting ? 42 : 0);
  engineOsc.frequency.setTargetAtTime(pitch, now, 0.06);
  engineGain.gain.setTargetAtTime(racing ? 0.035 + Math.abs(speedRatio) * 0.03 : 0, now, 0.09);
}

function tone(freq, seconds, type = "square", volume = 0.12, slideTo = null, delay = 0) {
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

function noiseBurst(seconds, volume, filterFreq, delay = 0) {
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(filterFreq, start);
  filter.frequency.exponentialRampToValueAtTime(filterFreq * 2.6, start + seconds);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(start);
}

export const sfx = {
  countdownBeep() { tone(440, 0.16, "square", 0.14); },
  raceGo() { tone(880, 0.42, "square", 0.16); tone(1320, 0.42, "triangle", 0.1, null, 0.02); },
  itemBox() { tone(660, 0.09, "square", 0.1); tone(990, 0.12, "square", 0.1, null, 0.07); },
  itemRolled() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.11, "square", 0.1, null, i * 0.06)); },
  boost() { noiseBurst(0.55, 0.16, 700); tone(220, 0.5, "sawtooth", 0.06, 660); },
  shield() { tone(392, 0.3, "sine", 0.14, 784); },
  coconut() { tone(180, 0.14, "sine", 0.16, 90); },
  buoyLaunch() { tone(520, 0.3, "square", 0.09, 1180); },
  storm() { noiseBurst(0.7, 0.2, 2400); tone(98, 0.7, "sawtooth", 0.1, 49); },
  star() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.16, "triangle", 0.13, null, i * 0.08)); },
  spinOut() { tone(720, 0.65, "square", 0.11, 140); },
  shieldBlock() { tone(1180, 0.2, "sine", 0.15, 1560); },
  bump() { tone(120, 0.1, "sine", 0.14, 70); },
  lap() { tone(784, 0.14, "square", 0.12); tone(1046, 0.2, "square", 0.12, null, 0.12); },
  finishFanfare() {
    [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) =>
      tone(f, 0.24, "square", 0.13, null, i * 0.15));
  },
};

// A bouncy two-bar bassline under the race, quiet enough to drive over.
const BASSLINE = [131, 0, 131, 196, 0, 131, 0, 165, 147, 0, 147, 220, 0, 196, 165, 0];
export function startRaceMusic() {
  if (!ctx || musicTimer) return;
  musicTimer = setInterval(() => {
    const note = BASSLINE[musicStep % BASSLINE.length];
    musicStep++;
    if (note) tone(note, 0.17, "triangle", 0.07);
    if (musicStep % 4 === 0) noiseBurst(0.04, 0.025, 6000);
  }, 188);
}

export function stopRaceMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
}
