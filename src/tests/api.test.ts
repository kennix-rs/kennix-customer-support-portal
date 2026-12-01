import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiSupportService, TOKEN_KEY } from '../services/apiSupportService'
import { SupportError } from '../services/errors'
import type { User } from '../types'

const actor: User = { id: 'u-1', name: 'Aditi Sharma', email: 'aditi.sharma@kennix.in', role: 'executive', title: 'CSM Executive', initials: 'AS' }
type Call = { url: string; method: string; body: Record<string, unknown> | null; auth: string | null }
let calls: Call[] = []
let replies: Record<string, { status: number; body?: unknown }> = {}

beforeEach(() => {
  calls = []
  localStorage.clear()
  replies = { 'GET /support/state/': { status: 200, body: { customers: [], tickets: [{ number: 'KEN-TKT-1043' }], followUps: [], interactions: [], users: [actor] } } }
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
    const path = url.split('/api/v1')[1]
    const method = init.method ?? 'GET'
    const headers = (init.headers ?? {}) as Record<string, string>
    calls.push({ url: path, method, body: init.body ? JSON.parse(String(init.body)) as Record<string, unknown> : null, auth: headers.Authorization ?? null })
    const answer = replies[`${method} ${path}`] ?? { status: 200, body: {} }
    return new Response(JSON.stringify(answer.body ?? {}), { status: answer.status, headers: { 'Content-Type': 'application/json' } })
  }))
})
afterEach(() => vi.unstubAllGlobals())

describe('Customer Support on the backend', () => {
  it('signs in Customer Support members only and maps their role', async () => {
    const service = new ApiSupportService()
    replies['POST /auth/token/'] = { status: 200, body: { access: 'a', refresh: 'r', user: { id: 'u-9', email: 'p', name: 'Pallavi Dutta', initials: 'PD' }, memberships: [{ department: { code: 'customer_support' }, role: { code: 'team_lead' }, title: 'CSM Team Leader', manager: null }] } }
    expect(await service.login('pallavi.dutta@kennix.in', 'pw')).toMatchObject({ role: 'team_leader' })
    replies['POST /auth/token/'] = { status: 200, body: { access: 'a', refresh: 'r', user: { id: 'u-1', email: 'i', name: 'Ishaan', initials: 'IB' }, memberships: [{ department: { code: 'sales' }, role: { code: 'executive' }, title: '', manager: null }] } }
    expect(await service.login('ishaan.bhatia@kennix.in', 'pw')).toBeNull()
  })

  it('sends each action to its endpoint', async () => {
    localStorage.setItem(TOKEN_KEY, JSON.stringify({ access: 'access-1', refresh: 'refresh-1' }))
    const service = new ApiSupportService()
    expect((await service.getState()).tickets[0].number).toBe('KEN-TKT-1043')
    await service.assign('KEN-TKT-1045', 'Project Management', 'Sahil', '', actor)
    await service.escalate('KEN-TKT-1041', 1, 'No reply', actor)
    await service.addFollowUp('KX-2025-000386', { type: 'Customer follow-up', contact: '', action: 'Call back', dueAt: '2026-12-03T05:00:00.000Z', ticket: '', remarks: '' }, actor)
    expect(calls.slice(1).map(c => `${c.method} ${c.url}`)).toEqual([
      'POST /support/tickets/KEN-TKT-1045/assign/', 'POST /support/tickets/KEN-TKT-1041/escalate/', 'POST /support/customers/KX-2025-000386/follow-ups/',
    ])
    expect(calls[0].auth).toBe('Bearer access-1')
    replies['POST /support/tickets/KEN-TKT-1045/close/'] = { status: 400, body: { message: 'Close the ticket once the resolution is communicated to the customer' } }
    const failure = await service.close('KEN-TKT-1045', 'confirmed', '', actor).catch(error => error)
    expect(failure).toBeInstanceOf(SupportError)
  })
})
