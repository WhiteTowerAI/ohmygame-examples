// The battlefield: the platform backdrop, the Stoker and the foes, and the
// effects that make hits, steam and heat readable. Positions are in CSS
// pixels; the camera zooms by devicePixelRatio so art stays sharp.

import Phaser from 'phaser';
import { ART, foeArt } from './art';
import type { FoeId } from './game/foes';

/** Where the platform surface sits in the background image, as a fraction of its height. */
const FLOOR_IN_IMAGE = 0.76;
const BACKGROUND_SIZE = { width: 1600, height: 900 };

/** Foe height in hero heights, and how far it floats above the floor. */
const FOE_SIZE: Record<FoeId, { height: number; lift: number }> = {
  sprite: { height: 0.5, lift: 0.42 },
  hound: { height: 0.62, lift: 0 },
  bat: { height: 0.62, lift: 0.5 },
  knight: { height: 1.02, lift: 0 },
  golem: { height: 1.06, lift: 0 },
  wraith: { height: 1.02, lift: 0.06 },
  engine: { height: 1.3, lift: 0 },
};

export interface ActorBox {
  /** Centre x, top of the art and floor y, in CSS pixels. */
  x: number;
  top: number;
  bottom: number;
  width: number;
}

export interface StageLayout {
  hero: ActorBox;
  foes: Map<number, ActorBox>;
}

export interface StageView {
  width: number;
  height: number;
  /** CSS y the characters stand on. */
  floor: number;
  /** Height of the area above the floor that the characters may use. */
  room: number;
  narrow: boolean;
  /** The catalog cover: no console, bigger characters, hero further in. */
  cover?: boolean;
}

interface Actor {
  uid: number;
  id: FoeId;
  sprite: Phaser.GameObjects.Image;
  x: number;
  y: number;
  bob: Phaser.Tweens.Tween | null;
}

export interface StageOptions {
  motion: boolean;
  onLayout: (layout: StageLayout) => void;
  onReady: () => void;
}

class BattleScene extends Phaser.Scene {
  view: StageView = { width: 1, height: 1, floor: 1, room: 1, narrow: false };
  motion = true;
  private background!: Phaser.GameObjects.Image;
  private hero!: Phaser.GameObjects.Image;
  private heroHome = { x: 0, y: 0 };
  private heroBob: Phaser.Tweens.Tween | null = null;
  private aura!: Phaser.GameObjects.Image;
  private embers!: Phaser.GameObjects.Particles.ParticleEmitter;
  private foes = new Map<number, Actor>();
  private blazing = false;

  constructor(private options: StageOptions) {
    super('battle');
  }

  preload(): void {
    this.load.image('bg', ART.background);
    this.load.image('hero', ART.hero);
    for (const id of Object.keys(FOE_SIZE) as FoeId[]) this.load.image(`foe-${id}`, foeArt(id));
  }

  create(): void {
    this.makeTextures();
    this.cameras.main.setOrigin(0, 0);
    this.background = this.add.image(0, 0, 'bg').setOrigin(0, 0).setDepth(-10);
    this.aura = this.add.image(0, 0, 'glow').setTint(0xff7a1a).setAlpha(0).setDepth(1);
    this.hero = this.add.image(0, 0, 'hero').setOrigin(0.5, 1).setDepth(2);
    this.embers = this.add.particles(0, 0, 'ember', {
      lifespan: { min: 700, max: 1300 },
      speedY: { min: -90, max: -40 },
      speedX: { min: -18, max: 18 },
      scale: { start: 1.3, end: 0 },
      alpha: { start: 1, end: 0 },
      tint: [0xffd27a, 0xff9a3c, 0xff6a1a],
      blendMode: Phaser.BlendModes.ADD,
      frequency: 45,
      emitting: false,
    }).setDepth(3);
    this.applyView();
    this.options.onReady();
  }

  private makeTextures(): void {
    // A soft round glow: stacked translucent circles, brightest in the middle.
    const glow = this.make.graphics({}, false);
    for (let radius = 128; radius > 0; radius -= 4) glow.fillStyle(0xffffff, 0.07).fillCircle(128, 128, radius);
    glow.generateTexture('glow', 256, 256);
    glow.destroy();
    const dot = this.make.graphics({}, false);
    dot.fillStyle(0xffffff, 1).fillCircle(5, 5, 5);
    dot.generateTexture('ember', 10, 10);
    dot.clear().fillStyle(0xffffff, 0.55).fillCircle(24, 24, 24).fillStyle(0xffffff, 0.5).fillCircle(24, 24, 16);
    dot.generateTexture('puff', 48, 48);
    dot.destroy();
  }

