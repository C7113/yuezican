import { useEffect, useState } from 'react'

interface Props {
  text: string
  className?: string
}

/** 轻量二维码：按需加载 qrcode 包，生成失败时安静降级 */
export default function QrCode({ text, className = '' }: Props) {
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    void import('qrcode')
      .then(async (mod) => {
        const QR = (mod as { default?: { toDataURL: typeof import('qrcode').toDataURL } }).default ?? mod
        const url = await QR.toDataURL(text, {
          width: 560,
          margin: 1,
          errorCorrectionLevel: 'M',
          color: { dark: '#3f3f46', light: '#ffffff' },
        })
        if (alive) setSrc(url)
      })
      .catch(() => {
        if (alive) setSrc(null)
      })
    return () => {
      alive = false
    }
  }, [text])

  if (!src) {
    return (
      <div
        className={`flex items-center justify-center rounded-2xl bg-canvas2 text-[0.72rem] text-ink3 ${className}`}
        style={{ aspectRatio: '1 / 1' }}
      >
        二维码生成中…
      </div>
    )
  }

  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="二维码" className={`rounded-2xl bg-white p-2 ${className}`} />
}