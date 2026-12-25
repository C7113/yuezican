# 月子餐 · 剖宫产恢复食谱 PWA

给剖宫产产妇的**每日营养食谱 + 忌口提醒 + 营养问答**移动端应用。

- 42 天（6 阶段）逐日食谱，点开任意一道菜看完整制作步骤
- 每道菜都带**替换菜**与**替换主食**
- 每日提醒 + 全程/阶段/条件性**忌口**
- 内置**月子营养问答 Agent**（92 条专业知识库 + 安全护栏 + 就医红线）
- 手机浏览器打开 → "添加到主屏幕" → 像 App 一样离线可用

> ⚠️ 本项目提供的是**营养参考**，不能替代医生诊疗。术后饮食请以出院医嘱为准。

---

## 快速开始

```bash
npm install

# 1) 内容管线
npm run authoring:init    # 生成 authoring/*.xlsx 内容源模板
npm run data:build       # Excel → src/data/*.json + 知识库↔菜谱联动
npm run data:validate    # 数据校验（有错则退出码非 0）

# 内容源 ↔ Excel 双向同步
node scripts/authoring-sync.mjs --export   # authoring/source/*.json → recipes.xlsx
node scripts/authoring-sync.mjs --import   # recipes.xlsx → authoring/source/*.json
node scripts/plan-days.mjs             # 按阶段约束生成 42 天排餐
node scripts/agent-eval.mjs            # Agent 回归评测（15 条）

# 2) 本地运行
npm run api:dev          # 终端 A：问答 API（8787）
npm run dev              # 终端 B：前端（5173，已代理 /api → 8787）
```

手机同一 WiFi 下访问 `http://<电脑局域网IP>:5173` 即可；生产构建用 `npm run build` → `dist/`。

## 接入模型 API Key（Agent 问答）

```bash
cp .env.example .env
```

编辑 `.env`：

```bash
AGENT_PROVIDER=deepseek          # openai | deepseek | qwen | zhipu | moonshot | anthropic | custom
AGENT_API_BASE=https://api.deepseek.com/v1
AGENT_API_KEY=sk-你的key
AGENT_MODEL=deepseek-chat
```

重启 `npm run api:dev`。**不配置也能用**——会自动切到离线知识库模式，直出条目原文并标注引用。

Key 只存在于服务端（`.env` 已在 `.gitignore` 中），前端永远拿不到。

## 手机访问的四种方式

| 方式 | 命令 / 地址 | 账号 | 电脑需开机 | 离线可用 | 网址稳定 |
|---|---|---|---|---|---|
| **公网隧道**（推荐先用这个） | `npm run tunnel` → 自动出公网 https 网址 + 二维码 | 不需要 | 是 | ✅ | 断线重连后变化 |
| 局域网 | http://192.168.5.207:4173 | 不需要 | 是 | ❌ | ✅ |
| 单文件离线版 | `npm run build:single` → 传到手机 | 不需要 | 否 | ✅ | ✅ |
| Vercel 正式部署 | `npm run build:vercel` + `vercel deploy --prebuilt --prod` | 需要 Vercel 账号 | 否 | ✅ | ✅ |

公网隧道用的是 serveo.net 的免注册 SSH 反向隧道，脚本会自动：
打印公网地址 → 写入 `dist/tunnel-url.txt` → 生成二维码 `dist/qr/qr-public.png` → 断线自动重连。

> Vercel CLI 在本机会报 `[ENOENT] spawn cmd.exe`（CLI 自身 spawn 问题），
> 所以我们用 `scripts/build-vercel-output.mjs` 自己造 Build Output，
> 再用 `vercel deploy --prebuilt --prod` 上传，绕开本地构建。

推荐 Vercel（自带 Serverless Functions，`api/chat.ts` 会自动生效）：

```bash
npm i -g vercel
vercel          # 预览
vercel --prod   # 生产
```

其他静态托管（GitHub Pages / Netlify）也能跑前端，但需要单独部署 `api/chat.ts` 这一个函数。

## 目录结构

