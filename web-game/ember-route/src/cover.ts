// A fixed mid-run fight for the catalog cover (?cover): two foes on the
// platform, a Blazing furnace and a full hand.

import type { CardId } from './game/cards';
import { Journey, newRun, type Run } from './game/journey';

export function stageCover(): Run {
  const run = newRun(2026);
  const journey = new Journey(run);
  run.stop = 6;
  run.hp = 41;
  journey.enterStop();
  const battle = run.battle!;
  const make = (id: CardId, tempered = false) => ({ uid: run.nextUid++, id, tempered });
  battle.foes = [
    { uid: run.nextUid++, id: 'knight', hp: 31, maxHp: 46, guard: 0, scorch: 2, step: 1, fury: 0 },
    { uid: run.nextUid++, id: 'sprite', hp: 20, maxHp: 20, guard: 0, scorch: 0, step: 0, fury: 0 },
  ];
  battle.heat = 7;
  battle.steam = 0;
  battle.hand = [make('coal'), make('swing', true), make('lash'), make('hiss'), make('blast')];
  battle.turn = 3;
  return run;
}
