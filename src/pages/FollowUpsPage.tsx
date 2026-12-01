import { CheckCircle2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ActionDialog } from '../components/ActionDialog'
import { Badge, Card, Field, PageHeader } from '../components/ui'
import { useAuth } from '../contexts/AuthContext'
import { useData } from '../contexts/DataContext'
import { followUpBuckets, visibleFollowUps } from '../lib/rules'
import { canManage, formatDate, fromLocalInput, now } from '../lib/utils'
import { supportService } from '../services/supportService'
import type { FollowUp } from '../types'

/** §12: customer and departmental follow-ups. */
export function FollowUpsPage() {
  const { user } = useAuth()
  const { state, users, run } = useData()
  const [form, setForm] = useState({ outcome: '', next: '' })
  if (!state || !user) return null
  const at = now()
  const mine = visibleFollowUps(state.followUps, user)
  const buckets = followUpBuckets(mine, at)
  const done = mine.filter(f => f.status === 'Done').sort((a, b) => (b.doneAt ?? '').localeCompare(a.doneAt ?? '')).slice(0, 10)
  const owner = (id: string) => users.find(u => u.id === id)?.name ?? '—'
  const row = (item: FollowUp, late: boolean) => <div key={item.id} className="metric-row flex-wrap">
    <div className="min-w-56"><strong className="block text-xs text-slate-900">{formatDate(item.dueAt)} · {item.contact} <Badge tone={item.type === 'Customer follow-up' ? 'teal' : 'violet'}>{item.type}</Badge></strong>
      <span className="text-[11px] text-slate-600">{item.action}</span>
      <span className="block text-[10px] text-slate-400"><Link className="font-semibold text-teal-700" to={`/customers/${item.journeyId}`}>{item.customerName}</Link>{item.ticket && <> · <Link className="font-semibold text-teal-700" to={`/tickets/${item.ticket}`}>{item.ticket}</Link></>}{canManage(user.role) && ` · ${owner(item.ownerId)}`}{item.remarks && ` · ${item.remarks}`}</span></div>
    {late && <Badge tone="red">Overdue</Badge>}
    <ActionDialog label="Done" icon={<CheckCircle2 size={14}/>} title="Record the follow-up" onSubmit={async () => { const ok = await run(() => supportService.completeFollowUp(item.id, form.outcome, fromLocalInput(form.next), user), 'Follow-up recorded'); if (ok) setForm({ outcome: '', next: '' }); return ok }}>
      <Field label="Outcome" required><textarea value={form.outcome} onChange={e => setForm({ ...form, outcome: e.target.value })}/></Field>
      <Field label="Next follow-up" hint="Leave blank if none"><input type="datetime-local" value={form.next} onChange={e => setForm({ ...form, next: e.target.value })}/></Field>
    </ActionDialog>
  </div>
  return <>
    <PageHeader eyebrow="Follow-ups" title={`Due today: ${buckets.dueToday.length} | Upcoming: ${buckets.upcoming.length} | Overdue: ${buckets.overdue.length}`} description="Pending customer and departmental follow-ups. Plan one from a customer or a ticket."/>
    <div className="space-y-5">
      <Card><div className="section-title"><div><h2>Overdue</h2></div></div>{buckets.overdue.length ? buckets.overdue.map(item => row(item, true)) : <p className="p-5 text-sm text-slate-500">Nothing overdue.</p>}</Card>
      <Card><div className="section-title"><div><h2>Due today</h2></div></div>{buckets.dueToday.length ? buckets.dueToday.map(item => row(item, false)) : <p className="p-5 text-sm text-slate-500">Nothing else due today.</p>}</Card>
      <Card><div className="section-title"><div><h2>Upcoming</h2></div></div>{buckets.upcoming.length ? buckets.upcoming.map(item => row(item, false)) : <p className="p-5 text-sm text-slate-500">Nothing upcoming.</p>}</Card>
      <Card><div className="section-title"><div><h2>Recently done</h2></div></div>{done.map(item => <div key={item.id} className="metric-row"><div><strong className="block text-xs text-slate-900">{item.contact} · {item.action}</strong><span className="text-[11px] text-slate-500">{formatDate(item.doneAt)} · {item.outcome}</span></div></div>)}</Card>
    </div>
  </>
}
