// The bay: draws a `Tide` and steps it in real time. All world objects live in
// one container that is scaled to fit and, on tall screens, turned a quarter
// so the pier sits at the bottom. Text and effects that must stay upright
// live in an unturned overlay. Positions are in CSS pixels; the camera zooms
// by devicePixelRatio so art stays sharp.

import Phaser from 'phaser';
import { SCENE_TEXTURES } from './art';
import { pilot } from './game/pilot';
import { BERTH, DEBRIS, FERRY, PIER, WORLD, type DebrisKind } from './game/rules';
import { IDLE, STERN, type Control, type Tide, type TideEvent } from './game/tide';

const STEP = 1 / 60;
const TUG_LENGTH = 120;
const SAND_ART_SCALE = 1.2;
const ROCK_ART_SCALE = 1.3;
const DEBRIS_ART_SCALE = 1.35;

export interface StageView {
  width: number;
  height: number;
  /** CSS pixels the HUD covers at the top and bottom. */
  top: number;
  bottom: number;
}

export interface StageOptions {
  motion: boolean;
  onReady: () => void;
  onEvents: (events: TideEvent[]) => void;
  onFrame: (tide: Tide) => void;
}

interface Piece {
  sprite: Phaser.GameObjects.Image;
  kind: DebrisKind;
  phase: number;
}

export interface FloatOptions {
  color?: string;
  size?: number;
  rise?: number;
  /** Stay put instead of rising and fading (the cover). */
  hold?: boolean;
}

class BayScene extends Phaser.Scene {
  view: StageView = { width: 1, height: 1, top: 0, bottom: 0 };
  motion = true;
  tide: Tide | null = null;
  running = false;
  autopilot = false;
  /** Set by the stage from keyboard and pointer input. */
  keys = new Set<string>();
  pointer: { x: number; y: number } | null = null;
  portrait = false;
  /** A part of the bay to fill the screen with instead of the whole bay (the cover). */
  focus: { x: number; y: number; width: number; height: number } | null = null;
  scaleFactor = 1;
  offset = { x: 0, y: 0 };
  private ready = false;
  private accumulator = 0;
  private sea!: Phaser.GameObjects.Image;
  private shimmer!: Phaser.GameObjects.Image;
  private world!: Phaser.GameObjects.Container;
  private overlay!: Phaser.GameObjects.Container;
  private bounds!: Phaser.GameObjects.Graphics;
  private water!: Phaser.GameObjects.Graphics;
  private rope!: Phaser.GameObjects.Graphics;
  private pier!: Phaser.GameObjects.Image;
  private tug!: Phaser.GameObjects.Image;
  private ferry!: Phaser.GameObjects.Image;
  private wake!: Phaser.GameObjects.Particles.ParticleEmitter;
  private splash!: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparkle!: Phaser.GameObjects.Particles.ParticleEmitter;
  private rocks: Phaser.GameObjects.Image[] = [];
  private sandbars: Phaser.GameObjects.Image[] = [];
  private pieces = new Map<number, Piece>();
  private builtFor: Tide | null = null;

  constructor(private options: StageOptions) {
    super('bay');
  }

  preload(): void {
    for (const [key, url] of Object.entries(SCENE_TEXTURES)) this.load.image(key, url);
  }