  // ----- Layout -----

  setView(view: StageView): void {
    this.view = view;
    if (this.background) this.applyView();
  }

  private heroHeight(): number {
    const { width, room, narrow } = this.view;
    if (this.view.cover) return Math.round(room * 0.8);
    return Math.round(Math.min(room * 0.74, width * (narrow ? 0.36 : 0.26), 340));
  }

  private applyView(): void {
    const { width, height, floor } = this.view;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.scale.resize(Math.round(width * dpr), Math.round(height * dpr));
    this.cameras.main.setZoom(dpr);

    // Cover the canvas while keeping the platform under the characters' feet.
    const image = BACKGROUND_SIZE;
    const below = image.height * (1 - FLOOR_IN_IMAGE);
    const scale = Math.max(width / image.width, height / image.height, (height - floor) / below, floor / (image.height * FLOOR_IN_IMAGE));
    this.background.setScale(scale);
    this.background.setPosition((width - image.width * scale) / 2, floor - image.height * FLOOR_IN_IMAGE * scale);

    const heroHeight = this.heroHeight();
    this.hero.setScale(heroHeight / this.hero.height);
    this.heroHome = { x: Math.round(width * (this.view.cover ? 0.47 : this.view.narrow ? 0.2 : 0.24)), y: floor };
    this.hero.setPosition(this.heroHome.x, this.heroHome.y);
    this.aura.setPosition(this.heroHome.x, floor - heroHeight * 0.5).setScale((heroHeight * 1.9) / 256);
    this.embers.setPosition(this.heroHome.x - heroHeight * 0.2, floor - heroHeight * 0.78);
    this.layoutFoes();
    this.startIdle();
  }

  private layoutFoes(): void {
    const { width, floor, narrow } = this.view;
    const heroHeight = this.heroHeight();
    const actors = [...this.foes.values()];
    const left = width * (this.view.cover ? 0.62 : narrow ? 0.44 : 0.52);
    const right = width * (this.view.cover ? 1.22 : narrow ? 0.97 : 0.92);
    const slot = (right - left) / Math.max(1, actors.length);
    actors.forEach((actor, index) => {
      const size = FOE_SIZE[actor.id];
      let scale = (heroHeight * size.height) / actor.sprite.height;
      scale = Math.min(scale, (slot * 0.92) / actor.sprite.width);
      actor.sprite.setScale(scale);
      actor.x = Math.round(left + slot * (index + 0.5));
      actor.y = Math.round(floor - heroHeight * size.lift);
      actor.sprite.setPosition(actor.x, actor.y);
    });
    this.reportLayout();
  }

  private reportLayout(): void {
    const box = (sprite: Phaser.GameObjects.Image, x: number, y: number): ActorBox => ({
      x,
      top: y - sprite.displayHeight,
      bottom: y,
      width: sprite.displayWidth,
    });
    const foes = new Map<number, ActorBox>();
    for (const actor of this.foes.values()) foes.set(actor.uid, box(actor.sprite, actor.x, actor.y));
    this.options.onLayout({ hero: box(this.hero, this.heroHome.x, this.heroHome.y), foes });
  }

  // ----- Cast -----

  setFoes(foes: { uid: number; id: FoeId; alive: boolean }[]): void {
    const keep = new Set(foes.map((foe) => foe.uid));
    for (const [uid, actor] of this.foes) {
      if (!keep.has(uid)) {
        actor.bob?.remove();
        actor.sprite.destroy();
        this.foes.delete(uid);
      }
    }
    for (const foe of foes) {
      if (this.foes.has(foe.uid)) continue;
      const sprite = this.add.image(0, 0, `foe-${foe.id}`).setOrigin(0.5, 1).setDepth(2);
      sprite.setVisible(foe.alive);
      this.foes.set(foe.uid, { uid: foe.uid, id: foe.id, sprite, x: 0, y: 0, bob: null });
    }
    this.layoutFoes();
    this.startIdle();
  }

