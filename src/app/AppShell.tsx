import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { AlertTriangle, BarChart3, Bell, CalendarClock, ChevronDown, Headphones, Home, Inbox, ListChecks, LogOut, Menu, MessagesSquare, Plus, Search, Settings, Users, X } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Avatar, Badge, Button } from '../components/ui'
import { useAuth } from '../contexts/AuthContext'
import { useData } from '../contexts/DataContext'
import { followUpBuckets, needsAttention, notifications, visibleFollowUps } from '../lib/rules'
import { formatDate, now, roleLabel } from '../lib/utils'

const primaryNav = [
  { to: '/home', label: 'Dashboard', icon: Home },
  { to: '/customers', label: 'My Customers', icon: Users },
  { to: '/tickets', label: 'All Requests', icon: Inbox },
  { to: '/my-tickets', label: 'My Assigned Tickets', icon: ListChecks },
  { to: '/follow-ups', label: 'Follow-ups', icon: CalendarClock },
  { to: '/escalations', label: 'Escalations', icon: AlertTriangle },
  { to: '/communications', label: 'Communication History', icon: MessagesSquare },
  { to: '/reports', label: 'Reports & MIS', icon: BarChart3 },
]

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth()
  const { state } = useData()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  const [mobileOpen, setMobileOpen] = useState(false)
  const [search, setSearch] = useState('')
  const notices = useMemo(() => (state && user ? notifications(state, user, now()) : []), [state, user])
  if (!user) return null
  const tickets = state?.tickets ?? []
  const mine = tickets.filter(t => t.csmOwnerId === user.id && t.status !== 'Closed').length
  const escalations = tickets.filter(needsAttention).length
  const due = state ? followUpBuckets(visibleFollowUps(state.followUps, user), now()) : null
  const submitSearch = (event: FormEvent) => {
    event.preventDefault()
    const query = search.trim().toLowerCase()
    if (!query || !state) return
    const ticket = tickets.find(t => t.number.toLowerCase() === query || t.number.toLowerCase().endsWith(query))
    const customer = state.customers.find(c => [c.journeyId, c.projectId, c.mobile, c.customerCode].some(v => v.toLowerCase() === query) || c.mobile.replace(/\D/g, '').endsWith(query.replace(/\D/g, '') || '#'))
    navigate(ticket ? `/tickets/${ticket.number}` : customer ? `/customers/${customer.journeyId}` : `/customers?view=all&search=${encodeURIComponent(search.trim())}`)
    setSearch('')
  }
  const link = ({ isActive }: { isActive: boolean }) => (isActive ? 'active' : '')
  const count = (value: number, tone: string) => value > 0 && <span className={`ml-auto rounded-full px-1.5 text-[10px] font-bold text-white ${tone}`}>{value}</span>
  const nav = <>
    <div className="brand"><div className="brand-mark"><img src="/kennix-mark.png" alt=""/></div><div><strong>KENNIX</strong><span>Customer Support Management</span></div></div>
    <Link to="/tickets/new" onClick={() => setMobileOpen(false)} className="btn btn-gold mt-4 w-full"><Plus size={16}/> Create New Ticket</Link>
    <nav className="side-nav" aria-label="Primary navigation">
      {primaryNav.map(item => <NavLink key={item.to} to={item.to} end={item.to === '/tickets'} onClick={() => setMobileOpen(false)} className={link}>
        <item.icon size={18}/><span>{item.label}</span>
        {item.to === '/my-tickets' && count(mine, 'bg-teal-600')}
        {item.to === '/escalations' && count(escalations, 'bg-red-500')}
        {item.to === '/follow-ups' && due && count(due.overdue.length + due.dueToday.length, 'bg-amber-500')}
      </NavLink>)}
      <p className="nav-label">Account</p>
      <NavLink to="/settings/profile" onClick={() => setMobileOpen(false)} className={link}><Settings size={18}/><span>My Profile</span></NavLink>
    </nav>
    <div className="sidebar-help"><Headphones size={18}/><div><strong>Single point of contact</strong><span>Every request tracked · clear ownership · timely resolution</span></div></div>
  </>
  return <div className="app-shell">
    <aside className="sidebar">{nav}</aside>
    {mobileOpen && <div className="mobile-nav"><button className="mobile-nav-close" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><X/></button>{nav}</div>}
    <div className="app-main">
      <header className="topbar">
        <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu/></Button>
        <form className="global-search" onSubmit={submitSearch}><Search size={18}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Customer name, mobile, project ID, ticket ID…" aria-label="Global search"/></form>
        <div className="top-actions">
          <DropdownMenu.Root>
            <DropdownMenu.Trigger className="btn btn-ghost btn-icon relative" aria-label={`Notifications (${notices.length})`}><Bell size={18}/>{notices.length > 0 && <span className="notification-dot"/>}</DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content className="dropdown-content max-h-[70vh] w-[min(92vw,360px)] overflow-auto" align="end" sideOffset={8}>
                <p className="px-3 py-2 text-xs font-bold text-slate-700">Notifications · {notices.length}</p>
                {notices.length === 0 && <p className="px-3 pb-3 text-xs text-slate-500">Nothing needs your attention.</p>}
                {notices.slice(0, 30).map(notice => <DropdownMenu.Item key={notice.id} className="notification-item" onSelect={() => navigate(notice.link)}>
                  <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${notice.tone === 'red' ? 'bg-red-500' : notice.tone === 'amber' ? 'bg-amber-500' : notice.tone === 'blue' ? 'bg-blue-500' : 'bg-teal-500'}`}/>
                  <div><strong>{notice.text}</strong><p>{formatDate(notice.at)}</p></div>
                </DropdownMenu.Item>)}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger className="user-trigger"><Avatar name={user.name} size="sm"/><span className="user-meta"><strong>{user.name}</strong><small>{user.title}</small></span><ChevronDown size={15}/></DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content className="dropdown-content w-64" align="end" sideOffset={8}>
                <div className="px-3 py-2"><p className="text-sm font-semibold text-slate-900">{user.name}</p><p className="text-xs text-slate-500">{user.email}</p><Badge tone="teal" className="mt-2">{roleLabel(user.role)}</Badge></div>
                <DropdownMenu.Separator className="my-1 h-px bg-slate-100"/>
                <DropdownMenu.Item className="dropdown-item" onSelect={() => navigate('/settings/profile')}><Settings size={16}/> My Profile</DropdownMenu.Item>
                <DropdownMenu.Item className="dropdown-item text-red-600" onSelect={() => { logout(); navigate('/login') }}><LogOut size={16}/> Logout</DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </header>
      <main className="content">{children}</main>
    </div>
  </div>
}
