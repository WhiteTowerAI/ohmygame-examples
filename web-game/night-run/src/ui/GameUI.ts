import { Container, Sprite, Texture } from 'pixi.js';

import { onLangChange } from '../i18n';
import { SvgTextures } from './art/svgTexture';
import type {
  Callout,
  CreateGameUI,
  GameUI,
  HudFrame,
  NavInput,
  RaceHudApi,
  Screen,
  StickInput,
  TrackCard,
  TrackOutline,
  UiActions,
} from './contract';
import { EditorScreen } from './editor/EditorScreen';
import { installEditorHooks } from './editor/hooks';
import { RaceHud } from './hud/RaceHud';
import { confettiBurst } from './kit/confetti';
import { loadFonts } from './kit/fonts';
import type { UiKit } from './kit/kit';
import type { UiLayout } from './kit/layout';
import { computeLayout, readSafeInsets, sameLayout } from './kit/layout';
import { Motion } from './kit/Motion';
import type { MenuToast } from './kit/ToastStack';
import { ToastStack } from './kit/ToastStack';
import { LeaderboardScreen } from './screens/LeaderboardScreen';
import { RaceMenuScreen } from './screens/RaceMenuScreen';
import { RaceScreen } from './screens/RaceScreen';
import { ResultsScreen } from './screens/ResultsScreen';
import type { ScreenHost, UiMemory } from './screens/ScreenHost';
import type { ScreenView } from './screens/ScreenView';
import { EXIT_FADE } from './screens/ScreenView';
import { SelectScreen } from './screens/SelectScreen';
import { TitleScreen } from './screens/TitleScreen';
import { TrackLinkScreen } from './screens/TrackLinkScreen';
import { TracksScreen } from './screens/TracksScreen';
import { UiSfx } from './sfx';

/** The title's track before the game has described one: Night Run. */
const NIGHT_RUN_CARD: TrackCard = {
  id: 'base',
  code: '',
  name: 'Night Run',
  author: '',
  from: '',
  builtIn: true,
  ready: true,
  lengthM: 0,
  lapSeconds: 0,
  feel: 'Twisty',
  feelLevel: 2,
  corners: 0,
  best: 0,
  outline: new Float32Array(0),
  rot: 0,
  selected: true,
};
/** Screens the HUD stays up behind: the race and the pause menu over it */
const OVER_RACE = new Set<Screen['id']>(['race', 'pause']);

interface ShellKit extends UiKit {
  textures: SvgTextures;
  layout: UiLayout;
  keys: boolean;
  touch: boolean;
}

class NightRunUi implements GameUI, ScreenHost {
  public readonly container = new Container();
  public readonly ready: Promise<void>;
  public readonly actions: UiActions;
  public readonly memory: UiMemory = {
    name: '',
    sound: true,
    car: 0,
    laps: 3,
    role: 'solo',
    racing: false,
    title: null,
  };
  public readonly fx = new Container();
  public readonly kit: ShellKit;
  public readonly stick: StickInput;
  private readonly _sfx = new UiSfx();
  private readonly _motion = new Motion();
  private readonly _screens = new Container();
  private readonly _flash = new Sprite(Texture.WHITE);
  private readonly _toasts: ToastStack;
  private readonly _unsubLang: () => void;
  private _hud: RaceHudApi | null = null;
  private _current: ScreenView | null = null;
  private _stack: Screen[] = [];
  private _pending: Screen | null = null;
  private _track: TrackOutline | null = null;
  private _laid = false;
  private _destroyed = false;
  private _editing = false;
  private _lastW = 0;
  private _lastH = 0;
  private _lastRes = 1;

  constructor(actions: UiActions) {
    this.actions = actions;
    const hud = (): RaceHudApi | null => this._hud;

    this.stick = {
      get active() {
        return hud()?.stick.active ?? false;
      },
      get x() {
        return hud()?.stick.x ?? 0;
      },
      get y() {
        return hud()?.stick.y ?? 0;
      },
    };
    const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
    const resolution = Math.min(3, Math.max(1, window.devicePixelRatio || 1));

    this.kit = {
      textures: new SvgTextures(resolution),
      sound: this._sfx,
      layout: computeLayout(window.innerWidth, window.innerHeight, resolution, readSafeInsets()),
      keys: false,
      touch: coarse,
    };
    this.memory.sound = !this._sfx.muted;
    this._toasts = new ToastStack(this.kit, () => this._current);
    this._flash.tint = 0xffffff;
    this._flash.alpha = 0;
    this._flash.visible = false;
    this._flash.eventMode = 'none';
    this.fx.eventMode = 'none';
    this.container.addChild(this._screens, this._toasts.container, this.fx, this._flash);
    this.container.eventMode = 'passive';
    this._screens.eventMode = 'passive';
    window.addEventListener('keydown', this._onKey);
    window.addEventListener('pointerdown', this._onPointer, { capture: true });
    this._unsubLang = onLangChange(() => this._refresh());
    this.ready = loadFonts(2500, () => this._refresh()).then(() => undefined);
    installEditorHooks();
  }

