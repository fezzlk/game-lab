import { P } from './params';
import { numOf, suitOf } from './tiles';

/** 曲の層。手牌が育つほど音が厚くなる（桜井氏 #025 テンポ、#032 効果音は重要度で） */
export interface Layers { bass: boolean; pad: boolean; lead: boolean; tension: boolean }

const PENTA = [0, 2, 4, 7, 9];
const midi = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

/** 音はすべて WebAudio で合成（素材ファイルなし） */
export class Sfx {
  ctx: AudioContext | null = null;
  master!: GainNode;
  noise!: AudioBuffer;
  muted = false;

  constructor() {
    try { this.muted = localStorage.getItem('kawabeat.muted') === '1'; } catch { /* 保存できなくても動く */ }
  }

  unlock(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.applyVolume();
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  applyVolume(): void {
    if (this.ctx) this.master.gain.value = this.muted ? 0 : P.volume;
  }

  toggleMute(): void {
    this.muted = !this.muted;
    try { localStorage.setItem('kawabeat.muted', this.muted ? '1' : '0'); } catch { /* 無視 */ }
    this.applyVolume();
  }

  tone(freq: number, delay: number, dur: number, type: OscillatorType, gain: number, endFreq?: number): void {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008); // アタック強め
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  burst(delay: number, dur: number, freq: number, q: number, gain: number, type: BiquadFilterType = 'bandpass'): void {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t); src.stop(t + dur + 0.05);
  }

  /** 牌を切る音：パチッという打牌音と、牌の数字・種類で決まる音（萬＝低いドラム的、筒＝中、索＝高い、字牌＝中くらい）。tile は種類 */
  discard(tile: number, grade: string): void {
    // 字牌は東南西北白發中の順に、中くらいの高さ
    const honor = tile >= 27;
    const n = honor ? tile - 27 : numOf(tile) - 1, s = honor ? 1 : suitOf(tile);
    const deg = PENTA[n % 5] + 12 * Math.floor(n / 5);
    const base = (honor ? 64 : [48, 60, 72][s]) + deg;
    const type: OscillatorType = s === 0 ? 'square' : s === 1 ? 'triangle' : 'sine';
    this.burst(0, 0.05, 2400, 1.2, 0.5);
    this.tone(midi(base), 0, s === 0 ? 0.18 : 0.28, type, grade === 'best' ? 0.3 : 0.2);
    if (grade === 'best') this.tone(midi(base + 12), 0.02, 0.2, 'sine', 0.12);
    if (grade === 'bad') this.tone(midi(base - 1), 0.03, 0.15, 'sawtooth', 0.06);
  }

  /** 時間切れのツモ切り */
  timeout(): void { this.tone(220, 0, 0.25, 'sawtooth', 0.12, 150); }

  riichi(): void {
    this.tone(110, 0, 0.7, 'sawtooth', 0.22, 55);
    this.tone(116.5, 0, 0.7, 'sawtooth', 0.15, 58);
    this.burst(0, 0.4, 800, 0.7, 0.3);
  }

  win(): void {
    [0, 4, 7, 12, 16, 19, 24].forEach((semi, i) => {
      this.tone(midi(60 + semi), i * 0.07, 0.5, 'square', 0.13);
      this.tone(midi(48 + semi), i * 0.07, 0.6, 'triangle', 0.12);
    });
    this.burst(0.5, 0.6, 6000, 0.5, 0.2, 'highpass');
  }

  lose(): void {
    this.burst(0, 0.5, 300, 0.6, 0.6);
    this.tone(180, 0, 0.5, 'sawtooth', 0.22, 60);
    this.tone(130, 0.12, 0.5, 'square', 0.12, 50);
  }

  /** 流局 */
  draw(): void { [0, -3, -7].forEach((s, i) => this.tone(midi(64 + s), i * 0.15, 0.4, 'triangle', 0.14)); }

  start(): void { [0, 4, 7].forEach((s, i) => this.tone(midi(64 + s), i * 0.05, 0.2, 'square', 0.12)); }

  /** 1 拍ごとに呼ぶ。拍数 i は局の頭から数える。spb は 1 拍の秒数 */
  beat(i: number, spb: number, layers: Layers): void {
    if (!this.ctx) return;
    // キックは毎拍、ハットは裏拍
    this.tone(140, 0, 0.16, 'sine', 0.5, 42);
    this.burst(spb / 2, 0.04, 7000, 0.7, 0.12, 'highpass');
    if (i % 4 === 2) this.burst(0, 0.12, 1800, 0.8, 0.14); // スネア
    const bar = Math.floor(i / 4);
    const root = [45, 45, 43, 41][bar % 4]; // A, A, G, F
    if (layers.bass) {
      this.tone(midi(root - 12), 0, spb * 0.8, 'triangle', 0.32);
      this.tone(midi(root - 12 + (i % 2 ? 7 : 0)), spb / 2, spb * 0.4, 'triangle', 0.2);
    }
    if (layers.pad && i % 4 === 0) {
      [0, 3, 7].forEach((s) => this.tone(midi(root + 12 + s), 0, spb * 3.8, 'sine', 0.07));
    }
    if (layers.lead) {
      const pat = [0, 2, 4, 2, 3, 1, 4, 3];
      for (let k = 0; k < 2; k++) {
        const d = pat[(i * 2 + k) % 8];
        this.tone(midi(root + 24 + PENTA[d]), (spb / 2) * k, spb * 0.4, 'square', 0.07);
      }
    }
    if (layers.tension && i % 2 === 1) {
      this.tone(midi(root - 24), 0, spb * 0.9, 'sawtooth', 0.12);
      this.tone(midi(root - 18), 0, spb * 0.9, 'sawtooth', 0.08);
    }
  }
}

