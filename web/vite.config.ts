import { relative } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"

// The license report of Vite leaves out what only a worker imports.
const workerPackages = (): Plugin => ({
  name: "worker-packages",
  generateBundle(_, bundle) {
    const directories = Object.values(bundle)
      .flatMap((file) => (file.type === "chunk" ? file.moduleIds : []))
      .flatMap(
        (id) => /^.*\/node_modules\/(@[^/]+\/)?[^/]+/.exec(id)?.[0] ?? []
      )
    if (directories.length === 0) return
    const paths = [...new Set(directories)].map((directory) =>
      relative("node_modules", directory)
    )
    this.emitFile({
      type: "asset",
      name: "worker-packages.json",
      source: JSON.stringify(paths),
    })
  },
})

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { tsconfigPaths: true },
  build: {
    outDir: "build/dist",
    // The Content-Security-Policy rejects data: URLs.
    assetsInlineLimit: 0,
    license: { fileName: "licenses.json" },
  },
  worker: { plugins: () => [workerPackages()] },
  server: {
    proxy: {
      "/api": {
        target: process.env.REECHO_URL ?? "http://127.0.0.1:8080",
        // Without Sec-Fetch-Site, the server refuses writes whose Origin and Host differ.
        changeOrigin: false,
      },
    },
  },
})
