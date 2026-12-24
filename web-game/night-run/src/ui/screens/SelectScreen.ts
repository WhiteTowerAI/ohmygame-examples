import type { Text } from 'pixi.js';

import { carColorName, tr } from '../../i18n';
import { LAP_CHOICES } from '../../net/messages';
import { COLORS, RACERS } from '../art/tokens';
import type { CarColor, Screen } from '../contract';
import type { Button } from '../kit/Button';
import { swatchButton } from '../kit/buttons';
import { fitText } from '../kit/text';
import { MenuScreen } from './MenuScreen';

type SelectData = Extract<Screen, { id: 'select' }>;

const CARS: readonly CarColor[] = [0, 1, 2, 3];
const CAPTION_GAP = 12;

interface Caption {
  readonly text: Text;
  readonly size: number;
  readonly max: number;
}

/**
 * Garage & Laps: customize driver name, truck paint colour (with confetti & live repaint), and race lap count (1/2/3/5).
 */
export class SelectScreen extends MenuScreen<SelectData> {
  private _name = '';
  private _car: CarColor = 0;
  private _laps = 3;
  private _swatches: Button[] = [];
  private _captions: Caption[] = [];

  public override mount(): void {
    this._name = this.data.name;
    this._car = this.data.car;
    this._laps = this.data.laps;
    super.mount();
  }

  public override update(data: SelectData): void {
    this.data = data;
    this._car = data.car;
    this._laps = data.laps;
    this.rebuild();
  }

  protected override build(): void {
    const { k, W, H, S } = this;
    const color = RACERS[this._car];
    const onName = (v: string): void => void (this._name = v);
    const done = (): void => this._done();

    this._swatches = [];
    this._captions = [];

    if (k === 'd') {
      const size = 94;
      const w = 520;
      const h = 566;
      const px = W - S.r - w;
      const py = Math.max(S.t, Math.round((H - h) / 2));

      this.begin(true);
      this.scrim('right', 0.92, 0.6);
      this.begin();
      const p = this.panel(px, py, w, h, { accent: COLORS.cyan });

      this.iconBtn('back', p.c.x + 20, p.c.y + 20, 40, 'secondary', done);
      this.title(tr('车库与赛制', 'Garage & Laps'), p.c.x + 80, p.c.y + 20, 38);

      this.label(tr('车手昵称', 'Driver Name'), p.c.x + 24, p.c.y + 82);
      this.nameField(p.c.x + 24, p.c.y + 102, 472, 52, this._name, color, onName, done);

      this.label(tr('比赛圈数', 'Race Laps'), p.c.x + 24, p.c.y + 174);
      this._lapRow(p.c.x + 24, p.c.y + 196, 472, 44);

      this.label(tr('卡车涂装', 'Truck Paint'), p.c.x + 24, p.c.y + 260);
      this._grid(p.c.x + 24, p.c.y + 284, 472, 4, size, 0, 14);

      this.button(tr('保存并返回', 'Save & Back'), p.c.x + 24, p.c.y + h - 80, 472, 56, 'primary', 'check', done, true);
      return;
    }

    this.begin(true);
    this.scrim(k === 'p' ? 'bottom' : 'right', k === 'p' ? 0.96 : 0.94, 0.72);
    this.begin();
    this.iconBtn('back', S.l, S.t, 44, 'secondary', done);
    this.title(tr('车库与赛制', 'Garage & Laps'), S.l + 68, S.t + 6, k === 'p' ? 30 : 26);

    if (k === 'p') {
      const bw = W - S.l - S.r;
      const y0 = H - S.b - 420;

      this.begin();
      this.label(tr('车手昵称', 'Driver Name'), S.l, y0);
      this.nameField(S.l, y0 + 20, bw, 50, this._name, color, onName, done);

      this.label(tr('比赛圈数', 'Race Laps'), S.l, y0 + 86);
      this._lapRow(S.l, y0 + 108, bw, 42);

      this.label(tr('卡车涂装', 'Truck Paint'), S.l, y0 + 168);
      this._grid(S.l, y0 + 190, bw, 4, 60, 0, 13);

      this.begin();
      this.button(tr('保存并返回', 'Save & Back'), S.l, H - S.b - 60, bw, 58, 'primary', 'check', done, true);
      return;
    }

    const x = W - S.r - 400;
    const y0 = Math.max(S.t + 12, H - S.b - 310);

    this.begin();
    this.label(tr('车手昵称', 'Driver Name'), x, y0);
    this.nameField(x, y0 + 18, 400, 44, this._name, color, onName, done);

    this.label(tr('比赛圈数', 'Race Laps'), x, y0 + 74);
    this._lapRow(x, y0 + 94, 400, 38);

    this.label(tr('卡车涂装', 'Truck Paint'), x, y0 + 144);
    this._grid(x, y0 + 164, 400, 4, 56, 0, 12);

    this.begin();
    this.button(tr('保存并返回', 'Save & Back'), x, H - S.b - 50, 400, 48, 'primary', 'check', done, true);
  }

