import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './app/AppShell'
import { useAuth } from './contexts/AuthContext'
import { CommunicationsPage } from './pages/CommunicationsPage'
import { CustomerPage } from './pages/CustomerPage'
import { CustomersPage } from './pages/CustomersPage'
import { DashboardPage } from './pages/DashboardPage'
import { EscalationsPage } from './pages/EscalationsPage'
import { FollowUpsPage } from './pages/FollowUpsPage'
import { LoginPage } from './pages/LoginPage'
import { NewTicketPage } from './pages/NewTicketPage'
import { ProfilePage } from './pages/ProfilePage'
import { ReportsPage } from './pages/ReportsPage'
import { TicketPage } from './pages/TicketPage'
import { TicketsPage } from './pages/TicketsPage'

function ProtectedLayout() {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace/>
  return <AppShell><Routes>
    <Route path="/home" element={<DashboardPage/>}/>
    <Route path="/customers" element={<CustomersPage/>}/>
    <Route path="/customers/:journeyId" element={<CustomerPage/>}/>
    <Route path="/tickets" element={<TicketsPage mine={false}/>}/>
    <Route path="/my-tickets" element={<TicketsPage mine/>}/>
    <Route path="/tickets/new" element={<NewTicketPage/>}/>
    <Route path="/tickets/:number" element={<TicketPage/>}/>
    <Route path="/follow-ups" element={<FollowUpsPage/>}/>
    <Route path="/escalations" element={<EscalationsPage/>}/>
    <Route path="/communications" element={<CommunicationsPage/>}/>
    <Route path="/reports" element={<ReportsPage/>}/>
    <Route path="/settings/profile" element={<ProfilePage/>}/>
    <Route path="*" element={<Navigate to="/home" replace/>}/>
  </Routes></AppShell>
}

export default function App() {
  return <Routes>
    <Route path="/login" element={<LoginPage/>}/>
    <Route path="/*" element={<ProtectedLayout/>}/>
  </Routes>
}
