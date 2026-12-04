import * as THREE from 'three';
import { applyStaticText, language, setLanguage, tr, type Language } from './i18n';
import { createReferenceCharacter, updateReferenceCharacterWalk } from './art/characters/birdwatcher';
import type { BirdPerception } from './gameplay/birds/contracts';
import { calculateBirdPerception } from './gameplay/birds/perception';
import type { RuntimeBird } from './gameplay/birds/bird-runtime';
import { createBirdFlock } from './gameplay/birds/bird-flock';
import { createBirdCallAudio } from './gameplay/audio/bird-call-audio';
import { createEnvironmentAudio } from './gameplay/audio/environment-audio';
import { createPlayerInputController } from './gameplay/player/player-input';
import { closestFocusIndex, focusDepthRange, focusQualityAt, focusStops } from './gameplay/player/binocular-focus';
import { alertnessRules } from './gameplay/journal/journal-config';
import { createFieldJournal, entryForState } from './gameplay/journal/field-journal';
import { checkShot, ratePhoto, shotProblemText, type ShotMetrics } from './gameplay/journal/photo-rating';
import { createCoach } from './ui/coach';
import { createPlayHud } from './ui/play-hud';
import { gameplayStatusText } from './ui/status-text';
import { renderJournal, renderSummary } from './ui/journal-view';
import { createGameRendering } from './rendering/game-rendering';
import { createWetlandGameplayWorld } from './world/wetland-gameplay-world';
import { stageCoverShot } from './cover-shot';

applyStaticText();
document.querySelectorAll<HTMLButtonElement>('[data-language]').forEach((button) => {
  const choice = button.dataset.language as Language;
  button.setAttribute('aria-pressed', String(choice === language));
  button.addEventListener('click', () => {
    if (choice !== language) setLanguage(choice);
  });
});

const canvas = document.querySelector<HTMLCanvasElement>('#scene');
if (!canvas) throw new Error('Canvas not found');

const gameplayPixelRatio = () => Math.min(window.devicePixelRatio, 1);
const gameRendering = createGameRendering(canvas);
gameRendering.resize(window.innerWidth, window.innerHeight, gameplayPixelRatio());
const { scene, camera } = gameRendering;

const parkWorld = await createWetlandGameplayWorld({
  scene,
  renderer: gameRendering.renderer,
  lighting: gameRendering.lighting,
});
canvas.dataset.world = parkWorld.wetland.field.layoutMap.domainShape === 'ellipse'
  ? 'shared-expanded-wetland'
  : 'shared-park-third-wetland';
canvas.dataset.visualDomain = [
  parkWorld.wetland.field.layoutMap.domainShape,
  parkWorld.wetland.field.width,
  parkWorld.wetland.field.depth,
].join(',');
canvas.dataset.playableDomain = [
  parkWorld.playableDomain.shape,
  parkWorld.playableDomain.width,
  parkWorld.playableDomain.depth,
].join(',');
canvas.dataset.airWallProbe = [
  parkWorld.airWallProbe.visualRingRejected,
  parkWorld.airWallProbe.sweptMovementContained,
  parkWorld.airWallProbe.diagonalMovementContained,
].join(',');
// The old bird-only outline composer redraws the full scene. On the promoted
// wetland, direct rendering preserves the bird materials without duplicating
// the large grass and terrain passes.
gameRendering.setStylizedOutlineEnabled(false);
const { groundLeaves, habitatRegistry } = parkWorld;

const characterVisualScale = 1.35;
const firstPersonEyeHeight = 2.45;
const character = createReferenceCharacter();
const characterSceneYaw = -0.52;
character.scale.setScalar(characterVisualScale);
character.position.copy(parkWorld.spawn);
character.rotation.y = characterSceneYaw;
scene.add(character);

const flock = createBirdFlock({
  scene,
  habitatRegistry,
  grayMagpieInitialNodeId: parkWorld.grayMagpieInitialNodeId,
  sampleHeight: parkWorld.sampleHeight,
  registerStylizedBird: gameRendering.registerStylizedBird,
});
const { blackbirds: blackbirdEntries, blackbirdRuntimes } = flock;
const birdRuntimes = flock.all;
let activeBird: RuntimeBird = blackbirdRuntimes[0];
// Every bird shares the park. The watched bird is the one nearest the centre
// of the view; playtests can restrict it to one species.
let preferredSpeciesId: string | undefined;
// Holds every bird in place while the cover frame is taken.
let birdsFrozen = false;
let frozenWorldTime: number | undefined;
// Depth of field blurs around the bird, so it is off while cover spots are compared.
let depthOfFieldSuppressed = false;
const birdCallAudio = createBirdCallAudio({
  camera,
  blackbirdRoots: blackbirdEntries.map(({ sourceId, root }) => ({ sourceId, root })),
});
const environmentAudio = createEnvironmentAudio();
const gameplayParams = new URLSearchParams(window.location.search);
const pressureScenario = gameplayParams.get('scenario') === 'pressure';
let observerPressure = 0.24;
let vigilance = 0.16;
let birdPerception: BirdPerception = {
  observerDistance: Number.POSITIVE_INFINITY,
  observerApproachSpeed: 0,
  observerFacingDot: 0,
  visualAwareness: 1,
  visualTransmission: 1,
  directAttention: false,
  observerPressure,
};
const journal = createFieldJournal();
const clock = new THREE.Clock();
const gameplayForward = new THREE.Vector3();
const gameplayRight = new THREE.Vector3();
const gameplayMove = new THREE.Vector3();
const gameplayDesiredVelocity = new THREE.Vector3();
const gameplayVelocity = new THREE.Vector3();
const gameplayPreviousPosition = new THREE.Vector3();
const gameplayBirdDirection = new THREE.Vector3();
const birdForward = new THREE.Vector3();
const birdToPlayer = new THREE.Vector3();
const projectedBirdCenter = new THREE.Vector3();
const gameplayLookTarget = new THREE.Vector3();
const gameplayLookDirection = new THREE.Vector3();
const gameplayCameraTarget = new THREE.Vector3();
let binocularRaised = false;
let binocularRaisedLastFrame = false;
type ViewMode = 'first-person' | 'third-person';
let viewMode: ViewMode = 'first-person';
let focusIndex = 10;
let focusDistance: number = focusStops[focusIndex];
let toastTimeout = 0;
let focusLimitTimeout = 0;
let journalOpen = false;
let smoothedCameraYaw = Math.PI;
let smoothedCameraPitch = -0.08;
const frameTimeSamples: number[] = [];
let lastFrameTelemetryAt = 0;

