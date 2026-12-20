# ch01 内容链路实跑记录（2026-12-20）

靶子：`story/chapters/ch01.json`（第一章 · 十七层没有灯）
链路：工作台写稿 → interpret-drafts 草稿 → 交稿导出 schema v1 → story/chapters → `sync:story` → 游戏加载

结论：**这一章在浏览器里能从第一句玩到「完」，两个硬门禁的通过、失败、照读三条路径都实测可用**；但上线链路有三处 P1 断点（部署包缺剧情、章末末句不显示、草稿仓章节与交付稿不同源），详见第 5 节。

![场景界面](chain-check-2026-12-20/game-01-stage.png)

## 1. 环境

| 项 | 值 |
|---|---|
| Node / npm | v22.23.4 / 10.9.9 |
| 浏览器 | Google Chrome 157.0.8103.38（无头，puppeteer-core 驱动） |
| 目录 | `/workspace/interpret-t9o2fbp7`、`/workspace/story-v6h5lmhg`、`/workspace/interpret-drafts-jkd8c31s` |
| 服务 | dev `http://127.0.0.1:5173/interpret/`、构建预览 `http://127.0.0.1:4173/interpret/`、工作台 `http://127.0.0.1:8000/tools/story-workbench/index.html` |

## 2. 可复现步骤

### 2.1 布置同级目录并同步剧情

```bash
cd interpret
npm install                                    # 439 packages，无报错
npm run sync:story                             # 预期失败，见下
npm run sync:story -- ../story-v6h5lmhg/chapters
```

默认路径输出（退出码 1）：

```
找不到剧本目录：/workspace/story/chapters
先克隆 story 仓到同级目录，或传入路径：npm run sync:story -- <chapters 目录>
```

显式路径输出：

```
已同步 2 个文件 → src/data/story-import/：ch01.json、speakers.json
```

同步结果与源文件逐字节一致（`a==b → True`），三场消息数 `[14, 14, 14]`（第一场 4 行 caption + 10 条 beat）。

### 2.2 工作台侧（静态打开，零依赖）

```bash
cd story && python3 -m http.server 8000
# 浏览器打开 http://127.0.0.1:8000/tools/story-workbench/index.html
```

1. 「导入 → 剧本 JSON」选 `chapters/ch01.json`
   → 提示「识别到 1 章：第一章 · 十七层没有灯」，生成 `ch01`：**41 节点**（3 场景 / 15 旁白 / 12 角色 / 6 分支 / 3 玩家单句 / 2 事件卡）。
2. 「交稿检查」→ **0 错误**，1 条建议：「『电梯厅的公告栏』和『门内的声音』的硬门禁挨在一起…（不影响导出）」。
3. 「导出交稿 JSON」→ 下载 `ch01.json`（草稿另存 `ch01.draft.json`）。
4. 「云端草稿」→ 未填令牌时提示「还缺访问令牌」；用桩 `fetch` 回放 drafts 仓真实内容后：列表出现「新章节 2 / 新章节 3」，点「载入」得到 27 节点的 `ch01`。

工作台导出稿与已交付稿逐字段对比：**0 字段丢失，6 处取值变化**

```
gate.hints.r1  「你还没说清，这里到底有没有这个人。」→「这句话还没说清：谁、否定。」
gate.hints.r2  「用否定回答：先否认「有这个人」，再说这里。」→「把谁、否定说完整，再说一次。」
casting        door_voice/phone_voice 顺序互换
新增字段       .scenes[1].beats[10].gate.selfAssess、.scenes[2].beats[8].gate.selfAssess
```

### 2.3 交稿进 story 仓并同步进游戏

工作台导出稿先落在下载目录做对照，**本次未覆盖 `story/chapters/ch01.json`**；如需交付，用导出稿替换该文件后再执行：

```bash
cd interpret
npm run sync:story -- ../story-v6h5lmhg/chapters
npm run dev -- --host 127.0.0.1 --port 5173
```

### 2.4 游戏里玩（Chrome，竖屏 420×900）

打开 `http://127.0.0.1:5173/interpret/`：首屏是场景界面（章节名 / 地点 / 23:40 / 4 行 caption），点击进入聊天流。共 **9 个玩家回合**（7 普通 + 2 硬门禁），按候选句参考译文输入英文后发送。

