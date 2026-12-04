import test from 'node:test';
import assert from 'node:assert/strict';
import { pilot } from '../src/game/pilot';
import { BERTH, QUOTAS, TIDES, chainValue } from '../src/game/rules';
import { buy, finishTide, newSeason, startTide, upgradeCost } from '../src/game/season';
import { IDLE, Tide, type TideEvent } from '../src/game/tide';

const BASE = { engine: 0, rudder: 0, hook: 0, hull: 0 };

function sail(tide: Tide): TideEvent[] {
  const events: TideEvent[] = [];
  while (!tide.done) events.push(...tide.step(pilot(tide), 1 / 60));
  return events;
}

test('the same seed and controls play the same tide', () => {
  const a = new Tide(2, BASE, 99);
  const b = new Tide(2, BASE, 99);
  sail(a);
  sail(b);
  assert.equal(a.delivered, b.delivered);
  assert.deepEqual(a.boat, b.boat);
});

test('the autopilot meets the first quota on most seeds', () => {
  let met = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const tide = new Tide(0, BASE, seed * 101);
    const events = sail(tide);
    assert.ok(events.some((event) => event.kind === 'deliver'), `seed ${seed} delivers something`);
    if (tide.delivered >= QUOTAS[0]) met++;
  }
  assert.ok(met >= 8, `met ${met} of 10`);
});

test('a load is worth more the longer the line', () => {
  assert.deepEqual(chainValue([10]), { value: 10, multiplier: 1 });
  assert.equal(chainValue([10, 10, 10]).value, 36);
});

test('the line holds only as many items as the hook allows', () => {
  const tide = new Tide(0, BASE, 5);
  tide.debris = [];
  Object.assign(tide.boat, { x: BERTH.x + 200, y: BERTH.y });
  for (let index = 0; index < 4; index++) {
    tide.debris.push({ id: 100 + index, kind: 'crate', x: tide.boat.x + 10, y: tide.boat.y, vx: 0, vy: 0, angle: 0, spin: 0, cooldown: 0 });
  }
  const events = tide.step(IDLE, 1 / 60);
  assert.equal(tide.tow.length, 3);
  assert.equal(events.filter((event) => event.kind === 'pickup').length, 3);
  assert.ok(events.some((event) => event.kind === 'full'));
});

test('unloading at the berth pays for the whole line', () => {
  const tide = new Tide(0, BASE, 5);
  Object.assign(tide.boat, { x: BERTH.x, y: BERTH.y });
  tide.tow = [0, 1].map((index) => ({ id: 200 + index, kind: 'barrel' as const, x: BERTH.x + 60 + index * 46, y: BERTH.y, angle: 0 }));
  const events = tide.step(IDLE, 1 / 60);
  const deliver = events.find((event) => event.kind === 'deliver');
  assert.ok(deliver && deliver.kind === 'deliver');
  assert.equal(deliver.value, 31);
  assert.equal(tide.delivered, 31);
  assert.equal(tide.tow.length, 0);
});

test('a line dragged over a rock snaps and the end floats free', () => {
  const tide = new Tide(0, BASE, 5);
  const rock = tide.rocks[0];
  tide.debris = [];
  Object.assign(tide.boat, { x: rock.x - rock.radius - 80, y: rock.y, angle: Math.PI });
  tide.tow = [
    { id: 1, kind: 'crate', x: rock.x - rock.radius - 30, y: rock.y, angle: 0 },
    { id: 2, kind: 'crate', x: rock.x, y: rock.y, angle: 0 },
    { id: 3, kind: 'crate', x: rock.x + 40, y: rock.y, angle: 0 },
  ];
  const events = tide.step(IDLE, 1 / 60);
  const snap = events.find((event) => event.kind === 'snap');
  assert.ok(snap && snap.kind === 'snap');
  assert.ok(tide.tow.length < 3);
  const freed = tide.debris.filter((piece) => piece.id <= 3);
  assert.equal(freed.length, 3 - tide.tow.length, 'freed items float as salvage again');
  assert.ok(freed.every((piece) => piece.cooldown > 0), 'freed items cannot be hooked at once');
});

test('a hard bump costs the last item unless a bumper takes it', () => {
  for (const hull of [0, 1]) {
    const tide = new Tide(0, { ...BASE, hull }, 5);
    const rock = tide.rocks[0];
    Object.assign(tide.boat, { x: rock.x - rock.radius * 0.8 - 29, y: rock.y, angle: 0, vx: 250, vy: 0 });
    tide.tow = [{ id: 1, kind: 'crate', x: tide.boat.x - 80, y: rock.y, angle: 0 }];
    const events = tide.step(IDLE, 1 / 60);
    if (hull) {
      assert.ok(events.some((event) => event.kind === 'bumper'));
      assert.equal(tide.tow.length, 1);
      assert.equal(tide.boat.bumpers, 0);
    } else {
      assert.ok(events.some((event) => event.kind === 'bump'));
      assert.equal(tide.tow.length, 0);
    }
  }
});

test('sandbars rise out of the water as the tide falls', () => {
  const tide = new Tide(3, BASE, 7);
  assert.ok(tide.sandbars.length > 0);
  assert.ok(tide.sandbars.every((bar) => tide.sandbarRadius(bar) === 0), 'all under water at high tide');
  tide.time = 89;
  tide.step(IDLE, 1 / 60);
  assert.ok(tide.sandbars.every((bar) => bar.solid), 'all dry at low tide');
});

test('ferries cross from the third tide on', () => {
  const early = new Tide(1, BASE, 3);
  const later = new Tide(2, BASE, 3);
  const earlyEvents = sail(early);
  const laterEvents = sail(later);
  assert.ok(!earlyEvents.some((event) => event.kind === 'ferryWarn'));
  assert.ok(laterEvents.some((event) => event.kind === 'ferryWarn'));
});

test('a season: quotas, upgrades, and six tides to win', () => {
  const season = newSeason(42);
  assert.equal(buy(season, 'hook'), false, 'nothing to spend yet');
  for (let index = 0; index < TIDES; index++) {
    const tide = startTide(season);
    tide.delivered = QUOTAS[index] + 100;
    finishTide(season, tide);
    if (index < TIDES - 1) assert.equal(season.phase, 'harbor');
  }
  assert.equal(season.phase, 'won');
  assert.equal(season.total, QUOTAS.reduce((sum, quota) => sum + quota + 100, 0));

  const short = newSeason(42);
  short.coins = 500;
  const cost = upgradeCost(short, 'engine')!;
  assert.ok(buy(short, 'engine'));
  assert.equal(short.coins, 500 - cost);
  assert.equal(short.levels.engine, 1);
  const tide = startTide(short);
  assert.equal(tide.stats.speed > new Tide(0, BASE, 1).stats.speed, true);
  tide.delivered = QUOTAS[0] - 1;
  assert.equal(finishTide(short, tide).met, false);
  assert.equal(short.phase, 'lost');
});
