const plugin = require("tailwindcss/plugin");
const themes = require("./theme/colors.json");

// "#701A50" -> "112 26 80", so opacity modifiers such as text-white/80 keep working.
const toChannels = (hex) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)).join(" ");
const toVariables = (theme) => Object.fromEntries(Object.entries(theme).map(([name, hex]) => [`--color-${name}`, toChannels(hex)]));

/** @type {import('tailwindcss').Config} */
module.exports = {
  // Colours follow the phone's light or dark setting through the media query below,
  // so `dark:` classes aren't needed. "media" here makes NativeWind 4.2 throw on web.
  darkMode: "class",
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}", "./lib/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: Object.fromEntries(Object.keys(themes.light).map((name) => [name, `rgb(var(--color-${name}) / <alpha-value>)`]))
    }
  },
  plugins: [
    plugin(({ addBase }) => {
      addBase({ ":root": toVariables(themes.light) });
      addBase({ "@media (prefers-color-scheme: dark)": { ":root": toVariables(themes.dark) } });
    })
  ]
};
