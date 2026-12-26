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

// The grammar of C++ brings one of GLSL, whose authors gave it no license.
const withoutGLSL = (): Plugin => ({
  name: "without-glsl",
  // Vite resolves relative imports itself before the other plugins.
  enforce: "pre",
  resolveId: (source) => (source === "./glsl.mjs" ? "\0glsl" : undefined),
  load: (id) =>
    id === "\0glsl"
      ? 'export default [{ name: "glsl", scopeName: "source.glsl", patterns: [], repository: {} }]'
      : undefined,
  generateBundle() {
    for (const id of this.getModuleIds()) {
      if (id.endsWith("/glsl.mjs"))
        this.error("the bundle holds the GLSL grammar")
    }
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
  // The highlighter loads each grammar on demand, which the default format cannot.
  worker: { format: "es", plugins: () => [withoutGLSL(), workerPackages()] },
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
