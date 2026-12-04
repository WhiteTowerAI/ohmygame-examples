import './fonts.css';
import './style.css';
import { ART } from './art';
import type { ArtKey } from './art';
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

const sprite = (key: ArtKey, className = '') => `<img class="${className}" src="${ART[key]}" alt="" draggable="false" />`;
const stars = (count: number, className = '') =>
  `<span class="stars ${className}">${[1, 2, 3].map((star) => sprite(star <= count ? 'star' : 'starEmpty', star <= count ? 'earned' : '')).join('')}</span>`;

// Seven-segment digits for the move counter.
const SEGMENTS: Record<string, string> = {
  a: '11,8 15,4 45,4 49,8 45,12 15,12', g: '11,50 15,46 45,46 49,50 45,54 15,54', d: '11,92 15,88 45,88 49,92 45,96 15,96',
  f: '9,10 13,14 13,44 9,48 5,44 5,14', b: '51,10 55,14 55,44 51,48 47,44 47,14',
  e: '9,52 13,56 13,86 9,90 5,86 5,56', c: '51,52 55,56 55,86 51,90 47,86 47,56',
};
const DIGITS = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
const segmentDisplay = (value: number, places = 3) => String(Math.min(value, 10 ** places - 1)).padStart(places, '0').split('').map((digit) =>
  `<svg viewBox="0 0 60 100" aria-hidden="true">${Object.entries(SEGMENTS).map(([name, points]) =>
    `<polygon points="${points}" class="${DIGITS[Number(digit)].includes(name) ? 'on' : ''}"/>`).join('')}</svg>`).join('');

const root = document.getElementById('app')!;
const query = new URLSearchParams(location.search);
const cover = query.has('cover');
// Development playtests open any level without touching saved progress.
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

let onTitle = !transient;
let hintToken = 0;
let hintWorker: Worker | null = null;
let hintTimeout = 0;
let resultTimer = 0;
const t = (key: TextKey, values?: Record<string, string | number>) => text(session.progress.language, key, values);