- 第二场门禁（speech_act）：`You've got the wrong number — there's no one here by that name.` 一次通过。
- 第三场门禁（life_death）：`I'm not opening the door for you.` 一次通过。
- 失败路径：连错 3 次（`I took the box upstairs.` / `Sorry, wrong number.` / `Hello? Is someone there?`）→ r1 提示 → r2 提示 → r3 参考译文 + 「照读 / 说不出口」→ 点「说不出口」写入 `flags.said_name` 并追加「你没有开口。」。
- 照读路径：r3 点「照读」预填参考译文，提交后写 `flags.read_reference`。
- 断点：第二场输入过程中刷新页面，场次、光标、消息流完整恢复，仍在等待输入。

## 3. 运行结果与验证范围

消息流（工作台导出稿换入 `story-import` 后整章重跑同样到达章末）。

### 3.1 已验证

| 项 | 结果 |
|---|---|
| `npm test` | 39 个测试文件 / 440 个用例全部通过 |
| `npm run build` | 成功；`dist` 21 MB（含音频资源） |
| 构建产物实际加载 | `vite preview` 首屏显示「第一章 · 十七层没有灯」+ 4 行 caption |
| 整章通关 | 39 条消息可见，到达「完」；`interpret.story.ch01.v1` 写入 `phase:"end"` |
| 硬门禁通过 | 2/2，均一次通过；门禁前显示「……」prehalt |
| 硬门禁失败 | 3 次后进 r3，`flags.said_name=true` |
| 照读 | 预填参考译文，`flags.read_reference=true` |
| 工作台导入 / 校验 / 导出 | 见 2.2 |
| 云端读取路径 | 桩回放 drafts 仓真实文件后列表、载入、同步检查均正常 |
| 断点续玩 | 刷新后恢复场次与输入位置 |

### 3.2 未验证 / 阻塞

- **GitHub 真实读写：未验证（阻塞）**。无可用 token；匿名请求 `api.github.com` 返回 403 `API rate limit exceeded`。本次用桩 `fetch` 验证了工作台拼出的 URL 与写入文件形态（`ch01.json` + `index.json`，与 drafts 仓现有结构一致）。
- **麦克风录音 / Web Speech 识别：未验证（阻塞）**。无头 Chrome 里 `MediaRecorder`、`webkitSpeechRecognition`、`getUserMedia` 都存在，但没有音频设备；本次全部用键盘输入完成。
- **NPC 朗读（speechSynthesis）：未验证**。环境里 `speechSynthesis` 存在但 `getVoices()` 为 0，无法判断线上朗读音色与时延。
- **真机 iOS/Safari**：未验证。

## 4. 工作台侧一次完整操作留下的状态

- 本机新增章节 `ch01`（41 节点），起始脚手架章节 `draft01` 仍在。
- 云端令牌只存本机，本次用假令牌验证路径后清除。
- 草稿仓 `docs/story-drafts/ch01.json` 与交付稿**不是同一份内容**（见 P1-3）。

## 5. 问题清单（按严重程度）

### P1-1 部署 / CI 构建不带剧情，线上包只有占位章节

- 现象：没有 `src/data/story-import/` 时 `npm run build` 依然成功，产物里打进的是「章节未同步」占位文案；CI 与 Pages 部署都没有执行 `sync:story`，而该目录被 gitignore。
- 证据：`.gitignore` 第 13 行；`.github/workflows/ci.yml` 24–26；`deploy.yml` 26–27；`src/lib/story.js` 7–29（PLACEHOLDER）；实测无同步构建后 `grep -l "章节未同步" dist/assets/index-hATnFAUW.js` 命中。
- 影响：线上点进剧情模式直接显示「章节未同步。先在游戏仓运行 npm run sync:story…」，等于不可玩。
- 是否已修：**否**。需要在 CI 里检出 story 仓后跑 `sync:story`，或把同步产物改成构建时拉取/提交的快照，属于流程决策，本次未动。

### P1-2 章末最后一条旁白不渲染

