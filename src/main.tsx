import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './styles/index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

// Service Worker 的注册放在 useUpdate 里统一处理（自动更新 + 更新完自动重载），
// 这里不再重复注册，避免两个注册流程互相干扰。