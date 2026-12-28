/// <reference types="vite/client" />
import type { ReactNode } from 'react'
import { HeadContent, Outlet, Scripts, createRootRoute, useRouterState } from '@tanstack/react-router'
import appCss from '~/styles.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Pet Health Record' },
      { name: 'description', content: 'A health record for your pets: vaccines, medications, visits, weight, labs and documents.' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', href: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🐾</text></svg>" },
    ],
  }),
  component: RootComponent,
})

function RootComponent() {
  return (
    <RootDocument>
      <Outlet />
    </RootDocument>
  )
}

function RootDocument({ children }: { children: ReactNode }) {
  // Signed-in pages carry the user's choice in the first HTML, so the page never flashes the wrong colors.
  const theme = useRouterState({ select: (s) => s.matches.find((m) => m.routeId === '/_app')?.context.user?.appearance.theme })
  const mode = useRouterState({ select: (s) => s.matches.find((m) => m.routeId === '/_app')?.context.user?.appearance.colorMode })
  return (
    <html lang="en" data-theme={theme ?? 'forest'} className={mode === 'light' || mode === 'dark' ? mode : undefined}>
      <head>
        <HeadContent />
      </head>
      <body className="min-h-screen">
        {children}
        <Scripts />
      </body>
    </html>
  )
}
