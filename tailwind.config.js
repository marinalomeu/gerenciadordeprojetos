/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { 950: "#172a39", 900: "#20384a", 800: "#2d4a5e", 700: "#456174" },
        canvas: "#f5f5f1",
        surface: "#ffffff",
        ink: "#202b34",
        muted: "#7a858c",
        line: "#e7e9e6",
        accent: "#dce8e7"
      },
      boxShadow: { soft: "0 8px 30px rgba(24, 44, 60, .06)" }
    }
  },
  plugins: [require("@tailwindcss/forms")]
};