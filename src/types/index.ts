/* =============================================================
 *  月子餐 · 核心数据模型
 *  所有 JSON 数据文件 (src/data/*.json) 的类型定义
 *  ============================================================= */

/** 阶段标识：剖宫产恢复六阶段 */
export type PhaseId = 'P1' | 'P2' | 'P3' | 'P4' | 'P5' | 'P6'

/** 恢复阶段定义 */
export interface Phase {
  id: PhaseId
  /** 第几天开始（含） */
  startDay: number
  /** 第几天结束（含） */
  endDay: number
  name: string
  /** 一句话主题 */
  theme: string
  /** 阶段营养目标 */
  goals: string[]
  /** 每日热量参考区间 */
  kcalRange: [number, number]
  /** 每日蛋白质参考区间 g */
  proteinRange: [number, number]
  /** 阶段必吃食材 */
  mustEat: string[]
  /** 阶段重点忌口（引用 Aversion.id） */
  tabooIds: string[]
  /** 阶段饮食原则 */
  principles: string[]
}

/** 食材 */
export interface Ingredient {
  name: string
  /** 用量，如 "200g" / "2 个" / "少许" */
  amount: string
}

/** 做法步骤 */
export interface RecipeStep {
  text: string
  /** 该步骤耗时，如 "3 分钟" */
  time?: string
  /** 判断标准 / 关键提示 */
  tip?: string
}

/** 营养估算 */
export interface Nutrition {
  /** 约 xxx kcal */
  kcal: string
  /** 约 xx g 蛋白质 */
  protein: string
}

/** 菜品分类 */
export type RecipeCategory =
  | 'staple' // 主食
  | 'protein' // 荤菜 / 蛋白类
  | 'veggie' // 素菜
  | 'soup' // 汤羹
  | 'snack' // 加餐 / 点心
  | 'tonic' // 药膳 / 调理

/** 菜谱 */
export interface Recipe {
  id: string
  name: string
  category: RecipeCategory
  /** 适用阶段 */
  phaseTags: PhaseId[]
  /** 1 人份量描述 */
  serves: string
  ingredients: Ingredient[]
  steps: RecipeStep[]
  nutrition: Nutrition
  /** 同类替换菜 id */
  substitutes: string[]
  /** 搭配主食（可替换） */
  substituteStaples: string[]
  /** 忌口标记（对应 Aversion.id 或自由标签） */
  tabooFlags: string[]
  tips: string[]
  difficulty: '简单' | '中等' | '有点挑战'
  /** 耗时，如 "25 分钟" */
  duration: string
}

/** 一个餐位 */
export interface MealSlot {
  /** 餐位标识 */
  slot: 'breakfast' | 'lunch' | 'dinner' | 'snack1' | 'snack2'
  /** 餐位标题，如 "早餐" */
  label: string
  /** 该餐位包含的菜品 id */
  dishIds: string[]
  /** 该餐位可选主食（可替换） */
  stapleOptions: string[]
  /** 餐位小贴士 */
  note?: string
}

/** 每日食谱 */
export interface DayPlan {
  day: number
  phase: PhaseId
  /** 当日主题 */
  theme: string
  /** 当日营养重点 */
  focus: string[]
  meals: MealSlot[]
  /** 当日特别提醒（引用 Reminder.id） */
  reminderIds: string[]
  /** 当日特别忌口（引用 Aversion.id） */
  tabooIds: string[]
}

/** 忌口作用域 */
export type AversionScope = 'all' | 'phase' | 'condition' | 'personal'

/** 严重度 */
export type AversionSeverity = 'forbidden' | 'limit' | 'caution'

/** 忌口条目 */
export interface Aversion {
  id: string
  /** 名称，如 "山楂" */
  name: string
  /** 别名 / 同义词，检索用 */
  aliases: string[]
  category: string
  scope: AversionScope
  /** 生效阶段（scope=phase 时使用） */
  phases: PhaseId[]
  /** 生效条件（scope=condition 时使用），如 "涨奶期" */
  conditions: string[]
  severity: AversionSeverity
  /** 为什么 */
  reason: string
  /** 替代建议 */
  substitute: string
}

/** 提醒频率 */
export type ReminderFrequency = 'daily' | 'fromDay' | 'once' | 'weekly'

/** 提醒 */
export interface Reminder {
  id: string
  title: string
  frequency: ReminderFrequency
  /** fromDay / once 时生效 */
  fromDay?: number
  /** 结束日（含），用于只覆盖某一段天数的提醒 */
  endDay?: number
  /** once 时的具体天 */
  day?: number
  /** 分类 */
  category: 'wound' | 'lochia' | 'breast' | 'medication' | 'activity' | 'checkup' | 'nutrition' | 'sleep'
  body: string
  /** 优先级 1-3，3 最高 */
  priority: number
}

/* ============== Agent 知识库 ============== */

/** 知识条目类别 */
export type KbCategory =
  | 'ingredient' // 食材准入
  | 'taboo' // 忌口
  | 'symptom' // 症状与应对
  | 'phase' // 阶段知识
  | 'redline' // 就医红线
  | 'faq' // 常见问答
  | 'technique' // 做法 / 技巧
  | 'metric' // 营养量与指标

/** 知识条目 */
export interface KbEntry {
  id: string
  category: KbCategory
  /** 标题 / 食材名 / 症状名 */
  title: string
  /** 别名，检索关键词 */
  aliases: string[]
  /** 结论：能吃 / 不能吃 / 限量 / 需就医 */
  verdict: string
  /** 适用范围 */
  phases?: PhaseId[]
  /** 适用条件 */
  conditions?: string[]
  /** 关键要点（分条） */
  points?: string[]
  /** 风险提示 */
  risks?: string[]
  /** 建议做法 */
  howTo?: string[]
  /** 替代方案 */
  alternatives?: string[]
  /** 关联菜谱 id */
  relatedRecipeIds?: string[]
  /** 严重度 */
  severity: 'green' | 'yellow' | 'orange' | 'red'
  /** 参考依据 */
  reference: string
  /** 关键词（人工补充，提升召回） */
  keywords?: string[]
}

/* ============== Agent 运行时 ============== */

/** 用户上下文：当前处于第几天 / 阶段 */
export interface UserContext {
  /** 产后第几天 */
  day?: number
  phase?: PhaseId
  /** 哺乳状态 */
  breastfeeding?: boolean
  /** 个人忌口 */
  personalTaboos?: string[]
  /** 已知症状 */
  symptoms?: string[]
  /** 慢病 / 特殊情况 */
  conditions?: string[]
}

/** 检索到的知识条目（含得分） */
export interface RetrievedEntry {
  entry: KbEntry
  score: number
  matchedTerms: string[]
}

/** 对话消息 */
export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  /** 引用的知识条目 id */
  citations?: string[]
  /** 是否命中紧急红线 */
  urgent?: boolean
  /** 是否由离线引擎生成 */
  offline?: boolean
  /** 关联菜谱 */
  related?: { id: string; name: string; duration: string }[]
  ts: number
}

/** 问答请求 */
export interface ChatRequest {
  message: string
  context?: UserContext
  history?: ChatMessage[]
}

/** 问答响应 */
export interface ChatResponse {
  answer: string
  citations: string[]
  urgent: boolean
  offline: boolean
  /** 未命中知识库 */
  fallback?: boolean
  /** 追问建议 */
  suggestions?: string[]
  /** 关联菜谱（知识库 ↔ 菜谱库联动） */
  relatedRecipes?: { id: string; name: string; duration: string }[]
}




