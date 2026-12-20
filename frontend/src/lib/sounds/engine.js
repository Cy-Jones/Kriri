import { audioOutput, getAudioContext } from "../audio-context.js";

// Pure Web Audio physical modeling engine from @beui/sound-kit.
// Each sound combines a contact click, material partials with realistic
// inharmonic decay, and a lightweight generated room impulse response.

export const MATERIALS = {
  wood: { partials: [[1, 1], [2.76, 0.3], [5.4, 0.08]], damping: 1.3 },
  plastic: { partials: [[1, 1], [2.43, 0.4], [4.86, 0.14]], damping: 0.9 },
  glass: { partials: [[1, 1], [2.32, 0.42], [4.25, 0.2], [6.63, 0.08]], damping: 0.55 },
  metal: { partials: [[1, 1], [2.76, 0.5], [5.4, 0.26], [8.93, 0.1]], damping: 0.4 },
  mallet: { partials: [[1, 1], [3.99, 0.2], [9.14, 0.05]], damping: 0.8 },
  bell: { partials: [[1, 1], [2.0, 0.34], [2.76, 0.2], [5.4, 0.07]], damping: 0.5 },
};

const MASTER_GAIN = 0.16;
const SILENT = 0.0001;
const SETTLE = 0.015;
const ROOM_LENGTH = 0.3;
const ROOM_GAIN = 6;

const noiseBuffers = new WeakMap();
const roomBuffers = new WeakMap();
const rooms = new WeakMap();

export function noiseBuffer(context) {
  let buffer = noiseBuffers.get(context);
  if (!buffer) {
    buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noiseBuffers.set(context, buffer);
  }
  return buffer;
}

function roomBuffer(context) {
  let buffer = roomBuffers.get(context);
  if (!buffer) {
    const rate = context.sampleRate;
    const length = Math.ceil(ROOM_LENGTH * rate);
    buffer = context.createBuffer(2, length, rate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      let smooth = 0;
      for (let i = Math.floor(0.004 * rate); i < length; i++) {
        const t = i / rate;
        const brightness = 0.7 * Math.exp(-t / 0.08) + 0.08;
        smooth += brightness * (Math.random() * 2 - 1 - smooth);
        data[i] = smooth * Math.exp(-t / 0.043);
      }
      for (let r = 0; r < 8; r++) {
        const at = Math.floor((0.005 + Math.random() * 0.022) * rate);
        data[at] += (Math.random() < 0.5 ? -1 : 1) * (0.5 - r * 0.05);
      }
    }
    roomBuffers.set(context, buffer);
  }
  return buffer;
}

function roomFor(context, destination) {
  let room = rooms.get(destination);
  if (!room) {
    room = context.createConvolver();
    room.buffer = roomBuffer(context);
    room.connect(destination);
    rooms.set(destination, room);
  }
  return room;
}

function envelope(param, start, attack, decay, peak) {
  param.setValueAtTime(0, start);
  param.linearRampToValueAtTime(Math.max(peak, SILENT), start + attack);
  param.exponentialRampToValueAtTime(SILENT, start + attack + decay);
}

function voiceFor(target, output) {
  const { context, when, pitch } = target;
  const ceiling = Math.min(12000, context.sampleRate * 0.45);

  const tone = ({
    type = "sine",
    freq,
    to,
    glide,
    bend,
    at = 0,
    attack = 0.002,
    decay,
    gain,
  }) => {
    const start = when + at;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    const base = freq * pitch;
    osc.frequency.setValueAtTime(base * (bend ?? 1), start);
    if (bend !== undefined) osc.frequency.exponentialRampToValueAtTime(base, start + SETTLE);
    if (to !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        to * pitch,
        start + Math.max(glide ?? attack + decay, SETTLE),
      );
    }
    envelope(amp.gain, start, attack, decay, gain);
    osc.connect(amp).connect(output);
    osc.start(start);
    osc.stop(start + attack + decay + 0.02);
  };

  const noise = ({
    filter = "bandpass",
    freq,
    to,
    q = 1,
    at = 0,
    attack = 0.002,
    decay,
    gain,
  }) => {
    const start = when + at;
    const source = context.createBufferSource();
    const shape = context.createBiquadFilter();
    const amp = context.createGain();
    source.buffer = noiseBuffer(context);
    shape.type = filter;
    shape.Q.value = q;
    shape.frequency.setValueAtTime(freq * pitch, start);
    if (to !== undefined) {
      shape.frequency.exponentialRampToValueAtTime(to * pitch, start + attack + decay);
    }
    envelope(amp.gain, start, attack, decay, gain);
    source.connect(shape).connect(amp).connect(output);
    source.start(start, Math.random() * 0.5);
    source.stop(start + attack + decay + 0.02);
  };

  return {
    tone,
    noise,
    click({ freq, q = 2, at = 0, decay = 0.005, gain }) {
      noise({
        freq: freq * (0.94 + Math.random() * 0.12),
        q,
        at,
        attack: 0.0005,
        decay,
        gain,
      });
    },
    strike({ freq, material = "plastic", bend = 1.01, at = 0, decay, gain }) {
      const { partials, damping } =
        typeof material === "string" ? MATERIALS[material] : material;
      for (const [ratio, level] of partials) {
        if (freq * ratio * pitch * bend > ceiling) continue;
        tone({
          freq: freq * ratio * (1 + (Math.random() * 2 - 1) * 0.003),
          bend,
          at,
          attack: 0.001,
          decay: decay / ratio ** damping,
          gain: gain * level,
        });
      }
    },
  };
}

/** Turn a sound recipe into a playable @beui/sound-kit instrument. */
export function defineSound({ name, duration, vary = 0, room = 0.12, build }) {
  const render = (target) => {
    const { context, destination } = target;
    const output = context.createGain();
    output.gain.value = MASTER_GAIN * target.volume;
    output.connect(destination);
    if (room > 0) {
      const send = context.createGain();
      send.gain.value = room * ROOM_GAIN;
      output.connect(send).connect(roomFor(context, destination));
    }
    build(voiceFor(target, output));
  };

  return {
    name,
    duration,
    render,
    play({ volume = 1, pitch = 1 } = {}) {
      try {
        const context = getAudioContext();
        if (!context || volume <= 0) return;
        const spread = vary ? 1 + (Math.random() * 2 - 1) * vary : 1;
        render({
          context,
          destination: audioOutput(context),
          when: context.currentTime + 0.005,
          volume,
          pitch: pitch * spread,
        });
      } catch {
        // Ignore audio scheduling errors before browser autoplay unlock
      }
    },
  };
}
