import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { viteSingleFile } from 'vite-plugin-singlefile'
import path from 'node:path'

// SINGLE_FILE=1 时打成一个自包含 HTML（可完全离线使用）
const SINGLE_FILE = process.env.SINGLE_FILE === '1'

const pwaPlugin = VitePWA({
  // 自动更新：发布新版后手机下次打开就是最新的，不会再出现"改了但手机没变"
  registerType: 'autoUpdate',
  includeAssets: ['favicon.svg'],
  manifest: {
    name: '月子餐 · 剖宫产恢复食谱',
    short_name: '月子餐',
    description: '剖宫产坐月子每日营养食谱、忌口提醒与营养问答',
    theme_color: '#f4a261',
    background_color: '#fdf8f3',
    display: 'standalone',
    orientation: 'portrait',
    start_url: './',
    scope: './',
    lang: 'zh-CN',
    icons: [
      { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
  workbox: {
    globPatterns: ['**/*.{js,css,html,json,svg,png,woff2}'],
    navigateFallback: 'index.html',
    skipWaiting: true,
    clientsClaim: true,
    runtimeCaching: [
      {
        urlPattern: /\/api\/.*/i,
        handler: 'NetworkOnly',
      },
    ],
  },
})

export default defineConfig({
  base: './',
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  plugins: SINGLE_FILE ? [react(), viteSingleFile()] : [react(), pwaPlugin],
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  server: {
    host: true,
    port: 5173,
    // 允许通过内网穿透域名访问
    allowedHosts: true,
    proxy: {
      // 本地开发时把 /api 转发到本地 API 进程 (npm run api:dev)
      '/api': { target: 'http://127.0.0.1:8787', changeOrigin: true },
    },
  },
  // 生产预览（npm run preview）同样需要代理 /api，否则问答页会 404
  preview: {
    host: true,
    port: 4173,
    allowedHosts: true,
    proxy: {
      '/api': { target: 'http://127.0.0.1:8787', changeOrigin: true },
    },
  },
  build: {
    // 单文件版要把数据也打进去，chunk 放宽一点
    chunkSizeWarningLimit: 2000,
  },
})



