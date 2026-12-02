import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" hace que las rutas de los recursos sean relativas, así el build
// funciona desde cualquier carpeta (por ejemplo, GitHub Pages en un subdirectorio).
export default defineConfig({
  plugins: [react()],
  base: "./",
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{js,jsx}"],
  },
});
