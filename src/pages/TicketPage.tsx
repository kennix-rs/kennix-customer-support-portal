import * as Tabs from '@radix-ui/react-tabs'
import { AlertTriangle, ArrowLeft, CheckCircle2, ClipboardList, Lock, MessageCircle, Paperclip, RotateCcw, Send, Star, Tag, UserCog, Users } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ActionDialog } from '../components/ActionDialog'
import { EscalationBadge, PriorityBadge, SlaBar, StatusBadge } from '../components/support'
import { Card, EmptyState, Field } from '../components/ui'
import { useAuth } from '../contexts/AuthContext'
import { useData } from '../contexts/DataContext'
import { CATALOG, categoryOf } from '../lib/catalog'
import { canAct, CUSTOMER_STEP } from '../lib/rules'
import { canManage, formatDate, fromLocalInput } from '../lib/utils'
import { supportService } from '../services/supportService'
import type { Priority, TicketStatus } from '../types'

const DEPARTMENTS = [...new Set(CATALOG.categories.map(c => c.department).filter(d => d !== 'Respective department'))]

/** §9: the individual ticket, with its department action history, customer updates and every action. */
export function TicketPage() {
  const { number = '' } = useParams()
  const { user } = useAuth()
  const { state, users, run } = useData()
  const [form, setForm] = useState<Record<string, string>>({})
  const ticket = state?.tickets.find(t => t.number === number)
  if (!state || !user) return null
  if (!ticket) return <EmptyState title="Ticket not found" description="Check the ticket number." action={<Link className="btn btn-secondary" to="/tickets">All Requests</Link>}/>
  const value = (key: string, fallback = '') => form[key] ?? fallback
  const set = (key: string) => (event: { target: { value: string } }) => setForm(current => ({ ...current, [key]: event.target.value }))
  const reset = () => setForm({})
  const act = async (work: () => Promise<unknown>, message: string) => { const ok = await run(work, message); if (ok) reset(); return ok }
  const owner = users.find(u => u.id === ticket.csmOwnerId)
  const allowed = canAct(user, ticket)
  const status = ticket.status
  const closed = status === 'Closed'
  const actions = ticket.events.filter(e => e.kind === 'action')
  const internal = ticket.events.filter(e => e.kind === 'internal')
  const customerSide = ticket.events.filter(e => e.kind === 'customer' || e.kind === 'from_customer')
  const latestUpdate = [...ticket.events].reverse().find(e => e.kind === 'customer')
  const facts: [string, string][] = [
    ['Customer', ticket.customerName], ['Project ID', ticket.projectId], ['Priority', ticket.priority], ['Source', ticket.source],
    ['Request type', ticket.requestType], ['Category', `${ticket.category}${ticket.subcategory ? ` · ${ticket.subcategory}` : ''}`],
    ['Assigned department', ticket.department], ['Department owner', ticket.departmentOwner || '—'], ['CSM owner', owner?.name ?? '—'],
    ['Created', formatDate(ticket.createdAt)], ['Created by', ticket.createdBy], ['Target resolution', formatDate(ticket.targetDate, false)],
    ['First response due', formatDate(ticket.firstResponseDue)], ['Resolution SLA due', formatDate(ticket.resolutionDue)], ['Ageing', `${ticket.ageingDays} days`],
  ]
  const textArea = (key: string, label: string, placeholder = '') => <Field label={label} required><textarea value={value(key)} onChange={set(key)} placeholder={placeholder}/></Field>
  return <>
    <Link to="/tickets" className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800"><ArrowLeft size={14}/> All Requests</Link>
    <Card className="mb-5 overflow-hidden">
      <div className="bg-[#173d2f] p-5 text-white sm:p-6">
        <div className="flex flex-wrap items-center gap-2"><StatusBadge status={status}/><PriorityBadge priority={ticket.priority}/><EscalationBadge level={ticket.escalationLevel}/>{ticket.overdue && <span className="badge badge-red">Overdue</span>}{ticket.reopenCount > 0 && <span className="badge badge-orange">Reopened ×{ticket.reopenCount}</span>}</div>
        <h1 className="mt-3 text-xl font-bold sm:text-2xl">{ticket.number} | {ticket.subject}</h1>
        <p className="mt-1 text-sm text-slate-200"><Link className="underline" to={`/customers/${ticket.journeyId}`}>{ticket.customerName}</Link> · {ticket.projectId} · {ticket.department}</p>
        <div className="mt-4 grid gap-4 rounded-xl bg-white p-4 text-slate-800 sm:grid-cols-2">
          <div><p className="text-[11px] font-bold uppercase text-slate-500">First response</p><SlaBar sla={ticket.responseSla}/></div>
          <div><p className="text-[11px] font-bold uppercase text-slate-500">Resolution</p><SlaBar sla={ticket.sla}/></div>
        </div>
      </div>
      {!allowed && <p className="flex items-center gap-2 bg-amber-50 px-5 py-3 text-xs text-amber-800"><Lock size={14}/> This ticket belongs to {owner?.name}. You can read it; they or the Team Leader act on it.</p>}
      {allowed && <div className="flex flex-wrap gap-2 p-4">
        {['New', 'Reopened', 'Assigned', 'On Hold'].includes(status) && <ActionDialog variant="primary" label={status === 'Assigned' ? 'Change department' : 'Assign to department'} icon={<Users size={14}/>} title="Assign to the responsible department" description="The department resolves; you keep ownership until closure." onSubmit={() => act(() => supportService.assign(ticket.number, value('department', ticket.department), value('owner'), value('note'), user), 'Assigned')}>
          <Field label="Department"><select value={value('department', ticket.department)} onChange={set('department')}>{[...new Set([ticket.department, ...DEPARTMENTS])].map(d => <option key={d}>{d}</option>)}</select></Field>
          <Field label="Department owner" hint="The person handling it, e.g. the project manager"><input value={value('owner')} onChange={set('owner')}/></Field>
          <Field label="Note"><input value={value('note')} onChange={set('note')}/></Field>
        </ActionDialog>}
        {!closed && !['New', 'Resolved', 'Awaiting Confirmation'].includes(status) && <ActionDialog label="Update status" icon={<Tag size={14}/>} title="Update the status" onSubmit={() => act(() => supportService.setStatus(ticket.number, value('status', 'In Progress') as TicketStatus, value('note'), user), 'Status updated')}>
          <Field label="Status"><select value={value('status', 'In Progress')} onChange={set('status')}>{['In Progress', 'Awaiting Customer', 'On Hold'].map(s => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Note" hint="Needed for Awaiting Customer (it is sent to the customer) and On Hold"><textarea value={value('note')} onChange={set('note')}/></Field>
        </ActionDialog>}
        <ActionDialog label="Add Internal Note" icon={<ClipboardList size={14}/>} title="Internal note" description="Department discussions, investigation, coordination. Never shown to the customer." onSubmit={() => act(() => supportService.addNote(ticket.number, value('note'), user), 'Note added')}>{textArea('note', 'Note')}</ActionDialog>
        {!closed && <ActionDialog label="Department action" icon={<ClipboardList size={14}/>} title="Record the department’s action" description="Goes in the department action history." onSubmit={() => act(() => supportService.departmentAction(ticket.number, value('text'), user), 'Action recorded')}>{textArea('text', 'Action', 'e.g. Site inspection scheduled for Thursday')}</ActionDialog>}
        <ActionDialog label="Update Customer" icon={<Send size={14}/>} title="Customer-facing update" description="Simple, verified words with the action taken and the expected timeline." onSubmit={() => act(() => supportService.updateCustomer(ticket.number, value('text'), value('channel', 'Customer Portal'), user), 'Customer updated')}>
          {textArea('text', 'Update for the customer')}
          <Field label="Shared through"><select value={value('channel', 'Customer Portal')} onChange={set('channel')}>{CATALOG.channels.filter(c => c !== 'Welcome Call').map(c => <option key={c}>{c}</option>)}</select></Field>
        </ActionDialog>
        {!closed && <ActionDialog label="Follow Up" icon={<MessageCircle size={14}/>} title="Plan a follow-up" onSubmit={() => act(() => supportService.addFollowUp(ticket.journeyId, { type: value('type', 'Department follow-up'), contact: value('contact', ticket.department), action: value('action'), dueAt: fromLocalInput(value('dueAt')), ticket: ticket.number, remarks: '' }, user), 'Follow-up planned')}>
          <Field label="Type"><select value={value('type', 'Department follow-up')} onChange={set('type')}>{CATALOG.followUpTypes.map(t => <option key={t}>{t}</option>)}</select></Field>
          <Field label="Contact"><input value={value('contact', ticket.department)} onChange={set('contact')}/></Field>
          <Field label="Action" required><input value={value('action')} onChange={set('action')}/></Field>
          <Field label="Due" required><input type="datetime-local" value={value('dueAt')} onChange={set('dueAt')}/></Field>
        </ActionDialog>}
        {!closed && ticket.escalationLevel < 4 && <ActionDialog variant="danger" label="Escalate Ticket" icon={<AlertTriangle size={14}/>} title="Escalate" description="Critical safety, legal or major financial concerns go straight to the right senior authority." onSubmit={() => act(() => supportService.escalate(ticket.number, Number(value('level', String(ticket.escalationLevel + 1))), value('reason'), user), 'Escalated')}>
          <Field label="Level"><select value={value('level', String(ticket.escalationLevel + 1))} onChange={set('level')}>{CATALOG.escalationLevels.slice(ticket.escalationLevel + 1).map((l, i) => <option key={l.level} value={ticket.escalationLevel + 1 + i}>{l.level} – {l.who}: {l.when}</option>)}</select></Field>
          {textArea('reason', 'Reason')}
        </ActionDialog>}
        {!closed && !['New', 'Resolved', 'Awaiting Confirmation'].includes(status) && <ActionDialog variant="primary" label="Record Resolution" icon={<CheckCircle2 size={14}/>} title="Record the department’s resolution" onSubmit={() => act(() => supportService.recordResolution(ticket.number, value('resolution'), user), 'Resolution recorded')}>{textArea('resolution', 'Resolution')}</ActionDialog>}
        {status === 'Resolved' && <ActionDialog variant="primary" label="Communicate resolution" icon={<Send size={14}/>} title="Tell the customer and ask them to confirm" onSubmit={() => act(() => supportService.communicate(ticket.number, value('message', ticket.resolution), user), 'Resolution communicated')}>{<Field label="Message for the customer" required><textarea value={value('message', ticket.resolution)} onChange={set('message')}/></Field>}</ActionDialog>}
        {status === 'Awaiting Confirmation' && <ActionDialog variant="primary" label="Close Ticket" icon={<CheckCircle2 size={14}/>} title="Close the ticket" description={`Close when the customer confirms, or by the closure policy (${CATALOG.closureAfterDays} days without a reply).`} onSubmit={() => act(() => supportService.close(ticket.number, value('reason', 'confirmed') as 'confirmed' | 'policy', value('note'), user), 'Ticket closed')}>
          <Field label="How"><select value={value('reason', 'confirmed')} onChange={set('reason')}><option value="confirmed">The customer confirmed</option><option value="policy">Closure policy (no reply)</option></select></Field>
          <Field label="Note"><input value={value('note')} onChange={set('note')} placeholder="e.g. Confirmed on the call"/></Field>
        </ActionDialog>}
        {['Resolved', 'Awaiting Confirmation', 'Closed'].includes(status) && <ActionDialog label="Reopen" icon={<RotateCcw size={14}/>} title="Reopen the ticket" description="The resolution is not satisfactory: reassess or escalate." onSubmit={() => act(() => supportService.reopen(ticket.number, value('reason'), user), 'Reopened')}>{textArea('reason', 'Why')}</ActionDialog>}
        {['Awaiting Confirmation', 'Closed'].includes(status) && !(closed && ticket.feedback) && <ActionDialog label="Record feedback" icon={<Star size={14}/>} title="Customer satisfaction" description="If the customer says No, the ticket is reopened for review instead of closing." onSubmit={() => act(() => supportService.feedback(ticket.number, Number(value('rating', '4')), value('resolved', 'yes') === 'yes', value('comment'), user), 'Feedback recorded')}>
          <Field label="Rating"><select value={value('rating', '4')} onChange={set('rating')}>{CATALOG.ratings.map((r, i) => <option key={r} value={i + 1}>{i + 1} · {r}</option>)}</select></Field>
          <Field label="Has the concern been resolved satisfactorily?"><select value={value('resolved', 'yes')} onChange={set('resolved')}><option value="yes">Yes</option><option value="no">No</option></select></Field>
          <Field label="Additional feedback"><textarea value={value('comment')} onChange={set('comment')}/></Field>
        </ActionDialog>}
        {!closed && <ActionDialog label="Reclassify" icon={<Tag size={14}/>} title="Correct the classification" description="Changing the category re-routes the ticket; changing the priority re-times its SLA." onSubmit={() => act(() => supportService.reclassify(ticket.number, { requestType: value('requestType', ticket.requestType), category: value('category', ticket.category), subcategory: value('subcategory', ticket.subcategory), priority: value('priority', ticket.priority) as Priority }, user), 'Reclassified')}>
          <Field label="Request type"><select value={value('requestType', ticket.requestType)} onChange={set('requestType')}>{CATALOG.requestTypes.map(t => <option key={t.name}>{t.name}</option>)}</select></Field>
          <Field label="Category"><select value={value('category', ticket.category)} onChange={event => setForm(current => ({ ...current, category: event.target.value, subcategory: categoryOf(event.target.value)?.subcategories[0] ?? '' }))}>{CATALOG.categories.map(c => <option key={c.name}>{c.name}</option>)}</select></Field>
          <Field label="Subcategory"><select value={value('subcategory', ticket.subcategory)} onChange={set('subcategory')}>{(categoryOf(value('category', ticket.category))?.subcategories ?? []).map(s => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Priority"><select value={value('priority', ticket.priority)} onChange={set('priority')}>{CATALOG.priorities.map(p => <option key={p}>{p}</option>)}</select></Field>
        </ActionDialog>}
        {canManage(user.role) && <ActionDialog label="Reassign" icon={<UserCog size={14}/>} title="Change the CSM owner" onSubmit={() => act(() => supportService.reassignTicket(ticket.number, value('ownerId'), value('reason'), user), 'Reassigned')}>
          <Field label="CSM owner" required><select value={value('ownerId')} onChange={set('ownerId')}><option value="">Choose…</option>{users.map(u => <option key={u.id} value={u.id}>{u.name} · {u.title}</option>)}</select></Field>
          <Field label="Reason" required><input value={value('reason')} onChange={set('reason')}/></Field>
        </ActionDialog>}
      </div>}
    </Card>
    <div className="grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
      <div className="space-y-5">
        <Card><div className="section-title"><div><h2>Ticket details</h2></div></div>
          <dl className="grid gap-x-6 gap-y-3 p-5 sm:grid-cols-2 xl:grid-cols-3">{facts.map(([label, text]) => <div key={label}><dt className="text-[11px] text-slate-500">{label}</dt><dd className="text-sm font-semibold text-slate-800">{text}</dd></div>)}</dl>
          <div className="border-t border-slate-100 p-5"><p className="text-[11px] font-bold uppercase text-slate-500">Customer requirement / complaint</p><p className="mt-1 text-sm text-slate-800">{ticket.description}</p>
            {ticket.attachments.length > 0 && <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600"><Paperclip size={13}/>{ticket.attachments.length} attachments: {ticket.attachments.join(', ')}</p>}
            {ticket.resolution && <p className="mt-3 rounded-lg bg-green-50 p-3 text-xs text-green-800"><strong>Resolution:</strong> {ticket.resolution}</p>}
            {ticket.feedback && <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-700"><strong>Feedback:</strong> {'★'.repeat(ticket.feedback.rating)}{'☆'.repeat(5 - ticket.feedback.rating)} {ticket.feedback.label} · resolved: {ticket.feedback.resolved ? 'Yes' : 'No'}{ticket.feedback.comment ? ` · “${ticket.feedback.comment}”` : ''}</p>}
          </div>
        </Card>
        <Card><div className="section-title"><div><h2>Department action history</h2></div></div>
          <div className="p-5"><div className="timeline">{actions.map((e, i) => <div key={i} className="timeline-item"><p className="text-xs font-bold text-slate-800">{formatDate(e.at)}</p><p className="mt-0.5 text-xs text-slate-600">{e.text}</p><p className="text-[10px] text-slate-400">{e.actor}</p></div>)}</div></div>
        </Card>
      </div>
      <div className="space-y-5">
        <Card><div className="section-title"><div><h2>Latest customer update</h2><p>What the customer sees in their account</p></div></div>
          <div className="p-5"><p className="text-sm text-slate-800">{latestUpdate?.text ?? '—'}</p><p className="mt-1 text-[10px] text-slate-400">{latestUpdate ? formatDate(latestUpdate.at) : ''}</p>
            <div className="mt-4 space-y-1.5">{CATALOG.customerSteps.map((step, i) => <div key={step} className={`track-step ${i <= CUSTOMER_STEP[status] ? 'done' : ''}`}><span className={`text-xs font-bold ${i <= CUSTOMER_STEP[status] ? 'text-teal-700' : 'text-slate-400'}`}>{i + 1}</span><span className="text-xs">{step}</span></div>)}</div>
          </div>
        </Card>
        <Card>
          <Tabs.Root defaultValue="internal">
            <Tabs.List className="tabs-list px-3"><Tabs.Trigger value="internal" className="tab-trigger">Internal notes ({internal.length})</Tabs.Trigger><Tabs.Trigger value="customer" className="tab-trigger">Customer updates ({customerSide.length})</Tabs.Trigger></Tabs.List>
            <Tabs.Content value="internal" className="p-5">{internal.length === 0 ? <p className="text-sm text-slate-500">No internal notes.</p> : internal.map((e, i) => <div key={i} className="mb-3 rounded-lg bg-amber-50/60 p-3"><p className="text-xs text-slate-800">{e.text}</p><p className="mt-1 text-[10px] text-slate-500">{e.actor} · {formatDate(e.at)}</p></div>)}</Tabs.Content>
            <Tabs.Content value="customer" className="p-5">{customerSide.map((e, i) => <div key={i} className={`mb-3 rounded-lg p-3 ${e.kind === 'from_customer' ? 'bg-blue-50' : 'bg-teal-50/60'}`}><p className="text-xs text-slate-800">{e.text}</p><p className="mt-1 text-[10px] text-slate-500">{e.kind === 'from_customer' ? 'From the customer' : 'To the customer'} · {e.actor} · {formatDate(e.at)}</p></div>)}</Tabs.Content>
          </Tabs.Root>
        </Card>
      </div>
    </div>
  </>
}
