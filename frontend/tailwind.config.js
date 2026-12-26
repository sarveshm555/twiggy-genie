/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ivory: '#FAF7F2',
        cream: '#F4EDE2',
        parchment: '#EAE0D1',
        card: '#FFFDF9',
        espresso: '#1F1A17',
        walnut: '#4A4039',
        muted: '#786B61',
        spice: {
          50: '#FEF3EE',
          100: '#FCE3D5',
          200: '#F8C3A8',
          300: '#F29A6E',
          400: '#E86E34',
          500: '#D45417',
          600: '#B8410C',
          700: '#943309',
          800: '#74280B',
          900: '#5C210C',
        },
        leaf: {
          50: '#EEF8F2',
          100: '#D6EFE0',
          600: '#1D7448',
          700: '#175B38',
        },
        saffron: {
          50: '#FEF7E6',
          100: '#FCEBC4',
          600: '#B86E08',
          700: '#935505',
        },
        crimson: {
          50: '#FDF0EE',
          100: '#FADAD5',
          600: '#B92C23',
          700: '#96221B',
        },
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Plus Jakarta Sans', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        soft: '0 2px 12px -4px rgba(31, 26, 23, 0.08), 0 1px 3px rgba(31, 26, 23, 0.04)',
        card: '0 10px 30px -14px rgba(31, 26, 23, 0.12), 0 2px 6px rgba(31, 26, 23, 0.04)',
        elevated: '0 20px 50px -20px rgba(31, 26, 23, 0.18), 0 4px 12px rgba(31, 26, 23, 0.05)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
      },
    },
  },
  plugins: [],
};
