import { useEffect } from 'react'
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom'
import BottomNav from '@/components/BottomNav'
import InAppBrowserHint from '@/components/InAppBrowserHint'
import SetupBanner from '@/components/SetupBanner'
import UpdateBanner from '@/components/UpdateBanner'
import Today from '@/pages/Today'
import Recipes from '@/pages/Recipes'
import Feeding from '@/pages/Feeding'
import Chat from '@/pages/Chat'
import Settings from '@/pages/Settings'
import Journal from '@/pages/Journal'
import { pullFromCloud } from '@/lib/autoSync'

/** 启动时静默从 GitHub Gist 恢复记录（没配置就什么都不做） */
function CloudPull() {
  useEffect(() => {
    void pullFromCloud()
  }, [])
  return null
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export default function App() {
  return (
    <HashRouter>
      <ScrollToTop />
      <CloudPull />
      <InAppBrowserHint />
      <SetupBanner />
      <UpdateBanner />
      <div className="mx-auto min-h-[100dvh] max-w-lg">
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/recipes" element={<Recipes />} />
          <Route path="/feeding" element={<Feeding />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/journal" element={<Journal />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </div>
      <BottomNav />
    </HashRouter>
  )
}

