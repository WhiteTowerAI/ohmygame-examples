import Phaser from 'phaser';
import { BASE_MASK, DIRECTIONS, isRotatable, neighbor, rotateMask, turnsToMask } from './game/rules';
import type { Change, GameSession } from './game/session';

// Everything on the board is drawn with Phaser Graphics: a dark circuit board,
// copper traces that turn gold when current reaches them, and dots of current
// flowing outward from the battery.

export const PALETTE = {
  board: 0x111c17,
  edge: 0x26372e,
  pad: 0x172720,
  padHover: 0x1f3229,
  via: 0x2a3d33,
  copper: 0x8a6c48,
  live: 0xffc861,
  core: 0xfff3cf,
  glow: 0xff9f1c,
  glass: 0x1c2b24,
  hole: 0x080e0b,
  holeRing: 0x34483d,
  select: 0xeae5d6,
  hint: 0x8fe0cb,
};

type Point = { x: number; y: number };
type Path = { points: Point[]; lengths: number[]; total: number };

interface Piece {
  container: Phaser.GameObjects.Container;
  glow: Phaser.GameObjects.Graphics;
  trace: Phaser.GameObjects.Graphics;
  angle: number;
}

export interface BoardOptions {
  // A fixed animation time, for a still cover frame.
  frozenTime?: number;
}

export class CircuitScene extends Phaser.Scene {
  private pieces: Piece[] = [];
  private centres: Point[] = [];
  private base!: Phaser.GameObjects.Graphics;
  private dots!: Phaser.GameObjects.Graphics;
  private highlights!: Phaser.GameObjects.Graphics;
  private paths: Path[] = [];
  private cell = 0;
  private gap = 0;
  private left = 0;
  private top = 0;
  private hovered = -1;
  private builtLevel = -1;
  private redraw?: Phaser.Time.TimerEvent;
  private unsubscribe?: () => void;
  selected = 0;
  // The selection outline shows only while the player steers with the keyboard.
  private steering = false;
  ready = false;

  constructor(private session: GameSession, private options: BoardOptions, private onReady: () => void, private onTouch: () => void) {
    super('circuit');
  }

  create(): void {
    this.base = this.add.graphics().setDepth(0);
    this.dots = this.add.graphics().setDepth(3).setBlendMode(Phaser.BlendModes.ADD);
    this.highlights = this.add.graphics().setDepth(4);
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
    this.hovered = index;
    const tile = this.session.level.tiles[index];
    this.game.canvas.style.cursor = tile && isRotatable(tile.kind) && this.session.active ? 'pointer' : '';
    this.drawBase();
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
    this.redraw?.remove();
    for (const piece of this.pieces) piece.container.destroy();
    this.pieces = [];
    const { level } = this.session;
    const size = level.size;
    const available = Math.min(this.scale.width, this.scale.height);
    // Cells, the gaps between them and a margin of board around the edge.
    this.cell = available / (size + 0.07 * (size - 1) + 0.56);
    this.gap = this.cell * 0.07;
    const span = size * this.cell + (size - 1) * this.gap;
    this.left = (this.scale.width - span) / 2;
    this.top = (this.scale.height - span) / 2;
    this.centres = level.tiles.map((_tile, index) => ({
      x: this.left + (index % size) * (this.cell + this.gap) + this.cell / 2,
      y: this.top + Math.floor(index / size) * (this.cell + this.gap) + this.cell / 2,
    }));
    this.pieces = level.tiles.map((tile, index) => {
      const glow = this.add.graphics();
      const trace = this.add.graphics();
      // Fixed pieces are drawn in place so a bulb's glass and the battery stay upright.
      const angle = isRotatable(tile.kind) ? this.session.rotations[index] * 90 : 0;
      const container = this.add.container(this.centres[index].x, this.centres[index].y, [glow, trace]).setDepth(2).setAngle(angle);
      return { container, glow, trace, angle };
    });
    if (this.builtLevel !== this.session.levelIndex) {
      this.selected = level.tiles.findIndex((tile) => isRotatable(tile.kind));
      this.hovered = -1;
    }
    this.builtLevel = this.session.levelIndex;
    this.drawBase();
    this.drawPieces();
  }

  private drawBase(): void {
    const g = this.base.clear();
    const { level } = this.session;
    const margin = this.cell * 0.28;
    const span = level.size * this.cell + (level.size - 1) * this.gap;
    const corner = this.cell * 0.16;
    g.fillStyle(PALETTE.board).fillRoundedRect(this.left - margin, this.top - margin, span + margin * 2, span + margin * 2, corner);
    g.lineStyle(1, PALETTE.edge).strokeRoundedRect(this.left - margin + 0.5, this.top - margin + 0.5, span + margin * 2 - 1, span + margin * 2 - 1, corner);
    const radius = Math.min(8, this.cell * 0.08);
    level.tiles.forEach((tile, index) => {
      const { x, y } = this.centres[index];
      if (tile.kind === 'empty') {
        g.fillStyle(PALETTE.via).fillCircle(x, y, this.cell * 0.045);
        return;
      }
      if (tile.kind === 'obstacle') return;
      const hover = index === this.hovered && isRotatable(tile.kind) && this.session.active;
      g.fillStyle(hover ? PALETTE.padHover : PALETTE.pad).fillRoundedRect(x - this.cell / 2, y - this.cell / 2, this.cell, this.cell, radius);
    });
  }

