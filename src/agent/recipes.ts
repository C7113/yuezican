import recipesJson from '../data/recipes.json' with { type: 'json' }
import kbLinksJson from '../data/kb-links.json' with { type: 'json' }

/**
 * 读取菜谱库与知识库关联表。
 * 用 JSON import 而不是 fs，这样同一份代码在浏览器、Node、Serverless 三处都能跑，
 * 从而支持：① 纯静态部署 ② 单文件离线 HTML ③ 服务器端函数
 */
export interface RecipeLite {
  id: string
  name: string
  category: string
  duration: string
}

const recipes = recipesJson as RecipeLite[]
const links = kbLinksJson as Record<string, string[]>

export function loadRecipes(): RecipeLite[] {
  return recipes
}

export function loadKbLinks(): Record<string, string[]> {
  return links
}

/** 根据知识条目 id，取出关联的菜谱（去重，最多 limit 条） */
export function relatedRecipes(kbIds: string[], limit = 4): RecipeLite[] {
  const byId = new Map(recipes.map((r) => [r.id, r]))
  const out: RecipeLite[] = []
  const seen = new Set<string>()
  for (const kid of kbIds) {
    for (const rid of links[kid] ?? []) {
      if (seen.has(rid)) continue
      const r = byId.get(rid)
      if (!r) continue
      seen.add(rid)
      out.push(r)
      if (out.length >= limit) return out
    }
  }
  return out
}

