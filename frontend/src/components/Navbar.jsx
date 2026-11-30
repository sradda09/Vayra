import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, ShieldCheck, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { VayraLogo } from './VayraLogo';

const PUBLIC_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/about', label: 'About' },
];

const PASSENGER_LINKS = [
  { to: '/passenger/register', label: 'Home' },
  { to: '/passenger/groups', label: 'Find Groups' },
  { to: '/passenger/trips', label: 'My Trips' },
  { to: '/passenger/notifications', label: 'Notifications' },
  { to: '/about', label: 'About' },
];

const AIRLINE_LINKS = [
  { to: '/airline/dashboard', label: 'Dashboard' },
  { to: '/airline/groups', label: 'Groups' },
  { to: '/airline/quotations', label: 'Quotations' },
  { to: '/airline/flights', label: 'Flights' },
  { to: '/airline/recovery', label: 'Recovery Engine' },
  { to: '/airline/cabs', label: 'Cabs' },
  { to: '/airline/business-model', label: 'Business Model' },
  { to: '/airline/demo-mode', label: 'Demo Mode' },
  { to: '/airline/audit-log', label: 'Audit Log' },
];

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const links = !user
    ? PUBLIC_LINKS
    : user.role === 'passenger'
    ? PASSENGER_LINKS
    : AIRLINE_LINKS;

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#D7E8F4]">
      <div className="bg-[#EAF4FA] border-b border-[#D7E8F4] px-4 py-1 text-center text-xs font-medium text-[#102A43]">
        Simulated Prototype Environment — All fares, quotations, logins, Demo Airways flights, and bookings are simulated.
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between min-h-16 py-2 gap-3">
          <Link to={user?.role === 'airline' ? '/airline/dashboard' : user?.role === 'passenger' ? '/passenger/trips' : '/'} className="shrink-0">
            <VayraLogo />
          </Link>

          {user?.role !== 'airline' && (
            <nav className="hidden lg:flex items-center justify-center gap-1">
              {links.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-[#EAF4FA] text-[#16849A] font-semibold'
                        : 'text-[#102A43]/80 hover:bg-[#EAF4FA]/60 hover:text-[#102A43]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          )}

          <div className="hidden lg:flex items-center gap-2 shrink-0">
            {!user ? (
              <>
                <Link
                  to="/login/passenger"
                  className="px-3.5 py-2 rounded-lg text-sm font-semibold text-[#102A43] bg-[#EAF4FA] hover:bg-[#d8ecf8] border border-[#8DB7DE] transition-colors whitespace-nowrap"
                >
                  Continue as Passenger
                </Link>
                <Link
                  to="/login/airline"
                  className="px-3.5 py-2 rounded-lg text-sm font-semibold text-white bg-[#16849A] hover:bg-[#126f82] transition-colors whitespace-nowrap"
                >
                  Continue as Airline
                </Link>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EAF4FA] border border-[#8DB7DE]/60 text-xs whitespace-nowrap">
                  {user.role === 'airline' ? (
                    <ShieldCheck className="w-3.5 h-3.5 text-[#16849A] shrink-0" />
                  ) : (
                    <User className="w-3.5 h-3.5 text-[#16849A] shrink-0" />
                  )}
                  <span className="font-semibold text-[#102A43] max-w-[130px] truncate">{user.name}</span>
                  <span className="px-2 py-0.5 rounded-full bg-white text-[#16849A] font-semibold capitalize border border-[#D7E8F4]">
                    {user.role === 'airline' ? 'Demo Airways' : 'Passenger'}
                  </span>
                </div>
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#102A43] border border-[#D7E8F4] hover:bg-[#EAF4FA] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Logout
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden p-2 rounded-lg text-[#102A43] hover:bg-[#EAF4FA]"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {user?.role === 'airline' && (
        <div className="hidden lg:block border-t border-[#EAF4FA] bg-[#EAF4FA]/40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <nav className="flex items-center gap-1 py-1.5 overflow-x-auto">
              {AIRLINE_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-[#16849A] text-white shadow-xs'
                        : 'text-[#102A43]/80 hover:bg-[#EAF4FA] hover:text-[#102A43]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>
        </div>
      )}

      {mobileOpen && (
        <div className="lg:hidden border-t border-[#D7E8F4] bg-white px-4 py-3 space-y-2">
          {links.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `block px-3 py-2 rounded-lg text-sm font-medium ${
                  isActive ? 'bg-[#EAF4FA] text-[#16849A] font-semibold' : 'text-[#102A43]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <div className="pt-2 border-t border-[#D7E8F4] flex flex-col gap-2">
            {!user ? (
              <>
                <Link
                  to="/login/passenger"
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center px-3.5 py-2 rounded-lg text-sm font-semibold text-[#102A43] bg-[#EAF4FA] border border-[#8DB7DE]"
                >
                  Continue as Passenger
                </Link>
                <Link
                  to="/login/airline"
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center px-3.5 py-2 rounded-lg text-sm font-semibold text-white bg-[#16849A]"
                >
                  Continue as Airline
                </Link>
              </>
            ) : (
              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="text-xs">
                  <div className="font-semibold text-[#102A43]">{user.name}</div>
                  <div className="text-[#16849A] capitalize">{user.role}</div>
                </div>
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold text-[#102A43] border border-[#D7E8F4] bg-[#EAF4FA]"
                >
                  <LogOut className="w-4 h-4" />
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
