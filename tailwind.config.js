/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}", "./lib/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        ink: "#2B1424",
        magenta: "#701A50",
        "hot-pink": "#F72585",
        blush: "#FFE1EE",
        canvas: "#FFF7FA",
        muted: "#806D78"
      }
    }
  },
  plugins: []
};