  /** A gentle breathing loop so the scene is never frozen. */
  private startIdle(): void {
    this.heroBob?.remove();
    this.heroBob = null;
    for (const actor of this.foes.values()) {
      actor.bob?.remove();
      actor.bob = null;
    }
    if (!this.motion) return;
    const baseHero = this.hero.scaleY;
    this.heroBob = this.tweens.add({ targets: this.hero, scaleY: baseHero * 1.012, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    let delay = 200;
    for (const actor of this.foes.values()) {
      const floats = FOE_SIZE[actor.id].lift > 0;
      actor.bob = floats
        ? this.tweens.add({ targets: actor.sprite, y: actor.y - 8, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay })
        : this.tweens.add({ targets: actor.sprite, scaleY: actor.sprite.scaleY * 1.015, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay });
      delay += 330;
    }
  }

  setMotion(motion: boolean): void {
    this.motion = motion;
    if (!this.background) return;
    this.hero.setPosition(this.heroHome.x, this.heroHome.y);
    for (const actor of this.foes.values()) actor.sprite.setPosition(actor.x, actor.y);
    this.layoutFoes();
    this.startIdle();
  }

  // ----- Effects -----

  setBlazing(blazing: boolean): void {
    if (!this.aura || blazing === this.blazing) return;
    this.blazing = blazing;
    this.tweens.killTweensOf(this.aura);
    if (blazing) {
      this.embers.start();
      this.aura.setAlpha(0.75);
      if (this.motion) this.tweens.add({ targets: this.aura, alpha: 1, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else {
      this.embers.stop();
      this.tweens.add({ targets: this.aura, alpha: 0, duration: 300 });
    }
  }

  heroStrike(targetUid: number | null): void {
    if (!this.motion) return;
    const target = targetUid === null ? null : this.foes.get(targetUid);
    const reach = target ? Math.min(60, (target.x - this.heroHome.x) * 0.25) : 40;
    this.tweens.add({ targets: this.hero, x: this.heroHome.x + reach, duration: 110, yoyo: true, ease: 'Quad.easeOut' });
  }

  foeStrike(uid: number): void {
    const actor = this.foes.get(uid);
    if (!actor || !this.motion) return;
    this.tweens.add({ targets: actor.sprite, x: actor.x - 70, duration: 130, yoyo: true, ease: 'Quad.easeIn' });
  }

  /** Damage on a foe (uid) or on the hero (null). */
  hit(uid: number | null, amount: number, absorbed: number, kind: 'hit' | 'scorch' = 'hit'): void {
    const sprite = uid === null ? this.hero : this.foes.get(uid)?.sprite;
    if (!sprite) return;
    const top = sprite.y - sprite.displayHeight;
    const x = sprite.x;
    if (amount > 0) {
      sprite.setTintFill(kind === 'scorch' ? 0xff7a1a : 0xffffff);
      this.time.delayedCall(90, () => sprite.clearTint());
      if (this.motion) {
        this.cameras.main.shake(140, uid === null ? 0.006 : 0.003);
        this.burst(x, sprite.y - sprite.displayHeight * 0.5, kind === 'scorch' ? 0xff8a2a : 0xffc86a, 10);
      }
      this.floatText(x, top + sprite.displayHeight * 0.25, `−${amount}`, kind === 'scorch' ? '#ffb15c' : '#ffffff', kind === 'scorch' ? '#6a2200' : '#7a0d0d');
    }
    if (absorbed > 0) {
      this.puffs(x, sprite.y - sprite.displayHeight * 0.55, 8, uid === null ? 0xdff3ff : 0xc8d2dc);
      this.floatText(x + 40, top + sprite.displayHeight * 0.4, `${absorbed}`, '#d9f1ff', '#1d4a66', 0.7);
    }
  }

  steam(big: boolean): void {
    const height = this.hero.displayHeight;
    this.puffs(this.heroHome.x, this.heroHome.y - height * 0.45, big ? 26 : 10, 0xeaf6ff, big ? 1.6 : 1);
  }

  guard(uid: number): void {
    const actor = this.foes.get(uid);
    if (!actor) return;
    actor.sprite.setTintFill(0x9fc4dc);
    this.time.delayedCall(140, () => actor.sprite.clearTint());
  }

  inhale(uid: number): void {
    const actor = this.foes.get(uid);
    if (!actor || !this.motion) return;
    const from = { x: this.heroHome.x, y: this.heroHome.y - this.hero.displayHeight * 0.6 };
    const to = { x: actor.x, y: actor.y - actor.sprite.displayHeight * 0.6 };
    for (let index = 0; index < 14; index++) {
      const dot = this.add.image(from.x + Phaser.Math.Between(-20, 20), from.y + Phaser.Math.Between(-30, 30), 'ember')
        .setTint(0xff9a3c).setBlendMode(Phaser.BlendModes.ADD).setDepth(4).setScale(1.2);
      this.tweens.add({ targets: dot, x: to.x, y: to.y, scale: 0.3, delay: index * 25, duration: 420, ease: 'Quad.easeIn', onComplete: () => dot.destroy() });
    }
  }

  smother(uid: number): void {
    const actor = this.foes.get(uid);
    if (!actor) return;
    this.puffs(this.heroHome.x, this.heroHome.y - this.hero.displayHeight * 0.75, 10, 0x4a4a4a, 1.2);
  }

  defeat(uid: number): void {
    const actor = this.foes.get(uid);
    if (!actor) return;
    actor.bob?.remove();
    actor.bob = null;
    this.burst(actor.x, actor.y - actor.sprite.displayHeight * 0.5, 0xff9a3c, 24);
    if (!this.motion) {
      actor.sprite.setVisible(false);
      return;
    }
    this.tweens.add({ targets: actor.sprite, alpha: 0, y: actor.y + 12, duration: 420, ease: 'Quad.easeIn', onComplete: () => actor.sprite.setVisible(false) });
  }

  heroDown(): void {
    this.setBlazing(false);
    this.heroBob?.remove();
    this.tweens.add({ targets: this.hero, alpha: 0.35, duration: 600 });
  }

  resetHero(): void {
    this.hero.setAlpha(1).clearTint();
    this.startIdle();
  }

  private floatText(x: number, y: number, value: string, fill: string, stroke: string, size = 1): void {
    const text = this.add.text(x, y, value, {
      fontFamily: '"Lilita One", "Nunito", sans-serif',
      fontSize: `${Math.round(40 * size)}px`,
      color: fill,
      stroke,
      strokeThickness: 7,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
    }).setOrigin(0.5).setDepth(10);
    this.tweens.add({ targets: text, y: y - 60, alpha: { from: 1, to: 0 }, duration: 900, ease: 'Cubic.easeOut', onComplete: () => text.destroy() });
  }

  private burst(x: number, y: number, tint: number, count: number): void {
    const emitter = this.add.particles(x, y, 'ember', {
      speed: { min: 80, max: 240 },
      lifespan: { min: 300, max: 650 },
      scale: { start: 1, end: 0 },
      tint,
      blendMode: Phaser.BlendModes.ADD,
      emitting: false,
    }).setDepth(5);
    emitter.explode(count);
    this.time.delayedCall(800, () => emitter.destroy());
  }

  private puffs(x: number, y: number, count: number, tint: number, size = 1): void {
    const emitter = this.add.particles(x, y, 'puff', {
      speed: { min: 30, max: 120 * size },
      angle: { min: 180, max: 360 },
      lifespan: { min: 600, max: 1100 },
      scale: { start: 0.8 * size, end: 2.2 * size },
      alpha: { start: 0.7, end: 0 },
      tint,
      emitting: false,
    }).setDepth(4);
    emitter.explode(count);
    this.time.delayedCall(1300, () => emitter.destroy());
  }
}

export class Stage {
  readonly scene: BattleScene;
  readonly game: Phaser.Game;

  constructor(parent: HTMLElement, view: StageView, options: StageOptions) {
    this.scene = new BattleScene(options);
    this.scene.view = view;
    this.scene.motion = options.motion;
    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent,
      width: Math.max(1, view.width),
      height: Math.max(1, view.height),
      transparent: true,
      scale: { mode: Phaser.Scale.NONE },
      banner: false,
      audio: { noAudio: true },
      render: { antialias: true, roundPixels: false },
      scene: this.scene,
    });
  }

  resize(view: StageView): void {
    this.scene.setView(view);
    const canvas = this.game.canvas;
    if (canvas) {
      canvas.style.width = `${view.width}px`;
      canvas.style.height = `${view.height}px`;
    }
  }
}
