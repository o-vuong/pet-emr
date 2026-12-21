import handler from '@tanstack/react-start/server-entry'
import { withRequestClient } from './server/platform/cloudflare'

// Cloudflare Workers entry. Static files are served before this runs; everything else is TanStack Start.
export default {
  fetch: (request: Request, _env: unknown, ctx: { waitUntil(p: Promise<unknown>): void }) => withRequestClient(ctx, () => handler.fetch(request)),
}
