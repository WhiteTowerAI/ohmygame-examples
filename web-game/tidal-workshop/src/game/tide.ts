// One tide: the tug, its tow line, floating salvage, rocks, sandbars that rise
// as the water falls, and ferries. Pure and deterministic: the same seed and
// the same controls give the same tide. The view only reads this state and
// plays the events that `step` returns.

import { Rng } from './rng';
import {
  BERTH, BOAT_RADIUS, BUMP_SPEED, BUMPER_RECHARGE, DEBRIS, FERRY, FERRY_FROM_TIDE, PIER, QUOTAS,
  ROCKS_BY_TIDE, SANDBARS_BY_TIDE, START, TIDE_SECONDS, TOW_SPACING, WORLD,
  boatStats, chainValue, debrisWeights, type BoatStats, type DebrisKind, type Levels,
} from './rules';

export interface Control {
  /** Keyboard: -1 back … 1 ahead, and -1 left … 1 right. */
  thrust: number;
  turn: number;
  /** Pointer: sail toward this point instead. */
  target?: { x: number; y: number } | null;
}

export const IDLE: Control = { thrust: 0, turn: 0, target: null };

export interface Boat {
  x: number; y: number; angle: number; vx: number; vy: number;
  bumpers: number; recharge: number; stun: number;
}

export interface Rock { x: number; y: number; radius: number; art: number; angle: number }
export interface Sandbar { x: number; y: number; radius: number; rise: number; art: number; angle: number; solid: boolean }
export interface Debris { id: number; kind: DebrisKind; x: number; y: number; vx: number; vy: number; angle: number; spin: number; cooldown: number }
export interface TowItem { id: number; kind: DebrisKind; x: number; y: number; angle: number }
/** A ferry waits off the edge while `warning` counts down, then crosses. */
export interface Ferry { x: number; y: number; dir: 1 | -1; warning: number }

export type TideEvent =
  | { kind: 'pickup'; item: DebrisKind; x: number; y: number }
  | { kind: 'full' }
  | { kind: 'deliver'; count: number; value: number; multiplier: number; items: { kind: DebrisKind; x: number; y: number }[] }
  | { kind: 'quota' }
  | { kind: 'bump'; x: number; y: number; lost: number }
  | { kind: 'bumper'; x: number; y: number }
  | { kind: 'snap'; x: number; y: number; count: number }
  | { kind: 'ferryWarn'; x: number; dir: 1 | -1 }
  | { kind: 'ferryGo' }
  | { kind: 'sandbar'; x: number; y: number }
  | { kind: 'treasure'; x: number; y: number }
  | { kind: 'lowTide'; lost: number };

const ACCEL = 360;
/** Where the tow line is made fast, behind the tug's centre. */
export const STERN = 54;
const ROCK_SOLID = 0.8;
const SAND_SOLID = 0.86;
/** A sandbar takes this much of the tide's fall to rise fully. */
const SAND_RISE = 0.2;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const wrapAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

export class Tide {
  readonly index: number;
  readonly stats: BoatStats;
  readonly quota: number;
  readonly rocks: Rock[] = [];
  readonly sandbars: Sandbar[] = [];
  readonly boat: Boat;
  tow: TowItem[] = [];
  debris: Debris[] = [];
  ferry: Ferry | null = null;
  time = 0;
  delivered = 0;
  bestChain = 0;
  quotaMet = false;
  done = false;
  lost = 0;
  private rng: Rng;
  private nextId = 1;
  private spawnTimer = 0;
  private nextFerry: number;
  private treasureAt: number;
  private fullNotice = 0;

  constructor(index: number, levels: Levels, seed: number) {
    this.index = index;
    this.stats = boatStats(levels);
    this.quota = QUOTAS[Math.min(index, QUOTAS.length - 1)];
    this.rng = new Rng(seed);
    this.boat = { x: START.x, y: START.y, angle: START.angle, vx: 0, vy: 0, bumpers: this.stats.bumpers, recharge: BUMPER_RECHARGE, stun: 0 };
    this.layOut();
    for (let count = 0; count < 6; count++) this.spawnDebris(this.rng.pick(debrisWeights(index)));
    this.nextFerry = index >= FERRY_FROM_TIDE ? 12 : Infinity;
    this.treasureAt = index >= 2 ? this.rng.range(25, 45) : Infinity;
  }

