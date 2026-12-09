/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      // Radios con nombre: controles (botones, campos) y tarjetas.
      borderRadius: { control: "12px", card: "18px" },
    },
  },
  plugins: [
    // «tactil:» aplica solo cuando el puntero principal es el dedo (teléfonos y tablets),
    // sin importar el ancho de pantalla: ahí los botones deben medir al menos 44 px.
    ({ addVariant }) => addVariant("tactil", "@media (pointer: coarse)"),
  ],
};
