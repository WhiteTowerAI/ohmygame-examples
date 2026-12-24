import { tr } from '../../i18n';
import type { ButtonVariant } from '../art/buttons';
import type { IconName } from '../art/icons';
import { COLORS } from '../art/tokens';
import type { Screen } from '../contract';
import { MenuScreen } from './MenuScreen';

type PauseData = Extract<Screen, { id: 'pause' }>;

interface MenuItem {
  readonly label: string;
  readonly variant: ButtonVariant;
  readonly icon: IconName;
  readonly onPress: () => void;
}

const SOUND_ROW = 34;

function pairs<T>(list: readonly T[]): T[][] {
  const rows: T[][] = [];

  for (let i = 0; i < list.length; i += 2) rows.push(list.slice(i, i + 2));

  return rows;
}

export class RaceMenuScreen extends MenuScreen<PauseData> {
  protected override build(): void {
    const { k, W, H } = this;
    const a = this.host.actions;
    const resume: MenuItem = {
      label: tr('继续比赛', 'Resume'),
      variant: 'primary',
      icon: 'play',
      onPress: () => a.resume(),
    };
    const respawn: MenuItem = {
      label: tr('重回赛道', 'Back on track'),
      variant: 'secondary',
      icon: 'respawn',
      onPress: () => {
        a.respawn();
        a.resume();
      },
    };
    const edit: MenuItem[] = this.data.editable
      ? [
          {
            label: tr('编辑赛道', 'Edit track'),
            variant: 'secondary',
            icon: 'edit',
            onPress: () => a.editTrack(this.data.trackId ?? ''),
          },
        ]
      : [];
    const items: (MenuItem | 'sound')[] = [
      resume,
      respawn,
      { label: tr('重新发车', 'Restart race'), variant: 'secondary', icon: 'rematch', onPress: () => a.restart() },
      ...edit,
      'sound',
      { label: tr('返回主菜单', 'Quit to title'), variant: 'secondary', icon: 'exit', onPress: () => a.leave() },
    ];
    const note = tr('比赛已暂停。', 'Paused. The race is stopped.');
    const bh = k === 'l' ? 44 : 52;
    const gap = 12;
    const pad = 30;
    const top = k === 'd' ? 120 : k === 'l' ? 98 : 110;
    const titleS = k === 'd' ? 40 : k === 'l' ? 28 : 32;
    const w = k === 'd' ? 440 : k === 'p' ? W - 40 : 520;
    const rows: (MenuItem | 'sound')[][] =
      k === 'l' ? pairs(items.filter((it) => it !== 'sound')) : items.map((it) => [it]);
    const h = top + rows.length * (bh + gap) - gap + pad;
    const x = (W - w) / 2;
    const y = (H - h) / 2;

    this.begin(true);
    this.dim(0.66);
    this.begin();
    const p = this.panel(x, y, w, h, { accent: COLORS.cyan });

    this.title(tr('暂停菜单', 'Paused'), p.c.x + pad, p.c.y + 26, titleS);
    this.text(note, p.c.x + pad, p.c.y + (k === 'd' ? 80 : k === 'l' ? 62 : 70), { s: 15, c: COLORS.mist });
    const sound = (): boolean => this.host.memory.sound;
    const toggle = (): void => this.host.setSound(!this.host.memory.sound);
    const soundLabel = tr('游戏音效', 'Sound');
    const draw = (it: MenuItem | 'sound', bx: number, by: number, bw: number): void => {
      if (it === 'sound') this.settingRow(bx, by + (bh - SOUND_ROW) / 2, bw, soundLabel, sound, toggle);
      else this.button(it.label, bx, by, bw, bh, it.variant, it.icon, it.onPress, it === resume);
    };

    rows.forEach((row, r) => {
      const bw = (w - pad * 2 - gap * (row.length - 1)) / row.length;

      row.forEach((it, c) => draw(it, p.c.x + pad + c * (bw + gap), p.c.y + top + r * (bh + gap), bw));
    });
    if (k === 'l') {
      this.settingRow(p.c.x + w - pad - 200, p.c.y + 26 + (titleS - SOUND_ROW) / 2, 200, soundLabel, sound, toggle);
    }
  }

  public override back(): boolean {
    this.host.actions.resume();
    return true;
  }
}
