/** @type {import('tailwindcss').Config} */
// Paleta del diseño v3 (Axion Pedidos.dc.html)
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Open Sans"', 'system-ui', 'sans-serif'],
        spot: ['Caveat', 'cursive'],   // la palabra "Spot" de las etiquetas
      },
      colors: {
        primary: { DEFAULT: '#741F48', dark: '#5a1837' },
        // Magenta del sitio de Axion ("Hay un Spot para vos"): color de marca, como el amarillo de Mercado Libre
        spot: { DEFAULT: '#C90082', mid: '#800053', dark: '#46002D' },
        accent: { DEFAULT: '#E10185', soft: '#FF8CCB' },
        ink: { DEFAULT: '#181C2E', 2: '#32343E', 3: '#4A4247' },
        muted: { DEFAULT: '#646982', 2: '#8E858A', 3: '#A0A5BA' },
        field: '#F0F5FA',
        line: { DEFAULT: '#E6EBF1', soft: '#F0EAED' },
        tint: '#F6E9EF',
        wine: '#2A0E1C',
        cream: '#FAF7F8',
        danger: { DEFAULT: '#9b0159', bg: '#FDE6F3' },
      },
      boxShadow: {
        card: '0 12px 30px rgba(150,150,154,0.22)',
        soft: '0 4px 18px rgba(150,150,154,0.2)',
        pill: '0 10px 24px rgba(150,150,154,0.2)',
        brand: '0 10px 22px rgba(116,31,72,0.3)',
        nav: '0 10px 30px rgba(31,26,29,0.12)',
      },
    },
  },
  plugins: [],
};
