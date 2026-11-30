import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { RouteGuard } from './components/RouteGuard';
import { AuthProvider } from './context/AuthContext';
import { AboutPage } from './pages/AboutPage';
import { AccessDeniedPage } from './pages/AccessDeniedPage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { AirlineAuditLogPage } from './pages/airline/AirlineAuditLogPage';
import { AirlineBusinessModelPage } from './pages/airline/AirlineBusinessModelPage';
import { AirlineCabsPage } from './pages/airline/AirlineCabsPage';
import { AirlineDashboardPage } from './pages/airline/AirlineDashboardPage';
import { AirlineDemoModePage } from './pages/airline/AirlineDemoModePage';
import { AirlineFlightsPage } from './pages/airline/AirlineFlightsPage';
import { AirlineGroupsPage } from './pages/airline/AirlineGroupsPage';
import { AirlineQuotationsPage } from './pages/airline/AirlineQuotationsPage';
import { AirlineRecoveryPage } from './pages/airline/AirlineRecoveryPage';
import { PassengerFindGroupsPage } from './pages/passenger/PassengerFindGroupsPage';
import { PassengerMyTripsPage } from './pages/passenger/PassengerMyTripsPage';
import { PassengerNotificationsPage } from './pages/passenger/PassengerNotificationsPage';
import { PassengerRegisterPage } from './pages/passenger/PassengerRegisterPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col bg-white text-[#102A43]">
          <Navbar />
          <main className="flex-1">
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/how-it-works" element={<HowItWorksPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/login/passenger" element={<LoginPage role="passenger" />} />
              <Route path="/login/airline" element={<LoginPage role="airline" />} />
              <Route path="/access-denied" element={<AccessDeniedPage />} />

              {/* Restricted Passenger Portal */}
              <Route
                path="/passenger/register"
                element={
                  <RouteGuard allowedRole="passenger">
                    <PassengerRegisterPage />
                  </RouteGuard>
                }
              />
              <Route
                path="/passenger/groups"
                element={
                  <RouteGuard allowedRole="passenger">
                    <PassengerFindGroupsPage />
                  </RouteGuard>
                }
              />
              <Route
                path="/passenger/trips"
                element={
                  <RouteGuard allowedRole="passenger">
                    <PassengerMyTripsPage />
                  </RouteGuard>
                }
              />
              <Route
                path="/passenger/notifications"
                element={
                  <RouteGuard allowedRole="passenger">
                    <PassengerNotificationsPage />
                  </RouteGuard>
                }
              />

              {/* Restricted Airline Portal (Demo Airways) */}
              <Route
                path="/airline/dashboard"
                element={
                  <RouteGuard allowedRole="airline">
                    <AirlineDashboardPage />
                  </RouteGuard>
                }
              />
              <Route
                path="/airline/groups"
                element={
                  <RouteGuard allowedRole="airline">
                    <AirlineGroupsPage />
                  </RouteGuard>
                }
              />
              <Route
                path="/airline/quotations"
                element={
                  <RouteGuard allowedRole="airline">
                    <AirlineQuotationsPage />
                  </RouteGuard>
                }
              />
              <Route
                path="/airline/flights"
                element={
                  <RouteGuard allowedRole="airline">
                    <AirlineFlightsPage />
                  </RouteGuard>
                }
              />
              <Route
                path="/airline/recovery"
                element={
                  <RouteGuard allowedRole="airline">
                    <AirlineRecoveryPage />
                  </RouteGuard>
                }
              />
              <Route
                path="/airline/cabs"
                element={
                  <RouteGuard allowedRole="airline">
                    <AirlineCabsPage />
                  </RouteGuard>
                }
              />
              <Route
                path="/airline/business-model"
                element={
                  <RouteGuard allowedRole="airline">
                    <AirlineBusinessModelPage />
                  </RouteGuard>
                }
              />
              <Route
                path="/airline/demo-mode"
                element={
                  <RouteGuard allowedRole="airline">
                    <AirlineDemoModePage />
                  </RouteGuard>
                }
              />
              <Route
                path="/airline/audit-log"
                element={
                  <RouteGuard allowedRole="airline">
                    <AirlineAuditLogPage />
                  </RouteGuard>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <footer className="border-t border-[#D7E8F4] bg-[#EAF4FA]/50 py-5 px-4 text-center text-xs text-[#102A43]/70">
            VAYRA – Together, We Fly. · Simulated Prototype (Demo Airways &amp; Sample Travellers Only)
          </footer>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