  /** Water level: 1 at high tide, 0 at low tide. */
  get level(): number {
    return clamp(1 - this.time / TIDE_SECONDS, 0, 1);
  }

  get remaining(): number {
    return Math.max(0, TIDE_SECONDS - this.time);
  }

  /** 0 while a sandbar is under water, rising to 1 once it is fully out. */
  emergence(bar: Sandbar): number {
    return clamp((bar.rise - this.level) / SAND_RISE, 0, 1);
  }

  /** The circle a sandbar blocks right now, or 0 while boats can cross it. */
  sandbarRadius(bar: Sandbar): number {
    const out = this.emergence(bar);
    return out < 0.3 ? 0 : bar.radius * SAND_SOLID * out;
  }

  step(control: Control, dt: number): TideEvent[] {
    const events: TideEvent[] = [];
    if (this.done) return events;
    this.time += dt;
    this.fullNotice = Math.max(0, this.fullNotice - dt);
    this.updateSandbars(events);
    this.steer(control, dt);
    this.collideBoat(events);
    this.updateFerry(dt, events);
    this.updateTow(events);
    this.updateDebris(dt);
    this.pickUp(events);
    this.deliver(events);
    this.spawn(dt, events);
    if (this.time >= TIDE_SECONDS) {
      this.done = true;
      this.lost = this.tow.length;
      events.push({ kind: 'lowTide', lost: this.tow.length });
    }
    return events;
  }

  // Layout -----------------------------------------------------------------

  private layOut(): void {
    const placed: { x: number; y: number; radius: number }[] = [];
    const place = (radius: number, gap: number): { x: number; y: number } | null => {
      for (let attempt = 0; attempt < 300; attempt++) {
        const x = this.rng.range(470, WORLD.width - 70 - radius * 0.5);
        const y = this.rng.range(90 + radius * 0.4, WORLD.height - 90 - radius * 0.4);
        if (Math.hypot(x - BERTH.x, y - BERTH.y) < 280 + radius) continue;
        if (placed.some((other) => Math.hypot(x - other.x, y - other.y) < radius + other.radius + gap)) continue;
        placed.push({ x, y, radius });
        return { x, y };
      }
      return null;
    };
    const sandCount = SANDBARS_BY_TIDE[Math.min(this.index, SANDBARS_BY_TIDE.length - 1)];
    for (let index = 0; index < sandCount; index++) {
      const art = index % 3;
      const radius = [118, 100, 70][art] * this.rng.range(0.9, 1.1);
      const spot = place(radius, 120);
      if (!spot) continue;
      // Spread the rises over the tide so a new bar appears every so often.
      const rise = 0.9 - (index / sandCount) * 0.55 + this.rng.range(-0.04, 0.04);
      this.sandbars.push({ ...spot, radius, rise, art, angle: this.rng.range(-0.6, 0.6), solid: false });
    }
    const rockCount = ROCKS_BY_TIDE[Math.min(this.index, ROCKS_BY_TIDE.length - 1)];
    for (let index = 0; index < rockCount; index++) {
      const radius = this.rng.range(46, 64);
      const spot = place(radius, 115);
      if (spot) this.rocks.push({ ...spot, radius, art: index % 4, angle: this.rng.range(-Math.PI, Math.PI) });
    }
  }

  private freeSpot(margin: number, minX = 360): { x: number; y: number } | null {
    for (let attempt = 0; attempt < 80; attempt++) {
      const x = this.rng.range(minX, WORLD.width - 60);
      const y = this.rng.range(60, WORLD.height - 60);
      if (Math.hypot(x - BERTH.x, y - BERTH.y) < 300) continue;
      if (Math.hypot(x - this.boat.x, y - this.boat.y) < 220) continue;
      if (this.rocks.some((rock) => Math.hypot(x - rock.x, y - rock.y) < rock.radius + margin)) continue;
      // Keep clear of every sandbar, even one still under water.
      if (this.sandbars.some((bar) => Math.hypot(x - bar.x, y - bar.y) < bar.radius + margin)) continue;
      return { x, y };
    }
    return null;
  }

