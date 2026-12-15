# CourtPatch · 球局补位

**A player leaves. The venue takes back a court. How much of the posted lineup can you keep?**

Explore the exact trade-off between equal play counts and changes to a published doubles schedule. A standalone, offline HTML file with a Chinese interface, a court view, individual itineraries, and text you can paste into a group chat.

[Download CourtPatch.html](https://github.com/wangjiajie265-svg/CourtPatch/releases/download/v0.1.0/CourtPatch.html) · [Mobile preview](docs/mobile.png) · [Benchmark data](docs/benchmark.csv)

![CourtPatch doubles repair workspace and attendance grid](docs/preview.png)

## 从一次临时退场开始

示例有 15 人、3 片场地、9 轮。前三轮已打完，第 4 轮起阿川离场，3 号场停用。原表的 24 个位置随场地取消，单列统计。保留场地上的换位有四种选择。

| 最多与最少上场次数之差 | 最少改动位置数 |
|---:|---:|
| 1 轮 | 8 |
| 2 轮 | 5 |
| 3 轮 | 4 |
| 4 轮 | 3 |

- 下载后双击打开。点击方案，亮色标出补入的人，切换「看原表」检查具体变动。带圆点的轮次有换人。锁定轮次保持原样。
- 点击「录入球局」可用昵称自动排表，或选择「使用我已有的上场表」。先填全体名单，再从表格里粘贴每轮上场的昵称。每行一轮，每场四人，前两人对后两人，从 1 号场依次排列。示例见下。
- 选择生效轮次，点击昵称或场地模拟变动。参与人数不足时优先保留编号小的场地。点击「分享名单」可复制本轮名单、剩余轮次或替换清单。点下方全场轮转中的昵称查看个人安排。
- 「保存方案」导出包含昵称、原表、变动、所选方案和结果的 JSON。读取时用原表与变动重新计算。所有操作均在本地，刷新或关闭前记得保存。

```text
小满,飞扬,一鸣,林溪,阿霖,千夏,木木,大海
清禾,飞扬,一鸣,小满,林溪,阿霖,木木,千夏
阿霖,小满,清禾,大海,木木,飞扬,林溪,一鸣
```

## What the solver guarantees

One change takes effect at a round boundary. Any number of people and courts may leave then. Remaining players are available every subsequent round. There are 4–24 players, 1–5 original courts and 1–16 equal-length rounds. Every retained court is filled. Previously played rounds are frozen.

**Spread** is the largest minus the smallest total match count among the remaining players, including their completed matches. **Edits** count changed name slots on retained courts, including mandatory replacements. Cancelled courts are reported separately. A player changing in two rounds costs two edits. The model optimizes these two metrics. It does not enforce skill balance, rest streak limits, pair preferences, or time-varying availability. New positions get a local partner and opponent repetition heuristic.

### Exact frontier

1. Enumerate allowed integer spreads in ascending order. For a given spread, enumerate every integer interval of that width containing the known mean total. Subtract completed matches to get lower and upper quotas for each player.
2. Build a min-cost flow from source to players to future rounds to sink. Unit player-round capacity prevents duplicates. Each round demands four players per retained court. Previously assigned players cost zero, others cost one. When fewer people sit than play, solve the complementary bench problem. Benching an incumbent costs one, with a constant number of forced vacancies added back when reconstructing the solution.
3. Lower quotas get zero-cost arcs. Optional units cost one more than the total number of flow units. That penalty dominates every possible assignment cost difference. Require saturation of all lower arcs, then read the integral flow. For each feasible interval this minimizes changes. Every retained incumbent can occupy their exact old seat, and newcomers fill only the resulting holes.
4. Record an option when a larger spread strictly improves the edit count. Stop at the unavoidable vacancies bound. No later option can reduce edits further. This yields one representative for every nondominated pair of values.

## Reproducible experiment

The [driver](tools/bench.js) builds 800 synthetic ten-round sessions with balanced prefixes, one departure and optionally one closure. A greedy comparator allocates each round to players with the fewest matches so far, favoring incumbents on ties. Both methods retain all possible incumbent seats for their chosen attendees. The script checks that the final spreads match in every case.

| Subset | Sessions | Greedy edits | CourtPatch edits | Strict wins |
|---|---:|---:|---:|---:|
| Departure only | 400 | 2,567 | 2,193 | 191 |
| Departure and court closure | 400 | 4,624 | 2,500 | 385 |
| All | 800 | 7,191 | 4,693 | 576 |

Across these fixtures total edits fell by 34.7%. This measures slot changes on generated schedules. Outcomes depend on initial schedules and attendance. There is no head-to-head performance claim about other products.

## Build and verify

Use Python 3.12 and Node.js 22+. Only the optional offline browser tests require Playwright.

```sh
python build.py
node --test tests/core.test.js
node tools/bench.js
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py
```

The tests independently enumerate all future four-player lineups on small instances, compare the entire frontier, and verify frozen rounds, seat counts, uniqueness and changes. The browser suite checks five viewport widths, imports, exports, interactions, and offline operation.

## Related work

[Badminton Rotation](https://apps.apple.com/vn/app/badminton-rotation-doubles/id6835221182) and [RallyMixer](https://rallymixer.com/) support live attendance changes. CourtPatch focuses on a narrower question for organizers who already shared a schedule. It shows the minimum number of seat edits required at each attainable fairness trade-off and produces a change-only notice.

[MIT License](LICENSE)
