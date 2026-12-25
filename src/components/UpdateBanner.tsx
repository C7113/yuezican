import { useUpdate } from '@/hooks/useUpdate'
import Icon from './Icon'

/** 有新版时提示用户点一下更新 */
export default function UpdateBanner() {
  const { needRefresh, applyUpdate } = useUpdate()
  if (!needRefresh) return null
  return (
    <div className="sticky top-0 z-50 flex items-center gap-2.5 bg-accent px-4 py-2.5 text-white">
      <Icon name="refresh" size={16} className="shrink-0" />
      <span className="min-w-0 flex-1 text-[0.82rem] font-medium">App 有新版本啦</span>
      <button
        type="button"
        onClick={applyUpdate}
        className="shrink-0 rounded-full bg-white/25 px-3 py-1 text-[0.78rem] font-semibold active:bg-white/40"
      >
        立即更新
      </button>
    </div>
  )
}
