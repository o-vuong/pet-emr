import { bindings, defineConfig } from 'cf/config'
import * as entrypoint from './src/worker.ts' with { type: 'cf-worker' }

export default defineConfig({
  worker: {
    name: 'pet-emr',
    entrypoint,
    compatibilityDate: '2026-12-17',
    compatibilityFlags: ['nodejs_compat'],
    env: {
      TZ: bindings.text('America/Los_Angeles'),
      COOKIE_SECURE: bindings.text('true'),
      MAX_UPLOAD_MB: bindings.text('15'),
      UPLOADS: bindings.r2({ name: 'pet-emr-uploads' }),
      // Neon through Hyperdrive. Create it with caching disabled, or saved changes can show stale for up to a minute.
      HYPERDRIVE: bindings.hyperdrive({ id: 'REPLACE_WITH_HYPERDRIVE_ID' }),
    },
    observability: {
      enabled: true,
      logs: { enabled: true },
      traces: { enabled: true, headSamplingRate: 0.05 },
      issues: { enabled: true },
    },
  },
})
