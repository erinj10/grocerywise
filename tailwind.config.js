/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: "#B0DB9C",
      },
      backgroundColor: {
        primary: "#B0DB9C",
      },
    },
  },
  plugins: [],
}
