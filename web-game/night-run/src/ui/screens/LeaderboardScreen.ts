import { Container } from 'pixi.js';

import { tr } from '../../i18n';
import type { OhMyGameLeaderboardEntry } from '../../ohmygame/client.js';
import { BOARD_BASE_3LAPS, BOARD_BASE_LAP, ohmygameBridge } from '../../services/ohmygameBridge';
import { iconSvg } from '../art/icons';
import { resultRowSvg } from '../art/panels';
import { leanShift } from '../art/svg';
import { COLORS, RACERS } from '../art/tokens';
import type { Screen } from '../contract';
import { MenuScreen } from './MenuScreen';
import { formatTime } from './ResultsScreen';

type LeaderboardData = Extract<Screen, { id: 'leaderboard' }>;
type BoardTab = 'race3' | 'lap';

/**
 * OhMyGame Cloud Leaderboard & Account screen:
 * Compares 3-lap total race times and fastest single-lap records on the official Night Run circuit,
 * plus cloud save status and OhMyGame account sign-in/out.
 */
export class LeaderboardScreen extends MenuScreen<LeaderboardData> {
  private _tab: BoardTab = 'race3';
  private _entries: OhMyGameLeaderboardEntry[] = [];
  private _myRank: { score: number; rank: number } | undefined;
  private _loading = false;
  private _unsubBridge: (() => void) | null = null;

  public override mount(): void {
    super.mount();
    this._unsubBridge = ohmygameBridge.subscribe(() => {
      if (!this.destroyed) void this._fetchBoard();
    });
    void this._fetchBoard();
  }

  public override destroy(): void {
    this._unsubBridge?.();
    this._unsubBridge = null;
    super.destroy();
  }

  public override back(): boolean {
    this.host.kit.sound.play('back');
    if (!this.host.backLocal()) this.host.actions.closeTracks();
    return true;
  }

  private get _boardId(): string {
    return this._tab === 'race3' ? BOARD_BASE_3LAPS : BOARD_BASE_LAP;
  }

  private async _fetchBoard(): Promise<void> {
    if (this.destroyed) return;
    this._loading = true;
    this.rebuild();

    const board = this._boardId;
    const [entries, myRank] = await Promise.all([
      ohmygameBridge.getTopLeaderboard(board, 6),
      ohmygameBridge.getMyRank(board),
    ]);

    if (this.destroyed || board !== this._boardId) return;
    this._entries = entries;
    this._myRank = myRank;
    this._loading = false;
    this.rebuild();
  }

  private _switchTab(tab: BoardTab): void {
    if (tab === this._tab) return;
    this._tab = tab;
    this.host.kit.sound.play('tick');
    void this._fetchBoard();
  }

