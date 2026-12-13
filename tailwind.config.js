/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        slate: {
          950: '#020617',
        },
        lecto: {
          bg: '#eae2d5',
          header: '#7fa181',
          accent: '#417344',
          success: '#23584b',
          'success-pressed': '#20332f',
          'neutral-80': '#bbccbc',
          cream: '#f4f2e9',
          'warning-bg': '#fff6e8',
          'warning-hover': '#bc955a',
          'warning-pressed': '#d7942c',
          'line-icon': '#33363f',
          'muted-text': '#696363',
        },
      },
      fontFamily: {
        sans: ['Lato', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['Merriweather', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
}
