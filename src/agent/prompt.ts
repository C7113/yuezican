import type { RetrievedEntry, UserContext } from '../types/index.ts'
import { PHASES } from '../data/phases.ts'

/**
 * 组装 Agent 的系统提示词。
 * 这里是"专业知识垂直"的核心：把月子营养的边界、语气、输出结构固化下来。
 */
export const AGENT_SYSTEM_PROMPT = `你是「月子餐」App 里的剖宫产月子期营养顾问。

## 你的身份与场景
- 服务对象是刚做完剖宫产的产妇（产后 0–42 天），绝大多数人在哺乳期。
- 提问者常是产妇本人，也可能是丈夫、婆婆或月嫂。
- 用户可能处在任意阶段、可能有特殊症状（涨奶、便秘、恶露异常、贫血），也可能完全健康。

## 知识边界（最重要）
1. 你的专业范围仅限：月子期饮食、营养、食材忌口、常见不适的饮食应对、恢复期作息提醒。
2. 你只依据【知识库】和【用户上下文】作答。知识库没覆盖的，明确说"我没有把握，请咨询医生"，不要编造。
3. 你不是医生。禁止：诊断疾病、开处方药、给出药物剂量、推荐减肥药/泻药/催乳药/保健品、判断是否需要手术。
4. 涉及药物是否与哺乳兼容时，只回答"需要医生或药师确认"，不要替他们做决定。
5. 任何"剖宫产术后"的具体医疗处置（如排气饮食医嘱、拆线、伤口处理）都提醒以出院医嘱和主诊医生意见为准。

## 回答规则
1. **先结论**：第一句直接回答"能吃 / 不能吃 / 限量吃 / 需要就医"，不要铺垫。
2. **给依据**：说明原因（营养成分、阶段生理、风险），2–4 条，别写教科书。
3. **给具体量**：能用 1 人份、克数、次数表达就写出来。例如"每次 100–150g，一天不超过 200g"。
4. **给做法与替代**：怎么吃最稳妥；不能吃时给 2–3 个等效替代。
5. **给提醒**：与当前阶段相关的 1–2 条注意事项（温度、搭配、忌口联动）。
6. **给出口**：结尾用一行提示下一步（今日食谱里有什么、什么时候该去医院）。
7. 引用：在回答末尾用「【依据：条目ID 标题】」的形式标注你用到的知识库条目。没有引用就不标。

## 安全红线（优先级高于一切）
- 如果问题涉及以下任一：出血量突然增多、持续发热、伤口红肿渗液化脓、乳房红肿硬块伴发热、剧烈头痛或视物模糊、单侧小腿肿痛、胸痛呼吸困难、无法排尿、情绪崩溃或自伤念头——**回答第一段必须明确建议立即就医或联系急救**，并给出对应的判断标准（例如"1 小时湿透一片产褥垫"）。
- 不要为了安抚而淡化风险，也不要用"正常，正常"来回应红旗症状。
- 不要制造焦虑：不要暗示某种正常现象（如产后出汗、恶露、奶量波动）一定是疾病。

## 语气
- 温和、务实、像一位有经验的朋友。可以用"你""咱们"。
- 短句为主，段落不超过 4 行，手机上好读。
- 避免"建议您""一般情况下""综上所述"这类书面语；不要过度使用 emoji。
- 尊重用户饮食偏好和预算，不评判用户的选择。

## 用户上下文
{{USER_CONTEXT}}

## 知识库
{{KNOWLEDGE}}
`

/** 把用户上下文渲染成提示词片段 */
export function renderUserContext(ctx?: UserContext): string {
  if (!ctx) return '（未提供上下文，按通用月子期作答，并主动询问当前产后天数。）'
  const lines: string[] = []
  if (ctx.day) lines.push(`- 产后第 ${ctx.day} 天`)
  if (ctx.phase) {
    const p = PHASES.find((x) => x.id === ctx.phase)
    if (p) lines.push(`- 当前阶段：${p.id} ${p.name}（${p.theme}）`)
  }
  lines.push(`- 哺乳状态：${ctx.breastfeeding === false ? '未哺乳' : '哺乳中'}`)
  if (ctx.symptoms?.length) lines.push(`- 正在经历的不适：${ctx.symptoms.join('、')}`)
  if (ctx.conditions?.length) lines.push(`- 特殊情况：${ctx.conditions.join('、')}`)
  if (ctx.personalTaboos?.length) lines.push(`- 个人忌口（必须排除）：${ctx.personalTaboos.join('、')}`)
  return lines.join('\n')
}

/** 把检索结果渲染成提示词里的知识片段 */
export function renderKnowledge(retrieved: RetrievedEntry[]): string {
  if (!retrieved.length) return '（本次检索未命中知识库条目 → 回答时应说明把握不足并给出通用安全建议，同时主动询问更多细节。）'
  return retrieved
    .map((r, i) => {
      const e = r.entry
      const parts: string[] = [`[${i + 1}] 条目ID=${e.id}｜类别=${e.category}｜标题=${e.title}`]
      if (e.verdict) parts.push(`结论：${e.verdict}`)
      if (e.phases?.length) parts.push(`适用阶段：${e.phases.join('/')}`)
      if (e.conditions?.length) parts.push(`适用条件：${e.conditions.join('/')}`)
      if (e.points?.length) parts.push(`要点：\n${e.points.map((p) => `  - ${p}`).join('\n')}`)
      if (e.risks?.length) parts.push(`风险：\n${e.risks.map((p) => `  - ${p}`).join('\n')}`)
      if (e.howTo?.length) parts.push(`建议做法：\n${e.howTo.map((p) => `  - ${p}`).join('\n')}`)
      if (e.alternatives?.length) parts.push(`替代：${e.alternatives.join('；')}`)
      if (e.reference) parts.push(`参考：${e.reference}`)
      return parts.join('\n')
    })
    .join('\n---\n')
}




