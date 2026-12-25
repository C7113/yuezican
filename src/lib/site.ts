/** 线上正式站点（GitHub Pages）——手机扫二维码必须用这个地址，本地 localhost 手机打不开 */
export const SITE_URL = 'https://c7113.github.io/yuezican/'

/**
 * 生成「手机能打开」的站点地址：
 * 本地开发（localhost / 局域网 IP）时自动换成线上地址，
 * 否则别人部署到别的地方也能用自己正在访问的地址。
 */
export function publicSiteUrl(): string {
  const { origin, pathname } = window.location
  const local = /^(localhost|127\.0\.0\.1|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(origin)
  if (!local) return origin + pathname
  return SITE_URL
}