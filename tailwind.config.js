/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      // Radios con nombre: controles (botones, campos) y tarjetas.
      borderRadius: { control: "12px", card: "18px" },
    },
  },
  plugins: [],
};
