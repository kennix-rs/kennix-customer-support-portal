/**
 * ApiSupportService: the same methods as LocalSupportService, backed by the KENNIX backend
 * (kennix-rs/kennix-backend, `/api/v1/support/`), which answers in this portal's own shapes and enforces
 * the same rules with the same messages.
 */
import demo from '../data/demo.json'
import type { CustomerDetail, SupportState, Ticket, TicketInput, TicketStatus, User } from '../types'
import { SupportError } from './errors'
import type { ClassInput, FollowUpInput, InteractionInput } from './supportService'

const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || 'http://localhost:8000/api/v1'
export const TOKEN_KEY = 'kennix.customer-support.tokens.v1'
const AUTH_KEY = 'kennix.customer-support.auth.v1'

interface Tokens { access: string; refresh: string }
interface ApiMembership { department: { code: string }; role: { code: string }; title: string; manager: { userId: string } | null }
interface ApiSession { user: { id: string; email: string; name: string; initials: string }; memberships: ApiMembership[] }

const PORTAL_ROLE: Record<string, User['role']> = { executive: 'executive', senior_executive: 'executive', team_lead: 'team_leader', manager: 'manager', admin: 'manager' }

function readTokens(): Tokens | null {
  try { return JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null') as Tokens | null } catch { return null }
}
function writeTokens(tokens: Tokens | null) {
  if (tokens) localStorage.setItem(TOKEN_KEY, JSON.stringify(tokens))
  else localStorage.removeItem(TOKEN_KEY)
}
function endSession() {
  writeTokens(null)
  localStorage.removeItem(AUTH_KEY)
  if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) window.location.assign('/login')
}
async function refreshTokens(): Promise<boolean> {
  const tokens = readTokens()
  if (!tokens) return false
  const response = await fetch(`${API_URL}/auth/token/refresh/`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh: tokens.refresh }) })
  if (!response.ok) return false
  const body = await response.json() as { access: string; refresh?: string }
  writeTokens({ access: body.access, refresh: body.refresh ?? tokens.refresh })
  return true
}

async function request<T>(method: string, path: string, body?: unknown, retry = true): Promise<T> {
  const tokens = readTokens()
  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, {
      method, headers: { 'Content-Type': 'application/json', ...(tokens ? { Authorization: `Bearer ${tokens.access}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new SupportError('Could not reach KENNIX. Check your connection and try again.')
  }
  if (response.status === 401) {
    if (retry && tokens && await refreshTokens()) return request<T>(method, path, body, false)
    endSession()
    throw new SupportError('Your session has ended. Sign in again.')
  }
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => ({})) as Record<string, unknown>
  if (!response.ok) throw new SupportError(String(data.message ?? 'Something went wrong. Try again.'), data.missing as string[] | undefined)
  return data as T
}

const ticket = (number: string, action: string) => `/support/tickets/${encodeURIComponent(number)}/${action}/`
const customer = (journeyId: string, action = '') => `/support/customers/${encodeURIComponent(journeyId)}/${action}`

export class ApiSupportService {
  /** A link that opens one of the customer's project files for five minutes (CRM corrections, item 10). */
  async fileLink(fileId: string): Promise<string> {
    return (await request<{ url: string }>('GET', `/files/${encodeURIComponent(fileId)}/link/`)).url
  }

  async getState(): Promise<SupportState> {
    const body = await request<SupportState & { users: User[] }>('GET', '/support/state/')
    return { customers: body.customers, tickets: body.tickets, followUps: body.followUps, interactions: body.interactions }
  }

  async listUsers(): Promise<User[]> {
    if (!readTokens()) return structuredClone(demo.users as User[])
    return (await request<SupportState & { users: User[] }>('GET', '/support/state/')).users
  }

  async login(email: string, password: string): Promise<User | null> {
    const response = await fetch(`${API_URL}/auth/token/`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim(), password }) }).catch(() => null)
    if (!response?.ok) return null
    const body = await response.json() as Tokens & ApiSession
    const membership = body.memberships.find(item => item.department.code === 'customer_support')
    if (!membership) return null
    writeTokens({ access: body.access, refresh: body.refresh })
    return {
      id: body.user.id, name: body.user.name, email: body.user.email, initials: body.user.initials,
      role: PORTAL_ROLE[membership.role.code] ?? 'executive', title: membership.title,
      ...(membership.manager ? { managerId: membership.manager.userId } : {}),
    }
  }

  async logout() {
    const tokens = readTokens()
    if (tokens) await request('POST', '/auth/logout/', { refresh: tokens.refresh }, false).catch(() => undefined)
    writeTokens(null)
  }

  reset() {}

  async getCustomer(journeyId: string): Promise<CustomerDetail> { return request<CustomerDetail>('GET', customer(journeyId)) }

  // The actor is the signed-in user on the backend; the parameter keeps the local service's signature.
  async createTicket(journeyId: string, input: TicketInput, actor: User): Promise<Ticket> { void actor; return request<Ticket>('POST', customer(journeyId, 'tickets/'), input) }
  async assign(number: string, department: string, owner: string, note: string, actor: User) { void actor; await request('POST', ticket(number, 'assign'), { department, owner, note }) }
  async setStatus(number: string, status: TicketStatus, note: string, actor: User) { void actor; await request('POST', ticket(number, 'status'), { status, note }) }
  async addNote(number: string, text: string, actor: User) { void actor; await request('POST', ticket(number, 'note'), { text }) }
  async departmentAction(number: string, text: string, actor: User) { void actor; await request('POST', ticket(number, 'department-action'), { text }) }
  async updateCustomer(number: string, text: string, channel: string, actor: User) { void actor; await request('POST', ticket(number, 'customer-update'), { text, channel }) }
  async escalate(number: string, level: number, reason: string, actor: User) { void actor; await request('POST', ticket(number, 'escalate'), { level, reason }) }
  async recordResolution(number: string, resolution: string, actor: User) { void actor; await request('POST', ticket(number, 'resolution'), { resolution }) }
  async communicate(number: string, message: string, actor: User) { void actor; await request('POST', ticket(number, 'communicate'), { message }) }
  async close(number: string, reason: 'confirmed' | 'policy', note: string, actor: User) { void actor; await request('POST', ticket(number, 'close'), { reason, note }) }
  async reopen(number: string, reason: string, actor: User) { void actor; await request('POST', ticket(number, 'reopen'), { reason }) }
  async reassignTicket(number: string, ownerId: string, reason: string, actor: User) { void actor; await request('POST', ticket(number, 'reassign'), { ownerId, reason }) }
  async reclassify(number: string, input: ClassInput, actor: User) { void actor; await request('POST', ticket(number, 'reclassify'), input) }
  async feedback(number: string, rating: number, resolved: boolean, comment: string, actor: User) { void actor; await request('POST', ticket(number, 'feedback'), { rating, resolved, comment }) }
  async addFollowUp(journeyId: string, input: FollowUpInput, actor: User) { void actor; await request('POST', customer(journeyId, 'follow-ups/'), input) }
  async completeFollowUp(id: string, outcome: string, nextDueAt: string, actor: User) { void actor; await request('POST', `/support/follow-ups/${id}/complete/`, { outcome, nextDueAt }) }
  async addInteraction(journeyId: string, input: InteractionInput, actor: User) { void actor; await request('POST', customer(journeyId, 'interactions/'), input) }
  async reassignCustomer(journeyId: string, csmId: string, reason: string, actor: User) { void actor; await request('POST', customer(journeyId, 'reassign/'), { csmId, reason }) }
}
