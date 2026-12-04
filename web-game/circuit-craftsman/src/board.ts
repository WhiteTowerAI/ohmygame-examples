import Phaser from 'phaser';
import { ART, PART_KEYS } from './art';
import { BASE_MASK, DIRECTIONS, isRotatable, neighbor, rotateMask, turnsToMask } from './game/rules';
import type { Change, GameSession } from './game/session';

// The board: a wooden tray with a circuit board inside, cream tiles carrying
// copper pipes, and painted bulbs, battery and parts. Pipes are drawn in code
// so their ends always meet at the cell edges; current is a bright core with
// a glow running through every powered pipe.

const COLOR = {
  socket: 0x06201c,
  pipeEdge: 0x4b2a12,
  pipe: 0xc27a3a,
  pipeLive: 0xeea24a,
  shine: 0xf7c48d,
  brass: 0xd9a743,
  brassEdge: 0x6b4413,
  current: 0xfff4cc,
  glow: 0xffb53d,
  hint: 0x6fe4ff,
  select: 0xffffff,
};

// Share of the tray image taken by its wooden frame, measured from the artwork.
const TRAY_FRAME = 0.095;

type Point = { x: number; y: number };
type Path = { points: Point[]; lengths: number[]; total: number };

interface Piece {
  container: Phaser.GameObjects.Container;
  pipes: Phaser.GameObjects.Graphics;
  sprite?: Phaser.GameObjects.Image;
  glow?: Phaser.GameObjects.Image;
}

export interface BoardOptions {
  // A fixed animation time, for a still cover frame.
  frozenTime?: number;
}

const DIRECTION_ANGLE = [-90, 0, 90, 180]; // up, right, down, left

export class CircuitScene extends Phaser.Scene {
  private pieces: Piece[] = [];
  private centres: Point[] = [];
  private tray!: Phaser.GameObjects.Image;
  private sockets!: Phaser.GameObjects.Graphics;
  private current!: Phaser.GameObjects.Graphics;
  private dots!: Phaser.GameObjects.Graphics;
  private highlights!: Phaser.GameObjects.Graphics;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private paths: Path[] = [];
  private cell = 0;
  private gap = 0;
  private left = 0;
  private top = 0;
  private hovered = -1;
  private builtLevel = -1;
  private settle?: Phaser.Time.TimerEvent;
  private unsubscribe?: () => void;
  // The selection outline shows only while the player steers with the keyboard.
  private steering = false;
  selected = 0;
  ready = false;

  constructor(private session: GameSession, private options: BoardOptions, private onReady: () => void, private onTouch: () => void) {
    super('circuit');
  }

  preload(): void {
    for (const key of ['tray', 'tile', 'plate', 'bulbOff', 'bulbOn', 'battery', ...PART_KEYS] as const) this.load.image(key, ART[key]);
  }

