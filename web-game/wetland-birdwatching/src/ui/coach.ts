import { tr } from '../i18n';

// Contextual tutorial: one short instruction at a time, shown when it is
// relevant and retired as soon as the player has done it. Focusing and the
// shutter are explained by the hint under the viewfinder ring instead.

type CoachContext = Readonly<{
  touchMode: boolean;
  secondsMoved: number;
  birdNearby: boolean;
  binocularRaised: boolean;
  photosTaken: number;
  identifiedPhotos: number;
  journalOpened: boolean;
}>;

type CoachStep = Readonly<{
  id: string;
  // Shown only while this holds; the step waits (silently) otherwise.
  when: (context: CoachContext) => boolean;
  done: (context: CoachContext) => boolean;
  text: (context: CoachContext) => string;
}>;

const steps: readonly CoachStep[] = [
  {
    id: 'explore',
    when: () => true,
    done: (context) => context.secondsMoved > 2 || context.birdNearby,
    text: (context) => context.touchMode
      ? tr('Walk with the left stick. Listen for birdsong and follow it.', '用左摇杆行走，听到鸟叫就循声找过去。')
      : tr('Walk with WASD and look with the mouse. Listen for birdsong and follow it.', '用 WASD 行走，鼠标环顾，听到鸟叫就循声找过去。'),
  },
  {
    id: 'raise',
    when: (context) => context.birdNearby && !context.binocularRaised,
    done: (context) => context.binocularRaised || context.photosTaken > 0,
    text: (context) => context.touchMode
      ? tr('A bird is nearby. Tap Binoculars to watch it.', '附近有鸟。点「望远镜」观察它。')
      : tr('A bird is nearby. Right-click or press B to raise your binoculars.', '附近有鸟。按右键或 B 举起望远镜。'),
  },
  {
    id: 'journal',
    when: (context) => context.identifiedPhotos > 0 && !context.binocularRaised,
    done: (context) => context.journalOpened,
    text: (context) => context.touchMode
      ? tr('That photo went into your journal. Open it to see what is left to find.', '照片已记进笔记。打开笔记看看还缺什么。')
      : tr('That photo went into your journal. Press J to see what is left to find.', '照片已记进笔记。按 J 看看还缺什么。'),
  },
];

export const createCoach = (element: HTMLElement) => {
  let stepIndex = 0;
  // Tips wait while a tutorial step is showing; their timer starts on display.
  const pendingTips: { text: string; seconds: number }[] = [];
  let tip: { text: string; until: number } | undefined;
  const shownTips = new Set<string>();
  let rendered = '';

  const render = (text: string) => {
    if (text === rendered) return;
    rendered = text;
    element.textContent = text;
    element.classList.toggle('visible', text.length > 0);
  };

  return {
    update: (context: CoachContext, now: number) => {
      while (stepIndex < steps.length && steps[stepIndex].done(context)) stepIndex += 1;
      const step = steps[stepIndex];
      if (step && step.when(context)) {
        render(step.text(context));
        return;
      }
      if (tip && now > tip.until) tip = undefined;
      if (!tip && pendingTips.length > 0) {
        const next = pendingTips.shift()!;
        tip = { text: next.text, until: now + next.seconds };
      }
      render(tip?.text ?? '');
    },
    // A one-off tip, shown at most once per session for each id.
    showTip: (id: string, text: string, seconds = 6) => {
      if (shownTips.has(id)) return;
      shownTips.add(id);
      pendingTips.push({ text, seconds });
    },
  };
};
