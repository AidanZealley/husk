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
  build: { chunkSizeWarningLimit: 1200, rolldownOptions: { input: ['index.html', 'gear.html'] } },
  server: { port: Number(process.env.PORT) || 5199, strictPort: true, host: true, allowedHosts: true },
})
