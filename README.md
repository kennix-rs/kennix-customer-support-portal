# Kennix Customer Support (CSM)

React/TypeScript portal for the KENNIX Customer Support (CSM) team, built from the "CSM_CRM Dashboard" document (2026-12-01). A customer is onboarded to Customer Support once their project exists (Sales' Payment Received); from then on the CSM team is their single point of contact: tickets from any channel, routing to the responsible department, SLA tracking, follow-ups, escalations, resolution, the customer's confirmation and feedback.

It runs in one of two modes:

- **API mode** (`VITE_DATA_MODE=api`, with `VITE_API_URL` pointing at the backend's `/api/v1`): `ApiSupportService` uses the KENNIX backend (`kennix-rs/kennix-backend`, `/support/`), which enforces the same rules with the same messages. Sign-in uses real accounts (JWT; Customer Support members only); the clock is the real time. Requests the customer raises in the customer portal (`kennix-customer-portal`) arrive here as tickets with the source "Customer Portal".
- **Preview** (the default): `LocalSupportService` keeps its sample data in `localStorage`, on a demo clock that starts Mon 16 Nov 2026, 10:00 IST. The sample data is exported from the backend's demo (`manage.py export_support_demo`).

## Preview logins

Password `Preview@123` for all. The sign-in page offers these accounts only in `npm run dev` and in the browser preview mode; a build on the live API (`VITE_DATA_MODE=api`) neither shows them nor contains the password, unless `VITE_PREVIEW_LOGINS=true`. The accounts:

- `aditi.sharma@kennix.in`: CSM Executive (reports to Pallavi)
- `kabir.anand@kennix.in`: CSM Executive (reports to Pallavi)
- `pallavi.dutta@kennix.in`: CSM Team Leader (reports to Sneha)
- `sneha.agarwal@kennix.in`: Customer Support Manager

Executives see their own customers and follow-ups and act on the tickets they own; they can read every ticket. The Team Leader and the Manager act on every ticket, reassign customers and owners, and see the reports.

## Screens

- **Dashboard:** today's work (new tickets, due and overdue follow-ups, approaching or breached SLAs, escalations, awaiting the customer), ticket counts by status, priority and department.
- **My Customers** and the **Customer 360° view:** profile, the project read-only (construction progress, payments, quality, designs and approved documents), tickets, follow-ups, recorded interactions; create a ticket for the customer, record an interaction, plan a follow-up, change the CSM (Team Leader and Manager).
- **Tickets** (mine / all, with filters and Excel export) and **Create New Ticket** (source, request type, category and subcategory routed to the department, priority, description, attachments).
- **Ticket:** the timeline (actions, internal notes, customer updates, customer messages), assignment, status, department actions, customer updates, escalation (levels 1–4), resolution, communicating it to the customer, closing (confirmed by the customer, or the 3-day closure policy), reopening, reclassifying, feedback.
- **Follow-ups** (overdue, today, upcoming, done), **Escalations**, **Communications** (every recorded interaction) and **Reports** (volume, SLA compliance, resolution time, categories, departments, satisfaction).

## Rules

- **SLA** on working hours, Mon–Sat 09:30–18:30 IST: Critical = immediate response and 1 day; High = 2 h and 2 days; Medium = 4 h and 3 days; Low = 8 h and 5 days. The bar turns amber when approaching the deadline and red when breached.
- **Statuses:** New → Assigned → In Progress → Awaiting Customer / On Hold → Resolved → Awaiting Confirmation → Closed, or Reopened. Escalation is a separate level (0–4), so an escalated ticket keeps its status.
- A resolution needs a summary; it is communicated to the customer, who confirms it (or it closes after 3 days). A customer who answers "No" reopens the ticket.
- Department owners don't sign in yet: the CSM records the department's actions on the ticket.

## Run and check

API mode against a local backend: `VITE_DATA_MODE=api npm run dev -- --port 5181` (the backend's development CORS allows port 5181).

```bash
npm install
npm run dev -- --port 5181
npm run lint && npm run typecheck && npm test && npm run build
```
