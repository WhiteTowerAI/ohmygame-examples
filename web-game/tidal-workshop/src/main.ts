import './fonts.css';
import './style.css';
import { ART, ICONS, UPGRADE_ICONS, debrisArt } from './art';
import { GameAudio } from './audio';
import { FOCUS, stageCover } from './cover';
import { FERRY_FROM_TIDE, MAX_LEVEL, QUOTAS, TIDES, UPGRADES, UPGRADE_IDS, type UpgradeId } from './game/rules';
import { loadSave, writeSave, type Save } from './game/save';
import { buy, finishTide, newSeason, startTide, upgradeCost, type Season } from './game/season';
import { Tide, type TideEvent } from './game/tide';
import { DEBRIS_NAMES, UPGRADE_HINT, UPGRADE_TEXT, defaultLanguage, isLanguage, text, type Language } from './i18n';
import { Stage, type StageView } from './stage';

type Screen = 'title' | 'sailing' | 'result' | 'workshop' | 'end' | 'cover';

const save: Save = loadSave(defaultLanguage());
const audio = new GameAudio();
audio.muted = save.settings.muted;
const params = new URLSearchParams(location.search);
const coverMode = params.has('cover');
// `?lang=` wins for this visit without changing the saved choice.
const forcedLanguage = params.get('lang');
if (isLanguage(forcedLanguage)) save.settings.language = forcedLanguage;

let screen: Screen = 'title';
let season: Season | null = save.season;
let tide: Tide | null = null;
let paused = false;
let intro = 0;
/** True while the tide's intro banner shows, before the clock starts. */
let waiting = false;
let saveWarned = false;
let lastTick = -1;
let newBest = false;

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <div class="stage" data-stage></div>
  <div class="hud" data-hud hidden>
    <div class="gauge" data-gauge>
      <div class="gauge-water" data-water></div>
      <img class="gauge-rim" src="${ART.porthole}" alt="" />
      <span class="gauge-time" data-time></span>
    </div>
    <div class="tide-label plaque" data-tide-label></div>
    <div class="quota plaque" data-quota>
      <img src="${ICONS.star}" alt="" />
      <div class="quota-body">
        <span class="quota-count" data-quota-count></span>
        <span class="bar"><span class="bar-fill" data-quota-fill></span></span>
      </div>
    </div>
    <div class="hud-right">
      <div class="coins plaque"><img src="${ICONS.coin}" alt="" /><span data-coins></span></div>
      <button class="round" data-action="pause" aria-label=""><span class="pause-mark"></span></button>
    </div>
  </div>
  <div class="towbar plaque" data-towbar hidden></div>
  <div class="banner" data-banner hidden></div>
  <div class="screen" data-screen></div>
  <div class="dialog-layer" data-dialog hidden></div>
  <div class="toast" data-toast hidden></div>
