#!/usr/bin/env node
/**
 * 新增菜谱 · 第五批：流质期专用补充（把 P1 蛋白池再撑开一点）。
 */
const ALL = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6']

const R = (id, name, category, phaseTags, serves, ingredients, steps, kcal, protein, opts = {}) => ({
  id, name, category, phaseTags, serves,
  ingredients: ingredients.map(([n, a]) => ({ name: n, amount: a })),
  steps: steps.map(([text, time, tip]) => ({ text, time, tip })),
  nutrition: { kcal: `约 ${kcal} kcal`, protein: `约 ${protein}g` },
  substitutes: opts.substitutes ?? [],
  substituteStaples: opts.substituteStaples ?? [],
  tabooFlags: opts.tabooFlags ?? [],
  tips: opts.tips ?? [],
  difficulty: opts.difficulty ?? '简单',
  duration: opts.duration ?? '20 分钟',
})

export const NEW_RECIPES_E = [
  R('r-egg-water-custard', '蒸水蛋', 'protein', ALL, '1 人份',
    [['鸡蛋 1 个', '约 50g'], ['温水 200ml', '适量']],
    [
      ['鸡蛋打散，加 2 倍温水（约 40℃）轻轻搅匀', '3 分钟', '水多是这道菜的关键'],
      ['蛋液过筛两遍，去掉泡沫', '3 分钟', '过筛决定口感是不是滑'],
      ['碗上盖保鲜膜或扣一个盘子', '1 分钟', '防止水汽滴落'],
      ['水开后转最小火蒸 12 分钟', '12 分钟', '全程别大火，表面才不会起蜂窝'],
      ['关火焖 3 分钟再取出', '3 分钟', '表面像镜子一样就成功了'],
    ],
    95, 7,
    {
      substitutes: ['r-steamed-egg', 'r-egg-white-mousse', 'r-chicken-egg-mousse'],
      substituteStaples: ['米汤', '稀米糊', '小米粥'],
      tips: ['比蒸蛋羹更稀更嫩，术后肠胃没恢复时最合适', '放一点香油或者 2 滴酱油味道更好'],
      duration: '20 分钟',
    }),

  R('r-egg-flower-millet-congee', '蛋花小米粥', 'staple', ALL, '1 人份',
    [['小米 40g', '适量'], ['鸡蛋 1 个', '约 50g'], ['清水 700ml', '适量']],
    [
      ['小米淘洗干净，冷水下锅大火烧开', '6 分钟', '一次淘够，别反复搓'],
      ['转小火熬 30 分钟，粥面浮起米油', '30 分钟', '米油是小米最有营养的部分'],
      ['鸡蛋打散，粥沸腾时沿锅边缓缓淋入', '3 分钟', '边淋边搅才能出蛋花'],
      ['再熬 2 分钟关火焖 3 分钟', '5 分钟', '蛋花嫩一点更好消化'],
    ],
    210, 8,
    {
      substitutes: ['r-millet-porridge', 'r-yam-congee', 'r-egg-yolk-congee'],
      substituteStaples: ['水煮蛋', '蒸蛋羹'],
      tips: ['小米养胃 + 蛋花补蛋白，一碗就是一顿完整的早餐', '蛋液一定要沿边淋，直接倒会结成蛋块'],
      duration: '45 分钟',
    }),
]