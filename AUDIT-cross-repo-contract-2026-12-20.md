# 三仓链路架构契约与边界审计（2026-12-20）

范围：interpret / interpret-drafts / story。性质：只读审计，未改代码、未创建提交。
结论标注：**已确认问题** / **待验证风险** / **正常**。

## 0. 结论先行

1. **最需要先处理的两件事**：发布链路不跑 `sync:story`，构建产物会静默发布「章节未同步」占位章；工作台云端默认配置指向 `lynn-hub123/story` 的 `drafts`/`master`，与实际 `interpret-drafts`/`docs/story-drafts`/`main` 三处都不一致。
2. **数据本身是合规的**：`story/chapters/ch01.json` 实测满足 schema v1 §5.1 的 9 条硬规则（三场 14/14/14，硬门禁 2 个，required 与候选一致，r1/r2 未泄露 accept 词）。
3. **但「CI 绿」不能证明契约一致**：CI 只跑仓内 fixture，真实 ch01 不参与任何自动校验，且 fixture 自身不满足 schema（详见 A2）。
4. **草稿 → 交稿这一段有结构性偏差**：工作台导出会覆盖手写 hints、重写 `gateBudget.min`，并能产出 schema 之外的结构（`divider`、`branch`、`o4` 候选 id）。
5. 本次**实际运行**了 `npm ci`、`npx vitest run`、`npm run build`（有/无同步两种）、`sync:story`（默认与显式路径），以及一个只读 schema 校验脚本；**未运行** GitHub Actions、Pages 实际站点、工作台浏览器路径、GitHub Contents API 实际读写。

---

## 1. 验证方式与原始输出

| 动作 | 结果 |
|---|---|
| `npm ci` | `added 439 packages in 5s`，exit 0 |
| `npx vitest run` | `Test Files 39 passed (39)` / `Tests 440 passed (440)` |
| `npm run build`（无 `src/data/story-import/`） | `assets/index-*.js 122.88 kB`；bundle 中 `十七层没有灯` 命中 0 次，只有 `unsynced` 占位 |
| `node scripts/sync-story.mjs ../story-04fx0rsn/chapters` | `已同步 2 个文件 → src/data/story-import/：ch01.json、speakers.json` |
| 同步后 `npm run build` | `assets/index-*.js 134.15 kB`；bundle 命中 `十七层没有灯` |
| `npm run sync:story`（默认路径） | `找不到剧本目录：/workspace/story/chapters`（脚本 exit 1；本工作区的 story 克隆目录名是 `story-04fx0rsn`） |
| 只读校验脚本（ch01 对照 schema §5.1） | `ch01_s1 total=14`、`ch01_s2 total=14`、`ch01_s3 total=14`、`hard_total 2`、`ISSUES: none` |

生成物 `dist/`、`src/data/story-import/` 已删除，`git status` 干净。

---

## 2. interpret `sync:story`

