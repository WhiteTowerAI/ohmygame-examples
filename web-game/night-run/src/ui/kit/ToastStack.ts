import { CanvasTextMetrics, Container, Rectangle, Sprite, Texture } from 'pixi.js';

import { tr } from '../../i18n';
import type { IconName } from '../art/icons';
import type { ToastTone } from '../art/panels';
import { toastSvg } from '../art/panels';
import type { RacerColor } from '../art/tokens';
import { COLORS, MOTION } from '../art/tokens';
import type { Toast, UiCue } from '../contract';
import { ArtSprite } from './ArtSprite';
import type { UiKit } from './kit';
import { Motion } from './Motion';
import { fitText, makeText } from './text';

export type MenuToast = Toast | { kind: 'shared' };

export interface ToastHang {
  readonly side: 'left' | 'centre' | 'right';
  readonly top: number;
}

export interface ToastScreen {
  toastBottom(): number | null;
  toastHang(): ToastHang;
  toastSide(): 'left' | 'right';
}

interface Item {
  readonly toast: MenuToast;
  readonly node: Container;
  readonly motion: Motion;
  leaving: boolean;
  shown: boolean;
  shownAt: number;
  endsAt: number;
  timer: ReturnType<Motion['delay']> | null;
}

interface ToastLook {
  readonly tone: ToastTone;
  readonly text: string;
  readonly sub?: string;
  readonly color?: RacerColor;
  readonly icon?: IconName;
  readonly cue: UiCue;
  readonly pitch: number;
}

interface Place {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly alpha: number;
}

const STAY_S = 3.2;
const HURRY_S = 1.6;
const QUEUE_MAX = 3;
const PEEK_Y = 7;
const PEEK_SCALE = 0.05;
const PEEK_ALPHA = [1, 0.8, 0.5, 0];

function lookOf(toast: MenuToast, wide: boolean): ToastLook {
  switch (toast.kind) {
    case 'linkCopied':
      return {
        tone: 'info',
        text: wide
          ? tr('赛道分享链接已复制，快发给好友吧！', 'Track link copied. Paste it to your friends.')
          : tr('链接已复制', 'Link copied'),
        icon: 'copy',
        cue: 'pluck',
        pitch: 1.12,
      };
    case 'shared':
      return {
        tone: 'info',
        text: tr('赛道已分享', 'Shared'),
        sub: tr('好友打开链接即可直接试跑你的赛道。', 'Friends can open the link to race your track.'),
        icon: 'share',
        cue: 'pluck',
        pitch: 1.12,
      };
    case 'notice':
      return { tone: 'info', text: toast.text, cue: 'pluck', pitch: 1 };
  }
}

export class ToastStack {
  public readonly container = new Container();
  private readonly _kit: UiKit;
  private readonly _screen: () => ToastScreen | null;
  private readonly _items: Item[] = [];

  constructor(kit: UiKit, screen: () => ToastScreen | null) {
    this._kit = kit;
    this._screen = screen;
    this.container.eventMode = 'none';
  }

  public push(toast: MenuToast): void {
    const item: Item = {
      toast,
      node: new Container(),
      motion: new Motion(),
      leaving: false,
      shown: false,
      shownAt: 0,
      endsAt: 0,
      timer: null,
    };
    const look = lookOf(toast, false);

    this.container.addChild(item.node);
    this._paint(item);
    this._items.push(item);
    this._kit.sound.play(look.cue, look.pitch);
    const waiting = this._live().filter((i) => !i.shown);

    while (waiting.length > QUEUE_MAX) this._drop(waiting.shift()!);
    const front = this._live().find((i) => i.shown);

    if (front) {
      this._hurry(front);
      this._restack(true, item);
    } else this._toFront(item, true);
  }

  public relayout(): void {
    for (const item of this._live()) {
      item.motion.stop(item.node, item.node.scale);
      this._paint(item);
    }
    this._restack(false);
  }

  public restack(): void {
    this._restack(true);
  }

  public clear(): void {
    for (const item of this._items.slice()) this._drop(item);
  }