  public get soundOn(): boolean {
    return !this._sfx.muted;
  }

  public get touchMode(): boolean {
    return this._hud?.touchMode ?? this.kit.touch;
  }

  public show(screen: Screen): void {
    if (this._destroyed) return;
    this._remember(screen);
    const base = this._stack[0];

    if (this._stack.length > 1 && base && base.id === screen.id) {
      this._stack[0] = screen;
      return;
    }
    this._stack = [screen];
    this._route(screen);
  }

  public showLocal(screen: Screen, replace = false): void {
    if (replace) this._stack[this._stack.length - 1] = screen;
    else this._stack.push(screen);
    this._route(screen);
  }

  public titleScreen(): Extract<Screen, { id: 'title' }> {
    const m = this.memory;
    const title = m.title;

    if (title) return { ...title, name: m.name, sound: m.sound, laps: m.laps };

    return { id: 'title', name: m.name, sound: m.sound, track: NIGHT_RUN_CARD, hasTracks: false, laps: m.laps };
  }

  public openSelect(): void {
    this.showLocal(this._selectFor());
  }

  public backLocal(): boolean {
    if (this._stack.length < 2) return false;
    this._stack.pop();
    const prev = this._stack[this._stack.length - 1];

    this._route(prev.id === 'select' ? this._selectFor() : prev.id === 'title' ? this.titleScreen() : prev);

    return true;
  }

  public callout(callout: Callout): void {
    this._hud?.callout(callout);
  }

  public toast(toast: MenuToast): void {
    if (this.memory.racing && this._hud) {
      if (toast.kind !== 'shared') this._hud.toast(toast);
    } else this._toasts.push(toast);
  }

  public countdown(step: 3 | 2 | 1 | 0): void {
    this._hud?.countdown(step);
  }

  public setTrack(outline: TrackOutline): void {
    this._track = outline;
    this._hud?.setTrack(outline);
  }

  public updateHud(frame: HudFrame, dt: number): void {
    if (this.memory.racing) this._hud?.update(frame, dt);
    this._current?.frame(frame.racers);
  }

  public pad(held: number, pressed: number): boolean {
    const current = this._current;

    if (this._destroyed || !(current instanceof EditorScreen)) return false;
    if (held !== 0 && !this.kit.keys) this.setInputMode('keys');

    return current.pad(held, pressed);
  }

  public navigate(input: NavInput): boolean {
    if (this._destroyed) return false;
    if (!this.kit.keys) this.setInputMode('keys');

    return this._current?.navigate(input) ?? false;
  }

  public setInputMode(mode: 'touch' | 'keys'): void {
    const keys = mode === 'keys';
    const touch = mode === 'touch';

    this._hud?.setInputMode(mode);
    if (this.kit.keys === keys && this.kit.touch === touch) return;
    this.kit.keys = keys;
    this.kit.touch = touch;
    this._current?.inputChanged();
  }

  public setAudio(context: AudioContext, output: AudioNode): void {
    this._sfx.setAudio(context, output);
  }

  public setSound(on: boolean): void {
    this.memory.sound = on;
    this._sfx.setMuted(!on);
    this.actions.setSound(on);
  }

  public flash(alpha: number, duration: number): void {
    if (this._motion.reduced) return;
    const f = this._flash;

    f.visible = true;
    this._motion.stop(f);
    this._motion.fromTo(
      f,
      { alpha },
      { alpha: 0, duration, ease: 'power2.out', onComplete: () => void (f.visible = false) },
    );
  }

  public confetti(x: number, y: number, color: string, count = 12, spread = 1): void {
    confettiBurst(this.kit, this._motion, this.fx, x, y, color, count, spread);
  }

  public layout(width: number, height: number, resolution: number): void {
    if (this._destroyed) return;
    this._lastW = width;
    this._lastH = height;
    this._lastRes = resolution;
    const next = computeLayout(width, height, resolution, readSafeInsets());
    const first = !this._laid;

    this._laid = true;
    if (first && this.kit.textures.resolution !== resolution) {
      this.kit.textures.destroy();
      this.kit.textures = new SvgTextures(resolution);
    }
    if (!this._hud) this._makeHud();
    this._hud!.layout(width, height, resolution);
    const changed = !sameLayout(this.kit.layout, next);

    this.kit.layout = next;
    for (const layer of [this._screens, this._toasts.container, this.fx]) layer.scale.set(next.scale);
    this._flash.width = width;
    this._flash.height = height;
    if (this._pending) {
      const p = this._pending;

      this._pending = null;
      this._route(p);
    } else if (changed && !first) {
      this._current?.relayout();
      this._toasts.relayout();
    }
  }

