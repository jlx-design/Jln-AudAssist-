/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { 950: '#050B1A', 900: '#0A1530', 800: '#0F1E42', 700: '#172A57', 600: '#22386E', 500: '#2F4A8A' },
        gold: { 50: '#FBF6EA', 100: '#F5EAD0', 200: '#EBD7A6', 300: '#E0C27C', 400: '#D4AE5E', 500: '#C59A45', 600: '#A67E33', 700: '#7F6027' },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        fadeUp: { '0%': { opacity: '0', transform: 'translateY(14px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-8px)' } },
      },
      animation: { 'fade-up': 'fadeUp .7s ease-out both', float: 'float 6s ease-in-out infinite' },
      boxShadow: { card: '0 1px 2px rgba(10,21,48,.06), 0 8px 24px -12px rgba(10,21,48,.18)' },
    },
  },
  plugins: [],
};
