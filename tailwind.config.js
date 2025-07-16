/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#741F48',
          dark: '#5a1837',
          light: '#8f2559'
        },
        accent: {
          DEFAULT: '#E10185',
          dark: '#b30168',
          light: '#ff339f'
        }
      }
    },
  },
  plugins: [],
};