import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#FBF7F2',
        canvas2: '#F4EBE0',
        surface: '#FFFFFF',
        surface2: '#FEFAF6',
        ink: '#2E2925',
        ink2: '#6A5E55',
        ink3: '#9C8F84',
        line: '#EDE2D6',
        accent: {
          DEFAULT: '#C87D4A',
          deep: '#A65E30',
          soft: '#F7E5D6',
          mist: '#FBEFE4',
        },
        sage: { DEFAULT: '#7E9C82', soft: '#E8F0E9', deep: '#4F6E53' },
        rose: { DEFAULT: '#C88686', soft: '#F8E8E8' },
        amber: { DEFAULT: '#C9913B', soft: '#FAF0DC' },
      },
      fontFamily: {
        sans: [
          '-apple-system', 'BlinkMacSystemFont', '"PingFang SC"', '"Hiragino Sans GB"',
          '"Microsoft YaHei"', 'Inter', 'system-ui', 'sans-serif',
        ],
      },
      borderRadius: {
        '4xl': '28px',
        '5xl': '34px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(46,41,37,.04), 0 10px 30px -14px rgba(46,41,37,.16)',
        lift: '0 2px 6px rgba(46,41,37,.05), 0 22px 46px -22px rgba(46,41,37,.28)',
        inset: 'inset 0 1px 0 rgba(255,255,255,.7)',
      },
      letterSpacing: { tightest: '-0.02em' },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'soft-pulse': {
          '0%,100%': { opacity: '1' },
          '50%': { opacity: '.55' },
        },
      },
      animation: {
        'fade-up': 'fade-up .32s cubic-bezier(.22,.8,.3,1) both',
        'soft-pulse': 'soft-pulse 2.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
} satisfies Config
