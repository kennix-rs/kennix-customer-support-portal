/**
 * LocalSupportService keeps the Customer Support preview's data in localStorage and enforces the same
 * rules, with the same messages, as the backend (`kennix/support/services.py`). Screens only talk to the
 * `supportService` exported below: the API-backed version replaces it when VITE_DATA_MODE=api.
 */
import demo from '../data/demo.json'
import { CATALOG, categoryOf } from '../lib/catalog'
import { withDerived } from '../lib/rules'
import { dueDates } from '../lib/sla'
import { canManage, makeId, now, today } from '../lib/utils'
import type {
  CustomerDetail, CustomerRow, FollowUp, Interaction, Priority, ProjectView, SupportState, Ticket, TicketInput, TicketStatus, User,
} from '../types'
import { ApiSupportService } from './apiSupportService'
import { SupportError } from './errors'

export { SupportError }
export const STORAGE_KEY = 'kennix.customer-support.state.v1'
export const PASSWORD = 'Preview@123'
export const previewUsers = demo.users as User[]
const PROJECTS = demo.projects as unknown as Record<string, ProjectView>

interface Stored extends SupportState { counter: number }

export interface FollowUpInput { type: string; contact: string; action: string; dueAt: string; ticket: string; remarks: string }
export interface InteractionInput { channel: string; direction: 'Incoming' | 'Outgoing'; summary: string; ticket: string; at: string }
export interface ClassInput { requestType: string; category: string; subcategory: string; priority: Priority }

const SUPPORT = 'KENNIX Customer Support'
const MOVABLE: TicketStatus[] = ['In Progress', 'Awaiting Customer', 'On Hold']

function initial(): Stored {
  const tickets = structuredClone(demo.tickets) as unknown as Ticket[]
  return {
    customers: structuredClone(demo.customers) as CustomerRow[],
    tickets,
    followUps: structuredClone(demo.followUps) as FollowUp[],
    interactions: structuredClone(demo.interactions) as Interaction[],
    counter: Math.max(...tickets.map(t => Number(t.number.split('-').at(-1)))),
  }
}

const text = (value: string, length: number, message: string) => {
  if ((value ?? '').trim().length < length) throw new SupportError(message)
  return value.trim()
}

