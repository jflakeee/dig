// Sound effects: short tones made with Web Audio, no sound files.
// Five cues tell what happened without looking: a block cut, a pickup, a hit
// on the hull, a hazard warning that repeats while it lasts, and a portal
// crossing. Every cue and the drilling hum go through one master volume.

// The volume steps the settings button cycles through, kept on this device.
export const volumeSteps = [1, 0.5, 0];
export const nextVolume = v => volumeSteps[(volumeSteps.indexOf(v) + 1) % volumeSteps.length] ?? volumeSteps[0];
export const readVolume = text => {
  const v = Number(text);
  return text !== null && text !== undefined && text !== '' && volumeSteps.includes(v) ? v : volumeSteps[0];
};
export const volumeLabel = v => '소리 · ' + (v > 0 ? Math.round(v * 100) + '%' : '끔');

// Seconds a cue waits before it may sound again, so a stream of events
// (many blocks a second, lava contact every frame) stays a rhythm, not a buzz.
export const gaps = {cut: 0.09, pickup: 0.12, hit: 0.22, warn: 0.8, portal: 1};
export function createGate(spacing = gaps) {
  const last = {};
  return (kind, now) => {
    if (now - (last[kind] ?? -Infinity) < (spacing[kind] ?? 0)) return false;
    last[kind] = now;
    return true;
  };
}

// Each cue: oscillator type, start and end pitch (Hz), length (s), peak level.
// A hit is louder and lower the more hull it took (power 0–1).
export function cueShape(kind, power = 0) {
  const p = Math.max(0, Math.min(1, power));
  switch (kind) {
    case 'cut': return {type: 'square', from: 180, to: 90, length: 0.06, level: 0.05, noise: 0.05};
    case 'pickup': return {type: 'triangle', from: 660, to: 990, length: 0.09, level: 0.07};
    case 'hit': return {type: 'sawtooth', from: 140 - 60 * p, to: 50, length: 0.16 + 0.14 * p, level: 0.08 + 0.1 * p, noise: 0.08 + 0.1 * p};
    case 'warn': return {type: 'square', from: 880, to: 880, length: 0.12, level: 0.06, repeat: 2};
    case 'portal': return {type: 'sine', from: 220, to: 880, length: 0.7, level: 0.09};
    default: return null;
  }
}

// The audio graph: one master gain under the hum and every cue.
export function createSfx() {
  let context = null, master = null, volume = volumeSteps[0], noiseBuffer = null;
  const gate = createGate();
  function ensure() {
    if (context) return context;
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = volume;
    master.connect(context.destination);
    return context;
  }
  function noise() {
    if (noiseBuffer) return noiseBuffer;
    noiseBuffer = context.createBuffer(1, Math.ceil(context.sampleRate * 0.3), context.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return noiseBuffer;
  }
  function tone(shape, start) {
    const osc = context.createOscillator(), env = context.createGain();
    osc.type = shape.type;
    osc.frequency.setValueAtTime(shape.from, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, shape.to), start + shape.length);
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(shape.level, start + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, start + shape.length);
    osc.connect(env);
    env.connect(master);
    osc.start(start);
    osc.stop(start + shape.length + 0.02);
    if (shape.noise) {
      const src = context.createBufferSource(), nenv = context.createGain();
      src.buffer = noise();
      nenv.gain.setValueAtTime(shape.noise, start);
      nenv.gain.exponentialRampToValueAtTime(0.0001, start + shape.length);
      src.connect(nenv);
      nenv.connect(master);
      src.start(start);
      src.stop(start + shape.length + 0.02);
    }
  }
  return {
    // The context and the bus the drilling hum connects to.
    context: () => { try { return ensure(); } catch { return null; } },
    bus: () => master,
    get volume() { return volume; },
    setVolume(v) {
      volume = v;
      if (master) master.gain.setTargetAtTime(v, context.currentTime, 0.02);
    },
    // Plays a cue unless it sounded just now, the sound is off or audio is
    // not running yet (it starts on the first touch).
    play(kind, now, power = 0) {
      if (!volume || !context || context.state !== 'running' || !gate(kind, now)) return;
      const shape = cueShape(kind, power);
      if (!shape) return;
      const start = context.currentTime + 0.005;
      for (let i = 0; i < (shape.repeat ?? 1); i++) tone(shape, start + i * shape.length * 1.4);
    },
  };
}
