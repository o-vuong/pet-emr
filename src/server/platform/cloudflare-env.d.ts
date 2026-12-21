// The Worker bindings this app uses (see wrangler.jsonc). Declared by hand so the Node types stay in charge elsewhere.
declare module 'cloudflare:workers' {
  interface StoredObject {
    body: ReadableStream
    size: number
  }
  export const env: {
    HYPERDRIVE: { connectionString: string }
    UPLOADS: {
      put(key: string, value: Blob, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>
      get(key: string): Promise<StoredObject | null>
      delete(key: string): Promise<void>
    }
  }
}
