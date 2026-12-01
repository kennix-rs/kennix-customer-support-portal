import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, PageHeader } from '../components/ui'
import { useData } from '../contexts/DataContext'
import { reports } from '../lib/rules'
import { downloadCsv, now } from '../lib/utils'

/** §18: Reports & MIS, with the recommended CSM KPIs. */
export function ReportsPage() {
  const { state, users } = useData()
  if (!state) return null
  const r = reports(state, now(), users)
  const performance: [string, string][] = [
    ['Total tickets received (this month)', String(r.received)], ['Resolved tickets (this month)', String(r.resolved)], ['Resolution rate', `${r.resolutionRate}%`],
    ['SLA adherence', `${r.slaAdherence}%`], ['Customer satisfaction', `${r.satisfaction}%`], ['Average resolution time', `${r.averageResolutionDays} days`],
  ]
  const kpis: [string, string][] = [
    ['Open ticket count', String(r.open)], ['Average first response time', `${r.firstResponseHours} h`], ['Average ticket ageing (open)', `${r.averageAgeing} days`],
    ['Escalation rate', `${r.escalationRate}%`], ['Reopened ticket rate', `${r.reopenedRate}%`], ['Follow-up adherence', `${r.followUpAdherence}%`],
  ]
  const exportAll = () => downloadCsv('csm-mis.csv', [['Measure', 'Value'], ...performance, ...kpis, [], ['Department', 'Tickets'], ...r.departments.map(d => [d.group, d.count]), [], ['Month', 'Received', 'Resolved'], ...r.months.map(m => [m.month, m.received, m.resolved]), [], ['Executive', 'Tickets', 'Open'], ...r.executives.map(e => [e.name, e.total, e.open])])
  const table = (rows: [string, string][]) => <table className="mini-table"><tbody>{rows.map(([label, value]) => <tr key={label}><td>{label}</td><td className="text-right font-bold">{value}</td></tr>)}</tbody></table>
  return <>
    <PageHeader eyebrow="Reports & MIS" title="Customer support performance" description="Daily, weekly and monthly monitoring. Figures come from the tickets, follow-ups and feedback recorded here." actions={<button className="btn btn-secondary" onClick={exportAll}>Export to Excel</button>}/>
    <div className="grid gap-5 xl:grid-cols-2">
      <Card><div className="section-title"><div><h2>Monthly performance</h2></div></div>{table(performance)}</Card>
      <Card><div className="section-title"><div><h2>Recommended CSM KPIs</h2></div></div>{table(kpis)}</Card>
      <Card><div className="section-title"><div><h2>Received and resolved</h2><p>Last five months</p></div></div>
        <div className="h-64 p-4"><ResponsiveContainer><BarChart data={r.months}><CartesianGrid stroke="#e8edf2" vertical={false}/><XAxis dataKey="month" fontSize={11}/><YAxis allowDecimals={false} fontSize={11}/><Tooltip/><Legend/><Bar dataKey="received" name="Received" fill="#2f8a5f" radius={[4, 4, 0, 0]}/><Bar dataKey="resolved" name="Resolved" fill="#c48a1b" radius={[4, 4, 0, 0]}/></BarChart></ResponsiveContainer></div>
      </Card>
      <Card><div className="section-title"><div><h2>Department-wise tickets</h2></div></div>{table(r.departments.map(d => [d.group, String(d.count)]))}
        <div className="section-title border-t"><div><h2>Executive-wise ticket volume</h2></div></div>{table(r.executives.map(e => [e.name, `${e.total} (${e.open} open)`]))}</Card>
    </div>
  </>
}
