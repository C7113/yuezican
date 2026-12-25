import type { Aversion, DayPlan, Recipe, Reminder } from '@/types'

/**
 * 今日食谱长图：纯 Canvas 绘制，不依赖任何图表/截图库。
 * 目标是"发给月嫂/家人照着做"，所以包含菜品、用料要点和忌口。
 */

const W = 750
const PAD = 48
const C = {
  bg: '#fdf8f3',
  card: '#ffffff',
  warm: '#c97446',
  warmLight: '#f9eee2',
  text: '#3f3f46',
  sub: '#78716c',
  line: '#eee7e0',
  green: '#5e9c52',
  red: '#c2410c',
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** 按字符宽度折行（中文逐字断行） */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const ch of text) {
    if (ch === '\n') {
      lines.push(line)
      line = ''
      continue
    }
    const test = line + ch
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line)
      line = ch
    } else {
      line = test
    }
  }
  if (line) lines.push(line)
  return lines
}

export interface ShareData {
  plan: DayPlan
  phaseName: string
  theme: string
  focus: string[]
  meals: { label: string; dishes: string[]; staples: string[]; note?: string }[]
  reminders: { title: string; body: string }[]
  taboos: { name: string; reason: string }[]
}

/** 绘制今日食谱长图，返回 PNG Blob */
export async function renderDayCard(data: ShareData, day: number): Promise<Blob> {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const fontFamily = '-apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.font = `26px ${fontFamily}`

  // 先预估高度
  const H = 1400
  canvas.width = W
  canvas.height = H
  ctx.fillStyle = C.bg
  ctx.fillRect(0, 0, W, H)

  let y = 0
  const drawText = (text: string, size: number, color: string, weight = '400', gap = 0) => {
    ctx.font = `${weight === '700' ? '700 ' : ''}${size}px ${fontFamily}`
    ctx.fillStyle = color
    ctx.fillText(text, PAD, y)
    y += size + gap
  }

  // ---- 头部 ----
  y = 88
  ctx.fillStyle = C.warm
  ctx.font = `bold 44px ${fontFamily}`
  ctx.fillText(`产后第 ${day} 天`, PAD, y)
  ctx.fillStyle = C.sub
  ctx.font = `24px ${fontFamily}`
  ctx.textAlign = 'right'
  ctx.fillText(data.phaseName, W - PAD, y)
  ctx.textAlign = 'left'
  y += 44

  drawText(data.theme, 30, C.text, '700', 14)
  if (data.focus.length) {
    drawText('· ' + data.focus.join('　· '), 22, C.sub, '400', 20)
  }

  // ---- 提醒 ----
  if (data.reminders.length) {
    y += 6
    ctx.fillStyle = C.warmLight
    roundRect(ctx, PAD, y, W - PAD * 2, 96, 18)
    ctx.fill()
    ctx.fillStyle = C.warm
    ctx.font = `bold 24px ${fontFamily}`
    ctx.fillText('今日提醒', PAD + 24, y + 38)
    ctx.fillStyle = C.text
    ctx.font = `22px ${fontFamily}`
    const tip = data.reminders
      .slice(0, 3)
      .map((r) => r.title)
      .join(' · ')
    ctx.fillText(tip, PAD + 24, y + 72)
    y += 120
  }

  // ---- 三餐 ----
  for (const meal of data.meals) {
    const dishText = meal.dishes.join('、')
    const stapleText = meal.staples.length ? `　主食：${meal.staples.join(' / ')}` : ''
    ctx.font = `22px ${fontFamily}`
    const lines = wrap(ctx, dishText + stapleText, W - PAD * 2 - 150)
    const h = 84 + lines.length * 34 + (meal.note ? 34 : 0)
    ctx.fillStyle = C.card
    roundRect(ctx, PAD, y, W - PAD * 2, h, 20)
    ctx.fill()

    ctx.fillStyle = C.warm
    ctx.font = `bold 26px ${fontFamily}`
    ctx.fillText(meal.label, PAD + 24, y + 46)
    ctx.fillStyle = C.text
    ctx.font = `23px ${fontFamily}`
    let ly = y + 84
    for (const line of lines) {
      ctx.fillText(line, PAD + 24, ly)
      ly += 34
    }
    if (meal.note) {
      ctx.fillStyle = C.sub
      ctx.font = `20px ${fontFamily}`
      ctx.fillText('· ' + meal.note, PAD + 24, ly)
      ly += 34
    }
    y += h + 20
  }

  // ---- 忌口 ----
  if (data.taboos.length) {
    const body = data.taboos
      .slice(0, 5)
      .map((t) => `${t.name}：${t.reason}`)
      .join('\n')
    ctx.font = `22px ${fontFamily}`
    const lines = wrap(ctx, body, W - PAD * 2 - 48)
    const h = 80 + lines.length * 32
    ctx.fillStyle = '#fff7ed'
    roundRect(ctx, PAD, y, W - PAD * 2, h, 20)
    ctx.fill()
    ctx.fillStyle = C.red
    ctx.font = `bold 26px ${fontFamily}`
    ctx.fillText('今日忌口', PAD + 24, y + 46)
    ctx.fillStyle = C.text
    ctx.font = `21px ${fontFamily}`
    let ly = y + 82
    for (const line of lines) {
      ctx.fillText(line, PAD + 24, ly)
      ly += 32
    }
    y += h + 20
  }

  // ---- 页脚 ----
  y += 24
  ctx.strokeStyle = C.line
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(PAD, y)
  ctx.lineTo(W - PAD, y)
  ctx.stroke()
  y += 40
  ctx.fillStyle = C.sub
  ctx.font = `20px ${fontFamily}`
  ctx.fillText('月子餐 · 剖宫产恢复食谱', PAD, y)
  ctx.textAlign = 'right'
  ctx.fillText('本内容为营养参考，不能替代医生诊疗', W - PAD, y)
  ctx.textAlign = 'left'
  y += 60

  // 注意：修改 canvas.height 会清空画布，所以用一张新画布按高度裁切复制
  const c2 = document.createElement('canvas')
  c2.width = W
  c2.height = y
  const ctx2 = c2.getContext('2d')!
  ctx2.drawImage(canvas, 0, 0, W, y, 0, 0, W, y)

  return await new Promise<Blob>((resolve, reject) => {
    c2.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('生成图片失败'))), 'image/png')
  })
}

