/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#101010',
        surface: '#1B1B1B',
        elevated: '#272727',
        glass: 'rgba(27, 27, 27, 0.72)',
        ink: '#FFFFFF',
        muted: '#A5A5A5',
        subtle: '#707070',
        flame: {
          400: '#FF8466',
          500: '#FF6845',
          600: '#E85330',
          700: '#C43D1E',
        },
        amber: {
          400: '#FFC56D',
          500: '#FFB347',
          600: '#E59524',
        },
        mint: {
          400: '#5CD899',
          500: '#38C980',
          600: '#26A465',
        },
        danger: {
          400: '#FF7575',
          500: '#F45858',
          600: '#D93B3B',
        },
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Plus Jakarta Sans', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 16px 40px -18px rgba(0, 0, 0, 0.75), 0 0 0 1px rgba(255, 255, 255, 0.06)',
        elevated: '0 24px 60px -20px rgba(0, 0, 0, 0.88), 0 0 0 1px rgba(255, 255, 255, 0.1)',
        glow: '0 0 36px -6px rgba(255, 104, 69, 0.45)',
        goldGlow: '0 0 36px -8px rgba(255, 179, 71, 0.4)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
      },
      keyframes: {
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0px) rotate(0deg)' },
          '50%': { transform: 'translateY(-10px) rotate(1.5deg)' },
        },
        pulseRing: {
          '0%, 100%': { opacity: '0.45', transform: 'scale(0.98)' },
          '50%': { opacity: '0.9', transform: 'scale(1.04)' },
        },
      },
      animation: {
        floatSlow: 'floatSlow 6s ease-in-out infinite',
        pulseRing: 'pulseRing 3.2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
