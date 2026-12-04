// Everything a designer is likely to tune lives here: which behaviours the
// field journal asks for, how photos are judged and when a bird counts as
// startled. The bird AI itself is configured in src/gameplay/birds/species/.

import { tr } from '../../i18n';

type JournalSpecies = Readonly<{
  id: string;
  name: string;
}>;

export type JournalEntryDefinition = Readonly<{
  id: string;
  speciesId: string;
  title: string;
  // Runtime bird states that count as this behaviour.
  states: readonly string[];
  // Rare behaviours earn the third star without a close-up.
  rare: boolean;
  hint: string;
}>;

export const journalSpecies: readonly JournalSpecies[] = [
  { id: 'blackbird', name: tr('Blackbird', '乌鸫') },
  { id: 'gray-magpie', name: tr('Gray magpie', '灰喜鹊') },
];

export const journalEntries: readonly JournalEntryDefinition[] = [
  {
    id: 'blackbird-foraging',
    speciesId: 'blackbird',
    title: tr('Foraging', '觅食'),
    states: ['forage', 'peck'],
    rare: false,
    hint: tr('Blackbirds turn over leaves on open ground.', '乌鸫会在空地上翻动落叶。'),
  },
  {
    id: 'blackbird-perched',
    speciesId: 'blackbird',
    title: tr('Perched', '栖枝'),
    states: ['perch'],
    rare: false,
    hint: tr('Look up into the lower branches.', '抬头看看低处的树枝。'),
  },
  {
    id: 'blackbird-singing',
    speciesId: 'blackbird',
    title: tr('Singing', '鸣唱'),
    states: ['sing'],
    rare: true,
    hint: tr('Follow the song to a perched blackbird.', '循着歌声找到枝头的乌鸫。'),
  },
  {
    id: 'blackbird-preening',
    speciesId: 'blackbird',
    title: tr('Preening', '理羽'),
    states: ['preen'],
    rare: true,
    hint: tr('A calm, undisturbed bird will tidy its feathers.', '没被打扰的鸟会安心梳理羽毛。'),
  },
  {
    id: 'blackbird-flight',
    speciesId: 'blackbird',
    title: tr('In flight', '飞行'),
    states: ['takeoff', 'flight', 'land'],
    rare: true,
    hint: tr('Catch a bird as it moves between spots.', '趁它换地方时拍下来。'),
  },
  {
    id: 'magpie-perched',
    speciesId: 'gray-magpie',
    title: tr('Perched', '栖枝'),
    states: ['perch'],
    rare: false,
    hint: tr('Gray magpies sit high in the canopy.', '灰喜鹊常停在高高的树冠里。'),
  },
  {
    id: 'magpie-hopping',
    speciesId: 'gray-magpie',
    title: tr('Hopping branches', '枝间跳跃'),
    states: ['patrol'],
    rare: false,
    hint: tr('It moves from branch to branch while patrolling.', '它巡视时会在树枝间跳来跳去。'),
  },
  {
    id: 'magpie-calling',
    speciesId: 'gray-magpie',
    title: tr('Calling', '鸣叫'),
    states: ['contact'],
    rare: false,
    hint: tr('It calls to its flock from high perches.', '它在高处呼唤同伴。'),
  },
  {
    id: 'magpie-watching',
    speciesId: 'gray-magpie',
    title: tr('Watching you', '盯着你看'),
    states: ['inspect'],
    rare: true,
    hint: tr('Curious magpies turn to look at visitors.', '好奇的灰喜鹊会转头打量来访者。'),
  },
  {
    id: 'magpie-flight',
    speciesId: 'gray-magpie',
    title: tr('In flight', '飞行'),
    states: ['takeoff', 'flight', 'land'],
    rare: true,
    hint: tr('Catch it crossing the canopy.', '趁它飞过树冠时拍下来。'),
  },
];

export const photoRules = Object.freeze({
  // A photo identifies the species only when all three hold.
  identifyMaxDistance: 24,
  identifyMinFocus: 0.72,
  // Distance from the screen centre in normalised device coordinates (0-1).
  identifyMaxOffCenter: 0.42,
  // Second star: sharp and well framed.
  sharpMinFocus: 0.9,
  sharpMaxOffCenter: 0.22,
  // Third star: a close-up, or a rare behaviour.
  closeUpMaxDistance: 12,
});

export const alertnessRules = Object.freeze({
  // Observer pressure (0-1) at which the meter turns wary / about to flee.
  wary: 0.45,
  fleeing: 0.65,
  // A take-off counts as "startled by you" at or above this pressure.
  startledPressure: 0.45,
  // The meter only shows when the watched bird is this close (metres).
  visibleWithin: 26,
});

export const sessionRanks: readonly Readonly<{ minStars: number; title: string }>[] = [
  { minStars: 24, title: tr('Master birder', '观鸟大师') },
  { minStars: 14, title: tr('Keen observer', '敏锐的观察者') },
  { minStars: 6, title: tr('Promising birder', '有潜力的观鸟人') },
  { minStars: 0, title: tr('Novice birder', '观鸟新手') },
];
