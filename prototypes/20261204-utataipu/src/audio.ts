import { P } from './params';
import { SONG, type Line } from './lyrics';
import type { Rank, Verdict } from './session';

/** ペンタトニックの段 → 周波数（0=C4） */
export function degFreq(deg: number): number {
  const scale = [0, 2, 4, 7, 9];
  const semi = scale[deg % 5] + 12 * Math.floor(deg / 5);
  return 261.63 * Math.pow(2, semi / 12);
}

const CHORDS: { root: number; third: number }[] = [
  { root: 48, third: 4 }, // C
  { root: 45, third: 3 }, // Am
  { root: 41, third: 4 }, // F
  { root: 43, third: 4 }, // G
];
const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

/**
 * 音はすべて WebAudio で合成（素材ファイルなし）。
 * 効果音の優先度：ぴったり（歌う音）＞ ミスタイプ ＞ ミス ＞ ランク音（#032 重要度で効果音バランスを取る）。
 * 伴奏のテンポは歌の速さに合わせて 100BPM（#025 ゲームに合ったテンポ感）。
 */
export class Sfx {
  ctx: AudioContext | null = null;
  master!: GainNode;
  bus: GainNode | null = null;
  noise!: AudioBuffer;
  muted = safeGet('utataipu.muted') === '1';
  guideOn = safeGet('utataipu.guide') !== '0';

  unlock(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  latency(): number {
    const c = this.ctx as (AudioContext & { outputLatency?: number }) | null;
    return c ? (c.outputLatency ?? 0) + (c.baseLatency ?? 0) : 0;
  }

  toggleMute(): void {
    this.muted = !this.muted;
    safeSet('utataipu.muted', this.muted ? '1' : '0');
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.5, this.ctx.currentTime, 0.02);
  }

  toggleGuide(): void {
    this.guideOn = !this.guideOn;
    safeSet('utataipu.guide', this.guideOn ? '1' : '0');
  }

  /**
   * 曲（または一部）を予約して鳴らす。fromBeat から toBeat まで。
   * 戻り値は fromBeat が鳴る時刻（AudioContext の時計）。
   */
  playMusic(lines: Line[], fromBeat: number, toBeat: number): number {
    const ctx = this.ctx!;
    this.stopMusic();
    const bus = ctx.createGain();
    bus.gain.value = 1;
    bus.connect(this.master);
    this.bus = bus;
    const bpm = P.bpm, spb = 60 / bpm;
    const startAt = ctx.currentTime + 0.15;
    const at = (beat: number) => startAt + (beat - fromBeat) * spb;
    const back = P.backVol;
    for (let b = Math.ceil(fromBeat * 2) / 2; b < toBeat; b += 0.5) {
      const t = at(b);
      const bar = Math.floor(b / 4) % CHORDS.length;
      const ch = CHORDS[bar];
      const whole = Number.isInteger(b);
      // ハイハット：裏拍を強く
      this.noiseHit(t, whole ? 0.03 : 0.05, whole ? 0.05 * back : 0.09 * back, 7000, bus);
      // アルペジオ
      const third = [0, ch.third, 7, 12][Math.floor((b * 2) % 4)];
      this.tone(midi(ch.root + 12 + third), t, 0.22, 'triangle', 0.07 * back, bus);
      if (whole) {
        const beatInBar = b % 4;
        // キック（1・3拍）／スネア（2・4拍）：拍を耳で数えられるように
        if (beatInBar % 2 === 0) this.kick(t, 0.5 * back, bus);
        else this.noiseHit(t, 0.12, 0.28 * back, 2500, bus);
        this.tone(midi(ch.root), t, 0.45, 'sine', 0.3 * back, bus);
      }
    }
    // ガイド（歌のメロディ）。歌う文字ごとに 1 音
    if (this.guideOn) {
      for (const l of lines) {
        for (const m of l.moras) {
          const beat = (m.time * bpm) / 60;
          if (beat < fromBeat || beat >= toBeat) continue;
          this.tone(degFreq(m.deg + 5), at(beat), Math.max(0.12, m.durBeats * spb * 0.85), 'sine', 0.22 * P.guideVol, bus);
        }
      }
    }
    return startAt;
  }

  stopMusic(): void {
    if (this.bus) {
      const b = this.bus;
      b.gain.setTargetAtTime(0, this.ctx!.currentTime, 0.02);
      setTimeout(() => b.disconnect(), 200);
      this.bus = null;
    }
  }

  /** 文字を打ち終えたとき：歌う音。ぴったりは明るく、ずれは鈍く */
  sing(deg: number, verdict: Verdict): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (verdict === 'perfect') {
      this.tone(degFreq(deg + 5), t, 0.28, 'square', 0.16);
      this.tone(degFreq(deg + 10), t, 0.18, 'sine', 0.1);
    } else if (verdict === 'miss') {
      this.tone(140, t, 0.18, 'triangle', 0.12);
    } else {
      this.tone(degFreq(deg), t, 0.2, 'triangle', 0.14);
    }
  }

  typo(): void {
    if (!this.ctx) return;
    this.tone(120, this.ctx.currentTime, 0.12, 'sawtooth', 0.1);
  }

  /** 行のランク音 */
  rank(r: Rank): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const seq = r === 'S' ? [0, 4, 7, 12, 16] : r === 'A' ? [0, 4, 7, 12] : r === 'B' ? [0, 4, 7] : [7, 3];
    seq.forEach((s, i) => this.tone(523.25 * Math.pow(2, s / 12), t + i * 0.07, 0.2, 'square', 0.1));
  }

  click(): void {
    if (!this.ctx) return;
    this.tone(660, this.ctx.currentTime, 0.06, 'square', 0.08);
  }

  private tone(freq: number, t: number, dur: number, type: OscillatorType, vol: number, dest?: AudioNode): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    const tt = Math.max(t, ctx.currentTime);
    g.gain.setValueAtTime(vol, tt);
    g.gain.exponentialRampToValueAtTime(0.001, tt + dur);
    o.connect(g).connect(dest ?? this.master);
    o.start(tt); o.stop(tt + dur + 0.02);
  }

  private noiseHit(t: number, dur: number, vol: number, freq: number, dest: AudioNode): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = freq / 2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(t); src.stop(t + dur + 0.02);
  }

  private kick(t: number, vol: number, dest: AudioNode): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.15);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g).connect(dest);
    o.start(t); o.stop(t + 0.25);
  }
}

function safeGet(k: string): string | null {
  try { return localStorage.getItem(k); } catch { return null; }
}
function safeSet(k: string, v: string): void {
  try { localStorage.setItem(k, v); } catch { /* 保存できなくても遊べる */ }
}

export const SONG_TITLE = SONG.title;