  private spawnDebris(kind: DebrisKind, at?: { x: number; y: number }): Debris | null {
    const spot = at ?? this.freeSpot(40);
    if (!spot) return null;
    const heading = this.rng.range(-Math.PI, Math.PI);
    const speed = this.rng.range(5, 12);
    const piece: Debris = {
      id: this.nextId++, kind, x: spot.x, y: spot.y,
      vx: Math.cos(heading) * speed, vy: Math.sin(heading) * speed,
      angle: this.rng.range(-Math.PI, Math.PI), spin: this.rng.range(-0.25, 0.25), cooldown: 0,
    };
    this.debris.push(piece);
    return piece;
  }

  // Simulation --------------------------------------------------------------

  private updateSandbars(events: TideEvent[]): void {
    for (const bar of this.sandbars) {
      const solid = this.sandbarRadius(bar) > 0;
      if (solid && !bar.solid) events.push({ kind: 'sandbar', x: bar.x, y: bar.y });
      bar.solid = solid;
    }
  }

  private steer(control: Control, dt: number): void {
    const boat = this.boat;
    let thrust = clamp(control.thrust, -1, 1);
    let turn = clamp(control.turn, -1, 1);
    if (control.target) {
      const dx = control.target.x - boat.x;
      const dy = control.target.y - boat.y;
      const distance = Math.hypot(dx, dy);
      const diff = wrapAngle(Math.atan2(dy, dx) - boat.angle);
      turn = clamp(diff * 2.5, -1, 1);
      thrust = distance < 34 ? 0 : clamp((distance - 20) / 170, 0.3, 1) * (Math.abs(diff) > 1.9 ? 0.25 : 1);
    }
    if (boat.stun > 0) {
      boat.stun = Math.max(0, boat.stun - dt);
      thrust *= 0.3;
    }
    if (boat.bumpers < this.stats.bumpers) {
      boat.recharge -= dt;
      if (boat.recharge <= 0) {
        boat.bumpers++;
        boat.recharge = BUMPER_RECHARGE;
      }
    }
    const maxSpeed = this.stats.speed * (1 - 0.025 * this.tow.length);
    let hx = Math.cos(boat.angle), hy = Math.sin(boat.angle);
    let forward = boat.vx * hx + boat.vy * hy;
    // Rudders bite harder with way on, but the tug can still turn in place.
    boat.angle = wrapAngle(boat.angle + turn * this.stats.turn * dt * (0.45 + 0.55 * Math.min(1, Math.abs(forward) / 120)));
    hx = Math.cos(boat.angle);
    hy = Math.sin(boat.angle);
    forward = boat.vx * hx + boat.vy * hy;
    let side = -boat.vx * hy + boat.vy * hx;
    forward += thrust * ACCEL * (thrust < 0 ? 0.5 : 1) * dt;
    forward *= Math.exp(-(thrust === 0 ? 1.1 : 0.5) * dt);
    forward = clamp(forward, -maxSpeed * 0.35, maxSpeed);
    side *= Math.exp(-3.5 * dt);
    boat.vx = forward * hx - side * hy;
    boat.vy = forward * hy + side * hx;
    boat.x += boat.vx * dt;
    boat.y += boat.vy * dt;
  }

  /** Pushes the boat out of a circle; a hard hit is a bump. */
  private pushBoat(nx: number, ny: number, overlap: number, events: TideEvent[]): void {
    const boat = this.boat;
    boat.x += nx * overlap;
    boat.y += ny * overlap;
    const into = boat.vx * nx + boat.vy * ny;
    if (into < 0) {
      boat.vx -= 1.4 * into * nx;
      boat.vy -= 1.4 * into * ny;
      if (-into > BUMP_SPEED) this.bump(events);
    }
  }

