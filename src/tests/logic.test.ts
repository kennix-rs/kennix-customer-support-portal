import { beforeEach, describe, expect, it } from 'vitest'
import { CATALOG } from '../lib/catalog'
import { dashboard, needsAttention, notifications, reports } from '../lib/rules'
import { addWorkingHours, dueDates } from '../lib/sla'
import { LocalSupportService, previewUsers } from '../services/supportService'
import type { Ticket } from '../types'

const [aditi, kabir, pallavi, sneha] = ['cs-aditi', 'cs-kabir', 'cs-pallavi', 'cs-sneha'].map(id => previewUsers.find(u => u.id === id)!)
const service = new LocalSupportService()
const ticket = async (number: string) => (await service.getState()).tickets.find(t => t.number === number)!
const ownerOf = async (number: string) => { const owner = (await ticket(number)).csmOwnerId; return previewUsers.find(u => u.id === owner)! }
const otherThan = (user: typeof aditi) => (user.id === aditi.id ? kabir : aditi)
const refused = async (work: Promise<unknown>, message: RegExp) => { await expect(work).rejects.toThrow(message) }

beforeEach(() => localStorage.clear())

describe('the document', () => {
  it('keeps the menu lists, categories, statuses, SLA and escalation levels', () => {
    expect(CATALOG.requestTypes.map(t => t.name)).toEqual(['General Enquiry', 'Service Request', 'New Requirement', 'Change Request', 'Complaint', 'Document Request', 'Escalation', 'Appreciation & Feedback'])
    expect(CATALOG.categories).toHaveLength(19)
    expect(CATALOG.categories.find(c => c.name === 'Construction Quality')!.department).toBe('Quality Assurance')
    expect(CATALOG.statuses.map(s => s.status)).toEqual(['New', 'Assigned', 'In Progress', 'Awaiting Customer', 'On Hold', 'Resolved', 'Awaiting Confirmation', 'Closed', 'Reopened'])
    expect(CATALOG.escalationLevels).toHaveLength(5)
    expect(CATALOG.sla.High).toMatchObject({ response: '2 working hours', resolution: '2 working days' })
  })

  it('counts working hours Monday to Saturday, 09:30 to 18:30 IST', () => {
    const friday = new Date('2026-12-04T17:30:00+05:30')
    expect(addWorkingHours(friday, 2).toISOString()).toBe(new Date('2026-12-05T10:30:00+05:30').toISOString())
    expect(addWorkingHours(new Date('2026-12-05T18:00:00+05:30'), 2).toISOString()).toBe(new Date('2026-12-07T11:00:00+05:30').toISOString())
    expect(dueDates('High', friday).resolution.toISOString()).toBe(new Date('2026-12-07T17:30:00+05:30').toISOString())
  })
})

describe('demo data', () => {
  it('has the document’s examples and one of every status', async () => {
    const state = await service.getState()
    expect(state.customers).toHaveLength(28)
    const byNumber = Object.fromEntries(state.tickets.map(t => [t.number, t]))
    expect(byNumber['KEN-TKT-1041']).toMatchObject({ subject: 'Floor plan modification', department: 'Architecture', status: 'In Progress' })
    expect(byNumber['KEN-TKT-1042']).toMatchObject({ department: 'Project Management', escalationLevel: 2, overdue: true })
    expect(byNumber['KEN-TKT-1043']).toMatchObject({ department: 'Quality Assurance', source: 'Portal' })
    expect(new Set(state.tickets.map(t => t.status))).toEqual(new Set(CATALOG.statuses.map(s => s.status)))
    const summary = dashboard(state, new Date('2026-11-16T10:00:00+05:30'))
    expect(summary.escalated).toBe(2)
    expect(summary.priority.map(t => t.number)).toContain('KEN-TKT-1042')
  })

  it('shows notifications and reports', async () => {
    const state = await service.getState()
    const at = new Date('2026-11-16T10:00:00+05:30')
    expect(notifications(state, sneha, at).some(n => n.text.includes('SLA breached'))).toBe(true)
    const r = reports(state, at, previewUsers)
    expect(r.departments.reduce((sum, d) => sum + d.count, 0)).toBe(15)
    expect(r.satisfaction).toBeGreaterThan(0)
  })
})

