import { Search } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { Card, EmptyState, PageHeader, Progress } from '../components/ui'
import { useAuth } from '../contexts/AuthContext'
import { useData } from '../contexts/DataContext'
import { visibleCustomers } from '../lib/rules'
import { canManage, formatDate } from '../lib/utils'

/** §3: the onboarded customer database (onboarding makes customers available automatically). */
export function CustomersPage() {
  const { user } = useAuth()
  const { state, users } = useData()
  const [params, setParams] = useSearchParams()
  if (!state || !user) return null
  const all = params.get('view') === 'all'
  const search = (params.get('search') ?? '').toLowerCase()
  const list = (all ? state.customers : visibleCustomers(state.customers, user)).filter(c => !search || [c.name, c.mobile, c.projectId, c.journeyId, c.customerCode, c.location].some(v => v.toLowerCase().includes(search)))
  const csm = (id: string) => users.find(u => u.id === id)?.name ?? '—'
  const set = (key: string, value: string) => { const next = new URLSearchParams(params); if (value) next.set(key, value); else next.delete(key); setParams(next) }
  return <>
    <PageHeader eyebrow="My Customers" title={all ? 'All onboarded customers' : canManage(user.role) ? 'Onboarded customers' : 'My customers'} description="Exclusively for onboarded customers (token paid, project started), not sales leads. Open a customer for the 360° view."/>
    <Card>
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center">
        <label className="global-search max-w-md"><Search size={16}/><input value={params.get('search') ?? ''} onChange={e => set('search', e.target.value)} placeholder="Name, mobile, project ID, customer ID" aria-label="Search customers"/></label>
        {!canManage(user.role) && <div className="flex gap-1 sm:ml-auto"><button className={`btn btn-sm ${all ? 'btn-secondary' : 'btn-primary'}`} onClick={() => set('view', '')}>Mine</button><button className={`btn btn-sm ${all ? 'btn-primary' : 'btn-secondary'}`} onClick={() => set('view', 'all')}>All</button></div>}
      </div>
      {list.length === 0 ? <EmptyState title="No customers" description="No onboarded customer matches."/> : <div className="table-wrap"><table className="data-table">
        <thead><tr><th>Customer / Project</th><th>Current stage</th><th>Completion</th><th>Open tickets</th><th>Project Manager</th><th>CSM executive</th><th>Onboarded</th></tr></thead>
        <tbody>{list.map(c => <tr key={c.journeyId}>
          <td><Link to={`/customers/${c.journeyId}`}>{c.name}</Link><span className="block text-[10px] text-slate-500">{c.projectId} · {c.customerCode} · {c.mobile}</span></td>
          <td>{c.stage}</td>
          <td className="w-40"><Progress value={c.progress}/><span className="text-[10px] text-slate-500">{c.progress}%</span></td>
          <td><strong className={c.openTickets ? 'text-amber-700' : 'text-slate-400'}>{c.openTickets}</strong><span className="text-[10px] text-slate-500"> / {c.totalTickets}</span></td>
          <td>{c.projectManager || <span className="text-slate-400">Architect: {c.architect}</span>}</td>
          <td>{csm(c.csmId)}</td>
          <td>{formatDate(c.onboardedAt, false)}{!c.welcomeCallAt && <span className="badge badge-amber ml-1">Welcome call due</span>}</td>
        </tr>)}</tbody>
      </table></div>}
    </Card>
  </>
}