const selectWatchedBird = () => {
  const candidates = birdRuntimes.filter((runtime) => !preferredSpeciesId || runtime.speciesId === preferredSpeciesId);
  let best = candidates[0] ?? activeBird;
  let bestScore = Number.POSITIVE_INFINITY;
  candidates.forEach((runtime) => {
    projectedBirdCenter.copy(runtime.root.position);
    projectedBirdCenter.y += 0.22;
    projectedBirdCenter.project(camera);
    const inView = projectedBirdCenter.z > -1 && projectedBirdCenter.z < 1;
    const screenDistance = Math.hypot(projectedBirdCenter.x, projectedBirdCenter.y);
    const worldDistance = camera.position.distanceTo(runtime.root.position);
    const score = (inView ? 0 : 8)
      + screenDistance * 3
      + Math.min(worldDistance / 80, 1.5)
      - (runtime === activeBird ? 0.45 : 0);
    if (score < bestScore) {
      best = runtime;
      bestScore = score;
    }
  });
  return best;
};

const perceptionForBird = (
  runtime: RuntimeBird,
  moving: boolean,
  directAttention: boolean,
  forcePressure: boolean,
) => {
  const birdRoot = runtime.root;
  const birdDistance = character.position.distanceTo(birdRoot.position);
  gameplayBirdDirection.copy(birdRoot.position).sub(character.position).setY(0);
  if (gameplayBirdDirection.lengthSq() > 0.0001) gameplayBirdDirection.normalize();
  const birdApproachSpeed = moving
    ? Math.max(0, gameplayVelocity.dot(gameplayBirdDirection))
    : 0;
  birdForward.set(Math.sin(birdRoot.rotation.y), 0, Math.cos(birdRoot.rotation.y));
  birdToPlayer.copy(character.position).sub(birdRoot.position).setY(0);
  if (birdToPlayer.lengthSq() > 0.0001) birdToPlayer.normalize();
  const visualTransmission = habitatRegistry.measureVisualTransmission(
    { x: character.position.x, y: character.position.y + 1.2, z: character.position.z },
    { x: birdRoot.position.x, y: birdRoot.position.y + 0.18, z: birdRoot.position.z },
  );
  const perception = calculateBirdPerception({
    observerDistance: forcePressure ? Math.min(birdDistance, 2.2) : birdDistance,
    observerApproachSpeed: forcePressure ? Math.max(birdApproachSpeed, 3) : birdApproachSpeed,
    observerFacingDot: birdForward.dot(birdToPlayer),
    visualTransmission,
    directAttention,
  }, runtime.pressureRules);
  return { perception, visualTransmission };
};

