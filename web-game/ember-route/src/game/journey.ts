// The rules of a run: ten stops of fights and depots, and the furnace fights
// in between. Everything here is plain state plus pure-ish methods that return
// the events the screen should animate. Nothing here touches the DOM.

import { CARDS, REWARD_POOL, STARTER_DECK, canTemper, heatOf, needsTarget, type Card, type CardId } from './cards';
import { FOES, ROUTE, type FoeId, type Move } from './foes';

export const MAX_HP = 60;
export const MAX_HEAT = 10;
/** The furnace is Blazing at this heat or above. */
export const BLAZE_AT = 7;
/** Heat lost at the start of each turn after the first. */
export const COOLING = 3;
export const HAND_SIZE = 5;
export const HAND_LIMIT = 10;
/** HP lost for each point of heat pushed past the top of the furnace. */
export const SCALD = 2;
export const MEND = 20;
export const MIN_DECK = 6;

export interface Foe {
  uid: number;
  id: FoeId;
  hp: number;
  maxHp: number;
  guard: number;
  scorch: number;
  /** How many moves the foe has made; picks the next move in its cycle. */
  step: number;
  /** Added to every attack once the foe is enraged. */
  fury: number;
}

export interface Battle {
  turn: number;
  heat: number;
  steam: number;
  vented: boolean;
  hand: Card[];
  draw: Card[];
  discard: Card[];
  foes: Foe[];
}

export type Phase = 'battle' | 'reward' | 'depot' | 'temper' | 'strip' | 'won' | 'lost';

export interface Run {
  version: 1;
  seed: number;
  rng: number;
  nextUid: number;
  /** Index into ROUTE. */
  stop: number;
  phase: Phase;
  hp: number;
  deck: Card[];
  battle: Battle | null;
  reward: CardId[];
  /** The last encounter, so the next stop does not repeat it. */
  lastFoes: string;
  stats: { turns: number; damage: number; vents: number };
}

export type Target = 'hero' | number;

export type GameEvent =
  | { kind: 'play'; card: CardId; blazing: boolean }
  | { kind: 'heat'; heat: number }
  | { kind: 'hit'; target: Target; amount: number; absorbed: number; hp: number; scorch?: boolean }
  | { kind: 'steam'; amount: number; steam: number }
  | { kind: 'vent'; amount: number }
  | { kind: 'scorch'; foe: number; stacks: number }
  | { kind: 'draw' }
  | { kind: 'foeTurn'; foe: number; attacks: boolean }
  | { kind: 'guard'; foe: number; guard: number }
  | { kind: 'inhale'; foe: number; amount: number }
  | { kind: 'scald'; amount: number; hp: number }
  | { kind: 'ash'; count: number }
  | { kind: 'fury'; foe: number }
  | { kind: 'defeat'; foe: number }
  | { kind: 'victory' }
  | { kind: 'death' };

export type PlayBlock = 'tooHot' | 'notBattle' | null;

export function newRun(seed: number): Run {
  const run: Run = {
    version: 1,
    seed: seed >>> 0,
    rng: seed >>> 0,
    nextUid: 1,
    stop: 0,
    phase: 'battle',
    hp: MAX_HP,
    deck: [],
    battle: null,
    reward: [],
    lastFoes: '',
    stats: { turns: 0, damage: 0, vents: 0 },
  };
  run.deck = STARTER_DECK.map((id) => ({ uid: run.nextUid++, id, tempered: false }));
  new Journey(run).enterStop();
  return run;
}

export class Journey {
  private events: GameEvent[] = [];

  constructor(readonly run: Run) {}

  // ----- Reading the state -----

  get battle(): Battle {
    if (!this.run.battle) throw new Error('No battle in progress');
    return this.run.battle;
  }

  blazing(): boolean {
    return this.run.battle !== null && this.battle.heat >= BLAZE_AT;
  }

  living(): Foe[] {
    return this.battle.foes.filter((foe) => foe.hp > 0);
  }

  nextMove(foe: Foe): Move {
    const moves = FOES[foe.id].moves;
    return moves[foe.step % moves.length];
  }