  create(): void {
    this.makeTextures();
    this.cameras.main.setOrigin(0, 0);
    this.sea = this.add.image(0, 0, 'sea').setOrigin(0.5).setDepth(-20);
    this.shimmer = this.add.image(0, 0, 'sea').setOrigin(0.5).setDepth(-19).setAlpha(0.22).setFlipX(true);
    this.world = this.add.container(0, 0).setDepth(0);
    this.overlay = this.add.container(0, 0).setDepth(10);
    this.bounds = this.add.graphics();
    this.water = this.add.graphics();
    this.rope = this.add.graphics();
    this.pier = this.add.image(70, 500, 'pier');
    this.pier.setScale(300 / this.pier.width);
    this.tug = this.add.image(0, 0, 'tug');
    this.tug.setScale(TUG_LENGTH / this.tug.width);
    this.ferry = this.add.image(0, 0, 'ferry').setVisible(false);
    this.ferry.setScale((FERRY.halfLength * 2 + FERRY.halfWidth * 2) / this.ferry.width);
    this.wake = this.add.particles(0, 0, 'puff', {
      lifespan: 1100, speed: { min: 4, max: 18 }, scale: { start: 0.35, end: 1.2 },
      alpha: { start: 0.5, end: 0 }, frequency: 40, emitting: false,
    });
    this.splash = this.add.particles(0, 0, 'puff', {
      lifespan: 650, speed: { min: 50, max: 150 }, scale: { start: 0.45, end: 0.1 },
      alpha: { start: 0.9, end: 0 }, emitting: false,
    });
    this.sparkle = this.add.particles(0, 0, 'spark', {
      lifespan: 800, speed: { min: 30, max: 120 }, scale: { start: 1, end: 0 },
      alpha: { start: 1, end: 0 }, tint: [0xfff3b0, 0xffd34d, 0xffffff], emitting: false,
    });
    this.world.add([this.bounds, this.water, this.pier, this.rope, this.wake, this.tug, this.ferry, this.splash, this.sparkle]);
    this.drawBounds();
    this.ready = true;
    this.applyView();
    this.options.onReady();
  }

  private makeTextures(): void {
    const graphics = this.make.graphics({}, false);
    for (let radius = 24; radius > 0; radius -= 3) graphics.fillStyle(0xffffff, 0.16).fillCircle(24, 24, radius);
    graphics.generateTexture('puff', 48, 48);
    graphics.clear().fillStyle(0xffffff, 1);
    graphics.fillPoints([
      new Phaser.Geom.Point(8, 0), new Phaser.Geom.Point(10, 6), new Phaser.Geom.Point(16, 8), new Phaser.Geom.Point(10, 10),
      new Phaser.Geom.Point(8, 16), new Phaser.Geom.Point(6, 10), new Phaser.Geom.Point(0, 8), new Phaser.Geom.Point(6, 6),
    ], true);
    graphics.generateTexture('spark', 16, 16);
    graphics.destroy();
  }

  // ----- Layout -----

  setView(view: StageView): void {
    this.view = view;
    if (this.ready) this.applyView();
  }

  private applyView(): void {
    const { width, height, top, bottom } = this.view;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.scale.resize(Math.round(width * dpr), Math.round(height * dpr));
    this.cameras.main.setZoom(dpr);
    const cover = Math.max(width / this.sea.width, height / this.sea.height);
    this.sea.setPosition(width / 2, height / 2).setScale(cover);
    this.shimmer.setPosition(width / 2, height / 2).setScale(cover * 1.12);

    if (this.focus) {
      const focus = this.focus;
      this.portrait = false;
      this.scaleFactor = Math.max(width / focus.width, height / focus.height);
      this.offset = {
        x: width / 2 - (focus.x + focus.width / 2) * this.scaleFactor,
        y: height / 2 - (focus.y + focus.height / 2) * this.scaleFactor,
      };
      this.world.setScale(this.scaleFactor).setRotation(0).setPosition(this.offset.x, this.offset.y);
      return;
    }
    const roomHeight = Math.max(1, height - top - bottom);
    this.portrait = roomHeight > width * 1.05;
    const across = this.portrait ? WORLD.height : WORLD.width;
    const down = this.portrait ? WORLD.width : WORLD.height;
    const margin = Math.min(16, width * 0.02);
    this.scaleFactor = Math.min((width - margin * 2) / across, (roomHeight - margin * 2) / down);
    this.offset = {
      x: (width - across * this.scaleFactor) / 2,
      y: top + (roomHeight - down * this.scaleFactor) / 2,
    };
    this.world.setScale(this.scaleFactor);
    if (this.portrait) {
      this.world.setRotation(-Math.PI / 2);
      this.world.setPosition(this.offset.x, this.offset.y + WORLD.width * this.scaleFactor);
    } else {
      this.world.setRotation(0);
      this.world.setPosition(this.offset.x, this.offset.y);
    }
  }