const gameElement = <T extends HTMLElement>(selector: string) => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing gameplay element: ${selector}`);
  return element;
};

const focusRange = gameElement<HTMLInputElement>('#focus-distance');
const locationLabel = gameElement<HTMLElement>('#location-name');
const focusControl = gameElement<HTMLElement>('#focus-control');
const viewToggle = gameElement<HTMLButtonElement>('#view-toggle');
focusRange.max = String(focusStops.length - 1);

const setViewMode = (mode: ViewMode) => {
  viewMode = mode;
  const thirdPerson = mode === 'third-person';
  viewToggle.setAttribute('aria-pressed', String(thirdPerson));
  document.body.classList.toggle('first-person-view', !thirdPerson);
  canvas.dataset.viewMode = mode;
};

viewToggle.addEventListener('click', () => {
  setViewMode(viewMode === 'first-person' ? 'third-person' : 'first-person');
});
window.addEventListener('keydown', (event) => {
  if (event.code !== 'KeyV' || event.repeat || journalOpen || summaryOpen) return;
  setViewMode(viewMode === 'first-person' ? 'third-person' : 'first-person');
});
setViewMode(viewMode);

const focusQualityAtDistance = (targetDistance: number) => focusQualityAt(focusDistance, targetDistance);

const setFocusIndex = (requestedIndex: number, pulseLimit = false) => {
  const nextIndex = THREE.MathUtils.clamp(Math.round(requestedIndex), 0, focusStops.length - 1);
  const unchanged = nextIndex === focusIndex;
  focusIndex = nextIndex;
  focusDistance = focusStops[focusIndex];
  focusRange.value = String(focusIndex);
  focusControl.classList.toggle('at-near', focusIndex === 0);
  focusControl.classList.toggle('at-far', focusIndex === focusStops.length - 1);
  if (!pulseLimit || !unchanged) return;
  const limitClass = focusIndex === 0 ? 'limit-near' : 'limit-far';
  focusControl.classList.remove('limit-near', 'limit-far');
  void focusControl.offsetWidth;
  focusControl.classList.add(limitClass);
  window.clearTimeout(focusLimitTimeout);
  focusLimitTimeout = window.setTimeout(() => focusControl.classList.remove(limitClass), 260);
};

setFocusIndex(focusIndex);

const setGameplayStatus = (message: string) => {
    const status = gameElement<HTMLElement>('#game-status');
  if (status.textContent !== message) status.textContent = message;
};

const showGameToast = (message: string) => {
  const toast = gameElement<HTMLElement>('#game-toast');
  toast.textContent = message;
  toast.classList.add('visible');
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove('visible'), 2200);
};

const journalViewElements = {
  progressTitle: gameElement<HTMLElement>('#journal-progress'),
  stats: gameElement<HTMLElement>('#journal-stats'),
  checklist: gameElement<HTMLElement>('#journal-checklist'),
  photoGrid: gameElement<HTMLElement>('#album-grid'),
  photoEmpty: gameElement<HTMLElement>('#album-empty'),
  toggleCount: gameElement<HTMLOutputElement>('#journal-count'),
};
const summaryElements = {
  root: gameElement<HTMLElement>('#session-summary'),
  kicker: gameElement<HTMLElement>('#summary-kicker'),
  title: gameElement<HTMLElement>('#summary-title'),
  stats: gameElement<HTMLElement>('#summary-stats'),
  photos: gameElement<HTMLElement>('#summary-photos'),
};
const coach = createCoach(gameElement<HTMLElement>('#coach'));
const hud = createPlayHud();
let summaryOpen = false;
let journalEverOpened = false;
let summaryShownForCompletion = false;
let sessionStartedAt: number | undefined;
let secondsMoved = 0;
const previousBirdStates = new Map<RuntimeBird, string>();

const stars = (count: number) => '★'.repeat(count) + '☆'.repeat(3 - count);

const measureShot = (): ShotMetrics => {
  const birdCenter = activeBird.root.position.clone().add(new THREE.Vector3(0, 0.22, 0)).project(camera);
  const distance = camera.position.distanceTo(activeBird.root.position);
  return {
    inFrame: activeBird.root.visible && birdCenter.z > -1 && birdCenter.z < 1
      && Math.abs(birdCenter.x) <= 1 && Math.abs(birdCenter.y) <= 1,
    offCenter: Math.hypot(birdCenter.x, birdCenter.y),
    distance,
    focusQuality: focusQualityAtDistance(distance),
  };
};

const renderJournalView = () => renderJournal(journalViewElements, journal);

const setJournalOpen = (open: boolean) => {
  journalOpen = open;
  if (open) journalEverOpened = true;
  document.body.classList.toggle('journal-open', open);
  if (open) playerInput.setBinocularRaised(false);
  if (open && document.pointerLockElement) document.exitPointerLock();
  const drawer = gameElement<HTMLElement>('#journal-drawer');
  drawer.classList.toggle('open', open);
  drawer.setAttribute('aria-hidden', String(!open));
};

const setSummaryOpen = (open: boolean) => {
  summaryOpen = open;
  if (open) {
    setJournalOpen(false);
    playerInput.setBinocularRaised(false);
    if (document.pointerLockElement) document.exitPointerLock();
    const elapsed = sessionStartedAt === undefined ? 0 : clock.elapsedTime - sessionStartedAt;
    renderSummary(summaryElements, journal, elapsed);
  }
  summaryElements.root.hidden = !open;
  document.body.classList.toggle('summary-open', open);
};

const startNewSession = () => {
  journal.reset();
  summaryShownForCompletion = false;
  sessionStartedAt = clock.elapsedTime;
  renderJournalView();
  setSummaryOpen(false);
  showGameToast(tr('Starting over with an empty journal', '重新开始，笔记已清空'));
};

const setBinocularRaised = (raised: boolean) => {
  if (binocularRaised === raised) return;
  binocularRaised = raised;
  document.body.classList.toggle('binocular-raised', raised);
};

const captureGameplayPhoto = () => {
  if (!binocularRaised) return;
  const state = activeBird.getState();
  const entry = entryForState(activeBird.speciesId, state);
  const rating = ratePhoto(measureShot(), entry?.rare ?? false);

  const photoCanvas = document.createElement('canvas');
  const scale = Math.min(1, 960 / canvas.width);
  photoCanvas.width = Math.max(1, Math.round(canvas.width * scale));
  photoCanvas.height = Math.max(1, Math.round(canvas.height * scale));
  const context = photoCanvas.getContext('2d');
  if (!context) return;
  context.drawImage(canvas, 0, 0, photoCanvas.width, photoCanvas.height);
  const result = journal.addPhoto({
    src: photoCanvas.toDataURL('image/jpeg', 0.82),
    speciesId: activeBird.speciesId,
    state,
    stateLabel: activeBird.getStateLabel(),
    rating,
  });
  renderJournalView();

  const flash = gameElement<HTMLElement>('.capture-flash');
  flash.classList.add('active');
  window.setTimeout(() => flash.classList.remove('active'), 90);
  const { photo } = result;
  if (rating.stars === 0) {
    const problem = shotProblemText[rating.check.problem ?? 'out-of-focus'];
    showGameToast(tr(`Photo saved, but the species is unclear: ${problem.toLowerCase()}`, `照片已保存，但认不出是什么鸟：${problem}`));
  } else if (result.newEntry && result.entry) {
    showGameToast(tr(`New entry: ${photo.speciesName}, ${result.entry.title} ${stars(rating.stars)}`, `新记录：${photo.speciesName} · ${result.entry.title} ${stars(rating.stars)}`));
  } else if (result.improvedEntry && result.entry) {
    showGameToast(tr(`Better shot: ${photo.speciesName}, ${result.entry.title} ${stars(rating.stars)}`, `拍得更好了：${photo.speciesName} · ${result.entry.title} ${stars(rating.stars)}`));
  } else if (result.entry) {
    showGameToast(tr(`${photo.speciesName}, ${result.entry.title} ${stars(rating.stars)} is already in your journal`, `${photo.speciesName} · ${result.entry.title} ${stars(rating.stars)} 已在笔记里`));
  } else {
    showGameToast(tr(`${photo.speciesName}, ${photo.stateLabel} ${stars(rating.stars)} isn't a journal behaviour`, `${photo.speciesName} · ${photo.stateLabel} ${stars(rating.stars)} 不是笔记里的行为`));
  }
  if (journal.getProgress().complete && !summaryShownForCompletion) {
    summaryShownForCompletion = true;
    window.setTimeout(() => setSummaryOpen(true), 1600);
  }
};

