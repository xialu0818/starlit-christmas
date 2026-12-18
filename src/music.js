// Original music-box loops, synthesized locally on first interaction. No audio network requests.
const SCORES = {
  bells: {
    name: '星夜八音盒',
    bpm: 81,
    root: 60,
    bass: [0, -5, -3, -7, -8, -5, -5, 0],
    notes: [
      12,
      16,
      19,
      null,
      21,
      19,
      16,
      14,
      11,
      14,
      19,
      null,
      23,
      21,
      19,
      14,
      9,
      12,
      16,
      19,
      21,
      null,
      19,
      16,
      12,
      17,
      21,
      null,
      19,
      17,
      16,
      12,
      7,
      12,
      16,
      null,
      19,
      16,
      12,
      7,
      11,
      14,
      17,
      19,
      23,
      null,
      21,
      19,
      14,
      17,
      21,
      null,
      19,
      14,
      11,
      7,
      12,
      16,
      19,
      24,
      null,
      19,
      16,
      null,
    ],
  },
  snow: {
    name: '落雪钢琴曲',
    bpm: 67,
    root: 58,
    bass: [0, -3, -8, -5, -7, -3, -5, 0],
    notes: [
      19,
      null,
      17,
      16,
      null,
      12,
      14,
      null,
      16,
      null,
      14,
      12,
      9,
      null,
      12,
      null,
      7,
      12,
      16,
      null,
      14,
      null,
      12,
      7,
      11,
      null,
      14,
      17,
      19,
      null,
      null,
      null,
      21,
      null,
      19,
      17,
      16,
      12,
      17,
      null,
      16,
      14,
      12,
      null,
      14,
      16,
      null,
      null,
      14,
      11,
      7,
      null,
      11,
      14,
      17,
      14,
      12,
      null,
      7,
      12,
      16,
      null,
      12,
      null,
    ],
  },
};
class Soundtrack {
  constructor(onChange) {
    this.onChange = onChange;
    this.playing = false;
    this.source = '';
    this.volume = 0.55;
    this.version = 0;
  }
  configure(data) {
    const source = data.music === 'file' ? data.audio : data.music;
    if (this.source !== source) {
      this.stop();
      this.source = source;
    }
    this.volume = data.volume / 100;
    if (this.media) this.media.volume = this.volume;
    if (this.bus) this.bus.gain.value = this.volume * 0.38;
  }
  stop() {
    this.version++;
    this.playing = false;
    clearInterval(this.timer);
    if (this.media) {
      this.media.pause();
      this.media.removeAttribute('src');
      this.media = null;
    }
    if (this.bus) {
      this.bus.disconnect();
      this.bus = null;
    }
    this.onChange(false);
  }
  async toggle() {
    if (this.playing) {
      this.stop();
      return;
    }
    if (!this.source || this.source === 'off') {
      toast('未选择背景音乐');
      return;
    }
    const version = ++this.version;
    this.playing = true;
    this.onChange(true);
    try {
      const score = SCORES[this.source];
      if (!score) {
        const media = (this.media = new Audio(this.source));
        media.loop = true;
        media.volume = this.volume;
        await media.play();
        return;
      }
      const ctx = (this.ctx ??= new (window.AudioContext || window.webkitAudioContext)());
      await ctx.resume();
      if (this.version !== version) return;
      this.bus = ctx.createGain();
      this.bus.gain.value = this.volume * 0.38;
      this.bus.connect(ctx.destination);
      let n = 0,
        time = ctx.currentTime + 0.035;
      const tick = () => {
        if (time < ctx.currentTime - 0.25) time = ctx.currentTime;
        while (time < ctx.currentTime + 0.35) {
          const note = score.notes[n];
          if (note != null) this.tone(score.root + note, time, n % 2 ? 0.28 : 0.42, 2.45);
          if (n % 2 === 0) {
            const bass = score.bass[n >> 3] - 12 + [0, 7, 12, 7][(n % 8) / 2];
            this.tone(score.root + bass, time, 0.26, 3.4);
          }
          n = (n + 1) % score.notes.length;
          time += 30 / score.bpm;
        }
      };
      tick();
      this.timer = setInterval(tick, 125);
    } catch {
      if (version === this.version) {
        this.stop();
        toast('音乐未能播放，请检查音频格式或再点一次。');
      }
    }
  }
  tone(midi, time, amount, decay) {
    const ctx = this.ctx,
      hz = 440 * 2 ** ((midi - 69) / 12);
    const bell = this.source === 'bells';
    for (const [multiple, level, duration] of [
      [1, 1, 1],
      [2.001, 0.22, 0.55],
      [bell ? 4.012 : 3.01, bell ? 0.16 : 0.08, 0.23],
    ]) {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain();
      osc.frequency.value = hz * multiple;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.exponentialRampToValueAtTime(amount * level, time + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + decay * duration);
      osc.connect(gain).connect(this.bus);
      osc.start(time);
      osc.stop(time + decay * duration + 0.06);
    }
  }
}
