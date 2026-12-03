import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Load the shared ../ayon_transport.env (repo root) into process.env.
 * Real environment variables win (Docker build args, CI), so the file only fills gaps.
 * Vite then exposes every VITE_* variable to the app as import.meta.env.VITE_*.
 */
function loadSharedEnv(file = fileURLToPath(new URL('../ayon_transport.env', import.meta.url))) {
  if (!existsSync(file)) return
  for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const eq = line.indexOf('=')
    if (eq < 1) continue
    const key = line.slice(0, eq).trim()
    let value = line.slice(eq + 1).trim()
    const quoted = value.match(/^(['"])(.*?)\1/)
    value = quoted ? quoted[2] : value.replace(/\s+#.*$/, '').trim()   // strip inline comments
    if (process.env[key] === undefined) process.env[key] = value
  }
}
loadSharedEnv()

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: Number(process.env.VITE_DEV_PORT ?? 5173),
    proxy: {
      '/api': process.env.API_URL ?? 'http://localhost:8080',
    },
  },
})