const playerInput = createPlayerInputController({
  canvas,
  elements: {
    focusRange,
    touchRoot: gameElement<HTMLElement>('#touch-controls'),
    movePad: gameElement<HTMLElement>('#touch-move-pad'),
    moveKnob: gameElement<HTMLElement>('#touch-move-knob'),
    binocularButton: gameElement<HTMLButtonElement>('#touch-binocular'),
    captureButton: gameElement<HTMLButtonElement>('#touch-capture'),
  },
  isBlocked: () => journalOpen || summaryOpen,
  onJournalToggle: () => {
    if (!summaryOpen) setJournalOpen(!journalOpen);
  },
  onCapture: captureGameplayPhoto,
  onFocusStep: (direction) => {
    setFocusIndex(focusIndex + direction, true);
  },
  onFocusSet: (index) => setFocusIndex(index),
  onBinocularChange: setBinocularRaised,
  onControlStateChange: (active, gameStarted) => {
    const entryScreen = gameElement<HTMLElement>('#entry-screen');
    document.body.classList.toggle('game-started', gameStarted);
    entryScreen.classList.toggle('hidden', gameStarted || active || journalOpen);
  },
});

const isGameStarted = () => document.body.classList.contains('game-started');

const detectStartle = (runtime: RuntimeBird, pressure: number) => {
  const previous = previousBirdStates.get(runtime);
  const state = runtime.getState();
  previousBirdStates.set(runtime, state);
  if (previous === undefined || previous === state || state !== 'takeoff') return;
  if (pressure < alertnessRules.startledPressure || !isGameStarted()) return;
  journal.recordStartled();
  renderJournalView();
  showGameToast(tr(`You startled a ${runtime.label.toLowerCase()}`, `你惊飞了一只${runtime.label}`));
  coach.showTip(
    'startled',
    tr(
      'Birds flee when you rush at them. Approach slowly and stop when the bar under the status turns orange.',
      '冲过去鸟就会飞走。慢慢靠近，状态下方的条变橙色时就停下。',
    ),
    7,
  );
};

const updateGuidance = (
  time: number,
  birdDistance: number,
  audioSnapshot: ReturnType<typeof birdCallAudio.getSnapshot>,
  touchMode: boolean,
) => {
  const started = isGameStarted();
  const overlayOpen = journalOpen || summaryOpen;
  const shot = measureShot();
  const check = checkShot(shot);

  const entry = entryForState(activeBird.speciesId, activeBird.getState());
  hud.renderViewfinder(shot, check, touchMode, {
    label: activeBird.getStateLabel(),
    recordedStars: entry ? journal.bestStars(entry.id) : 'none',
  });
  hud.renderAlertness(
    started && !overlayOpen && activeBird.root.visible && birdDistance < alertnessRules.visibleWithin,
    activeBird.label,
    vigilance,
  );
  hud.noteBirdCalls(audioSnapshot.callCount, audioSnapshot.lastSourceId, time);
  const callCueShown = hud.renderCallCue(
    started && !overlayOpen && !binocularRaised,
    (sourceId) => blackbirdEntries.find((entry) => entry.sourceId === sourceId)?.root,
    camera,
    time,
  );
  if (callCueShown) coach.showTip('call', tr('Hear that? The ♪ marks where the song came from.', '听到了吗？♪ 标出了歌声的方向。'), 5);
  hud.renderControlHints(started && !touchMode, playerInput.isMouseLookActive(), binocularRaised);

  if (!started) return;
  const progress = journal.getProgress();
  coach.update({
    touchMode,
    secondsMoved,
    birdNearby: activeBird.root.visible && birdDistance < 22 && shot.inFrame,
    binocularRaised,
    photosTaken: progress.photos,
    identifiedPhotos: progress.identifiedPhotos,
    journalOpened: journalEverOpened,
  }, time);
  if (journal.countFound('blackbird') >= 2 && journal.countFound('gray-magpie') === 0) {
    coach.showTip('magpie', tr('A gray magpie patrols the high branches. Look up into the canopy.', '有只灰喜鹊在高处的树枝间巡视，抬头看看树冠。'), 8);
  }
};

