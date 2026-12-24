import type { Text } from 'pixi.js';
import { Container, Sprite, Texture } from 'pixi.js';

import { tr } from '../../i18n';
import { startFrame } from './CountdownView';
import { cardStickSize } from './hudArt';
import type { HudScene, HudServices } from './scene';
import { atAnchor, atFace, faceOf } from './sprites';
import { BODY, BOARD_800, BOARD_900, fit, hudText, MIST, place, placeMiddle, resize } from './text';

const KEY_BINDS: readonly (readonly string[])[] = [['W', 'S'], ['A', 'D'], ['C'], ['R'], ['Esc']];

function keyRowCopy(): readonly string[] {
  return [
    tr('加速、刹车与倒车', 'Drive, brake, reverse'),
    tr('左右转向（或方向键）', 'Steer (or the arrow keys)'),
    tr('切换视角', 'Camera'),
    tr('重回赛道', 'Back on track'),
    tr('暂停菜单', 'Race menu'),
  ];
}

function chaseHelp(): string {
  return tr(
    '推动摇杆加速并左右滑动转向；下拉刹车，松手滑行。',
    'Push the stick to drive and slide it to steer. Pull it down to brake, lift your thumb to coast.',
  );
}

function screenHelp(): string {
  return tr(
    '朝屏幕目标方向推动摇杆即可全速驶向该方向，松手滑行。',
    'Point the stick where you want to go on screen and the truck drives there flat out. Lift your thumb to coast.',
  );
}

export class ControlsCard extends Container {
  private readonly _plate = new Sprite();
  private readonly _title: Text;
  private readonly _fades: Text;
  private readonly _keys = new Container();
  private readonly _touch = new Container();
  private readonly _keySprites: Sprite[] = [];
  private readonly _keyWords: Text[] = [];
  private readonly _rowWords: Text[] = [];
  private readonly _stick = new Sprite();
  private readonly _knob = new Sprite();
  private readonly _help: Text;
  private readonly _camera = new Sprite();
  private readonly _cameraWord: Text;
  private readonly _services: HudServices;
  private _x = 0;
  private _y = 0;
  private _leaving = false;
  private _cameraMode = 'Chase';

  constructor(services: HudServices) {
    super();
    this._services = services;
    this._title = hudText(BOARD_900, 26, 0xffffff, tr('驾驶操作指南', 'How to drive'));
    this._fades = hudText(BODY, 13, MIST, tr('倒数至 3 自动收起', 'Leaves at 3'));
    const labels = keyRowCopy();
    KEY_BINDS.forEach((keys, idx) => {
      for (const key of keys) {
        const sprite = new Sprite();
        const word = hudText(BOARD_800, 20, 0xffffff, key);

        this._keySprites.push(sprite);
        this._keyWords.push(word);
        this._keys.addChild(sprite, word);
      }
      const row = hudText(BODY, 15, 0xffffff, labels[idx]);

      this._rowWords.push(row);
      this._keys.addChild(row);
    });
    this._help = hudText(BODY, 14, 0xffffff, screenHelp());
    this._help.style.wordWrap = true;
    this._help.style.lineHeight = 18;
    this._cameraWord = hudText({ family: 'driver', weight: '600' }, 15, 0xffffff, tr('视角', 'Camera'));
    this._touch.addChild(this._stick, this._knob, this._help, this._camera, this._cameraWord);
    this.addChild(this._plate, this._title, this._fades, this._keys, this._touch);
    this.visible = false;
  }

