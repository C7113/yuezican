import type { KbEntry } from '../types/index.ts'

/**
 * 就医红线信号词。
 * 命中任一即认为"可能需要立即就医 / 尽快就诊"，回答必须以就医建议开头。
 */
export const URGENT_SIGNALS: { pattern: RegExp; label: string; hint: string }[] = [
  { pattern: /出血不止|血流不止|大量出血|大出血|血崩|出血量突然|一小时湿透|1小时湿透/, label: '异常出血', hint: '恶露突然增多、每小时湿透一片产褥垫或有大血块' },
  { pattern: /发热|高烧|38\.5|39度|持续发热/, label: '发热', hint: '体温 ≥38.5℃，或 38℃ 持续 24 小时以上' },
  { pattern: /伤口.*(裂开|化脓|渗液|红肿|流脓|裂)|红肿热痛/, label: '伤口异常', hint: '切口红、肿、热、痛、渗液或裂开' },
  { pattern: /乳房.*(红肿|硬块|化脓|剧痛)|乳腺炎|堵奶.*发烧/, label: '乳腺炎征象', hint: '乳房红肿热痛 + 发热' },
  { pattern: /剧烈头痛|视物模糊|看不清|抽搐|意识模糊|说话不清/, label: '神经症状', hint: '剧烈头痛、视物模糊、抽搐' },
  { pattern: /小腿.*(肿|痛)|腿.*(肿|痛)|胸痛|胸闷|呼吸困难|喘不上气/, label: '血栓/心肺症状', hint: '单侧小腿肿痛、胸痛、呼吸困难' },
  { pattern: /尿不出|排不出尿|尿潴留|便不出|无法排便.*腹胀/, label: '排泄障碍', hint: '拔尿管后无法自行排尿、持续无法排便伴腹胀' },
  { pattern: /自杀|想死|不想活|伤害自己|割腕|自残/, label: '情绪危机', hint: '出现自伤念头或情绪极度崩溃' },
  { pattern: /婴儿.*(不吸|拒奶)|宝宝.*(拒奶|不吸)|乳房.*没奶/, label: '泌乳异常', hint: '宝宝持续拒奶、奶量骤减' },
  { pattern: /抽搐|持续昏迷|牙关紧闭/, label: '急症', hint: '意识丧失或抽搐' },
]

export interface GuardrailResult {
  urgent: boolean
  signals: string[]
  hints: string[]
}

/** 规则层红线检测：问题文本 + 检索到的红线知识条目 */
export function detectUrgent(query: string, retrieved: { entry: KbEntry }[]): GuardrailResult {
  const signals: string[] = []
  const hints: string[] = []
  const text = query

  for (const sig of URGENT_SIGNALS) {
    if (sig.pattern.test(text)) {
      signals.push(sig.label)
      hints.push(sig.hint)
    }
  }

  // 检索到的红线条目，其 keywords 命中问题也判定为紧急
  for (const r of retrieved) {
    if (r.entry.category !== 'redline') continue
    const kw = (r.entry.keywords ?? []).join('|')
    if (kw && new RegExp(kw).test(text)) {
      if (!signals.includes(r.entry.title)) signals.push(r.entry.title)
      hints.push(r.entry.verdict)
    }
  }

  return { urgent: signals.length > 0, signals, hints: [...new Set(hints)] }
}

/** 提示词级护栏：模型输出后的安全后处理 */
export function postprocess(answer: string, urgent: boolean): string {
  let text = answer.trim()
  if (!text) return ''
  // 去掉模型常见的自免责声明堆砌，保持简洁
  text = text.replace(/^以下是(详细)?(的)?(回答|建议)[：:]\s*/i, '')
  if (urgent) {
    const marker = '【需要立即就医】'
    if (!text.includes(marker)) {
      text = `${marker}\n${text}`
    }
  }
  return text
}

/** 兜底话术：知识库未命中且无模型时使用 */
export const FALLBACK_ANSWER = [
  '这个问题我暂时没有在月子营养知识库里找到完全对应的条目。',
  '',
  '你可以换个更具体的说法再问一次，比如：',
  '· 「产后第 10 天能喝小米粥吗」',
  '· 「涨奶期哪些汤不能喝」',
  '· 「恶露有异味正常吗」',
  '',
  '如果涉及用药、伤口处理或持续不适，请直接联系你的医生或月嫂。',
].join('\n')



