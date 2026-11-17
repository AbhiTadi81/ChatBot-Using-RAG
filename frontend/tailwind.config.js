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
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          ice: '#EEF7FC',
          iceLight: '#F5FAFD',
          iceBorder: '#D8ECF8',
          blue: '#2D32FA',
          blueDark: '#1E22D4',
          blueLight: '#4B50FB',
          lime: '#C8F7A6',
          limeGlow: '#B4F38A',
          slate: '#475569',
          dark: '#0F172A',
        }
      },
      boxShadow: {
        'soft-card': '0 20px 40px -15px rgba(45, 50, 250, 0.08), 0 0 1px 1px rgba(216, 236, 248, 0.7)',
        'floating': '0 25px 50px -12px rgba(15, 23, 42, 0.12)',
        'pill': '0 4px 14px 0 rgba(45, 50, 250, 0.25)',
        'card': '0 1px 3px 0 rgba(15, 23, 42, 0.04), 0 10px 25px -5px rgba(45, 50, 250, 0.04), 0 0 0 1px rgba(216, 236, 248, 0.85)',
        'card-hover': '0 20px 35px -10px rgba(45, 50, 250, 0.10), 0 2px 6px 0 rgba(15, 23, 42, 0.04), 0 0 0 1px rgba(45, 50, 250, 0.25)',
        'subtle': '0 1px 2px 0 rgba(15, 23, 42, 0.04), 0 0 0 1px rgba(216, 236, 248, 0.75)',
        'dropdown': '0 12px 36px -4px rgba(15, 23, 42, 0.10), 0 0 0 1px rgba(216, 236, 248, 0.9)',
        'button-blue': '0 1px 2px 0 rgba(0, 0, 0, 0.05), 0 4px 14px 0 rgba(45, 50, 250, 0.28)',
        'button-blue-hover': '0 6px 20px 0 rgba(45, 50, 250, 0.40)',
      }
    },
  },
  plugins: [],
}
