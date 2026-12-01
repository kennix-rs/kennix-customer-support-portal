import { Search } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge, Card, PageHeader } from '../components/ui'
import { useData } from '../contexts/DataContext'
import { CATALOG } from '../lib/catalog'
import { downloadCsv, formatDate } from '../lib/utils'

/** §15: every recorded interaction (manual in Phase 1; portal requests and replies are recorded automatically). */
export function CommunicationsPage() {
  const { state } = useData()
  const [search, setSearch] = useState('')
  const [channel, setChannel] = useState('')
  if (!state) return null
  const rows = state.interactions.filter(i => (!channel || i.channel === channel) && (!search || [i.customerName, i.summary, i.ticket, i.by].some(v => v.toLowerCase().includes(search.toLowerCase())))).sort((a, b) => b.at.localeCompare(a.at))
  return <>
    <PageHeader eyebrow="Communication History" title="Customer interactions" description="Record a call, WhatsApp, email or visit from the customer’s 360° view."
      actions={<button className="btn btn-secondary" onClick={() => downloadCsv('communication-history.csv', [['Date', 'Customer', 'Channel', 'Direction', 'Interaction', 'Ticket', 'By'], ...rows.map(i => [formatDate(i.at), i.customerName, i.channel, i.direction, i.summary, i.ticket, i.by])])}>Export to Excel</button>}/>
    <Card>
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row"><label className="global-search max-w-md"><Search size={16}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Customer, ticket, text" aria-label="Search interactions"/></label>
        <select className="input sm:w-48" aria-label="Channel" value={channel} onChange={e => setChannel(e.target.value)}><option value="">All channels</option>{CATALOG.channels.map(c => <option key={c}>{c}</option>)}</select></div>
      {rows.map(i => <div key={i.id} className="metric-row items-start">
        <div className="w-40 shrink-0"><Badge tone={i.direction === 'Incoming' ? 'blue' : 'teal'}>{i.channel}</Badge><p className="mt-1 text-[10px] text-slate-500">{formatDate(i.at)} · {i.direction}</p></div>
        <div><p className="text-xs text-slate-800">{i.summary}</p><p className="mt-0.5 text-[10px] text-slate-500"><Link className="font-semibold text-teal-700" to={`/customers/${i.journeyId}`}>{i.customerName}</Link>{i.ticket && <> · <Link className="font-semibold text-teal-700" to={`/tickets/${i.ticket}`}>{i.ticket}</Link></>} · {i.by}</p></div>
      </div>)}
      {rows.length === 0 && <p className="p-5 text-sm text-slate-500">No interactions.</p>}
    </Card>
  </>
}
