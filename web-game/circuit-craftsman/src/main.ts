import './style.css';
import { createElement, ArrowLeft, ArrowRight, LayoutGrid, Lightbulb, Lock, RotateCcw, Settings, Undo2, Volume2, VolumeX, X } from 'lucide';
import type { IconNode } from 'lucide';
import { GameAudio } from './audio';
import { startBoard } from './board';
import { stageCover } from './cover';
import { BOARD_SIZES, LEVEL_COUNT, LEVELS, LEVELS_PER_SIZE } from './game/levels';
import { score } from './game/rules';
import { loadProgress, saveProgress, totalStars } from './game/save';
import { GameSession } from './game/session';
import type { Hint } from './game/solver';
import { isLanguage, LANGUAGES, text } from './i18n';
import type { TextKey } from './i18n';

const icon = (node: IconNode, size = 20) => createElement([node[0], { ...node[1], width: size, height: size, 'stroke-width': 2, 'aria-hidden': 'true' }, node[2]]).outerHTML;
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/></svg>';
const stars = (count: number, className = '') => `<span class="stars ${className}">${[1, 2, 3].map((star) => `<i class="${star <= count ? 'earned' : ''}">${STAR}</i>`).join('')}</span>`;

const root = document.getElementById('app')!;
const query = new URLSearchParams(location.search);
const cover = query.has('cover');
// Development playtests start on any level without touching saved progress.
const transient = cover || (import.meta.env.DEV && query.get('playtest') === '1');
let storageWarning = false;
const audio = new GameAudio();
const session = new GameSession(loadProgress(), (progress) => {
  if (!saveProgress(progress) && !storageWarning) {
    storageWarning = true;
    toast(t('storageError'));
  }
}, transient);
const requestedLanguage = query.get('lang');
if (isLanguage(requestedLanguage)) session.setLanguage(requestedLanguage);
if (transient && !cover) session.load(Math.max(0, Math.min(LEVEL_COUNT - 1, Number(query.get('level') || 1) - 1)));
if (cover) stageCover(session);
audio.setMuted(session.progress.muted);

let hintToken = 0;
let hintWorker: Worker | null = null;
let hintTimeout = 0;
let resultTimer = 0;
const t = (key: TextKey, values?: Record<string, string | number>) => text(session.progress.language, key, values);

root.innerHTML = `
  <div class="shell${cover ? ' cover-shot' : ''}">
    <header class="bar">
      <div class="heading"><span class="wordmark" data-i18n="gameTitle"></span><span class="level-label" id="level-label"></span></div>
      <nav class="bar-actions">
        <button class="icon-button" data-action="levels" data-i18n-label="levels">${icon(LayoutGrid)}</button>
        <button class="icon-button" id="sound-button" data-action="sound"></button>
        <button class="icon-button" data-action="settings" data-i18n-label="settings">${icon(Settings)}</button>
      </nav>
    </header>
    <main class="play" id="game-screen">
      <div class="board-host" id="board-host" tabindex="0" role="application"></div>
      <aside class="panel">
        <dl class="stats">
          <div><dt data-i18n="moves"></dt><dd><span id="moves"></span><span id="projected"></span></dd></div>
          <div><dt data-i18n="par"></dt><dd id="par"></dd></div>
          <div><dt data-i18n="bulbs"></dt><dd id="bulbs"></dd></div>
        </dl>
        <p class="goal" id="goal" data-i18n="goal"></p>
        <div class="tools">
          <button class="tool" data-action="undo" id="undo-button">${icon(Undo2, 18)}<span data-i18n="undo"></span></button>
          <button class="tool" data-action="restart" id="restart-button">${icon(RotateCcw, 18)}<span data-i18n="restart"></span></button>
          <button class="tool" data-action="hint" id="hint-button">${icon(Lightbulb, 18)}<span id="hint-label"></span></button>
        </div>
      </aside>
    </main>
    <main class="levels" id="level-screen" hidden></main>
    <div id="overlay-root"></div>
    <div class="toast" id="toast" role="status" hidden></div>
  </div>`;

const find = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
const host = find('#board-host');

function toast(message: string): void {
  const element = root.querySelector<HTMLElement>('#toast');
  if (!element) return;
  element.textContent = message;
  element.hidden = false;
  window.setTimeout(() => { if (element.textContent === message) element.hidden = true; }, 2600);
}