  public layout(scene: HudScene): void {
    const start = scene.start;

    this._title.text = tr('驾驶操作指南', 'How to drive');
    this._fades.text = tr('倒数至 3 自动收起', 'Leaves at 3');
    this._cameraWord.text = tr('视角', 'Camera');
    this._help.text = this._cameraMode === 'Chase' ? chaseHelp() : screenHelp();

    if (!start) return;
    const { box, sizes, spec } = scene;
    const d = box.kind === 'desktop';
    const p = box.kind === 'portrait';
    const l = box.kind === 'landscape';
    const art = start.art('card');
    const f = faceOf(art);
    const lightsBottom = startFrame(box, sizes).lightsBottom;
    const labels = keyRowCopy();

    this._x = (box.width - sizes.cardW) / 2;
    this._y = d
      ? lightsBottom + 8
      : p
        ? box.safe.top + 86 + spec.map + 10
        : Math.max(box.safe.top + spec.plateH + 12, lightsBottom + 8);
    this.position.set(this._x, this._y);
    this._plate.texture = start.texture('card');
    atFace(this._plate, art, 0, 0);
    resize(this._title, d ? 26 : 22);
    place(this._title, 22, l ? 14 : 18);
    place(this._fades, f.w - 20, l ? 20 : 24, 'right');
    this._keys.visible = !scene.touch;
    this._touch.visible = scene.touch;
    if (!scene.touch) {
      let k = 0;

      KEY_BINDS.forEach((keys, i) => {
        const left = i < 3;
        const rx = left ? 22 : 312;
        const ry = 62 + (i % 3) * 56;
        let kx = rx;

        for (const key of keys) {
          const wide = key.length > 1;
          const keyArt = start.art(wide ? 'keyWide' : 'key');
          const kc = keyArt.content ?? faceOf(keyArt);
          const kf = faceOf(keyArt);
          const sprite = this._keySprites[k];

          sprite.texture = start.texture(wide ? 'keyWide' : 'key');
          atFace(sprite, keyArt, kx, ry);
          placeMiddle(this._keyWords[k], kx + kc.x - kf.x + kc.w / 2, ry + kc.y - kf.y + kc.h / 2 + 1);
          kx += kf.w + 6;
          k++;
        }
        fit(this._rowWords[i], labels[i], 15, left ? 170 : 150);
        place(this._rowWords[i], rx + (left ? 96 : 62), ry + 11);
      });

      return;
    }
    const s = cardStickSize(box.kind);
    const sy = l ? 46 : 56;
    const stickArt = start.art('cardStick');

    this._stick.texture = start.texture('cardStick');
    atAnchor(this._stick, stickArt, 22 + s / 2, sy + s / 2);
    this._knob.texture = start.texture('cardKnob');
    atAnchor(this._knob, start.art('cardKnob'), 22 + s / 2, sy + s / 2 - s * 0.16);
    this._help.style.wordWrapWidth = p ? sizes.cardW - s - 70 : l ? 170 : 160;
    place(this._help, s + 40, sy + (l ? 0 : 4));
    const iy = p ? sy + s + 12 : sy + s / 2 - 20;
    const ix = p ? 22 : l ? 300 : 280;

    this._camera.texture = start.texture('cardCam');
    atFace(this._camera, start.art('cardCam'), ix, iy);
    place(this._cameraWord, ix + 50, iy + 12);
  }

  public setCamera(camera: string): void {
    this._cameraMode = camera;
    const help = camera === 'Chase' ? chaseHelp() : screenHelp();

    if (this._help.text !== help) this._help.text = help;
  }

  public blocks(left: number, top: number, w: number, h: number): boolean {
    if (!this.visible || this.alpha < 0.05) return false;
    const x = this._x + this._plate.x;
    const y = this._y + this._plate.y;

    return left < x + this._plate.width && left + w > x && top < y + this._plate.height && top + h > y;
  }

  public show(): void {
    this._leaving = false;
    this._services.motion.slot(this, this._x, this._y, 0, 30);
  }

  public unbind(): void {
    this._services.motion.kill(this, this.position, this.skew);
    this.visible = false;
    for (const s of [this._plate, this._stick, this._knob, this._camera, ...this._keySprites]) {
      s.texture = Texture.EMPTY;
    }
  }

  public hide(): void {
    if (!this.visible || this._leaving) return;
    this._leaving = true;
    this._services.motion.whip(this, 80, 0);
  }

  public cut(): void {
    if (this._leaving) return;
    this._services.motion.kill(this, this.position, this.skew);
    this.visible = false;
  }
}