  private collideBoat(events: TideEvent[]): void {
    const boat = this.boat;
    const circles = [
      ...this.rocks.map((rock) => ({ x: rock.x, y: rock.y, radius: rock.radius * ROCK_SOLID })),
      ...this.sandbars.map((bar) => ({ x: bar.x, y: bar.y, radius: this.sandbarRadius(bar) })).filter((circle) => circle.radius > 0),
    ];
    for (const circle of circles) {
      const dx = boat.x - circle.x, dy = boat.y - circle.y;
      const distance = Math.hypot(dx, dy) || 1;
      const overlap = circle.radius + BOAT_RADIUS - distance;
      if (overlap > 0) this.pushBoat(dx / distance, dy / distance, overlap, events);
    }
    // The pier: a box on the left edge.
    if (boat.x - BOAT_RADIUS < PIER.right && boat.y > PIER.top - BOAT_RADIUS && boat.y < PIER.bottom + BOAT_RADIUS) {
      const px = clamp(boat.x, 0, PIER.right), py = clamp(boat.y, PIER.top, PIER.bottom);
      const dx = boat.x - px, dy = boat.y - py;
      const distance = Math.hypot(dx, dy);
      if (distance < BOAT_RADIUS) {
        if (distance > 0.01) this.pushBoat(dx / distance, dy / distance, BOAT_RADIUS - distance, events);
        else this.pushBoat(1, 0, PIER.right + BOAT_RADIUS - boat.x, events);
      }
    }
    // The edges of the bay.
    if (boat.x < BOAT_RADIUS) this.pushBoat(1, 0, BOAT_RADIUS - boat.x, events);
    if (boat.x > WORLD.width - BOAT_RADIUS) this.pushBoat(-1, 0, boat.x - (WORLD.width - BOAT_RADIUS), events);
    if (boat.y < BOAT_RADIUS) this.pushBoat(0, 1, BOAT_RADIUS - boat.y, events);
    if (boat.y > WORLD.height - BOAT_RADIUS) this.pushBoat(0, -1, boat.y - (WORLD.height - BOAT_RADIUS), events);
  }

  private bump(events: TideEvent[]): void {
    const boat = this.boat;
    if (boat.stun > 0) return;
    boat.stun = 0.7;
    if (boat.bumpers > 0) {
      if (boat.bumpers === this.stats.bumpers) boat.recharge = BUMPER_RECHARGE;
      boat.bumpers--;
      events.push({ kind: 'bumper', x: boat.x, y: boat.y });
      return;
    }
    const last = this.tow.pop();
    if (last) this.loosen([last], boat.x, boat.y);
    events.push({ kind: 'bump', x: boat.x, y: boat.y, lost: last ? 1 : 0 });
  }

  /** Tow items that break free drift away from where the line broke. */
  private loosen(items: TowItem[], fromX: number, fromY: number): void {
    for (const item of items) {
      const dx = item.x - fromX, dy = item.y - fromY;
      const distance = Math.hypot(dx, dy) || 1;
      this.debris.push({
        id: item.id, kind: item.kind, x: item.x, y: item.y,
        vx: (dx / distance) * 40 + this.rng.range(-10, 10), vy: (dy / distance) * 40 + this.rng.range(-10, 10),
        angle: item.angle, spin: this.rng.range(-0.8, 0.8), cooldown: 1.5,
      });
    }
  }

  private ferryDistance(x: number, y: number): number {
    const ferry = this.ferry;
    if (!ferry || ferry.warning > 0) return Infinity;
    const cy = clamp(y, ferry.y - FERRY.halfLength, ferry.y + FERRY.halfLength);
    return Math.hypot(x - ferry.x, y - cy);
  }