  public destroy(): void {
    if (this._destroyed) return;
    this._destroyed = true;
    this._unsubLang();
    window.removeEventListener('keydown', this._onKey);
    window.removeEventListener('pointerdown', this._onPointer, { capture: true });
    this._motion.destroy();
    this._current?.destroy();
    this._current = null;
    this._toasts.destroy();
    this._hud?.destroy();
    this._hud = null;
    this._sfx.destroy();
    this.container.destroy({ children: true });
    this.kit.textures.destroy();
  }

  private _makeHud(): void {
    this._hud = new RaceHud({
      textures: this.kit.textures,
      sound: this._sfx,
      actions: this.actions,
    });
    this.container.addChildAt(this._hud.container, 0);
    this._hud.setInputMode(this.kit.touch ? 'touch' : 'keys');
    if (this._track) this._hud.setTrack(this._track);
  }

  private _remember(screen: Screen): void {
    const m = this.memory;

    switch (screen.id) {
      case 'title':
        m.name = screen.name;
        m.sound = screen.sound;
        m.laps = screen.laps;
        m.role = 'solo';
        m.title = screen;
        break;
      case 'select':
        m.name = screen.name;
        m.car = screen.car;
        m.laps = screen.laps;
        break;
      case 'race':
        m.role = screen.role;
        m.laps = screen.laps;
        break;
      case 'pause':
        m.sound = screen.sound;
        m.role = screen.role;
        break;
      default:
        break;
    }
  }

  private _selectFor(): Extract<Screen, { id: 'select' }> {
    return { id: 'select', name: this.memory.name, car: this.memory.car, laps: this.memory.laps };
  }

  private _route(screen: Screen): void {
    if (!this._laid) {
      this._pending = screen;

      return;
    }
    const wasRacing = this.memory.racing;
    const racing = OVER_RACE.has(screen.id) && (screen.id === 'race' || wasRacing);
    const editing = screen.id === 'editor';
    const leftEditor = !editing && this._editing;

    if (leftEditor) {
      this._editing = false;
      this.actions.editing?.(false);
    } else if (editing) {
      this._editing = true;
    }
    this.memory.racing = racing;
    this._sfx.setRacing(racing);
    if (screen.id === 'race') {
      if (!wasRacing) this._hud?.setVisible(true, screen.role, screen.laps);
      this._hud?.setSpectating(screen.spectating, '');
    } else if (!racing && wasRacing) {
      this._hud?.setVisible(false, this.memory.role, 0);
    }
    if (racing || leftEditor) this._toasts.clear();
    const current = this._current;

    if (current && current.data.id === screen.id) {
      current.update(screen);

      return;
    }
    const next = this._make(screen);

    this._current = next;
    next.mount();
    this._screens.addChild(next.root);
    if (current) void current.exit().then(() => current.destroy());
    void next.enter(current && current.data.id !== 'race' ? EXIT_FADE : 0);
    this._toasts.restack();
  }

  private _make(screen: Screen): ScreenView {
    switch (screen.id) {
      case 'title':
        return new TitleScreen(this, screen);
      case 'select':
        return new SelectScreen(this, screen);
      case 'leaderboard':
        return new LeaderboardScreen(this, screen);
      case 'race':
        return new RaceScreen(this, screen);
      case 'results':
        return new ResultsScreen(this, screen);
      case 'pause':
        return new RaceMenuScreen(this, screen);
      case 'tracks':
        return new TracksScreen(this, screen);
      case 'editor':
        return new EditorScreen(this, screen);
      case 'trackLink':
        return new TrackLinkScreen(this, screen);
    }
  }

  private _refresh(): void {
    if (this._destroyed) return;
    this._current?.relayout();
    this._toasts.relayout();
    if (this._hud && this._lastW > 0 && this._lastH > 0) {
      this._hud.layout(this._lastW, this._lastH, this._lastRes);
    }
  }

  private readonly _onKey = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key.length !== 1 && e.key !== 'Backspace') return;
    const screen = this._current;

    if (screen?.key(e.key)) e.preventDefault();
  };

  private readonly _onPointer = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') this.setInputMode('touch');
    else if (this.kit.keys) {
      this.kit.keys = false;
      this._current?.inputChanged();
    }
  };
}

export const createGameUI: CreateGameUI = (actions) => new NightRunUi(actions);
