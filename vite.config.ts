import { defineConfig } from 'vite'
const port = Number(process.env.PORT) || 5199
export default defineConfig({ server: { port, strictPort: true, host: true, allowedHosts: true } })
