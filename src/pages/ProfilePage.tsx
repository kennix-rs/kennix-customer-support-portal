import { Badge, Card, PageHeader } from '../components/ui'
import { useAuth } from '../contexts/AuthContext'
import { useData } from '../contexts/DataContext'
import { CATALOG } from '../lib/catalog'
import { roleLabel } from '../lib/utils'
import { DATA_MODE, supportService } from '../services/supportService'

export function ProfilePage() {
  const { user } = useAuth()
  const { users, refresh } = useData()
  if (!user) return null
  const manager = users.find(u => u.id === user.managerId)
  return <>
    <PageHeader eyebrow="My Profile" title={user.name} description={user.email}/>
    <div className="grid gap-5 xl:grid-cols-2">
      <Card className="p-5"><dl className="space-y-3 text-sm"><div><dt className="text-xs text-slate-500">Role</dt><dd><Badge tone="teal">{roleLabel(user.role)}</Badge></dd></div><div><dt className="text-xs text-slate-500">Title</dt><dd className="font-semibold">{user.title}</dd></div><div><dt className="text-xs text-slate-500">Reports to</dt><dd className="font-semibold">{manager?.name ?? '—'}</dd></div></dl>
        {DATA_MODE === 'local' && <button className="btn btn-secondary btn-sm mt-5" onClick={() => { supportService.reset(); void refresh() }}>Reset the preview data</button>}
      </Card>
      <Card><div className="section-title"><div><h2>Priority &amp; SLA (proposed targets)</h2><p>Working hours Mon–Sat, 09:30–18:30 IST</p></div></div>
        <table className="mini-table"><thead><tr><th>Priority</th><th>Example</th><th>First response</th><th>Target resolution</th></tr></thead><tbody>{CATALOG.priorities.slice().reverse().map(p => <tr key={p}><td className="font-semibold">{p}</td><td>{CATALOG.sla[p].example}</td><td>{CATALOG.sla[p].response}</td><td>{CATALOG.sla[p].resolution}</td></tr>)}</tbody></table>
      </Card>
    </div>
  </>
}
