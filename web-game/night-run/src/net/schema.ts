/**
 * Pure TypeScript race state for Night Run's in-tab solo races (replaces @colyseus/schema).
 */

export class Pose {
  public t = 0;
  public x = 0;
  public y = 0;
  public z = 0;
  public yaw = 0;
  public pitch = 0;
  public roll = 0;
  public speed = 0;
  public steer = 0;
  public drift = 0;
  public charge = 0;
  public boosting = false;
}

export class Seat {
  public name = '';
  public car = 0;
  public ready = false;
  public isBot = false;
  public connected = true;
  public spectator = false;
  public grid = 0;
  public lap = 0;
  public progress = 0;
  public bestLap = 0;
  public lastLap = 0;
  public finishTime = 0;
  public rank = 0;
  public pose = new Pose();
}

export class Result {
  public id = '';
  public name = '';
  public car = 0;
  public isBot = false;
  public time = 0;
  public bestLap = 0;
  public projected = false;
}

export type Phase = 'lobby' | 'countdown' | 'racing' | 'results';

export class RaceState {
  public code = '';
  public phase: Phase = 'lobby';
  public laps = 3;
  public track = '';
  public trackName = '';
  public hostId = '';
  public race = 0;
  public goAt = 0;
  public endAt = 0;
  public lobbyAt = 0;
  public paused = false;
  public joining = 0;
  public readonly racers = new Map<string, Seat>();
  public readonly results: Result[] = [];
}
