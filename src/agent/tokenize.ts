/**
 * 中英文混合分词（轻量，无外部依赖）
 * - 连续 CJK 字符 → 一元 + 二元组合（"香蕉" → 香, 蕉, 香蕉）
 * - 拉丁字母/数字 → 整词（小写）
 * 该分词用于知识库召回打分，目标是"命中即可"，不追求语言学精确。
 */
const CJK = /[\u4e00-\u9fa5\u3400-\u4dbf]/
const LATIN_NUM = /[a-z0-9]/i

export function tokenize(input: string): string[] {
  if (!input) return []
  const text = input.toLowerCase()
  const tokens: string[] = []
  let cjkRun = ''
  let latinRun = ''

  const flushCjk = () => {
    if (!cjkRun) return
    for (const ch of cjkRun) tokens.push(ch)
    for (let i = 0; i < cjkRun.length - 1; i++) tokens.push(cjkRun.slice(i, i + 2))
    cjkRun = ''
  }
  const flushLatin = () => {
    if (latinRun) {
      tokens.push(latinRun)
      latinRun = ''
    }
  }

  for (const ch of text) {
    if (CJK.test(ch)) {
      flushLatin()
      cjkRun += ch
    } else if (LATIN_NUM.test(ch)) {
      flushCjk()
      latinRun += ch
    } else {
      flushCjk()
      flushLatin()
    }
  }
  flushCjk()
  flushLatin()
  return tokens
}

/** 从文本中抽取候选关键词（2-4 字中文词 + 英文词），用于精确匹配加分 */
export function extractKeywords(input: string): string[] {
  if (!input) return []
  const out = new Set<string>()
  const cjkSegments = input.match(/[\u4e00-\u9fa5]{2,}/g) ?? []
  for (const seg of cjkSegments) {
    for (let len = 2; len <= 4; len++) {
      for (let i = 0; i + len <= seg.length; i++) {
        out.add(seg.slice(i, i + len))
      }
    }
  }
  const latin = input.match(/[A-Za-z][A-Za-z0-9-]{1,}/g) ?? []
  for (const l of latin) out.add(l.toLowerCase())
  return [...out]
}