  private updateFerry(dt: number, events: TideEvent[]): void {
    if (!this.ferry) {
      this.nextFerry -= dt;
      if (this.nextFerry <= 0 && this.remaining > 8) {
        const dir: 1 | -1 = this.rng.next() < 0.5 ? 1 : -1;
        const x = this.rng.range(620, WORLD.width - 160);
        const y = dir > 0 ? -FERRY.halfLength - 40 : WORLD.height + FERRY.halfLength + 40;
        this.ferry = { x, y, dir, warning: FERRY.warning };
        events.push({ kind: 'ferryWarn', x, dir });
      }
      return;
    }
    const ferry = this.ferry;
    if (ferry.warning > 0) {
      ferry.warning -= dt;
      if (ferry.warning <= 0) events.push({ kind: 'ferryGo' });
      return;
    }
    ferry.y += ferry.dir * FERRY.speed * dt;
    if ((ferry.dir > 0 && ferry.y > WORLD.height + FERRY.halfLength + 60) || (ferry.dir < 0 && ferry.y < -FERRY.halfLength - 60)) {
      this.ferry = null;
      this.nextFerry = this.rng.range(16, 24) - this.index;
      return;
    }
    // A ferry shoves the tug aside and never stops.
    const boat = this.boat;
    const reach = FERRY.halfWidth + BOAT_RADIUS;
    const cy = clamp(boat.y, ferry.y - FERRY.halfLength, ferry.y + FERRY.halfLength);
    const dx = boat.x - ferry.x, dy = boat.y - cy;
    const distance = Math.hypot(dx, dy);
    if (distance < reach) {
      const nx = distance > 0.01 ? dx / distance : (boat.x < ferry.x ? -1 : 1);
      const ny = distance > 0.01 ? dy / distance : 0;
      boat.x += nx * (reach - distance);
      boat.y += ny * (reach - distance);
      boat.vx = nx * 260;
      boat.vy = ny * 260 + ferry.dir * FERRY.speed * 0.6;
      this.bump(events);
    }
    for (const piece of this.debris) {
      const pieceDistance = this.ferryDistance(piece.x, piece.y);
      if (pieceDistance < FERRY.halfWidth + 16) {
        const side = piece.x < ferry.x ? -1 : 1;
        piece.x = ferry.x + side * (FERRY.halfWidth + 18);
        piece.vx = side * 50;
      }
    }
  }

  private updateTow(events: TideEvent[]): void {
    const boat = this.boat;
    let leaderX = boat.x - Math.cos(boat.angle) * STERN;
    let leaderY = boat.y - Math.sin(boat.angle) * STERN;
    for (const item of this.tow) {
      const dx = item.x - leaderX, dy = item.y - leaderY;
      const distance = Math.hypot(dx, dy);
      if (distance > TOW_SPACING) {
        item.x = leaderX + (dx / distance) * TOW_SPACING;
        item.y = leaderY + (dy / distance) * TOW_SPACING;
      }
      // Keep the load off the tug itself.
      const bx = item.x - boat.x, by = item.y - boat.y;
      const fromBoat = Math.hypot(bx, by) || 1;
      const clearance = BOAT_RADIUS + DEBRIS[item.kind].radius * 0.6;
      if (fromBoat < clearance) {
        item.x = boat.x + (bx / fromBoat) * clearance;
        item.y = boat.y + (by / fromBoat) * clearance;
      }
      item.angle = Math.atan2(leaderY - item.y, leaderX - item.x);
      leaderX = item.x;
      leaderY = item.y;
    }
    // A line dragged across a rock, a dry sandbar or a ferry snaps there.
    for (let index = 0; index < this.tow.length; index++) {
      const item = this.tow[index];
      const reach = DEBRIS[item.kind].radius * 0.55;
      const hit = this.rocks.some((rock) => Math.hypot(item.x - rock.x, item.y - rock.y) < rock.radius * ROCK_SOLID + reach)
        || this.sandbars.some((bar) => {
          const radius = this.sandbarRadius(bar);
          return radius > 0 && Math.hypot(item.x - bar.x, item.y - bar.y) < radius + reach;
        })
        || this.ferryDistance(item.x, item.y) < FERRY.halfWidth + reach;
      if (hit) {
        const freed = this.tow.splice(index);
        this.loosen(freed, item.x, item.y);
        events.push({ kind: 'snap', x: item.x, y: item.y, count: freed.length });
        break;
      }
    }
  }

