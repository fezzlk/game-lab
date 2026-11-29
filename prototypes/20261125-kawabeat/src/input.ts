/** タップ（論理座標）とキー入力を、1フレーム分ずつにまとめて渡す */
export class Input {
  taps: { x: number; y: number }[] = [];
  keys: string[] = [];
  /** マウスの位置（論理座標）。手牌のハイライト用 */
  hover: { x: number; y: number } | null = null;
  /** 最初の操作で音を鳴らせるようにする（自動再生制限のため、イベントの中で呼ぶ） */
  onGesture: () => void = () => {};
  private qTaps: { x: number; y: number }[] = [];
  private qKeys: string[] = [];

  constructor(el: HTMLElement, toLogical: (cx: number, cy: number) => { x: number; y: number }) {
    const prevent = new Set(['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter']);
    window.addEventListener('keydown', (e) => {
      if (prevent.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.qKeys.push(e.code);
      this.onGesture();
    });
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.qTaps.push(toLogical(e.clientX, e.clientY));
      this.hover = e.pointerType === 'mouse' ? toLogical(e.clientX, e.clientY) : null;
      this.onGesture();
    });
    el.addEventListener('pointermove', (e) => {
      this.hover = e.pointerType === 'mouse' ? toLogical(e.clientX, e.clientY) : null;
    });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** 1 フレームの最初に呼ぶ */
  poll(): void {
    this.taps = this.qTaps; this.qTaps = [];
    this.keys = this.qKeys; this.qKeys = [];
  }
}
