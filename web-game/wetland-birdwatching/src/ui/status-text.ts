import { language, tr } from '../i18n';

// The one-line status under the location name, describing what the watched
// bird is doing from the player's point of view.
export type StatusContext = Readonly<{
  location: string;
  birdDistance: number;
  birdLabel: string;
  birdState: string;
  birdStateLabel: string;
  flyingToAnotherTree: boolean;
  binocularRaised: boolean;
  focusQuality: number;
}>;

export const gameplayStatusText = (context: StatusContext) => {
  // English reads "the blackbird"; Chinese uses the name as it is.
  const bird = language === 'zh' ? context.birdLabel : context.birdLabel.toLowerCase();
  const state = context.birdState;
  if (context.location === 'wetland-shore' && context.birdDistance > 18) {
    return tr('The water is calm. Keep watching along the shore', '水面很平静，沿着岸边再看看');
  }
  if (state === 'alarm') return tr(`The ${bird} calls an alarm and eyes an escape route`, `${bird}发出警报，正在找退路`);
  if (state === 'alert') return tr(`The ${bird} freezes and stares at you`, `${bird}一动不动地盯着你`);
  if (state === 'flight' || state === 'takeoff') {
    return context.flyingToAnotherTree
      ? tr(`The ${bird} is flying to a safer tree`, `${bird}飞向一棵更安全的树`)
      : tr(`The ${bird} is moving to a new spot`, `${bird}换了个地方`);
  }
  if (context.binocularRaised) {
    return context.focusQuality > 0.78 ? tr('The view is sharpening', '画面清晰起来了') : tr('Not in focus yet', '还没对上焦');
  }
  if (state === 'sing' || state === 'contact') return tr(`A ${bird} is calling from the trees`, `树上有只${bird}在叫`);
  if (context.birdDistance < 13 && (state === 'forage' || state === 'peck')) {
    return tr('Something is rustling in the leaves', '落叶里有窸窣声');
  }
  return `${context.birdLabel} · ${context.birdStateLabel}`;
};