const updateGameplay = (delta: number, time: number) => {
  const controls = playerInput.getFrame();
  const yawDifference = Math.atan2(
    Math.sin(controls.cameraYaw - smoothedCameraYaw),
    Math.cos(controls.cameraYaw - smoothedCameraYaw),
  );
  const lookResponse = controls.touchMode ? 24 : binocularRaised ? 11 : 18;
  const lookBlend = 1 - Math.exp(-delta * lookResponse);
  smoothedCameraYaw += yawDifference * lookBlend;
  smoothedCameraPitch = THREE.MathUtils.lerp(smoothedCameraPitch, controls.cameraPitch, lookBlend);
  gameplayForward.set(Math.sin(smoothedCameraYaw), 0, Math.cos(smoothedCameraYaw));
  gameplayRight.set(-gameplayForward.z, 0, gameplayForward.x);
  gameplayMove.set(0, 0, 0);
  gameplayMove.addScaledVector(gameplayForward, controls.moveForward);
  gameplayMove.addScaledVector(gameplayRight, controls.moveRight);

  const inputMagnitude = Math.min(1, gameplayMove.length());
  const inputActive = inputMagnitude > 0.01;
  const targetSpeed = (controls.running ? 3.35 : 1.75) * inputMagnitude;
  if (inputActive) gameplayMove.normalize();
  gameplayDesiredVelocity.copy(gameplayMove).multiplyScalar(targetSpeed);
  const movementBlend = 1 - Math.exp(-delta * (inputActive ? 10 : 15));
  gameplayVelocity.lerp(gameplayDesiredVelocity, movementBlend);
  if (!inputActive && gameplayVelocity.lengthSq() < 0.0004) gameplayVelocity.set(0, 0, 0);
  const actualSpeed = gameplayVelocity.length();
  const moving = actualSpeed > 0.025;
  if (moving) {
    gameplayPreviousPosition.copy(character.position);
    character.position.addScaledVector(gameplayVelocity, delta);
    character.rotation.y = THREE.MathUtils.lerp(
      character.rotation.y,
      Math.atan2(gameplayVelocity.x, gameplayVelocity.z),
      1 - Math.exp(-delta * 13),
    );
    parkWorld.resolvePlayerMovement(gameplayPreviousPosition, character.position);
  }
  // Keep the legacy entry point available for non-moving/spawn corrections;
  // moving frames use the swept resolver above so shore and obstacle contact
  // slides instead of teleporting toward a fixed radial sample.
  if (!moving) parkWorld.constrainPlayerPosition(character.position);
  character.position.y = parkWorld.sampleHeight(character.position.x, character.position.z);
  const location = parkWorld.locationAt(character.position);
  const locationName = location === 'wetland-shore'
    ? tr('Lakeshore', '湖岸')
    : location === 'wetland-path' ? tr('Wetland path', '湿地小径') : tr('Meadow', '草地');
  if (locationLabel.textContent !== locationName) locationLabel.textContent = locationName;
  canvas.dataset.location = location;
  updateReferenceCharacterWalk(character, moving, actualSpeed, delta, time);
  if (moving) secondsMoved += delta;

  activeBird = selectWatchedBird();
  let visualTransmission = 1;
  birdRuntimes.forEach((runtime) => {
    const isActive = runtime === activeBird;
    const result = perceptionForBird(
      runtime,
      moving,
      binocularRaised && isActive,
      pressureScenario && isActive,
    );
    if (birdsFrozen) {
      if (isActive) {
        birdPerception = result.perception;
        visualTransmission = result.visualTransmission;
      }
      return;
    }
    runtime.update(time, delta, result.perception, character.position);
    detectStartle(runtime, result.perception.observerPressure);
    if (runtime.speciesId === 'blackbird') {
      const state = runtime.getState();
      runtime.setDrive('forage', Math.max(
        0.20,
        runtime.getDrive('forage') + delta * (state === 'forage' || state === 'peck' ? -0.10 : 0.018),
      ));
    }
    if (!isActive) return;
    birdPerception = result.perception;
    visualTransmission = result.visualTransmission;
  });
  observerPressure = birdPerception.observerPressure;
  const birdRoot = activeBird.root;
  const birdDistance = character.position.distanceTo(birdRoot.position);
  const runtimeSelection = activeBird.getLastSelection();
  canvas.dataset.species = activeBird.speciesId;
  canvas.dataset.state = activeBird.getState();
  canvas.dataset.habitatNode = activeBird.getHabitatNode().id;
  canvas.dataset.visualTransmission = visualTransmission.toFixed(3);
  canvas.dataset.targetNode = runtimeSelection?.node.id ?? '';
  canvas.dataset.crossTree = String(runtimeSelection?.crossTree ?? false);
  canvas.dataset.targetScore = runtimeSelection?.score.toFixed(3) ?? '';
  canvas.dataset.birdPosition = [activeBird.root.position.x, activeBird.root.position.y, activeBird.root.position.z]
    .map((value) => value.toFixed(3))
    .join(',');
  canvas.dataset.playerPosition = [character.position.x, character.position.y, character.position.z]
    .map((value) => value.toFixed(3))
    .join(',');
  canvas.dataset.playerWalkable = String(parkWorld.isWalkable(
    character.position.x,
    character.position.z,
  ));
  canvas.dataset.cameraYaw = smoothedCameraYaw.toFixed(3);
  canvas.dataset.cameraPitch = controls.cameraPitch.toFixed(3);
  canvas.dataset.cameraDistance = controls.cameraDistance.toFixed(2);
  canvas.dataset.moveInput = `${controls.moveRight.toFixed(2)},${controls.moveForward.toFixed(2)}`;
  canvas.dataset.viewMode = viewMode;
  canvas.dataset.inputMode = controls.touchMode ? 'touch' : 'desktop';
  canvas.dataset.blackbirdCount = String(blackbirdRuntimes.length);
  canvas.dataset.visibleBlackbirdCount = String(
    blackbirdRuntimes.filter((runtime) => runtime.root.visible).length,
  );
  canvas.dataset.blackbirdStates = blackbirdEntries
    .map(({ sourceId, runtime }) => `${sourceId}:${runtime.getState()}@${runtime.getHabitatNode().id}`)
    .join('|');
  canvas.dataset.blackbirdTargets = blackbirdEntries
    .map(({ sourceId, runtime }) => `${sourceId}@${runtime.getTargetHabitatNode()?.id ?? ''}`)
    .join('|');

  const leavingBinocular = binocularRaisedLastFrame && !binocularRaised;
  const targetFov = binocularRaised ? 8 : 48;
  camera.fov = leavingBinocular
    ? targetFov
    : THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.exp(-delta * 12));
  camera.updateProjectionMatrix();
  canvas.dataset.cameraFov = camera.fov.toFixed(2);
  gameplayLookDirection.set(
    Math.sin(smoothedCameraYaw) * Math.cos(smoothedCameraPitch),
    Math.sin(smoothedCameraPitch),
    Math.cos(smoothedCameraYaw) * Math.cos(smoothedCameraPitch),
  );
  if (binocularRaised || viewMode === 'first-person') {
    character.visible = false;
    camera.position.copy(character.position).add(new THREE.Vector3(0, firstPersonEyeHeight, 0));
    gameplayLookTarget
      .copy(camera.position)
      .addScaledVector(gameplayLookDirection, 10);
    camera.lookAt(gameplayLookTarget);
  } else {
    character.visible = true;
    // High and to the right, so the birdwatcher sits low-left of the reticle
    // instead of covering it.
    const followDistance = controls.cameraDistance * 1.5;
    const cameraHeight = 2.6 + followDistance * 0.26;
    const shoulderOffset = controls.touchMode ? 1.7 : 1.6;
    gameplayCameraTarget.set(character.position.x, character.position.y, character.position.z)
      .addScaledVector(gameplayForward, -followDistance)
      .addScaledVector(gameplayRight, shoulderOffset)
      .add(new THREE.Vector3(0, cameraHeight, 0));
    if (leavingBinocular) camera.position.copy(gameplayCameraTarget);
    else camera.position.lerp(gameplayCameraTarget, 1 - Math.exp(-delta * 10));
    gameplayLookTarget.copy(camera.position).addScaledVector(gameplayLookDirection, 10);
    camera.lookAt(gameplayLookTarget);
  }
  binocularRaisedLastFrame = binocularRaised;

  const opticalDistance = camera.position.distanceTo(birdRoot.position);
  const focusQuality = focusQualityAtDistance(opticalDistance);
  const focusRangeState = focusDepthRange(focusDistance);
  gameRendering.setBinocularDepthOfField({
    enabled: binocularRaised && !depthOfFieldSuppressed,
    focusDistance,
    clearHalfWidth: focusRangeState.clearHalfWidth,
    featherWidth: focusRangeState.featherWidth,
    maxBlurPixels: 5.2,
  });
  const depthOfFieldSnapshot = gameRendering.getBinocularDepthOfFieldSnapshot();
  focusControl.style.setProperty('--focus-quality', Math.max(0.08, focusQuality).toFixed(3));
  canvas.dataset.focusIndex = String(focusIndex);
  canvas.dataset.focusDistance = focusDistance.toFixed(1);
  canvas.dataset.focusQuality = focusQuality.toFixed(3);
  canvas.dataset.focusLimit = focusIndex === 0 ? 'near' : focusIndex === focusStops.length - 1 ? 'far' : '';
  canvas.dataset.focusDofEnabled = String(depthOfFieldSnapshot.enabled);
  canvas.dataset.focusDofClearHalfWidth = depthOfFieldSnapshot.clearHalfWidth.toFixed(2);
  canvas.dataset.focusDofFeatherWidth = depthOfFieldSnapshot.featherWidth.toFixed(2);
  canvas.dataset.focusDofDepthSize = `${depthOfFieldSnapshot.depthWidth}x${depthOfFieldSnapshot.depthHeight}`;

  const activeState = activeBird.getState();
  birdCallAudio.update({
    time,
    sources: blackbirdEntries.map(({ sourceId, runtime }) => ({
      sourceId,
      state: runtime.getState(),
      habitatKind: runtime.getHabitatNode().kind,
    })),
  });
  const audioSnapshot = birdCallAudio.getSnapshot();
  canvas.dataset.birdAudioState = audioSnapshot.contextState;
  canvas.dataset.birdCallCount = String(audioSnapshot.callCount);
  canvas.dataset.birdCallKind = audioSnapshot.lastCallKind ?? '';
  canvas.dataset.birdCallSource = audioSnapshot.lastSourceId ?? '';
  canvas.dataset.birdCallEligibleCount = String(audioSnapshot.eligibleSourceCount);
  canvas.dataset.birdCallHabitat = audioSnapshot.activeHabitatKind ?? '';
  canvas.dataset.birdCallEligible = String(audioSnapshot.eligible);
  canvas.dataset.birdCallDistance = audioSnapshot.lastCallDistance?.toFixed(2) ?? '';
  environmentAudio.update({
    time,
    delta,
    movementSpeed: actualSpeed,
    moving,
    location,
  });
  const environmentSnapshot = environmentAudio.getSnapshot();
  canvas.dataset.environmentAudioState = environmentSnapshot.contextState;
  canvas.dataset.environmentAudioLoaded = String(environmentSnapshot.loaded);
  canvas.dataset.footstepCount = String(environmentSnapshot.footstepCount);
  canvas.dataset.footstepSurface = environmentSnapshot.lastFootstepSurface ?? '';
  canvas.dataset.shoreWaterCount = String(environmentSnapshot.waterEventCount);
  canvas.dataset.shoreWaterClip = environmentSnapshot.lastWaterClip?.toString() ?? '';
  setGameplayStatus(gameplayStatusText({
    location,
    birdDistance,
    birdLabel: activeBird.label,
    birdState: activeState,
    birdStateLabel: activeBird.getStateLabel(),
    flyingToAnotherTree: activeBird.getLastSelection()?.crossTree ?? false,
    binocularRaised,
    focusQuality,
  }));
  updateGuidance(time, birdDistance, audioSnapshot, controls.touchMode);
};