  /** CSS pixels to bay units. */
  toWorld(x: number, y: number): { x: number; y: number } {
    const u = (x - this.offset.x) / this.scaleFactor;
    const v = (y - this.offset.y) / this.scaleFactor;
    return this.portrait ? { x: WORLD.width - v, y: u } : { x: u, y: v };
  }

  /** Bay units to CSS pixels. */
  toScreen(x: number, y: number): { x: number; y: number } {
    return this.portrait
      ? { x: this.offset.x + y * this.scaleFactor, y: this.offset.y + (WORLD.width - x) * this.scaleFactor }
      : { x: this.offset.x + x * this.scaleFactor, y: this.offset.y + y * this.scaleFactor };
  }

  private drawBounds(): void {
    // A rope of marker floats around the bay.
    const graphics = this.bounds;
    const { width, height } = WORLD;
    graphics.lineStyle(5, 0x0d3b4a, 0.35).strokeRoundedRect(4, 4, width - 8, height - 8, 24);
    graphics.lineStyle(3, 0xf4e7c5, 0.75).strokeRoundedRect(4, 4, width - 8, height - 8, 24);
    const float = (x: number, y: number, index: number) => {
      graphics.fillStyle(0x0d3b4a, 0.45).fillCircle(x + 2, y + 3, 10);
      graphics.fillStyle(index % 2 ? 0xffffff : 0xe2533f, 1).fillCircle(x, y, 9);
      graphics.lineStyle(2, 0x0d3b4a, 0.9).strokeCircle(x, y, 9);
    };
    let index = 0;
    for (let x = 120; x < width - 40; x += 120) {
      float(x, 4, index++);
      float(x, height - 4, index++);
    }
    for (let y = 100; y < height - 40; y += 120) {
      if (y < PIER.top - 20 || y > PIER.bottom + 20) float(4, y, index++);
      float(width - 4, y, index++);
    }
  }

  // ----- Tide -----

  setTide(tide: Tide | null): void {
    this.tide = tide;
    this.accumulator = 0;
    if (this.ready) this.build();
  }

  private build(): void {
    for (const sprite of [...this.rocks, ...this.sandbars]) sprite.destroy();
    for (const piece of this.pieces.values()) piece.sprite.destroy();
    this.rocks = [];
    this.sandbars = [];
    this.pieces.clear();
    this.builtFor = this.tide;
    const tide = this.tide;
    if (!tide) return;
    for (const bar of tide.sandbars) {
      const sprite = this.add.image(bar.x, bar.y, `sand-${bar.art}`).setRotation(bar.angle);
      sprite.setData('base', (bar.radius * 2 * SAND_ART_SCALE) / Math.max(sprite.width, sprite.height));
      this.sandbars.push(sprite);
    }
    for (const rock of tide.rocks) {
      const sprite = this.add.image(rock.x, rock.y, `rock-${rock.art}`).setRotation(rock.angle);
      sprite.setScale((rock.radius * 2 * ROCK_ART_SCALE) / Math.max(sprite.width, sprite.height));
      this.rocks.push(sprite);
    }
    // Draw order: water marks, sandbars, rocks, pier, rope, salvage, tug, ferry.
    this.world.addAt(this.sandbars, this.world.getIndex(this.water) + 1);
    this.world.addAt(this.rocks, this.world.getIndex(this.pier));
    this.sync(0);
  }