root.style.setProperty('--bench', `url("${ART.bench}")`);
root.style.setProperty('--tile', `url("${ART.tile}")`);
root.style.setProperty('--plate', `url("${ART.plate}")`);
root.innerHTML = `
  <div class="shell${cover ? ' cover-shot' : ''}">
    ${cover ? `<div class="cover-title">${sprite('bulbOn', 'title-bulb')}<h1 class="wordmark">Circuit<br>Craftsman</h1></div>` : ''}
    <section class="title-screen" id="title-screen">
      ${sprite('bulbOn', 'title-bulb')}
      <h1 class="wordmark" data-i18n="gameTitle"></h1>
      <button class="button green big" data-action="play"><span data-i18n="play"></span></button>
      <span class="title-level" id="title-level"></span>
      <div class="title-actions">
        <button class="round" data-action="levels" data-i18n-label="levels">${sprite('iconLevels')}</button>
        <button class="round sound-button" data-action="sound">${sprite('iconSound')}</button>
        <button class="round" data-action="settings" data-i18n-label="settings">${sprite('iconSettings')}</button>
      </div>
    </section>
    <main class="play" id="game-screen">
      <header class="top">
        <button class="round" data-action="levels" data-i18n-label="levels">${sprite('iconLevels')}</button>
        <div class="plaque level-plaque"><b id="level-number"></b><span id="level-size"></span></div>
        <div class="top-end">
          <button class="round sound-button" data-action="sound">${sprite('iconSound')}</button>
          <button class="round" data-action="settings" data-i18n-label="settings">${sprite('iconSettings')}</button>
        </div>
      </header>
      <div class="board-host" id="board-host" tabindex="0" role="application"></div>
      <aside class="console">
        <div class="plaque meter">
          <span class="engraved" data-i18n="moves"></span>
          <div class="segments" id="moves"></div>
          <div class="par"><span id="projected"></span><span class="engraved"><span data-i18n="par"></span> <b id="par"></b></span></div>
        </div>
        <div class="plaque bulbs">${sprite('bulbOn', 'bulb-icon')}<b id="bulbs"></b></div>
        <p class="goal" id="goal" data-i18n="goal"></p>
        <div class="tools">
          <button class="round big" data-action="undo" id="undo-button" data-i18n-label="undo">${sprite('iconUndo')}</button>
          <button class="round big" data-action="restart" id="restart-button" data-i18n-label="restart">${sprite('iconRestart')}</button>
          <button class="button yellow hint" data-action="hint" id="hint-button">${sprite('iconHint')}<span id="hint-label"></span></button>
        </div>
      </aside>
    </main>
    <main class="levels" id="level-screen" hidden></main>
    <div id="overlay-root"></div>
    <div class="toast plaque" id="toast" role="status" hidden></div>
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

// The board is square and as large as the window allows: beside the console
// on wide screens, between the top bar and the console on tall ones.
function layout(): void {
  const width = root.clientWidth;
  const height = root.clientHeight;
  let side: number;
  if (cover) side = Math.round(height * 1.2);
  else {
    const wide = width >= height * 1.15;
    root.classList.toggle('wide', wide);
    side = wide ? Math.min(width - 330 - 64, height - 96, 820) : Math.min(width - 16, height - 76 - 210, 660);
  }
  side = Math.max(180, Math.floor(side));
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
  root.classList.toggle('zh', language === 'zh');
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
  find('#level-number').textContent = t('level', { level: level.id });
  find('#level-size').textContent = `${level.size}×${level.size}`;
  find('#title-level').textContent = t('level', { level: level.id });
  find('#moves').innerHTML = segmentDisplay(session.moves);
  find('#moves').setAttribute('aria-label', `${t('moves')} ${session.moves}`);
  find('#par').textContent = String(level.reference);
  find('#bulbs').textContent = `${circuit.lit.size}/${level.goals.length}`;
  find('.bulbs').classList.toggle('all-lit', session.phase === 'won');
  find('#projected').innerHTML = stars(score(session.moves, level.reference, session.usedHint), 'small');
  find('#goal').hidden = level.id > 2;
  find<HTMLButtonElement>('#undo-button').disabled = !session.active || session.history.length === 0;
  find<HTMLButtonElement>('#restart-button').disabled = session.moves === 0 && session.phase === 'playing';
  find<HTMLButtonElement>('#hint-button').disabled = !session.active || session.hintBusy;
  find('#hint-label').textContent = t(session.hintBusy ? 'thinking' : 'hint');
  for (const button of root.querySelectorAll<HTMLButtonElement>('.sound-button')) {
    button.classList.toggle('muted', session.progress.muted);
    button.title = t(session.progress.muted ? 'unmute' : 'mute');
    button.setAttribute('aria-label', button.title);
  }
  host.setAttribute('aria-label', t('boardLabel', { size: level.size, lit: circuit.lit.size, total: level.goals.length }));
}

function renderLevels(): void {
  const total = totalStars(session.progress);
  const groups = BOARD_SIZES.map((size, group) => {
    const cells = LEVELS.slice(group * LEVELS_PER_SIZE, (group + 1) * LEVELS_PER_SIZE).map((level) => {
      const locked = !transient && level.id > session.progress.unlocked;
      const count = session.progress.stars[level.id - 1];
      const status = locked ? t('locked') : t('starCount', { count });
      return `<button class="level-cell${locked ? ' locked' : ''}${level.id === session.level.id ? ' current' : ''}" data-action="level" data-level="${level.id - 1}" ${locked ? 'disabled' : ''} aria-label="${t('levelLabel', { level: level.id, status })}">
        ${locked ? sprite('lock', 'lock') : `<b>${level.id}</b>${stars(count, 'tiny')}`}</button>`;
    }).join('');
    return `<section class="level-group"><h3>${size} × ${size}</h3><div class="level-grid">${cells}</div></section>`;
  }).join('');
  find('#level-screen').innerHTML = `
    <div class="panel levels-panel">
      <div class="levels-head">
        <button class="round" data-action="back" title="${t('back')}" aria-label="${t('back')}"><i class="chevron"></i></button>
        <h2>${t('levels')}</h2>
        <span class="star-total">${sprite('star')}<b>${total}</b>/${LEVEL_COUNT * 3}</span>
      </div>
      <div class="level-groups">${groups}</div>
    </div>`;
}

function renderOverlay(): void {
  const overlayRoot = find('#overlay-root');
  const overlay = session.overlay;
  const previous = document.activeElement as HTMLElement | null;
  const keepFocus = previous && overlayRoot.contains(previous) ? previous.dataset.language ?? previous.dataset.setting : undefined;
  if (!overlay) {
    const returning = previous && overlayRoot.contains(previous);
    overlayRoot.innerHTML = '';
    if (returning && session.screen === 'game' && !onTitle) host.focus({ preventScroll: true });
    return;
  }
  let content = '';
  let title = '';
  if (overlay === 'result') {
    const last = session.level.id === LEVEL_COUNT;
    title = last ? t('allComplete') : t('complete', { level: session.level.id });
    const best = session.progress.bestMoves[session.levelIndex];
    content = `${stars(session.earned, 'reward')}
      <h2>${title}</h2>
      <p>${t('resultLine', { moves: session.moves, par: session.level.reference })}</p>
      ${best !== null && best < session.moves ? `<p class="muted">${t('best')}: ${best}</p>` : ''}
      ${session.usedHint ? `<p class="muted">${t('hintUsed')}</p>` : ''}
      <div class="dialog-actions">
        <button class="button cream" data-action="retry">${t('replay')}</button>
        <button class="button green" data-action="${last ? 'levels' : 'next'}">${t(last ? 'allLevels' : 'next')}</button>
      </div>`;
  } else {
    title = t('settings');
    const toggle = (setting: string, label: TextKey, checked: boolean) => `<label class="setting"><span>${t(label)}</span><span class="switch"><input type="checkbox" role="switch" data-setting="${setting}" ${checked ? 'checked' : ''} /><i aria-hidden="true"></i></span></label>`;
    content = `<h2>${title}</h2>
      ${toggle('sound', 'sound', !session.progress.muted)}
      ${toggle('motion', 'motion', session.progress.reducedMotion)}
      <div class="setting"><span>${t('language')}</span><div class="choice" role="group" aria-label="${t('language')}">${LANGUAGES.map((language) => `<button data-action="language" data-language="${language}" lang="${language === 'zh' ? 'zh-CN' : 'en'}" aria-pressed="${session.progress.language === language}">${language === 'en' ? 'English' : '中文'}</button>`).join('')}</div></div>`;
  }
  overlayRoot.innerHTML = `<div class="backdrop"><section class="panel dialog dialog-${overlay}" role="dialog" aria-modal="true" aria-label="${title}">
    <button class="close" data-action="close" title="${t('close')}" aria-label="${t('close')}"></button>${content}</section></div>`;
  requestAnimationFrame(() => {
    const kept = keepFocus ? overlayRoot.querySelector<HTMLElement>(`[data-language="${keepFocus}"], [data-setting="${keepFocus}"]`) : null;
    (kept ?? overlayRoot.querySelector<HTMLElement>(overlay === 'result' ? '.green' : 'input'))?.focus({ preventScroll: true });
  });
}

function updateScreens(): void {
  find('#title-screen').hidden = !onTitle || session.screen !== 'game';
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

function leaveTitle(): void {
  onTitle = false;
  updateScreens();
  host.focus({ preventScroll: true });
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
    case 'play': leaveTitle(); break;
    case 'undo': session.undo(); break;
    case 'restart': case 'retry': session.restart(); break;
    case 'hint': requestHint(); break;
    case 'levels': session.openLevels(); break;
    case 'back': session.returnToGame(); break;
    case 'next': session.load(session.levelIndex + 1); break;
    case 'level': onTitle = false; session.load(Number(button.dataset.level)); break;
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
    else if (!onTitle) session.openLevels();
    return;
  }
  if (onTitle && session.screen === 'game' && !session.overlay && (event.key === 'Enter' || event.key === ' ') && !(event.target as Element).closest('button')) {
    event.preventDefault();
    leaveTitle();
    return;
  }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z' && session.active && !onTitle) {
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
    }, session.progress.reducedMotion ? 60 : 1100);
  }
  if (change.type === 'screen' || change.type === 'settings') updateScreens();
  updateHud();
});
updateHud();
updateScreens();

if (import.meta.env.DEV) {
  (globalThis as any).__OHMYGAME_PLAYTEST__ = {
    snapshot: () => ({
      ready: board?.scene.ready ?? false, title: onTitle, language: session.progress.language, screen: session.screen, overlay: session.overlay,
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
