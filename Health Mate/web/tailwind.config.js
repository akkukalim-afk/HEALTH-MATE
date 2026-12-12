/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#5B5BF0',
          light: '#6C63FF',
          dark: '#2E2A8C',
          soft: '#ECE9FF',
        },
        sidebar: {
          DEFAULT: '#2B2D5B',
          hover: '#383B73',
        },
        lavender: {
          50: '#F6F0FF',
          100: '#EFE9FF',
          200: '#E9E4FF',
          300: '#D6CCFF',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Poppins', 'Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '24px',
        'card-lg': '28px',
      },
      boxShadow: {
        soft: '0 10px 35px -8px rgba(46, 42, 140, 0.12)',
        glow: '0 0 0 10px rgba(91, 91, 240, 0.15), 0 12px 30px rgba(91, 91, 240, 0.35)',
      },
      keyframes: {
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-7px)' },
        },
        pulseRing: {
          '0%': { transform: 'scale(0.95)', opacity: '0.65' },
          '70%': { transform: 'scale(1.22)', opacity: '0' },
          '100%': { transform: 'scale(1.22)', opacity: '0' },
        },
      },
      animation: {
        float: 'floatSlow 4.2s ease-in-out infinite',
        'pulse-ring': 'pulseRing 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
};
