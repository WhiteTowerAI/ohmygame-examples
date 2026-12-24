import type { Container } from 'pixi.js';

import type { CarColor, Role, Screen, UiActions } from '../contract';
import type { UiKit } from '../kit/kit';
import type { MenuToast } from '../kit/ToastStack';

export interface UiMemory {
  name: string;
  sound: boolean;
  car: CarColor;
  laps: number;
  role: Role;
  racing: boolean;
  title: Extract<Screen, { id: 'title' }> | null;
}

export interface ScreenHost {
  readonly kit: UiKit;
  readonly actions: UiActions;
  readonly memory: UiMemory;
  showLocal(screen: Screen, replace?: boolean): void;
  openSelect(): void;
  backLocal(): boolean;
  titleScreen(): Extract<Screen, { id: 'title' }>;
  toast(toast: MenuToast): void;
  setSound(on: boolean): void;
  flash(alpha: number, duration: number): void;
  readonly fx: Container;
  confetti(x: number, y: number, color: string, count?: number, spread?: number): void;
}
