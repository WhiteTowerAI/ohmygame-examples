// A fixed moment for the catalog cover (?cover): the Stoker, Blazing, faces
// the Cold Engine at the end of the line. Only the battlefield and the game's
// name show.

import type { CardId } from './game/cards';
import { FOES } from './game/foes';
import { Journey, newRun, type Run } from './game/journey';

export function stageCover(): Run {
  const run = newRun(2026);
  const journey = new Journey(run);
  run.stop = 9;
  run.hp = 41;
  journey.enterStop();
  const battle = run.battle!;
  const make = (id: CardId, tempered = false) => ({ uid: run.nextUid++, id, tempered });
  battle.foes = [
    { uid: run.nextUid++, id: 'engine', hp: 120, maxHp: FOES.engine.hp, guard: 0, scorch: 2, step: 1, fury: 0 },
  ];
  battle.heat = 8;
  battle.steam = 0;
  battle.hand = [make('coal'), make('swing', true), make('lash'), make('hiss'), make('blast')];
  battle.turn = 3;
  return run;
}