  // Draws each turning piece in its own unrotated frame; the container turns it.
  private drawPieces(): void {
    const { level, circuit } = this.session;
    const c = this.cell;
    const reach = c / 2 + this.gap / 2 + 0.5;
    const width = c * 0.15;
    level.tiles.forEach((tile, index) => {
      const { glow, trace } = this.pieces[index];
      glow.clear();
      trace.clear();
      if (tile.kind === 'empty') return;
      if (tile.kind === 'obstacle') {
        trace.fillStyle(PALETTE.holeRing).fillCircle(0, 0, c * 0.3);
        trace.fillStyle(PALETTE.board).fillCircle(0, 0, c * 0.24);
        trace.fillStyle(PALETTE.hole).fillCircle(0, 0, c * 0.17);
        return;
      }
      const powered = circuit.powered.has(index);
      const color = powered ? PALETTE.live : PALETTE.copper;
      const lines: Point[][] = [];
      const mask = isRotatable(tile.kind) ? BASE_MASK[tile.kind] : rotateMask(BASE_MASK[tile.kind], tile.initial);
      if (tile.kind === 'elbow') {
        const bend = c * 0.2;
        lines.push([{ x: reach, y: 0 }, { x: bend, y: 0 }, { x: 0, y: bend }, { x: 0, y: reach }]);
      } else {
        DIRECTIONS.forEach((direction) => {
          if (mask & direction.bit) lines.push([{ x: 0, y: 0 }, { x: direction.dx * reach, y: direction.dy * reach }]);
        });
      }
      for (const line of lines) stroke(trace, line, width, color, 1);
      if (powered && tile.kind !== 'power') for (const line of lines) stroke(trace, line, width * 0.3, PALETTE.core, 0.75);
      if (tile.kind === 'tee' || tile.kind === 'cross') trace.fillStyle(color).fillCircle(0, 0, width * 0.95);
      if (tile.kind === 'power') {
        // The body lies along its wire, with the terminal on the wire's side.
        const out = DIRECTIONS.find((direction) => mask & direction.bit)!;
        const long = c * 0.5, across = c * 0.32, nub = c * 0.05;
        const w = out.dx ? long : across, h = out.dx ? across : long;
        trace.fillStyle(PALETTE.live).fillRoundedRect(-w / 2, -h / 2, w, h, c * 0.06);
        if (out.dx) trace.fillRect(out.dx > 0 ? w / 2 : -w / 2 - nub, -h * 0.22, nub, h * 0.44);
        else trace.fillRect(-w * 0.22, out.dy > 0 ? h / 2 : -h / 2 - nub, w * 0.44, nub);
        const mark = c * 0.07, bar = c * 0.024;
        trace.fillStyle(PALETTE.board).fillRect(-mark, -bar / 2, mark * 2, bar).fillRect(-bar / 2, -mark, bar, mark * 2);
      }
      if (tile.kind === 'bulb') {
        const lit = circuit.lit.has(index);
        const radius = c * 0.25;
        if (lit) {
          glow.fillStyle(PALETTE.glow, 0.1).fillCircle(0, 0, c * 0.48);
          glow.fillStyle(PALETTE.glow, 0.16).fillCircle(0, 0, c * 0.36);
          trace.fillStyle(PALETTE.core).fillCircle(0, 0, radius);
          trace.lineStyle(c * 0.035, PALETTE.live).strokeCircle(0, 0, radius);
        } else {
          trace.fillStyle(PALETTE.glass).fillCircle(0, 0, radius);
          trace.lineStyle(c * 0.035, PALETTE.copper).strokeCircle(0, 0, radius);
        }
        // The filament: a small zigzag across the glass.
        const f = radius * 0.55;
        trace.lineStyle(c * 0.025, lit ? PALETTE.glow : PALETTE.copper, lit ? 0.9 : 0.8);
        trace.strokePoints([{ x: -f, y: f * 0.2 }, { x: -f / 2, y: -f * 0.35 }, { x: 0, y: f * 0.2 }, { x: f / 2, y: -f * 0.35 }, { x: f, y: f * 0.2 }]);
      }
    });
    this.tracePaths();
  }

