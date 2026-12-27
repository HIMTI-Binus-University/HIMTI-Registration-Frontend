import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
  // The backend only accepts this site locally on port 3001, so fail instead of moving to another port.
  server: { port: 3001, strictPort: true },
  preview: { port: 3001, strictPort: true },
});
