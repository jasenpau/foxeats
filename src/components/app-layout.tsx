import { CalendarDaysIcon, ChartColumnIcon, LibraryIcon } from 'lucide-react'
import { NavLink, Outlet } from 'react-router'
import { AccountMenu } from '@/components/account-menu'

const VIEWS = [
  { to: '/', label: 'Today', icon: CalendarDaysIcon },
  { to: '/history', label: 'History', icon: ChartColumnIcon },
  { to: '/library', label: 'Library', icon: LibraryIcon },
]

/** Layout route for every signed-in screen. The main navigation is a bar at the bottom on phones and part of the top bar on desktop. */
export function AppLayout() {
  return (
    <div className="min-h-svh pb-16 md:pb-0">
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-8 px-4">
          <span className="font-heading text-xl font-semibold">foxeats</span>
          <MainNav />
          <AccountMenu className="ml-auto" />
        </div>
      </header>
      <main className="mx-auto max-w-5xl p-4">
        <Outlet />
      </main>
    </div>
  )
}

function MainNav() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 flex h-16 border-t bg-background md:static md:h-full md:gap-6 md:border-t-0"
    >
      {VIEWS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className="flex flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-[current=page]:text-primary dark:aria-[current=page]:text-sidebar-primary md:flex-none md:flex-row md:gap-2 md:px-1 md:text-sm"
        >
          <Icon className="size-5 md:size-4" aria-hidden />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}
