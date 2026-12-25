import { NavLink } from 'react-router-dom'
import Icon, { type IconName } from './Icon'

const ITEMS: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: '今日', icon: 'calendar' },
  { to: '/recipes', label: '菜谱', icon: 'book' },
  { to: '/feeding', label: '喂奶', icon: 'bottle' },
  { to: '/chat', label: '问答', icon: 'chat' },
  { to: '/settings', label: '我的', icon: 'user' },
]

export default function BottomNav() {
  return (
    <nav className="safe-bottom fixed bottom-0 left-0 right-0 z-40 border-t border-line/70 bg-canvas/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-lg items-stretch justify-around px-2 pt-1.5">
        {ITEMS.map((it) => (
          <NavLink
            key={it.to}
            to={it.to}
            end={it.to === '/'}
            className={({ isActive }) =>
              `group flex flex-1 flex-col items-center gap-1 rounded-2xl py-1.5 transition ${
                isActive ? 'text-accent-deep' : 'text-ink3'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`flex h-8 w-14 items-center justify-center rounded-full transition-all duration-300 ${
                    isActive ? 'bg-accent-soft' : 'bg-transparent'
                  }`}
                >
                  <Icon name={it.icon} size={20} strokeWidth={isActive ? 2 : 1.7} />
                </span>
                <span
                  className={`text-[0.68rem] leading-none tracking-wide ${
                    isActive ? 'font-semibold' : 'font-medium'
                  }`}
                >
                  {it.label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
