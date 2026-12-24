/**
 * `window.__net` test hooks for single-player harnesses.
 */

import type { Flow } from '../Flow';
import { extendTestHook } from '../testHooks';

export const netSwitches = {
  dropProto: false,
  failNextTrack: false,
};

export function installNetHooks(flow: Flow): void {
  extendTestHook('__net', {
    get track() {
      const state = flow.session?.state;
      return state ? { code: state.track, name: state.trackName } : null;
    },
    setTrack(code: string, name = ''): void {
      flow.session?.setTrack(code, name);
    },
    setReady(ready: boolean): void {
      flow.session?.setReady(ready);
    },
    start(force = false): void {
      flow.session?.start(force);
    },
    dropProto(): void {
      netSwitches.dropProto = true;
    },
    simulateDrop(ms: number): void {
      flow.session?.simulateDrop(ms);
    },
    failNextTrack(): void {
      netSwitches.failNextTrack = true;
    },
  });
}
