#!/usr/bin/env node
/**
 * 生成内容源 Excel 模板（authoring/*.xlsx）
 *
 * 设计约定：
 *  - 多值字段用 " ; " 分隔
 *  - 食材用 "名称::用量"
 *  - 步骤用 "文本::用时::提示"
 *  - 每行一个实体，第一行是表头
 * 非技术同学（营养师 / 月嫂）可直接在这些表里编辑内容，改完跑 npm run data:build。
 */
import fs from 'node:fs'
import path from 'node:path'
import XLSX from 'xlsx'

const ROOT = path.resolve(import.meta.dirname, '..')
const OUT = path.join(ROOT, 'authoring')

const SCHEMAS = {
  'recipes.xlsx': {
    headers: [
      'id', 'name', 'category', 'phaseTags', 'serves', 'ingredients', 'steps',
      'nutrition_kcal', 'nutrition_protein', 'substitutes', 'substituteStaples',
      'tabooFlags', 'tips', 'difficulty', 'duration',
    ],
    rows: [
      [
        'r-millet-porridge', '小米粥', 'staple', 'P1;P2;P3', '1 人份',
        '小米 50g; 水 500ml',
        '小米淘洗 2 次，冷水浸泡 20 分钟::5 分钟::泡过更易煮出米油;; 小火煮 20 分钟至米汤浓稠、表面浮起米油::20 分钟::中途搅拌防粘底;; 关火焖 5 分钟::5 分钟::更浓稠',
        '约 180 kcal', '约 4g', '', '白粥; 山药粥; 南瓜粥',
        '', '小米偏凉，脾胃虚寒者改温热粥; 涨奶期避免大量小米粥配浓汤', '简单', '30 分钟',
      ],
      [
        'r-steamed-egg', '蒸蛋羹', 'protein', 'P1;P2;P3;P4;P5;P6', '1 人份',
        '鸡蛋 1 个; 温水 150ml',
        '鸡蛋打散，加 1.5 倍温水（约 40℃）::3 分钟::水温过高会成蛋花;; 蛋液过筛去掉泡沫和系带::2 分钟::过筛后口感更滑;; 盖保鲜膜，中火蒸 10 分钟::10 分钟::关火焖 2 分钟再开盖',
        '约 75 kcal', '约 7g', 'r-egg-milk-custard; r-fish-mousse', '小米粥; 软面条',
        'KB-TAB-RAW-FOOD', '必须全熟，不加酱油更清淡; 蒸蛋是术后最稳妥的蛋白来源', '简单', '15 分钟',
      ],
      [
        'r-egg-milk-custard', '牛奶蛋羹', 'protein', 'P2;P3;P4;P5;P6', '1 人份',
        '鸡蛋 1 个; 纯牛奶 120ml',
        '鸡蛋打散，加入 1.2 倍温牛奶搅匀::3 分钟::牛奶需先温至 40℃;; 蛋液过筛去泡::2 分钟:;:; 盖保鲜膜，中火蒸 12 分钟::12 分钟::关火焖 3 分钟;; 表面可淋 1 滴香油增加香气::1 分钟::',
        '约 150 kcal', '约 11g', 'r-steamed-egg; r-fish-mousse', '小米粥; 软面条',
        'KB-TAB-RAW-FOOD', '比全蛋羹更补蛋白；乳糖不耐受者改用无乳糖奶', '简单', '20 分钟',
      ],
      [
        'r-fish-mousse', '鳕鱼泥蒸蛋', 'protein', 'P2;P3;P4;P5;P6', '1 人份',
        '鳕鱼 80g; 鸡蛋 1 个; 温水 100ml; 姜 2 片',
        '鳕鱼去皮去刺，加姜片与少许料酒抓匀腌 10 分钟::10 分钟::料酒需彻底挥发;; 去掉姜片，鱼肉剁成细泥::5 分钟:::; 鱼泥与蛋液、温水混合搅匀::2 分钟::; 过筛一次::2 分钟:::; 盖保鲜膜，中火蒸 12 分钟::12 分钟::',
        '约 145 kcal', '约 16g', 'r-steamed-egg; r-egg-milk-custard', '南瓜粥; 软米饭',
        'KB-TAB-RAW-FOOD', '鱼泥好消化，是术后胃口差时的优质蛋白来源', '中等', '30 分钟',
      ],      [
        'r-pumpkin-congee', '南瓜小米粥', 'staple', 'P1;P2;P3;P4;P5;P6', '1 人份',
        '贝贝南瓜 150g; 小米 50g; 水 550ml',
        '南瓜去皮去瓤切小块::5 分钟::切小块更易煮化;; 先煮小米 10 分钟::10 分钟::;:; 加入南瓜继续煮 15 分钟至软烂::15 分钟::用勺背可轻松压碎即熟;; 搅拌成稠粥::2 分钟:',
        '约 200 kcal', '约 4g', 'r-millet-porridge', '山药粥; 红薯粥',
        '', '南瓜升糖指数偏高，血糖异常者减量并搭配蛋白质', '简单', '35 分钟',
      ],
    ],
  },
  'days.xlsx': {
    headers: [
      'day', 'phase', 'theme', 'focus',
      'breakfast_dishes', 'breakfast_staples', 'breakfast_note',
      'lunch_dishes', 'lunch_staples', 'dinner_dishes', 'dinner_staples',
      'snack1_dishes', 'snack1_staples', 'snack2_dishes', 'snack2_staples',
      'reminderIds', 'tabooIds',
    ],
    rows: [
      [1, 'P1', '术后第一天 · 以通为主', '排气为第一目标; 只吃流质与半流质',
        'r-millet-porridge', '白粥', '少量多次，每 2 小时进食一次',
        'r-steamed-egg; r-pumpkin-congee', '软面条', 'r-millet-porridge', '南瓜粥',
        'r-steamed-egg', '温牛奶', '', '',
        'rm-daily-lochia; rm-daily-wound; rm-activity-early', 'KB-TAB-BEANS-GAS; KB-TAB-THICK-BROTH'],
      [2, 'P1', '术后第二天 · 等待排气', '继续流质，观察腹胀与排气; 下床活动',
        'r-pumpkin-congee', '小米粥', '', 'r-steamed-egg; r-millet-porridge', '烂面条', 'r-steamed-egg', '软面条',
        'r-pumpkin-congee', '温牛奶', '', '',
        'rm-daily-lochia; rm-daily-wound; rm-activity-early', 'KB-TAB-BEANS-GAS; KB-TAB-COLD-FOOD'],
      [3, 'P1', '术后第三天 · 排气后进阶', '排气后由流质转半流质; 可加软食',
        'r-millet-porridge; r-steamed-egg', '南瓜粥', '', 'r-steamed-egg; r-pumpkin-congee', '软米饭', 'r-pumpkin-congee; r-steamed-egg', '软面条',
        'r-steamed-egg', '温牛奶', '', '',
        'rm-daily-lochia; rm-daily-wound; rm-activity-early', 'KB-TAB-BEANS-GAS'],
    ],
  },
  'aversions.xlsx': {
    headers: ['id', 'name', 'aliases', 'category', 'scope', 'phases', 'conditions', 'severity', 'reason', 'substitute'],
    rows: [
      ['KB-TAB-ALCOHOL', '酒精及含酒精饮品', '酒; 月子酒; 酒酿', '饮品', 'all', '', '', 'forbidden', '酒精进入乳汁影响婴儿', '用姜葱蒜提味'],
      ['KB-TAB-BEANS-GAS', '产气豆类', '豆浆; 豆类; 碳酸饮料', '食材', 'phase', 'P1', '', 'limit', '术后肠道未恢复加重腹胀', '改喝小米粥'],
      ['KB-TAB-THICK-BROTH', '浓油高汤', '浓汤; 老母鸡汤', '汤羹', 'phase', 'P1;P2;P3', '涨奶', 'limit', '高脂抑制排奶且热量高', '鲫鱼豆腐清汤'],
      ['KB-TAB-COLD-FOOD', '生冷食物与冰饮', '冰水; 刺身; 冰淇淋', '饮品', 'phase', 'P1;P2;P3', '', 'forbidden', '刺激肠道且有感染风险', '常温水果、蒸熟食用'],
      ['KB-TAB-BLOOD-ACTIVATING', '活血化瘀类食材药材', '红花; 当归; 益母草', '药材', 'phase', 'P1;P2', '恶露偏多', 'forbidden', '促进子宫收缩增加出血', '恶露干净后遵医嘱使用'],
      ['KB-TAB-RAW-FOOD', '生食与高风险食品', '生鱼片; 溏心蛋; 生奶', '食材', 'all', '', '', 'forbidden', '产后免疫力低，感染风险高', '所有食物彻底加热'],
    ],
  },
  'reminders.xlsx': {
    headers: ['id', 'title', 'frequency', 'fromDay', 'day', 'category', 'body', 'priority'],
    rows: [
      ['rm-daily-lochia', '记录恶露', 'daily', '', '', 'lochia', '每天记录恶露的量、颜色、有无血块与气味。1 小时湿透一片产褥垫属异常，立即就医。', 3],
      ['rm-daily-wound', '观察切口', 'daily', '', '', 'wound', '保持切口清洁干燥。咳嗽或起身时用手按压切口，红肿渗液及时就医。', 3],
      ['rm-activity-early', '尽早下床活动', 'daily', '', '', 'activity', '麻醉清醒后尽早下床，每天累计活动 20–40 分钟，踝泵每小时 20 次，预防血栓与肠麻痹。', 2],
      ['rm-daily-baby', '按需哺乳与排空', 'daily', '', '', 'breast', '每 2–3 小时哺乳一次并排空，喂前热敷、喂后冷敷，避免暴力揉搓。', 2],
      ['rm-daily-medication', '按时服药', 'daily', '', '', 'medication', '铁剂、钙剂、宫缩药按医嘱服用；铁剂与钙剂间隔 2 小时，避开茶与咖啡。', 2],
      ['rm-daily-hydration', '保证饮水', 'daily', '', '', 'nutrition', '每天 2000–3000ml 水，小口多次，晨起空腹一杯温水。', 2],
      ['rm-checkup-7', '拆线/复诊', 'once', '', 7, 'checkup', '术后第 7 天通常复诊拆线，提前带上出院小结与母子健康手册。', 3],
      ['rm-checkup-42', '产后 42 天复查', 'once', '', 42, 'checkup', '产后 42 天到产科复查：评估恶露、子宫复旧、切口、盆底肌、血常规与情绪。', 3],
    ],
  },
}

function writeWorkbook(fileName, schema) {
  const ws = XLSX.utils.aoa_to_sheet([schema.headers, ...schema.rows])
  ws['!cols'] = schema.headers.map((h) => ({ wch: Math.max(12, Math.min(40, h.length * 2 + 6)) }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1')
  const target = path.join(OUT, fileName)
  XLSX.writeFile(wb, target)
  console.log(`  ✓ ${path.relative(ROOT, target)}（${schema.rows.length} 行示例数据）`)
}

fs.mkdirSync(OUT, { recursive: true })
console.log('生成内容源 Excel：')
for (const [name, schema] of Object.entries(SCHEMAS)) {
  writeWorkbook(name, schema)
}
console.log('\n提示：直接编辑这些表 → 执行 npm run data:build 生成 JSON → npm run data:validate 校验。')

