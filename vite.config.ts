import { execFileSync } from 'node:child_process'
import { defineConfig, type Plugin } from 'vite'
// @ts-expect-error plain JavaScript, shared with the live server
import { notes } from './tools/server.mjs'
// @ts-expect-error the same
import { relay } from './tools/relay.mjs'

const version = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim()
const extras: Plugin = {
  name: 'husk',
  configureServer(s) {
    s.middlewares.use(notes)
    if (s.httpServer) relay(s.httpServer)
  },
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version }) })
  },
}
export default defineConfig({
  define: { __VERSION__: JSON.stringify(version) },
  plugins: [extras],
  // Rapier and its Wasm imports must share one copy of the bindings in development.
  optimizeDeps: { exclude: ['@dimforge/rapier3d'] },
  build: { chunkSizeWarningLimit: 1300, rolldownOptions: { input: ['index.html', 'gear.html'] } },
  server: { port: Number(process.env.PORT) || 5199, strictPort: true, host: true, allowedHosts: true },
})
