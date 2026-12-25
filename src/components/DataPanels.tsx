import { useEffect, useRef, useState } from 'react'
import { useFeedDefaults } from '@/hooks/useFeedDefaults'
import { FEED_META, type FeedType } from '@/hooks/useFeeding'
import {
  applyBackup,
  buildBackup,
  mergeFeedingIntoLocal,
  mergeFeedings,
  readBackupFile,
  shareBackup,
} from '@/lib/storage'
import {
  clearGistConfig,
  createGist,
  fetchGist,
  getLastSyncTime,
  loadGistConfig,
  pushGist,
  saveGistConfig,
  type GistConfig,
} from '@/lib/gistSync'
import { applySetup, buildSetupUrl, parseSetupText } from '@/lib/setupLink'
import QrCode from '@/components/QrCode'
import Icon from '@/components/Icon'

/** 喂奶默认值：决定"记一次"面板里预填多少 */
export function FeedDefaultsSection() {
  const { defaults, update } = useFeedDefaults()
  const rows: { key: FeedType; label: string; unit: string }[] = [
    { key: 'direct', label: '亲喂时长', unit: '分钟' },
    { key: 'bottle', label: '瓶喂母乳', unit: 'ml' },
    { key: 'formula', label: '奶粉', unit: 'ml' },
  ]

  return (
    <section className="card p-4">
      <h2 className="text-[0.92rem] font-semibold text-ink">喂奶默认值</h2>
      <p className="mt-1 text-[0.78rem] leading-relaxed text-ink2">
        点"记一次"时面板会先填这些数值，你再改
      </p>

      <div className="mt-3 space-y-2.5">
        {rows.map((r) => (
          <div key={r.key} className="flex items-center gap-3">
            <span className="w-24 shrink-0 text-[0.84rem] text-ink2">{r.label}</span>
            <input
              type="number"
              inputMode="numeric"
              value={defaults[r.key]}
              onChange={(e) => update({ [r.key]: Number(e.target.value) || 0 })}
              className="field flex-1 py-2.5 text-right"
            />
            <span className="w-8 shrink-0 text-[0.76rem] text-ink3">{r.unit}</span>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => update({ useLast: !defaults.useLast })}
        className="mt-3.5 flex w-full items-center gap-2.5 rounded-2xl bg-canvas2 px-3.5 py-3 text-left"
      >
        <span
          className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition ${
            defaults.useLast ? 'bg-sage' : 'bg-line'
          }`}
        >
          <span
            className={`h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
              defaults.useLast ? 'translate-x-4' : 'translate-x-0'
            }`}
          />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[0.86rem] font-medium text-ink">用上一次的实际用量</span>
          <span className="mt-0.5 block text-[0.74rem] leading-relaxed text-ink2">
            打开时直接沿用上次那次的量（比如一直喝 120ml 就不用每次改）
          </span>
        </span>
      </button>
      <p className="mt-2 text-[0.72rem] text-ink3">
        常用快捷值：亲喂 {FEED_META.direct.presets.join('/')} 分钟 · 奶粉 {FEED_META.formula.presets.join('/')} ml
      </p>
    </section>
  )
}

/** "刚刚 / 3 分钟前 / 昨天" 这样的人话时间 */
function humanAgo(ts: number | null): string {
  if (!ts) return '还没同步过'
  const diff = Date.now() - ts
  if (diff < 0) return '刚刚'
  const min = Math.floor(diff / 60000)
  if (min < 1) return '刚刚'
  if (min < 60) return `${min} 分钟前`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h} 小时前`
  const d = Math.floor(h / 24)
  if (d < 30) return `${d} 天前`
  return new Date(ts).toLocaleDateString('zh-CN')
}

/** 数据备份与同步：本机文件 + GitHub Gist 双向同步 */
export function BackupSection() {
  const fileRef = useRef<HTMLInputElement>(null)
  const [token, setToken] = useState('')
  const [gistId, setGistId] = useState('')
  const [cfg, setCfg] = useState<GistConfig | null>(() => loadGistConfig())
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [lastSync, setLastSync] = useState<number | null>(() => getLastSyncTime())
  const [showQr, setShowQr] = useState(false)
  const [showPasteArea, setShowPasteArea] = useState(false)
  const [pasteText, setPasteText] = useState('')

  const say = (ok: boolean, text: string) => setMsg({ ok, text })

  // 让"上次同步"的时间自己走动
  useEffect(() => {
    const t = window.setInterval(() => setLastSync(getLastSyncTime()), 30000)
    return () => window.clearInterval(t)
  }, [])

  const doExport = async () => {
    setBusy(true)
    try {
      const r = await shareBackup(buildBackup())
      if (r === 'shared') say(true, '已打开分享面板，存到"文件"或发到微信都行')
      else if (r === 'downloaded') say(true, '已下载备份文件')
      else say(false, '这台设备不支持分享，试试下面的 GitHub 同步')
    } finally {
      setBusy(false)
    }
  }

  const doImport = async (file?: File) => {
    if (!file) return
    setBusy(true)
    try {
      const payload = await readBackupFile(file)
      const local = buildBackup()
      const merged = mergeFeedings(local.feeding, payload.feeding)
      applyBackup({ ...payload, feeding: merged })
      say(true, `已恢复，共 ${merged.length} 条喂奶记录`)
    } catch (e) {
      say(false, e instanceof Error ? e.message : '恢复失败')
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const doCreate = async () => {
    if (!token.trim()) return say(false, '先填 Token')
    setBusy(true)
    try {
      const id = await createGist(token.trim())
      const c = { token: token.trim(), gistId: id }
      saveGistConfig(c)
      setCfg(c)
      setGistId(id)
      setLastSync(getLastSyncTime())
      say(true, `已创建 Gist（${id.slice(0, 8)}…），之后会自动同步`)
    } catch (e) {
      say(false, e instanceof Error ? e.message : '创建失败')
    } finally {
      setBusy(false)
    }
  }

  const doConnect = async () => {
    if (!token.trim() || !gistId.trim()) return say(false, 'Token 和 Gist ID 都要填')
    setBusy(true)
    try {
      const c = { token: token.trim(), gistId: gistId.trim() }
      saveGistConfig(c)
      const remote = await fetchGist(c)
      const local = buildBackup()
      const merged = mergeFeedings(local.feeding, remote?.feeding ?? [])
      mergeFeedingIntoLocal(merged)
      await pushGist(c, { ...local, feeding: merged })
      setCfg(c)
      setLastSync(getLastSyncTime())
      say(true, `已连接并同步，共 ${merged.length} 条记录`)
    } catch (e) {
      say(false, e instanceof Error ? e.message : '连接失败')
    } finally {
      setBusy(false)
    }
  }

  const doSync = async () => {
    if (!cfg) return say(false, '还没连接 Gist')
    setBusy(true)
    try {
      const remote = await fetchGist(cfg)
      const local = buildBackup()
      const merged = mergeFeedings(local.feeding, remote?.feeding ?? [])
      mergeFeedingIntoLocal(merged)
      await pushGist(cfg, { ...local, feeding: merged })
      setLastSync(getLastSyncTime())
      say(true, `同步完成，共 ${merged.length} 条记录`)
    } catch (e) {
      say(false, e instanceof Error ? e.message : '同步失败')
    } finally {
      setBusy(false)
    }
  }

  const doDisconnect = () => {
    clearGistConfig()
    setCfg(null)
    setToken('')
    setGistId('')
    setShowQr(false)
    say(true, '已断开同步（本机数据还在）')
  }

  /** 从剪贴板把 Token 读进来，省得手打 40 位 */
  const pasteToken = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (text.trim()) {
        setToken(text.trim())
        say(true, '已从剪贴板读取 Token')
      } else {
        say(false, '剪贴板是空的')
      }
    } catch {
      say(false, '浏览器不给读剪贴板，长按输入框选"粘贴"就行')
    }
  }

  /**
   * 一键配置：剪贴板里可能是 Token、Token+Gist ID，或者整条配置链接。
   * 主屏 App 和 Safari 是两套独立存储，两个地方都要配一次，数据才互通。
   */
  const doPasteSetup = async () => {
    let text = ''
    try {
      text = await navigator.clipboard.readText()
    } catch {
      setShowPasteArea(true)
      say(false, '这个浏览器不让读剪贴板，在下面长按粘贴一下就行')
      return
    }
    const info = parseSetupText(text)
    if (!info) {
      setShowPasteArea(true)
      say(false, '剪贴板里没认出 Token，在下面长按粘贴一下就行')
      return
    }
    setBusy(true)
    try {
      const r = await applySetup(info)
      if (r.ok) {
        setCfg(loadGistConfig())
        setLastSync(getLastSyncTime())
        setShowPasteArea(false)
        say(true, r.message)
      } else {
        say(false, r.message)
      }
    } finally {
      setBusy(false)
    }
  }

  /** 手动粘贴文本后配置（剪贴板 API 不可用时的兜底） */
  const doPasteSetupFromText = async () => {
    const info = parseSetupText(pasteText)
    if (!info) return say(false, '没认出 Token，检查一下是不是整段复制过来了')
    setBusy(true)
    try {
      const r = await applySetup(info)
      if (r.ok) {
        setCfg(loadGistConfig())
        setLastSync(getLastSyncTime())
        setShowPasteArea(false)
        setPasteText('')
        say(true, r.message)
      } else {
        say(false, r.message)
      }
    } finally {
      setBusy(false)
    }
  }
  const setupUrl = cfg ? buildSetupUrl(cfg.token, cfg.gistId) : ''

  const copySetupUrl = async () => {
    try {
      await navigator.clipboard.writeText(setupUrl)
      say(true, '链接已复制，发到手机上打开就行')
    } catch {
      say(false, '复制失败，长按上面的链接手动复制')
    }
  }

  return (
    <section className="card p-4">
      <h2 className="text-[0.92rem] font-semibold text-ink">数据备份与同步</h2>
      <p className="mt-1 text-[0.78rem] leading-relaxed text-ink2">
        记录默认只存在这台设备。备份一份到微信或连到 GitHub，换手机也不怕丢。
      </p>

      {/* 本机文件 */}
      <div className="mt-3.5 flex gap-2">
        <button type="button" onClick={doExport} disabled={busy} className="btn-soft flex-1 text-[0.85rem]">
          <Icon name="download" size={15} />
          导出备份
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="btn-ghost flex-1 text-[0.85rem]"
        >
          <Icon name="upload" size={15} />
          导入备份
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => doImport(e.target.files?.[0])}
      />

      {/* Gist */}
      <div className="mt-4 rounded-2xl bg-canvas2/70 p-3.5">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-surface text-ink2">
            <Icon name="link" size={16} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[0.88rem] font-semibold text-ink">GitHub Gist 同步</p>
            <p className="mt-0.5 text-[0.72rem] text-ink3">
              {cfg ? `已连接 · ${cfg.gistId.slice(0, 10)}…` : '未连接'}
            </p>
          </div>
          {cfg && (
            <span className="shrink-0 rounded-full bg-surface px-2 py-1 text-[0.68rem] text-ink3">
              {humanAgo(lastSync)}
            </span>
          )}
        </div>

        {!cfg && (
          <>
            <div className="mt-3 rounded-2xl bg-surface p-3">
              <p className="text-[0.82rem] font-semibold text-ink">最快：扫码配置</p>
              <p className="mt-1 text-[0.73rem] leading-relaxed text-ink2">
                电脑上打开「扫码配置.png」，iPhone 用相机扫一下：
                Safari 里点开链接就自动配好；主屏 App 里点下面的按钮，从剪贴板一键配置。
              </p>
              <button
                type="button"
                onClick={doPasteSetup}
                disabled={busy}
                className="btn-primary mt-2.5 w-full text-[0.82rem]"
              >
                <Icon name="camera" size={15} />
                从剪贴板一键配置
              </button>
              {showPasteArea && (
                <div className="mt-2.5">
                  <textarea
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    rows={3}
                    className="field text-[0.78rem]"
                    placeholder="长按这里 → 粘贴（Token 或配置链接都行）"
                  />
                  <button
                    type="button"
                    onClick={doPasteSetupFromText}
                    disabled={busy}
                    className="btn-soft mt-2 w-full text-[0.8rem]"
                  >
                    用这段文字配置
                  </button>
                </div>
              )}
            </div>
            <label className="mt-3 block text-[0.76rem] text-ink2">Personal Access Token</label>
            <div className="mt-1 flex gap-2">
              <input
                type="password"
                autoComplete="off"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="field flex-1 py-2.5"
                placeholder="ghp_xxxxxxxx"
              />
              <button type="button" onClick={pasteToken} className="btn-ghost shrink-0 px-3 text-[0.78rem]">
                粘贴
              </button>
            </div>
            <label className="mt-2.5 block text-[0.76rem] text-ink2">
              Gist ID（已有 Gist 时填；没有就点下面"新建"）
            </label>
            <input
              type="text"
              autoComplete="off"
              value={gistId}
              onChange={(e) => setGistId(e.target.value)}
              className="field mt-1 py-2.5"
              placeholder="例如 a1b2c3d4e5f6..."
            />
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={doCreate} disabled={busy} className="btn-primary flex-1 text-[0.84rem]">
                新建 Gist
              </button>
              <button type="button" onClick={doConnect} disabled={busy} className="btn-ghost flex-1 text-[0.84rem]">
                连接已有
              </button>
            </div>
            <details className="mt-3">
              <summary className="cursor-pointer text-[0.74rem] text-accent-deep">Token 怎么拿？</summary>
              <ol className="mt-2 space-y-1 text-[0.74rem] leading-relaxed text-ink2">
                <li>1. 打开 github.com/settings/tokens</li>
                <li>2. 点 "Generate new token (classic)"</li>
                <li>3. 只勾 "gist" 这一项权限</li>
                <li>4. 生成后复制那串 ghp_… 粘贴进来</li>
              </ol>
              <p className="mt-2 text-[0.72rem] leading-relaxed text-ink3">
                Token 只存在这台设备的浏览器里，不会上传给任何人。Gist 默认是私密的（secret），只有你自己能看。
              </p>
            </details>
          </>
        )}

        {cfg && (
          <>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={doSync} disabled={busy} className="btn-primary flex-1 text-[0.84rem]">
                <Icon name="refresh" size={15} />
                立即同步
              </button>
              <button type="button" onClick={doDisconnect} disabled={busy} className="btn-ghost text-[0.84rem]">
                断开
              </button>
            </div>

            {/* 让手机也用上同一份数据 */}
            <div className="mt-3 rounded-2xl bg-surface p-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-accent-deep">
                  <Icon name="camera" size={15} />
                </span>
                <p className="min-w-0 flex-1 text-[0.82rem] font-semibold text-ink">让手机也用上这份数据</p>
              </div>
              <p className="mt-1.5 text-[0.74rem] leading-relaxed text-ink2">
                用手机相机扫下面的码，打开网页就自动配好了，不用在手机上敲 Token。
              </p>
              {showQr ? (
                <div className="mt-2.5">
                  <QrCode text={setupUrl} className="mx-auto w-full max-w-[220px]" />
                  <button
                    type="button"
                    onClick={copySetupUrl}
                    className="btn-ghost mt-2.5 w-full text-[0.8rem]"
                  >
                    <Icon name="link" size={14} />
                    复制链接
                  </button>
                  <p className="mt-2 break-all text-[0.68rem] leading-relaxed text-ink3">{setupUrl}</p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowQr(true)}
                  className="btn-soft mt-2.5 w-full text-[0.8rem]"
                >
                  <Icon name="camera" size={14} />
                  显示二维码
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {msg && (
        <p
          className={`mt-3 flex items-start gap-1.5 text-[0.76rem] leading-relaxed ${
            msg.ok ? 'text-sage-deep' : 'text-amber'
          }`}
        >
          <Icon name={msg.ok ? 'check' : 'info'} size={14} className="mt-0.5 shrink-0" />
          {msg.text}
        </p>
      )}
    </section>
  )
}