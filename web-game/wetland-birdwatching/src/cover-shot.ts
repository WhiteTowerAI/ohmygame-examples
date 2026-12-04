import * as THREE from 'three';
import type { RuntimeBird } from './gameplay/birds/bird-runtime';

// `?cover` stages the frame used as the example's cover: a real binocular view
// of a blackbird perched in a tree, without text. The examples repository's
// scripts/capture-cover.mjs waits for data-cover-ready on <html>, then takes
// the screenshot.

export type CoverShotOptions = Readonly<{
  canvas: HTMLCanvasElement;
  blackbirds: readonly RuntimeBird[];
  eyeHeight: number;
  isWalkable: (x: number, z: number) => boolean;
  sampleHeight: (x: number, z: number) => number;
  // Starts play without the entry screen and hides all text.
  startWithoutChrome: () => void;
  // Holds every bird and the wind still.
  freeze: () => void;
  setDepthOfField: (enabled: boolean) => void;
  raiseBinoculars: () => void;
  // Moves the observer and points the view, without camera smoothing.
  placeObserver: (x: number, z: number, yaw: number, pitch: number) => void;
  // Keeps the view on the bird and focuses on it.
  watch: (bird: RuntimeBird) => void;
}>;

type Spot = { bird: RuntimeBird; x: number; z: number; yaw: number; pitch: number; score: number };

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));
const nextFrames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
const birdCentre = (bird: RuntimeBird) => bird.root.position.clone().add(new THREE.Vector3(0, 0.22, 0));

export const stageCoverShot = async (options: CoverShotOptions) => {
  options.startWithoutChrome();

  // Wait for blackbirds to settle in trees.
  const perched = () => options.blackbirds.filter((bird) => ['sing', 'perch'].includes(bird.getState())
    && bird.getHabitatNode().kind === 'perch');
  for (let attempt = 0; attempt < 240 && perched().length < 3; attempt += 1) await wait(250);
  options.freeze();

  // Candidate spots around each perched bird: walkable, a gentle upward look
  // and a side-on view of the bird.
  const spots: Spot[] = [];
  const birdForward = new THREE.Vector3();
  const toObserver = new THREE.Vector3();
  const candidates = perched().length > 0 ? perched() : options.blackbirds.slice(0, 1);
  for (const bird of candidates) {
    const target = birdCentre(bird);
    birdForward.set(Math.sin(bird.root.rotation.y), 0, Math.cos(bird.root.rotation.y));
    for (const distance of [10, 13, 16]) {
      for (let step = 0; step < 16; step += 1) {
        const angle = (step / 16) * Math.PI * 2;
        const x = target.x + Math.sin(angle) * distance;
        const z = target.z + Math.cos(angle) * distance;
        if (!options.isWalkable(x, z)) continue;
        const toBird = target.clone().sub(new THREE.Vector3(x, options.sampleHeight(x, z) + options.eyeHeight, z));
        const pitch = Math.atan2(toBird.y, Math.hypot(toBird.x, toBird.z));
        if (pitch > 0.7) continue;
        toObserver.set(x - target.x, 0, z - target.z).normalize();
        const sideOn = 1 - Math.abs(birdForward.dot(toObserver));
        spots.push({ bird, x, z, yaw: Math.atan2(toBird.x, toBird.z), pitch, score: sideOn - Math.abs(pitch - 0.3) - distance * 0.02 });
      }
    }
  }
  spots.sort((left, right) => right.score - left.score);

  // Leaves are drawn in shaders, so rays can't see them. Render the best
  // spots instead: the bird's visible pixels are those that change when it is
  // hidden. Depth of field is off meanwhile, as it blurs around the bird.
  const probe = document.createElement('canvas');
  probe.width = 160;
  probe.height = 90;
  const probeContext = probe.getContext('2d', { willReadFrequently: true });
  const readCentre = () => {
    probeContext?.drawImage(options.canvas, 0, 0, probe.width, probe.height);
    return probeContext?.getImageData(60, 25, 40, 40).data;
  };
  const view = (spot: Spot) => options.placeObserver(spot.x, spot.z, spot.yaw, spot.pitch);
  options.raiseBinoculars();
  options.setDepthOfField(false);
  await wait(800);
  let best: Spot | undefined;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const spot of spots.slice(0, 36)) {
    view(spot);
    await nextFrames();
    await nextFrames();
    const withBird = readCentre();
    spot.bird.root.visible = false;
    await nextFrames();
    const withoutBird = readCentre();
    spot.bird.root.visible = true;
    if (!withBird || !withoutBird) break;
    let changed = 0;
    for (let index = 0; index < withBird.length; index += 4) {
      const difference = Math.abs(withBird[index] - withoutBird[index])
        + Math.abs(withBird[index + 1] - withoutBird[index + 1])
        + Math.abs(withBird[index + 2] - withoutBird[index + 2]);
      if (difference > 40) changed += 1;
    }
    const score = changed / (withBird.length / 4) + spot.score * 0.15;
    if (score > bestScore) {
      bestScore = score;
      best = spot;
    }
  }
  options.setDepthOfField(true);

  if (best) view(best);
  const bird = best?.bird ?? options.blackbirds[0];
  for (let frame = 0; frame < 25; frame += 1) {
    options.watch(bird);
    await wait(100);
  }
  document.documentElement.dataset.coverReady = 'true';
};
