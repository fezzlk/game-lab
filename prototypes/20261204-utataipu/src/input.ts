export type InEvent =
  | { kind: 'letter'; letter: string; ts: number }
  | { kind: 'ui'; code: string; ts: number }
  | { kind: 'tap'; x: number; y: number; ts: number };

/** キーボード（ローマ字）・タッチ・マウスを 1 つの入力列にまとめる */
export class Input {
  private queue: InEvent[] = [];
  /** タッチで触られたら、かなパッドを出す */
  touchMode = new URLSearchParams(location.search).has('pad');
  /** ユーザー操作の中（イベントハンドラ内）で呼ばれる。音の解禁用 */
  onGesture: () => void = () => {};

  constructor(el: HTMLElement, toLogical: (cx: number, cy: number) => { x: number; y: number }) {
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      this.onGesture();
      // IME が日本語でも、物理キーで読む
      if (/^Key[A-Z]$/.test(e.code)) {
        e.preventDefault();
        this.queue.push({ kind: 'letter', letter: e.code.slice(3).toLowerCase(), ts: e.timeStamp });
      } else if (['Space', 'Enter', 'Escape', 'Backspace'].includes(e.code) || /^Digit[1-9]$/.test(e.code)) {
        e.preventDefault();
        this.queue.push({ kind: 'ui', code: e.code, ts: e.timeStamp });
      }
    });
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.onGesture();
      if (e.pointerType !== 'mouse') this.touchMode = true;
      const p = toLogical(e.clientX, e.clientY);
      this.queue.push({ kind: 'tap', x: p.x, y: p.y, ts: e.timeStamp });
    });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  drain(): InEvent[] {
    const q = this.queue;
    this.queue = [];
    return q;
  }
}