  public destroy(): void {
    this.clear();
    this.container.destroy({ children: true });
  }

  private _live(): Item[] {
    return this._items.filter((i) => !i.leaving);
  }

  private _start(item: Item, seconds: number): void {
    item.shown = true;
    item.shownAt = performance.now();
    item.endsAt = item.shownAt + seconds * 1000;
    item.timer = item.motion.delay(seconds, () => this._leave(item));
  }

  private _toFront(item: Item, entering: boolean): void {
    this._start(item, this._live().some((i) => !i.shown && i !== item) ? HURRY_S : STAY_S);
    this._restack(true, entering ? item : null);
    this._punchCell(item);
  }

  private _hurry(front: Item): void {
    const now = performance.now();
    const left = Math.max(0, HURRY_S - (now - front.shownAt) / 1000);

    if (front.endsAt - now <= left * 1000) return;
    front.timer?.kill();
    front.endsAt = now + left * 1000;
    front.timer = front.motion.delay(left, () => this._leave(front));
  }

  private _paint(item: Item): void {
    const L = this._kit.layout;
    const look = lookOf(item.toast, L.kind === 'd');
    const { w, h } = this._size(item);
    const art = toastSvg(look.tone, { width: w, height: h, color: look.color, icon: look.icon });
    const f = art.face!;
    const c = art.content!;
    const plate = new ArtSprite(this._kit.textures, art, L.density);
    const size = L.kind === 'd' ? 16 : L.kind === 'l' ? 14 : 15;
    const max = c.w - 8;
    let text = makeText(look.text, 0, 0, { s: size, w: 600 }, L.textResolution);
    let lines = 1;
    let line = size;

    if (text.width > max && !look.sub) {
      text.destroy();
      line = Math.round((size - 2) * 1.15);
      text = makeText(look.text, 0, 0, { s: size - 2, w: 600, wrap: max, lh: 1.15 }, L.textResolution);
      lines = CanvasTextMetrics.measureText(look.text, text.style).lines.length;
      if (lines > 2) {
        text.destroy();
        text = makeText(look.text, 0, 0, { s: size, w: 600, max }, L.textResolution);
        lines = 1;
        line = size;
      }
    } else if (text.width > max) fitText(text, max);

    this._unpaint(item);
    plate.position.set(-f.x, -f.y);
    item.node.addChild(plate, text);
    if (look.sub) {
      const subSize = size - 3;
      const sub = makeText(look.sub, 0, 0, { s: subSize, c: COLORS.mist, max: c.w - 8 }, L.textResolution);
      const top = c.y - f.y + (h - size - subSize - 5) / 2;

      text.position.set(c.x - f.x, top);
      sub.position.set(c.x - f.x, top + size + 5);
      item.node.addChild(sub);
    } else text.position.set(c.x - f.x, c.y - f.y + (h - line * lines) / 2);
    item.node.pivot.set(w / 2, h);
  }

  private _unpaint(item: Item): void {
    for (const child of item.node.removeChildren()) {
      item.motion.stop(child, child.scale);
      if (child instanceof Sprite && !(child instanceof ArtSprite) && child.texture.source !== Texture.EMPTY.source) {
        child.texture.destroy(false);
      }
      child.destroy({ children: true });
    }
  }

  private _size(item: Item): { w: number; h: number } {
    const L = this._kit.layout;
    const tall = item.toast.kind === 'shared' ? 16 : 0;

    if (L.kind === 'd') return { w: 420, h: 52 + tall };
    if (L.kind === 'p') return { w: L.W - L.safe.l - L.safe.r, h: 46 + tall };

    return { w: 256, h: 46 + tall };
  }