// The board is square and as large as the window allows: beside the panel on
// wide screens, above it on tall ones.
function layout(): void {
  const width = root.clientWidth;
  const height = root.clientHeight;
  let side: number;
  if (cover) side = Math.round(width * 0.86);
  else {
    const wide = width >= height * 1.15;
    root.classList.toggle('wide', wide);
    const bar = 56;
    side = wide
      ? Math.min(width - 280 - 48, height - bar - 32, 760)
      : Math.min(width - 24, height - bar - 196, 640);
  }
  side = Math.max(160, Math.floor(side));
  root.style.setProperty('--board-side', `${side}px`);
  const current = board;
  if (current?.scene.ready && session.screen === 'game') {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    current.game.canvas.style.width = `${side}px`;
    current.game.canvas.style.height = `${side}px`;
    current.game.scale.resize(Math.round(side * ratio), Math.round(side * ratio));
  }
}

let board: ReturnType<typeof startBoard> | undefined;
layout();
board = startBoard(host, session, cover ? { frozenTime: 240 } : {}, {
  ready: () => {
    layout();
    if (cover) requestAnimationFrame(() => requestAnimationFrame(() => { document.documentElement.dataset.coverReady = 'true'; }));
  },
  touch: () => { audio.unlock(); host.focus({ preventScroll: true }); },
});
new ResizeObserver(layout).observe(root);

function translate(): void {
  const language = session.progress.language;
  document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en';
  document.title = t('gameTitle');
  for (const element of root.querySelectorAll<HTMLElement>('[data-i18n]')) element.textContent = t(element.dataset.i18n as TextKey);
  for (const element of root.querySelectorAll<HTMLElement>('[data-i18n-label]')) {
    const label = t(element.dataset.i18nLabel as TextKey);
    element.title = label;
    element.setAttribute('aria-label', label);
  }
}

function updateHud(): void {
  translate();
  const { level, circuit } = session;
  root.classList.toggle('reduced-motion', session.progress.reducedMotion);
  find('#level-label').textContent = `${t('level', { level: level.id })} · ${level.size}×${level.size}`;
  find('#moves').textContent = String(session.moves);
  find('#par').textContent = String(level.reference);
  find('#bulbs').textContent = `${circuit.lit.size}/${level.goals.length}`;
  find('#bulbs').classList.toggle('all-lit', session.phase === 'won');
  find('#projected').innerHTML = stars(score(session.moves, level.reference, session.usedHint), 'small');
  find('#goal').hidden = level.id > 2;
  find<HTMLButtonElement>('#undo-button').disabled = !session.active || session.history.length === 0;
  find<HTMLButtonElement>('#restart-button').disabled = session.moves === 0 && session.phase === 'playing';
  find<HTMLButtonElement>('#hint-button').disabled = !session.active || session.hintBusy;
  find('#hint-label').textContent = t(session.hintBusy ? 'thinking' : 'hint');
  const sound = find<HTMLButtonElement>('#sound-button');
  sound.innerHTML = icon(session.progress.muted ? VolumeX : Volume2);
  sound.title = t(session.progress.muted ? 'unmute' : 'mute');
  sound.setAttribute('aria-label', sound.title);
  host.setAttribute('aria-label', t('boardLabel', { size: level.size, lit: circuit.lit.size, total: level.goals.length }));
}

function renderLevels(): void {
  const total = totalStars(session.progress);
  const groups = BOARD_SIZES.map((size, group) => {
    const cells = LEVELS.slice(group * LEVELS_PER_SIZE, (group + 1) * LEVELS_PER_SIZE).map((level) => {
      const locked = !transient && level.id > session.progress.unlocked;
      const count = session.progress.stars[level.id - 1];
      const status = locked ? t('locked') : t('starCount', { count });
      return `<button class="level-cell${level.id === session.level.id ? ' current' : ''}" data-action="level" data-level="${level.id - 1}" ${locked ? 'disabled' : ''} aria-label="${t('levelLabel', { level: level.id, status })}">
        <b>${level.id}</b>${locked ? icon(Lock, 14) : stars(count, 'small')}</button>`;
    }).join('');
    return `<section class="level-group"><h3>${size} × ${size}</h3><div class="level-grid">${cells}</div></section>`;
  }).join('');
  find('#level-screen').innerHTML = `
    <div class="levels-head">
      <button class="icon-button" data-action="back-game" title="${t('back')}" aria-label="${t('back')}">${icon(ArrowLeft)}</button>
      <h2>${t('levels')}</h2>
      <span class="star-total">${STAR}${t('starTotal', { count: total, total: LEVEL_COUNT * 3 })}</span>
    </div>
    <div class="level-groups">${groups}</div>`;
}

