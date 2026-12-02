/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        field: {
          50: "#f2f6ee",
          100: "#dfe9d2",
          400: "#4f7a3f",
          600: "#2f5233",
          700: "#243e28",
          900: "#16261a",
        },
        grain: {
          100: "#f6e9c6",
          400: "#d4a017",
          600: "#a97a12",
        },
        soil: {
          400: "#b5541f",
          600: "#8a3f18",
        },
        paper: "#f3f5ee",
        ink: "#1f2a1e",
      },
      fontFamily: {
        display: ["'Fraunces'", "serif"],
        body: ["'Inter'", "sans-serif"],
      },
      borderRadius: {
        field: "0.4rem",
      },
    },
  },
  plugins: [],
};