  /** Damage of one hit of the foe's next attack, after fury. */
  nextAttack(foe: Foe): number {
    const move = this.nextMove(foe);
    return move.attack === undefined ? 0 : move.attack + foe.fury;
  }

  playBlock(card: Card): PlayBlock {
    if (this.run.phase !== 'battle' || !this.run.battle) return 'notBattle';
    if (this.battle.heat + heatOf(card) > MAX_HEAT) return 'tooHot';
    return null;
  }

  /** Damage per hit or Steam the card gives if played now. */
  cardValue(card: Card): number {
    const def = CARDS[card.id];
    const bonus = this.blazing() ? def.blaze ?? 0 : 0;
    if (def.special === 'backdraft') return this.run.battle ? this.battle.steam : 0;
    if (def.special === 'discharge') return this.run.battle ? this.battle.heat * 2 : 0;
    if (def.damage !== undefined) return def.damage + bonus;
    if (def.steam !== undefined) return def.steam + bonus;
    return 0;
  }

  // ----- Moving along the route -----

  enterStop(): void {
    const stop = ROUTE[this.run.stop];
    this.run.battle = null;
    this.run.reward = [];
    if (stop.kind === 'depot') {
      this.run.phase = 'depot';
      return;
    }
    let foes: FoeId[];
    if (stop.kind === 'boss') {
      foes = stop.foes;
    } else {
      const fresh = stop.encounters.filter((group) => group.join() !== this.run.lastFoes);
      foes = this.pick(fresh.length ? fresh : stop.encounters);
    }
    this.run.lastFoes = foes.join();
    this.run.phase = 'battle';
    this.run.battle = {
      turn: 0,
      heat: 0,
      steam: 0,
      vented: false,
      hand: [],
      draw: this.shuffle(this.run.deck.map((card) => ({ ...card }))),
      discard: [],
      foes: foes.map((id) => ({ uid: this.run.nextUid++, id, hp: FOES[id].hp, maxHp: FOES[id].hp, guard: 0, scorch: 0, step: 0, fury: 0 })),
    };
    this.beginTurn();
    this.events = [];
  }

  takeReward(id: CardId | null): boolean {
    if (this.run.phase !== 'reward') return false;
    if (id !== null) {
      if (!this.run.reward.includes(id)) return false;
      this.run.deck.push({ uid: this.run.nextUid++, id, tempered: false });
    }
    this.advance();
    return true;
  }

  depot(choice: 'mend' | 'temper' | 'strip'): boolean {
    if (this.run.phase !== 'depot') return false;
    if (choice === 'mend') {
      this.run.hp = Math.min(MAX_HP, this.run.hp + MEND);
      this.advance();
      return true;
    }
    if (choice === 'temper') {
      if (!this.run.deck.some(canTemper)) return false;
      this.run.phase = 'temper';
      return true;
    }
    if (this.run.deck.length <= MIN_DECK) return false;
    this.run.phase = 'strip';
    return true;
  }

  pickDeckCard(uid: number): boolean {
    const card = this.run.deck.find((item) => item.uid === uid);
    if (!card) return false;
    if (this.run.phase === 'temper') {
      if (!canTemper(card)) return false;
      card.tempered = true;
    } else if (this.run.phase === 'strip') {
      this.run.deck = this.run.deck.filter((item) => item.uid !== uid);
    } else {
      return false;
    }
    this.advance();
    return true;
  }

  backToDepot(): void {
    if (this.run.phase === 'temper' || this.run.phase === 'strip') this.run.phase = 'depot';
  }

  private advance(): void {
    this.run.stop += 1;
    this.enterStop();
  }

  // ----- The hero's turn -----

