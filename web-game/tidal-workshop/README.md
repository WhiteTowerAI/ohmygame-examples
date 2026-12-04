# Tidal Workshop / 潮汐工坊

开着小拖船在港湾里打捞漂流物，挂上拖绳，赶在退潮前拖回工坊码头。潮水越退沙洲越多，拖绳越长越值钱也越容易刮断。Phaser 3、TypeScript 和 Vite，中英文界面。

## 玩法

- 在水面上按住鼠标或手指，拖船朝那里开；也可以用方向键或 WASD。Esc 暂停。
- 撞上漂流物就挂到拖绳上，开进码头前的圆圈卸货。每多一件，整批多算 10%。
- 拖绳刮过礁石、露出的沙洲或渡轮会断开，后面的货漂走。撞得太狠会丢掉最后一件，护舷能挡一次。
- 每潮 90 秒，水位下降时沙洲陆续露出。一季六潮，每潮都要达到指标；从第 3 潮起有渡轮穿过港湾。
- 两潮之间在工坊升级引擎、船舵、拖钩和护舷。季节进度、设置和最佳成绩保存在本机。

## 运行

需要 Node.js 20.19+ 或 22.12+。

```sh
npm ci
npm run dev
npm test
npm run build
```

`dist/` 是静态站点，使用相对路径，可放在任意子目录。美术由 Codex 生成后抠图压缩（见 [CREDITS](CREDITS.md)），水波、拖绳、浪花和提示由代码绘制，音效用 Web Audio 合成。

## 目录

| 路径 | 内容 |
| --- | --- |
| `src/game/` | 数值、一潮的模拟、季节、自动驾驶、存档 |
| `src/stage.ts` | 港湾画面、输入和特效 |
| `src/art/`、`src/art.ts` | 美术素材 |
| `src/main.ts`、`src/style.css`、`src/i18n.ts` | 界面、工坊、弹窗与中英文文案 |
| `src/cover.ts` | 目录封面的 `?cover` 画面 |
| `canvas/` | 设计文档 |
| `tests/` | 模拟、季节、存档、文案和 Canvas 测试 |

## 资料

- [设计文档](canvas/documents/tidal-workshop-design.md)
- [代理指南](AGENTS.md)
- [素材与第三方代码许可](CREDITS.md)
