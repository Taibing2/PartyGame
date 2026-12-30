# 聚会玩 · PartyGame

**当前版本 / Current version** [`v0.1.0`](VERSION) · [首次聚会记录 / First playtest · `v0.0.1`](playtests/session-001.md)

[中文](#中文) · [English](#english) · [匿名复盘 / Playtests](playtests/) · [贡献 / Contributing](CONTRIBUTING.md)

## 中文

**把一桌人的手机连成一间游戏房。** 适合 8～30 人同学聚会、朋友聚餐。有人在画，其他人一起抢答。刚才大家还在猜“马上到”到底是几分钟，下一局同桌的冰壶就把你撞进了 8 分圈。

聚会时只需要手机浏览器。输入昵称，点一款游戏建房，把六位房间码告诉朋友。其他人填完房间码就能入座。昵称可以重复，账号可选。人数不够时，房主可以补入脚本 AI。确认名单后开局，换游戏时保留原房间和总榜。

### 第一次聚会选什么

以下五款经过真人聚会试玩。星级是组织者给出的推荐程度，满分五星。它们反映已有的聚会体验，新一版的题库和计分改动还需要继续实玩。

| 游戏 | 推荐 | 一局怎么玩 |
| --- | ---: | --- |
| 你画我猜 | ★★★★½ 4.5/5 | 每人画一次，首答拿 30 分。画到只剩一人没猜中，画手拿 36 分。再多一人答对，全场本轮归零。 |
| Emoji 猜词 | ★★★★ 4/5 | 看图猜成语、生活词和研究生日常。18 题，读音、位置和图形变化都可能是线索。 |
| 排挤小团体（猜大家怎么选） | ★★★★ 4/5 | 每题 15 秒，猜现场最多人会选哪项。每局 9 道生活题，间隔穿插 3 道关于朋友相处的选择。 |
| 一眼丁真（相信第一眼） | ★★★★ 4/5 | 看准了就下手。每局从 20 种快闪挑战里抽 15 种，有估数、记忆、追踪和时机判断。 |
| 美妙的饭菜（食堂只剩这些） | ★★★½ 3.5/5 | 五道菜，先盲选，再看份数决定换不换。刚好吃完加一分，多来一人整队没分。 |

另外三款也在联机版中，暂未给出真人推荐分。

| 游戏 | 一局怎么玩 |
| --- | --- |
| 冰壶弹弹乐（课桌冰壶） | 每轮重分队，同桌同时发射，跨桌结算。打满 15 轮后可以按轮、按桌回放。 |
| 滚动的填空 | 各自拿到打乱的画面，画完用每秒 24 帧连起来，看主角在哪儿突然变了身。 |
| 画画接龙 | 猜一句、画一张，只看上一页。翻开五页，找出原意从哪一笔开始跑偏。 |

六款竞赛保留各自的原始成绩，每局按名次折成 0～100 分。并列取所占名次的平均分，全场无人得分则都记 0 分。脚本席位也参与排名。两款共同创作只展示作品。详见 [玩法与计分](game/RULES.md)。

### 运行与部署

安装 Node.js 24，在仓库根目录执行下面的命令。运行游戏只用 Node 内置模块。

```sh
cd game
node server.cjs
```

在同一台电脑上打开 [本机游戏](http://127.0.0.1:3187/)。第一次可以先补到 8 人，熟悉建房和计分。要让不同手机一起玩，请按 [部署说明](game/DEPLOY.md) 配置自己的 HTTPS 地址和持久化目录。

### 一起改游戏

欢迎提 [Issue](https://github.com/Taibing2/PartyGame/issues) 或 [Pull Request](https://github.com/Taibing2/PartyGame/pulls)。一次很具体的观察就有价值，比如“揭晓时，最后一排的人还没看清就切题了”。新增游戏、改玩法、改题目规则或计分，请先带到真人聚会上玩一遍，把[匿名复盘](playtests/TEMPLATE.md)和 PR 一起提交。文档与纯修复请给出复测方法。

## English

**One shared room for 8–30 people, played on phones.** PartyGame is a collection of eight browser games for reunions and in-person gatherings. The interface and word puzzles are in Simplified Chinese.

Choose a nickname, tap a game to host, and share the six-digit code. Guests enter the code to join. Duplicate nicknames are fine. Accounts are optional. The host can add scripted players, confirm the roster and switch games without losing the room or its scoreboard.

### What to play first

The organizer has tried the following five games at real gatherings. The ratings are personal recommendations out of five. Changes to the latest question banks and scoring still need another playtest.

| Game | Rating | How it plays |
| --- | ---: | --- |
| 你画我猜 · Draw & Guess | 4.5/5 | Everyone draws once. The first correct guess earns 30. The artist gets 36 if exactly one guesser misses. If everyone or nobody gets it, the whole round scores zero. |
| Emoji 猜词 · Emoji Rush | 4/5 | Solve 18 Chinese rebuses using sounds, placement and visual clues. |
| 排挤小团体 · Read the Room | 4/5 | Predict the most popular answer in 15 seconds. Nine everyday choices and three social dilemmas per game. |
| 一眼丁真 · Quick Glance | 4/5 | Take on 15 of 20 challenges involving timing, tracking, memory and estimation. |
| 美妙的饭菜 · Lunch Rush | 3.5/5 | Choose from five dishes before portions are revealed. Switch or stay. Filling a dish exactly earns a bonus, while overcrowding earns nothing. |

Three more games are included without a rating.

- **冰壶弹弹乐 · Tabletop Curling** reshuffles teams over 15 rounds. Watch each table's replay at the end.
- **滚动的填空 · Frame by Frame** turns everyone's shuffled drawings into one film at 24 fps.
- **画画接龙 · Picture Relay** alternates captions and drawings across five pages. Each player sees only the previous page.

Six competitive games retain their raw scores and award 0–100 room points per match by rank. Ties share the average of the occupied places. A scoreless match awards zero to everyone. Scripted players count in the rankings. The two creative games have no points.

### Run a room

Use Node.js 24. From the repository root, run `cd game` and `node server.cjs`, then open [the local game](http://127.0.0.1:3187/). There are no third-party runtime dependencies. See [deployment](game/DEPLOY.md) for Docker Compose, HTTPS and persistent storage.

### Help improve the games

[Issues](https://github.com/Taibing2/PartyGame/issues) and [pull requests](https://github.com/Taibing2/PartyGame/pulls) are welcome. Please test new games, gameplay changes and scoring changes at a real gathering, then include an [anonymous playtest note](playtests/TEMPLATE.md). Documentation and bug fixes need clear verification steps. See [contributing](CONTRIBUTING.md).

[License · GNU LGPL 2.1](LICENSE)