  update(_time: number, deltaMs: number): void {
    const tide = this.tide;
    if (!tide) return;
    if (this.builtFor !== tide) this.build();
    const dt = Math.min(deltaMs / 1000, 0.1);
    if (this.running && !tide.done) {
      this.accumulator += dt;
      const events: TideEvent[] = [];
      let steps = 0;
      while (this.accumulator >= STEP && steps < 6 && !tide.done) {
        events.push(...tide.step(this.autopilot ? pilot(tide) : this.control(), STEP));
        this.accumulator -= STEP;
        steps++;
      }
      if (steps === 6) this.accumulator = 0;
      if (events.length) {
        this.playEvents(events);
        this.options.onEvents(events);
      }
    }
    const t = this.time.now / 1000;
    this.shimmer.setPosition(this.view.width / 2 + Math.sin(t * 0.21) * 18, this.view.height / 2 + Math.cos(t * 0.17) * 14);
    this.sync(t);
    this.options.onFrame(tide);
  }

  private control(): Control {
    if (this.pointer) return { thrust: 0, turn: 0, target: this.toWorld(this.pointer.x, this.pointer.y) };
    const keys = this.keys;
    const thrust = (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0);
    const turn = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
    return thrust || turn ? { thrust, turn, target: null } : IDLE;
  }

  // ----- Drawing -----

