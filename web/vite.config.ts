import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const proxy = {
  target: process.env.REECHO_URL ?? "http://127.0.0.1:8080",
  // Without Sec-Fetch-Site, the server refuses writes whose Origin and Host differ.
  changeOrigin: false,
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { tsconfigPaths: true },
  build: {
    outDir: "build/dist",
    // The Content-Security-Policy rejects data: URLs.
    assetsInlineLimit: 0,
    license: { fileName: "licenses.md" },
  },
  server: {
    proxy: { "/api": proxy, "/healthz": proxy },
  },
})
