/**
 * Customer Support rules shared by the preview service (which enforces them) and the screens (which
 * explain them): SLA and ageing, what counts as overdue or escalated, the dashboard summary, the
 * notifications (document §20) and the Reports & MIS figures (§18).
 */
import { CATALOG, categoryOf } from './catalog'
import { slaState } from './sla'
import { canManage, today } from './utils'
import type { CustomerRow, FollowUp, SupportState, Ticket, TicketStatus, User } from '../types'

export const FINISHED: TicketStatus[] = ['Resolved', 'Awaiting Confirmation', 'Closed']

/** SLA, response SLA, ageing and overdue, worked out at `at` (the backend does the same). */
export function withDerived(ticket: Ticket, at: Date): Ticket {
  const finished = FINISHED.includes(ticket.status) ? ticket.resolvedAt : null
  const end = ticket.closedAt ? new Date(ticket.closedAt) : at
  return {
    ...ticket,
    sla: slaState(ticket.createdAt, ticket.resolutionDue, finished, at),
    responseSla: slaState(ticket.createdAt, ticket.firstResponseDue, ticket.firstResponseAt, at),
    ageingDays: Math.max(0, Math.floor((end.getTime() - new Date(ticket.createdAt).getTime()) / 86_400_000)),
    overdue: !finished && ticket.status !== 'Closed' && at > new Date(ticket.resolutionDue),
  }
}

export const isOpen = (ticket: Ticket) => ticket.status !== 'Closed'
export const isEscalated = (ticket: Ticket) => isOpen(ticket) && ticket.escalationLevel > 0

/** Escalations page: escalated, overdue, critical or SLA-breached open tickets. */
export function needsAttention(ticket: Ticket) {
  return isOpen(ticket) && !FINISHED.includes(ticket.status) && (ticket.escalationLevel > 0 || ticket.overdue || ticket.priority === 'Critical' || ticket.sla.label === 'SLA breached')
}

/** Executives act on their own tickets; the Team Leader and the Manager on all of them. */
export function canAct(user: User, ticket: Ticket) {
  return canManage(user.role) || ticket.csmOwnerId === user.id
}

export function visibleCustomers(customers: CustomerRow[], user: User) {
  return canManage(user.role) ? customers : customers.filter(customer => customer.csmId === user.id)
}

export function visibleFollowUps(followUps: FollowUp[], user: User) {
  return canManage(user.role) ? followUps : followUps.filter(item => item.ownerId === user.id)
}

export function departmentGroup(department: string) {
  return CATALOG.categories.find(item => item.department === department)?.group ?? 'Other Departments'
}

export function groupOf(ticket: Ticket) {
  return categoryOf(ticket.category)?.group ?? departmentGroup(ticket.department)
}

const monthOf = (iso: string) => iso.slice(0, 7)

/** §1: the dashboard summary. */
export function dashboard(state: SupportState, at: Date) {
  const open = state.tickets.filter(isOpen)
  const month = today(at).slice(0, 7)
  return {
    activeCustomers: state.customers.length,
    openTickets: open.length,
    newRequests: open.filter(t => t.status === 'New').length,
    inProgress: open.filter(t => t.status === 'In Progress' || t.status === 'Assigned' || t.status === 'Reopened').length,
    awaitingCustomer: open.filter(t => t.status === 'Awaiting Customer').length,
    overdue: open.filter(t => t.overdue).length,
    escalated: open.filter(t => t.escalationLevel > 0).length,
    resolvedThisMonth: state.tickets.filter(t => t.resolvedAt && monthOf(t.resolvedAt) === month).length,
    byDepartment: CATALOG.departmentGroups.map(group => ({ group, count: open.filter(t => groupOf(t) === group).length })),
    priority: open.filter(needsAttention).sort((a, b) => b.escalationLevel - a.escalationLevel || Number(b.overdue) - Number(a.overdue)),
  }
}

export function followUpBuckets(followUps: FollowUp[], at: Date) {
  const day = today(at)
  const open = followUps.filter(item => item.status === 'Open')
  return {
    overdue: open.filter(item => new Date(item.dueAt) < at),
    dueToday: open.filter(item => today(new Date(item.dueAt)) === day && new Date(item.dueAt) >= at),
    upcoming: open.filter(item => today(new Date(item.dueAt)) > day),
  }
}

export interface Notice { id: string; text: string; link: string; tone: 'red' | 'amber' | 'teal' | 'blue'; at: string }

