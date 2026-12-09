import { Download, Paperclip } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useData } from '../contexts/DataContext'
import { cn, downloadCsv, formatDate } from '../lib/utils'
import type { MilestoneRow, ProjectView, SlaState, Ticket, TicketStatus } from '../types'
import { FileLinks } from './files'
import { Badge, EmptyState, Progress } from './ui'

const STATUS_TONE: Record<TicketStatus, string> = {
  New: 'blue', Assigned: 'violet', 'In Progress': 'teal', 'Awaiting Customer': 'amber', 'On Hold': 'slate',
  Resolved: 'green', 'Awaiting Confirmation': 'green', Closed: 'slate', Reopened: 'red',
}
export function StatusBadge({ status }: { status: TicketStatus }) { return <Badge tone={STATUS_TONE[status]}>{status}</Badge> }

const PRIORITY_TONE: Record<string, string> = { Critical: 'red', High: 'orange', Medium: 'amber', Low: 'slate' }
export function PriorityBadge({ priority }: { priority: string }) { return <Badge tone={PRIORITY_TONE[priority] ?? 'slate'}>{priority}</Badge> }

export function SlaBar({ sla, compact = false }: { sla: SlaState; compact?: boolean }) {
  const tone = sla.label === 'SLA breached' ? 'bg-red-500' : sla.label === 'Approaching deadline' ? 'bg-amber-500' : 'bg-teal-500'
  return <div className={compact ? 'w-28' : ''}>
    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={cn('h-full rounded-full', tone)} style={{ width: `${Math.max(4, sla.percent)}%` }}/></div>
    <p className={cn('mt-1 text-[10px] font-semibold', sla.label === 'SLA breached' ? 'text-red-600' : sla.label === 'Approaching deadline' ? 'text-amber-700' : 'text-slate-500')}>{sla.label} · {sla.percent}%</p>
  </div>
}

export function EscalationBadge({ level }: { level: number }) { return level > 0 ? <Badge tone="red">Level {level}</Badge> : null }

/** §7: the mandatory ticket listing columns, with Excel export. */
export function TicketsTable({ tickets, exportName }: { tickets: Ticket[]; exportName?: string }) {
  const { users } = useData()
  const name = (id: string) => users.find(user => user.id === id)?.name ?? '—'
  if (!tickets.length) return <EmptyState title="No tickets here" description="Nothing matches these filters."/>
  const exportRows = () => downloadCsv(`${exportName ?? 'tickets'}.csv`, [
    ['Ticket ID', 'Customer Name', 'Project ID', 'Created Date', 'Category', 'Subject', 'Priority', 'Assigned Department', 'Assigned To', 'CSM Owner', 'Due Date', 'Ageing (days)', 'Status', 'Escalation', 'SLA'],
    ...tickets.map(t => [t.number, t.customerName, t.projectId, formatDate(t.createdAt), t.category, t.subject, t.priority, t.department, t.departmentOwner, name(t.csmOwnerId), formatDate(t.resolutionDue), t.ageingDays, t.status, t.escalationLevel ? `Level ${t.escalationLevel}` : '', t.sla.label]),
  ])
  return <div>
    <div className="flex justify-end border-b border-slate-100 p-3"><button className="btn btn-secondary btn-sm" onClick={exportRows}><Download size={14}/> Export to Excel</button></div>
    <div className="table-wrap"><table className="data-table" style={{ minWidth: 1200 }}>
      <thead><tr><th>Ticket ID</th><th>Customer / Project</th><th>Created</th><th>Category</th><th>Subject</th><th>Priority</th><th>Department</th><th>Assigned to</th><th>CSM owner</th><th>Due</th><th>Ageing</th><th>Status</th><th>SLA</th><th>Action</th></tr></thead>
      <tbody>{tickets.map(t => <tr key={t.number} className={t.overdue ? 'bg-red-50/40' : ''}>
        <td><Link to={`/tickets/${t.number}`}>{t.number}</Link>{t.attachments.length > 0 && <Paperclip size={11} className="ml-1 inline text-slate-400"/>}</td>
        <td><strong className="block text-slate-800">{t.customerName}</strong><span className="text-[10px] text-slate-500">{t.projectId}</span></td>
        <td>{formatDate(t.createdAt, false)}</td>
        <td>{t.category}<span className="block text-[10px] text-slate-500">{t.subcategory}</span></td>
        <td className="max-w-56"><span className="line-clamp-2">{t.subject}</span></td>
        <td><PriorityBadge priority={t.priority}/></td>
        <td>{t.department}</td>
        <td>{t.departmentOwner || '—'}</td>
        <td>{name(t.csmOwnerId)}</td>
        <td className={t.overdue ? 'font-semibold text-red-600' : ''}>{formatDate(t.resolutionDue, false)}{t.overdue && <span className="block text-[10px]">Overdue</span>}</td>
        <td>{t.ageingDays} d</td>
        <td><div className="flex flex-wrap items-center gap-1"><StatusBadge status={t.status}/><EscalationBadge level={t.escalationLevel}/></div></td>
        <td><SlaBar sla={t.sla} compact/></td>
        <td><Link className="btn btn-secondary btn-sm" to={`/tickets/${t.number}`}>Open</Link></td>
      </tr>)}</tbody>
    </table></div>
  </div>
}

