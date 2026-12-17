import forms from "@tailwindcss/forms";

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { 950: "#172a39", 900: "#20384a", 800: "#2d4a5e", 700: "#456174", 600: "#5f7a8b", 100: "#e3eaee", 50: "#f1f5f7" },
        canvas: "#f5f5f1", surface: "#ffffff", ink: "#202b34", muted: "#6f7b83", line: "#e7e9e6", accent: "#dce8e7"
      },
      boxShadow: {
        soft: "0 8px 30px rgba(24, 44, 60, .06)",
        card: "0 1px 2px rgba(24, 44, 60, .06)",
        lift: "0 12px 32px rgba(24, 44, 60, .16), 0 2px 6px rgba(24, 44, 60, .06)"
      },
      keyframes: {
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "pop-in": { from: { opacity: "0", transform: "translateY(4px) scale(.98)" }, to: { opacity: "1", transform: "none" } },
        "slide-left": { from: { transform: "translateX(24px)", opacity: ".4" }, to: { transform: "none", opacity: "1" } }
      },
      animation: {
        in: "pop-in .14s ease-out",
        fade: "fade-in .15s ease-out",
        "slide-left": "slide-left .18s ease-out"
      }
    }
  },
  plugins: [forms]
};