  private updateDebris(dt: number): void {
    for (const piece of this.debris) {
      piece.cooldown = Math.max(0, piece.cooldown - dt);
      // Fast pieces (just broken free) slow down to a drift.
      const speed = Math.hypot(piece.vx, piece.vy);
      if (speed > 14) {
        const scale = Math.max(14 / speed, Math.exp(-1.6 * dt));
        piece.vx *= scale;
        piece.vy *= scale;
      }
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.angle += piece.spin * dt;
      piece.spin *= Math.exp(-0.5 * dt);
      const radius = DEBRIS[piece.kind].radius;
      if (piece.x < PIER.right + radius + 20 && piece.y > PIER.top - 40 && piece.y < PIER.bottom + 40) {
        piece.x = PIER.right + radius + 20;
        piece.vx = Math.abs(piece.vx);
      }
      if (piece.x < radius + 20 || piece.x > WORLD.width - radius - 20) piece.vx = -piece.vx;
      if (piece.y < radius + 20 || piece.y > WORLD.height - radius - 20) piece.vy = -piece.vy;
      piece.x = clamp(piece.x, radius + 20, WORLD.width - radius - 20);
      piece.y = clamp(piece.y, radius + 20, WORLD.height - radius - 20);
      for (const circle of [
        ...this.rocks.map((rock) => ({ x: rock.x, y: rock.y, radius: rock.radius * ROCK_SOLID })),
        ...this.sandbars.map((bar) => ({ x: bar.x, y: bar.y, radius: this.sandbarRadius(bar) })),
      ]) {
        if (circle.radius <= 0) continue;
        const dx = piece.x - circle.x, dy = piece.y - circle.y;
        const distance = Math.hypot(dx, dy) || 1;
        const reach = circle.radius + radius * 0.8;
        if (distance < reach) {
          piece.x = circle.x + (dx / distance) * reach;
          piece.y = circle.y + (dy / distance) * reach;
          const into = piece.vx * dx / distance + piece.vy * dy / distance;
          if (into < 0) {
            piece.vx -= 2 * into * dx / distance;
            piece.vy -= 2 * into * dy / distance;
          }
        }
      }
    }
  }

  private pickUp(events: TideEvent[]): void {
    const boat = this.boat;
    for (let index = this.debris.length - 1; index >= 0; index--) {
      const piece = this.debris[index];
      if (piece.cooldown > 0) continue;
      if (Math.hypot(piece.x - boat.x, piece.y - boat.y) > BOAT_RADIUS + DEBRIS[piece.kind].radius + 6) continue;
      if (this.tow.length >= this.stats.capacity) {
        if (this.fullNotice <= 0) events.push({ kind: 'full' });
        this.fullNotice = 2.5;
        continue;
      }
      this.debris.splice(index, 1);
      this.tow.push({ id: piece.id, kind: piece.kind, x: piece.x, y: piece.y, angle: piece.angle });
      events.push({ kind: 'pickup', item: piece.kind, x: piece.x, y: piece.y });
    }
  }

  private deliver(events: TideEvent[]): void {
    const boat = this.boat;
    if (!this.tow.length || Math.hypot(boat.x - BERTH.x, boat.y - BERTH.y) > BERTH.radius) return;
    const { value, multiplier } = chainValue(this.tow.map((item) => DEBRIS[item.kind].value));
    events.push({
      kind: 'deliver', count: this.tow.length, value, multiplier,
      items: this.tow.map((item) => ({ kind: item.kind, x: item.x, y: item.y })),
    });
    this.delivered += value;
    this.bestChain = Math.max(this.bestChain, this.tow.length);
    this.tow = [];
    if (!this.quotaMet && this.delivered >= this.quota) {
      this.quotaMet = true;
      events.push({ kind: 'quota' });
    }
  }

  private spawn(dt: number, events: TideEvent[]): void {
    const target = 7 + Math.floor(this.index / 2);
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.debris.length < target) {
      this.spawnDebris(this.rng.pick(debrisWeights(this.index)));
      this.spawnTimer = 2.2;
    }
    if (this.time >= this.treasureAt) {
      this.treasureAt = Infinity;
      // The diving helmet turns up far out, next to a rock when it can.
      const rocks = this.rocks.filter((rock) => rock.x > 1000);
      const rock = rocks.length ? rocks[this.rng.int(0, rocks.length - 1)] : null;
      let spot = this.freeSpot(40, 1100);
      if (rock) {
        const angle = this.rng.range(-Math.PI, Math.PI);
        const near = { x: rock.x + Math.cos(angle) * (rock.radius + 60), y: rock.y + Math.sin(angle) * (rock.radius + 60) };
        if (near.x > 60 && near.x < WORLD.width - 60 && near.y > 60 && near.y < WORLD.height - 60) spot = near;
      }
      const piece = spot ? this.spawnDebris('helmet', spot) : null;
      if (piece) {
        piece.vx *= 0.3;
        piece.vy *= 0.3;
        events.push({ kind: 'treasure', x: piece.x, y: piece.y });
      }
    }
  }
}
