import type { Mesh3D, PointLight, SpotLight } from '@pixi/3d';
import { Container3D } from '@pixi/3d';
import type { Texture } from 'pixi.js';

import type { Occluders } from '../Occluders';
import type { Route } from '../race/route';
import type { VenuePlan } from '../track/plan';
import type { LensFx } from './LensFx';
import { createHaloTexture, createLamp, createLampTexture, Floodlights } from './set/Floodlights';
import { createSpill, Neon } from './set/Neon';
import { WetTrack } from './set/WetTrack';

/** The set's lights, on every track: six lamps for the floodlight towers, and three neon spills. */
const LAMPS = 6;
const SPILLS = 3;

/**
 * The track at night, in the rain: soaked surfaces, floodlight towers with light shafts, and neon along the barriers,
 * round the finish arch and in a light tunnel over a straight.
 */
export class NightSet {
  private readonly _parent: Container3D;
  private readonly _fx: LensFx;
  private readonly _lights = new Container3D({ label: 'set-lights' });
  private readonly _lamps: SpotLight[] = [];
  private readonly _spills: PointLight[] = [];
  private readonly _art: { readonly lamp: Texture; readonly halo: Texture };
  private _wet: WetTrack | null = null;
  private _floodlights: Floodlights | null = null;
  private _neon: Neon | null = null;
  private _time = 0;

  constructor(parent: Container3D, fx: LensFx) {
    for (let i = 0; i < LAMPS; i++) this._lamps.push(this._lights.addChild(createLamp()));
    for (let i = 0; i < SPILLS; i++) this._spills.push(this._lights.addChild(createSpill()));

    this._art = { lamp: createLampTexture(), halo: createHaloTexture() };

    parent.addChild(this._lights);
    this._parent = parent;
    this._fx = fx;
  }

  public get lightCount(): number {
    return LAMPS + SPILLS;
  }

  public get lightTowers(): readonly number[] {
    return this._floodlights?.lightTowers ?? this._lamps.map(() => -1);
  }

  public build(
    track: { readonly group: Container3D; readonly ground: Mesh3D },
    route: Route,
    plan: VenuePlan,
    occluders: Occluders,
  ): void {
    this.teardown();
    this._wet = new WetTrack(track.group, track.ground);
    this._floodlights = new Floodlights(this._parent, this._fx, occluders, route, plan.towers, this._lamps, this._art);
    this._neon = new Neon(this._parent, occluders, route, plan.gantries, plan.flickerGantry, this._spills);
  }

  public teardown(): void {
    this._wet?.destroy();
    this._floodlights?.destroy();
    this._neon?.destroy();
    this._wet = null;
    this._floodlights = null;
    this._neon = null;
  }

  public update(dt: number, x: number, z: number, focusS: number): void {
    this._time += dt;

    if (this._wet) {
      this._wet.time = this._time;
      this._wet.update();
    }

    this._floodlights?.update(dt, x, z, focusS);
    this._neon?.update(this._time);
  }

  public celebrate(): void {
    // Fireworks and arch neon handle celebration without third-party billboard logos.
  }

  public destroy(): void {
    this.teardown();
    this._lights.destroy({ children: true });

    for (const texture of Object.values(this._art)) texture.destroy(true);
  }
}
