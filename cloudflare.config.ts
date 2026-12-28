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
      MAX_STORAGE_MB: bindings.text('1024'),
      // open: anyone can sign up. first: only until one account exists. closed: nobody.
      SIGNUP: bindings.text('first'),
      // Sign in with GitHub. Set by scripts/setup-github.sh.
      GITHUB_CLIENT_ID: bindings.secret(),
      GITHUB_CLIENT_SECRET: bindings.secret(),
      // Requests per minute. Keep in step with src/server/platform/node.ts.
      LIMIT_AUTH: bindings.rateLimit({ namespace: '43001', simple: { limit: 10, period: 60 } }),
      LIMIT_ACCOUNT: bindings.rateLimit({ namespace: '43002', simple: { limit: 20, period: 60 } }),
      LIMIT_WEB: bindings.rateLimit({ namespace: '43003', simple: { limit: 600, period: 60 } }),
      UPLOADS: bindings.r2({ name: 'pet-emr-uploads' }),
      // Neon through Hyperdrive. Create it with caching disabled, or saved changes can show stale for up to a minute.
      HYPERDRIVE: bindings.hyperdrive({ id: '4a69a1ba6b584af2844a2eedc0854ad7' }),
    },
    observability: {
      enabled: true,
      logs: { enabled: true },
      traces: { enabled: true, headSamplingRate: 0.05 },
      issues: { enabled: true },
    },
  },
})
