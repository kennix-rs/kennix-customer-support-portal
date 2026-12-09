/**
 * Customer Support Management ("CSM_CRM Dashboard" document, 2026-12-02). The CSM team is the single
 * point of contact for onboarded customers: every request becomes a ticket, routed to the responsible
 * department by category, tracked against its SLA, followed up and escalated, and closed only once the
 * customer confirms the resolution.
 */

export type Role = 'executive' | 'team_leader' | 'manager'

export interface User {
  id: string
  name: string
  email: string
  role: Role
  title: string
  initials: string
  managerId?: string
}

export type TicketStatus = 'New' | 'Assigned' | 'In Progress' | 'Awaiting Customer' | 'On Hold' | 'Resolved' | 'Awaiting Confirmation' | 'Closed' | 'Reopened'
export type Priority = 'Low' | 'Medium' | 'High' | 'Critical'
export type EventKind = 'action' | 'internal' | 'customer' | 'from_customer'

export interface SlaState { label: string; percent: number }

export interface TicketEvent { kind: EventKind; text: string; actor: string; at: string }

export interface Feedback { rating: number; label: string; resolved: boolean; comment: string; at: string }

export interface Ticket {
  number: string
  journeyId: string
  customerName: string
  projectId: string
  createdAt: string
  source: string
  requestType: string
  category: string
  subcategory: string
  subject: string
  description: string
  priority: Priority
  department: string
  departmentOwner: string
  csmOwnerId: string
  status: TicketStatus
  escalationLevel: number
  targetDate: string
  firstResponseDue: string
  resolutionDue: string
  firstResponseAt: string | null
  resolvedAt: string | null
  closedAt: string | null
  resolution: string
  attachments: string[]
  feedback: Feedback | null
  reopenCount: number
  createdBy: string
  ageingDays: number
  overdue: boolean
  sla: SlaState
  responseSla: SlaState
  events: TicketEvent[]
}

/** An onboarded customer (one project), as the customer database lists it. */
export interface CustomerRow {
  journeyId: string
  projectId: string
  customerCode: string
  name: string
  mobile: string
  email: string
  location: string
  onboardedAt: string
  welcomeCallAt: string | null
  stage: string
  progress: number
  architect: string
  projectManager: string
  contractor: string
  csmId: string
  totalTickets: number
  openTickets: number
}

export interface FollowUp {
  id: string
  journeyId: string
  customerName: string
  ticket: string
  type: string
  contact: string
  action: string
  dueAt: string
  ownerId: string
  remarks: string
  status: 'Open' | 'Done'
  doneAt: string | null
  outcome: string
}

export interface Interaction {
  id: string
  journeyId: string
  customerName: string
  ticket: string
  channel: string
  direction: 'Incoming' | 'Outgoing'
  summary: string
  at: string
  by: string
}

/** A file of the customer's project; one with an id opens through a five-minute link (CRM corrections, item 10). */
export interface FileRef { name: string; id: string }
export interface StageRow { name: string; status: string; percent: number; expectedCompletion: string; photos: FileRef[]; update: { text: string; date: string } | null; quality: string }
/** One payment in the customer's schedule as the CSM sees it: the share and Finance's status, never an amount (CRM corrections 2). */
export interface MilestoneRow {
  key: string; name: string; percent: number; status: 'Paid' | 'Due' | 'Overdue' | 'Upcoming'; paidAt: string
  /** The date Finance set for a due payment, and the planned date of an upcoming milestone. */
  dueOn: string; tentativeOn: string; trigger: string
  /** Within five days of its due date: the customer and Finance are being reminded. */
  reminder: boolean
}
export interface PendingApproval { id: string; title: string; description: string; since: string }

/** What the customer sees of the project (read-only for the CSM: progress, designs, quality, payments, documents). */
export interface ProjectView {
  projectId: string
  journeyId: string
  customer: { name: string; mobile: string; email: string; location: string; city: string; state: string; pincode: string }
  location: string
  plotArea: string
  builtUpArea: string
  floors: string
  package: string
  propertyType: string
  contractor: string
  architect: string
  startDate: string
  expectedCompletion: string
  contact: { role: string; name: string; email: string; phone: string } | null
  progress: number
  currentStage: string
  stageStatus: string
  journey: { name: string; status: string }[]
  stages: StageRow[]
  quality: {
    summary: { inspections: number; cleared: number; underReview: number }
    categories: { name: string; status: string }[]
    inspections: { stage: string; date: string; status: string; summary: string; photos: FileRef[]; report: FileRef[] }[]
    latestUpdate: string
    status: string
  }
  payments: {
    /** Amounts are only for Finance, the customer and the super admin: the CSM gets shares and statuses. */
    schedule: MilestoneRow[]; nextMilestone: MilestoneRow | null; paidPercent: number
  }
  designs: { items: { name: string; status: string; files: FileRef[] }[]; options: { name: string; area: string; chosen: boolean }[]; pendingApprovals: PendingApproval[]; approvedChanges: { id: string; description: string; cost: number; approvedOn: string }[]; elevation: string }
  documents: { name: string; status: string; files: FileRef[] }[]
  latestUpdate: { text: string; date: string } | null
  warranty: { startsOn: string; endsOn: string } | null
  closed: boolean
}

export interface CustomerDetail extends CustomerRow {
  project: ProjectView | null
  tickets: Ticket[]
  interactions: Interaction[]
  followUps: FollowUp[]
}

export interface SupportState {
  customers: CustomerRow[]
  tickets: Ticket[]
  followUps: FollowUp[]
  interactions: Interaction[]
}

export interface Category { name: string; subcategories: string[]; department: string; group: string }

export interface Catalog {
  requestTypes: { name: string; example: string }[]
  categories: Category[]
  departmentGroups: string[]
  sources: string[]
  priorities: Priority[]
  sla: Record<Priority, { response_hours: number; resolution_days: number; example: string; response: string; resolution: string }>
  statuses: { status: TicketStatus; meaning: string; owner: string }[]
  escalationLevels: { level: string; who: string; when: string }[]
  channels: string[]
  followUpTypes: string[]
  ratings: string[]
  customerSteps: string[]
  customerCategories: string[]
  closureAfterDays: number
}

export interface TicketInput {
  source: string
  requestType: string
  category: string
  subcategory: string
  subject: string
  description: string
  priority: Priority | ''
  targetDate: string
  attachments: string[]
}
