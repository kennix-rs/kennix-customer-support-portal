import { Plus, Search } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { TicketsTable } from '../components/support'
import { Card, PageHeader } from '../components/ui'
import { useAuth } from '../contexts/AuthContext'
import { useData } from '../contexts/DataContext'
import { CATALOG } from '../lib/catalog'
import { groupOf } from '../lib/rules'

/** §7: All Requests (every requirement, query and complaint) or My Assigned Tickets. */
export function TicketsPage({ mine }: { mine: boolean }) {
  const { user } = useAuth()
  const { state } = useData()
  const [params, setParams] = useSearchParams()
  if (!state || !user) return null
  const get = (key: string) => params.get(key) ?? ''
  const set = (key: string, value: string) => { const next = new URLSearchParams(params); if (value) next.set(key, value); else next.delete(key); setParams(next) }
  const search = get('search').toLowerCase()
  const status = get('status')
  const tickets = state.tickets.filter(t =>
    (!mine || t.csmOwnerId === user.id)
    && (!status || (status === 'open' ? t.status !== 'Closed' : t.status === status))
    && (!get('priority') || t.priority === get('priority'))
    && (!get('category') || t.category === get('category'))
    && (!get('group') || groupOf(t) === get('group'))
    && (get('filter') !== 'overdue' || t.overdue)
    && (!search || [t.number, t.customerName, t.projectId, t.subject, t.department].some(v => v.toLowerCase().includes(search))))
  return <>
    <PageHeader eyebrow={mine ? 'My Assigned Tickets' : 'All Requests'} title={mine ? 'My assigned tickets' : 'Ticket management'}
      description={mine ? 'Tickets you own as the CSM executive. You keep ownership until the customer confirms the resolution.' : 'Every customer requirement, query and complaint, with its department, SLA and status.'}
      actions={<Link to="/tickets/new" className="btn btn-primary"><Plus size={16}/> Create New Ticket</Link>}/>
    <Card>
      <div className="grid gap-3 border-b border-slate-100 p-4 md:grid-cols-3 xl:grid-cols-6">
        <label className="global-search md:col-span-2 xl:col-span-2"><Search size={16}/><input value={get('search')} onChange={e => set('search', e.target.value)} placeholder="Ticket ID, customer, project ID, subject" aria-label="Search tickets"/></label>
        <select className="input" aria-label="Status" value={status} onChange={e => set('status', e.target.value)}><option value="">All statuses</option><option value="open">Open (not closed)</option>{CATALOG.statuses.map(s => <option key={s.status}>{s.status}</option>)}</select>
        <select className="input" aria-label="Department" value={get('group')} onChange={e => set('group', e.target.value)}><option value="">All departments</option>{CATALOG.departmentGroups.map(g => <option key={g}>{g}</option>)}</select>
        <select className="input" aria-label="Priority" value={get('priority')} onChange={e => set('priority', e.target.value)}><option value="">All priorities</option>{CATALOG.priorities.map(p => <option key={p}>{p}</option>)}</select>
        <select className="input" aria-label="Category" value={get('category')} onChange={e => set('category', e.target.value)}><option value="">All categories</option>{CATALOG.categories.map(c => <option key={c.name}>{c.name}</option>)}</select>
        {get('filter') === 'overdue' && <button className="badge badge-red w-fit" onClick={() => set('filter', '')}>Overdue only ✕</button>}
      </div>
      <TicketsTable tickets={tickets} exportName={mine ? 'my-tickets' : 'all-requests'}/>
    </Card>
  </>
}