  protected override build(): void {
    const { k, W, H, S } = this;
    const pad = k === 'd' ? 28 : 18;

    this.begin(true);
    this.dim(0.76);
    this.begin();

    const back = this.iconBtn('back', S.l, S.t, 44, 'secondary', () => void this.back());
    this.explain(back, tr('返回主菜单', 'Back to title'), ['Esc']);

    const tx = S.l + 44 + leanShift(44, 12) + 16;
    this.title(tr('云端排行榜', 'Cloud Leaderboard'), tx, S.t + 2, k === 'd' ? 40 : 28);

    // Account / Cloud sync status button top-right
    const authBtnW = k === 'p' ? 136 : 188;
    if (ohmygameBridge.authAvailable) {
      const player = ohmygameBridge.player;
      this.button(
        player ? `☁ ${player.name}` : tr('账号登录', 'Sign In'),
        W - S.r - authBtnW,
        S.t,
        authBtnW,
        44,
        player ? 'secondary' : 'primary',
        'driver',
        () => {
          if (player) void ohmygameBridge.signOut();
          else void ohmygameBridge.signIn();
        },
      );
    } else {
      const statusLabel = ohmygameBridge.cloudStorageActive
        ? tr('☁ 云端已同步', '☁ Cloud Active')
        : tr('本地排行榜记录', 'Local Records');
      this.text(statusLabel, W - S.r, S.t + 14, { s: 14, w: 700, c: COLORS.cyan, a: 'r' });
    }

    const top = S.t + (k === 'd' ? 66 : 54);
    const panelW = k === 'd' ? Math.min(760, W - S.l - S.r) : W - S.l - S.r;
    const panelH = H - S.b - top;
    const px = (W - panelW) / 2;
    const p = this.panel(px, top, panelW, panelH, { accent: COLORS.cyan });

    const cx = p.c.x + pad;
    const cw = panelW - pad * 2;
    let cy = p.c.y + (k === 'l' ? 14 : 20);

    // Tab switcher: 3-Lap Total vs Fastest Single Lap
    const tabGap = 12;
    const tabW = (cw - tabGap) / 2;
    const tabH = k === 'l' ? 40 : 46;
    this.button(
      tr('官方赛道 · 3 圈总用时', 'Night Run · 3-Lap Total'),
      cx,
      cy,
      tabW,
      tabH,
      this._tab === 'race3' ? 'primary' : 'secondary',
      'trophy',
      () => this._switchTab('race3'),
      this._tab === 'race3',
    );
    this.button(
      tr('官方赛道 · 最快单圈', 'Night Run · Fastest Lap'),
      cx + tabW + tabGap,
      cy,
      tabW,
      tabH,
      this._tab === 'lap' ? 'primary' : 'secondary',
      'timer',
      () => this._switchTab('lap'),
      this._tab === 'lap',
    );

    cy += tabH + (k === 'l' ? 10 : 16);

    // Personal Best banner
    const localBest = this._tab === 'race3' ? this.data.bestRace3Ms : this.data.bestLapMs;
    const bestMs =
      this._myRank && localBest > 0
        ? Math.min(this._myRank.score, localBest)
        : (this._myRank?.score ?? localBest);
    const pbText =
      bestMs > 0
        ? tr(
            `你的最佳成绩：${formatTime(bestMs)}${this._myRank ? `（全球第 #${this._myRank.rank} 名）` : ''}`,
            `Your Best: ${formatTime(bestMs)}${this._myRank ? ` (Global #${this._myRank.rank})` : ''}`,
          )
        : tr(
            '暂无记录 — 在主菜单选择 3 圈完成「Night Run」官方赛道即可上榜！',
            'No record yet — finish a race on the official Night Run circuit to set a time!',
          );

    this.text(pbText, cx, cy, {
      s: k === 'd' ? 16 : 14,
      w: 600,
      c: bestMs > 0 ? COLORS.cyan : COLORS.mist,
      max: cw,
    });

    cy += k === 'l' ? 24 : 32;

    // Leaderboard Rows
    const rowH = k === 'd' ? 48 : k === 'p' ? 46 : 38;
    const rowGap = k === 'l' ? 5 : 8;
    const maxRows = Math.max(1, Math.min(6, Math.floor((p.c.y + panelH - pad - cy) / (rowH + rowGap))));

    if (this._loading) {
      this.text(tr('正在同步云端榜单…', 'Loading cloud leaderboard…'), cx + cw / 2, cy + 42, {
        s: 17,
        w: 600,
        c: COLORS.mist,
        a: 'c',
      });
      return;
    }

    const rowsToShow: Array<{ rank: number; name: string; score: number; isYou: boolean; car: 0 | 1 | 2 | 3 }> =
      this._entries.length > 0
        ? this._entries.slice(0, maxRows).map((e, idx) => ({
            rank: e.rank || idx + 1,
            name: e.name || `Driver ${idx + 1}`,
            score: e.score,
            isYou: !!ohmygameBridge.player && e.playerId === ohmygameBridge.player.id,
            car: (idx % 4) as 0 | 1 | 2 | 3,
          }))
        : bestMs > 0
          ? [
              {
                rank: 1,
                name: this.host.memory.name || tr('你（本地最佳）', 'You (Local Best)'),
                score: bestMs,
                isYou: true,
                car: this.host.memory.car,
              },
            ]
          : [];

    if (rowsToShow.length === 0) {
      const emptyBoxY = cy + Math.max(16, (p.c.y + panelH - pad - cy - 60) / 2);
      this.text(
        ohmygameBridge.leaderboardAvailable
          ? tr('云端榜单虚位以待，立即发车争夺首个赛道纪录！', 'Leaderboard is open — race Night Run to claim #1!')
          : tr(
              '当前处于本地离线环境；在 OhMyGame 客户端内运行并完赛即可自动同步全球排行榜。',
              'Running standalone; launch inside OhMyGame to sync global cloud leaderboards.',
            ),
        cx + cw / 2,
        emptyBoxY,
        { s: 15, w: 500, c: COLORS.mist, a: 'c', wrap: cw - 24, lh: 1.4 },
      );
      return;
    }

    const list = new Container();
    this.target.addChild(list);
    const prev = this.target;

    rowsToShow.forEach((r, i) => {
      const item = new Container();
      list.addChild(item);
      this.into(item);

      const ry = cy + i * (rowH + rowGap);
      const placed = this.put(
        resultRowSvg({
          place: Math.min(4, r.rank),
          color: RACERS[r.car],
          you: r.isYou,
          dnf: false,
          width: cw,
          height: rowH,
        }),
        cx,
        ry,
      );

      const s = k === 'd' ? 18 : 15;
      const timeText = this.text(formatTime(r.score), placed.c.x + placed.c.w - (r.rank === 1 ? 36 : 8), placed.c.y + rowH * 0.25, {
        f: 'b',
        s: s * 1.2,
        w: 800,
        a: 'r',
        c: COLORS.white,
      });

      this.text(`#${r.rank}  ${r.name}`, placed.c.x, placed.c.y + rowH * 0.28, {
        s,
        w: 600,
        i: true,
        c: r.isYou ? COLORS.cyan : COLORS.white,
        max: timeText.x - timeText.width - 14 - placed.c.x,
      });

      if (r.rank === 1) {
        this.put(
          iconSvg('trophy', { size: s * 1.15, metal: 'gold' }),
          placed.c.x + placed.c.w - s * 1.25,
          placed.c.y + (rowH - s * 1.15) / 2 - 1,
        );
      }
    });

    this.into(prev);
  }
}