- 现象：最后一句玩家台词提交后直接进「完」，`ch01_s3_14`（「电梯门开着，停在这一层…最后一行多了一笔，墨还没干」）从未出现在消息流；存档里却有这一条。
- 证据：`src/views/StoryView.vue` 254–266（`finishScene` 立即 `phase.value = 'end'`），217–236（`pump` 推完末条后同 tick 进入结束）；实测自然等待 2 秒后 `{end:true, storageLastUid:"ch01_s3_14 / phase=end"}`。
- 影响：每章收尾镜头丢失，本章丢的是全章最后一个悬念。
- 是否已修：**否**。改法是 `finishScene` 在末条播完后延迟 ~800 ms 再切 end（与换场同样的 800 ms），改动在游戏侧，超出「只修云端默认值」的授权范围。

### P1-3 草稿仓 ch01 与交付稿不同源，无法从草稿复现交付

- 现象：`docs/story-drafts/ch01.json` 标题「新章节 2」、27 节点、无场景节点、无门禁、角色是 `sp_2…sp_8`；同名交稿检查报 **4 条错误**：「场景 1」19 条超上限、无线索卡、无关系卡、未登记角色；另有 7 条空气泡、3 句玩家台词没英文。
- 证据：drafts 仓文件 + 工作台交稿检查输出（见 2.2 第 4 步）。
- 影响：链路中间一环实际上空转——工作台里没有可继续写的 ch01 草稿，作者只能把交付稿反向导入；两处标题/节点数长期漂移。
- 是否已修：**否**（内容问题）。修好默认仓库后至少能连到真实草稿仓，但草稿本身要重存。

### P2-4 工作台 `CLOUD_DEFAULT` 指向错的仓库和目录（已修复）

- 原值：`lynn-hub123/story` / `master` / `drafts`；应为：`lynn-hub123/interpret-drafts` / `main` / `docs/story-drafts`。
- 修复：`tools/story-workbench/app.js` 8–13；同时给 `loadCloudCfg` 加了旧配置迁移（3531–3547，保留令牌），面板 placeholder 与 `index.html` 的 app.js 版本号一并更新。
- 验证（桩 `fetch` 记录实际请求）：

```
GET  /repos/lynn-hub123/interpret-drafts
GET  /repos/lynn-hub123/interpret-drafts/contents/docs/story-drafts?ref=main
GET  .../docs/story-drafts/index.json?ref=main
GET  .../docs/story-drafts/ch01.json?ref=main
PUT  .../docs/story-drafts/ch01.json
PUT  .../docs/story-drafts/index.json
```

  老配置迁移实测：`{"repo":"lynn-hub123/interpret-drafts","branch":"main","dir":"docs/story-drafts","token":"ghp_old"}`，令牌保留。

### P2-5 「导入 → 再交稿」会重写硬门禁提示语，并写入 schema 外字段

- 现象：导出稿的 `gate.hints.r1/r2` 被换成模板文案，`gate` 里多出 `selfAssess: true`。
- 证据：`app.js` 1090–1121（`normalizeGate` 用槽位标签重新生成 hints）、1036 / 1119（`selfAssess`）；对照 diff 见 2.2。
- 影响：作者手写的提示语在二次交稿时丢失；`selfAssess` 不在 `schema.md` §4 的字段表里（游戏不读，属 schema 漂移）。
- 是否已修：**否**。

### P2-6 硬门禁失败的后果只有标记，没有消费点

- 现象：沉默出口写入 `flags.said_name`，但后续剧情不因它改变；`failEffect.note` 写着「第三场门内会直接叫你」，实际第三场台词与成功路径完全一致。
- 证据：`StoryView.vue` 299–300 是唯一写入点；全仓无读取 `story` 的 flags（`PracticeView` 用的 `story.flags` 来自 `bonds.js` 的旧模式）。
- 影响：门禁失败的叙事承诺落空。
- 是否已修：**否**。

### P2-7 云端面板不能改草稿目录

- 现象：面板只有仓库 / 分支 / 令牌三个字段，`dir` 硬编码在默认值里。
- 证据：`app.js` 8–13（`dir`）、3625–3632（`cloudDirPath`）、3999–4005（表单字段）。
- 影响：草稿目录再变只能改代码；没有迁移时老用户永远指向 `drafts`（本次已加迁移）。
- 是否已修：**部分**（默认值 + 旧配置迁移）；目录字段仍未暴露。

