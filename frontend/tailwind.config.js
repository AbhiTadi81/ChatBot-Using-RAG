/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['"DM Serif Display"', '"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        brand: {
          ice: '#EEF7FC',
          iceLight: '#F7FBFE',
          iceBorder: '#D6E8F6',
          blue: '#2D32FA',
          blueDark: '#1E23D8',
          blueLight: '#4F54FF',
          blueTint: '#EEF2FF',
          lime: '#C8F7A6',
          limeGlow: '#B4F38A',
          slate: '#475569',
          dark: '#0F172A',
        },
        surface: {
          canvas: '#EEF7FC',
          base: '#FFFFFF',
          subtle: '#F8FBFE',
          muted: '#F1F5F9',
          border: '#D6E8F6',
          divider: '#E2EDF7',
        }
      },
      borderRadius: {
        control: '0.75rem',
        card: '1.25rem',
        modal: '1.75rem',
      },
      backdropBlur: {
        xs: '2px',
      },
      boxShadow: {
        '2xs': '0 1px 2px 0 rgba(15, 23, 42, 0.04)',
        'soft-card': '0 18px 40px -16px rgba(45, 50, 250, 0.08), 0 0 0 1px rgba(214, 232, 246, 0.85)',
        'floating': '0 24px 48px -12px rgba(15, 23, 42, 0.14), 0 0 0 1px rgba(214, 232, 246, 0.9)',
        'pill': '0 4px 14px 0 rgba(45, 50, 250, 0.24)',
        'card': '0 1px 3px 0 rgba(15, 23, 42, 0.04), 0 10px 24px -6px rgba(45, 50, 250, 0.05), 0 0 0 1px rgba(214, 232, 246, 0.9)',
        'card-hover': '0 18px 34px -10px rgba(45, 50, 250, 0.11), 0 2px 6px 0 rgba(15, 23, 42, 0.04), 0 0 0 1px rgba(45, 50, 250, 0.28)',
        'subtle': '0 1px 2px 0 rgba(15, 23, 42, 0.04), 0 0 0 1px rgba(214, 232, 246, 0.85)',
        'dropdown': '0 14px 34px -6px rgba(15, 23, 42, 0.12), 0 0 0 1px rgba(214, 232, 246, 0.95)',
        'button-blue': '0 1px 2px 0 rgba(15, 23, 42, 0.06), 0 4px 12px 0 rgba(45, 50, 250, 0.24)',
        'button-blue-hover': '0 6px 18px 0 rgba(45, 50, 250, 0.36)',
      },
      transitionTimingFunction: {
        'snappy': 'cubic-bezier(0.16, 1, 0.3, 1)',
      }
    },
  },
  plugins: [],
}