  private sync(t: number): void {
    const tide = this.tide;
    if (!tide) return;
    const water = this.water;
    water.clear();

    // Sandbars: light shallows first, then sand that grows as it dries.
    tide.sandbars.forEach((bar, index) => {
      const sprite = this.sandbars[index];
      const out = tide.emergence(bar);
      const soon = Phaser.Math.Clamp((bar.rise - tide.level + 0.14) / 0.14, 0, 1);
      if (soon > 0) water.fillStyle(0xc9f5ea, 0.32 * soon).fillCircle(bar.x, bar.y, bar.radius * (1.02 + 0.06 * Math.sin(t * 2 + index)));
      sprite.setAlpha(Math.pow(out, 0.6));
      sprite.setScale(sprite.getData('base') * (0.62 + 0.38 * out));
    });

    // The unloading ring at the pier glows when there is something to unload.
    const loaded = tide.tow.length > 0;
    const pulse = loaded ? 0.5 + 0.5 * Math.sin(t * 5) : 0;
    water.fillStyle(0xfff1b8, loaded ? 0.16 + 0.12 * pulse : 0.08).fillCircle(BERTH.x, BERTH.y, BERTH.radius);
    water.lineStyle(4, 0xfff1b8, loaded ? 0.7 + 0.3 * pulse : 0.4);
    for (let index = 0; index < 16; index++) {
      const start = (index / 16) * Math.PI * 2 + t * 0.4;
      water.beginPath().arc(BERTH.x, BERTH.y, BERTH.radius, start, start + Math.PI / 16).strokePath();
    }

    // Ferry: a striped warning lane, then the ferry itself.
    const ferry = tide.ferry;
    if (ferry && ferry.warning > 0) {
      const on = Math.sin(t * 12) > 0;
      const left = ferry.x - FERRY.halfWidth - 14, width = FERRY.halfWidth * 2 + 28;
      water.fillStyle(0xe2533f, on ? 0.32 : 0.16).fillRect(left, 0, width, WORLD.height);
      water.lineStyle(4, 0xffffff, 0.85);
      for (let y = 0; y < WORLD.height; y += 44) {
        water.lineBetween(left, y, left, y + 24);
        water.lineBetween(left + width, y, left + width, y + 24);
      }
      // Chevrons march in the direction the ferry will come from.
      const step = ((t * 3) % 1) * 90;
      water.fillStyle(0xffffff, on ? 0.95 : 0.7);
      for (let index = 0; index < 12; index++) {
        const y = ferry.dir > 0 ? index * 90 + step : WORLD.height - index * 90 - step;
        if (y < 10 || y > WORLD.height - 10) continue;
        water.fillTriangle(ferry.x - 22, y - ferry.dir * 12, ferry.x + 22, y - ferry.dir * 12, ferry.x, y + ferry.dir * 14);
      }
    }
    this.ferry.setVisible(!!ferry && ferry.warning <= 0);
    if (ferry) this.ferry.setPosition(ferry.x, ferry.y).setRotation(ferry.dir > 0 ? Math.PI / 2 : -Math.PI / 2);

    // Salvage, floating or on the line.
    const live = new Set<number>();
    const place = (id: number, kind: DebrisKind, x: number, y: number, angle: number, towed: boolean, cooldown: number) => {
      live.add(id);
      let piece = this.pieces.get(id);
      if (!piece) {
        const sprite = this.add.image(x, y, `debris-${kind}`);
        this.world.addAt(sprite, this.world.getIndex(this.tug));
        piece = { sprite, kind, phase: Math.random() * 10 };
        this.pieces.set(id, piece);
        sprite.setScale(0.01);
      }
      const base = (DEBRIS[kind].radius * 2 * DEBRIS_ART_SCALE) / Math.max(piece.sprite.width, piece.sprite.height);
      const bob = 1 + 0.04 * Math.sin(t * 2.4 + piece.phase);
      const current = piece.sprite.scale;
      piece.sprite.setScale(current + (base * bob - current) * 0.25);
      piece.sprite.setPosition(x, y).setRotation(towed ? angle + Math.PI / 2 : angle);
      piece.sprite.setAlpha(cooldown > 0 ? 0.55 + 0.35 * Math.sin(t * 20) : 1);
      if (!towed) {
        const ring = ((t * 0.7 + piece.phase) % 1);
        water.lineStyle(2, 0xffffff, 0.45 * (1 - ring)).strokeCircle(x, y, DEBRIS[kind].radius * (1.05 + ring * 0.7));
      }
      if (kind === 'helmet' && !towed) {
        water.fillStyle(0xfff1a8, 0.18 + 0.1 * Math.sin(t * 6)).fillCircle(x, y, DEBRIS[kind].radius * 2.1);
      }
    };
    for (const piece of tide.debris) place(piece.id, piece.kind, piece.x, piece.y, piece.angle, false, piece.cooldown);
    for (const item of tide.tow) place(item.id, item.kind, item.x, item.y, item.angle, true, 0);
    for (const [id, piece] of this.pieces) {
      if (live.has(id)) continue;
      // Delivered: hoisted onto the pier.
      this.pieces.delete(id);
      this.tweens.add({
        targets: piece.sprite, x: 90 + Math.random() * 60, y: 450 + Math.random() * 100, scale: piece.sprite.scale * 0.6, alpha: 0,
        duration: 420, ease: 'Quad.easeIn', onComplete: () => piece.sprite.destroy(),
      });
    }

    // Tug and its tow line.
    const boat = tide.boat;
    const wobble = boat.stun > 0 ? Math.sin(t * 40) * 0.12 * boat.stun : 0;
    this.tug.setPosition(boat.x, boat.y).setRotation(boat.angle + wobble);
    const speed = Math.hypot(boat.vx, boat.vy);
    const sternX = boat.x - Math.cos(boat.angle) * STERN, sternY = boat.y - Math.sin(boat.angle) * STERN;
    this.wake.setPosition(sternX, sternY);
    if (this.running && speed > 30) {
      this.wake.frequency = Math.max(18, 90 - speed * 0.25);
      if (!this.wake.emitting) this.wake.start();
    } else if (this.wake.emitting) this.wake.stop();
    const rope = this.rope;
    rope.clear();
    if (tide.tow.length) {
      const points = [new Phaser.Math.Vector2(sternX, sternY), ...tide.tow.map((item) => new Phaser.Math.Vector2(item.x, item.y))];
      rope.lineStyle(7, 0x0d3b4a, 0.45).strokePoints(points);
      rope.lineStyle(4, 0xe3bd7a, 1).strokePoints(points);
    }
    // Bumpers ready show as a faint ring around the tug.
    if (boat.bumpers > 0) {
      water.lineStyle(3, 0xffffff, 0.22 + 0.06 * boat.bumpers).strokeCircle(boat.x, boat.y, 52);
    }
  }

