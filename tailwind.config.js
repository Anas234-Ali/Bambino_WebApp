/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          pink: '#FF1493',      // Primary Deep Pink
          deep: '#D90070',      // Primary Dark (high-contrast buttons & text)
          deepHover: '#B8005F',
          supporting: '#FF69B4', // Secondary Pink
          rose: '#FFB6D9',      // Soft Pink
          blush: '#FFF0F6',     // Blush Background
          plum: '#321527',      // Dark Plum
        },
        surface: {
          warm: '#FFF9FC',      // Main Background
          cream: '#FFF0F6',     // Blush Surface
          darkBg: '#190C14',
          darkCard: '#26121F',
          darkElevated: '#331A2A',
        },
        ink: {
          DEFAULT: '#321527',   // Dark Plum text
          muted: '#7B5E6F',
          soft: '#5A3A4D',
          dark: '#FFF0F6',
          darkMuted: '#D6B6C7',
        },
        whatsapp: {
          DEFAULT: '#25D366',
          dark: '#1DAE55',
        },
      },
      backgroundImage: {
        'bambino-signature': 'linear-gradient(135deg, #D90070 0%, #FF1493 52%, #FF69B4 100%)',
        'bambino-soft': 'linear-gradient(135deg, #FFF0F6 0%, #FFD6E8 50%, #FFFFFF 100%)',
        'bambino-dark': 'linear-gradient(135deg, #321527 0%, #791344 55%, #D90070 100%)',
      },
      fontFamily: {
        heading: ['"IBM Plex Sans Arabic"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        body: ['"IBM Plex Sans Arabic"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        boutique: '0 8px 30px -12px rgba(50, 21, 39, 0.09)',
        boutiqueHover: '0 18px 42px -14px rgba(255, 20, 147, 0.24)',
        darkCard: '0 10px 30px -12px rgba(0, 0, 0, 0.5)',
        soft: '0 4px 20px -6px rgba(217, 0, 112, 0.12)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
        '4xl': '2rem',
      },
    },
  },
  plugins: [],
};