```
src/
├─ data/
│  ├─ kb.ts              ★ Agent 知识库（92 条，唯一的 Agent 事实来源）
│  ├─ phases.ts          ★ 42 天六阶段定义
│  ├─ recipes.json       ← authoring/recipes.xlsx 生成
│  ├─ days.json          ← authoring/days.xlsx 生成
│  ├─ aversions.json     ← authoring/aversions.xlsx 生成
│  └─ reminders.json     ← authoring/reminders.xlsx 生成
├─ agent/                ★ 问答 Agent
│  ├─ index.ts           编排：检索 → 护栏 → 生成 → 输出
│  ├─ retrieve.ts        混合召回打分
│  ├─ prompt.ts          系统提示词 + 上下文渲染
│  ├─ guardrails.ts      就医红线检测与输出后处理
│  ├─ offline.ts         离线规则引擎（无 Key 时的兜底）
│  └─ providers/         模型适配器（openai / anthropic / 通用）
├─ pages/                今日 / 问答 / 菜谱 / 我的
├─ components/           菜品卡片、步骤、提醒、导航
└─ hooks/                数据与设置（localStorage）
authoring/
├─ source/*.json         ★ 菜谱内容源（批量生成的母版，按类别分文件）
├─ recipes.xlsx          菜谱表（由 source 导出，可编辑后 --import 回导）
├─ days.xlsx             排餐表
├─ aversions.xlsx        忌口表
└─ reminders.xlsx        提醒表
scripts/                 authoring-init / authoring-sync / xlsx-to-json / plan-days / link-kb-recipes
                          / agent-eval / validate / gen-icons / shoot
api/chat.ts              Serverless 入口
server/dev.ts            本地 API
docs/agent-design.md     ★ Agent 专业设计文档
docs/data-model.md       数据模型说明
```

## 内容维护流程

1. 用 Excel 编辑 `authoring/recipes.xlsx` / `days.xlsx` / `aversions.xlsx` / `reminders.xlsx`
2. `npm run data:build` 生成 JSON
3. `npm run data:validate` 校验（引用完整性、阶段归属、营养区间、7 天重样）
4. 校验通过后再 `npm run build`

知识库（`src/data/kb.ts`）是 TypeScript 文件而非 Excel：条目是长文本、需要交叉引用与逐条评审，TS 的 diff 与类型检查更合适。

## 当前进度

| 阶段 | 内容 | 状态 |
|---|---|---|
| 1 | 工程骨架、数据模型、Excel 管线、Agent 知识库与管道、最小前端 | ✅ 已完成 |
| 2 | 42 天阶段营养目标与忌口体系定稿 | ✅ 已完成（`phases.ts` + 知识库） |
| 3 | 菜谱库批量撰写 | ✅ 已完成：**138 道**（主食 28 / 汤羹 20 / 荤菜 40 / 素菜 30 / 加餐 20），每道含详细步骤、替换菜与替换主食 |
| 3b | 知识库 ↔ 菜谱库自动联动 | ✅ 已完成：20 条食材类知识条目关联到 63 道菜，Agent 回答可直达菜谱 |
| 4 | 42 天排餐编排 | ✅ 已完成：scripts/plan-days.mjs 约束求解生成 42 天（每日热量/蛋白落在阶段区间 ±5%/+8%，同菜 7 天冷却，术后前 3 天单独低区间），已启用 118/138 道菜 |
| 4b | 日历页 + 第几天选择器 | ✅ 已完成：42 天月历（阶段配色）、点选切换；支持填**手术日期自动推算第几天**，也可手动指定 |
| 5d | 全站 UI 重设计 | ✅ 已完成：建立设计系统（暖米画布 + 陶土主色 + 鼠尾草/玫瑰辅色、28px 圆角、双层柔和阴影、SVG 线性图标集替代 emoji）；信息架构调整为 5 个标签页（今日/菜谱/喂奶/问答/我的），日历与采购清单改为折叠面板 |
| 5c | 今日页瘦身 + 喂奶记录 | ✅ 已完成：今日页只保留「照看仪表盘」（今天的安排摘要 → 跳菜谱页、喂奶记录、产后提醒、今日忌口）；新增**喂奶记录**：母乳/奶粉切换、量与时间（默认当前时间可改）、自动算每次间隔/平均间隔/距上次时长/今日总量，可删除；菜谱页分「今天/全部」两个标签 |
| 5b | 照着做模式（面向丈夫/月嫂等执行者） | ✅ 已完成：首页变任务清单——提前准备（泡发/解冻/发面/包饺子）+ 按时间轴做菜（早7:00→午11:30→晚18:00，每道菜标耗时步数）+ 一键展开做法与替换菜；导航按使用频率重排（今日/清单/菜谱/日历/问答/我的） |
| 5 | 采购清单 + 身体记录 + 一键分享 + Agent 评测集 | ✅ 已完成：采购清单（今天/7 天/42 天三档，87 种食材自动归类勾选，可复制/分享）；身体记录（恶露/体重/体温/喂奶/情绪，异常自动弹就医提醒，趋势图）；一键分享（Canvas 生成食谱长图 + 复制文本 + 系统分享）；docs/agent-eval.json 15 条回归用例全部通过 |
| 6 | 部署上线 + 真机验收 | ⬜ 待做 |