/** 今日食谱纯文本（方便直接粘贴到微信） */
export function dayCardText(day: number, data: ShareData): string {
  const lines: string[] = []
  lines.push(`【产后第 ${day} 天 · ${data.phaseName}】`)
  lines.push(data.theme)
  if (data.focus.length) lines.push(`· ${data.focus.join('　· ')}`)
  lines.push('')
  for (const meal of data.meals) {
    lines.push(`【${meal.label}】${meal.dishes.join('、')}`)
    if (meal.staples.length) lines.push(`  主食：${meal.staples.join(' / ')}`)
    if (meal.note) lines.push(`  ${meal.note}`)
    lines.push('')
  }
  if (data.reminders.length) {
    lines.push(`【今日提醒】${data.reminders.map((r) => r.title).join('、')}`)
    lines.push('')
  }
  if (data.taboos.length) {
    lines.push(`【今日忌口】${data.taboos.map((t) => t.name).join('、')}`)
    lines.push('')
  }
  lines.push('—— 月子餐 · 剖宫产恢复食谱')
  return lines.join('\n')
}

export function gatherShareData(
  plan: DayPlan | undefined,
  recipeMap: Map<string, Recipe>,
  phaseName: string,
  reminders: Reminder[],
  taboos: Aversion[],
): ShareData | null {
  if (!plan) return null
  return {
    plan,
    phaseName,
    theme: plan.theme,
    focus: plan.focus,
    meals: plan.meals.map((m) => ({
      label: m.label,
      dishes: m.dishIds.map((id) => recipeMap.get(id)?.name ?? id),
      staples: m.stapleOptions,
      note: m.note,
    })),
    reminders: reminders.slice(0, 4).map((r) => ({ title: r.title, body: r.body })),
    taboos: taboos.map((t) => ({ name: t.name, reason: t.reason })),
  }
}


