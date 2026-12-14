/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}", "./lib/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        ink: "#172A24",
        forest: "#245B45",
        lime: "#C9E5A1",
        canvas: "#F5F6F1",
        muted: "#6F7C74"
      }
    }
  },
  plugins: []
};
