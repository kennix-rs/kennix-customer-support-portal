import { AlertTriangle, CalendarClock, CheckCircle2, Clock, Hourglass, Inbox, Plus, Sparkles, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EscalationBadge, PriorityBadge, StatusBadge } from '../components/support'
import { Card, PageHeader, StatCard } from '../components/ui'
import { useAuth } from '../contexts/AuthContext'
import { useData } from '../contexts/DataContext'
import { dashboard, followUpBuckets, visibleCustomers, visibleFollowUps } from '../lib/rules'
import { formatDate, now } from '../lib/utils'

export function DashboardPage() {
  const { user } = useAuth()
  const { state } = useData()
  if (!state || !user) return null
  const at = now()
  const summary = dashboard({ ...state, customers: visibleCustomers(state.customers, user) }, at)
  const due = followUpBuckets(visibleFollowUps(state.followUps, user), at)
  const tiles = [
    { label: 'Active Customers', value: summary.activeCustomers, detail: 'Onboarded customers in your care', icon: <Users/>, to: '/customers', tone: 'navy' as const },
    { label: 'Open Tickets', value: summary.openTickets, detail: 'Everything not closed', icon: <Inbox/>, to: '/tickets?status=open', tone: 'teal' as const },
    { label: 'New Requests', value: summary.newRequests, detail: 'Not yet with a department', icon: <Sparkles/>, to: '/tickets?status=New', tone: 'teal' as const },
    { label: 'In Progress', value: summary.inProgress, detail: 'With the departments', icon: <Hourglass/>, to: '/tickets?status=In Progress', tone: 'navy' as const },
    { label: 'Awaiting Customer', value: summary.awaitingCustomer, detail: 'Information or approval needed', icon: <Clock/>, to: '/tickets?status=Awaiting Customer', tone: 'gold' as const },
    { label: 'Overdue Tickets', value: summary.overdue, detail: 'Past the resolution SLA', icon: <AlertTriangle/>, to: '/tickets?filter=overdue', tone: 'red' as const },
    { label: 'Escalated Tickets', value: summary.escalated, detail: 'Level 1 and above', icon: <AlertTriangle/>, to: '/escalations', tone: 'red' as const },
    { label: 'Resolved This Month', value: summary.resolvedThisMonth, detail: 'Resolution recorded this month', icon: <CheckCircle2/>, to: '/reports', tone: 'teal' as const },
  ]
  return <>
    <PageHeader eyebrow="KENNIX | Customer Support Overview" title={`Good ${at.getHours() < 12 ? 'morning' : at.getHours() < 17 ? 'afternoon' : 'evening'}, ${user.name.split(' ')[0]}`}
      description={`${formatDate(at.toISOString(), false)} · the single point of contact for onboarded customers, from onboarding to warranty.`}
      actions={<Link to="/tickets/new" className="btn btn-primary"><Plus size={16}/> Create New Ticket</Link>}/>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{tiles.map(tile => <Link key={tile.label} to={tile.to} className="stat-link"><StatCard {...tile}/></Link>)}</div>
    <div className="mt-6 grid gap-5 xl:grid-cols-[1fr_1.4fr]">
      <Card><div className="section-title"><div><h2>Open tickets by department</h2><p>Where the resolutions are pending</p></div></div>
        {summary.byDepartment.map(row => <div key={row.group} className="metric-row"><div><strong className="text-xs text-slate-800">{row.group}</strong></div><Link className="text-lg font-bold text-slate-900" to={`/tickets?group=${encodeURIComponent(row.group)}&status=open`}>{row.count}</Link></div>)}
      </Card>
      <Card><div className="section-title"><div><h2>Priority attention required</h2><p>Escalated, overdue, critical or past the SLA</p></div><Link className="btn btn-secondary btn-sm" to="/escalations">All escalations</Link></div>
        {summary.priority.length === 0 && <p className="p-5 text-sm text-slate-500">Nothing needs priority attention.</p>}
        {summary.priority.slice(0, 6).map(t => <Link key={t.number} to={`/tickets/${t.number}`} className="metric-row hover:bg-slate-50">
          <div><strong className="block text-xs text-slate-900">{t.number} — {t.subject}</strong><span className="text-[11px] text-slate-500">{t.customerName} · {t.department}{t.overdue ? ' · Overdue' : ''}</span></div>
          <div className="flex flex-wrap justify-end gap-1"><PriorityBadge priority={t.priority}/><EscalationBadge level={t.escalationLevel}/><StatusBadge status={t.status}/></div>
        </Link>)}
      </Card>
    </div>
    <Card className="mt-5"><div className="section-title"><div><h2>Follow-ups</h2><p>Due today: {due.dueToday.length} · Upcoming: {due.upcoming.length} · Overdue: {due.overdue.length}</p></div><Link className="btn btn-secondary btn-sm" to="/follow-ups"><CalendarClock size={14}/> Follow-ups</Link></div>
      {[...due.overdue, ...due.dueToday].slice(0, 6).map(item => <div key={item.id} className="metric-row"><div><strong className="block text-xs text-slate-900">{formatDate(item.dueAt)} · {item.contact}</strong><span className="text-[11px] text-slate-500">{item.action}{item.ticket ? ` · ${item.ticket}` : ''}</span></div>{new Date(item.dueAt) < at && <span className="badge badge-red">Overdue</span>}</div>)}
      {due.overdue.length + due.dueToday.length === 0 && <p className="p-5 text-sm text-slate-500">No follow-ups due today.</p>}
    </Card>
  </>
}