  create(): void {
    this.makeSoftTextures();
    this.tray = this.add.image(0, 0, 'tray').setDepth(0);
    this.sockets = this.add.graphics().setDepth(1);
    this.current = this.add.graphics().setDepth(3).setBlendMode(Phaser.BlendModes.ADD);
    this.dots = this.add.graphics().setDepth(4).setBlendMode(Phaser.BlendModes.ADD);
    this.highlights = this.add.graphics().setDepth(6);
    this.sparks = this.add.particles(0, 0, 'spark', {
      speed: { min: 60, max: 260 }, lifespan: { min: 380, max: 820 }, scale: { start: 0.6, end: 0 },
      alpha: { start: 1, end: 0 }, blendMode: Phaser.BlendModes.ADD, tint: [0xffe7a0, 0xffc04a, 0xffffff], emitting: false,
    }).setDepth(7);
    this.scale.on('resize', () => this.build());
    this.unsubscribe = this.session.subscribe((change) => this.changed(change));
    this.events.once('shutdown', () => this.unsubscribe?.());
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.press(this.cellAt(pointer.x, pointer.y)));
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => this.hover(this.cellAt(pointer.x, pointer.y)));
    this.input.on('gameout', () => this.hover(-1));
    this.ready = true;
    this.build();
    this.onReady();
  }

  // Small textures made in code: a soft round glow and a spark.
  private makeSoftTextures(): void {
    const glow = this.textures.createCanvas('glow', 128, 128)!;
    const gradient = glow.context.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255,220,140,0.9)');
    gradient.addColorStop(0.35, 'rgba(255,180,60,0.4)');
    gradient.addColorStop(1, 'rgba(255,150,30,0)');
    glow.context.fillStyle = gradient;
    glow.context.fillRect(0, 0, 128, 128);
    glow.refresh();
    const spark = this.textures.createCanvas('spark', 32, 32)!;
    const dot = spark.context.createRadialGradient(16, 16, 0, 16, 16, 16);
    dot.addColorStop(0, 'rgba(255,255,255,1)');
    dot.addColorStop(0.4, 'rgba(255,230,160,0.8)');
    dot.addColorStop(1, 'rgba(255,200,80,0)');
    spark.context.fillStyle = dot;
    spark.context.fillRect(0, 0, 32, 32);
    spark.refresh();
  }

  private reduced(): boolean {
    return this.session.progress.reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  private cellAt(x: number, y: number): number {
    const size = this.session.level.size;
    const stride = this.cell + this.gap;
    const column = Math.floor((x - this.left + this.gap / 2) / stride);
    const row = Math.floor((y - this.top + this.gap / 2) / stride);
    return column < 0 || row < 0 || column >= size || row >= size ? -1 : row * size + column;
  }

  private hover(index: number): void {
    if (index === this.hovered) return;
    const previous = this.pieces[this.hovered];
    if (previous) this.tweens.add({ targets: previous.container, scale: 1, duration: 120 });
    this.hovered = index;
    const tile = this.session.level.tiles[index];
    const turnable = !!tile && isRotatable(tile.kind) && this.session.active;
    this.game.canvas.style.cursor = turnable ? 'pointer' : '';
    if (turnable && !this.reduced()) this.tweens.add({ targets: this.pieces[index].container, scale: 1.05, duration: 120 });
  }

  private press(index: number): void {
    if (index < 0) return;
    this.onTouch();
    this.selected = index;
    this.steering = false;
    if (!this.session.active) return;
    const kind = this.session.level.tiles[index].kind;
    if (!this.session.rotate(index) && kind !== 'empty' && !this.reduced()) {
      const piece = this.pieces[index];
      const x = this.centres[index].x;
      this.tweens.add({ targets: piece.container, x: x + this.cell * 0.04, duration: 45, yoyo: true, repeat: 1, onComplete: () => piece.container.setX(x) });
    }
  }

  private build(): void {
    if (!this.ready) return;
    this.tweens.killAll();
    this.settle?.remove();
    for (const piece of this.pieces) piece.container.destroy();
    this.pieces = [];
    const { level } = this.session;
    const size = level.size;
    const side = Math.min(this.scale.width, this.scale.height);
    this.tray.setPosition(this.scale.width / 2, this.scale.height / 2).setDisplaySize(side, side);
    // Cells fill the board inside the frame, with a little board showing round them.
    const inner = side * (1 - TRAY_FRAME * 2) * 0.94;
    this.cell = inner / (size + 0.06 * (size - 1));
    this.gap = this.cell * 0.06;
    const span = size * this.cell + (size - 1) * this.gap;
    this.left = (this.scale.width - span) / 2;
    this.top = (this.scale.height - span) / 2;
    this.centres = level.tiles.map((_tile, index) => ({
      x: this.left + (index % size) * (this.cell + this.gap) + this.cell / 2,
      y: this.top + Math.floor(index / size) * (this.cell + this.gap) + this.cell / 2,
    }));
    this.pieces = level.tiles.map((tile, index) => this.makePiece(tile.kind, index));
    if (this.builtLevel !== this.session.levelIndex) {
      this.selected = level.tiles.findIndex((tile) => isRotatable(tile.kind));
      this.hovered = -1;
    }
    this.builtLevel = this.session.levelIndex;
    this.drawSockets();
    this.drawPieces();
    this.drawCurrent();
  }

  private makePiece(kind: string, index: number): Piece {
    const { x, y } = this.centres[index];
    const c = this.cell;
    const container = this.add.container(x, y).setDepth(2);
    const pipes = this.add.graphics();
    const piece: Piece = { container, pipes };
    if (kind === 'empty') return piece;
    if (kind === 'obstacle') {
      const key = PART_KEYS[(index * 7 + this.session.level.id) % PART_KEYS.length];
      container.add(fit(this.add.image(0, 0, key), c * 0.74));
      return piece;
    }
    container.add(fit(this.add.image(0, 0, kind === 'power' || kind === 'bulb' ? 'plate' : 'tile'), c * 1.02));
    container.add(pipes);
    if (kind === 'bulb' || kind === 'power') {
      piece.glow = this.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
      piece.sprite = this.add.image(0, 0, kind === 'power' ? 'battery' : 'bulbOff');
      container.add([piece.glow, piece.sprite]);
    }
    return piece;
  }

  private drawSockets(): void {
    const g = this.sockets.clear();
    const radius = this.cell * 0.12;
    for (const { x, y } of this.centres) {
      g.fillStyle(COLOR.socket, 0.4).fillRoundedRect(x - this.cell / 2, y - this.cell / 2, this.cell, this.cell, radius);
      g.lineStyle(Math.max(1, this.cell * 0.014), 0xffffff, 0.07).strokeRoundedRect(x - this.cell / 2, y - this.cell / 2 + 1.5, this.cell, this.cell, radius);
    }
  }

  private drawPieces(): void {
    const { level, circuit } = this.session;
    const c = this.cell;
    level.tiles.forEach((tile, index) => {
      const piece = this.pieces[index];
      if (tile.kind === 'empty' || tile.kind === 'obstacle') return;
      const mask = circuit.masks[index];
      const powered = circuit.powered.has(index);
      const g = piece.pipes.clear();
      if (tile.kind === 'bulb' || tile.kind === 'power') {
        const direction = DIRECTIONS.findIndex((d) => mask & d.bit);
        const d = DIRECTIONS[direction];
        // A short pipe from the cell edge to the bulb's base or the battery's terminal.
        drawPipes(g, [[{ x: d.dx * c * 0.2, y: d.dy * c * 0.2 }, { x: d.dx * c / 2, y: d.dy * c / 2 }]], c, powered, [{ x: d.dx, y: d.dy }]);
        const sprite = piece.sprite!;
        if (tile.kind === 'bulb') {
          const lit = circuit.lit.has(index);
          fit(sprite.setTexture(lit ? 'bulbOn' : 'bulbOff'), c * 0.86);
          // The artwork's base points left; turn it to face the incoming pipe.
          sprite.setAngle(DIRECTION_ANGLE[direction] + 180).setPosition(-d.dx * c * 0.05, -d.dy * c * 0.05);
          piece.glow!.setVisible(lit).setDisplaySize(c * 2.1, c * 2.1).setPosition(-d.dx * c * 0.15, -d.dy * c * 0.15);
        } else {
          // The artwork's terminal points right; turn it towards the outgoing pipe.
          fit(sprite, c * 0.8).setAngle(DIRECTION_ANGLE[direction]).setPosition(-d.dx * c * 0.07, -d.dy * c * 0.07);
          piece.glow!.setVisible(true).setDisplaySize(c * 1.3, c * 1.3).setAlpha(0.3);
        }
        return;
      }
      const arms = DIRECTIONS.filter((d) => mask & d.bit).map((d) => ({ x: d.dx, y: d.dy }));
      drawPipes(g, pipePaths(arms, c), c, powered, arms);
    });
  }

  // The current: one path per powered piece from where it enters to each side
  // it leaves by. The glowing core and the moving dots both follow it.
  private drawCurrent(): void {
    const { level, circuit } = this.session;
    const size = level.size;
    const parent = new Map<number, number>([[level.source, -1]]);
    const order = [level.source];
    for (let head = 0; head < order.length; head++) {
      const index = order[head];
      DIRECTIONS.forEach((direction, ordinal) => {
        const next = neighbor(index, ordinal, size);
        if (next === null || parent.has(next) || !(circuit.masks[index] & direction.bit) || !(circuit.masks[next] & direction.opposite)) return;
        parent.set(next, index);
        order.push(next);
      });
    }
    const c = this.cell;
    const unit = (index: number, other: number) => {
      const a = this.centres[index], b = this.centres[other];
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      return { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
    };
    const edge = (u: Point, share = 0.5) => ({ x: u.x * c * share, y: u.y * c * share });
    this.paths = [];
    for (const index of order) {
      const from = parent.get(index)!;
      const centre = this.centres[index];
      const kind = level.tiles[index].kind;
      const children = order.filter((other) => parent.get(other) === index);
      for (const child of children.length ? children : [-1]) {
        const inward = from >= 0 ? unit(index, from) : null;
        const outward = child >= 0 ? unit(index, child) : null;
        let local: Point[] = [];
        if (!inward && outward) local = [edge(outward, 0.2), edge(outward)];
        else if (inward && !outward) local = [edge(inward), kind === 'bulb' ? edge(inward, 0.2) : { x: 0, y: 0 }];
        else if (inward && outward) local = kind === 'elbow' ? arcPoints(inward, outward, c) : [edge(inward), { x: 0, y: 0 }, edge(outward)];
        if (local.length < 2) continue;
        const points = local.map((point) => ({ x: centre.x + point.x, y: centre.y + point.y }));
        const lengths = points.slice(1).map((point, i) => Math.hypot(point.x - points[i].x, point.y - points[i].y));
        this.paths.push({ points, lengths, total: lengths.reduce((sum, length) => sum + length, 0) });
      }
    }
    const g = this.current.clear();
    for (const [width, color, alpha] of [[c * 0.3, COLOR.glow, 0.1], [c * 0.15, COLOR.glow, 0.22], [c * 0.05, COLOR.current, 0.85]] as const) {
      for (const path of this.paths) strokePath(g, path.points, width, color, alpha);
    }
  }

  private changed(change: Change): void {
    if (!this.ready) return;
    if (change.type === 'load' || change.type === 'restart') {
      this.build();
      return;
    }
    if (change.cell !== undefined && (change.type === 'rotate' || change.type === 'undo')) {
      const piece = this.pieces[change.cell];
      this.tweens.killTweensOf(piece.container);
      this.drawPieces();
      // Pieces are drawn already turned; start the turned one a quarter back.
      const quick = this.reduced();
      piece.container.setAngle(quick ? 0 : change.type === 'undo' ? 90 : -90);
      if (!quick) {
        this.tweens.add({ targets: piece.container, angle: 0, duration: 170, ease: 'Back.Out' });
        this.tweens.add({ targets: piece.container, scale: { from: 0.9, to: this.hovered === change.cell ? 1.05 : 1 }, duration: 190, ease: 'Quad.Out' });
      }
      this.settle?.remove();
      const lit = change.newlyLit ?? [];
      // Current flows again once the piece has landed.
      this.current.clear();
      this.paths = [];
      const finish = () => {
        this.drawCurrent();
        for (const index of lit) this.ignite(index, 12);
      };
      if (quick) finish();
      else this.settle = this.time.delayedCall(150, finish);
    }
    if (change.type === 'win') this.time.delayedCall(this.reduced() ? 0 : 180, () => this.celebrate());
  }

  private ignite(index: number, sparks: number): void {
    if (this.reduced()) return;
    const { x, y } = this.centres[index];
    const sprite = this.pieces[index]?.sprite;
    if (sprite) {
      const scale = sprite.scale;
      this.tweens.add({ targets: sprite, scale: scale * 1.18, duration: 130, yoyo: true, ease: 'Quad.Out', onComplete: () => sprite.setScale(scale) });
    }
    this.sparks.explode(sparks, x, y);
  }

  private celebrate(): void {
    if (this.reduced()) return;
    this.session.level.goals.forEach((index, order) => this.time.delayedCall(order * 90, () => this.ignite(index, 26)));
  }

  private guide(): number {
    const { level, rotations, hint } = this.session;
    if (hint) return hint.cell;
    if (level.id !== 1) return -1;
    return level.tiles.findIndex((tile, index) => tile.required && isRotatable(tile.kind)
      && turnsToMask(tile.kind, rotations[index], rotateMask(BASE_MASK[tile.kind], tile.solution)) > 0);
  }

  update(time: number): void {
    if (!this.ready || this.session.screen !== 'game') return;
    const now = this.options.frozenTime ?? time;
    const still = this.reduced() && this.options.frozenTime === undefined;
    const dots = this.dots.clear();
    if (!still) {
      const phase = (now / 850) % 1;
      for (const path of this.paths) {
        const point = along(path, phase);
        dots.fillStyle(COLOR.glow, 0.5).fillCircle(point.x, point.y, this.cell * 0.08);
        dots.fillStyle(0xffffff, 1).fillCircle(point.x, point.y, this.cell * 0.038);
      }
      for (const index of this.session.circuit.lit) {
        const glow = this.pieces[index]?.glow;
        if (glow) glow.setAlpha(0.8 + Math.sin(now / 420 + index) * 0.15);
      }
    }
    const g = this.highlights.clear();
    if (!this.session.active) return;
    const outline = (index: number, color: number, alpha: number) => {
      const at = this.centres[index];
      if (!at) return;
      const width = Math.max(3, this.cell * 0.055);
      const r = this.cell / 2 + width * 0.6;
      g.lineStyle(width, color, alpha).strokeRoundedRect(at.x - r, at.y - r, r * 2, r * 2, this.cell * 0.18);
    };
    const pulse = still ? 0.95 : 0.65 + Math.sin(now / 260) * 0.3;
    const guided = this.guide();
    if (guided >= 0) outline(guided, this.session.hint ? COLOR.hint : COLOR.select, pulse);
    if (this.session.hint) outline(this.session.hint.bulb, COLOR.hint, pulse);
    if (this.steering && document.activeElement === this.game.canvas.parentElement) outline(this.selected, COLOR.select, 1);
  }

  moveSelection(dx: number, dy: number): void {
    this.steering = true;
    const size = this.session.level.size;
    const x = Phaser.Math.Clamp(this.selected % size + dx, 0, size - 1);
    const y = Phaser.Math.Clamp(Math.floor(this.selected / size) + dy, 0, size - 1);
    this.selected = y * size + x;
  }

  // Screen positions of every cell, for the development playtest hook.
  snapshotCells(): { index: number; type: string; rotation: number; powered: boolean; x: number; y: number; turnsToReference: number }[] {
    const rectangle = this.game.canvas.getBoundingClientRect();
    return this.session.level.tiles.map((tile, index) => {
      const at = this.centres[index] ?? { x: 0, y: 0 };
      return {
        index, type: tile.kind, rotation: this.session.rotations[index], powered: this.session.circuit.powered.has(index),
        x: Math.round(rectangle.left + at.x * rectangle.width / this.scale.width),
        y: Math.round(rectangle.top + at.y * rectangle.height / this.scale.height),
        turnsToReference: tile.required && isRotatable(tile.kind) ? turnsToMask(tile.kind, this.session.rotations[index], rotateMask(BASE_MASK[tile.kind], tile.solution)) : 0,
      };
    });
  }
}

function fit(image: Phaser.GameObjects.Image, size: number): Phaser.GameObjects.Image {
  return image.setScale(size / Math.max(image.frame.width, image.frame.height));
}

// A quarter circle through two edge midpoints, centred on their shared corner.
function arcPoints(a: Point, b: Point, c: number, steps = 10): Point[] {
  const corner = { x: (a.x + b.x) * c / 2, y: (a.y + b.y) * c / 2 };
  const start = Math.atan2(a.y * c / 2 - corner.y, a.x * c / 2 - corner.x);
  let end = Math.atan2(b.y * c / 2 - corner.y, b.x * c / 2 - corner.x);
  if (end - start > Math.PI) end -= Math.PI * 2;
  if (start - end > Math.PI) end += Math.PI * 2;
  return Array.from({ length: steps + 1 }, (_value, i) => {
    const angle = start + (end - start) * i / steps;
    return { x: corner.x + Math.cos(angle) * c / 2, y: corner.y + Math.sin(angle) * c / 2 };
  });
}

function pipePaths(arms: Point[], c: number): Point[][] {
  if (arms.length === 2 && arms[0].x !== -arms[1].x) return [arcPoints(arms[0], arms[1], c)];
  return arms.map((arm) => [{ x: 0, y: 0 }, { x: arm.x * c / 2, y: arm.y * c / 2 }]);
}

function strokePath(g: Phaser.GameObjects.Graphics, points: Point[], width: number, color: number, alpha: number): void {
  g.lineStyle(width, color, alpha);
  g.beginPath();
  g.moveTo(points[0].x, points[0].y);
  for (const point of points.slice(1)) g.lineTo(point.x, point.y);
  g.strokePath();
}

// Copper pipe with an outline, body and shine, a brass collar where each pipe
// meets the cell edge and a brass hub where pipes branch.
function drawPipes(g: Phaser.GameObjects.Graphics, paths: Point[][], c: number, powered: boolean, arms: Point[]): void {
  const width = c * 0.21;
  for (const points of paths) strokePath(g, points.map((p) => ({ x: p.x + c * 0.02, y: p.y + c * 0.04 })), width, 0x000000, 0.22);
  for (const points of paths) strokePath(g, points, width, COLOR.pipeEdge, 1);
  if (arms.length >= 3) g.fillStyle(COLOR.pipeEdge, 1).fillCircle(0, 0, width / 2);
  for (const points of paths) strokePath(g, points, width * 0.7, powered ? COLOR.pipeLive : COLOR.pipe, 1);
  for (const points of paths) strokePath(g, points.map((p) => ({ x: p.x - width * 0.1, y: p.y - width * 0.1 })), width * 0.16, COLOR.shine, powered ? 0.95 : 0.75);
  const collar = c * 0.08;
  for (const arm of arms) {
    const reach = c / 2 - collar / 2 - c * 0.015;
    const x = arm.x * reach, y = arm.y * reach;
    const w = arm.x ? collar : width * 1.3, h = arm.x ? width * 1.3 : collar;
    g.fillStyle(COLOR.brassEdge, 1).fillRoundedRect(x - w / 2 - 1.5, y - h / 2 - 1.5, w + 3, h + 3, 3);
    g.fillStyle(COLOR.brass, 1).fillRoundedRect(x - w / 2, y - h / 2, w, h, 2);
    g.fillStyle(0xffe3a3, 0.7).fillRect(x - w / 2 + 1, y - h / 2 + 1, arm.x ? w * 0.35 : w - 2, arm.x ? h - 2 : h * 0.35);
  }
  if (arms.length >= 3) {
    g.fillStyle(COLOR.brassEdge, 1).fillCircle(0, 0, width * 0.8);
    g.fillStyle(COLOR.brass, 1).fillCircle(0, 0, width * 0.66);
    g.fillStyle(0xffe2a0, 0.85).fillCircle(-width * 0.2, -width * 0.2, width * 0.2);
  }
}

function along(path: Path, fraction: number): Point {
  let distance = fraction * path.total;
  let segment = 0;
  while (segment < path.lengths.length - 1 && distance > path.lengths[segment]) distance -= path.lengths[segment++];
  const local = distance / Math.max(0.001, path.lengths[segment]);
  const start = path.points[segment], end = path.points[segment + 1];
  return { x: start.x + (end.x - start.x) * local, y: start.y + (end.y - start.y) * local };
}

export function startBoard(parent: HTMLElement, session: GameSession, options: BoardOptions, callbacks: {
  ready: () => void; touch: () => void;
}): { game: Phaser.Game; scene: CircuitScene } {
  const scene = new CircuitScene(session, options, callbacks.ready, callbacks.touch);
  const game = new Phaser.Game({
    type: Phaser.AUTO, parent, transparent: true, width: parent.clientWidth, height: parent.clientHeight,
    // DOM sizing keeps hidden boards from allocating a zero-sized framebuffer.
    scale: { mode: Phaser.Scale.NONE, autoCenter: Phaser.Scale.NO_CENTER },
    render: { antialias: true, roundPixels: false },
    input: { touch: { capture: true } },
    audio: { noAudio: true },
    scene: [scene],
    banner: false,
  });
  return { game, scene };
}
