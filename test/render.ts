import { after } from 'node:test'
import { createServer } from 'vite'

/** Loads one file of the renderer, by its name in `src/render`. They are written for a bundler, so Vite reads them. Nothing is drawn. */
const server = await createServer({ configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } })
after(() => server.close())
export const render = <T>(file: string) => server.ssrLoadModule(`/src/render/${file}.ts`) as Promise<T>
