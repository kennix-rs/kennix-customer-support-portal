import { ArrowLeft } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Button, Card, Field, PageHeader } from '../components/ui'
import { useAuth } from '../contexts/AuthContext'
import { useData } from '../contexts/DataContext'
import { CATALOG, categoryOf } from '../lib/catalog'
import { dueDates } from '../lib/sla'
import { formatDate, now } from '../lib/utils'
import { supportService } from '../services/supportService'
import type { Priority, TicketInput } from '../types'

/** §6: Create New Ticket. Portal requests become tickets on their own; this is for calls, WhatsApp, email and visits. */
export function NewTicketPage() {
  const { user } = useAuth()
  const { state, run } = useData()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [journeyId, setJourneyId] = useState(params.get('customer') ?? '')
  const [form, setForm] = useState<TicketInput>({ source: 'Phone Call', requestType: 'Complaint', category: '', subcategory: '', subject: '', description: '', priority: 'Medium', targetDate: '', attachments: [] })
  if (!state || !user) return null
  const customer = state.customers.find(c => c.journeyId === journeyId)
  const category = categoryOf(form.category)
  const sla = form.priority ? CATALOG.sla[form.priority as Priority] : null
  const due = form.priority ? dueDates(form.priority as Priority, now()) : null
  const set = <K extends keyof TicketInput>(key: K, value: TicketInput[K]) => setForm(current => ({ ...current, [key]: value }))
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    let created = ''
    const ok = await run(async () => {
      if (!customer) throw new Error('Choose the customer / project')
      created = (await supportService.createTicket(customer.journeyId, form, user)).number
    }, 'Ticket created and acknowledged')
    if (ok) navigate(`/tickets/${created}`)
  }
  return <>
    <Link to="/tickets" className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800"><ArrowLeft size={14}/> All Requests</Link>
    <PageHeader eyebrow="Create New Ticket" title="Register a customer request" description="Manual tickets for telephone, WhatsApp, email and direct visits. Customer portal requests generate tickets automatically."/>
    <form onSubmit={submit} className="grid gap-5 xl:grid-cols-[1.4fr_.8fr]">
      <Card className="space-y-4 p-5">
        <Field label="Customer / Project ID" required><select value={journeyId} onChange={e => setJourneyId(e.target.value)}><option value="">Choose an onboarded customer…</option>{state.customers.map(c => <option key={c.journeyId} value={c.journeyId}>{c.projectId} – {c.name}</option>)}</select></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Source of request"><select value={form.source} onChange={e => set('source', e.target.value)}>{CATALOG.sources.map(s => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Request type" hint={CATALOG.requestTypes.find(t => t.name === form.requestType)?.example}><select value={form.requestType} onChange={e => set('requestType', e.target.value)}>{CATALOG.requestTypes.map(t => <option key={t.name}>{t.name}</option>)}</select></Field>
          <Field label="Category"><select value={form.category} onChange={e => setForm({ ...form, category: e.target.value, subcategory: categoryOf(e.target.value)?.subcategories[0] ?? '' })}><option value="">Choose…</option>{CATALOG.categories.map(c => <option key={c.name}>{c.name}</option>)}</select></Field>
          <Field label="Subcategory"><select value={form.subcategory} onChange={e => set('subcategory', e.target.value)} disabled={!category}>{(category?.subcategories ?? []).map(s => <option key={s}>{s}</option>)}</select></Field>
        </div>
        <Field label="Subject" required><input value={form.subject} onChange={e => set('subject', e.target.value)} placeholder="Enter a short description"/></Field>
        <Field label="Customer requirement / complaint" required><textarea value={form.description} onChange={e => set('description', e.target.value)} placeholder="Record the concern in detail"/></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Priority"><select value={form.priority} onChange={e => set('priority', e.target.value as Priority)}>{CATALOG.priorities.map(p => <option key={p}>{p}</option>)}</select></Field>
          <Field label="Target resolution date" hint="Defaults to the SLA date"><input type="date" value={form.targetDate} onChange={e => set('targetDate', e.target.value)}/></Field>
        </div>
        <Field label="Attachments" hint="Photographs, videos, documents, emails. The preview keeps the file names."><input type="file" multiple onChange={e => set('attachments', Array.from(e.target.files ?? []).map(file => file.name))}/></Field>
        <Button>Create ticket</Button>
      </Card>
      <Card className="h-fit p-5"><h2 className="text-sm font-bold text-slate-900">System-generated information</h2>
        <dl className="mt-3 space-y-3 text-xs">
          {[['Ticket ID', 'Next number (KEN-TKT-…)'], ['Ticket creation date', formatDate(now().toISOString())], ['Customer details', customer ? `${customer.name} · ${customer.mobile}` : 'Fetched when you choose the customer'], ['Project stage', customer?.stage ?? '—'], ['Created by', user.name], ['Assigned department', category ? `${category.department} – auto assigned` : 'Based on category'], ['First response due', due ? `${formatDate(due.response.toISOString())} (${sla?.response})` : '—'], ['SLA due date', due ? `${formatDate(due.resolution.toISOString())} (${sla?.resolution})` : '—'], ['Ticket status', 'New']].map(([label, value]) => <div key={label}><dt className="text-slate-500">{label}</dt><dd className="font-semibold text-slate-800">{value}</dd></div>)}
        </dl>
        {form.priority === 'Critical' && <p className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">Critical safety concerns need immediate contractor and technical team notification. Escalate straight to the right senior authority.</p>}
      </Card>
    </form>
  </>
}
