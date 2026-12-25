/**
 * 线性图标集（24×24，stroke 风格）
 * 统一用 currentColor，随文字颜色变化，比 emoji 更干净、跨平台一致。
 */
export type IconName =
  | 'calendar' | 'book' | 'bottle' | 'chat' | 'user' | 'bell' | 'ban'
  | 'chevron-right' | 'chevron-down' | 'chevron-left' | 'plus' | 'trash' | 'check'
  | 'clock' | 'share' | 'basket' | 'droplet' | 'thermometer' | 'moon' | 'info'
  | 'list' | 'sparkles' | 'flame' | 'utensils' | 'target' | 'grid' | 'refresh'
  | 'camera' | 'download' | 'upload' | 'link' | 'note'

const PATHS: Record<IconName, string> = {
  calendar: 'M8 2v4M16 2v4M3.5 10h17M5.5 4h13a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  book: 'M5 4.5A2.5 2.5 0 0 1 7.5 2H20v16H7.5A2.5 2.5 0 0 0 5 20.5v-16zM5 20.5A2.5 2.5 0 0 1 7.5 18H20v4H7.5A2.5 2.5 0 0 1 5 19.5z',
  bottle: 'M9.5 2h5v3.2l1.4 2.6A5 5 0 0 1 16.7 10v8.5a2.5 2.5 0 0 1-2.5 2.5h-4.4a2.5 2.5 0 0 1-2.5-2.5V10a5 5 0 0 1 .8-2.2L9.5 5.2V2zM7.8 11.5h8.4',
  chat: 'M20.5 11.6a8.4 8.4 0 0 1-3.2 6.6 8.5 8.5 0 0 1-7.7 4.2 8.4 8.4 0 0 1-3.8-.9L2.5 21l1.5-4a8.4 8.4 0 0 1-.8-3.9 8.5 8.5 0 0 1 4.3-7.4 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z',
  user: 'M20 21v-1.8A4.2 4.2 0 0 0 15.8 15H8.2A4.2 4.2 0 0 0 4 19.2V21M12 11.5a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4z',
  bell: 'M18 8.5a6 6 0 1 0-12 0c0 6.5-2.5 8.5-2.5 8.5h17S18 15 18 8.5M13.8 20.5a2 2 0 0 1-3.6 0',
  ban: 'M5.6 5.6l12.8 12.8M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  'chevron-right': 'M9.5 18.5l6.5-6.5-6.5-6.5',
  'chevron-down': 'M6 9.5l6 6 6-6',
  'chevron-left': 'M14.5 18.5L8 12l6.5-6.5',
  plus: 'M12 5v14M5 12h14',
  trash: 'M3.5 6h17M9 6V4h6v2M18 6l-1 14.2a1.8 1.8 0 0 1-1.8 1.8H8.8A1.8 1.8 0 0 1 7 20.2L6 6M10 11v6M14 11v6',
  check: 'M20 6.5L9.3 17.2 4 11.9',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.2V12l3.2 2',
  share: 'M12 3.2v12.4M8.2 6.8L12 3l3.8 3.8M5 13.6V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5.4',
  basket: 'M3.5 9.5h17l-1.6 9.8a2 2 0 0 1-2 1.7H7.1a2 2 0 0 1-2-1.7L3.5 9.5zM9 9.5V6a3 3 0 0 1 6 0v3.5',
  droplet: 'M12 2.8l5.6 5.6a7.9 7.9 0 1 1-11.2 0L12 2.8z',
  thermometer: 'M14 14.8V4.2a2.2 2.2 0 0 0-4.4 0v10.6a4.2 4.2 0 1 0 4.4 0z',
  moon: 'M20.8 13.4A9 9 0 1 1 10.6 3.2 7 7 0 0 0 20.8 13.4z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.2v-4.4M12 8.2h.01',
  list: 'M8.5 6h12M8.5 12h12M8.5 18h12M3.6 6h.01M3.6 12h.01M3.6 18h.01',
  sparkles: 'M12 3l1.9 4.9L18.8 9.8l-4.9 1.9L12 16.6l-1.9-4.9L5.2 9.8l4.9-1.9L12 3zM18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2z',
  flame: 'M12 2.5s4.2 4 4.2 8.2a4.2 4.2 0 0 1-8.4 0c0-1 .5-2 .5-2s-.5 1-1 1.6c0-2.2 1.6-4.3 4.7-7.8z',
  utensils: 'M6 2.5v6.2a2 2 0 0 0 4 0V2.5M8 8.7V21M6 2.5v6.2M10 2.5v6.2M17.5 2.5c1.8 1.9 2.5 4.3 2.5 6.8h-3M17.5 9.3V21',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  refresh: 'M20.5 12a8.5 8.5 0 1 1-2.5-6M20.5 3.5V9h-5.5',
  camera: 'M4 8h3l1.5-2.5h7L17 8h3a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 20 19H4a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 4 8zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  download: 'M12 3.5v11.8M8.2 11.8L12 15.6l3.8-3.8M4.5 19.5h15',
  upload: 'M12 20.5V8.7M8.2 12.4L12 16.6l3.8-4.2M4.5 4.5h15',
  link: 'M10 13.5a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 1 0-5.7-5.7l-1.4 1.4M14 10.5a4 4 0 0 0-5.7 0l-2.8 2.8a4 4 0 1 0 5.7 5.7l1.4-1.4',
  note: 'M7 3.5h10a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2zM9 8h6M9 12h6M9 16h3',
}

export default function Icon({
  name,
  size = 20,
  className = '',
  strokeWidth = 1.7,
}: {
  name: IconName
  size?: number
  className?: string
  strokeWidth?: number
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
