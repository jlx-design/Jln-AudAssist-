/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Royal blue and gold, sampled from the JLn AudAssist app icon
        navy: { 950: '#030B24', 900: '#06173F', 800: '#0A2463', 700: '#0F3389', 600: '#1646B5', 500: '#1E5BE0', 400: '#4C82F0', 300: '#8CB0F7', 200: '#C7D8FB', 100: '#E6EEFD', 50: '#F3F7FE' },
        gold: { 50: '#FFF8E6', 100: '#FEEFC4', 200: '#FDDF8A', 300: '#FBCB4E', 400: '#F5B72A', 500: '#E3A015', 600: '#B97D0C', 700: '#8A5C0D' },
        canvas: '#F4F6FB',
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        fadeUp: { '0%': { opacity: '0', transform: 'translateY(14px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-8px)' } },
      },
      animation: { 'fade-up': 'fadeUp .5s cubic-bezier(.2,.8,.2,1) both', 'fade-in': 'fadeIn .35s ease-out both', float: 'float 6s ease-in-out infinite' },
      boxShadow: {
        card: '0 1px 2px rgba(6,23,63,.04), 0 4px 16px -6px rgba(6,23,63,.08)',
        lift: '0 10px 30px -10px rgba(6,23,63,.25)',
        glow: '0 8px 24px -6px rgba(245,183,42,.55)',
      },
      borderRadius: { '4xl': '2rem' },
    },
  },
  plugins: [],
};
