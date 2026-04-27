/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          500: '#3B82F6',
          600: '#2563EB',
          700: '#1D4ED8',
        },
        slate:{
          50: '#F8FAFC',
          100: '#F1F5F9',
          300: '#CBD5F5',
          700: '#334155',
          900: '#0F172A'
        },
        emerald:{
          500: '#10B981',
          600: '#059669'
        },
        red:{
          500:'#EF4444',
          600:'#DC2626'
        },
        amber:{
          400:'#FBBF24'
        }

      },
       fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

