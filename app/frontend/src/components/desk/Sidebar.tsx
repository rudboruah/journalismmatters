import { useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowUpRight, Inbox, LayoutDashboard, LogOut, Newspaper, Shield, UserRound } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import type { DeskPageKey } from '@/lib/api'
import { cn, initials } from '@/lib/utils'
import { Brand } from './Brand'
import { ProfileDialog } from './ProfileDialog'
import { useDesk } from './desk-context'

interface NavItem {
  page: DeskPageKey
  to: string
  label: string
  icon: typeof Inbox
  end?: boolean
  count?: number | null
}

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, permissions, stats, signOut, canAccess } = useDesk()
  const [profileOpen, setProfileOpen] = useState(false)

  const allItems: NavItem[] = [
    { page: 'overview', to: '/desk', label: 'Overview', icon: LayoutDashboard, end: true },
    {
      page: 'submissions',
      to: '/desk/submissions',
      label: 'Submissions',
      icon: Inbox,
      count: stats?.submissions.open ?? null,
    },
    {
      page: 'stories',
      to: '/desk/stories',
      label: 'Stories',
      icon: Newspaper,
      count: stats?.stories.total ?? null,
    },
    { page: 'admin', to: '/desk/admin', label: 'Admin', icon: Shield },
  ]
  const items = allItems.filter((item) => canAccess(item.page))

  return (
    <div className="flex h-full flex-col">
      <div className="px-6 pb-8 pt-7">
        <Brand />
      </div>

      <nav aria-label="Desk" className="flex-1 px-3">
        <p className="px-3 pb-2 text-[10px] font-medium uppercase tracking-[0.18em] text-ink-500">Workspace</p>
        <ul className="space-y-0.5">
          {items.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'group relative flex items-center gap-3 rounded-md px-3 py-2 text-[13px] font-medium transition-colors',
                    isActive ? 'text-ink-100' : 'text-ink-300 hover:text-ink-100',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="desk-nav-active"
                        className="absolute inset-0 rounded-md bg-ink-800 ring-1 ring-inset ring-ink-700"
                        transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                      />
                    )}
                    <item.icon className="relative size-4" strokeWidth={1.6} />
                    <span className="relative flex-1">{item.label}</span>
                    {item.count != null && (
                      <span className="relative text-[11px] tabular-nums text-ink-400 group-hover:text-ink-300">
                        {item.count}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="mt-8 border-t border-ink-800 pt-5">
          <a
            href="/"
            className="flex items-center gap-3 rounded-md px-3 py-2 text-[13px] text-ink-400 transition-colors hover:text-ink-100"
          >
            <ArrowUpRight className="size-4" strokeWidth={1.6} />
            View public site
          </a>
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-[13px] text-ink-400 transition-colors hover:text-ink-100"
          >
            <UserRound className="size-4" strokeWidth={1.6} />
            Edit profile
          </button>
        </div>
      </nav>

      <div className="m-3 mt-6 flex items-center gap-3 rounded-lg border border-ink-800 bg-ink-850 p-3">
        <button
          type="button"
          onClick={() => setProfileOpen(true)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
          aria-label="Open profile settings"
        >
          <Avatar className="size-9">
            {user.avatar_url ? <AvatarImage src={user.avatar_url} alt="" /> : null}
            <AvatarFallback className="bg-ink-700 text-ink-100">{initials(user.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-ink-100">{user.name}</p>
            <p className="truncate text-[11px] text-ink-400">
              {user.editorial_title || user.role}
              {permissions.can_manage_users ? ' · master' : ''}
            </p>
          </div>
        </button>
        <button
          type="button"
          onClick={signOut}
          aria-label="Sign out"
          title="Sign out"
          className="rounded-md p-2 text-ink-400 transition-colors hover:bg-ink-700 hover:text-ink-100 focus-visible:outline-2 focus-visible:outline-ink-300"
        >
          <LogOut className="size-4" strokeWidth={1.6} />
        </button>
      </div>

      <ProfileDialog open={profileOpen} onOpenChange={setProfileOpen} />
    </div>
  )
}
