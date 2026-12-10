import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '../App'
import { AUTH_KEY, AuthProvider } from '../contexts/AuthContext'
import { DataProvider } from '../contexts/DataContext'
import { ToastProvider } from '../contexts/ToastContext'
import { previewUsers } from '../services/supportService'

function renderAt(path: string, userId?: string) {
  if (userId) localStorage.setItem(AUTH_KEY, JSON.stringify(previewUsers.find(u => u.id === userId)))
  return render(<MemoryRouter initialEntries={[path]}><AuthProvider><ToastProvider><DataProvider><App/></DataProvider></ToastProvider></AuthProvider></MemoryRouter>)
}

beforeEach(() => localStorage.clear())

describe('Customer Support portal', () => {
  it('shows an empty sign-in form with no preview accounts', () => {
    renderAt('/login')
    expect(screen.getByText('Welcome back')).toBeInTheDocument()
    for (const name of ['Aditi Sharma', 'Kabir Anand', 'Pallavi Dutta', 'Sneha Agarwal']) expect(screen.queryByText(name)).not.toBeInTheDocument()
    expect(screen.queryByText(/Preview accounts|Preview@123/)).not.toBeInTheDocument()
    expect(screen.getByLabelText(/Work email/)).toHaveValue('')
  })

  it('shows the dashboard summary and the eight menu options', async () => {
    renderAt('/home', 'cs-sneha')
    expect(await screen.findByText('Active Customers')).toBeInTheDocument()
    for (const label of ['Open Tickets', 'New Requests', 'Awaiting Customer', 'Overdue Tickets', 'Escalated Tickets', 'Resolved This Month', 'Priority attention required']) expect(screen.getByText(label)).toBeInTheDocument()
    for (const label of ['My Customers', 'All Requests', 'My Assigned Tickets', 'Follow-ups', 'Escalations', 'Communication History', 'Reports & MIS']) expect(screen.getAllByText(label).length).toBeGreaterThan(0)
  })

  it('lists every request with the mandatory columns', async () => {
    renderAt('/tickets', 'cs-pallavi')
    expect(await screen.findByText('KEN-TKT-1043')).toBeInTheDocument()
    for (const column of ['Ticket ID', 'Customer / Project', 'Category', 'Priority', 'Department', 'CSM owner', 'Ageing', 'Status', 'SLA']) expect(screen.getAllByText(column).length).toBeGreaterThan(0)
    expect(screen.getByText('Export to Excel')).toBeInTheDocument()
  })

  it('creates a ticket routed to the department of its category', async () => {
    const user = userEvent.setup()
    renderAt('/tickets/new?customer=KX-2026-000196', 'cs-pallavi')
    await screen.findByText('Register a customer request')
    await user.selectOptions(screen.getByLabelText(/Category/), 'Payments')
    expect(screen.getByText('Finance – auto assigned')).toBeInTheDocument()
    await user.type(screen.getByLabelText(/Subject/), 'Frozen amount query')
    await user.type(screen.getByLabelText(/Customer requirement/), 'How is the frozen amount adjusted against milestones?')
    await user.click(screen.getByRole('button', { name: 'Create ticket' }))
    expect(await screen.findByRole('heading', { name: /KEN-TKT-1056 \| Frozen amount query/ }, { timeout: 8000 })).toBeInTheDocument()
    expect(screen.getAllByText('Finance').length).toBeGreaterThan(0)
  })

  it('opens the Customer 360° view with the read-only project', async () => {
    renderAt('/customers/KX-2025-000386', 'cs-sneha')
    expect(await screen.findByRole('heading', { name: 'Kiran Bhatt' })).toBeInTheDocument()
    expect(screen.getByText('Customer profile')).toBeInTheDocument()
    expect(screen.getByText('Project (read-only)')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('KEN-TKT-1043 — Water leakage complaint')).toBeInTheDocument())
    // Payments as shares and statuses only: amounts are with Finance (CRM corrections 2).
    expect(screen.getAllByText('95% paid').length).toBeGreaterThan(0)
    expect(screen.getByText('95% of the contract')).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/₹/)
  })

  it('shows a ticket another executive owns as read-only', async () => {
    renderAt('/tickets/KEN-TKT-1043', 'cs-aditi')
    expect(await screen.findByText(/KEN-TKT-1043 \| Water leakage complaint/)).toBeInTheDocument()
    expect(screen.getByText('Department action history')).toBeInTheDocument()
    expect(screen.getByText('Latest customer update')).toBeInTheDocument()
  })
})