describe('tickets', () => {
  it('goes from New to Closed through the document’s workflow', async () => {
    const owner = await ownerOf('KEN-TKT-1045')
    await refused(service.assign('KEN-TKT-1045', 'Project Management', '', '', otherThan(owner)), /belongs to/)
    await refused(service.setStatus('KEN-TKT-1045', 'In Progress', '', owner), /Assign the ticket/)
    await service.assign('KEN-TKT-1045', 'Project Management', 'Sahil Grover', '', owner)
    expect((await ticket('KEN-TKT-1045')).firstResponseAt).toBeTruthy()
    await refused(service.setStatus('KEN-TKT-1045', 'Awaiting Customer', '', owner), /what the customer needs/)
    await service.setStatus('KEN-TKT-1045', 'In Progress', '', owner)
    await refused(service.communicate('KEN-TKT-1045', 'Saturday works.', owner), /resolution first/)
    await service.recordResolution('KEN-TKT-1045', 'Saturday 11 am slot fixed with the site engineer.', owner)
    await service.communicate('KEN-TKT-1045', 'Your site visit is fixed for Saturday at 11 am.', owner)
    await refused(service.close('KEN-TKT-1045', 'policy', '', owner), /closure policy applies/)
    await service.close('KEN-TKT-1045', 'confirmed', 'On the call', owner)
    expect((await ticket('KEN-TKT-1045')).status).toBe('Closed')
    await service.reopen('KEN-TKT-1045', 'Customer wants another day', owner)
    expect(await ticket('KEN-TKT-1045')).toMatchObject({ status: 'Reopened', reopenCount: 1 })
  })

  it('creates a ticket routed by category, numbered and timed by priority', async () => {
    const created: Ticket = await service.createTicket('KX-2026-000196', { source: 'Phone Call', requestType: 'General Enquiry', category: 'Payments', subcategory: 'Frozen amount', subject: 'Frozen amount', description: 'How is the frozen amount adjusted?', priority: 'Medium', targetDate: '', attachments: [] }, aditi)
    expect(created).toMatchObject({ number: 'KEN-TKT-1056', department: 'Finance', status: 'New' })
    expect(created.resolutionDue > created.firstResponseDue).toBe(true)
    await expect(service.createTicket('KX-2026-000196', { source: 'Phone Call', requestType: 'Complaint', category: '', subcategory: '', subject: '', description: '', priority: 'Low', targetDate: '', attachments: [] }, aditi)).rejects.toMatchObject({ missing: ['Subject', 'Customer requirement / complaint'] })
  })

  it('escalates level by level and lets only the Team Leader or Manager reassign', async () => {
    const owner = await ownerOf('KEN-TKT-1041')
    await service.escalate('KEN-TKT-1041', 1, 'No reply from the architect in 2 days', owner)
    await refused(service.escalate('KEN-TKT-1041', 1, 'again again', owner), /already at Level 1/)
    expect(needsAttention(await ticket('KEN-TKT-1041'))).toBe(true)
    await refused(service.reassignTicket('KEN-TKT-1041', otherThan(owner).id, 'Leave', owner), /Team Leader or the Manager/)
    await service.reassignTicket('KEN-TKT-1041', otherThan(owner).id, 'On leave', pallavi)
    expect((await ticket('KEN-TKT-1041')).csmOwnerId).toBe(otherThan(owner).id)
  })

  it('reopens on a "not resolved" answer instead of closing', async () => {
    const owner = await ownerOf('KEN-TKT-1055')
    await service.feedback('KEN-TKT-1055', 2, false, 'Still waiting for SN-005', owner)
    expect(await ticket('KEN-TKT-1055')).toMatchObject({ status: 'Reopened', feedback: { label: 'Dissatisfied', resolved: false } })
  })

  it('records follow-ups and interactions, and marks the welcome call', async () => {
    const state = await service.getState()
    const welcome = state.followUps.find(f => f.action.startsWith('Welcome call'))!
    const owner = previewUsers.find(u => u.id === welcome.ownerId)!
    await service.completeFollowUp(welcome.id, 'Introduced the portal', '', owner)
    const after = await service.getState()
    expect(after.customers.find(c => c.journeyId === welcome.journeyId)!.welcomeCallAt).toBeTruthy()
    expect(after.interactions[0]).toMatchObject({ channel: 'Welcome Call' })
    await refused(service.addInteraction(welcome.journeyId, { channel: 'Fax', direction: 'Outgoing', summary: 'Hello there', ticket: '', at: '' }, owner), /channel/)
  })
})
