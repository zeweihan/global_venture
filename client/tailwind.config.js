/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#E8EDF2',
          100: '#C5D1DE',
          500: '#1A3A5C',
          700: '#0F2B46',
          900: '#081B2E',
        },
        gold: {
          50: '#FFF8EB',
          100: '#FEECC3',
          400: '#D4A94E',
          500: '#C9963B',
          600: '#B07D2A',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'Noto Sans',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};
