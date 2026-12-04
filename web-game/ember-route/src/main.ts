import './fonts.css';
import './style.css';
import { ART, ICONS, cardArt } from './art';
import { GameAudio } from './audio';
import { CARDS, canTemper, heatOf, needsTarget, type Card, type CardId } from './game/cards';
import { ROUTE } from './game/foes';
import { BLAZE_AT, Journey, MAX_HEAT, MAX_HP, MEND, MIN_DECK, newRun, type GameEvent, type Run } from './game/journey';
import { loadSave, writeSave, type Save } from './game/save';
import { CARD_NAMES, FOE_NAMES, cardLines, defaultLanguage, describeMove, isLanguage, text, type Language } from './i18n';
import { Stage, type StageLayout, type StageView } from './stage';
import { stageCover } from './cover';

type Dialog = 'settings' | 'help' | 'confirm' | 'pile' | null;
type Pile = 'deck' | 'draw' | 'discard';

const params = new URLSearchParams(location.search);
const coverMode = params.has('cover');
const save: Save = loadSave(defaultLanguage());
const requested = params.get('lang');
if (isLanguage(requested)) save.settings.language = requested;

const audio = new GameAudio();
audio.setMuted(save.settings.muted);

const state = {
  title: !coverMode,
  journey: save.run ? new Journey(save.run) : null as Journey | null,
  selected: null as number | null,
  target: null as number | null,
  busy: false,
  foesActing: false,
  dialog: null as Dialog,
  pile: 'deck' as Pile,
  layout: null as StageLayout | null,
  storageWarned: false,
};

/** Numbers shown on screen. They follow events during animations, then the run. */
const shown = {
  hp: MAX_HP,
  heat: 0,
  steam: 0,
  foes: new Map<number, { hp: number; guard: number; scorch: number; alive: boolean; fury: boolean }>(),
};

const language = (): Language => save.settings.language;
const t = (key: Parameters<typeof text>[1], values?: Record<string, string | number>) => text(language(), key, values);
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, save.settings.motion ? ms : Math.min(ms, 140)));

