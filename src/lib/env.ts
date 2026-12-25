/**
 * 运行环境检测
 *
 * 重点：微信/QQ 等 App 内置浏览器里没有「添加到主屏幕」，
 * 必须提示用户用 Safari 打开，否则做不成桌面 App。
 */
export interface InAppBrowser {
  name: string
  tip: string
}

export function detectInAppBrowser(): InAppBrowser | null {
  if (typeof navigator === 'undefined') return null
  const ua = navigator.userAgent
  if (/MicroMessenger/i.test(ua)) {
    return {
      name: '微信',
      tip: '点右上角「···」→「在 Safari 中打开」，再点分享按钮 →「添加到主屏幕」，就能像 App 一样全屏使用。',
    }
  }
  if (/QQ/i.test(ua)) {
    return {
      name: 'QQ',
      tip: '点右上角「···」→「用 Safari 打开」，再点分享按钮 →「添加到主屏幕」。',
    }
  }
  if (/DingTalk/i.test(ua)) {
    return { name: '钉钉', tip: '请用 Safari 打开才能添加到主屏幕。' }
  }
  if (/Alipay/i.test(ua)) {
    return { name: '支付宝', tip: '请用 Safari 打开才能添加到主屏幕。' }
  }
  if (/Weibo/i.test(ua)) {
    return { name: '微博', tip: '请用 Safari 打开才能添加到主屏幕。' }
  }
  // iOS 上非 Safari 的浏览器（Chrome/Edge/Firefox）也支持添加到主屏幕，但入口不同
  if (
    /iPhone|iPad|iPod/i.test(ua) &&
    /CriOS|FxiOS|EdgiOS|OPiOS|Chrome/i.test(ua) &&
    !/Safari/i.test(ua)
  ) {
    return {
      name: '第三方浏览器',
      tip: '也可以添加到主屏幕：点分享按钮 →「添加到主屏幕」。',
    }
  }
  return null
}

/** 是否是 iOS（用于提示文案差异） */
export function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false
  return /iPhone|iPad|iPod/i.test(navigator.userAgent)
}
