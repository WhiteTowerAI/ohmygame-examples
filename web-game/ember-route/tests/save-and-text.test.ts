import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CARDS, type CardId } from '../src/game/cards';
import { FOES, type FoeId } from '../src/game/foes';
import { newRun } from '../src/game/journey';
import { defaultSave, parseSave } from '../src/game/save';
import { CARD_NAMES, FOE_NAMES, TEXT, cardLines, describeMove, text, type Language } from '../src/i18n';

const LANGUAGES: Language[] = ['en', 'zh'];
const root = fileURLToPath(new URL('../', import.meta.url));

test('a saved run and settings load back, and unreadable saves are ignored', () => {
  const save = defaultSave('en');
  save.run = newRun(11);
  save.best = 4;
  save.wins = 1;
  save.settings.muted = true;
  const loaded = parseSave(JSON.stringify(save), 'en');
  assert.deepEqual(loaded, save);

  assert.equal(parseSave('{"version":1}', 'zh').settings.language, 'zh', 'older versions start fresh');
  assert.equal(parseSave('not json', 'en').run, null);
  const broken = { ...save, run: { ...save.run, phase: 'flying' } };
  assert.equal(parseSave(JSON.stringify(broken), 'en').run, null, 'a run this version cannot read is dropped');
  assert.equal(parseSave(JSON.stringify(broken), 'en').best, 4, 'records survive a dropped run');
  assert.equal(parseSave(JSON.stringify({ ...save, settings: { language: 'fr' } }), 'zh').settings.language, 'zh');
});

test('both languages have every text, name and placeholder', () => {
  assert.deepEqual(Object.keys(TEXT.en).sort(), Object.keys(TEXT.zh).sort());
  for (const language of LANGUAGES) {
    for (const key of Object.keys(TEXT.en) as (keyof typeof TEXT.en)[]) {
      const names = [...TEXT.en[key].matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
      assert.deepEqual([...TEXT[language][key].matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort(), names, `${language}.${key}`);
      assert(TEXT[language][key].trim(), `${language}.${key}`);
    }
    for (const id of Object.keys(CARDS) as CardId[]) {
      assert(CARD_NAMES[language][id], `${language} card ${id}`);
      const lines = cardLines(language, id);
      assert(lines.length > 0 && lines.every((line) => !line.text.includes('{')), `${language} text ${id}`);
    }
    for (const id of Object.keys(FOES) as FoeId[]) {
      assert(FOE_NAMES[language][id], `${language} foe ${id}`);
      for (const move of FOES[id].moves) assert(!describeMove(language, move, 9).includes('{'));
    }
    assert(!text(language, 'foeLabel', { name: 'x', hp: 1, max: 2, intent: 'y' }).includes('{'));
  }
  assert(!Object.values(TEXT.en).some((value) => /[一-鿿]/.test(value)), 'English text has no Chinese');
});

test('every card and foe has artwork', () => {
  for (const id of Object.keys(CARDS)) assert(existsSync(resolve(root, `src/art/card-${id}.webp`)), id);
  for (const id of Object.keys(FOES)) assert(existsSync(resolve(root, `src/art/foe-${id}.webp`)), id);
});

type Index = { boards: { id: string }[]; documents: { id: string }[]; mainDocumentId?: string };
type Board = { id: string; nodes: { id: string; data: { assetId?: string; documentId?: string } }[]; edges: { source: string; target: string }[] };
type Layout = { nodes: Record<string, { x: number; y: number }> };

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
  assert(design.startsWith('# 《余烬之路》游戏设计文档'));
});