character.position.copy(parkWorld.spawn);
character.position.y = parkWorld.sampleHeight(character.position.x, character.position.z);
character.rotation.y = Math.PI;
camera.position.set(
  character.position.x,
  character.position.y + firstPersonEyeHeight,
  character.position.z,
);
setFocusIndex(closestFocusIndex(12));

const enterButton = gameElement<HTMLButtonElement>('#enter-park');
enterButton.disabled = false;
enterButton.textContent = tr('Enter the park', '走进公园');
enterButton.addEventListener('click', () => {
  void birdCallAudio.unlock();
  void environmentAudio.unlock();
  sessionStartedAt ??= clock.elapsedTime;
  gameElement<HTMLElement>('#entry-screen').classList.add('hidden');
  playerInput.start();
});
const requestedSpecies = gameplayParams.get('species');
if (requestedSpecies && birdRuntimes.some((candidate) => candidate.speciesId === requestedSpecies)) {
  preferredSpeciesId = requestedSpecies;
}
Object.assign(window, {
  __BIRD_GAME__: {
    getSnapshot: () => {
      const selection = activeBird.getLastSelection();
      return {
        speciesId: activeBird.speciesId,
        speciesLabel: activeBird.label,
        state: activeBird.getState(),
        stateLabel: activeBird.getStateLabel(),
        habitatNodeId: activeBird.getHabitatNode().id,
        position: activeBird.root.position.toArray(),
        perception: birdPerception,
        audio: birdCallAudio.getSnapshot(),
        selection: selection ? {
          nodeId: selection.node.id,
          score: selection.score,
          observerDistance: selection.observerDistance,
          heightGain: selection.heightGain,
          visualTransmission: selection.visualTransmission,
          crossTree: selection.crossTree,
        } : null,
        viewMode,
        cameraPosition: camera.position.toArray(),
        playerPosition: character.position.toArray(),
        world: parkWorld.wetland.field.layoutMap.domainShape === 'ellipse'
          ? 'shared-expanded-wetland'
          : 'shared-park-third-wetland',
        visualDomain: {
          shape: parkWorld.wetland.field.layoutMap.domainShape,
          width: parkWorld.wetland.field.width,
          depth: parkWorld.wetland.field.depth,
        },
        playableDomain: parkWorld.playableDomain,
        playerWalkable: parkWorld.isWalkable(character.position.x, character.position.z),
        blackbirds: blackbirdEntries.map(({ sourceId, runtime, initialNodeId }) => ({
          sourceId,
          initialNodeId,
          state: runtime.getState(),
          habitatNodeId: runtime.getHabitatNode().id,
          targetHabitatNodeId: runtime.getTargetHabitatNode()?.id,
          position: runtime.root.position.toArray(),
          visible: runtime.root.visible,
        })),
        trees: parkWorld.habitatProviderIds.filter((providerId) => providerId !== 'wetland-floor').map((providerId) => ({
          providerId,
          nodes: habitatRegistry.getProviderNodes(providerId).map((node) => ({
            id: node.id,
            level: node.level,
            position: [node.position.x, node.position.y, node.position.z],
            exposure: 'structuralExposure' in node ? node.structuralExposure : null,
            treeHeight: 'treeHeight' in node ? node.treeHeight : null,
          })),
        })),
      };
    },
    // Restricts the watched bird to one species; pass '' to watch any bird.
    setSpecies: (speciesId: string) => {
      preferredSpeciesId = speciesId || undefined;
      activeBird = selectWatchedBird();
    },
    setObserverPosition: (x: number, z: number) => {
      character.position.x = x;
      character.position.z = z;
      parkWorld.constrainPlayerPosition(character.position);
    },
    setFocusIndex: (index: number) => setFocusIndex(index),
    // Points the view at the watched bird and focuses on it (for playtests).
    aimAtActiveBird: () => {
      const eye = character.position.clone().add(new THREE.Vector3(0, firstPersonEyeHeight, 0));
      const toBird = activeBird.root.position.clone().add(new THREE.Vector3(0, 0.22, 0)).sub(eye);
      playerInput.setLook(
        Math.atan2(toBird.x, toBird.z),
        Math.atan2(toBird.y, Math.hypot(toBird.x, toBird.z)),
      );
      setFocusIndex(closestFocusIndex(toBird.length()));
    },
    getJournal: () => ({ progress: journal.getProgress(), coach: gameElement<HTMLElement>('#coach').textContent }),
  },
});
const watchBird = (bird: RuntimeBird) => {
  preferredSpeciesId = bird.speciesId;
  activeBird = bird;
  const eye = character.position.clone().add(new THREE.Vector3(0, firstPersonEyeHeight, 0));
  const toBird = bird.root.position.clone().add(new THREE.Vector3(0, 0.22, 0)).sub(eye);
  playerInput.setLook(Math.atan2(toBird.x, toBird.z), Math.atan2(toBird.y, Math.hypot(toBird.x, toBird.z)));
  setFocusIndex(closestFocusIndex(toBird.length()));
};
if (gameplayParams.has('cover')) {
  void stageCoverShot({
    canvas,
    blackbirds: blackbirdRuntimes,
    eyeHeight: firstPersonEyeHeight,
    isWalkable: parkWorld.isWalkable,
    sampleHeight: parkWorld.sampleHeight,
    startWithoutChrome: () => {
      document.body.classList.add('cover-shot', 'game-started');
      document.body.insertAdjacentHTML('beforeend', '<h1 class="cover-title">Wetland<br>Birdwatching</h1>');
      gameElement<HTMLElement>('#entry-screen').classList.add('hidden');
    },
    freeze: () => { birdsFrozen = true; },
    setDepthOfField: (enabled) => { depthOfFieldSuppressed = !enabled; },
    raiseBinoculars: () => playerInput.setBinocularRaised(true),
    placeObserver: (x, z, yaw, pitch) => {
      character.position.set(x, parkWorld.sampleHeight(x, z), z);
      playerInput.setLook(yaw, pitch);
      smoothedCameraYaw = yaw;
      smoothedCameraPitch = pitch;
    },
    watch: watchBird,
  });
}

