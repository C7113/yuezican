import { useEffect, useState } from 'react'

/**
 * PWA 版本更新
 *
 * Service Worker 会缓存整个 App，发布新版后手机上看不到变化——
 * 这里改成「自动更新 + 更新完自动重载」，
 * 打开 App 时如果检测到新版本，会静默拉取并刷新页面，
 * 同时在"我的"里保留"强制清缓存重载"的兜底入口。
 */
export function useUpdate() {
  const [needRefresh, setNeedRefresh] = useState(false)
  const [offline, setOffline] = useState(!navigator.onLine)

  useEffect(() => {
    const on = () => setOffline(false)
    const off = () => setOffline(true)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)

    // 新版本接管后自动重载一次，保证用户看到的是新界面
    let reloaded = false
    const onControllerChange = () => {
      if (reloaded) return
      reloaded = true
      window.location.reload()
    }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)
    }

    if ('serviceWorker' in navigator) {
      const swModule = 'virtual:pwa-register'
      import(/* @vite-ignore */ swModule)
        .then((mod: any) => {
          const updateSW = mod.registerSW?.({
            immediate: true,
            onNeedRefresh() {
              setNeedRefresh(true)
            },
            onOfflineReady() {
              /* 已可离线，忽略 */
            },
          })
          ;(window as any).__yuezican_updateSW = updateSW
        })
        .catch(() => {
          /* 单文件版没有 SW */
        })
    }

    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange)
      }
    }
  }, [])

  /** 应用新版本 */
  const applyUpdate = () => {
    const update = (window as any).__yuezican_updateSW
    if (update) {
      update(true)
    } else {
      window.location.reload()
    }
  }

  /** 强制清缓存并重载（缓存顽固不更新时用） */
  const hardReload = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations()
        await Promise.all(regs.map((r) => r.unregister()))
      }
      if ('caches' in window) {
        const keys = await caches.keys()
        await Promise.all(keys.map((k) => caches.delete(k)))
      }
      localStorage.removeItem('yuezican.cache.cleared')
    } catch {
      /* ignore */
    }
    window.location.replace(window.location.href.split('#')[0] + window.location.hash)
  }

  return { needRefresh, applyUpdate, hardReload, offline }
}