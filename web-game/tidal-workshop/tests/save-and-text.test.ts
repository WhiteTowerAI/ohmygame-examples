import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEBRIS_KINDS, UPGRADE_IDS } from '../src/game/rules';
import { defaultSave, parseSave } from '../src/game/save';
import { newSeason } from '../src/game/season';
import { DEBRIS_NAMES, TEXT, UPGRADE_HINT, UPGRADE_TEXT } from '../src/i18n';

const root = fileURLToPath(new URL('../', import.meta.url));

test('a saved season and settings load back, and unreadable saves are ignored', () => {
  const save = defaultSave('en');
  save.season = newSeason(7);
  save.season.coins = 120;
  save.season.levels.hook = 2;
  save.best = 900;
  save.wins = 1;
  save.settings.motion = false;
  assert.deepEqual(parseSave(JSON.stringify(save), 'en'), save);

  assert.equal(parseSave('{"version":1}', 'zh').settings.language, 'zh', 'older versions start fresh');
  assert.equal(parseSave('not json', 'en').season, null);
  const broken = { ...save, season: { ...save.season, levels: { ...save.season.levels, hook: 9 } } };
  assert.equal(parseSave(JSON.stringify(broken), 'en').season, null, 'a season this version cannot read is dropped');
  assert.equal(parseSave(JSON.stringify(broken), 'en').best, 900, 'records survive a dropped season');
});

test('both languages cover every line', () => {
  assert.deepEqual(Object.keys(TEXT.zh).sort(), Object.keys(TEXT.en).sort());
  for (const language of ['en', 'zh'] as const) {
    for (const id of UPGRADE_IDS) assert.ok(UPGRADE_TEXT[language][id].name && UPGRADE_HINT[language][id]);
    for (const kind of DEBRIS_KINDS) assert.ok(DEBRIS_NAMES[language][kind]);
  }
});

test('every image the game loads is bundled', () => {
  const names = ['sea', 'workshop', 'sign', 'porthole', 'tug', 'pier', 'ferry',
    'rock-0', 'rock-1', 'rock-2', 'rock-3', 'sand-0', 'sand-1', 'sand-2',
    ...DEBRIS_KINDS.map((kind) => `debris-${kind}`),
    ...['coin', 'wave', 'hook', 'propeller', 'wheel', 'buoy', 'star', 'gear'].map((name) => `icon-${name}`)];
  for (const name of names) assert.ok(existsSync(`${root}src/art/${name}.webp`), name);
});

interface Index { boards: { id: string }[]; documents: { id: string }[]; mainDocumentId: string }
interface Board { nodes: { id: string; data: { assetId?: string; documentId?: string } }[]; edges: { source: string; target: string }[] }
interface Layout { nodes: Record<string, unknown> }

test('Canvas references resolve and the design document is current', () => {
  const read = <T>(path: string): T => JSON.parse(readFileSync(resolve(root, path), 'utf8'));
  const index = read<Index>('canvas/index.json');
  const assets = read<{ assets: Record<string, { path: string }> }>('canvas/assets.json').assets;
  for (const asset of Object.values(assets)) assert(existsSync(resolve(root, asset.path)), asset.path);
  const documents = new Set(index.documents.map((document) => document.id));
  assert(index.mainDocumentId && documents.has(index.mainDocumentId));
  for (const id of documents) assert(existsSync(resolve(root, `canvas/documents/${id}.md`)), id);
  const used = new Set<string>();
  for (const entry of index.boards) {
    const board = read<Board>(`canvas/boards/${entry.id}.json`);
    const layout = read<Layout>(`canvas/editor/${entry.id}.json`);
    const ids = new Set(board.nodes.map((node) => node.id));
    for (const node of board.nodes) {
      if (node.data.assetId) {
        assert(assets[node.data.assetId], node.data.assetId);
        used.add(node.data.assetId);
      }
      if (node.data.documentId) assert(documents.has(node.data.documentId), node.data.documentId);
      assert(layout.nodes[node.id], `position for ${node.id}`);
    }
    for (const edge of board.edges) assert(ids.has(edge.source) && ids.has(edge.target));
    for (const id of Object.keys(layout.nodes)) assert(ids.has(id), `stale layout node ${id}`);
  }
  assert.deepEqual([...used].sort(), Object.keys(assets).sort(), 'no unused Canvas assets');
  assert.deepEqual(read<unknown[]>('canvas/jobs.json'), []);
  const design = readFileSync(resolve(root, `canvas/documents/${index.mainDocumentId}.md`), 'utf8');
  assert(design.startsWith('# 《潮汐工坊》游戏设计文档'));
});