  public override toastBottom(): number | null {
    const { k, H, S } = this;
    return k === 'p' ? H - S.b - 432 : k === 'l' ? H - S.b - 8 : null;
  }

  public override back(): boolean {
    this._done();
    return true;
  }

  private _lapRow(x: number, y: number, w: number, h: number): void {
    const gap = 10;
    const bw = (w - gap * (LAP_CHOICES.length - 1)) / LAP_CHOICES.length;
    LAP_CHOICES.forEach((laps, i) => {
      const active = this._laps === laps;
      this.button(
        tr(`${laps} 圈`, `${laps} ${laps === 1 ? 'Lap' : 'Laps'}`),
        x + i * (bw + gap),
        y,
        bw,
        h,
        active ? 'primary' : 'secondary',
        null,
        () => {
          if (this._laps === laps) return;
          this._laps = laps;
          this.host.memory.laps = laps;
          this.host.actions.setLaps(laps);
          this.host.kit.sound.play('tick');
          this.rebuild();
        },
      );
    });
  }

  private _grid(x: number, y: number, w: number, cols: number, size: number, pitch: number, ts: number): void {
    const cw = w / cols;
    for (const car of CARS) {
      const cx = x + ((car % cols) + 0.5) * cw;
      const sy = y + Math.floor(car / cols) * pitch;
      this._swatch(car, size, cx, sy, ts, cw);
    }
  }

  private _swatch(car: CarColor, size: number, cx: number, y: number, ts: number, max: number): void {
    const mode = (): 'selected' | null => (car === this._car ? 'selected' : null);
    const b = swatchButton(this.host.kit, RACERS[car], size, mode, () => this._pick(car));

    b.placeFace(cx - b.faceBox.w / 2, y);
    this.add(b, car === this._car);
    this._swatches.push(b);

    const caption = {
      text: this.text('', cx, y + size + CAPTION_GAP, { s: ts, w: 600, i: true, a: 'c' }),
      size: ts,
      max,
    };
    this._caption(caption, car);
    this._captions.push(caption);
  }

  private _caption({ text: t, size, max }: Caption, car: CarColor): void {
    t.text = car === this._car ? tr('当前座驾', 'Selected') : carColorName(RACERS[car].id);
    t.style.fontSize = size;
    fitText(t, max);
    t.style.fill = car === this._car ? COLORS.cyan : COLORS.white;
  }

  private _pick(car: CarColor): void {
    if (car === this._car) return;
    this._car = car;
    this.host.memory.car = car;
    this.host.actions.setCar(car);
    for (const s of this._swatches) s.refresh();
    this._captions.forEach((c, i) => this._caption(c, CARS[i]));

    const b = this._swatches[car];
    this.host.kit.sound.play('revBlip');
    this.host.flash(0.32, 0.28);
    if (!b) return;
    this.motion.punch(b.scale, 1.15);
    const at = this.host.fx.toLocal(b.getGlobalPosition());
    this.host.confetti(at.x, at.y, RACERS[car].main, 12, 0.8);
  }

  private _done(): void {
    const name = this._name.trim();
    if (name && name !== this.host.memory.name) {
      this.host.actions.setName(name);
      this.host.memory.name = name;
    }
    this.host.kit.sound.play('confirm');
    this.host.backLocal();
  }
}
