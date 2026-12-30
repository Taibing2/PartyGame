# 一起做适合聚会的游戏 · Contributing

## 提交说明

每次推送时，提交标题用中英文概括同一项改动，中文在前，英文在后。示例为 `更新首次试玩记录 · Update the first playtest notes`。

## 提 Issue

请说明是哪款游戏、用什么设备、几个人在玩、在哪一步出现了什么现象，以及你原本期待的结果。欢迎提不完整的想法。请勿贴真实站点、房间码、账号、玩家信息或原始日志。

## 提 Pull Request

- 新增游戏，或者改变玩法、题目机制、时间、计分时，请先在真人聚会上验证，并提交一份 [匿名记录](playtests/TEMPLATE.md)。写明真实人数与脚本人数，记录现象和你打算怎么改。AI 补位可以用于调试，单人模拟和自动化测试不能代替真人实玩。
- 只是修复缺陷或修改文档，请写明复现和复测步骤。若修复同时改变玩法，按玩法变更处理。
- 每个 PR 尽量解决一个具体问题。检查 8 人和 30 人、断线回座、重复提交、超时、并列和小屏操作。新增计分规则要交代如何进入房间总榜。
- 只提交源码、测试、说明和脱敏复盘。不要提交运行数据、部署配置实值、手机截图、打包文件或旧原型。

## English

Use a bilingual commit title for every push. Describe the same change in Chinese first and English second, as in `更新首次试玩记录 · Update the first playtest notes`.

For an issue, include the game, device type, player count, steps, observed result and expected result. Suggestions are welcome before you have a fix. Omit identifying information, room codes, deployment URLs and raw logs.

For a new game or a change to gameplay, timing, question mechanics or scoring, include an [anonymous report](playtests/TEMPLATE.md) from a real gathering. Record human and scripted seats separately. A solo run with bots is useful for debugging but cannot validate an in-person experience. For documentation and pure bug fixes, include verification steps.

Keep each PR focused. Check 8 and 30 seats, reconnects, duplicate submissions, timeouts, ties and small screens when relevant.

## Tests

Run from `game/` using Node.js 24. The first two suites use only built-in modules. The optional browser simulation uses two development packages installed outside the checkout.

```sh
node --test test.cjs network-test.cjs
tools_dir="$(mktemp -d)"
npm install --prefix "$tools_dir" --no-save jsdom@25.0.1 @napi-rs/canvas@0.1.100
NODE_PATH="$tools_dir/node_modules" node --test ui-test.cjs
```

`shared.cjs` assembles the server rules and the browser script from `lib/`. Keep future answers and unrevealed prompts on the server. Never include a production URL, live database or credentials in a patch.
