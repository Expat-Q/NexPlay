/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx}",
    "./src/components/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        coinbase: {
          blue: {
            DEFAULT: '#0052FF',
            light: '#1652F0',
            dark: '#1A5AFF',
            lighter: '#E8F1FF'
          }
        },
        base: {
          blue: '#0052FF',
          DEFAULT: '#0052FF'
        }
      },
      backdropBlur: {
        xs: '2px',
        sm: '4px',
        md: '8px',
        lg: '12px',
        xl: '16px',
        '2xl': '18px'
      },
      borderRadius: {
        'xl': '16px',
        '2xl': '20px',
        '3xl': '24px'
      }
    },
  },
  plugins: [],
};
// Trigger rebuild