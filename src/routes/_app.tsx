import { Link, Outlet, createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { BookUser, LayoutDashboard, LogOut, PawPrint, Plus, Settings } from 'lucide-react'
import { Button } from '~/components/ui/button'
import { getSessionUser, logout } from '~/server/auth.functions'
import { listPets } from '~/server/pets.functions'

export const Route = createFileRoute('/_app')({
  beforeLoad: async () => {
    const user = await getSessionUser()
    if (!user) throw redirect({ to: '/login' })
    return { user }
  },
  loader: async () => ({ pets: await listPets() }),
  component: AppLayout,
})

const navLink = 'flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-sm hover:bg-muted'
const active = { className: 'bg-muted font-semibold' }

function AppLayout() {
  const { pets } = Route.useLoaderData()
  const { user } = Route.useRouteContext()
  const router = useRouter()
  const current = pets.filter((p) => !p.archived)

  async function signOut() {
    await logout()
    await router.invalidate()
    await router.navigate({ to: '/login' })
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col md:flex-row">
      <aside className="no-print border-b border-border p-3 md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:border-b-0 md:border-r md:p-4">
        <div className="flex items-center justify-between md:block">
          <Link to="/dashboard" className="mb-0 flex items-center gap-2 px-1 text-primary md:mb-6">
            <PawPrint className="size-5" />
            <span className="font-semibold text-foreground">Pet Health Record</span>
          </Link>
          <Button variant="ghost" size="sm" className="md:hidden" onClick={signOut}><LogOut /> Sign out</Button>
        </div>
        <nav className="mt-3 flex gap-1 overflow-x-auto md:mt-0 md:flex-col" aria-label="Main">
          <Link to="/dashboard" className={navLink} activeProps={active}><LayoutDashboard className="size-4" /> Dashboard</Link>
          <div className="hidden px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground md:block">Pets</div>
          {current.map((p) => (
            <Link key={p.id} to="/pets/$petId" params={{ petId: p.id }} className={navLink} activeProps={active}>
              {p.photoDocumentId ? (
                <img src={`/api/documents/${p.photoDocumentId}`} alt="" className="size-5 rounded-full object-cover" />
              ) : (
                <PawPrint className="size-4 text-muted-foreground" />
              )}
              <span className="truncate">{p.name}</span>
            </Link>
          ))}
          <Link to="/pets/new" className={navLink} activeProps={active}><Plus className="size-4" /> Add a pet</Link>
          <div className="hidden pt-4 md:block" />
          <Link to="/contacts" className={navLink} activeProps={active}><BookUser className="size-4" /> Care team</Link>
          <Link to="/settings" className={navLink} activeProps={active}><Settings className="size-4" /> Settings</Link>
        </nav>
        <div className="mt-6 hidden border-t border-border pt-4 md:block">
          <p className="truncate px-1 text-sm font-medium">{user.name}</p>
          <p className="truncate px-1 text-xs text-muted-foreground">{user.email}</p>
          <Button variant="ghost" size="sm" className="mt-2" onClick={signOut}><LogOut /> Sign out</Button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">
        <Outlet />
      </main>
    </div>
  )
}
