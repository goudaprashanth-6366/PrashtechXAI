/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./src/renderer/**/*.{html,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Mandatory brand palette (PrashtechXAI)
        forest: {
          DEFAULT: '#2d493b', // Forest Green
          deep: '#203529', // Deep Forest
          soft: '#3d5c4c' // Soft Forest
        },
        cream: {
          DEFAULT: '#f3fadb', // Cream
          soft: '#e6efd3' // Soft Cream
        },
        coral: {
          DEFAULT: '#ff7f50', // Coral
          dark: '#e86a3e'
        },
        brand: {
          border: '#cad8bb',
          muted: '#526c58'
        },
        // Semantic tokens mapped to CSS variables (theme-aware)
        surface: 'var(--px-surface)',
        'surface-2': 'var(--px-surface-2)',
        'surface-3': 'var(--px-surface-3)',
        sidebar: 'var(--px-sidebar)',
        content: 'var(--px-content)',
        ink: 'var(--px-text)',
        'ink-muted': 'var(--px-text-muted)',
        'ink-invert': 'var(--px-text-invert)',
        line: 'var(--px-border)',
        accent: 'var(--px-accent)',
        'accent-ink': 'var(--px-accent-text)'
      },
      borderRadius: {
        xl: '0.9rem',
        '2xl': '1.25rem'
      },
      boxShadow: {
        card: '0 1px 2px rgba(32, 53, 41, 0.06), 0 8px 24px rgba(32, 53, 41, 0.08)',
        pop: '0 12px 40px rgba(32, 53, 41, 0.22)'
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace']
      },
      transitionDuration: {
        DEFAULT: '180ms'
      }
    }
  },
  plugins: []
}
