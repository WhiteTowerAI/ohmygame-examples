import test from 'node:test';
import assert from 'node:assert/strict';
import { TEXT, LANGUAGES, text } from '../src/i18n';
import { GameSession } from '../src/game/session';
import { defaultProgress, parseProgress } from '../src/game/save';

test('both languages have every key, and placeholders are filled', () => {
  assert.deepEqual(Object.keys(TEXT.en).sort(), Object.keys(TEXT.zh).sort());
  for (const language of LANGUAGES) {
    assert(Object.values(TEXT[language]).every((value) => value.trim().length > 0));
    for (const key of Object.keys(TEXT.en) as (keyof typeof TEXT.en)[]) {
      const names = [...TEXT.en[key].matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
      assert.deepEqual([...TEXT[language][key].matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort(), names, `${language}.${key}`);
    }
    assert(!text(language, 'boardLabel', { size: 7, lit: 2, total: 5 }).includes('{'));
  }
  assert(!Object.values(TEXT.en).some((value) => /[一-鿿]/.test(value)));
});

test('invalid saved languages fall back without resetting progress', () => {
  for (const language of [undefined, 'fr', null, {}, 1]) {
    const saved = parseProgress(JSON.stringify({ version: 2, unlocked: 7, stars: [3, 2, 1], muted: true, lastLevel: 5, language }), 'zh');
    assert.equal(saved.language, 'zh');
    assert.equal(saved.unlocked, 7);
    assert.equal(saved.lastLevel, 5);
    assert.deepEqual(saved.stars.slice(0, 3), [3, 2, 1]);
    assert.equal(saved.muted, true);
  }
  for (const language of LANGUAGES) assert.equal(parseProgress(JSON.stringify({ version: 2, language })).language, language);
});

test('changing language keeps the live puzzle and is saved', () => {
  let saved = '';
  const session = new GameSession(defaultProgress(), (progress) => { saved = JSON.stringify(progress); });
  const cell = session.level.tiles.findIndex((tile) => tile.kind === 'straight' || tile.kind === 'elbow' || tile.kind === 'tee');
  session.rotate(cell);
  const before = { rotations: [...session.rotations], moves: session.moves, history: [...session.history] };
  session.setOverlay('settings');
  const events: string[] = [];
  session.subscribe((event) => events.push(event.type));
  session.setLanguage('zh');
  assert.equal(session.overlay, 'settings');
  assert.equal(parseProgress(saved).language, 'zh');
  assert.deepEqual({ rotations: session.rotations, moves: session.moves, history: session.history }, before);
  session.setLanguage('zh');
  assert.deepEqual(events, ['settings']);
});