export class LocalSupportService {
  private read(): Stored {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) return JSON.parse(saved) as Stored
    } catch {
      // Unreadable saved data: start again from the demo data.
    }
    const state = initial()
    this.write(state)
    return state
  }

  private write(state: Stored) { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)) }

  private change<T>(work: (state: Stored) => T): T {
    const state = this.read()
    const result = work(state)
    this.refreshCounts(state)
    this.write(state)
    return result
  }

  private refreshCounts(state: Stored) {
    for (const customer of state.customers) {
      const mine = state.tickets.filter(t => t.journeyId === customer.journeyId)
      customer.totalTickets = mine.length
      customer.openTickets = mine.filter(t => t.status !== 'Closed').length
    }
  }

  private requireStaff(actor: User) {
    if (!previewUsers.some(user => user.id === actor.id)) throw new SupportError('Only the Customer Support team can change this')
  }

  private ticket(state: Stored, number: string, actor: User, act = true) {
    this.requireStaff(actor)
    const ticket = state.tickets.find(item => item.number === number)
    if (!ticket) throw new SupportError('Ticket not found')
    if (act && !canManage(actor.role) && ticket.csmOwnerId !== actor.id) {
      const owner = previewUsers.find(user => user.id === ticket.csmOwnerId)?.name ?? 'someone else'
      throw new SupportError(`This ticket belongs to ${owner}; ask them or your Team Leader`)
    }
    return ticket
  }

  private customer(state: Stored, journeyId: string, actor: User) {
    this.requireStaff(actor)
    const customer = state.customers.find(item => item.journeyId === journeyId)
    if (!customer) throw new SupportError('Only onboarded customers are supported here')
    return customer
  }

  private event(ticket: Ticket, kind: Ticket['events'][number]['kind'], message: string, actor: string) {
    ticket.events.push({ kind, text: message, actor, at: now().toISOString() })
  }

  private open(ticket: Ticket) {
    if (ticket.status === 'Closed') throw new SupportError(`${ticket.number} is closed; reopen it first`)
  }

  private responded(ticket: Ticket) {
    ticket.firstResponseAt ??= now().toISOString()
  }

  // --- Session --------------------------------------------------------------------------------

  /** The preview keeps file names only; the live site opens them (CRM corrections, item 10). */
  async fileLink(_fileId: string): Promise<string> {
    throw new SupportError('The preview keeps file names only; files open on the live site')
  }

  async getState(): Promise<SupportState> {
    const state = this.read()
    const at = now()
    return structuredClone({ customers: state.customers, tickets: state.tickets.map(t => withDerived(t, at)), followUps: state.followUps, interactions: state.interactions })
  }

  async listUsers(): Promise<User[]> { return structuredClone(previewUsers) }

  async login(email: string, password: string): Promise<User | null> {
    const user = previewUsers.find(item => item.email === email.trim().toLowerCase())
    return user && password === PASSWORD ? structuredClone(user) : null
  }

  async logout() {}

  reset() { localStorage.removeItem(STORAGE_KEY) }

  /** The Customer 360° view: profile, read-only project information, tickets, interactions and follow-ups. */
  async getCustomer(journeyId: string): Promise<CustomerDetail> {
    const state = this.read()
    const customer = state.customers.find(item => item.journeyId === journeyId)
    if (!customer) throw new SupportError('Customer not found')
    const at = now()
    return structuredClone({
      ...customer,
      project: PROJECTS[journeyId] ?? null,
      tickets: state.tickets.filter(t => t.journeyId === journeyId).map(t => withDerived(t, at)),
      interactions: state.interactions.filter(i => i.journeyId === journeyId),
      followUps: state.followUps.filter(f => f.journeyId === journeyId),
    })
  }

  // --- Tickets --------------------------------------------------------------------------------

  /** §6: a manual ticket for a call, WhatsApp, email or a visit. */
  async createTicket(journeyId: string, input: TicketInput, actor: User): Promise<Ticket> {
    return this.change(state => {
      const customer = this.customer(state, journeyId, actor)
      const missing: string[] = []
      if (input.subject.trim().length < 3) missing.push('Subject')
      if (input.description.trim().length < 5) missing.push('Customer requirement / complaint')
      if (!CATALOG.sources.includes(input.source)) missing.push('Source of request')
      if (missing.length) throw new SupportError('The ticket needs a few more details', missing)
      if (input.targetDate && input.targetDate < today()) throw new SupportError('The target resolution date can’t be in the past')
      const ticket = this.newTicket(state, customer, input, actor.name, customer.csmId)
      return withDerived(ticket, now())
    })
  }

  private newTicket(state: Stored, customer: CustomerRow, input: TicketInput, createdBy: string, ownerId: string) {
    const missing: string[] = []
    if (!CATALOG.requestTypes.some(item => item.name === input.requestType)) missing.push('Request type')
    const category = categoryOf(input.category)
    if (!category) missing.push('Category')
    if (!CATALOG.priorities.includes(input.priority as Priority)) missing.push('Priority')
    if (missing.length || !category) throw new SupportError('Choose the request type, category and priority', missing)
    const opened = now()
    const due = dueDates(input.priority as Priority, opened)
    state.counter += 1
    const ticket: Ticket = {
      number: `KEN-TKT-${state.counter}`, journeyId: customer.journeyId, customerName: customer.name, projectId: customer.projectId,
      createdAt: opened.toISOString(), source: input.source, requestType: input.requestType, category: input.category, subcategory: input.subcategory.trim(),
      subject: input.subject.trim(), description: input.description.trim(), priority: input.priority as Priority, department: category.department,
      departmentOwner: '', csmOwnerId: ownerId, status: 'New', escalationLevel: 0, targetDate: input.targetDate || today(due.resolution),
      firstResponseDue: due.response.toISOString(), resolutionDue: due.resolution.toISOString(), firstResponseAt: null, resolvedAt: null, closedAt: null,
      resolution: '', attachments: input.attachments.filter(name => name.trim()), feedback: null, reopenCount: 0, createdBy,
      ageingDays: 0, overdue: false, sla: { label: 'Within SLA', percent: 0 }, responseSla: { label: 'Within SLA', percent: 0 }, events: [],
    }
    this.event(ticket, 'action', `Ticket registered (${input.source}); routed to ${ticket.department}.`, createdBy)
    this.event(ticket, 'customer', `We have received your request (${ticket.number}). Our team is reviewing it and will keep you updated.`, SUPPORT)
    state.tickets.unshift(ticket)
    return ticket
  }

  async assign(number: string, department: string, owner: string, note: string, actor: User) {
    this.change(state => {
      const ticket = this.ticket(state, number, actor)
      this.open(ticket)
      if (!['New', 'Reopened', 'Assigned', 'On Hold'].includes(ticket.status)) throw new SupportError(`${ticket.number} is ${ticket.status}; it is already with a department`)
      ticket.department = department.trim() || ticket.department
      ticket.departmentOwner = owner.trim()
      ticket.status = 'Assigned'
      this.responded(ticket)
      const who = ticket.departmentOwner ? ` (${ticket.departmentOwner})` : ''
      this.event(ticket, 'action', `Assigned to ${ticket.department}${who}.${note.trim() ? ` ${note.trim()}` : ''}`, actor.name)
      this.event(ticket, 'customer', `Your request has been assigned to our ${ticket.department} team.`, actor.name)
    })
  }

  async setStatus(number: string, status: TicketStatus, note: string, actor: User) {
    this.change(state => {
      const ticket = this.ticket(state, number, actor)
      this.open(ticket)
      if (!MOVABLE.includes(status)) throw new SupportError('Choose In Progress, Awaiting Customer or On Hold')
      if (ticket.status === 'New') throw new SupportError('Assign the ticket to a department first')
      if (ticket.status === 'Resolved' || ticket.status === 'Awaiting Confirmation') throw new SupportError('The ticket is resolved; reopen it if the work continues')
      if ((status === 'Awaiting Customer' || status === 'On Hold') && note.trim().length < 5) {
        throw new SupportError(status === 'Awaiting Customer' ? 'Say what the customer needs to provide' : 'Say what the ticket is waiting for')
      }
      if (status === ticket.status) throw new SupportError(`${ticket.number} is already ${status}`)
      ticket.status = status
      this.responded(ticket)
      this.event(ticket, 'action', `${status}.${note.trim() ? ` ${note.trim()}` : ''}`, actor.name)
      if (status === 'Awaiting Customer') this.event(ticket, 'customer', note.trim(), actor.name)
    })
  }

  /** An internal note: never shown to the customer. */
  async addNote(number: string, note: string, actor: User) {
    this.change(state => this.event(this.ticket(state, number, actor), 'internal', text(note, 3, 'Write the note first'), actor.name))
  }

  async departmentAction(number: string, note: string, actor: User) {
    this.change(state => {
      const ticket = this.ticket(state, number, actor)
      this.open(ticket)
      this.event(ticket, 'action', text(note, 5, 'Describe the department’s action'), actor.name)
    })
  }

  /** A verified, customer-facing update. */
  async updateCustomer(number: string, message: string, channel: string, actor: User) {
    this.change(state => {
      const ticket = this.ticket(state, number, actor)
      const body = text(message, 10, 'Write the update for the customer')
      if (!CATALOG.channels.includes(channel)) throw new SupportError('Choose how the update was shared')
      this.responded(ticket)
      this.event(ticket, 'customer', body, actor.name)
      state.interactions.unshift({ id: makeId('INT'), journeyId: ticket.journeyId, customerName: ticket.customerName, ticket: ticket.number, channel, direction: 'Outgoing', summary: `Update on ${ticket.number}: ${body}`, at: now().toISOString(), by: actor.name })
    })
  }

  async escalate(number: string, level: number, reason: string, actor: User) {
    this.change(state => {
      const ticket = this.ticket(state, number, actor)
      this.open(ticket)
      if (!(level >= 1 && level <= 4)) throw new SupportError('Choose an escalation level from 1 to 4')
      if (level <= ticket.escalationLevel) throw new SupportError(`${ticket.number} is already at Level ${ticket.escalationLevel}`)
      const why = text(reason, 5, 'Say why it is escalated')
      ticket.escalationLevel = level
      const { level: name, who } = CATALOG.escalationLevels[level]
      this.event(ticket, 'action', `Escalated to ${name} (${who}): ${why}`, actor.name)
      this.event(ticket, 'customer', 'We have escalated your request to our senior team so that it is resolved quickly.', actor.name)
    })
  }

  async recordResolution(number: string, resolution: string, actor: User) {
    this.change(state => {
      const ticket = this.ticket(state, number, actor)
      this.open(ticket)
      if (['New', 'Resolved', 'Awaiting Confirmation'].includes(ticket.status)) throw new SupportError(ticket.status === 'New' ? 'Assign the ticket to a department first' : `${ticket.number} is already resolved`)
      ticket.resolution = text(resolution, 10, 'Describe the resolution')
      ticket.status = 'Resolved'
      ticket.resolvedAt = now().toISOString()
      this.event(ticket, 'action', `Resolved by ${ticket.department}: ${ticket.resolution}`, actor.name)
    })
  }

  async communicate(number: string, message: string, actor: User) {
    this.change(state => {
      const ticket = this.ticket(state, number, actor)
      if (ticket.status !== 'Resolved') throw new SupportError('Record the department’s resolution first')
      const body = text(message, 10, 'Write the resolution for the customer')
      ticket.status = 'Awaiting Confirmation'
      this.responded(ticket)
      this.event(ticket, 'customer', body, actor.name)
      this.event(ticket, 'action', 'Resolution communicated; waiting for the customer’s confirmation.', actor.name)
    })
  }

  async close(number: string, reason: 'confirmed' | 'policy', note: string, actor: User) {
    this.change(state => {
      const ticket = this.ticket(state, number, actor)
      if (ticket.status !== 'Awaiting Confirmation') throw new SupportError('Close the ticket once the resolution is communicated to the customer')
      let message: string
      if (reason === 'policy') {
        const sent = [...ticket.events].reverse().find(e => e.kind === 'action' && e.text.startsWith('Resolution communicated'))
        if (!sent || now().getTime() - new Date(sent.at).getTime() < CATALOG.closureAfterDays * 86_400_000) {
          throw new SupportError(`The closure policy applies ${CATALOG.closureAfterDays} days after the resolution is communicated without a reply`)
        }
        message = `Closed by the closure policy: no reply in ${CATALOG.closureAfterDays} days.`
      } else {
        message = `Closed: the customer confirmed the resolution.${note.trim() ? ` ${note.trim()}` : ''}`
      }
      ticket.status = 'Closed'
      ticket.closedAt = now().toISOString()
      this.event(ticket, 'action', message, actor.name)
      this.event(ticket, 'customer', 'Your request is closed. Thank you for confirming.', actor.name)
    })
  }

  async reopen(number: string, reason: string, actor: User) {
    this.change(state => {
      const ticket = this.ticket(state, number, actor)
      if (!['Awaiting Confirmation', 'Closed', 'Resolved'].includes(ticket.status)) throw new SupportError('Only a resolved or closed ticket can be reopened')
      this.reopenTicket(ticket, text(reason, 5, 'Say why it is reopened'), actor.name)
    })
  }

  private reopenTicket(ticket: Ticket, reason: string, actor: string) {
    ticket.status = 'Reopened'
    ticket.reopenCount += 1
    ticket.closedAt = null
    this.event(ticket, 'action', `Reopened: ${reason}`, actor)
    this.event(ticket, 'customer', 'We have reopened your request and will review it again.', actor)
  }

  async reassignTicket(number: string, ownerId: string, reason: string, actor: User) {
    this.change(state => {
      if (!canManage(actor.role)) throw new SupportError('Only the Team Leader or the Manager can reassign')
      const ticket = this.ticket(state, number, actor)
      const owner = previewUsers.find(user => user.id === ownerId)
      if (!owner) throw new SupportError('Choose someone in the Customer Support team')
      if (owner.id === ticket.csmOwnerId) throw new SupportError('Already with that person')
      const why = text(reason, 3, 'Give a reason')
      const previous = previewUsers.find(user => user.id === ticket.csmOwnerId)?.name ?? ticket.csmOwnerId
      ticket.csmOwnerId = owner.id
      this.event(ticket, 'action', `CSM owner ${previous} → ${owner.name}: ${why}`, actor.name)
    })
  }

  async reclassify(number: string, input: ClassInput, actor: User) {
    this.change(state => {
      const ticket = this.ticket(state, number, actor)
      this.open(ticket)
      const category = categoryOf(input.category)
      if (!category || !CATALOG.requestTypes.some(t => t.name === input.requestType) || !CATALOG.priorities.includes(input.priority)) {
        throw new SupportError('Choose the request type, category and priority')
      }
      const changes: string[] = []
      if (input.priority !== ticket.priority) {
        changes.push(`priority ${ticket.priority} → ${input.priority}`)
        const due = dueDates(input.priority, new Date(ticket.createdAt))
        ticket.firstResponseDue = due.response.toISOString()
        ticket.resolutionDue = due.resolution.toISOString()
        ticket.priority = input.priority
      }
      if (input.category !== ticket.category) {
        changes.push(`category ${ticket.category} → ${input.category}`)
        ticket.department = category.department
      }
      ticket.requestType = input.requestType
      ticket.category = input.category
      ticket.subcategory = input.subcategory.trim()
      this.event(ticket, 'action', `Reclassified: ${changes.join(', ') || 'details updated'}.`, actor.name)
    })
  }

  /** §17: the rating the customer gave (on a call); "No" reopens the ticket for review. */
  async feedback(number: string, rating: number, resolved: boolean, comment: string, actor: User) {
    this.change(state => {
      const ticket = this.ticket(state, number, actor)
      if (!['Resolved', 'Awaiting Confirmation', 'Closed'].includes(ticket.status)) throw new SupportError('Feedback comes once the request is resolved')
      if (ticket.feedback && ticket.status === 'Closed') throw new SupportError('Feedback is already recorded')
      if (!(rating >= 1 && rating <= 5)) throw new SupportError('Choose a rating from 1 to 5')
      const who = `${ticket.customerName} (via ${actor.name})`
      ticket.feedback = { rating, label: CATALOG.ratings[rating - 1], resolved, comment: comment.trim(), at: now().toISOString() }
      this.event(ticket, 'from_customer', `Feedback: ${CATALOG.ratings[rating - 1]}; resolved: ${resolved ? 'Yes' : 'No'}.${comment.trim() ? ` ${comment.trim()}` : ''}`, who)
      if (!resolved) this.reopenTicket(ticket, 'the customer says the concern is not resolved', who)
      else if (ticket.status !== 'Closed') {
        ticket.status = 'Closed'
        ticket.closedAt = now().toISOString()
        this.event(ticket, 'action', 'Closed: the customer confirmed the resolution.', who)
      }
    })
  }

  // --- Follow-ups, interactions, customers ----------------------------------------------------

  async addFollowUp(journeyId: string, input: FollowUpInput, actor: User) {
    this.change(state => {
      const customer = this.customer(state, journeyId, actor)
      if (!CATALOG.followUpTypes.includes(input.type)) throw new SupportError('Choose a customer or department follow-up')
      if (!input.dueAt) throw new SupportError('Choose when the follow-up is due')
      const ticket = input.ticket ? state.tickets.find(t => t.number === input.ticket && t.journeyId === journeyId) : undefined
      if (input.ticket && !ticket) throw new SupportError('That ticket isn’t this customer’s')
      const contact = input.contact.trim() || customer.name
      const action = text(input.action, 5, 'Say what the follow-up is for')
      state.followUps.push({ id: makeId('FU'), journeyId, customerName: customer.name, ticket: input.ticket, type: input.type, contact, action, dueAt: input.dueAt, ownerId: actor.id, remarks: input.remarks.trim(), status: 'Open', doneAt: null, outcome: '' })
      if (ticket) this.event(ticket, 'action', `Follow-up planned with ${contact}: ${action}`, actor.name)
    })
  }

  async completeFollowUp(id: string, outcome: string, nextDueAt: string, actor: User) {
    this.change(state => {
      this.requireStaff(actor)
      const item = state.followUps.find(f => f.id === id)
      if (!item || item.status === 'Done') throw new SupportError('That follow-up isn’t open')
      if (!canManage(actor.role) && item.ownerId !== actor.id) throw new SupportError('This follow-up belongs to someone else')
      item.outcome = text(outcome, 3, 'Write the outcome')
      item.status = 'Done'
      item.doneAt = now().toISOString()
      const customer = state.customers.find(c => c.journeyId === item.journeyId)
      if (item.action.startsWith('Welcome call') && customer && !customer.welcomeCallAt) {
        customer.welcomeCallAt = item.doneAt
        state.interactions.unshift({ id: makeId('INT'), journeyId: item.journeyId, customerName: item.customerName, ticket: '', channel: 'Welcome Call', direction: 'Outgoing', summary: `Welcome call: ${item.outcome}`, at: item.doneAt, by: actor.name })
      }
      const ticket = state.tickets.find(t => t.number === item.ticket)
      if (ticket) this.event(ticket, 'action', `Follow-up with ${item.contact}: ${item.outcome}`, actor.name)
      if (nextDueAt) {
        if (new Date(nextDueAt) <= now()) throw new SupportError('The next follow-up must be in the future')
        state.followUps.push({ ...item, id: makeId('FU'), dueAt: nextDueAt, status: 'Open', doneAt: null, outcome: '', remarks: item.outcome })
      }
    })
  }

  async addInteraction(journeyId: string, input: InteractionInput, actor: User) {
    this.change(state => {
      const customer = this.customer(state, journeyId, actor)
      if (!CATALOG.channels.includes(input.channel)) throw new SupportError('Choose the channel')
      if (input.direction !== 'Incoming' && input.direction !== 'Outgoing') throw new SupportError('Choose incoming or outgoing')
      const at = input.at || now().toISOString()
      if (new Date(at) > now()) throw new SupportError('The interaction can’t be in the future')
      if (input.ticket && !state.tickets.some(t => t.number === input.ticket && t.journeyId === journeyId)) throw new SupportError('That ticket isn’t this customer’s')
      state.interactions.unshift({ id: makeId('INT'), journeyId, customerName: customer.name, ticket: input.ticket, channel: input.channel, direction: input.direction, summary: text(input.summary, 5, 'Write what was discussed'), at, by: actor.name })
    })
  }

  async reassignCustomer(journeyId: string, csmId: string, reason: string, actor: User) {
    this.change(state => {
      if (!canManage(actor.role)) throw new SupportError('Only the Team Leader or the Manager can reassign')
      const customer = this.customer(state, journeyId, actor)
      if (!previewUsers.some(user => user.id === csmId)) throw new SupportError('Choose someone in the Customer Support team')
      if (csmId === customer.csmId) throw new SupportError('Already with that person')
      text(reason, 3, 'Give a reason')
      customer.csmId = csmId
    })
  }
}

/** `VITE_DATA_MODE=api` uses the KENNIX backend; anything else keeps the browser preview. */
export const DATA_MODE: 'local' | 'api' = import.meta.env.VITE_DATA_MODE === 'api' ? 'api' : 'local'

export type SupportService = Pick<LocalSupportService, keyof LocalSupportService>

export const supportService: SupportService = DATA_MODE === 'api' ? new ApiSupportService() : new LocalSupportService()