| 编号 | 结论 | 证据 | 影响 |
|---|---|---|---|
| A1 | **已确认问题（高）**：CI 与 Deploy 都不执行 `sync:story`，构建仍成功，产物是占位章 | [deploy.yml](file:///workspace/interpret-bgy4wpfi/.github/workflows/deploy.yml#L21-L30) 只有 `npm ci` + `npm run build`；[ci.yml](file:///workspace/interpret-bgy4wpfi/.github/workflows/ci.yml#L24-L26) 同样无同步；[story.js](file:///workspace/interpret-bgy4wpfi/src/lib/story.js#L7-L32) 未同步时回退 `PLACEHOLDER`；实测无同步产物 122.88 kB 且无章节标题 | 若 Deploy 实际执行并发布，线上会是「章节未同步。先在游戏仓运行 npm run sync:story」的占位章，且 CI 全绿不会告警 |
| A2 | **已确认问题（中）**：测试只覆盖 `story-fixture`，真实 ch01 无自动校验；fixture 自身不符合 schema | [story.test.js](file:///workspace/interpret-bgy4wpfi/src/lib/story.test.js#L2-L3) 导入 fixture；fixture 的 `accept` 是字符串且缺 `failEffect`（[ch01.json](file:///workspace/interpret-bgy4wpfi/src/data/story-fixture/ch01.json#L57-L67)），`r2` 含 accept 词 `collect`（[L64](file:///workspace/interpret-bgy4wpfi/src/data/story-fixture/ch01.json#L64)），speaker 只有 `color` 而无 `role/ttsVoice/defaultEmotion`（[speakers.json](file:///workspace/interpret-bgy4wpfi/src/data/story-fixture/speakers.json#L3)） | schema v1 规则 4/5/9 的回归在 CI 里不可见；fixture 被当成契约样本会掩盖真实偏差 |
| A3 | **待验证风险（低）**：默认路径假设同级目录名恰为 `story`；相对参数以仓根解析；目标目录只增不清理 | [sync-story.mjs](file:///workspace/interpret-bgy4wpfi/scripts/sync-story.mjs#L6-L8)、[L23-L26](file:///workspace/interpret-bgy4wpfi/scripts/sync-story.mjs#L23-L26)；实测默认路径在本工作区直接失败 | 工作区/CI 目录命名一旦不同就要显式传参（本次即如此）；剧本仓删除文件后 game 侧残留旧 JSON（当前只固定读 ch01/speakers，影响有限） |
| A4 | **正常**：路径参数、错误提示、JSON 过滤、目标目录与 `.gitignore` 一致 | 显式传参实测同步 2 个文件；[sync-story.mjs L10-L14](file:///workspace/interpret-bgy4wpfi/scripts/sync-story.mjs#L10-L14) 有可操作报错；`.gitignore` 忽略 `src/data/story-import/`（[.gitignore](file:///workspace/interpret-bgy4wpfi/.gitignore#L12-L13)） | 本地按文档执行可用 |

补充：`story-import` 被 gitignore 意味着**发布物必须由构建期产出**。当前仓库没有任何步骤做这件事，这是 A1 的根因。

---

## 3. schema v1 与游戏侧硬门禁

### 3.1 数据侧核对（正常）

`ch01` 逐条对照 schema §5.1（[schema.md](file:///workspace/story-04fx0rsn/schema.md#L105-L113)）结果：

| 规则 | 实测 |
|---|---|
| 1. `caption.length + beats.length` 8–14 | s1 `4+10=14`、s2 `14`、s3 `14` |
| 2. 候选 1–3，硬门禁必须 1 | 普通回合均 2 个候选；两个硬门禁各 1 个 |
| 3. `gate.required` 与唯一候选 `required` 相同 | s2 `["who","polarity"]`、s3 `["who","action","polarity"]` 全部相等 |
| 4. `accept` 覆盖每个必需槽 | 两条门禁均覆盖，`polarity` 均为 `"negative"` |
| 5. `r1/r2` 不含 accept 词 | 全部未命中（检查了 `no one`/`nobody`/`you`/`open the door` 等） |
| 6. 章内 hard 数在 `gateBudget` 内 | 2 个，预算 2–3 |
| 7. 同场最多 1 个 hard | s2、s3 各 1 |
| 8. 至少 1 张 clue + 1 条 relation | `clue` @ [L202-L209](file:///workspace/story-04fx0rsn/chapters/ch01.json#L202-L209)，`relation` @ [L386-L392](file:///workspace/story-04fx0rsn/chapters/ch01.json#L386-L392) |
| 9. speaker/casting 可解析 | `zhou_yan`/`door_voice`/`phone_voice` 均在 speakers.json |

两条门禁定义见 [ch01.json L269-L287](file:///workspace/story-04fx0rsn/chapters/ch01.json#L269-L287) 与 [L412-L431](file:///workspace/story-04fx0rsn/chapters/ch01.json#L412-L431)。结论：**正常**。

### 3.2 判定与提示链路

| 编号 | 结论 | 证据 | 影响 |
|---|---|---|---|
| B1 | **已确认问题（中）**：R1/R2 用作者静态文案，不消费 `failedSlots`，提示可能与实际缺失槽不符 | [gate.js L191-L217](file:///workspace/interpret-bgy4wpfi/src/lib/gate.js#L191-L217) 返回 `failedSlots`；[StoryComposer.vue L196-L207](file:///workspace/interpret-bgy4wpfi/src/components/StoryComposer.vue#L196-L207) 失败后直接取 `gate.hints.r1/r2`，完全没用 `failedSlots`。例：s3 若只缺 `action`，R1 仍在说「是对门里谁说的」（[ch01 L422](file:///workspace/story-04fx0rsn/chapters/ch01.json#L422)） | 与规格「R1 只点缺失类别」及 `failedSlots` 的用途不一致，玩家会收到错位提示 |
| B2 | **待验证风险（中）**：多候选软回合只对「当前选中候选」的英文做听懂判定，默认选中第一个 | [StoryComposer.vue L119](file:///workspace/interpret-bgy4wpfi/src/components/StoryComposer.vue#L119) 默认 `a`；[L180-L189](file:///workspace/interpret-bgy4wpfi/src/components/StoryComposer.vue#L180-L189) `comprehends(text, picked.en)`；[comprehend.js L25-L31](file:///workspace/interpret-bgy4wpfi/src/lib/comprehend.js#L25-L31) 要求半数实词命中 | 玩家不点候选、直接说成 b 的意思时会被判「没听懂」；StoryView/StoryComposer 无组件测试，未实际跑通玩家路径 |
| B3 | **待验证风险（低）**：运行时没有「门禁句只能 1 个候选」的保护 | [StoryComposer.vue L115-L117](file:///workspace/interpret-bgy4wpfi/src/components/StoryComposer.vue#L115-L117) 渲染全部 `beat.candidates`；判定只看 `gate` | 若作者数据越界，游戏会显示多个候选但只用 gate 判定，玩家看到的选择没有意义 |
| B4 | **待验证风险（低）**：`accept` 缺槽时 fail-open；规格声明的正则写法未实现 | [gate.js L212](file:///workspace/interpret-bgy4wpfi/src/lib/gate.js#L212) `degraded = true; continue`；[StoryComposer L197](file:///workspace/interpret-bgy4wpfi/src/components/StoryComposer.vue#L197) `pass || degraded` 即通过。O1 规格 §4.2 写「字符串/正则/数字归一」（[spec L169](file:///workspace/story-04fx0rsn/specs/2026-11-14-hard-gate-mechanics-design.md#L169)），gate.js 无正则分支 | 数据缺 accept 时门禁静默放行；若作者按规格写正则会被当字面量，永远不命中 |
| B5 | **已确认问题（文档，低）**：schema.md 与 O1 规格字段表不一致；`misheard` 未入 schema | schema 说 Gate「不新增字段」（[schema.md L87](file:///workspace/story-04fx0rsn/schema.md#L87)），但规格允许 `gate.selfAssess`（[spec L349](file:///workspace/story-04fx0rsn/specs/2026-11-14-hard-gate-mechanics-design.md#L349)）；schema 的 speakers 字段表（[L121](file:///workspace/story-04fx0rsn/schema.md#L121)）无 `misheard`，而游戏实际读取（[StoryView.vue L324](file:///workspace/interpret-bgy4wpfi/src/views/StoryView.vue#L324)） | 作者按 schema 写 speakers 会丢掉「没听懂」反应台词 |
| B6 | **正常**：`gateBudget` 只在内容层，游戏不读 | `src` 内 grep `gateBudget` 无逻辑引用（仅两个数据文件命中）；规格 §7.2 明确「配额是内容层约束，不在运行时动态调度」 | 与设计一致；但见 C4 |
| B7 | **待验证风险（低）**：每场条数口径在 schema 内有两种表述 | §2「`beats` 8–14 条消息（caption 计入该数）」[L35](file:///workspace/story-04fx0rsn/schema.md#L35) vs §5.1「`caption.length + beats.length`」[L105](file:///workspace/story-04fx0rsn/schema.md#L105) | ch01 两种口径都通过；但作者按 §2 写「beats 14 + caption 4」会得到 18，直到导出才被拦 |

### 3.3 契约消费面（说明，非缺陷）

游戏实际只消费：`gate.type`、`gate.required`、`gate.accept`、`hints.r1/r2`、`reference`、`failEffect.flag`。
`category`、`hints.r3`、`failEffect.note`、`rating`、`warnings`、`ambience`、`gateBudget`、`casting` 在运行时没有效果（grep 证据：`hints.`/`category`/`failEffect` 仅命中 StoryView L299 与 StoryComposer L207）。因此数据契约不能靠游戏侧兜底，必须在内容侧校验。

---

## 4. interpret-drafts 与 story-workbench

### 4.1 格式匹配（正常）

| 编号 | 结论 | 证据 |
|---|---|---|
| C1 | **正常**：草稿文件与清单结构和工作台读写完全对得上 | 文件根 `{app,version,savedAt,chapter}`（[drafts/ch01.json](file:///workspace/interpret-drafts-j5d8u6x6/docs/story-drafts/ch01.json#L1-L5)）对应保存载荷（[app.js L3873-L3903](file:///workspace/story-04fx0rsn/tools/story-workbench/app.js#L3873-L3903)）；`chapter.nodes/customSpeakers/speakerOverrides/updatedAt` 与加载（[app.js L2887-L2903](file:///workspace/story-04fx0rsn/tools/story-workbench/app.js#L2887-L2903)）一致；`index.json` 的 `chapters[{id,file,title,updatedAt}]`（[index.json](file:///workspace/interpret-drafts-j5d8u6x6/docs/story-drafts/index.json#L5-L18)）与 `writeCloudManifest`（[app.js L3690-L3722](file:///workspace/story-04fx0rsn/tools/story-workbench/app.js#L3690-L3722)）一致；清单时间戳与 `chapter.updatedAt` 逐个相等（已核对） |
| C1b | **正常**：Contents API 用法正确，目录可配置 | GET/PUT 带 `sha`、409 重取重试（[app.js L3882-L3901](file:///workspace/story-04fx0rsn/tools/story-workbench/app.js#L3882-L3901)）；`index.json` 404 时回退目录扫描（[L3684-L3704](file:///workspace/story-04fx0rsn/tools/story-workbench/app.js#L3684-L3704)）；`cloudDirPath()` 支持 `docs/story-drafts`（[L3625-L3631](file:///workspace/story-04fx0rsn/tools/story-workbench/app.js#L3625-L3631)） |

### 4.2 `CLOUD_DEFAULT` 偏差（已确认）

| 编号 | 结论 | 证据 | 影响 |
|---|---|---|---|
| C2 | **已确认问题（高）**：默认仓库、分支、目录三处全错 | [app.js L8-L13](file:///workspace/story-04fx0rsn/tools/story-workbench/app.js#L8-L13)：`repo: 'lynn-hub123/story'`、`branch: 'master'`、`dir: 'drafts'`。实际草稿仓是 `lynn-hub123/interpret-drafts`，默认分支 `main`（`git branch -a` 仅 `main`），目录 `docs/story-drafts`（[drafts 仓](file:///workspace/interpret-drafts-j5d8u6x6/docs/story-drafts/ch01.json)） | 开箱即用会把草稿 PUT 到剧本仓的 `drafts/`（破坏「工作台→草稿仓→剧本仓」单向链路）；`master` 在草稿仓不存在，正确填了仓库也会 422。只有手动改三项才可用 |

### 4.3 导出产物与 schema/workbench 校验

| 编号 | 结论 | 证据 | 影响 |
|---|---|---|---|
| C3 | **已确认问题（中）**：导出时重算 hints，手写 r1/r2/r3 被模板覆盖；模板总是列全部必需槽 | [normalizeGate L1090-L1119](file:///workspace/story-04fx0rsn/tools/story-workbench/app.js#L1090-L1119)：`r1: '这句话还没说清：' + labels`、`r2: '把' + labels + '说完整'`，`labels` 是全部 required；`collectBeats` 对 say 一律调用 `normalizeGate`（[L2266-L2283](file:///workspace/story-04fx0rsn/tools/story-workbench/app.js#L2266-L2283)）；工作台没有任何「r1/r2 不含 accept 词」的校验（grep 仅命中生成代码） | 把 `story/chapters/ch01.json` 导入再导出，两条门禁精心写的提示会变成同一句模板；与 schema「r1 只点缺失类别」冲突 |
| C4 | **已确认问题（中）**：`gateBudget.min` 被改写为实际 hard 数，配额下限永不校验 | [app.js L2476](file:///workspace/story-04fx0rsn/tools/story-workbench/app.js#L2476) `gateBudget: { min: hardCount, max: budgetMax }`；校验只查超上限（[L2425-L2428](file:///workspace/story-04fx0rsn/tools/story-workbench/app.js#L2425-L2428)） | 规格 §7.2「低于 min 给出警告」（[spec L359](file:///workspace/story-04fx0rsn/specs/2026-11-14-hard-gate-mechanics-design.md#L359)）永远不会触发；「每章 2–3 个门禁」在导出侧失去约束 |
| C5 | **已确认问题（中）**：导出可产出 schema v1 之外的结构 | `kind: 'divider'`（[L2345](file:///workspace/story-04fx0rsn/tools/story-workbench/app.js#L2345)，schema §3 只有 4 种 kind）；`candidate.branch`（[L2313](file:///workspace/story-04fx0rsn/tools/story-workbench/app.js#L2313)，schema §3.5 无此字段）；超过 3 个选项时候选 id 为 `o4`…（[L2300](file:///workspace/story-04fx0rsn/tools/story-workbench/app.js#L2300)），schema 只允许 `a/b/c`。另：`choice` 节点开启硬门禁时走 `if (node.gate) beat.gate = node.gate`（[L2287-L2326](file:///workspace/story-04fx0rsn/tools/story-workbench/app.js#L2287-L2326)），未经 `normalizeGate`，`accept` 仍是字符串，而校验要求数组（[L1133-L1137](file:///workspace/story-04fx0rsn/tools/story-workbench/app.js#L1133-L1137)），导致「分支 + 硬门禁」永远无法导出 | 游戏侧 `toMessage` 会把 divider beat 当普通消息（[StoryView L194-L209](file:///workspace/interpret-bgy4wpfi/src/views/StoryView.vue#L194-L209)），模板 divider 分支读 `title/time` 得到空值 → 渲染空行；`branch` 游戏完全忽略，分支正文进不了游戏；分支门禁是不可用路径 |
| C6 | **已确认问题（数据层，中）**：草稿仓现有两份样例都不是可交稿稿 | `ch01.json` 27 个节点、无 `scene` 节点 → 投影 19 条 beats（>14），且无 clue/relation；`ch02.json` 1 个场景 + 0 条 beat（<8）；两份 `id` 为 `ch01`/`ch02`，标题却是「新章节 2/3」（[drafts/ch01 L5-L7](file:///workspace/interpret-drafts-j5d8u6x6/docs/story-drafts/ch01.json#L5-L7)） | 这两份是 UI 试写数据，不能作为链路验收样本；`ch01` 编号与正式章节相同，导出合并时可能覆盖正式 `chapters/ch01.json` |
| C7 | **待验证风险（低）**：并发与凭据 | `writeCloudManifest` 409 后仍用本机 `cloud.manifest` 覆盖（[L3705-L3737](file:///workspace/story-04fx0rsn/tools/story-workbench/app.js#L3705-L3737)）；token 明文存 `localStorage`（[L3531-L3538](file:///workspace/story-04fx0rsn/tools/story-workbench/app.js#L3531-L3538)）；speakers 校验 `fetch('../../chapters/speakers.json')` 失败即静默跳过（[L2178-L2186](file:///workspace/story-04fx0rsn/tools/story-workbench/app.js#L2178-L2186)） | 多作者并发时清单条目可能丢；静态站 XSS 可窃取 PAT；工作台不以剧本仓根目录提供服务时，角色登记校验会静默失效 |

---

## 5. 构建与上线

| 编号 | 结论 | 证据 | 影响 |
|---|---|---|---|
| D1 | **正常（本地已验证）**：`npm ci → vitest → vite build` 全部通过 | 本次实跑：439 packages、440 tests、build 成功；CI 命令一致（[ci.yml](file:///workspace/interpret-bgy4wpfi/.github/workflows/ci.yml#L24-L26)） | 本地工具链无阻塞；CI 本身未实际运行 |
| D2 | **已确认问题（中）**：Deploy 与 CI 相互独立，且不发测试 | [deploy.yml L3-L6](file:///workspace/interpret-bgy4wpfi/.github/workflows/deploy.yml#L3-L6) 与 [ci.yml L3-L6](file:///workspace/interpret-bgy4wpfi/.github/workflows/ci.yml#L3-L6) 同时由 master push 触发；deploy 只有 `npm ci` + `build` | CI 红不阻止发布；叠加 A1，线上可发布占位章 |
| D3 | **待验证风险（低）**：Pages 工作流缺 `actions/configure-pages`，Pages 源设置无法从仓库确认 | [deploy.yml L17-L39](file:///workspace/interpret-bgy4wpfi/.github/workflows/deploy.yml#L17-L39) 有 `pages: write`/`id-token: write`、`upload-pages-artifact@v3`、`deploy-pages@v4`，无 configure-pages | 未实际运行工作流，不能断言 OIDC 发布已通过 |
| D4 | **正常**：`base '/interpret/'` 贯穿产物 | [vite.config.js L6](file:///workspace/interpret-bgy4wpfi/vite.config.js#L6)；实测 `dist/index.html` 引用 `/interpret/assets/...`；manifest `start_url`/`scope` 均为 `/interpret/`；Hash 路由（[router.js L6](file:///workspace/interpret-bgy4wpfi/src/router.js#L6)）不需要 404 回退 | 与 `github.io/interpret/` 匹配 |
| D5 | **已确认问题（低）**：manifest `lang` 为 `en`；仅 SVG 图标、无 apple-touch-icon；`start_url` 硬编码 | 实测 `dist/manifest.webmanifest` `"lang":"en"`（中文应用）；`public/` 只有 4 个 svg；[vite.config.js L19](file:///workspace/interpret-bgy4wpfi/vite.config.js#L19) 写死 `/interpret/` | iOS「添加到主屏幕」图标与语言元数据不正确；改 base 时需同步改两处 |
| D6 | **已确认问题（资源，低/中）**：21MB 历史音频与场景图随每次部署发布，但当前主线不可达 | `public/audio` 640 个 mp3、21MB；`public/scenes` 2 张 jpg、236KB；`dist` 实测 21MB / 653 文件。路由只剩 StoryView（[router.js](file:///workspace/interpret-bgy4wpfi/src/router.js#L5-L10)），StoryView 用 `source:'custom'` 走 TTS（[StoryView L371](file:///workspace/interpret-bgy4wpfi/src/views/StoryView.vue#L371)），只有未挂载的练习视图才会请求 `audio/*.mp3`（[voice.js L44-L45](file:///workspace/interpret-bgy4wpfi/src/lib/voice.js#L44-L45)） | 部署体积与 Pages 上传时间被无关资源占用；SW 的 `audio-v1`/`scenes-v1` 规则在当前主线等于死配置（预缓存只有 13 项 / 约 146–157 KiB） |
| D7 | **待验证风险（低/中）**：CacheFirst + 固定文件名，同名资源更新不会生效 | [vite.config.js L28-L38](file:///workspace/interpret-bgy4wpfi/vite.config.js#L28-L38) `CacheFirst`，缓存名 `audio-v1`/`scenes-v1`；资源名无 hash/revision | 若重新生成 `daily_001.zh.mp3` 或替换 `scn02_tidehead.jpg`，老用户会一直拿到旧文件（当前主线不触发，属遗留模式风险） |
| D8 | **正常**：更新提示与导航兜底已接 | [main.js L14-L21](file:///workspace/interpret-bgy4wpfi/src/main.js#L14-L21) `registerType: 'prompt'` + 自定义「有新版本」刷新条；产物 `sw.js` 含 `cleanupOutdatedCaches` 与 `NavigationRoute(index.html)` | 行为符合设计；但只在页面加载时检查更新 |

预缓存实测：`index.html`、3 个 hash 资源、4 个图标、`manifest.webmanifest`，共 13 项（图标因 `includeAssets` 与 `globPatterns` 重叠重复登记，无害）。

---

## 6. 跨仓边界结论

1. **单向链路在「运行时」成立**：游戏只从 `src/data/story-import/` 读，没有运行时跨仓请求；草稿仓没有被游戏引用。
2. **单向链路在「发布」不成立**：`story-import` 被 gitignore，却没有任何构建/发布步骤生成它（A1）。当前链路实际依赖开发者本机先跑 `sync:story`。
3. **单向链路在「草稿写入」被破坏**：工作台默认写入剧本仓（C2），且草稿 `ch01` 与正式章同号（C6），存在草稿覆盖交付物的路径。
4. **多章交付尚未接线**：schema 支持多章，但游戏固定导入 `ch01.json`（[story.js L60-L61](file:///workspace/interpret-bgy4wpfi/src/lib/story.js#L60-L61)），`ch02` 即使交付也不会被加载。当前应是单章竖切片阶段，属**待确认的范围偏差**，不是缺陷。

---

## 7. 建议处理顺序（仅建议，未改代码）

1. **发布链路**：deploy 在 build 前加入 `sync:story`（或改为从 story 仓 tag/制品拉取），并让 deploy 依赖 CI 成功。
2. **草稿默认值**：把 `CLOUD_DEFAULT` 改为 `lynn-hub123/interpret-drafts` / `main` / `docs/story-drafts`，并把默认值来源收敛到一处文档。
3. **契约校验前移**：CI 增加对真实 `chapters/*.json` 的 schema 校验（复用工作台校验器或独立脚本），fixture 只做访问器单测，不再充当契约样本。
4. **导出保真**：保留手写 hints；R1 按 `failedSlots` 生成；`gateBudget.min` 低于时警告；禁止导出 `divider`/`branch`/非 `a/b/c` 候选 id，或标为不可交稿。
5. **数据清理**：草稿仓的试写数据与正式 `ch01` 编号隔离；确认是否清理 21MB 历史音频并给音频/场景缓存加版本。
6. **文档对齐**：统一 `schema.md` 与 O1 规格（soft/selfAssess/regex/`misheard`/条数口径），避免作者侧两套真相。

---

### 附：未验证项声明

- GitHub Actions 的 ci / deploy 工作流未实际触发；Pages 站点是否已启用、是否已发布占位章未验证。
- 工作台未在浏览器中实际操作；Contents API 的读写、409/422 处理均为代码审阅结论。
- PWA 安装、离线、更新提示、麦克风/语音识别/TTS 未在真实浏览器验证。
- 本地仅验证了 Node 22 下的 `npm ci` / `vitest` / `vite build` 与 sync 脚本，未验证线上构建环境差异。
