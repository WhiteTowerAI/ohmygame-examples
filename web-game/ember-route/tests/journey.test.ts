import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, REWARD_POOL, STARTER_DECK, canTemper, heatOf, type Card, type CardId } from '../src/game/cards';
import { FOES, ROUTE, type FoeId } from '../src/game/foes';
import { BLAZE_AT, COOLING, HAND_SIZE, Journey, MAX_HEAT, MAX_HP, MIN_DECK, SCALD, newRun, type Run } from '../src/game/journey';

/** A run at a fresh fight against the given foes, with a chosen hand. */
function fight(foes: FoeId[], hand: CardId[], heat = 0): { run: Run; journey: Journey } {
  const run = newRun(7);
  const journey = new Journey(run);
  const battle = run.battle!;
  battle.foes = foes.map((id) => ({ uid: run.nextUid++, id, hp: FOES[id].hp, maxHp: FOES[id].hp, guard: 0, scorch: 0, step: 0, fury: 0 }));
  battle.hand = hand.map((id) => ({ uid: run.nextUid++, id, tempered: false }));
  battle.heat = heat;
  return { run, journey };
}

const cardIn = (run: Run, id: CardId): Card => run.battle!.hand.find((card) => card.id === id)!;

test('a new run starts at the first fight with the starter deck and a full hand', () => {
  const run = newRun(42);
  assert.equal(run.phase, 'battle');
  assert.equal(run.stop, 0);
  assert.equal(run.hp, MAX_HP);
  assert.deepEqual(run.deck.map((card) => card.id), STARTER_DECK);
  assert.equal(run.battle!.hand.length, HAND_SIZE);
  assert.equal(run.battle!.heat, 0);
  assert.deepEqual(newRun(42), run, 'the same seed gives the same run');
});

test('cards add heat, and a card that would pass the top cannot be played', () => {
  const { run, journey } = fight(['golem'], ['coal', 'hiss', 'douse'], 8);
  const coal = cardIn(run, 'coal');
  assert.equal(journey.playBlock(coal), 'tooHot');
  assert.deepEqual(journey.play(coal.uid), []);
  journey.play(cardIn(run, 'douse').uid);
  assert.equal(run.battle!.heat, 5);
  assert.equal(run.battle!.steam, CARDS.douse.steam);
  assert.equal(journey.playBlock(coal), null);
  journey.play(coal.uid);
  assert.equal(run.battle!.heat, 8);
});

test('attacks get their Blazing bonus only when played at 7 heat or more', () => {
  const cold = fight(['golem'], ['swing'], BLAZE_AT - 1);
  cold.journey.play(cardIn(cold.run, 'swing').uid);
  assert.equal(cold.run.battle!.foes[0].hp, FOES.golem.hp - CARDS.swing.damage!);

  const hot = fight(['golem'], ['swing'], BLAZE_AT);
  assert.equal(hot.journey.cardValue(cardIn(hot.run, 'swing')), CARDS.swing.damage! + CARDS.swing.blaze!);
  hot.journey.play(cardIn(hot.run, 'swing').uid);
  assert.equal(hot.run.battle!.foes[0].hp, FOES.golem.hp - CARDS.swing.damage! - CARDS.swing.blaze!);
});

test('venting turns all heat into Steam once a turn, and Steam soaks up hits', () => {
  const { run, journey } = fight(['golem'], [], 9);
  assert.notDeepEqual(journey.vent(), []);
  assert.equal(run.battle!.heat, 0);
  assert.equal(run.battle!.steam, 9);
  run.battle!.heat = 4;
  assert.deepEqual(journey.vent(), [], 'only once a turn');
  run.battle!.heat = 0;
  journey.endTurn();
  // The golem's first move hits for 24; 9 Steam absorbs part of it.
  assert.equal(run.hp, MAX_HP - (24 - 9));
  assert.equal(run.battle!.steam, 0, 'Steam is gone when the next turn starts');
  assert.equal(run.battle!.vented, false);
});