  // ----- Effects -----

  private playEvents(events: TideEvent[]): void {
    for (const event of events) {
      switch (event.kind) {
        case 'pickup':
          this.splash.explode(6, event.x, event.y);
          break;
        case 'deliver':
          this.sparkle.explode(10 + event.count * 3, BERTH.x - 40, BERTH.y);
          break;
        case 'bump':
        case 'bumper':
          this.splash.explode(14, event.x, event.y);
          if (this.motion) this.cameras.main.shake(180, event.kind === 'bump' ? 0.008 : 0.004);
          break;
        case 'snap':
          this.splash.explode(16, event.x, event.y);
          if (this.motion) this.cameras.main.shake(140, 0.005);
          break;
        case 'sandbar':
          this.splash.explode(10, event.x, event.y);
          break;
        case 'treasure':
          this.sparkle.explode(18, event.x, event.y);
          break;
        default:
          break;
      }
    }
  }

  /** Text that rises and fades from a bay position. */
  float(x: number, y: number, label: string, options: FloatOptions = {}): void {
    const at = this.toScreen(x, y);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const text = this.add.text(at.x, at.y, label, {
      fontFamily: '"Lilita One", "Nunito", system-ui, sans-serif',
      fontSize: `${options.size ?? 22}px`,
      color: options.color ?? '#ffffff',
      stroke: '#0d3b4a',
      strokeThickness: 5,
      resolution: dpr,
    }).setOrigin(0.5);
    this.overlay.add(text);
    if (options.hold) return;
    this.tweens.add({
      targets: text, y: at.y - (options.rise ?? 46), alpha: { from: 1, to: 0 }, duration: 1100, ease: 'Cubic.easeOut',
      onComplete: () => text.destroy(),
    });
  }

  /** Where the tug is on screen, for hints. */
  boatOnScreen(): { x: number; y: number } | null {
    return this.tide ? this.toScreen(this.tide.boat.x, this.tide.boat.y) : null;
  }
}

export class Stage {
  readonly scene: BayScene;
  readonly game: Phaser.Game;

  constructor(private parent: HTMLElement, view: StageView, options: StageOptions) {
    this.scene = new BayScene(options);
    this.scene.view = view;
    this.scene.motion = options.motion;
    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent,
      width: Math.max(1, view.width),
      height: Math.max(1, view.height),
      transparent: false,
      backgroundColor: '#1aa0b0',
      scale: { mode: Phaser.Scale.NONE },
      banner: false,
      audio: { noAudio: true },
      input: { keyboard: false, mouse: false, touch: false },
      render: { antialias: true, roundPixels: false },
      scene: this.scene,
    });
    this.bindPointer();
  }

  resize(view: StageView): void {
    this.scene.setView(view);
    const canvas = this.game.canvas;
    if (canvas) {
      canvas.style.width = `${view.width}px`;
      canvas.style.height = `${view.height}px`;
    }
  }

  /** Hold anywhere on the water to sail toward that point. */
  private bindPointer(): void {
    const parent = this.parent;
    let active: number | null = null;
    const at = (event: PointerEvent) => {
      const rect = parent.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };
    parent.addEventListener('pointerdown', (event) => {
      if (!this.scene.running || this.scene.autopilot || event.button > 0) return;
      active = event.pointerId;
      parent.setPointerCapture(event.pointerId);
      this.scene.pointer = at(event);
      event.preventDefault();
    });
    parent.addEventListener('pointermove', (event) => {
      if (active === event.pointerId) this.scene.pointer = at(event);
    });
    const release = (event: PointerEvent) => {
      if (active !== event.pointerId) return;
      active = null;
      this.scene.pointer = null;
    };
    parent.addEventListener('pointerup', release);
    parent.addEventListener('pointercancel', release);
  }

  releaseInput(): void {
    this.scene.pointer = null;
    this.scene.keys.clear();
  }
}
