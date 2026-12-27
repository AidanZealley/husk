import { build } from 'vite'

/** Rubble needs Wasm, which a plain script cannot wait for. Without it things still break, as in a game where it has not loaded yet. */
const dry = { name: 'dry', enforce: 'pre', resolveId: (id) => (id.endsWith('/rubble') ? '\0dry' : null), load: (id) => (id === '\0dry' ? 'export const Rubble = undefined' : null) }

/** One of the tools' own pages as a single plain script, which a page can be given as it is. Everything it exports is on a global, by the tool's own name or another. */
export async function bundle(tool, name = tool) {
  const [{ output }] = await build({ configFile: false, logLevel: 'error', plugins: [dry], build: { write: false, lib: { entry: `tools/${tool}.js`, name, formats: ['iife'] } } })
  return output[0].code
}