function renderOverlay(): void {
  const overlayRoot = find('#overlay-root');
  const overlay = session.overlay;
  const previous = document.activeElement as HTMLElement | null;
  const keepFocus = previous && overlayRoot.contains(previous) ? previous.dataset.language ?? previous.dataset.setting : undefined;
  if (!overlay) {
    const returning = previous && overlayRoot.contains(previous);
    overlayRoot.innerHTML = '';
    if (returning && session.screen === 'game') host.focus({ preventScroll: true });
    return;
  }
  let content = '';
  let title = '';
  if (overlay === 'result') {
    const last = session.level.id === LEVEL_COUNT;
    title = last ? t('allComplete') : t('complete', { level: session.level.id });
    const best = session.progress.bestMoves[session.levelIndex];
    content = `${stars(session.earned, 'large')}
      <h2>${title}</h2>
      <p>${t('resultLine', { moves: session.moves, par: session.level.reference })}</p>
      ${best !== null && best < session.moves ? `<p class="muted">${t('best')}: ${best}</p>` : ''}
      ${session.usedHint ? `<p class="muted">${t('hintUsed')}</p>` : ''}
      <div class="dialog-actions">
        <button class="button" data-action="retry">${t('replay')}</button>
        <button class="button primary" data-action="${last ? 'levels' : 'next'}">${t(last ? 'allLevels' : 'next')}${last ? '' : icon(ArrowRight, 18)}</button>
      </div>`;
  } else {
    title = t('settings');
    const toggle = (setting: string, label: TextKey, checked: boolean) => `<label class="setting"><span>${t(label)}</span><span class="switch"><input type="checkbox" role="switch" data-setting="${setting}" ${checked ? 'checked' : ''} /><i aria-hidden="true"></i></span></label>`;
    content = `<h2>${title}</h2>
      ${toggle('sound', 'sound', !session.progress.muted)}
      ${toggle('motion', 'motion', session.progress.reducedMotion)}
      <div class="setting"><span>${t('language')}</span><div class="segmented" role="group" aria-label="${t('language')}">${LANGUAGES.map((language) => `<button data-action="language" data-language="${language}" lang="${language === 'zh' ? 'zh-CN' : 'en'}" aria-pressed="${session.progress.language === language}">${language === 'en' ? 'English' : '中文'}</button>`).join('')}</div></div>`;
  }
  overlayRoot.innerHTML = `<div class="backdrop"><section class="dialog dialog-${overlay}" role="dialog" aria-modal="true" aria-label="${title}">
    <button class="icon-button dialog-close" data-action="close" title="${t('close')}" aria-label="${t('close')}">${icon(X, 18)}</button>${content}</section></div>`;
  requestAnimationFrame(() => {
    const kept = keepFocus ? overlayRoot.querySelector<HTMLElement>(`[data-language="${keepFocus}"], [data-setting="${keepFocus}"]`) : null;
    (kept ?? overlayRoot.querySelector<HTMLElement>(overlay === 'result' ? '.primary' : 'button:not(.dialog-close), input'))?.focus({ preventScroll: true });
  });
}

function updateScreens(): void {
  find('#game-screen').hidden = session.screen !== 'game';
  find('#level-screen').hidden = session.screen !== 'levels';
  if (session.screen === 'levels') renderLevels();
  renderOverlay();
  layout();
}

function requestHint(): void {
  if (!session.active || session.hintBusy) return;
  if (!hintWorker) {
    hintWorker = new Worker(new URL('./solver.worker.ts', import.meta.url), { type: 'module' });
    hintWorker.onerror = (event) => {
      console.error('Hint worker failed:', event.message);
      clearTimeout(hintTimeout);
      session.hintBusy = false;
      hintWorker?.terminate();
      hintWorker = null;
      updateHud();
      toast(t('hintError'));
    };
  }
  const revision = session.revision;
  const token = ++hintToken;
  // The answer belongs to this exact board; any turn or restart discards it.
  hintWorker.onmessage = (event: MessageEvent<{ token: number; hint: Hint | null; error?: string }>) => {
    if (event.data.token !== hintToken) return;
    clearTimeout(hintTimeout);
    session.hintBusy = false;
    if (event.data.error) {
      console.error('Cannot compute a hint:', event.data.error);
      toast(t('hintError'));
    } else if (session.applyHint(event.data.hint, revision)) audio.hint();
    updateHud();
  };
  session.hintBusy = true;
  updateHud();
  hintWorker.postMessage({ token, level: session.levelIndex, rotations: [...session.rotations] });
  hintTimeout = window.setTimeout(() => {
    if (token !== hintToken) return;
    hintWorker?.terminate();
    hintWorker = null;
    session.hintBusy = false;
    updateHud();
    toast(t('hintError'));
  }, 8000);
}