  // Current paths for the flowing dots: through each powered piece from the
  // side current enters to every side it leaves by, in board coordinates.
  private tracePaths(): void {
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
    const side = (index: number, other: number) => {
      const a = this.centres[index], b = this.centres[other];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    };
    const toward = (index: number, other: number, distance: number) => {
      const a = this.centres[index], b = this.centres[other];
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      return { x: a.x + (b.x - a.x) / length * distance, y: a.y + (b.y - a.y) / length * distance };
    };
    this.paths = [];
    for (const index of order) {
      const from = parent.get(index)!;
      const children = order.filter((other) => parent.get(other) === index);
      const kind = level.tiles[index].kind;
      const centre = this.centres[index];
      for (const child of children.length ? children : [-1]) {
        let points: Point[];
        // Current leaves the battery at its terminal, not over its + sign.
        if (from < 0) points = child < 0 ? [] : [toward(index, child, this.cell * 0.27), side(index, child)];
        else if (child < 0) points = [side(index, from), centre];
        else if (kind === 'elbow') points = [side(index, from), toward(index, from, this.cell * 0.2), toward(index, child, this.cell * 0.2), side(index, child)];
        else points = [side(index, from), centre, side(index, child)];
        if (!points.length) continue;
        const lengths = points.slice(1).map((point, i) => Math.hypot(point.x - points[i].x, point.y - points[i].y));
        this.paths.push({ points, lengths, total: lengths.reduce((sum, length) => sum + length, 0) });
      }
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
      piece.angle += change.type === 'undo' ? -90 : 90;
      this.tweens.killTweensOf(piece.container);
      const quick = this.reduced();
      if (quick) piece.container.setAngle(piece.angle);
      else this.tweens.add({ targets: piece.container, angle: piece.angle, duration: 130, ease: 'Cubic.Out' });
      // Recolour once the piece has landed, so current arrives after the turn.
      this.redraw?.remove();
      const lit = change.newlyLit ?? [];
      const finish = () => {
        this.drawPieces();
        for (const index of lit) this.ignite(index);
      };
      if (quick) finish();
      else this.redraw = this.time.delayedCall(110, finish);
    }
    if (change.type === 'win') this.time.delayedCall(this.reduced() ? 0 : 140, () => this.celebrate());
    this.drawBase();
  }

  private ignite(index: number): void {
    if (this.reduced()) return;
    const { x, y } = this.centres[index];
    const ring = this.add.graphics({ x, y }).setDepth(5).setBlendMode(Phaser.BlendModes.ADD);
    ring.lineStyle(this.cell * 0.05, PALETTE.live, 0.8).strokeCircle(0, 0, this.cell * 0.3);
    this.tweens.add({ targets: ring, scale: 1.8, alpha: 0, duration: 420, ease: 'Quad.Out', onComplete: () => ring.destroy() });
  }

  private celebrate(): void {
    if (this.reduced()) return;
    this.session.level.goals.forEach((index, order) => {
      const container = this.pieces[index]?.container;
      if (!container) return;
      this.tweens.add({ targets: container, scale: 1.16, duration: 150, yoyo: true, delay: order * 70, ease: 'Quad.Out' });
      this.time.delayedCall(order * 70, () => this.ignite(index));
    });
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
      const phase = (now / 900) % 1;
      for (const path of this.paths) {
        const point = along(path, phase);
        dots.fillStyle(PALETTE.glow, 0.3).fillCircle(point.x, point.y, this.cell * 0.065);
        dots.fillStyle(PALETTE.core, 1).fillCircle(point.x, point.y, this.cell * 0.032);
      }
    }
    const g = this.highlights.clear();
    if (!this.session.active) return;
    const outline = (index: number, color: number, alpha: number, width: number) => {
      const at = this.centres[index];
      if (!at) return;
      g.lineStyle(width, color, alpha).strokeRoundedRect(at.x - this.cell / 2 + width / 2, at.y - this.cell / 2 + width / 2, this.cell - width, this.cell - width, Math.min(8, this.cell * 0.08));
    };
    const pulse = still ? 0.9 : 0.6 + Math.sin(now / 320) * 0.3;
    const weight = Math.max(2, this.cell * 0.03);
    const guided = this.guide();
    if (guided >= 0) outline(guided, this.session.hint ? PALETTE.hint : PALETTE.select, pulse, weight);
    if (this.session.hint) outline(this.session.hint.bulb, PALETTE.hint, pulse, weight);
    if (this.steering && document.activeElement === this.game.canvas.parentElement) outline(this.selected, PALETTE.select, 1, 2);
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

function stroke(g: Phaser.GameObjects.Graphics, points: Point[], width: number, color: number, alpha: number): void {
  g.lineStyle(width, color, alpha);
  for (let i = 1; i < points.length; i++) g.lineBetween(points[i - 1].x, points[i - 1].y, points[i].x, points[i].y);
  // Round the inner corners so a bend reads as one trace.
  g.fillStyle(color, alpha);
  for (let i = 1; i < points.length - 1; i++) g.fillCircle(points[i].x, points[i].y, width / 2);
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
