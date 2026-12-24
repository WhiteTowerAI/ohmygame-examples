import { feelLabel, tr } from '../../i18n';
import { leanShift } from '../art/svg';
import type { Screen } from '../contract';
import { MenuScreen } from './MenuScreen';

type LinkData = Extract<Screen, { id: 'trackLink' }>;

export class TrackLinkScreen extends MenuScreen<LinkData> {
  public override back(): boolean {
    this.host.kit.sound.play('back');
    this.host.actions.closeTracks();

    return true;
  }

  protected override build(): void {
    const { k, W, H, S } = this;
    const { card, from } = this.data;

    this.begin(true);
    if (k === 'p') {
      this.scrim('bottom', 0.95, 0.75);
      this.scrim('top', 0.85, 0.4);
    } else {
      this.scrim('left', 0.94, 0.7);
    }

    const tx = S.l + 44 + leanShift(44, 12) + 16;

    this.begin();
    const back = this.iconBtn('back', S.l, S.t, 44, 'secondary', () => void this.back());

    this.explain(back, tr('暂不', 'Not now'), ['Esc']);
    this.text(
      from ? tr(`${from} 分享了一条赛道`, `${from} shared a track`) : tr('分享的赛道', 'A shared track'),
      tx,
      S.t + 2,
      {
        f: 'b',
        s: k === 'd' ? 40 : 28,
        w: 900,
        max: W - S.r - tx,
      },
    );

    const raceH = k === 'd' ? 60 : 52;
    const rowH = k === 'd' ? 48 : 44;
    const gap = k === 'l' ? 8 : 10;
    const top = S.t + (k === 'd' ? 68 : 56);
    const sub = card.builtIn
      ? tr('官方经典雨夜霓虹赛道', 'The original circuit')
      : tr(
          `${feelLabel(card.feel)} · ${card.corners} 个弯道`,
          `${card.feel}, ${card.corners} ${card.corners === 1 ? 'corner' : 'corners'}`,
        );

    this.begin();
    this.trackBoard(
      card,
      { x: S.l, y: top, w: k === 'd' ? 480 : W - S.l - S.r, h: H - S.b - top },
      {
        sub,
        row: k === 'l',
        actionsH: raceH + gap + rowH,
        actions: (x, y, aw) => this._buttons(x, y, aw, raceH, rowH, gap),
      },
    );
  }

  private _buttons(x: number, y: number, w: number, raceH: number, rowH: number, gap: number): void {
    const { card, saved } = this.data;
    const a = this.host.actions;
    const keep = (): string | null => a.saveSharedTrack();
    const half = (w - gap) / 2;

    this.button(
      tr('开始竞速', 'Race it'),
      x,
      y,
      w,
      raceH,
      'go',
      'play',
      () => {
        const id = keep();

        if (id) a.raceTrack(id, true);
      },
      true,
    );
    this.button(
      saved && !card.builtIn ? tr('编辑赛道', 'Edit') : tr('编辑副本', 'Edit a copy'),
      x,
      y + raceH + gap,
      half,
      rowH,
      'secondary',
      'edit',
      () => {
        const id = keep();

        if (id) a.editTrack(id);
      },
    );

    const save = this.button(
      saved ? tr('已收藏', 'Saved') : tr('收藏赛道', 'Save'),
      x + half + gap,
      y + raceH + gap,
      half,
      rowH,
      'secondary',
      saved ? 'check' : 'plus',
      () => {
        if (keep()) this.host.toast({ kind: 'notice', text: tr('已保存到赛道工坊。', 'Saved to My tracks.') });
      },
    );

    save.setDisabled(saved);
  }
}
