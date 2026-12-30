/* global AudioWorkletProcessor, registerProcessor, sampleRate */

// Self-contained AudioWorkletProcessor (no ES module imports so browsers load it
// reliably via Vite asset URL across Chrome, Safari, and Android WebViews).
const TARGET_SAMPLE_RATE = 16000;
const CHUNK_SAMPLES = 640; // 40 ms @ 16 kHz

class KririPcm16kProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / TARGET_SAMPLE_RATE;
    this.phase = 0;
    this.prevRaw = 0;
    this.prevFiltered = 0;
    this.outBuffer = [];
  }

  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input || input.length === 0) return true;

    const n = input.length;
    const filtered = new Float32Array(n);
    let sumSq = 0;

    for (let j = 0; j < n; j++) {
      const s = input[j];
      sumSq += s * s;
      const a = j > 0 ? input[j - 1] : this.prevRaw;
      const b = s;
      const d = j + 1 < n ? input[j + 1] : s;
      filtered[j] = this.ratio >= 2 ? (a + b + d) / 3 : b;
    }

    let t = this.phase;
    while (t < n - 1) {
      const k = Math.floor(t);
      const frac = t - k;
      const a = k < 0 ? this.prevFiltered : filtered[k];
      this.outBuffer.push(a + (filtered[k + 1] - a) * frac);
      t += this.ratio;
    }

    this.phase = t - n;
    this.prevRaw = input[n - 1];
    this.prevFiltered = filtered[n - 1];

    const rms = Math.sqrt(sumSq / n);
    while (this.outBuffer.length >= CHUNK_SAMPLES) {
      const chunk = Float32Array.from(this.outBuffer.slice(0, CHUNK_SAMPLES));
      this.outBuffer.splice(0, CHUNK_SAMPLES);
      this.port.postMessage({ pcm: chunk, rms }, [chunk.buffer]);
    }

    return true;
  }
}

registerProcessor("kriri-pcm-16k", KririPcm16kProcessor);