const STATUS_CLASS: Record<string, string> = {
  Completed: 'green', Verified: 'green', Approved: 'green', Available: 'green', Paid: 'green', 'Technical design completed': 'green',
  'In progress': 'teal', 'Under Inspection': 'amber', Due: 'amber', 'Awaiting your approval': 'amber',
  'Rectification in Progress': 'red', Overdue: 'red', Upcoming: 'slate', 'Not yet available': 'slate',
}
export function StatusPill({ status }: { status: string }) { return <Badge tone={STATUS_CLASS[status] ?? 'blue'}>{status}</Badge> }

/** The CSM's read-only view of the project (§4: progress, designs, payments, quality and approved documents). */
export function ProjectPanels({ project }: { project: ProjectView }) {
  const money = project.payments
  return <div className="grid gap-5 xl:grid-cols-2">
    <section className="card"><div className="section-title"><div><h2>Construction progress</h2><p>{project.progress}% overall · {project.currentStage}</p></div></div>
      <div className="px-5 py-3"><Progress value={project.progress}/></div>
      <table className="mini-table"><tbody>{project.stages.map(stage => <tr key={stage.name}><td>{stage.name}</td><td className="text-right"><StatusPill status={stage.status}/></td></tr>)}</tbody></table>
    </section>
    <section className="card"><div className="section-title"><div><h2>Payments</h2><p>Read-only: Finance collects and confirms them. Amounts are with Finance; refer payment questions there.</p></div></div>
      <dl className="grid grid-cols-2 gap-3 px-5 pt-5 text-xs">
        <div><dt className="text-slate-500">Paid so far</dt><dd className="font-bold">{money.paidPercent}% of the contract</dd></div>
        <div><dt className="text-slate-500">Next payment</dt><dd className="font-bold">{money.nextMilestone ? <>{money.nextMilestone.name} · {money.nextMilestone.status}{paymentDate(money.nextMilestone)}</> : 'None: fully paid'}</dd></div>
      </dl>
      <table className="mini-table mt-3"><tbody>{money.schedule.map(row => <tr key={row.key}>
        <td>{row.name}<span className="block text-[10px] text-slate-500">{row.status === 'Paid' ? `Paid ${formatDate(row.paidAt, false)}` : row.trigger}{row.status !== 'Paid' ? paymentDate(row) : ''}</span></td>
        <td className="text-right"><StatusPill status={row.status}/>{row.reminder && <span className="block text-[10px] text-amber-700">Reminders going out</span>}</td>
      </tr>)}</tbody></table>
    </section>
    <section className="card"><div className="section-title"><div><h2>Quality</h2><p>{project.quality.summary.inspections} inspections · {project.quality.summary.cleared} cleared · {project.quality.summary.underReview} under review</p></div></div>
      <table className="mini-table"><tbody>{project.quality.categories.map(item => <tr key={item.name}><td>{item.name}</td><td className="text-right"><StatusPill status={item.status}/></td></tr>)}</tbody></table>
    </section>
    <section className="card"><div className="section-title"><div><h2>Designs &amp; approved documents</h2><p>{project.designs.pendingApprovals.length} approvals waiting for the customer</p></div></div>
      <table className="mini-table"><tbody>
        {project.designs.items.map(item => <tr key={item.name}><td>{item.name}<FileLinks files={item.files} className="mt-0.5 text-[11px]"/></td><td className="text-right"><StatusPill status={item.status}/></td></tr>)}
        {project.documents.map(doc => <tr key={doc.name}><td>{doc.name}<FileLinks files={doc.files} className="mt-0.5 text-[11px]"/></td><td className="text-right"><StatusPill status={doc.status}/></td></tr>)}
      </tbody></table>
    </section>
  </div>
}

/** A payment's date for the CSM: the due date Finance set, or the planned date of an upcoming milestone. */
function paymentDate(row: MilestoneRow) {
  if (row.dueOn) return ` · ${row.status === 'Overdue' ? 'was due' : 'due'} ${formatDate(row.dueOn, false)}`
  if (row.tentativeOn) return ` · around ${formatDate(row.tentativeOn, false)}`
  return ''
}