  private _places(): [Item, Place][] {
    const L = this._kit.layout;
    const live = this._live();
    const queue = [...live.filter((i) => i.shown), ...live.filter((i) => !i.shown)];
    const out: [Item, Place][] = [];

    if (!queue.length) return out;
    const screen = this._screen();
    const desk = L.kind === 'd';
    const front = this._size(queue[0]).h;
    const hang = desk ? (screen?.toastHang() ?? { side: 'centre', top: L.safe.t }) : null;
    const bottom = screen?.toastBottom() ?? (L.kind === 'p' ? L.H - L.safe.b - 100 : L.H - L.safe.b - 58);
    const top = hang ? hang.top : bottom - front;
    const side = hang ? hang.side : (screen?.toastSide() ?? 'left');

    for (let k = queue.length - 1; k >= 0; k--) {
      const item = queue[k];
      const { w, h } = this._size(item);
      const scale = 1 - PEEK_SCALE * k;
      const tall = h * scale;
      const y = desk ? Math.max(top + front + PEEK_Y * k, top + tall) : Math.min(top + front, top - PEEK_Y * k + tall);
      const x = side === 'left' ? L.safe.l + w / 2 : side === 'right' ? L.W - L.safe.r - w / 2 : L.W / 2;

      out.push([item, { x, y, scale, alpha: PEEK_ALPHA[Math.min(k, 3)] }]);
    }

    return out;
  }

  private get _edge(): number {
    return this._kit.layout.kind === 'd' ? -1 : 1;
  }

  private _restack(animate: boolean, entering: Item | null = null): void {
    for (const [item, at] of this._places()) {
      this.container.addChild(item.node);
      if (item === entering) this._enter(item, at);
      else this._move(item, at, animate);
    }
  }

  private _move(item: Item, at: Place, animate: boolean): void {
    const node = item.node;
    const m = item.motion;

    if (node.x === at.x && node.y === at.y && node.scale.x === at.scale && node.alpha === at.alpha) return;
    m.stop(node, node.scale);
    if (!animate || m.reduced) {
      node.position.set(at.x, at.y);
      node.scale.set(at.scale);
      node.alpha = at.alpha;

      return;
    }
    m.to(node, { x: at.x, y: at.y, alpha: at.alpha, ...MOTION.slot });
    m.to(node.scale, { x: at.scale, y: at.scale, ...MOTION.slot });
  }

  private _enter(item: Item, at: Place): void {
    const node = item.node;
    const m = item.motion;

    node.position.set(at.x, at.y);
    node.scale.set(at.scale);
    if (m.reduced) {
      m.fromTo(node, { alpha: 0 }, { alpha: at.alpha, duration: 0.15 });

      return;
    }
    m.fromTo(node, { y: at.y + 30 * this._edge, alpha: 0 }, { y: at.y, alpha: at.alpha, ...MOTION.slot });
  }

  private _punchCell(item: Item): void {
    const plate = item.node.children[0];

    if (!(plate instanceof ArtSprite) || item.motion.reduced) return;
    void plate.loaded.then(() => {
      if (item.leaving || plate.destroyed || plate.texture === Texture.EMPTY) return;
      const f = plate.art.face!;
      const frame = new Rectangle(f.x + 2, f.y + 2, f.h * 1.05 + 6, f.h - 4);
      const cell = new Sprite(new Texture({ source: plate.texture.source, frame }));

      cell.anchor.set(0.5);
      cell.position.set(plate.x + frame.x + frame.width / 2, plate.y + frame.y + frame.height / 2);
      item.node.addChild(cell);
      item.motion.fromTo(
        cell.scale,
        { x: 1.35, y: 1.35 },
        {
          x: 1,
          y: 1,
          ...MOTION.punch,
          onComplete: () => {
            cell.texture.destroy(false);
            cell.destroy();
          },
        },
      );
    });
  }

  private _leave(item: Item): void {
    if (item.leaving) return;
    item.leaving = true;
    item.timer = null;
    item.motion.kill();
    item.motion.to(item.node, {
      y: item.node.y + 24 * this._edge,
      alpha: 0,
      ...MOTION.whip,
      onComplete: () => this._drop(item),
    });
    const next = this._live().find((i) => !i.shown);

    if (next) this._toFront(next, false);
    else this._restack(true);
  }

  private _drop(item: Item): void {
    const i = this._items.indexOf(item);

    if (i >= 0) this._items.splice(i, 1);
    this._unpaint(item);
    item.motion.destroy();
    item.node.destroy({ children: true });
  }
}
