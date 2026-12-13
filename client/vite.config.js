import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";

// In development, API and image requests go to the Express server.
const apiTarget = `http://localhost:${process.env.PORT ?? 3000}`;

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": apiTarget,
      "/uploads": apiTarget,
    },
  },
});
