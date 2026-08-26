/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          bg: '#080C14',
          surface: '#0E1424',
          card: '#111824',
          'card-elevated': '#131C31',
          border: '#1E293B',
          'border-light': '#1F2D4A',
          primary: '#2F69FF',
          'primary-hover': '#2557D6',
          'blue-bright': '#40A2FF',
          purple: '#8A43FF',
          green: '#22C55E',
          yellow: '#FACC15',
          red: '#EF4444',
          orange: '#FB923C',
          text: {
            primary: '#FFFFFF',
            secondary: '#A0AEC0',
            muted: '#6B7280',
          }
        }
      },
      fontFamily: {
        sans: ['Fredoka', 'Satoshi', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Lilita One', 'Fredoka', 'system-ui', 'sans-serif'],
        game: ['Lilita One', 'Fredoka', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        'lg': '10px',
        'xl': '12px',
        '2xl': '16px',
        '3xl': '24px',
      },
      boxShadow: {
        'brand-glow': '0 0 20px rgba(47, 105, 255, 0.35)',
        'card-subtle': '0 4px 20px rgba(0, 0, 0, 0.5)',
      },
    },
  },
  plugins: [],
};