// ----- Shell -----

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <div class="shell">
    <div class="stage" id="stage"></div>
    <div class="plates" id="plates"></div>
    <header class="topbar">
      <div class="hp plaque" id="hp"></div>
      <div class="route" id="route"></div>
      <div class="top-buttons">
        <button class="round" id="sound-button"><img src="${ICONS.sound}" alt=""></button>
        <button class="round" id="settings-button"><img src="${ICONS.settings}" alt=""></button>
      </div>
    </header>
    <section class="console" id="console">
      <div class="furnace" id="furnace">
        <div class="furnace-fire"><i id="heat-fill"></i><i id="heat-ghost"></i></div>
        <img class="furnace-ring" src="${ART.porthole}" alt="">
        <div class="furnace-readout"><b id="heat-value">0</b><span id="heat-label"></span></div>
      </div>
      <button class="pile draw-pile" data-pile="draw"><img src="${ICONS.deck}" alt=""><b id="draw-count">0</b></button>
      <div class="hand" id="hand"></div>
      <button class="pile discard-pile" data-pile="discard"><img src="${ICONS.discard}" alt=""><b id="discard-count">0</b></button>
      <div class="actions">
        <button class="button steam-button" id="vent-button"><img src="${ICONS.steam}" alt=""><span id="vent-label"></span></button>
        <button class="button ember-button" id="end-button"><span id="end-label"></span></button>
      </div>
    </section>
    <div class="card-detail" id="card-detail" hidden></div>
    <div class="banner" id="banner" hidden></div>
    <div class="screen" id="screen" hidden></div>
    <div class="modal" id="modal" hidden></div>
    <div class="toast" id="toast" role="status" hidden></div>
  </div>`;

const element = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const shell = app.querySelector<HTMLDivElement>('.shell')!;
const stageHost = element('stage');
const plates = element('plates');
const hand = element('hand');
const screen = element('screen');
const modal = element('modal');

// ----- Layout -----

function viewFor(): StageView {
  const width = window.innerWidth;
  const height = window.innerHeight;
  if (coverMode) {
    const floor = Math.round(height * 0.95);
    return { width, height, floor, room: floor - 30, narrow: false, cover: true };
  }
  const narrow = width < 760;
  const consoleHeight = narrow ? Math.round(Math.min(250, height * 0.34)) : Math.round(Math.min(250, Math.max(200, height * 0.3)));
  const top = narrow ? 58 : 70;
  shell.style.setProperty('--console-height', `${consoleHeight}px`);
  shell.classList.toggle('narrow', narrow);
  const floor = height - consoleHeight + (narrow ? 4 : -6);
  return { width, height, floor, room: floor - top - (narrow ? 70 : 90), narrow };
}

let stage: Stage;
let stageReady = false;

function layout(): void {
  const view = viewFor();
  stage?.resize(view);
}

// ----- Saving -----

function persist(): void {
  if (coverMode) return;
  save.run = state.journey?.run ?? null;
  if (save.run && save.run.phase !== 'lost' && save.run.phase !== 'won') save.best = Math.max(save.best, save.run.stop + 1);
  if (!writeSave(save) && !state.storageWarned) {
    state.storageWarned = true;
    toast(t('storageError'));
  }
}

// ----- Top bar -----

function paintHp(): void {
  const run = state.journey?.run;
  const hp = run ? shown.hp : MAX_HP;
  element('hp').innerHTML = `
    <img src="${ICONS.heart}" alt="">
    <div class="hp-bar"><i style="width:${(hp / MAX_HP) * 100}%"></i><b>${hp} / ${MAX_HP}</b></div>`;
  element('hp').setAttribute('aria-label', t('hpLabel', { hp, max: MAX_HP }));
  element('hp').hidden = !run || state.title;
}

function paintRoute(): void {
  const run = state.journey?.run;
  const routeEl = element('route');
  routeEl.hidden = !run || state.title;
  if (!run) return;
  const stops = ROUTE.map((stop, index) => {
    const status = index < run.stop ? 'passed' : index === run.stop ? 'current' : 'ahead';
    const icon = stop.kind === 'depot' ? ICONS.kettle : stop.kind === 'boss' ? ICONS.signal : null;
    return `<span class="stop ${status} ${stop.kind}">${icon ? `<img src="${icon}" alt="">` : ''}</span>`;
  }).join('<i class="rail"></i>');
  const current = ROUTE[Math.min(run.stop, ROUTE.length - 1)];
  const label = current.kind === 'depot' ? t('depot') : current.kind === 'boss' ? t('terminus') : t('stop', { stop: run.stop + 1, total: ROUTE.length });
  routeEl.innerHTML = `<div class="stops">${stops}</div><span class="route-label">${label}</span>`;
}

function paintSound(): void {
  const button = element('sound-button');
  button.classList.toggle('muted', save.settings.muted);
  button.setAttribute('aria-label', t('sound'));
  button.setAttribute('aria-pressed', String(!save.settings.muted));
  element('settings-button').setAttribute('aria-label', t('settings'));
}

// ----- Furnace and console -----

function paintFurnace(ghost: number | null = null): void {
  const heat = shown.heat;
  const blazing = heat >= BLAZE_AT;
  const furnace = element('furnace');
  furnace.classList.toggle('blazing', blazing);
  element('heat-fill').style.height = `${(heat / MAX_HEAT) * 100}%`;
  const ghostEl = element('heat-ghost');
  ghostEl.hidden = ghost === null;
  if (ghost !== null) {
    const clamped = Math.max(0, Math.min(MAX_HEAT, ghost));
    ghostEl.style.height = `${(clamped / MAX_HEAT) * 100}%`;
    ghostEl.classList.toggle('over', ghost > MAX_HEAT);
  }
  element('heat-value').textContent = String(ghost === null ? heat : Math.max(0, ghost));
  element('heat-label').textContent = blazing ? t('blazing') : t('heat');
  furnace.setAttribute('aria-label', `${t('heat')} ${heat} / ${MAX_HEAT}${blazing ? `, ${t('blazing')}` : ''}`);
  stage?.scene.setBlazing(blazing && !!state.journey?.run.battle);
}

function paintActions(): void {
  const battle = state.journey?.run.battle;
  const canAct = !!battle && !state.busy && state.journey?.run.phase === 'battle';
  const vent = element<HTMLButtonElement>('vent-button');
  vent.disabled = !canAct || !battle || battle.vented || battle.heat <= 0;
  element('vent-label').textContent = battle && battle.heat > 0 && !battle.vented ? `${t('vent')} +${battle.heat}` : t('vent');
  element<HTMLButtonElement>('end-button').disabled = !canAct;
  element('end-label').textContent = t('endTurn');
  element('draw-count').textContent = String(battle?.draw.length ?? 0);
  element('discard-count').textContent = String(battle?.discard.length ?? 0);
  for (const pile of document.querySelectorAll<HTMLButtonElement>('.pile')) {
    const name = pile.dataset.pile === 'draw' ? t('drawPile') : t('discardPile');
    const count = pile.dataset.pile === 'draw' ? battle?.draw.length ?? 0 : battle?.discard.length ?? 0;
    pile.setAttribute('aria-label', `${name}, ${t('cardsCount', { count })}`);
  }
}

// ----- Cards -----

function cardHtml(card: Card, options: { playable?: boolean; selected?: boolean; blazing?: boolean; value?: number | null; tag?: string } = {}): string {
  const def = CARDS[card.id];
  const heat = heatOf(card);
  const lines = cardLines(language(), card.id).map((line) => {
    const lit = line.blaze && options.blazing;
    return `<span class="${line.blaze ? `blaze${lit ? ' lit' : ''}` : ''}">${line.text}</span>`;
  });
  if (options.value !== undefined && options.value !== null && (def.special === 'backdraft' || def.special === 'discharge')) {
    lines.push(`<span class="live">= ${options.value}</span>`);
  }
  const classes = ['card', card.id === 'ash' ? 'ash' : '', card.tempered ? 'tempered' : '', options.selected ? 'selected' : '', options.playable === false ? 'unplayable' : ''];
  const label = t('cardLabel', { name: CARD_NAMES[language()][card.id], heat, text: cardLines(language(), card.id).map((line) => line.text).join(' ') });
  return `
    <button class="${classes.join(' ')}" data-uid="${card.uid}" aria-label="${label}" ${options.tag ?? ''}>
      <img class="card-frame" src="${ART.cardFrame}" alt="">
      <img class="card-art" src="${cardArt(card.id)}" alt="">
      <span class="card-heat${heat < 0 ? ' cool' : ''}">${heat > 0 ? heat : heat < 0 ? `−${-heat}` : '0'}</span>
      ${card.tempered ? `<img class="card-tempered" src="${ICONS.anvil}" alt="${t('tempered')}">` : ''}
      <span class="card-body">
        <span class="card-name">${CARD_NAMES[language()][card.id]}</span>
        <span class="card-text">${lines.join('')}</span>
      </span>
    </button>`;
}

function paintHand(): void {
  const journey = state.journey;
  const battle = journey?.run.battle;
  if (!journey || !battle || state.foesActing) {
    hand.innerHTML = '';
    hideDetail();
    return;
  }
  const blazing = journey.blazing();
  hand.innerHTML = battle.hand.map((card) => cardHtml(card, {
    playable: !state.busy && journey.playBlock(card) === null,
    selected: state.selected === card.uid,
    blazing,
    value: journey.cardValue(card),
  })).join('');
  paintDetail();
}

function paintDetail(): void {
  const journey = state.journey;
  const card = journey?.run.battle?.hand.find((item) => item.uid === state.selected);
  const detail = element('card-detail');
  if (!card || !journey || !shell.classList.contains('narrow')) {
    hideDetail();
    return;
  }
  detail.hidden = false;
  detail.innerHTML = cardHtml(card, { blazing: journey.blazing(), value: journey.cardValue(card), tag: 'tabindex="-1"' });
}

function hideDetail(): void {
  element('card-detail').hidden = true;
}

// ----- Foe plates -----

function paintPlates(): void {
  const journey = state.journey;
  const battle = journey?.run.battle;
  if (!journey || !battle || !state.layout || state.title) {
    plates.innerHTML = '';
    return;
  }
  const narrow = shell.classList.contains('narrow');
  const minTop = narrow ? 120 : 150;
  const targeting = state.selected !== null && needsTarget(battle.hand.find((card) => card.uid === state.selected)?.id ?? 'ash') && journey.living().length > 1;
  const html: string[] = [];
  for (const foe of battle.foes) {
    const box = state.layout.foes.get(foe.uid);
    const live = shown.foes.get(foe.uid);
    if (!box || !live || !live.alive) continue;
    const move = journey.nextMove(foe);
    const damage = journey.nextAttack(foe);
    const intentParts: string[] = [];
    if (move.inhale) intentParts.push(`<span class="intent-part"><img src="${ICONS.flame}" alt=""><img class="inhale-arrow" src="${ICONS.steam}" alt=""></span>`);
    if (move.attack !== undefined) intentParts.push(`<span class="intent-part attack"><img src="${ICONS.attack}" alt=""><b>${damage}${move.hits ? `×${move.hits}` : ''}</b></span>`);
    if (move.guard) intentParts.push(`<span class="intent-part"><img src="${ICONS.guard}" alt=""><b>${move.guard}</b></span>`);
    if (move.smother) intentParts.push(`<span class="intent-part smother"><img src="${ICONS.flame}" alt=""><b>+${move.smother}</b></span>`);
    if (move.ash) intentParts.push(`<span class="intent-part"><img src="${ICONS.ash}" alt=""><b>${move.ash}</b></span>`);
    const intentText = describeMove(language(), move, damage);
    const name = FOE_NAMES[language()][foe.id];
    const top = Math.max(minTop, box.top);
    const statuses = [
      live.guard > 0 ? `<span class="status guard"><img src="${ICONS.guard}" alt="${t('guard')}"><b>${live.guard}</b></span>` : '',
      live.scorch > 0 ? `<span class="status scorch"><img src="${ICONS.scorch}" alt="${t('scorch')}"><b>${live.scorch}</b></span>` : '',
      live.fury ? `<span class="status fury">${t('fury')}</span>` : '',
    ].join('');
    html.push(`
      <button class="foe-hit${targeting ? ' targeting' : ''}${state.target === foe.uid ? ' aimed' : ''}" data-foe="${foe.uid}"
        style="left:${box.x - box.width / 2}px;top:${box.top}px;width:${box.width}px;height:${box.bottom - box.top}px"
        aria-label="${t('foeLabel', { name, hp: live.hp, max: foe.maxHp, intent: intentText })}"></button>
      <div class="foe-plate${targeting ? ' targeting' : ''}${targeting && state.target === foe.uid ? ' aimed' : ''}" data-plate="${foe.uid}" style="left:${box.x}px;top:${top}px">
        <div class="intent" title="${intentText}" ${state.busy ? 'hidden' : ''}>${intentParts.join('')}</div>
        <div class="foe-name">${name}</div>
        <div class="bar"><i style="width:${(live.hp / foe.maxHp) * 100}%"></i><b>${live.hp} / ${foe.maxHp}</b></div>
        <div class="statuses">${statuses}</div>
      </div>`);
  }
  const hero = state.layout.hero;
  if (shown.steam > 0) {
    html.push(`<div class="steam-badge" style="left:${hero.x + hero.width * 0.38}px;top:${hero.top + (hero.bottom - hero.top) * 0.25}px" title="${t('steam')}">
      <img src="${ICONS.steam}" alt=""><b>${shown.steam}</b></div>`);
  }
  plates.innerHTML = html.join('');
}

// ----- Whole screen -----

function syncShown(): void {
  const run = state.journey?.run;
  shown.hp = run?.hp ?? MAX_HP;
  shown.heat = run?.battle?.heat ?? 0;
  shown.steam = run?.battle?.steam ?? 0;
  shown.foes.clear();
  for (const foe of run?.battle?.foes ?? []) {
    shown.foes.set(foe.uid, { hp: foe.hp, guard: foe.guard, scorch: foe.scorch, alive: foe.hp > 0, fury: foe.fury > 0 });
  }
}

function paintHud(): void {
  paintHp();
  paintFurnace();
  paintPlates();
}

function render(): void {
  document.documentElement.lang = language() === 'zh' ? 'zh-CN' : 'en';
  shell.classList.toggle('zh', language() === 'zh');
  document.title = t('gameTitle');
  const run = state.journey?.run;
  const inBattle = !!run?.battle && run.phase === 'battle' && !state.title;
  shell.classList.toggle('in-battle', inBattle);
  shell.classList.toggle('on-title', state.title);
  if (stageReady) {
    stage.scene.setFoes(inBattle && run?.battle ? run.battle.foes.map((foe) => ({ uid: foe.uid, id: foe.id, alive: foe.hp > 0 })) : []);
  }
  paintSound();
  paintRoute();
  paintHud();
  paintActions();
  paintHand();
  paintScreen();
  paintModal();
}

// ----- Screens over the stage -----

function paintScreen(): void {
  const run = state.journey?.run;
  let html = '';
  if (state.title) html = titleScreen();
  else if (run?.phase === 'reward') html = rewardScreen(run);
  else if (run?.phase === 'depot') html = depotScreen(run);
  else if (run?.phase === 'temper' || run?.phase === 'strip') html = pickScreen(run);
  else if (run?.phase === 'won' || run?.phase === 'lost') html = finishScreen(run);
  screen.hidden = !html;
  screen.innerHTML = html;
  screen.className = `screen${html ? ` screen-${state.title ? 'title' : run?.phase}` : ''}`;
}

function titleScreen(): string {
  const run = save.run;
  const resumable = run && run.phase !== 'won' && run.phase !== 'lost';
  const record = [save.best ? t('best', { stop: save.best, total: ROUTE.length }) : '', save.wins ? t('wins', { wins: save.wins }) : ''].filter(Boolean).join(' · ');
  return `
    <div class="title-block">
      <h1 class="logo">${t('gameTitle')}</h1>
      <p class="tagline">${t('tagline')}</p>
      <div class="title-buttons">
        ${resumable ? `<button class="button ember-button big" data-action="continue">${t('continueRun')}</button>` : ''}
        <button class="button ${resumable ? 'iron-button' : 'ember-button'} big" data-action="new-run">${t('newRun')}</button>
      </div>
      <div class="title-links">
        <button class="button iron-button" data-action="help">${t('howToPlay')}</button>
      </div>
      ${record ? `<p class="record">${record}</p>` : ''}
    </div>`;
}

function rewardScreen(run: Run): string {
  const cards = run.reward.map((id, index) => cardHtml({ uid: -1 - index, id, tempered: false }, { tag: `data-reward="${id}"` })).join('');
  return `
    <div class="panel choice-panel">
      <h2>${t('rewardTitle')}</h2>
      <div class="choice-cards">${cards}</div>
      <button class="button iron-button" data-action="skip">${t('skip')}</button>
    </div>`;
}

function depotScreen(run: Run): string {
  const option = (key: 'mend' | 'temper' | 'strip', icon: string, body: string, enabled: boolean) => `
    <button class="depot-option" data-depot="${key}" ${enabled ? '' : 'disabled'}>
      <img src="${icon}" alt="">
      <b>${t(key)}</b>
      <span>${body}</span>
    </button>`;
  return `
    <div class="panel choice-panel">
      <h2>${t('depot')}</h2>
      <div class="depot-options">
        ${option('mend', ICONS.kettle, t('mendText', { amount: Math.min(MEND, MAX_HP - run.hp) || MEND }), run.hp < MAX_HP)}
        ${option('temper', ICONS.anvil, t('temperText'), run.deck.some(canTemper))}
        ${option('strip', ICONS.discard, t('stripText'), run.deck.length > MIN_DECK)}
      </div>
    </div>`;
}

function pickScreen(run: Run): string {
  const temper = run.phase === 'temper';
  const cards = sortCards(run.deck).map((card) => cardHtml(card, { playable: temper ? canTemper(card) : true, tag: `data-pick="${card.uid}" ${temper && !canTemper(card) ? 'disabled' : ''}` })).join('');
  return `
    <div class="panel choice-panel wide">
      <h2>${temper ? t('pickTemper') : t('pickStrip')}</h2>
      <div class="card-grid">${cards}</div>
      <button class="button iron-button" data-action="depot-back">${t('back')}</button>
    </div>`;
}

function finishScreen(run: Run): string {
  const won = run.phase === 'won';
  return `
    <div class="panel finish-panel">
      <img class="finish-icon" src="${won ? ICONS.laurel : ICONS.lantern}" alt="">
      <h2>${won ? t('wonTitle') : t('lostTitle')}</h2>
      <p>${won ? t('wonLine') : t('lostLine', { stop: run.stop + 1, total: ROUTE.length })}</p>
      <div class="stats">
        <div><span>${t('turns')}</span><b>${run.stats.turns}</b></div>
        <div><span>${t('damage')}</span><b>${run.stats.damage}</b></div>
        <div><span>${t('vents')}</span><b>${run.stats.vents}</b></div>
      </div>
      <div class="title-buttons">
        <button class="button ember-button big" data-action="new-run">${t('newRun')}</button>
        <button class="button iron-button" data-action="to-title">${t('toTitle')}</button>
      </div>
    </div>`;
}

function sortCards(cards: Card[]): Card[] {
  const order = Object.keys(CARDS);
  return [...cards].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id) || Number(b.tempered) - Number(a.tempered));
}

// ----- Dialogs -----

function paintModal(): void {
  let html = '';
  if (state.dialog === 'settings') html = settingsDialog();
  else if (state.dialog === 'help') html = helpDialog();
  else if (state.dialog === 'confirm') html = confirmDialog();
  else if (state.dialog === 'pile') html = pileDialog();
  modal.hidden = !html;
  modal.innerHTML = html;
}

const closeButton = () => `<button class="close-button" data-action="close" aria-label="${t('close')}"></button>`;

function settingsDialog(): string {
  const toggle = (key: 'sound' | 'motion', on: boolean) => `
    <button class="setting-row" data-toggle="${key}" role="switch" aria-checked="${on}">
      <span>${t(key)}</span><span class="switch${on ? ' on' : ''}"><i></i></span>
    </button>`;
  const languages = (['en', 'zh'] as Language[]).map((code) => `
    <button class="choice${language() === code ? ' chosen' : ''}" data-language="${code}" aria-pressed="${language() === code}">${code === 'en' ? 'English' : '中文'}</button>`).join('');
  return `
    <div class="panel dialog" role="dialog" aria-modal="true" aria-label="${t('settings')}">
      ${closeButton()}
      <h2>${t('settings')}</h2>
      ${toggle('sound', !save.settings.muted)}
      ${toggle('motion', save.settings.motion)}
      <div class="setting-row static"><span>${t('language')}</span><span class="choices">${languages}</span></div>
      ${state.title ? '' : `<button class="button iron-button wide-button" data-action="to-title">${t('toTitle')}</button>`}
    </div>`;
}

function helpDialog(): string {
  const rules = (['rule1', 'rule2', 'rule3', 'rule4', 'rule5'] as const).map((key, index) => {
    const icon = [ICONS.flame, ICONS.flame, ICONS.steam, ICONS.flame, ICONS.scorch][index];
    return `<li><img src="${icon}" alt="">${t(key)}</li>`;
  }).join('');
  return `
    <div class="panel dialog" role="dialog" aria-modal="true" aria-label="${t('howToPlay')}">
      ${closeButton()}
      <h2>${t('howToPlay')}</h2>
      <ul class="rules">${rules}</ul>
    </div>`;
}

function confirmDialog(): string {
  return `
    <div class="panel dialog" role="alertdialog" aria-modal="true">
      <p class="confirm-text">${t('startOver')}</p>
      <div class="title-buttons">
        <button class="button ember-button" data-action="confirm-new">${t('confirm')}</button>
        <button class="button iron-button" data-action="close">${t('cancel')}</button>
      </div>
    </div>`;
}

function pileDialog(): string {
  const run = state.journey?.run;
  const battle = run?.battle;
  const cards = state.pile === 'draw' ? battle?.draw ?? [] : state.pile === 'discard' ? battle?.discard ?? [] : run?.deck ?? [];
  const title = state.pile === 'draw' ? t('drawPile') : state.pile === 'discard' ? t('discardPile') : t('deck');
  return `
    <div class="panel dialog wide" role="dialog" aria-modal="true" aria-label="${title}">
      ${closeButton()}
      <h2>${title} <small>${t('cardsCount', { count: cards.length })}</small></h2>
      <div class="card-grid">${sortCards(cards).map((card) => cardHtml(card, { tag: 'tabindex="-1"' })).join('')}</div>
    </div>`;
}

// ----- Feedback -----

let toastTimer = 0;
function toast(message: string): void {
  const el = element('toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { el.hidden = true; }, 2600);
}

async function banner(message: string): Promise<void> {
  const el = element('banner');
  el.textContent = message;
  el.hidden = false;
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  await wait(700);
  el.hidden = true;
}

// ----- Playing out events -----

async function playEvents(events: GameEvent[]): Promise<void> {
  for (const event of events) {
    switch (event.kind) {
      case 'play':
        audio.play();
        if (CARDS[event.card].damage !== undefined || CARDS[event.card].special === 'backdraft' || CARDS[event.card].special === 'discharge') {
          stage.scene.heroStrike(state.target);
          await wait(110);
        }
        break;
      case 'heat': {
        const wasBlazing = shown.heat >= BLAZE_AT;
        shown.heat = event.heat;
        if (!wasBlazing && event.heat >= BLAZE_AT) audio.ignite();
        paintFurnace();
        break;
      }
      case 'hit':
        if (event.target === 'hero') {
          shown.hp = event.hp;
          shown.steam = Math.max(0, shown.steam - event.absorbed);
          stage.scene.hit(null, event.amount, event.absorbed);
          if (event.amount > 0) audio.hurt(); else audio.blocked();
          paintHp();
          paintPlates();
          await wait(280);
        } else {
          const foe = shown.foes.get(event.target);
          if (foe) {
            foe.hp = event.hp;
            foe.guard = Math.max(0, foe.guard - event.absorbed);
          }
          stage.scene.hit(event.target, event.amount, event.absorbed, event.scorch ? 'scorch' : 'hit');
          if (event.scorch) audio.scorch(); else if (event.amount > 0) audio.hit(); else audio.blocked();
          paintPlates();
          await wait(event.scorch ? 260 : 170);
        }
        break;
      case 'steam':
        shown.steam = event.steam;
        stage.scene.steam(false);
        audio.steam();
        paintPlates();
        await wait(120);
        break;
      case 'vent':
        stage.scene.steam(true);
        audio.steam();
        await wait(260);
        break;
      case 'scorch': {
        const foe = shown.foes.get(event.foe);
        if (foe) foe.scorch = event.stacks;
        paintPlates();
        break;
      }
      case 'draw':
        break;
      case 'foeTurn': {
        const foe = shown.foes.get(event.foe);
        if (foe) foe.guard = 0;
        paintPlates();
        document.querySelector(`[data-plate="${event.foe}"]`)?.classList.add('acting');
        if (event.attacks) stage.scene.foeStrike(event.foe);
        await wait(event.attacks ? 150 : 260);
        break;
      }
      case 'guard': {
        const foe = shown.foes.get(event.foe);
        if (foe) foe.guard = event.guard;
        stage.scene.guard(event.foe);
        audio.blocked();
        paintPlates();
        await wait(260);
        break;
      }
      case 'inhale': {
        const foe = shown.foes.get(event.foe);
        if (foe) foe.guard += event.amount;
        stage.scene.inhale(event.foe);
        audio.steam();
        await wait(480);
        paintPlates();
        break;
      }
      case 'scald':
        shown.hp = event.hp;
        stage.scene.hit(null, event.amount, 0, 'scorch');
        audio.hurt();
        paintHp();
        await wait(300);
        break;
      case 'ash':
        audio.play();
        await wait(220);
        paintActions();
        break;
      case 'fury': {
        const foe = shown.foes.get(event.foe);
        if (foe) foe.fury = true;
        paintPlates();
        await wait(300);
        break;
      }
      case 'defeat': {
        const foe = shown.foes.get(event.foe);
        if (foe) foe.alive = false;
        stage.scene.defeat(event.foe);
        paintPlates();
        await wait(360);
        break;
      }
      case 'victory':
        audio.victory();
        await wait(700);
        break;
      case 'death':
        stage.scene.heroDown();
        audio.defeat();
        await wait(1000);
        break;
    }
  }
}

/** Runs a game action, animates its events, then saves and repaints. */
async function act(action: () => GameEvent[], foesActing = false): Promise<void> {
  if (state.busy || !state.journey) return;
  const before = state.journey.run.stop;
  const wasBattle = state.journey.run.phase === 'battle';
  const events = action();
  if (!events.length) return;
  state.busy = true;
  state.foesActing = foesActing;
  state.selected = null;
  hideDetail();
  persist();
  paintHand();
  paintActions();
  paintPlates();
  await playEvents(events);
  state.busy = false;
  state.foesActing = false;
  state.target = null;
  finishRunIfOver(wasBattle);
  syncShown();
  render();
  if (foesActing && state.journey?.run.phase === 'battle' && state.journey.run.stop === before) {
    audio.turn();
    void banner(t('yourTurn'));
  }
}

/** Counts a won run once, when the final fight ends. */
function finishRunIfOver(wasBattle: boolean): void {
  if (wasBattle && state.journey?.run.phase === 'won') {
    save.wins += 1;
    save.best = ROUTE.length;
  }
  persist();
}

// ----- Actions -----

function startRun(): void {
  stage?.scene.resetHero();
  state.journey = new Journey(newRun((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0));
  state.title = false;
  state.dialog = null;
  state.selected = null;
  persist();
  syncShown();
  render();
  void banner(t('stop', { stop: 1, total: ROUTE.length }));
}

function enterNextStop(previousStop: number): void {
  stage?.scene.resetHero();
  persist();
  syncShown();
  render();
  const run = state.journey?.run;
  if (run && run.phase === 'battle' && run.stop !== previousStop) {
    const stop = ROUTE[run.stop];
    void banner(stop.kind === 'boss' ? t('terminus') : t('stop', { stop: run.stop + 1, total: ROUTE.length }));
  }
}

function selectCard(uid: number): void {
  const journey = state.journey;
  const card = journey?.run.battle?.hand.find((item) => item.uid === uid);
  if (!journey || !card || state.busy) return;
  const block = journey.playBlock(card);
  const narrow = shell.classList.contains('narrow');
  const living = journey.living();
  const targeted = needsTarget(card.id) && living.length > 1;
  // On narrow screens the first tap shows the card; a second tap plays it.
  if (state.selected !== uid && (narrow || targeted || block)) {
    state.selected = uid;
    state.target = targeted ? living[0].uid : null;
    audio.select();
    if (block === 'tooHot') toast(t('tooHot'));
    paintHand();
    paintPlates();
    paintFurnace(shown.heat + heatOf(card));
    return;
  }
  if (block) {
    if (block === 'tooHot') toast(t('tooHot'));
    return;
  }
  if (targeted && state.target === null) return;
  const target = targeted ? state.target ?? undefined : living[0]?.uid;
  void act(() => journey.play(uid, target));
}

function chooseTarget(uid: number): void {
  const journey = state.journey;
  if (!journey || state.selected === null || state.busy) return;
  const card = journey.run.battle?.hand.find((item) => item.uid === state.selected);
  if (!card || journey.playBlock(card)) return;
  state.target = uid;
  void act(() => journey.play(card.uid, uid));
}

function cancelSelection(): void {
  state.selected = null;
  state.target = null;
  paintHand();
  paintPlates();
  paintFurnace();
}

shell.addEventListener('click', (event) => {
  audio.unlock();
  const target = event.target as HTMLElement;
  const button = target.closest<HTMLElement>('button');
  if (!button) {
    if (state.selected !== null && !target.closest('.card-detail')) cancelSelection();
    return;
  }
  const journey = state.journey;
  const data = button.dataset;
  if (button.closest('#hand') && data.uid) return selectCard(Number(data.uid));
  if (data.foe) return chooseTarget(Number(data.foe));
  if (data.reward && journey) {
    audio.select();
    const stop = journey.run.stop;
    journey.takeReward(data.reward as CardId);
    return enterNextStop(stop);
  }
  if (data.depot && journey) {
    audio.select();
    const stop = journey.run.stop;
    journey.depot(data.depot as 'mend' | 'temper' | 'strip');
    return enterNextStop(stop);
  }
  if (data.pick && journey) {
    audio.select();
    const stop = journey.run.stop;
    journey.pickDeckCard(Number(data.pick));
    return enterNextStop(stop);
  }
  if (data.pile) {
    state.pile = data.pile as Pile;
    state.dialog = 'pile';
    return paintModal();
  }
  if (data.toggle) {
    if (data.toggle === 'sound') {
      save.settings.muted = !save.settings.muted;
      audio.setMuted(save.settings.muted);
    } else {
      save.settings.motion = !save.settings.motion;
      stage?.scene.setMotion(save.settings.motion);
      shell.classList.toggle('still', !save.settings.motion);
    }
    persist();
    paintSound();
    return paintModal();
  }
  if (data.language) {
    save.settings.language = data.language as Language;
    persist();
    return render();
  }
  switch (data.action ?? button.id) {
    case 'continue':
      state.title = false;
      syncShown();
      return render();
    case 'new-run':
      if (save.run && save.run.phase !== 'won' && save.run.phase !== 'lost') {
        state.dialog = 'confirm';
        return paintModal();
      }
      return startRun();
    case 'confirm-new':
      return startRun();
    case 'help':
      state.dialog = 'help';
      return paintModal();
    case 'close':
      state.dialog = null;
      return paintModal();
    case 'to-title':
      state.title = true;
      state.dialog = null;
      if (state.journey && (state.journey.run.phase === 'won' || state.journey.run.phase === 'lost')) {
        state.journey = null;
        persist();
      }
      stage?.scene.resetHero();
      syncShown();
      return render();
    case 'skip': {
      if (!journey) return;
      const stop = journey.run.stop;
      journey.takeReward(null);
      return enterNextStop(stop);
    }
    case 'depot-back':
      journey?.backToDepot();
      return render();
    case 'sound-button':
      save.settings.muted = !save.settings.muted;
      audio.setMuted(save.settings.muted);
      persist();
      return paintSound();
    case 'settings-button':
      state.dialog = 'settings';
      return paintModal();
    case 'vent-button':
      if (journey) void act(() => journey.vent());
      return;
    case 'end-button':
      if (journey) void act(() => journey.endTurn(), true);
      return;
  }
});

hand.addEventListener('pointerover', (event) => {
  const card = (event.target as HTMLElement).closest<HTMLElement>('.card');
  const journey = state.journey;
  if (!card || !journey || state.busy || state.selected !== null) return;
  const item = journey.run.battle?.hand.find((entry) => entry.uid === Number(card.dataset.uid));
  if (item) paintFurnace(shown.heat + heatOf(item));
});
hand.addEventListener('pointerleave', () => {
  if (state.selected === null) paintFurnace();
});
modal.addEventListener('click', (event) => {
  if (event.target === modal) {
    state.dialog = null;
    paintModal();
  }
});

window.addEventListener('keydown', (event) => {
  const journey = state.journey;
  if (event.key === 'Escape') {
    if (state.dialog) {
      state.dialog = null;
      paintModal();
    } else if (state.selected !== null) {
      cancelSelection();
    }
    return;
  }
  if (state.dialog || state.title || !journey?.run.battle || state.busy || event.ctrlKey || event.metaKey || event.altKey) return;
  const battle = journey.run.battle;
  const number = Number(event.key);
  if (number >= 1 && number <= 9 && battle.hand[number - 1]) {
    event.preventDefault();
    const uid = battle.hand[number - 1].uid;
    if (state.selected === uid) selectCard(uid);
    else {
      state.selected = uid;
      const card = battle.hand[number - 1];
      state.target = needsTarget(card.id) && journey.living().length > 1 ? journey.living()[0].uid : null;
      audio.select();
      paintHand();
      paintPlates();
      paintFurnace(shown.heat + heatOf(card));
    }
  } else if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && state.selected !== null && state.target !== null) {
    event.preventDefault();
    const living = journey.living();
    const index = living.findIndex((foe) => foe.uid === state.target);
    state.target = living[(index + (event.key === 'ArrowRight' ? 1 : living.length - 1)) % living.length].uid;
    paintPlates();
  } else if (event.key === 'Enter' && state.selected !== null) {
    event.preventDefault();
    const card = battle.hand.find((item) => item.uid === state.selected);
    if (card && !journey.playBlock(card)) void act(() => journey.play(card.uid, state.target ?? journey.living()[0]?.uid));
  } else if (event.key.toLowerCase() === 'v') {
    void act(() => journey.vent());
  } else if (event.key.toLowerCase() === 'e') {
    void act(() => journey.endTurn(), true);
  }
});

// ----- Start -----

shell.classList.toggle('still', !save.settings.motion);
const view = viewFor();
if (coverMode) {
  state.journey = new Journey(stageCover());
  state.title = false;
}
syncShown();
stage = new Stage(stageHost, view, {
  motion: save.settings.motion && !coverMode,
  onLayout: (next) => {
    state.layout = next;
    paintPlates();
  },
  onReady: () => {
    stageReady = true;
    layout();
    render();
    if (coverMode) {
      void document.fonts.ready.then(() => setTimeout(() => document.documentElement.dataset.coverReady = 'true', 600));
    }
  },
});
if (coverMode) {
  shell.classList.add('cover-shot');
  shell.insertAdjacentHTML('beforeend', '<h1 class="cover-title">Ember<br>Route</h1>');
}
window.addEventListener('resize', () => {
  layout();
  paintHand();
});
render();

if (import.meta.env.DEV) {
  (window as unknown as { __OHMYGAME_PLAYTEST__: unknown }).__OHMYGAME_PLAYTEST__ = {
    snapshot: () => ({ run: state.journey?.run ?? null, title: state.title, busy: state.busy, layout: state.layout }),
    journey: () => state.journey,
    render: () => { syncShown(); render(); },
    scene: () => stage.scene,
  };
}
