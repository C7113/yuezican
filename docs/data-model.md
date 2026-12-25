# 数据模型说明

## 三层结构

```
Recipe（菜谱库）  ──引用──▶  DayPlan（42 天排餐表）  ──叠加──▶  Aversion / Reminder
      ▲                                                              ▲
      └──────────────── KB（Agent 知识库，引用 recipeIds）─────────┘
```

### 1. 菜谱库 `src/data/recipes.json`
每道菜是一个**可复用单元**，被多天的餐位引用。菜名/类别/阶段标签一旦定稿就不再随排餐改变，
这样「替换菜」「忌口标记」「营养估算」只需要维护一处。

### 2. 排餐表 `src/data/days.json`
只存「第 N 天吃了哪些菜 id + 主食选项 + 当日提醒/忌口 id」，
不重复菜谱内容。校验脚本保证：引用 id 存在、阶段归属正确、每日营养合计达标、7 天内不重样。

### 3. 忌口 `src/data/aversions.json` / 提醒 `src/data/reminders.json`
- 忌口作用域：`all`（全程）/ `phase`（阶段）/ `condition`（条件，如涨奶期）/ `personal`（用户自定义）
- 提醒频率：`daily`（每日）/ `fromDay`（第 N 天起）/ `once`（某天一次性，如复诊）/ `weekly`

### 4. 知识库 `src/data/kb.json`
Agent 的检索源，与菜谱库互相引用（`relatedRecipeIds`）。
条目结构见 `src/types/index.ts` 的 `KbEntry`。