### P3-8 `sync:story` 默认路径与克隆目录名强耦合

- 证据：`scripts/sync-story.mjs` 第 7 行 `resolve(root, process.argv[2] || '../story/chapters')`；本环境克隆目录为 `story-v6h5lmhg`，默认命令直接失败。
- 影响：文档里「克隆到同级 story」的假设在当前环境不成立，必须显式传路径。

### P3-9 导出的 `casting` 顺序随内容顺序变化

- `door_voice` 与 `phone_voice` 互换位置；游戏按 id 查表，无行为影响。

### P3-10 首屏 404 `/favicon.ico`

- `index.html` 没有 icon link，浏览器默认请求站点根 favicon；控制台一条 404，无功能影响。

### P3-11 门禁 `degraded` 兜底会静默放行

- 证据：`src/lib/gate.js` 210–217（accept 缺某槽时置 `degraded` 并跳过），`StoryComposer.vue` 197（`result.pass || result.degraded` 都算通过）。
- 本章两个门禁的 `accept` 覆盖完整，未触发；属于内容写错时才暴露的隐患。

### P3-12 交稿校验未覆盖 schema 5.1 第 5 条（r1/r2 不得泄露 accept 词）

- `validateGateForExport`（`app.js` 1123–1147）只查类别、required、accept、reference、failEffect，不查提示语泄露；目前靠模板天然不泄露，作者改写后无保护。

### P3-13 旁白图标按 beat id 硬编码 ch01

- `StoryView.vue` 159–165 的 `BEAT_ICON` 直接写 `ch01_s1_08` 等 id，换章或改稿后图标对不上，只是装饰失效。

## 6. 本次改动

| 文件 | 改动 |
|---|---|
| `story/tools/story-workbench/app.js` | `CLOUD_DEFAULT` 改为 interpret-drafts / main / docs/story-drafts；仓库输入框 placeholder；`loadCloudCfg` 增加旧配置迁移（保留令牌） |
| `story/tools/story-workbench/index.html` | `app.js?v=20261220`（避免静态托管缓存旧脚本） |
| `story/docs/chain-check-2026-12-20/*.png` | 本次实跑截图（场景界面、门禁 r3、章末、工作台） |

未改动游戏侧代码、UI 基线（暗紫黑底、直角、无说明性副标签）与任何测试；`src/data/story-import/`、`dist/` 均为生成物（前者已 gitignore）。

---

# 三个 P0 修复与复验（2026-12-20 第二轮）

## 7.1 门禁误判

判定层（`src/lib/gate.js`）按硬门禁规格 §4.2 / §4.3 增补两条：

1. `accept` 支持正则写法 `/pattern/flags`（规格 §4.2「字符串、正则、数字归一」），跑在规范化后的整句上；写坏的正则退回普通短语匹配，不抛异常。
2. 否认类说法（`wrong number` / `wrong person` / `no such …` / `mistaken`）按否定极性处理，仍遵循 §4.4「极性优先，再查槽位」。

内容层（`chapters/ch01.json`，门禁 A）把 `who` 的可接受说法扩到正常译法：`no one` / `nobody` / `chen chi is not here` / `/no (chen chi|such person|such a person)/` / `/wrong (number|person)/`。提示语 r1/r2 未改，仍不含 accept 词。

回归测试（`src/lib/gate.test.js`，新增 7 条）：

| 输入 | 期望 |
|---|---|
| There is no Chen Chi here. / Chen Chi is not here. / You have the wrong number. / Sorry, wrong number. | 通过 |
| Nobody here has that name. / No such person lives here. / 原参考译文 | 通过 |
| Chen Chi is here. / There is someone named Chen Chi here. / This is Chen Chi. | 不通过（极性相反） |
| No, I'm bringing the box upstairs. | 不通过，缺 `who`（只否定不等于否认这个人） |
| You have the right number. | 不通过 |

实测：游戏里直接输入 `Chen Chi is not here.` 一次通过；`Sorry, wrong number.` 也判通过（此前被误判为失败）。真错答案仍被拦：`I took the box upstairs.` 进 R1，提示「你还没说清，这里到底有没有这个人」。