/** §20: what the signed-in user should look at now. */
export function notifications(state: SupportState, user: User, at: Date): Notice[] {
  const mine = (ticket: Ticket) => ticket.csmOwnerId === user.id || canManage(user.role)
  const notices: Notice[] = []
  for (const ticket of state.tickets.filter(isOpen)) {
    const link = `/tickets/${ticket.number}`
    const last = ticket.events.at(-1)
    if (ticket.status === 'New' && mine(ticket)) notices.push({ id: `${ticket.number}-new`, text: `New ${ticket.source === 'Portal' ? 'customer request' : 'ticket'}: ${ticket.number} ${ticket.subject}`, link, tone: 'blue', at: ticket.createdAt })
    if (ticket.sla.label === 'SLA breached' && !FINISHED.includes(ticket.status) && (ticket.csmOwnerId === user.id || canManage(user.role))) notices.push({ id: `${ticket.number}-breach`, text: `SLA breached: ${ticket.number} ${ticket.subject}`, link, tone: 'red', at: ticket.resolutionDue })
    else if (ticket.sla.label === 'Approaching deadline' && ticket.csmOwnerId === user.id) notices.push({ id: `${ticket.number}-near`, text: `SLA approaching: ${ticket.number} ${ticket.subject}`, link, tone: 'amber', at: ticket.resolutionDue })
    if (last?.kind === 'from_customer' && mine(ticket)) notices.push({ id: `${ticket.number}-reply`, text: `Customer responded on ${ticket.number}`, link, tone: 'teal', at: last.at })
    if (ticket.status === 'Resolved' && mine(ticket)) notices.push({ id: `${ticket.number}-resolved`, text: `Resolution completed: tell the customer (${ticket.number})`, link, tone: 'teal', at: ticket.resolvedAt ?? '' })
    if (ticket.status === 'Reopened' && mine(ticket)) notices.push({ id: `${ticket.number}-reopened`, text: `Ticket reopened: ${ticket.number} ${ticket.subject}`, link, tone: 'red', at: ticket.createdAt })
  }
  for (const item of state.followUps.filter(f => f.status === 'Open' && f.ownerId === user.id && new Date(f.dueAt) <= new Date(at.getTime() + 2 * 3600_000))) {
    notices.push({ id: `${item.id}-due`, text: `Follow-up due: ${item.contact}, ${item.action}`, link: '/follow-ups', tone: 'amber', at: item.dueAt })
  }
  if (user.role === 'manager') {
    for (const ticket of state.tickets.filter(t => t.feedback && at.getTime() - new Date(t.feedback.at).getTime() < 7 * 86_400_000)) {
      notices.push({ id: `${ticket.number}-feedback`, text: `Feedback received on ${ticket.number}: ${ticket.feedback!.label}`, link: `/tickets/${ticket.number}`, tone: 'blue', at: ticket.feedback!.at })
    }
  }
  return notices.sort((a, b) => b.at.localeCompare(a.at))
}

/** §18: monthly performance, departments, the last five months and the recommended KPIs. */
export function reports(state: SupportState, at: Date, users: User[]) {
  const month = today(at).slice(0, 7)
  const received = state.tickets.filter(t => monthOf(t.createdAt) === month)
  const resolved = state.tickets.filter(t => t.resolvedAt && monthOf(t.resolvedAt) === month)
  const finished = state.tickets.filter(t => t.resolvedAt)
  const withinSla = finished.filter(t => new Date(t.resolvedAt!) <= new Date(t.resolutionDue))
  const rated = state.tickets.filter(t => t.feedback)
  const satisfied = rated.filter(t => t.feedback!.rating >= 4)
  const responded = state.tickets.filter(t => t.firstResponseAt)
  const average = (values: number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0)
  const months = Array.from({ length: 5 }, (_, i) => {
    const date = new Date(at)
    date.setUTCDate(1)
    date.setUTCMonth(date.getUTCMonth() - (4 - i))
    const key = date.toISOString().slice(0, 7)
    return {
      month: new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit' }).format(date),
      received: state.tickets.filter(t => monthOf(t.createdAt) === key).length,
      resolved: state.tickets.filter(t => t.resolvedAt && monthOf(t.resolvedAt) === key).length,
    }
  })
  const followUps = state.followUps.filter(f => f.status === 'Done')
  const onTime = followUps.filter(f => f.doneAt && f.doneAt <= new Date(new Date(f.dueAt).getTime() + 3600_000).toISOString())
  return {
    received: received.length,
    resolved: resolved.length,
    resolutionRate: received.length ? Math.round((resolved.length / received.length) * 100) : 0,
    slaAdherence: finished.length ? Math.round((withinSla.length / finished.length) * 100) : 0,
    satisfaction: rated.length ? Math.round((satisfied.length / rated.length) * 100) : 0,
    averageResolutionDays: Math.round(average(finished.map(t => (new Date(t.resolvedAt!).getTime() - new Date(t.createdAt).getTime()) / 86_400_000)) * 10) / 10,
    firstResponseHours: Math.round(average(responded.map(t => (new Date(t.firstResponseAt!).getTime() - new Date(t.createdAt).getTime()) / 3_600_000)) * 10) / 10,
    open: state.tickets.filter(isOpen).length,
    escalationRate: state.tickets.length ? Math.round((state.tickets.filter(t => t.escalationLevel > 0).length / state.tickets.length) * 100) : 0,
    reopenedRate: state.tickets.length ? Math.round((state.tickets.filter(t => t.reopenCount > 0).length / state.tickets.length) * 100) : 0,
    followUpAdherence: followUps.length ? Math.round((onTime.length / followUps.length) * 100) : 100,
    averageAgeing: Math.round(average(state.tickets.filter(isOpen).map(t => t.ageingDays)) * 10) / 10,
    departments: CATALOG.departmentGroups.map(group => ({ group, count: state.tickets.filter(t => groupOf(t) === group).length })),
    months,
    executives: users.filter(u => u.role === 'executive').map(u => ({ name: u.name, total: state.tickets.filter(t => t.csmOwnerId === u.id).length, open: state.tickets.filter(t => t.csmOwnerId === u.id && isOpen(t)).length })),
  }
}

/** §16: the customer's view of a ticket step (Request received → Customer confirmation). */
export const CUSTOMER_STEP: Record<TicketStatus, number> = {
  New: 0, Assigned: 1, 'In Progress': 2, 'Awaiting Customer': 2, 'On Hold': 2, Reopened: 2, Resolved: 3, 'Awaiting Confirmation': 3, Closed: 4,
}
