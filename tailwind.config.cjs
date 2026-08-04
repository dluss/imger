/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/renderer/src/**/*.{tsx,ts,jsx,js}', './src/renderer/index.html'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: 'rgba(9,9,11,0.56)',
          1: 'rgba(14,14,16,0.52)',
          2: 'rgba(22,22,25,0.48)',
          3: 'rgba(31,31,35,0.56)',
          4: 'rgba(43,43,47,0.62)',
          5: 'rgba(57,57,62,0.68)',
        },
        accent: {
          DEFAULT: '#D8D8D5',
          hover: '#F0F0EC',
          subtle: 'rgba(255,255,255,0.08)',
        },
        border: {
          DEFAULT: 'rgba(255,255,255,0.08)',
          strong: 'rgba(255,255,255,0.14)',
        },
        text: {
          DEFAULT: '#ECECE9',
          muted: '#B6B6B3',
          subtle: '#7B7B7F',
        },
        success: '#D4D4D0',
        warning: '#B9B9B5',
        danger: '#8E8E92',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      fontSize: {
        '2xs': ['10px', '14px'],
      },
      borderRadius: {
        DEFAULT: '6px',
        sm: '4px',
        md: '8px',
        lg: '10px',
        xl: '12px',
      },
      boxShadow: {
        sm: '0 1px 3px rgba(0,0,0,0.5)',
        md: '0 4px 12px rgba(0,0,0,0.6)',
        lg: '0 8px 28px rgba(0,0,0,0.7)',
        panel: '0 0 0 1px rgba(255,255,255,0.05), 0 8px 24px rgba(0,0,0,0.6)',
      },
      backdropBlur: {
        xs: '4px',
        sm: '8px',
        DEFAULT: '14px',
        lg: '20px',
        xl: '28px',
      },
      animation: {
        'fade-in': 'fadeIn 0.15s ease-out',
        'slide-up': 'slideUp 0.15s ease-out',
        shimmer: 'shimmer 1.4s ease-in-out infinite',
        spin: 'spin 1s linear infinite',
      },
      keyframes: {
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        slideUp: {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(220%)' },
        },
      },
    },
  },
  plugins: [],
}
