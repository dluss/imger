/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/renderer/src/**/*.{tsx,ts,jsx,js}', './src/renderer/index.html'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: 'rgba(8,10,14,0.48)',
          1: 'rgba(12,14,20,0.44)',
          2: 'rgba(20,23,32,0.40)',
          3: 'rgba(30,34,46,0.50)',
          4: 'rgba(42,48,64,0.55)',
          5: 'rgba(56,64,84,0.60)',
        },
        accent: {
          DEFAULT: '#4B8CF5',
          hover: '#6BA3F8',
          subtle: 'rgba(75,140,245,0.12)',
        },
        border: {
          DEFAULT: 'rgba(255,255,255,0.08)',
          strong: 'rgba(255,255,255,0.14)',
        },
        text: {
          DEFAULT: '#EAECF0',
          muted: '#B8C8D8',
          subtle: '#7A90A4',
        },
        success: '#4CAF7D',
        warning: '#D4963A',
        danger: '#D95555',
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
