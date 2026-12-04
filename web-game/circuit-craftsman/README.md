# Circuit Craftsman / 电路小工匠

旋转电路板上的导线零件，把电池接到每一个灯泡。Phaser 3、TypeScript 和 Vite，中英文界面。

## 玩法

- 点击零件顺时针转 90°；键盘用方向键选格，回车或空格旋转。
- 相邻接口相对才连通。所有灯泡同时通电即过关，多余支路和悬空接口不算错。
- 40 块电路板，4×4、5×5、6×6、7×7 各 10 块，由固定种子生成，人人相同。
- 不超过三星步数得 3 星，不超过 1.5 倍得 2 星。提示在后台求解，只高亮一块零件，用后本次最多 2 星。
- 撤销、重来、逐关解锁；进度、未完成的局面、语言、声音和减少动画保存在本机。

## 运行

需要 Node.js 20.19+ 或 22.12+。

```sh
npm ci
npm run dev
npm test
npm run build
```

`dist/` 是静态站点，使用相对路径，可放在任意子目录。美术由 Codex 生成后抠图压缩（见 [CREDITS](CREDITS.md)），铜管、电流和光效由代码绘制，音效用 Web Audio 合成。

## 目录

| 路径 | 内容 |
| --- | --- |
| `src/game/` | 关卡生成、规则、提示求解、对局状态与存档 |
| `src/board.ts` | 电路板绘制、输入与动画 |
| `src/art/`、`src/art.ts` | 美术素材 |
| `src/main.ts`、`src/style.css`、`src/i18n.ts` | 界面、弹窗与中英文文案 |
| `src/cover.ts` | 目录封面的 `?cover` 画面 |
| `canvas/` | 设计文档 |
| `tests/` | 关卡、规则、提示、存档、文案和 Canvas 测试 |

## 资料

- [设计文档](canvas/documents/970b066d-a80e-49c4-910e-a6f60f7d9526.md)
- [代理指南](AGENTS.md)
- [素材与第三方代码许可](CREDITS.md)
