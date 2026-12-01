// Durations are in beats. A dash gives the brass player a breath between phrases.
export const carols = [
  {
    title: 'Jingle Bells',
    bpm: 142,
    score:
      'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 E4:1 D4:1 D4:1 E4:1 D4:2 G4:2 E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 G4:1 G4:1 F4:1 D4:1 C4:4',
  },
  {
    title: 'Silent Night',
    bpm: 100,
    score:
      'G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1 G4:1 E4:1 G4:1.5 F4:.5 D4:1 C4:3',
  },
  {
    title: 'Deck the Halls',
    bpm: 132,
    score:
      'G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 C4:1 B3:1 C4:2 G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 C4:1 B3:1 C4:2 D4:1.5 E4:.5 F4:1 D4:1 E4:1.5 F4:.5 G4:1 D4:1 E4:.5 F4:.5 G4:1 A4:.5 B4:.5 C5:1 B4:1 A4:1 G4:2 G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 A4:.5 A4:.5 A4:.5 A4:.5 G4:1.5 F4:.5 E4:1 D4:1 C4:2',
  },
] as const;
export class ReefAudio {
  private context?: AudioContext;
  private master?: GainNode;
  private bed?: AudioBufferSourceNode;
  private phrase?: GainNode;
  private oscillators: OscillatorNode[] = [];
  private ending = 0;
  enabled = false;
  async enable() {
    if (!this.context) {
      const ctx = new AudioContext();
      this.context = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = 0.0001;
      this.master.connect(ctx.destination);
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate),
        a = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < a.length; i++) {
        last = (last + (Math.random() * 2 - 1) * 0.025) / 1.025;
        a[i] = last * Math.min(1, i / 200, (a.length - i) / 200);
      }
      this.bed = ctx.createBufferSource();
      this.bed.buffer = buffer;
      this.bed.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 480;
      const level = ctx.createGain();
      level.gain.value = 0.22;
      this.bed.connect(filter).connect(level).connect(this.master);
      this.bed.start();
    }
    await this.context.resume();
    this.enabled = true;
    this.master!.gain.setTargetAtTime(0.65, this.context.currentTime, 0.045);
  }
  mute() {
    this.enabled = false;
    if (this.context) this.master?.gain.setTargetAtTime(0.0001, this.context.currentTime, 0.025);
    this.stop();
  }
  stop() {
    clearTimeout(this.ending);
    this.ending = 0;
    const now = this.context?.currentTime ?? 0;
    const phrase = this.phrase;
    this.phrase = undefined;
    phrase?.gain.setTargetAtTime(0.0001, now, 0.018);
    for (const osc of this.oscillators) {
      try {
        osc.stop(now + 0.08);
      } catch {
        /* The note has already ended. */
      }
    }
    this.oscillators = [];
    if (phrase) window.setTimeout(() => phrase.disconnect(), 120);
  }
  async play(song: (typeof carols)[number], done: () => void) {
    await this.enable();
    this.stop();
    const ctx = this.context!,
      phrase = ctx.createGain();
    phrase.connect(this.master!);
    this.phrase = phrase;
    const wave = ctx.createPeriodicWave(
      new Float32Array(9),
      new Float32Array([0, 1, 0.65, 0.42, 0.27, 0.15, 0.09, 0.05, 0.025]),
    );
    let t = ctx.currentTime + 0.08;
    const semitones: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    for (const token of song.score.split(' ')) {
      const [name, n] = token.split(':'),
        duration = (Number(n) * 60) / song.bpm;
      if (name && name !== '-') {
        const freq = 440 * 2 ** (((Number(name[1]) + 1) * 12 + semitones[name[0]!]! - 69) / 12);
        const osc = ctx.createOscillator(),
          gain = ctx.createGain(),
          filter = ctx.createBiquadFilter();
        osc.setPeriodicWave(wave);
        osc.frequency.setValueAtTime(freq * 0.989, t);
        osc.frequency.exponentialRampToValueAtTime(freq, t + 0.035);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1650, t);
        filter.frequency.exponentialRampToValueAtTime(2750, t + 0.061);
        filter.frequency.exponentialRampToValueAtTime(1490, t + duration * 0.88);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.165, t + 0.035);
        gain.gain.exponentialRampToValueAtTime(0.096, t + duration * 0.63);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + duration * 0.95);
        osc.connect(filter).connect(gain).connect(phrase);
        osc.start(t);
        osc.stop(t + duration);
        osc.onended = () => {
          osc.disconnect();
          filter.disconnect();
          gain.disconnect();
        };
        this.oscillators.push(osc);
      }
      t += duration;
    }
    this.ending = window.setTimeout(
      () => {
        this.stop();
        done();
      },
      (t - ctx.currentTime) * 1000,
    );
  }
}
