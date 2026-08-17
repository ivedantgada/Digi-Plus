/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        body: ['"Inter"', 'sans-serif']
      },
      colors: {
        ink: {
          50: '#f6f7fb',
          100: '#eceff8',
          200: '#d7deef',
          300: '#b5c2df',
          400: '#7f90c4',
          500: '#4f629f',
          600: '#374979',
          700: '#293758',
          800: '#1d263e',
          900: '#111726'
        },
        glow: {
          50: '#fff9ec',
          100: '#ffefc7',
          200: '#ffd976',
          300: '#ffc94d',
          400: '#ffb61a',
          500: '#f09a00'
        }
      },
      boxShadow: {
        soft: '0 20px 60px rgba(15, 23, 42, 0.18)',
        glow: '0 10px 40px rgba(255, 185, 0, 0.15)'
      },
      backgroundImage: {
        hero: 'radial-gradient(circle at top left, rgba(255, 217, 118, 0.35), transparent 30%), radial-gradient(circle at bottom right, rgba(79, 98, 159, 0.22), transparent 25%), linear-gradient(135deg, #0f172a 0%, #1d263e 52%, #111726 100%)'
      }
    }
  },
  plugins: []
};