root.addEventListener('click', (event) => {
  const target = event.target as Element;
  if (target.matches('.backdrop') && session.overlay === 'settings') {
    session.setOverlay(null);
    return;
  }
  const button = target.closest<HTMLButtonElement>('button[data-action]');
  if (!button || button.disabled) return;
  audio.unlock();
  const action = button.dataset.action;
  if (action !== 'sound') audio.select();
  switch (action) {
    case 'undo': session.undo(); break;
    case 'restart': case 'retry': session.restart(); break;
    case 'hint': requestHint(); break;
    case 'levels': session.openLevels(); break;
    case 'back-game': session.returnToGame(); break;
    case 'next': session.load(session.levelIndex + 1); break;
    case 'level': session.load(Number(button.dataset.level)); break;
    case 'sound': session.setMuted(!session.progress.muted); break;
    case 'settings': session.setOverlay('settings'); break;
    case 'language': if (isLanguage(button.dataset.language)) session.setLanguage(button.dataset.language); break;
    case 'close': if (session.overlay === 'result') session.openLevels(); else session.setOverlay(null); break;
  }
});

root.addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement;
  if (input.dataset.setting === 'sound') session.setMuted(!input.checked);
  if (input.dataset.setting === 'motion') session.setReducedMotion(input.checked);
});

document.addEventListener('keydown', (event) => {
  if (session.overlay && event.key === 'Tab') {
    const focusable = [...find('#overlay-root').querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)')];
    const first = focusable[0], last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  }
  if (event.key === 'Escape') {
    event.preventDefault();
    if (session.overlay === 'result') session.openLevels();
    else if (session.overlay) session.setOverlay(null);
    else if (session.screen === 'levels') session.returnToGame();
    else session.openLevels();
    return;
  }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z' && session.active) {
    event.preventDefault();
    session.undo();
    return;
  }
  if (document.activeElement !== host || !session.active) return;
  const movement: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0] };
  if (event.key in movement) {
    event.preventDefault();
    board?.scene.moveSelection(...movement[event.key]);
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    audio.unlock();
    session.rotate(board!.scene.selected);
  }
});

session.subscribe((change) => {
  audio.setMuted(session.progress.muted);
  if (change.type === 'load' || change.type === 'restart') {
    clearTimeout(resultTimer);
    clearTimeout(hintTimeout);
    hintToken++;
    updateScreens();
  }
  if (change.type === 'rotate' || change.type === 'undo') {
    audio.rotate();
    hintToken++;
    clearTimeout(hintTimeout);
  }
  if (change.newlyLit?.length && change.type !== 'win') audio.light();
  if (change.type === 'win') {
    audio.complete();
    const revision = session.revision;
    resultTimer = window.setTimeout(() => {
      if (revision === session.revision && session.phase === 'won' && session.screen === 'game') session.setOverlay('result');
    }, session.progress.reducedMotion ? 60 : 900);
  }
  if (change.type === 'screen' || change.type === 'settings') updateScreens();
  updateHud();
});
updateHud();
updateScreens();

if (import.meta.env.DEV) {
  (globalThis as any).__OHMYGAME_PLAYTEST__ = {
    snapshot: () => ({
      ready: board?.scene.ready ?? false, language: session.progress.language, screen: session.screen, overlay: session.overlay,
      phase: session.phase, level: session.level.id, size: session.level.size, moves: session.moves, reference: session.level.reference,
      usedHint: session.usedHint, hintBusy: session.hintBusy,
      hint: session.hint ? { cell: session.hint.cell, bulb: session.hint.bulb, turns: session.hint.turns } : null,
      litBulbs: session.circuit.lit.size, totalBulbs: session.level.goals.length, stars: session.earned,
      unlocked: session.progress.unlocked, totalStars: totalStars(session.progress),
      muted: session.progress.muted, reducedMotion: session.progress.reducedMotion,
      horizontalOverflow: document.documentElement.scrollWidth > root.clientWidth,
      cells: board?.scene.snapshotCells() ?? [],
    }),
    reset: () => session.restart(),
  };
}

window.addEventListener('pagehide', () => { hintWorker?.terminate(); });
