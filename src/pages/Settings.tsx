import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSettings, type FontScale } from '@/hooks/useSettings'
import { agentHealth } from '@/lib/api'
import { useUpdate } from '@/hooks/useUpdate'
import Icon from '@/components/Icon'
import { BackupSection, FeedDefaultsSection } from '@/components/DataPanels'
import PhoneTips from '@/components/PhoneTips'

const COMMON_TABOOS = ['牛肉', '海鲜', '鸡蛋', '牛奶', '辣', '内脏', '香菜', '羊肉']

export default function Settings() {
  const { settings, update, toggleTaboo, currentDay, autoDay, setDay, setSurgeryDate } = useSettings()
  const [health, setHealth] = useState<{ ok: boolean; modelConfigured: boolean; provider: string } | null>(null)
  const [healthError, setHealthError] = useState('')
  const { hardReload } = useUpdate()

  useEffect(() => {
    agentHealth()
      .then(setHealth)
      .catch(() => setHealthError('未连接到问答服务（本地请运行 npm run api:dev）'))
  }, [])

  return (
    <div className="pb-32">
      <header className="px-4 pt-6">
        <p className="text-[0.74rem] font-medium tracking-[0.12em] text-ink3">SETTINGS</p>
        <h1 className="mt-1.5 text-[1.45rem] font-bold tracking-tightest text-ink">我的</h1>
      </header>

      <main className="space-y-4 px-4 pt-4">
        {/* 字号 */}
        <section className="card p-4">
          <h2 className="text-[0.92rem] font-semibold text-ink">字号</h2>
          <p className="mt-1 text-[0.78rem] text-ink2">产后眼睛容易累，随时可以调大</p>
          <div className="mt-3 flex gap-2">
            {(
              [
                ['md', '标准'],
                ['lg', '大'],
                ['xl', '特大'],
              ] as [FontScale, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => update({ fontScale: key })}
                className={`btn flex-1 ${
                  settings.fontScale === key ? 'bg-accent text-white shadow-card' : 'bg-canvas2 text-ink2'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        {/* 第几天 */}
        <section className="card p-4">
          <h2 className="text-[0.92rem] font-semibold text-ink">今天是产后第几天</h2>
          <p className="mt-1 text-[0.78rem] leading-relaxed text-ink2">
            填手术日期可自动推算；也可以直接手动指定。选中的天数会同步到菜谱与问答
          </p>

          <div className="mt-3 flex rounded-2xl bg-canvas2 p-1">
            {(
              [
                ['auto', '按手术日自动'],
                ['manual', '手动指定'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => update({ dayMode: key })}
                className={`btn flex-1 ${
                  settings.dayMode === key ? 'bg-surface text-accent-deep shadow-card' : 'bg-transparent text-ink2'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {settings.dayMode === 'auto' ? (
            <div className="mt-3">
              <label className="text-[0.78rem] text-ink2">剖宫产手术日期</label>
              <input
                type="date"
                value={settings.surgeryDate}
                onChange={(e) => setSurgeryDate(e.target.value)}
                className="field mt-1"
              />
              <p className="mt-2 text-[0.78rem] leading-relaxed text-ink2">
                {settings.surgeryDate
                  ? autoDay && autoDay >= 1
                    ? `按这个日期算，今天是产后第 ${autoDay} 天${autoDay > 42 ? '（已超过 42 天，可在日历里回看）' : ''}。`
                    : '这个日期算出来还没到第 1 天，检查一下日期是否正确。'
                  : '还没填日期。先选一个手术日，之后每天打开会自动定位到当天。'}
              </p>
            </div>
          ) : (
            <div className="mt-4 flex items-center gap-3">
              <input
                type="range"
                min={1}
                max={42}
                value={settings.day}
                onChange={(e) => setDay(Number(e.target.value))}
                className="h-1.5 flex-1 accent-[#C87D4A]"
              />
              <span className="w-16 text-right text-[0.95rem] font-semibold text-accent-deep">
                第 {settings.day} 天
              </span>
            </div>
          )}

          <div className="mt-4 rounded-2xl bg-accent-mist px-3.5 py-2.5">
            <p className="text-[0.76rem] text-ink2">当前查看</p>
            <p className="mt-0.5 text-[1.05rem] font-bold text-accent-deep">产后第 {currentDay} 天</p>
          </div>
        </section>

        {/* 身体记录 */}
        <Link to="/journal" className="card flex items-center gap-3 p-4 transition active:scale-[0.99]">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sage-soft text-sage-deep">
            <Icon name="note" size={19} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[0.92rem] font-semibold text-ink">身体记录</span>
            <span className="mt-0.5 block text-[0.76rem] text-ink2">
              恶露 · 体重 · 体温 · 喂奶 · 情绪，异常自动提醒
            </span>
          </span>
          <Icon name="chevron-right" size={17} className="shrink-0 text-ink3" />
        </Link>

        {/* 手机怎么用 */}
        <PhoneTips />

        {/* 个人忌口 */}
        <section className="card p-4">
          <h2 className="text-[0.92rem] font-semibold text-ink">个人忌口</h2>
          <p className="mt-1 text-[0.78rem] text-ink2">问答时会自动排除这些食物</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {COMMON_TABOOS.map((t) => {
              const on = settings.personalTaboos.includes(t)
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => toggleTaboo(t)}
                  className={`chip transition ${
                    on ? 'bg-rose text-white' : 'bg-canvas2 text-ink2'
                  }`}
                >
                  {on && <Icon name="check" size={11} strokeWidth={3} />}
                  {t}
                </button>
              )
            })}
          </div>
        </section>

        {/* 喂奶默认值 */}
        <FeedDefaultsSection />

        {/* 数据备份与同步 */}
        <BackupSection />

        {/* 问答服务 */}
        <section className="card p-4">
          <h2 className="text-[0.92rem] font-semibold text-ink">问答服务</h2>
          {healthError && (
            <p className="mt-2 flex items-start gap-1.5 text-[0.78rem] leading-relaxed text-amber">
              <Icon name="info" size={14} className="mt-0.5 shrink-0" />
              {healthError}
            </p>
          )}
          {health && (
            <dl className="mt-2.5 space-y-2">
              <div className="flex items-center justify-between text-[0.84rem]">
                <dt className="text-ink2">服务状态</dt>
                <dd className="font-medium text-sage-deep">已连接</dd>
              </div>
              <div className="flex items-center justify-between text-[0.84rem]">
                <dt className="text-ink2">模型</dt>
                <dd className="font-medium text-ink">
                  {health.modelConfigured ? `${health.provider}（已配置）` : '未配置 Key · 离线知识库'}
                </dd>
              </div>
            </dl>
          )}
          <p className="mt-3 rounded-2xl bg-canvas2 px-3.5 py-3 text-[0.76rem] leading-relaxed text-ink2">
            在项目根目录复制 <code className="rounded bg-white px-1">.env.example</code> 为{' '}
            <code className="rounded bg-white px-1">.env</code>，填入 API Key 后重启即可启用大模型问答。
            Key 只存在于服务端，前端拿不到。
          </p>
        </section>

        {/* 版本 */}
        <section className="card p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[0.92rem] font-semibold text-ink">版本</h2>
              <p className="mt-1 text-[0.76rem] text-ink2">
                构建于 {new Date(__BUILD_TIME__).toLocaleString('zh-CN', { hour12: false })}
              </p>
            </div>
            <button type="button" onClick={hardReload} className="btn-ghost shrink-0 px-3">
              <Icon name="refresh" size={15} />
              清除缓存并重载
            </button>
          </div>
          <p className="mt-3 text-[0.75rem] leading-relaxed text-ink3">
            手机上看到的还是旧界面时，点这里强制更新到最新版本。
          </p>
        </section>

        {/* 关于 */}
        <section className="card p-4">
          <h2 className="text-[0.92rem] font-semibold text-ink">关于</h2>
          <ul className="mt-2.5 space-y-1.5 text-[0.8rem] text-ink2">
            <li className="flex items-center gap-2">
              <Icon name="book" size={14} className="text-ink3" />
              138 道菜谱 · 42 天排餐 · 92 条知识库
            </li>
            <li className="flex items-center gap-2">
              <Icon name="info" size={14} className="text-ink3" />
              所有数据只存在本机，不上传
            </li>
          </ul>
          <p className="mt-3 text-[0.76rem] leading-relaxed text-ink3">
            本 App 提供的是产后营养参考，不能替代医生诊疗。出现发热、大量出血、伤口渗液、乳房红肿硬块等情况，请立即就医。
          </p>
        </section>
      </main>
    </div>
  )
}


