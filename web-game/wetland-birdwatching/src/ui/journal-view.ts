import { tr } from '../i18n';
import { journalSpecies } from '../gameplay/journal/journal-config';
import type { FieldJournal, JournalPhoto } from '../gameplay/journal/field-journal';

const starText = (stars: number, max = 3) => '★'.repeat(stars) + '☆'.repeat(max - stars);

const element = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const photoFigure = (photo: JournalPhoto) => {
  const figure = element('figure');
  const image = element('img');
  image.src = photo.src;
  image.alt = `${photo.speciesName}, ${photo.stateLabel}`;
  const caption = element('figcaption');
  if (photo.rating.stars > 0) {
    caption.append(
      element('strong', undefined, `${photo.speciesName} · ${photo.stateLabel}`),
      element('span', 'stars', starText(photo.rating.stars)),
    );
  } else {
    caption.append(
      element('strong', undefined, tr('Species unclear', '认不出是什么鸟')),
      element('span', undefined, tr('Not counted', '不计入笔记')),
    );
  }
  figure.append(image, caption);
  return figure;
};

type JournalViewElements = Readonly<{
  progressTitle: HTMLElement;
  stats: HTMLElement;
  checklist: HTMLElement;
  photoGrid: HTMLElement;
  photoEmpty: HTMLElement;
  toggleCount: HTMLOutputElement;
}>;

export const renderJournal = (elements: JournalViewElements, journal: FieldJournal) => {
  const progress = journal.getProgress();
  elements.toggleCount.value = `${progress.found}/${progress.total}`;
  elements.progressTitle.textContent = tr(
    `${progress.found} of ${progress.total} behaviours recorded`,
    `已记录 ${progress.found} / ${progress.total} 种行为`,
  );
  elements.stats.replaceChildren(
    element('span', undefined, `★ ${progress.stars} / ${progress.maxStars}`),
    element('span', undefined, tr(`${progress.photos} ${progress.photos === 1 ? 'photo' : 'photos'}`, `${progress.photos} 张照片`)),
    element('span', undefined, tr(
      `${progress.startled} ${progress.startled === 1 ? 'bird' : 'birds'} startled`,
      `惊飞 ${progress.startled} 只`,
    )),
  );

  const entries = journal.getEntries();
  elements.checklist.replaceChildren(...journalSpecies.map((species) => {
    const section = element('section', 'journal-species');
    const speciesEntries = entries.filter(({ definition }) => definition.speciesId === species.id);
    const found = speciesEntries.filter(({ best }) => best).length;
    section.append(element('h3', undefined, `${species.name} · ${found}/${speciesEntries.length}`));
    const list = element('ul', 'journal-entries');
    speciesEntries.forEach(({ definition, best }) => {
      const item = element('li', best ? 'found' : 'missing');
      const thumb = element('div', 'journal-thumb');
      if (best) {
        const image = element('img');
        image.src = best.src;
        image.alt = '';
        thumb.append(image);
      } else {
        thumb.textContent = '?';
      }
      const text = element('div', 'journal-entry-text');
      text.append(
        element('strong', undefined, definition.title + (definition.rare ? tr(' · rare', ' · 少见') : '')),
        element('span', best ? 'stars' : undefined, best ? starText(best.rating.stars) : definition.hint),
      );
      item.append(thumb, text);
      list.append(item);
    });
    section.append(list);
    return section;
  }));

  const photos = journal.getPhotos();
  elements.photoEmpty.hidden = photos.length > 0;
  elements.photoGrid.replaceChildren(...[...photos].reverse().map(photoFigure));
};

type SummaryElements = Readonly<{
  root: HTMLElement;
  kicker: HTMLElement;
  title: HTMLElement;
  stats: HTMLElement;
  photos: HTMLElement;
}>;

export const renderSummary = (
  elements: SummaryElements,
  journal: FieldJournal,
  elapsedSeconds: number,
) => {
  const progress = journal.getProgress();
  elements.kicker.textContent = progress.complete ? tr('Journal complete', '笔记已集齐') : tr('Walk complete', '观鸟结束');
  elements.title.textContent = progress.rank;
  const minutes = Math.floor(elapsedSeconds / 60);
  const seconds = Math.floor(elapsedSeconds % 60).toString().padStart(2, '0');
  const rows: [string, string][] = [
    [tr('Behaviours recorded', '记录的行为'), `${progress.found} / ${progress.total}`],
    [tr('Stars', '星级'), `${progress.stars} / ${progress.maxStars}`],
    [tr('Photos taken', '拍摄照片'), tr(`${progress.photos} (${progress.identifiedPhotos} identified)`, `${progress.photos}（认出 ${progress.identifiedPhotos}）`)],
    [tr('Birds startled', '惊飞的鸟'), String(progress.startled)],
    [tr('Time in the park', '在公园的时间'), `${minutes}:${seconds}`],
  ];
  elements.stats.replaceChildren(...rows.flatMap(([label, value]) => [
    element('dt', undefined, label),
    element('dd', undefined, value),
  ]));
  const best = journal.getEntries()
    .flatMap(({ best: photo }) => (photo ? [photo] : []))
    .sort((left, right) => right.rating.stars - left.rating.stars)
    .slice(0, 3);
  elements.photos.replaceChildren(...best.map(photoFigure));
  elements.photos.hidden = best.length === 0;
};