test('heat that is kept cools by 3 when the next turn starts', () => {
  const { run, journey } = fight(['sprite'], [], 9);
  run.battle!.foes[0].step = 1; // the sprite smothers for 3 and pokes for 5 next
  journey.endTurn();
  assert.equal(run.battle!.heat, Math.min(MAX_HEAT, 9 + 3) - COOLING);
  assert.equal(run.hp, MAX_HP - 5 - (9 + 3 - MAX_HEAT) * SCALD, 'heat pushed past the top scalds');
});

test('the wraith swallows kept heat as Guard', () => {
  const { run, journey } = fight(['wraith'], [], 6);
  journey.endTurn();
  assert.equal(run.battle!.foes[0].guard, 6);
  assert.equal(run.battle!.heat, 0);
});

test('Scorch burns a foe when it moves and fades by one', () => {
  const { run, journey } = fight(['knight'], ['brand']);
  journey.play(cardIn(run, 'brand').uid);
  const knight = run.battle!.foes[0];
  assert.equal(knight.scorch, 4);
  journey.endTurn();
  assert.equal(knight.hp, FOES.knight.hp - CARDS.brand.damage! - 4);
  assert.equal(knight.scorch, 3);
});

test('the Cold Engine grows stronger once, at half HP', () => {
  const { run, journey } = fight(['engine'], ['blast'], 0);
  const engine = run.battle!.foes[0];
  engine.hp = FOES.engine.furyAt! + 5;
  journey.play(cardIn(run, 'blast').uid);
  assert.equal(engine.fury, FOES.engine.fury);
  assert.equal(journey.nextAttack(engine), FOES.engine.moves[0].attack! + FOES.engine.fury!);
});

test('winning a fight offers three different cards, and the route moves on', () => {
  const { run, journey } = fight(['sprite'], ['blast']);
  run.battle!.foes[0].hp = 1;
  const events = journey.play(cardIn(run, 'blast').uid);
  assert(events.some((event) => event.kind === 'victory'));
  assert.equal(run.phase, 'reward');
  assert.equal(new Set(run.reward).size, 3);
  assert(run.reward.every((id) => REWARD_POOL.includes(id)));
  const size = run.deck.length;
  journey.takeReward(run.reward[0]);
  assert.equal(run.deck.length, size + 1);
  assert.equal(run.stop, 1);
  assert.equal(run.phase, 'battle');
});

test('depots mend, temper or strip, and tempering lowers heat by one', () => {
  const run = newRun(3);
  const journey = new Journey(run);
  run.stop = 2;
  journey.enterStop();
  assert.equal(ROUTE[2].kind, 'depot');
  assert.equal(run.phase, 'depot');

  assert(journey.depot('temper'));
  const douse = run.deck.find((card) => card.id === 'douse')!;
  assert.equal(canTemper(douse), false, 'cards that cool cannot be tempered');
  assert.equal(journey.pickDeckCard(douse.uid), false);
  const swing = run.deck.find((card) => card.id === 'swing')!;
  assert(journey.pickDeckCard(swing.uid));
  assert.equal(heatOf(swing), CARDS.swing.heat - 1);
  assert.equal(run.stop, 3);

  run.stop = 5;
  journey.enterStop();
  run.deck = run.deck.slice(0, MIN_DECK);
  assert.equal(journey.depot('strip'), false, 'the deck keeps a minimum size');
  run.hp = 10;
  assert(journey.depot('mend'));
  assert.equal(run.hp, 30);
});

test('a simple player finishes many seeded runs without errors', () => {
  let wins = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const run = newRun(seed * 977);
    const journey = new Journey(run);
    for (let guard = 0; guard < 2000 && run.phase !== 'won' && run.phase !== 'lost'; guard++) {
      if (run.phase === 'battle') {
        const card = run.battle!.hand.find((item) => journey.playBlock(item) === null && item.id !== 'ash');
        if (card) journey.play(card.uid, journey.living()[0].uid);
        else {
          journey.vent();
          journey.endTurn();
        }
      } else if (run.phase === 'reward') journey.takeReward(run.reward[0]);
      else if (run.phase === 'depot') journey.depot('mend');
    }
    assert(run.phase === 'won' || run.phase === 'lost', `seed ${seed} ended`);
    if (run.phase === 'won') wins++;
  }
  assert(wins < 40, 'the route is not a free win');
});