  play(uid: number, targetUid?: number): GameEvent[] {
    this.events = [];
    const battle = this.run.battle;
    const card = battle?.hand.find((item) => item.uid === uid);
    if (!battle || !card || this.playBlock(card)) return [];
    const def = CARDS[card.id];
    const living = this.living();
    let target = living.find((foe) => foe.uid === targetUid);
    if (!target && living.length === 1) target = living[0];
    if (needsTarget(card.id) && !target) return [];

    const blazing = this.blazing();
    const bonus = blazing ? def.blaze ?? 0 : 0;
    const heatBefore = battle.heat;
    battle.hand = battle.hand.filter((item) => item.uid !== uid);
    this.emit({ kind: 'play', card: card.id, blazing });
    this.setHeat(battle.heat + heatOf(card));

    const targets = def.all ? this.living() : target ? [target] : [];
    if (def.damage !== undefined) {
      for (const foe of targets) {
        for (let hit = 0; hit < (def.hits ?? 1) && foe.hp > 0; hit++) this.hurtFoe(foe, def.damage + bonus);
      }
    }
    if (def.special === 'backdraft' && target) this.hurtFoe(target, battle.steam);
    if (def.special === 'discharge' && target) {
      this.hurtFoe(target, heatBefore * 2);
      this.setHeat(0);
    }
    if (def.scorch) {
      for (const foe of targets) {
        if (foe.hp <= 0) continue;
        foe.scorch += def.scorch;
        this.emit({ kind: 'scorch', foe: foe.uid, stacks: foe.scorch });
      }
    }
    if (def.steam !== undefined) this.addSteam(def.steam + bonus);
    if (def.draw) this.draw(def.draw);

    // Ash burns away when played; every other card goes to the discard pile.
    if (def.special !== 'ash') battle.discard.push(card);
    this.checkVictory();
    return this.events;
  }

  /** Once a turn: turn all the heat in the furnace into Steam. */
  vent(): GameEvent[] {
    this.events = [];
    const battle = this.run.battle;
    if (this.run.phase !== 'battle' || !battle || battle.vented || battle.heat <= 0) return [];
    const amount = battle.heat;
    battle.vented = true;
    this.run.stats.vents += 1;
    this.emit({ kind: 'vent', amount });
    this.setHeat(0);
    this.addSteam(amount);
    return this.events;
  }

  endTurn(): GameEvent[] {
    this.events = [];
    const battle = this.run.battle;
    if (this.run.phase !== 'battle' || !battle) return [];
    battle.discard.push(...battle.hand);
    battle.hand = [];
    for (const foe of battle.foes) {
      if (foe.hp <= 0) continue;
      this.foeTurn(foe);
      if (this.run.phase !== 'battle') return this.events;
    }
    if (!this.checkVictory()) this.beginTurn();
    return this.events;
  }

  // ----- Inside a turn -----

  private beginTurn(): void {
    const battle = this.battle;
    battle.turn += 1;
    this.run.stats.turns += 1;
    battle.steam = 0;
    battle.vented = false;
    if (battle.turn > 1) this.setHeat(battle.heat - COOLING);
    this.draw(HAND_SIZE);
  }

  private foeTurn(foe: Foe): void {
    const battle = this.battle;
    const move = this.nextMove(foe);
    foe.step += 1;
    foe.guard = 0;
    this.emit({ kind: 'foeTurn', foe: foe.uid, attacks: move.attack !== undefined });

    if (foe.scorch > 0) {
      const burn = foe.scorch;
      foe.scorch -= 1;
      foe.hp = Math.max(0, foe.hp - burn);
      this.run.stats.damage += burn;
      this.emit({ kind: 'hit', target: foe.uid, amount: burn, absorbed: 0, hp: foe.hp, scorch: true });
      if (foe.hp === 0) {
        this.emit({ kind: 'defeat', foe: foe.uid });
        return;
      }
    }

    if (move.inhale) {
      const amount = battle.heat;
      this.setHeat(0);
      foe.guard += amount;
      this.emit({ kind: 'inhale', foe: foe.uid, amount });
    }
    if (move.guard) {
      foe.guard += move.guard;
      this.emit({ kind: 'guard', foe: foe.uid, guard: foe.guard });
    }
    if (move.attack !== undefined) {
      for (let hit = 0; hit < (move.hits ?? 1) && this.run.phase === 'battle'; hit++) this.hurtHero(move.attack + foe.fury);
    }
    if (move.smother && this.run.phase === 'battle') {
      const pushed = battle.heat + move.smother;
      this.setHeat(pushed);
      if (pushed > MAX_HEAT) this.scald((pushed - MAX_HEAT) * SCALD);
    }
    if (move.ash && this.run.phase === 'battle') {
      for (let index = 0; index < move.ash; index++) battle.discard.push({ uid: this.run.nextUid++, id: 'ash', tempered: false });
      this.emit({ kind: 'ash', count: move.ash });
    }
  }