gameElement<HTMLButtonElement>('#journal-toggle').addEventListener('click', () => setJournalOpen(true));
gameElement<HTMLButtonElement>('#journal-close').addEventListener('click', () => setJournalOpen(false));
gameElement<HTMLButtonElement>('#journal-finish').addEventListener('click', () => setSummaryOpen(true));
gameElement<HTMLButtonElement>('#summary-continue').addEventListener('click', () => setSummaryOpen(false));
gameElement<HTMLButtonElement>('#summary-restart').addEventListener('click', startNewSession);
window.addEventListener('keydown', (event) => {
  if (event.code !== 'Escape') return;
  if (summaryOpen) setSummaryOpen(false);
  else if (journalOpen) setJournalOpen(false);
});
renderJournalView();

const animate = () => {
  const rawDelta = clock.getDelta();
  const delta = Math.min(rawDelta, 0.05);
  const time = clock.elapsedTime;
  frameTimeSamples.push(rawDelta * 1000);
  if (frameTimeSamples.length > 180) frameTimeSamples.shift();
  if (time - lastFrameTelemetryAt >= 1 && frameTimeSamples.length >= 30) {
    const sortedFrameTimes = [...frameTimeSamples].sort((a, b) => a - b);
    const meanFrameTime = frameTimeSamples.reduce((sum, value) => sum + value, 0) / frameTimeSamples.length;
    canvas.dataset.frameMsMean = meanFrameTime.toFixed(1);
    canvas.dataset.frameMsP95 = (sortedFrameTimes[Math.floor(sortedFrameTimes.length * 0.95)] ?? 0).toFixed(1);
    canvas.dataset.longFrameRatio = (
      frameTimeSamples.filter((value) => value > 25).length / frameTimeSamples.length
    ).toFixed(3);
    lastFrameTelemetryAt = time;
  }
  updateGameplay(delta, time);
  // While frozen for the cover, the wind stops too so leaves hold still.
  if (birdsFrozen) frozenWorldTime ??= time;
  const wetlandWind = parkWorld.update(frozenWorldTime ?? time, camera);
  canvas.dataset.windStrength = wetlandWind.strength.toFixed(3);
  canvas.dataset.windSpeed = wetlandWind.speed.toFixed(3);
  canvas.dataset.windDirection = wetlandWind.direction.toArray().map((value) => value.toFixed(3)).join(',');
  const vigilanceResponse = observerPressure > vigilance ? 4.5 : 1.25;
  vigilance = THREE.MathUtils.lerp(vigilance, observerPressure, 1 - Math.exp(-delta * vigilanceResponse));
  const activeState = activeBird.getState();
  const leafActivity = activeBird.speciesId === 'blackbird'
    && (activeState === 'forage' || activeState === 'peck') ? 1 : 0;
  groundLeaves.forEach((leaf, index) => {
    const base = leaf.userData.basePosition as THREE.Vector3;
    const distance = Math.hypot(base.x - activeBird.root.position.x, base.z - activeBird.root.position.z);
    const influence = leafActivity * THREE.MathUtils.clamp(1 - distance / 0.62, 0, 1);
    const flutter = Math.sin(time * 8 + index * 1.7);
    leaf.position.set(base.x + influence * flutter * 0.025, base.y + influence * Math.max(0, flutter) * 0.055, base.z + influence * Math.cos(time * 7 + index) * 0.025);
    leaf.rotation.set(-Math.PI / 2 + influence * flutter * 0.16, influence * Math.cos(time * 6 + index) * 0.12, leaf.userData.baseRotation + influence * flutter * 0.16);
  });
  parkWorld.updateFinalGroundColor(gameRendering.renderer, scene);
  gameRendering.render(() => parkWorld.render(camera));
  requestAnimationFrame(animate);
};
animate();

window.addEventListener('resize', () => {
  gameRendering.resize(window.innerWidth, window.innerHeight, gameplayPixelRatio());
});

declare global {
  interface Window {
    __BIRD_GAME__?: {
      getSnapshot: () => unknown;
      setSpecies: (speciesId: string) => void;
      setObserverPosition: (x: number, z: number) => void;
      setFocusIndex: (index: number) => void;
      aimAtActiveBird: () => void;
      getJournal: () => unknown;
    };
  }
}
