import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// En développement (npm run dev), /api et /health sont redirigés vers l'API du conteneur, publiée sur API_PORT.
export default defineConfig({
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": "http://127.0.0.1:8082",
      "/health": "http://127.0.0.1:8082",
    },
  },
  plugins: [react(), tailwindcss()],
});