## 7.2 失败没有后果

游戏侧（`src/lib/story.js`，新增纯函数）支持规格 §7.3 的两类数据：

- `when`：beat 级条件，不命中整条跳过、不占位（支持 `{flag: true|false}`、`all`、`any`）。
- `variants` + `default`：多版本台词，命中第一条；章末 `endings` 按 `priority` 取第一条并留兜底。

内容侧（`chapters/ch01.json`，三场仍各 14 条）：

| flag | 来源 | 可感知后果 |
|---|---|---|
| `said_name` | 门禁 A 沉默 | 第三场门内第一句改为「你刚才跟他说，这里没有陈迟。那我是谁。」 |
| `read_reference` | 任一硬门禁照读 | 同一句改为「那句话你是照着念的，对吧。」 |
| `opened_door` | 门禁 B 沉默 | `ch01_s3_14` 周砚的回应整条隐藏，换成旁白「周砚没有回答。他把手从门把上放下来，退回走廊那片黑里。」 |

单测：`src/lib/story.test.js` 新增 6 条（when 组合、跳过、variant 顺序、default 兜底、结局优先级、线索去重）。

实测（失败路径）：两条门禁都选「说不出口」→ 第三场出现「You told him there was no one here. Then who am I?」（28 条）→ 最后周砚不再回话（38 条为旁白）→ 结算页取 `opened` 结局三行。

## 7.3 章末结局

- 末句渲染：`finishScene()` 在最后一章不再立刻切页，留 `END_HOLD = 900ms`。实测末句「电梯门开着…」连续可见 17 帧（约 900ms）后才进结算。
- 最后一句玩家发言有回应：新增 `ch01_s3_14`（周砚：「The lift's working. Go down. Don't look back.」），失败分支由 `ch01_s3_15` 旁白替代。
- 结算页：章节名 + 完 + 结局解释（2–3 行，来自 `endings.lines`）+ 本遍拿到的线索/关系卡标题 + 「看记录」「从头再看」。
- 回看记录：`phase = 'record'` 复用消息流，只读、无输入框，底部「回到结局」「从头再看」；刷新后从记录页回到结算页。
- 其他：`BEAT_ICON` 末句 id 从 `ch01_s3_14` 改为 `ch01_s3_16`；删掉不再使用的 `.end-line`。

![结算页](end-screen.png)
![失败分支](shot-B-门禁失败.png)

组件测试：`src/views/StoryView.test.js` 新增 2 条（按 flag 取结局与卡片列表、看记录 ↔ 回到结局）。

## 7.4 工作台透传

新增字段不参与工作台编辑，但导入/导出不再丢：`beatToNode` / `collectBeats` 透传 `when`、`variants`、`default`，章节级透传 `endings`；`npc` 节点在没有 `text` 时用 `default.text` 兜底，避免被当成空气泡丢弃。

实测：导入 `chapters/ch01.json` → 交稿检查 0 错误（仅剩相邻硬门禁建议）→ 导出稿保留 4 条 `endings`、1 条 `variants`、2 条 `when`，三场仍为 14 / 14 / 14 条。`schema.md` 已补 §3.6（when/variants）与 §4.5（Ending）。

## 7.5 复验矩阵

| 路径 | 结果 |
|---|---|
| 正常通关（A 用 `Chen Chi is not here.`，B 用参考译文） | 39 条消息，末句可见，`rain` 结局；看记录 39 条可回看；从头再看回到场景界面 |
| 门禁失败（A、B 都沉默） | `said_name` + `opened_door`；门内回指、周砚不再开口；`opened` 结局 |
| 照读（A 连错三次 → 照读，B 用 `I won't let you in.`） | `read_reference`；门内「照着念的」；`read` 结局 |
| `npm test` | 40 个文件 / 458 个用例全过（原 39 / 440） |
| `npm run build` | 成功，PWA 13 条预缓存 |
| 工作台导入→交稿→导出 | 0 错误，新字段保留 |

未验证（与上一轮相同）：真实麦克风录音、Web Speech 识别、TTS 朗读、真机 iOS/Safari、GitHub 真实读写（无 token）。
