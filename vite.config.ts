import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import viteReact from '@vitejs/plugin-react'
import { cloudflare } from '@cloudflare/vite-plugin'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'

// Default target is Node (Docker). DEPLOY_TARGET=cloudflare builds the Worker.
const onCloudflare = process.env.DEPLOY_TARGET === 'cloudflare'

export default defineConfig({
  server: { port: 3000 },
  resolve: {
    tsconfigPaths: true,
    alias: {
      '#platform': fileURLToPath(new URL(`./src/server/platform/${onCloudflare ? 'cloudflare' : 'node'}.ts`, import.meta.url)),
    },
  },
  // Source maps for the Worker only, so none reach the public files.
  environments: { ssr: { build: { sourcemap: onCloudflare ? 'hidden' : false } } },
  plugins: [
    ...(onCloudflare ? [cloudflare({ viteEnvironment: { name: 'ssr' } })] : []),
    tailwindcss(),
    tanstackStart(),
    viteReact(),
  ],
})