`;

const $ = <T extends HTMLElement>(selector: string) => app.querySelector<T>(selector)!;
const stageElement = $('[data-stage]');
const hud = $('[data-hud]');
const towbar = $('[data-towbar]');
const banner = $('[data-banner]');
const screenElement = $('[data-screen]');
const dialogLayer = $('[data-dialog]');
const toastElement = $('[data-toast]');

const t = (key: Parameters<typeof text>[1], values?: Record<string, string | number>) => text(save.settings.language, key, values);
const language = (): Language => save.settings.language;
const escape = (value: string) => value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

// ----- Stage -----

function narrow(): boolean {
  return window.innerWidth < 760;
}

function stageView(): StageView {
  const sailing = screen === 'sailing' || screen === 'result';
  const small = narrow();
  return {
    width: window.innerWidth,
    height: window.innerHeight,
    top: sailing ? (small ? 76 : 84) : 0,
    bottom: sailing ? (small ? 64 : 60) : 0,
  };
}

let stageReady = false;
const stage = new Stage(stageElement, stageView(), {
  motion: save.settings.motion,
  onReady: () => {
    stageReady = true;
    if (coverMode) void showCover();
    else showTitle();
  },
  onEvents: (events) => handleEvents(events),
  onFrame: (current) => {
    if (current === tide && screen === 'sailing') updateHud();
    if (screen === 'title' && current.done) startDemo();
  },
});

window.addEventListener('resize', () => stage.resize(stageView()));

function startDemo(): void {
  const demo = new Tide(1, { engine: 1, rudder: 1, hook: 2, hull: 1 }, (Math.random() * 1e9) >>> 0);
  stage.scene.autopilot = true;
  stage.scene.running = true;
  stage.scene.setTide(demo);
}

// ----- Saving -----

function persist(): void {
  save.season = season;
  if (!writeSave(save) && !saveWarned) {
    saveWarned = true;
    toast(t('saveFailed'));
  }
}

// ----- Screens -----

function setScreen(next: Screen, html = ''): void {
  screen = next;
  screenElement.className = `screen screen-${next}`;
  screenElement.innerHTML = html;
  const sailing = next === 'sailing' || next === 'result';
  hud.hidden = !sailing;
  towbar.hidden = !sailing;
  stage.resize(stageView());
}

function showTitle(): void {
  closeDialog();
  banner.hidden = true;
  stage.releaseInput();
  const canContinue = !!season && season.phase === 'harbor';
  setScreen('title', `
    <div class="title-block">
      <div class="logo-sign">
        <img src="${ART.sign}" alt="" />
        <h1>${t('gameTitle')}</h1>
      </div>
      <p class="tagline">${t('tagline')}</p>
      <div class="title-actions">
        ${canContinue ? `<button class="button primary" data-action="continue">${t('continueSeason')}<small>${t('tideShort', { tide: season!.tide + 1 })}</small></button>` : ''}
        <button class="button ${canContinue ? 'secondary' : 'primary'}" data-action="new">${t('newSeason')}</button>
      </div>
      ${save.best ? `<p class="records">${t('best', { score: save.best })} · ${t('wins', { wins: save.wins })}</p>` : ''}
    </div>
    <div class="corner-buttons">
      <button class="round" data-action="help" aria-label="${t('howToPlay')}">?</button>
      <button class="round" data-action="settings" aria-label="${t('settings')}"><img src="${ICONS.gear}" alt="" /></button>
    </div>
  `);
  if (!stage.scene.autopilot || !stage.scene.tide || stage.scene.tide.done) startDemo();
}

function beginSeason(): void {
  season = newSeason((Math.random() * 1e9) >>> 0);
  newBest = false;
  persist();
  sail();
}

function sail(): void {
  if (!season) return;
  closeDialog();
  tide = startTide(season);
  paused = false;
  lastTick = -1;
  stage.scene.autopilot = false;
  stage.scene.running = false;
  stage.releaseInput();
  stage.scene.setTide(tide);
  setScreen('sailing');
  renderTowbar(true);
  updateHud(true);
  // A short intro: which tide, what to deliver, then go.
  const notes = [t('deliver', { quota: tide.quota })];
  if (season.tide === FERRY_FROM_TIDE) notes.push(t('ferriesToday'));
  if (season.tide === 2) notes.push(t('treasureToday'));
  showBanner(`<strong>${t('tide', { tide: season.tide + 1, total: TIDES })}</strong>${notes.map((note) => `<span>${note}</span>`).join('')}`, 'intro');
  audio.unlock();
  audio.bell();
  window.clearTimeout(intro);
  waiting = true;
  intro = window.setTimeout(() => {
    if (screen !== 'sailing' || !tide) return;
    waiting = false;
    showBanner(`<strong>${t('go')}</strong>`, 'go', 700);
    audio.horn(true);
    if (!paused) stage.scene.running = true;
  }, 2000);
}

function endTide(): void {
  if (!season || !tide) return;
  stage.scene.running = false;
  stage.releaseInput();
  const result = finishTide(season, tide);
  if (season.phase !== 'harbor') {
    if (season.total > save.best) {
      newBest = save.best > 0;
      save.best = season.total;
    }
    if (season.phase === 'won') save.wins++;
  }
  persist();
  const row = (label: string, value: string, extra = '') => `<div class="row ${extra}"><span>${label}</span><strong>${value}</strong></div>`;
  setScreen('result', `
    <div class="panel result-panel">
      <h2 class="panel-title">${t('lowTide')}</h2>
      <div class="result-stamp ${result.met ? 'met' : 'missed'}">${result.met ? t('quotaMet') : t('quotaMissed')}</div>
      ${row(t('delivered'), `<img src="${ICONS.coin}" alt="" />${result.delivered} / ${result.quota}`, result.met ? 'good' : 'bad')}
      ${row(t('bestChain'), t('items', { count: result.bestChain }))}
      ${result.lost ? row(t('lostAtSea'), t('items', { count: result.lost }), 'bad') : ''}
      <button class="button primary" data-action="${season.phase === 'harbor' ? 'workshop' : 'end'}">${season.phase === 'harbor' ? t('toWorkshop') : t('seeResults')}</button>
    </div>
  `);
  if (result.met) audio.fanfare(); else audio.defeat();
  focusFirstButton();
}

function showWorkshop(): void {
  if (!season) return;
  closeDialog();
  banner.hidden = true;
  stage.scene.running = false;
  const next = season.tide;
  const cards = UPGRADE_IDS.map((id) => upgradeCard(id)).join('');
  const notes = [t('deliver', { quota: QUOTAS[next] })];
  if (next === FERRY_FROM_TIDE) notes.push(t('ferriesToday'));
  setScreen('workshop', `
    <div class="workshop-bg" style="background-image:url('${ART.workshop}')"></div>
    <div class="workshop">
      <header class="workshop-head">
        <div class="sign-title"><img src="${ART.sign}" alt="" /><h2>${t('workshop')}</h2></div>
        <div class="coins plaque big"><img src="${ICONS.coin}" alt="" /><span>${season.coins}</span></div>
      </header>
      <div class="upgrades">${cards}</div>
      <footer class="next-tide panel">
        <div class="next-info">
          <img src="${ICONS.wave}" alt="" />
          <div><strong>${t('nextTide', { tide: next + 1 })}</strong>${notes.map((note) => `<span>${note}</span>`).join('')}</div>
        </div>
        <button class="button primary" data-action="sail">${t('setSail')}</button>
      </footer>
    </div>
    <div class="corner-buttons">
      <button class="round" data-action="help" aria-label="${t('howToPlay')}">?</button>
      <button class="round" data-action="settings" aria-label="${t('settings')}"><img src="${ICONS.gear}" alt="" /></button>
    </div>
  `);
}

function upgradeCard(id: UpgradeId): string {
  const level = season!.levels[id];
  const cost = upgradeCost(season!, id);
  const names = UPGRADE_TEXT[language()][id];
  // Turning shows as a score where the starting rudder is 100.
  const value = (index: number) => id === 'rudder'
    ? Math.round((UPGRADES.rudder.values[index] / UPGRADES.rudder.values[0]) * 100)
    : UPGRADES[id].values[index];
  const pips = Array.from({ length: MAX_LEVEL }, (_, index) => `<i class="${index < level ? 'on' : ''}"></i>`).join('');
  const affordable = cost !== null && season!.coins >= cost;
  return `
    <article class="upgrade">
      <div class="upgrade-icon"><img src="${UPGRADE_ICONS[id]}" alt="" /></div>
      <h3>${names.name}</h3>
      <div class="pips" aria-label="${t('level', { level })}">${pips}</div>
      <p class="effect">${names.stat} ${value(level)}${cost !== null ? ` → <b>${value(level + 1)}</b>` : ''}</p>
      <p class="hint">${UPGRADE_HINT[language()][id]}</p>
      ${cost === null
        ? `<span class="maxed">${t('maxed')}</span>`
        : `<button class="button buy ${affordable ? 'primary' : 'locked'}" data-action="buy" data-id="${id}" ${affordable ? '' : 'disabled'}><img src="${ICONS.coin}" alt="" />${cost}</button>`}
    </article>
  `;
}

function showEnd(): void {
  if (!season) return;
  const won = season.phase === 'won';
  setScreen('end', `
    <div class="panel end-panel">
      <h2 class="panel-title">${won ? t('seasonWon') : t('seasonLost')}</h2>
      <p>${won ? t('wonLine') : t('lostLine', { tide: (season.last?.tide ?? season.tide) + 1 })}</p>
      <div class="score"><span>${t('score')}</span><strong><img src="${ICONS.coin}" alt="" />${season.total}</strong>${newBest ? `<em>${t('newBest')}</em>` : ''}</div>
      <div class="end-actions">
        <button class="button primary" data-action="new">${t('playAgain')}</button>
        <button class="button secondary" data-action="title">${t('toTitle')}</button>
      </div>
    </div>
  `);
  season = null;
  persist();
  if (won) audio.fanfare();
  focusFirstButton();
}

function focusFirstButton(): void {
  requestAnimationFrame(() => screenElement.querySelector<HTMLButtonElement>('.button.primary')?.focus({ preventScroll: true }));
}

// ----- HUD -----

let hudCache = '';

function updateHud(force = false): void {
  if (!tide || !season) return;
  const seconds = Math.ceil(tide.remaining);
  const coins = season.coins + tide.delivered;
  const key = `${seconds}|${tide.delivered}|${coins}|${Math.round(tide.level * 200)}|${language()}`;
  if (key !== hudCache || force) {
    hudCache = key;
    $('[data-time]').textContent = String(seconds);
    $('[data-water]').style.setProperty('--level', String(tide.level));
    $('[data-gauge]').classList.toggle('late', seconds <= 10);
    $('[data-tide-label]').textContent = t('tide', { tide: season.tide + 1, total: TIDES });
    $('[data-quota-count]').innerHTML = `${tide.delivered}<small> / ${tide.quota}</small>`;
    $('[data-quota-fill]').style.width = `${Math.min(100, (tide.delivered / tide.quota) * 100)}%`;
    $('[data-quota]').classList.toggle('met', tide.quotaMet);
    $('[data-coins]').textContent = String(coins);
    $('[data-action="pause"]').setAttribute('aria-label', t('paused'));
  }
  renderTowbar(force);
  if (seconds <= 10 && seconds !== lastTick && stage.scene.running) {
    if (lastTick === -1 || lastTick > 10) showBanner(`<strong>${t('lastSeconds')}</strong>`, 'warn', 1300);
    lastTick = seconds;
    audio.tick(seconds <= 3);
  }
}

let towCache = '';

function renderTowbar(force = false): void {
  if (!tide) return;
  const key = `${tide.tow.map((item) => item.kind).join(',')}|${tide.stats.capacity}|${tide.boat.bumpers}/${tide.stats.bumpers}|${language()}`;
  if (key === towCache && !force) return;
  towCache = key;
  const slots = Array.from({ length: tide.stats.capacity }, (_, index) => {
    const item = tide!.tow[index];
    return item
      ? `<span class="slot full" title="${escape(DEBRIS_NAMES[language()][item.kind])}"><img src="${debrisArt(item.kind)}" alt="" /></span>`
      : '<span class="slot"></span>';
  }).join('');
  const bumpers = tide.stats.bumpers
    ? `<span class="bumpers">${Array.from({ length: tide.stats.bumpers }, (_, index) => `<img class="${index < tide!.boat.bumpers ? '' : 'spent'}" src="${ICONS.buoy}" alt="" />`).join('')}</span>`
    : '';
  const full = tide.tow.length >= tide.stats.capacity;
  towbar.classList.toggle('full', full);
  towbar.innerHTML = `<img class="tow-icon" src="${ICONS.hook}" alt="${t('towLine')}" /><span class="slots">${slots}</span>${bumpers}`;
}

// ----- Events from the bay -----

function handleEvents(events: TideEvent[]): void {
  const scene = stage.scene;
  const demo = screen === 'title';
  for (const event of events) {
    switch (event.kind) {
      case 'pickup':
        if (!demo) audio.pickup();
        break;
      case 'deliver':
        scene.float(250, 430, `+${event.value}`, { color: '#ffe27a', size: 30, rise: 60 });
        if (event.count > 1) scene.float(250, 500, t('chain', { multiplier: event.multiplier.toFixed(1) }), { color: '#ffffff', size: 20, rise: 50 });
        if (!demo) audio.deliver(event.count);
        break;
      case 'quota':
        if (!demo) {
          showBanner(`<strong>${t('quotaMet')}</strong>`, 'good', 1400);
          audio.fanfare();
        }
        break;
      case 'bump':
        if (!demo) {
          scene.float(event.x, event.y - 40, t('bumped'), { color: '#ffb3a6' });
          audio.bump();
        }
        break;
      case 'bumper':
        if (!demo) {
          scene.float(event.x, event.y - 40, t('saved'), { color: '#ffffff', size: 18 });
          audio.bumper();
        }
        break;
      case 'snap':
        if (!demo) {
          scene.float(event.x, event.y, t('snapped'), { color: '#ffb3a6' });
          audio.snap();
        }
        break;
      case 'full':
        if (!demo) toast(t('lineFull'));
        break;
      case 'ferryWarn':
        if (!demo) {
          showBanner(`<strong>${t('ferryComing')}</strong>`, 'warn', 1200);
          audio.horn();
        }
        break;
      case 'sandbar':
        if (!demo) audio.sandbar();
        break;
      case 'treasure':
        if (!demo) {
          scene.float(event.x, event.y - 30, t('treasure'), { color: '#ffe27a', size: 18 });
          audio.treasure();
        }
        break;
      case 'lowTide':
        if (!demo) {
          audio.bell();
          window.setTimeout(endTide, 700);
        }
        break;
      default:
        break;
    }
  }
}

// ----- Banner, toast, dialogs -----

let bannerTimer = 0;
function showBanner(html: string, tone: string, duration = 0): void {
  window.clearTimeout(bannerTimer);
  banner.className = `banner ${tone}`;
  banner.innerHTML = html;
  banner.hidden = false;
  banner.style.animation = 'none';
  void banner.offsetWidth;
  banner.style.animation = '';
  if (duration) bannerTimer = window.setTimeout(() => { banner.hidden = true; }, duration);
}

let toastTimer = 0;
function toast(message: string): void {
  window.clearTimeout(toastTimer);
  toastElement.textContent = message;
  toastElement.hidden = false;
  toastTimer = window.setTimeout(() => { toastElement.hidden = true; }, 2200);
}

function openDialog(html: string, kind = ''): void {
  dialogLayer.innerHTML = `<div class="dialog panel ${kind}" role="dialog" aria-modal="true">${html}</div>`;
  dialogLayer.hidden = false;
  requestAnimationFrame(() => dialogLayer.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true }));
}

function closeDialog(): void {
  dialogLayer.hidden = true;
  dialogLayer.innerHTML = '';
}

function settingsRows(): string {
  const toggle = (action: string, label: string, on: boolean) => `
    <div class="setting"><span>${label}</span>
      <button class="switch ${on ? 'on' : ''}" data-action="${action}" aria-pressed="${on}">${on ? t('on') : t('off')}</button></div>`;
  return `
    ${toggle('toggle-sound', t('sound'), !save.settings.muted)}
    ${toggle('toggle-motion', t('motion'), save.settings.motion)}
    <div class="setting"><span>${t('language')}</span>
      <div class="segmented">
        <button class="${language() === 'en' ? 'on' : ''}" data-action="language" data-value="en">English</button>
        <button class="${language() === 'zh' ? 'on' : ''}" data-action="language" data-value="zh">中文</button>
      </div>
    </div>`;
}

function openSettings(): void {
  openDialog(`<h2 class="panel-title">${t('settings')}</h2>${settingsRows()}
    <button class="button primary" data-action="close">${t('close')}</button>`, 'settings');
}

function openHelp(): void {
  const rules = (['rule1', 'rule2', 'rule3', 'rule4', 'rule5'] as const).map((key, index) => `<li><b>${index + 1}</b><span>${t(key)}</span></li>`).join('');
  openDialog(`<h2 class="panel-title">${t('howToPlay')}</h2><ol class="rules">${rules}</ol>
    <button class="button primary" data-action="close">${t('close')}</button>`, 'help');
}

function pause(): void {
  if (screen !== 'sailing' || paused) return;
  paused = true;
  stage.scene.running = false;
  stage.releaseInput();
  openDialog(`<h2 class="panel-title">${t('paused')}</h2>${settingsRows()}
    <div class="dialog-actions">
      <button class="button primary" data-action="resume">${t('resume')}</button>
      <button class="button secondary" data-action="help">${t('howToPlay')}</button>
      <button class="button ghost" data-action="title">${t('toTitle')}</button>
    </div>`, 'pause');
}

function resume(): void {
  if (!paused) return;
  paused = false;
  closeDialog();
  if (screen === 'sailing' && !waiting) stage.scene.running = true;
}

function refreshDialog(): void {
  const kind = dialogLayer.querySelector('.dialog')?.classList;
  if (!kind) return;
  if (kind.contains('pause')) {
    paused = false;
    pause();
  } else if (kind.contains('settings')) openSettings();
}

function rerender(): void {
  document.documentElement.lang = language() === 'zh' ? 'zh-CN' : 'en';
  document.title = t('gameTitle');
  if (screen === 'title') showTitle();
  else if (screen === 'workshop') showWorkshop();
  else if (screen === 'sailing') updateHud(true);
}

// ----- Input -----

app.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLElement>('[data-action]');
  if (!button || (button as HTMLButtonElement).disabled) return;
  audio.unlock();
  const action = button.dataset.action;
  switch (action) {
    case 'new':
      if (season && season.phase === 'harbor' && screen === 'title') {
        openDialog(`<p class="confirm-text">${t('startOver')}</p><div class="dialog-actions">
          <button class="button secondary" data-action="close">${t('cancel')}</button>
          <button class="button primary" data-action="confirm-new">${t('confirm')}</button></div>`, 'confirm');
      } else beginSeason();
      break;
    case 'confirm-new':
      beginSeason();
      break;
    case 'continue':
      if (season && season.tide > 0) showWorkshop();
      else sail();
      break;
    case 'workshop':
      showWorkshop();
      break;
    case 'end':
      showEnd();
      break;
    case 'sail':
      audio.select();
      sail();
      break;
    case 'buy': {
      const id = button.dataset.id as UpgradeId;
      if (season && buy(season, id)) {
        audio.buy();
        persist();
        showWorkshop();
      }
      break;
    }
    case 'pause':
      pause();
      break;
    case 'resume':
      resume();
      break;
    case 'title':
      closeDialog();
      paused = false;
      tide = null;
      showTitle();
      break;
    case 'help':
      openHelp();
      break;
    case 'settings':
      openSettings();
      break;
    case 'close':
      if (paused) {
        paused = false;
        pause();
      } else closeDialog();
      break;
    case 'toggle-sound':
      save.settings.muted = !save.settings.muted;
      audio.setMuted(save.settings.muted);
      persist();
      refreshDialog();
      break;
    case 'toggle-motion':
      save.settings.motion = !save.settings.motion;
      stage.scene.motion = save.settings.motion;
      persist();
      refreshDialog();
      break;
    case 'language':
      if (button.dataset.value === 'en' || button.dataset.value === 'zh') {
        save.settings.language = button.dataset.value;
        persist();
        rerender();
        refreshDialog();
      }
      break;
    default:
      break;
  }
});

dialogLayer.addEventListener('click', (event) => {
  if (event.target === dialogLayer) {
    if (paused) resume();
    else closeDialog();
  }
});

const KEYS: Record<string, string> = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
};

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (!dialogLayer.hidden) {
      if (paused) resume();
      else closeDialog();
    } else if (screen === 'sailing') pause();
    return;
  }
  const key = KEYS[event.code];
  if (key && screen === 'sailing' && !paused) {
    stage.scene.keys.add(key);
    audio.unlock();
    event.preventDefault();
  }
});

window.addEventListener('keyup', (event) => {
  const key = KEYS[event.code];
  if (key) stage.scene.keys.delete(key);
});

window.addEventListener('blur', () => stage.releaseInput());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});

// ----- Cover -----

async function showCover(): Promise<void> {
  document.documentElement.classList.add('cover-shot');
  save.settings.language = 'en';
  const staged = stageCover();
  season = staged.season;
  tide = staged.tide;
  stage.scene.autopilot = false;
  stage.scene.running = false;
  stage.scene.focus = FOCUS;
  stage.scene.setTide(tide);
  setScreen('cover', '<h1 class="cover-title">Tidal<br>Workshop</h1>');
  await document.fonts.ready;
  window.setTimeout(() => { document.documentElement.dataset.coverReady = 'true'; }, 600);
}

document.documentElement.lang = language() === 'zh' ? 'zh-CN' : 'en';
document.title = t('gameTitle');

if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).__OHMYGAME_PLAYTEST__ = {
    get screen() { return screen; },
    get season() { return season; },
    get tide() { return tide; },
    stage,
    save,
    endTide,
    ready: () => stageReady,
  };
}