  private hurtFoe(foe: Foe, amount: number): void {
    const absorbed = Math.min(foe.guard, amount);
    const lost = Math.min(foe.hp, amount - absorbed);
    foe.guard -= absorbed;
    foe.hp -= lost;
    this.run.stats.damage += lost;
    this.emit({ kind: 'hit', target: foe.uid, amount: lost, absorbed, hp: foe.hp });
    if (foe.hp === 0) {
      this.emit({ kind: 'defeat', foe: foe.uid });
      return;
    }
    const def = FOES[foe.id];
    if (def.furyAt !== undefined && foe.fury === 0 && foe.hp <= def.furyAt) {
      foe.fury = def.fury ?? 0;
      this.emit({ kind: 'fury', foe: foe.uid });
    }
  }

  private hurtHero(amount: number): void {
    const battle = this.battle;
    const absorbed = Math.min(battle.steam, amount);
    battle.steam -= absorbed;
    this.loseHp(amount - absorbed, absorbed);
  }

  private scald(amount: number): void {
    this.run.hp = Math.max(0, this.run.hp - amount);
    this.emit({ kind: 'scald', amount, hp: this.run.hp });
    if (this.run.hp === 0) this.lose();
  }

  private loseHp(amount: number, absorbed: number): void {
    this.run.hp = Math.max(0, this.run.hp - amount);
    this.emit({ kind: 'hit', target: 'hero', amount, absorbed, hp: this.run.hp });
    if (this.run.hp === 0) this.lose();
  }

  private lose(): void {
    this.run.phase = 'lost';
    this.emit({ kind: 'death' });
  }

  private setHeat(value: number): void {
    const battle = this.battle;
    const heat = Math.max(0, Math.min(MAX_HEAT, value));
    if (heat === battle.heat) return;
    battle.heat = heat;
    this.emit({ kind: 'heat', heat });
  }

  private addSteam(amount: number): void {
    this.battle.steam += amount;
    this.emit({ kind: 'steam', amount, steam: this.battle.steam });
  }

  private draw(count: number): void {
    const battle = this.battle;
    for (let index = 0; index < count; index++) {
      if (!battle.draw.length) {
        if (!battle.discard.length) break;
        battle.draw = this.shuffle(battle.discard);
        battle.discard = [];
      }
      const card = battle.draw.pop()!;
      if (battle.hand.length < HAND_LIMIT) battle.hand.push(card);
      else battle.discard.push(card);
    }
    this.emit({ kind: 'draw' });
  }

  /** Ends the fight if every foe is down. Returns whether it ended. */
  private checkVictory(): boolean {
    if (this.run.phase !== 'battle' || this.living().length) return false;
    this.emit({ kind: 'victory' });
    this.run.battle = null;
    if (ROUTE[this.run.stop].kind === 'boss') {
      this.run.phase = 'won';
    } else {
      this.run.phase = 'reward';
      this.run.reward = this.shuffle(REWARD_POOL).slice(0, 3);
    }
    return true;
  }

  private emit(event: GameEvent): void {
    this.events.push(event);
  }

  // ----- Seeded randomness, saved with the run -----

  private random(): number {
    let t = (this.run.rng = (this.run.rng + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  private pick<T>(items: T[]): T {
    return items[Math.floor(this.random() * items.length)];
  }

  private shuffle<T>(items: T[]): T[] {
    const copy = [...items];
    for (let index = copy.length - 1; index > 0; index--) {
      const other = Math.floor(this.random() * (index + 1));
      [copy[index], copy[other]] = [copy[other], copy[index]];
    }
    return copy;
  }
}
