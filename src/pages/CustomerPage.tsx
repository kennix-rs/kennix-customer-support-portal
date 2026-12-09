import { ArrowLeft, MessageSquarePlus, Plus, UserCog } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ActionDialog } from '../components/ActionDialog'
import { ProjectPanels, StatusBadge } from '../components/support'
import { Badge, Card, EmptyState, Field } from '../components/ui'
import { useAuth } from '../contexts/AuthContext'
import { useData } from '../contexts/DataContext'
import { CATALOG } from '../lib/catalog'
import { canManage, formatDate, fromLocalInput } from '../lib/utils'
import { supportService } from '../services/supportService'
import type { CustomerDetail } from '../types'

/** §4: the Customer 360° view. The CSM reads the project (progress, designs, payments, quality, documents) but can't change it. */
export function CustomerPage() {
  const { journeyId = '' } = useParams()
  const { user } = useAuth()
  const { state, users, run } = useData()
  const [detail, setDetail] = useState<CustomerDetail | null>(null)
  const [missing, setMissing] = useState(false)
  const load = useCallback(() => supportService.getCustomer(journeyId).then(setDetail).catch(() => setMissing(true)), [journeyId])
  useEffect(() => { void load() }, [load, state])
  const [interaction, setInteraction] = useState({ channel: 'Phone Call', direction: 'Outgoing' as 'Incoming' | 'Outgoing', summary: '', ticket: '', at: '' })
  const [followUp, setFollowUp] = useState({ type: 'Customer follow-up', contact: '', action: '', dueAt: '', ticket: '', remarks: '' })
  const [reassign, setReassign] = useState({ csmId: '', reason: '' })
  if (missing) return <EmptyState title="Customer not found" description="Only onboarded customers are supported here." action={<Link className="btn btn-secondary" to="/customers">Back to customers</Link>}/>
  if (!detail || !user) return null
  const project = detail.project
  const open = detail.tickets.filter(t => t.status !== 'Closed').length
  const csm = users.find(u => u.id === detail.csmId)
  const facts: [string, string][] = [
    ['Customer name', detail.name], ['Customer ID', detail.customerCode], ['Project ID', detail.projectId], ['Registered mobile', detail.mobile],
    ['Registered email', detail.email], ['Project location', detail.location], ['Onboarding date', formatDate(detail.onboardedAt, false)],
    ['Current project stage', detail.stage], ['Overall completion', `${detail.progress}%`], ['Assigned Architect', detail.architect || '—'],
    ['Assigned Project Manager', detail.projectManager || '—'], ['Contractor', detail.contractor || '—'], ['Assigned CSM executive', csm?.name ?? '—'],
    ['Tickets (total / open / closed)', `${detail.tickets.length} / ${open} / ${detail.tickets.length - open}`],
  ]
  return <>
    <Link to="/customers" className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800"><ArrowLeft size={14}/> My Customers</Link>
    <Card className="mb-5 overflow-hidden">
      <div className="bg-[#173d2f] p-5 text-white sm:p-6">
        <div className="flex flex-wrap items-center gap-2"><Badge tone="teal">{detail.customerCode}</Badge><Badge tone="teal">{detail.projectId}</Badge><Badge tone={project?.closed ? 'slate' : 'green'}>{project?.closed ? 'Closed' : 'Active'}</Badge>{!detail.welcomeCallAt && <Badge tone="amber">Welcome call due</Badge>}</div>
        <h1 className="mt-3 text-2xl font-bold">{detail.name}</h1>
        <p className="mt-1 text-sm text-slate-200">{detail.location} · {detail.mobile} · {detail.email}</p>
        {project && <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
          {[['Current stage', project.currentStage], ['Completion', `${project.progress}%`], ['Project Manager', project.contact?.role === 'Project Manager' ? project.contact.name : 'Not yet allocated'], ['Expected handover', project.expectedCompletion ? formatDate(project.expectedCompletion, false) : 'To be scheduled'], ['Payments', `${project.payments.paidPercent}% paid`], ['Next payment', project.payments.nextMilestone ? `${project.payments.nextMilestone.percent}% · ${project.payments.nextMilestone.status}` : 'Fully paid']].map(([label, value]) => <div key={label}><dt className="text-[10px] uppercase tracking-wide text-slate-300">{label}</dt><dd className="mt-0.5 font-semibold">{value}</dd></div>)}
        </dl>}
      </div>
      <div className="flex flex-wrap gap-2 p-4">
        <Link className="btn btn-primary btn-sm" to={`/tickets/new?customer=${detail.journeyId}`}><Plus size={14}/> Create Ticket for Customer</Link>
        <ActionDialog label="Record interaction" icon={<MessageSquarePlus size={14}/>} title="Record an interaction" description="Calls, WhatsApp, email and visits are recorded manually in Phase 1."
          onSubmit={() => run(() => supportService.addInteraction(detail.journeyId, { ...interaction, at: fromLocalInput(interaction.at) }, user), 'Interaction recorded')}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Channel" required><select value={interaction.channel} onChange={e => setInteraction({ ...interaction, channel: e.target.value })}>{CATALOG.channels.map(c => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Direction" required><select value={interaction.direction} onChange={e => setInteraction({ ...interaction, direction: e.target.value as 'Incoming' | 'Outgoing' })}><option>Outgoing</option><option>Incoming</option></select></Field>
            <Field label="When" hint="Leave blank for now"><input type="datetime-local" value={interaction.at} onChange={e => setInteraction({ ...interaction, at: e.target.value })}/></Field>
            <Field label="Linked ticket"><select value={interaction.ticket} onChange={e => setInteraction({ ...interaction, ticket: e.target.value })}><option value="">None</option>{detail.tickets.map(t => <option key={t.number} value={t.number}>{t.number} {t.subject}</option>)}</select></Field>
          </div>
          <Field label="What was discussed" required><textarea value={interaction.summary} onChange={e => setInteraction({ ...interaction, summary: e.target.value })}/></Field>
        </ActionDialog>
        <ActionDialog label="Add follow-up" icon={<Plus size={14}/>} title="Plan a follow-up" onSubmit={() => run(() => supportService.addFollowUp(detail.journeyId, { ...followUp, dueAt: fromLocalInput(followUp.dueAt) }, user), 'Follow-up planned')}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Type" required><select value={followUp.type} onChange={e => setFollowUp({ ...followUp, type: e.target.value })}>{CATALOG.followUpTypes.map(t => <option key={t}>{t}</option>)}</select></Field>
            <Field label="Contact" hint="The customer, or the department"><input value={followUp.contact} placeholder={detail.name} onChange={e => setFollowUp({ ...followUp, contact: e.target.value })}/></Field>
            <Field label="Due" required><input type="datetime-local" value={followUp.dueAt} onChange={e => setFollowUp({ ...followUp, dueAt: e.target.value })}/></Field>
            <Field label="Linked ticket"><select value={followUp.ticket} onChange={e => setFollowUp({ ...followUp, ticket: e.target.value })}><option value="">None</option>{detail.tickets.map(t => <option key={t.number} value={t.number}>{t.number}</option>)}</select></Field>
          </div>
          <Field label="Action" required><input value={followUp.action} onChange={e => setFollowUp({ ...followUp, action: e.target.value })} placeholder="e.g. Confirm architectural design approval"/></Field>
          <Field label="Remarks"><textarea value={followUp.remarks} onChange={e => setFollowUp({ ...followUp, remarks: e.target.value })}/></Field>
        </ActionDialog>
        {canManage(user.role) && <ActionDialog label="Change CSM" icon={<UserCog size={14}/>} title="Change the CSM executive" onSubmit={() => run(() => supportService.reassignCustomer(detail.journeyId, reassign.csmId, reassign.reason, user), 'CSM changed')}>
          <Field label="CSM executive" required><select value={reassign.csmId} onChange={e => setReassign({ ...reassign, csmId: e.target.value })}><option value="">Choose…</option>{users.map(u => <option key={u.id} value={u.id}>{u.name} · {u.title}</option>)}</select></Field>
          <Field label="Reason" required><input value={reassign.reason} onChange={e => setReassign({ ...reassign, reason: e.target.value })}/></Field>
        </ActionDialog>}
      </div>
    </Card>
    <div className="grid gap-5 xl:grid-cols-[1.1fr_.9fr]">
      <Card><div className="section-title"><div><h2>Customer profile</h2><p>Linked to the KENNIX CRM</p></div></div>
        <dl className="grid gap-x-6 gap-y-3 p-5 sm:grid-cols-2">{facts.map(([label, value]) => <div key={label}><dt className="text-[11px] text-slate-500">{label}</dt><dd className="text-sm font-semibold text-slate-800">{value}</dd></div>)}</dl>
      </Card>
      <Card><div className="section-title"><div><h2>Recent customer interactions</h2><p>{detail.interactions.length} recorded</p></div></div>
        <div className="max-h-96 overflow-auto p-5"><div className="timeline">{detail.interactions.slice(0, 12).map(item => <div key={item.id} className="timeline-item"><p className="text-xs font-bold text-slate-800">{formatDate(item.at)} · {item.channel} ({item.direction.toLowerCase()})</p><p className="mt-0.5 text-xs text-slate-600">{item.summary}</p><p className="text-[10px] text-slate-400">{item.by}{item.ticket ? ` · ${item.ticket}` : ''}</p></div>)}</div>
          {detail.interactions.length === 0 && <p className="text-sm text-slate-500">No interactions yet.</p>}</div>
      </Card>
    </div>
    <Card className="mt-5"><div className="section-title"><div><h2>Tickets</h2><p>Every request this customer raised</p></div></div>
      {detail.tickets.length === 0 ? <p className="p-5 text-sm text-slate-500">No tickets yet.</p> : detail.tickets.map(t => <Link key={t.number} to={`/tickets/${t.number}`} className="metric-row hover:bg-slate-50"><div><strong className="block text-xs text-slate-900">{t.number} — {t.subject}</strong><span className="text-[11px] text-slate-500">{formatDate(t.createdAt, false)} · {t.department}</span></div><StatusBadge status={t.status}/></Link>)}
    </Card>
    <Card className="mt-5"><div className="section-title"><div><h2>Follow-ups</h2></div></div>
      {detail.followUps.length === 0 ? <p className="p-5 text-sm text-slate-500">No follow-ups.</p> : detail.followUps.map(f => <div key={f.id} className="metric-row"><div><strong className="block text-xs text-slate-900">{formatDate(f.dueAt)} · {f.contact}</strong><span className="text-[11px] text-slate-500">{f.action}{f.outcome ? ` · ${f.outcome}` : ''}</span></div><Badge tone={f.status === 'Done' ? 'green' : 'amber'}>{f.status}</Badge></div>)}
    </Card>
    <h2 className="mb-3 mt-8 text-sm font-bold text-slate-900">Project (read-only)</h2>
    {project ? <ProjectPanels project={project}/> : <p className="text-sm text-slate-500">No project information yet.</p>}
  </>
}
