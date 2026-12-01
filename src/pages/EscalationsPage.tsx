import { TicketsTable } from '../components/support'
import { Card, PageHeader } from '../components/ui'
import { useData } from '../contexts/DataContext'
import { CATALOG } from '../lib/catalog'
import { needsAttention } from '../lib/rules'

/** §13: overdue, critical and unresolved complaints, and the escalation matrix. */
export function EscalationsPage() {
  const { state } = useData()
  if (!state) return null
  const tickets = state.tickets.filter(needsAttention).sort((a, b) => b.escalationLevel - a.escalationLevel || b.sla.percent - a.sla.percent)
  return <>
    <PageHeader eyebrow="Escalations" title="Overdue, critical and escalated requests" description="Escalation and overdue status are tracked separately from the ticket status."/>
    <Card className="mb-5"><div className="section-title"><div><h2>Escalation levels</h2><p>Critical safety, legal or major financial concerns go straight to the appropriate senior authority.</p></div></div>
      <div className="grid gap-2 p-4 md:grid-cols-5">{CATALOG.escalationLevels.map((level, i) => <div key={level.level} className="rounded-lg border border-slate-200 p-3"><p className="text-xs font-bold text-teal-700">{level.level}</p><p className="mt-1 text-xs font-semibold text-slate-800">{level.who}</p><p className="mt-1 text-[11px] text-slate-500">{level.when}</p><p className="mt-2 text-lg font-bold text-slate-900">{state.tickets.filter(t => t.status !== 'Closed' && t.escalationLevel === i).length}</p></div>)}</div>
    </Card>
    <Card><TicketsTable tickets={tickets} exportName="escalations"/></Card>
  </>
}
