/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eefbf4",
          100: "#d5f5e3",
          200: "#aeeacb",
          300: "#79d8ac",
          400: "#41bd88",
          500: "#1ea26c",
          600: "#0f8356",
          700: "#0c6846",
          800: "#0c5239",
          900: "#0a4330",
          950: "#04261b"
        },
        gold: {
          300: "#f5d98b",
          400: "#e9bf52",
          500: "#d9a527",
          600: "#b8841a"
        },
        surface: "rgb(var(--surface) / <alpha-value>)",
        panel: "rgb(var(--panel) / <alpha-value>)",
        ink: "rgb(var(--ink) / <alpha-value>)",
        muted: "rgb(var(--muted) / <alpha-value>)",
        line: "rgb(var(--line) / <alpha-value>)"
      },
      fontFamily: {
        sans: ["Tajawal", "Segoe UI", "Tahoma", "Arial", "sans-serif"],
        display: ["Cairo", "Tajawal", "Tahoma", "sans-serif"]
      },
      boxShadow: {
        card: "0 1px 2px rgba(4,38,27,.06), 0 8px 24px rgba(4,38,27,.06)"
      },
      keyframes: {
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" }
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" }
        }
      },
      animation: {
        fadeUp: "fadeUp .35s ease both",
        shimmer: "shimmer 1.4s linear infinite"
      }
    }
  },
  plugins: []
};
