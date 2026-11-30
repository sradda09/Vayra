import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, ShieldCheck, Users } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function LoginPage({ role }) {
  const isAirline = role === 'airline';
  const navigate = useNavigate();
  const { login, user } = useAuth();

  const [demoAccounts, setDemoAccounts] = useState([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      navigate(user.role === 'airline' ? '/airline/dashboard' : '/passenger/trips', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    apiRequest(`/api/auth/demo-accounts?role=${role}`)
      .then((res) => {
        setDemoAccounts(res.accounts || []);
        if (res.accounts?.length) {
          setEmail(res.accounts[0].email);
          setPassword(res.accounts[0].password);
        }
      })
      .catch(() => {});
  }, [role]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const loggedUser = await login(email, password, role);
      navigate(loggedUser.role === 'airline' ? '/airline/dashboard' : '/passenger/trips');
    } catch (err) {
      setError(err.message || 'Sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  const quickFillAndLogin = async (acc) => {
    setEmail(acc.email);
    setPassword(acc.password);
    setError('');
    setLoading(true);
    try {
      const loggedUser = await login(acc.email, acc.password, role);
      navigate(loggedUser.role === 'airline' ? '/airline/dashboard' : '/passenger/trips');
    } catch (err) {
      setError(err.message || 'Sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <div className="grid md:grid-cols-12 gap-6 items-start">
        <div className="md:col-span-7 vayra-card p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF4FA] text-[#16849A] text-xs font-semibold border border-[#8DB7DE]">
              {isAirline ? <ShieldCheck className="w-3.5 h-3.5" /> : <Users className="w-3.5 h-3.5" />}
              Demo login (simulated)
            </span>
            <span className="text-xs font-semibold text-[#102A43]/60 uppercase">
              {isAirline ? 'Demo Airways Portal' : 'Passenger Portal'}
            </span>
          </div>

          <div>
            <h1 className="text-2xl font-extrabold text-[#102A43]">
              {isAirline ? 'Airline Operator Sign In' : 'Passenger Portal Sign In'}
            </h1>
            <p className="text-sm text-[#102A43]/75 mt-1">
              {isAirline
                ? 'Manage Demo Airways travel groups, fare quotes, flight delays, cabs, and the Dynamic Recovery Engine.'
                : 'Register your travel preferences, track your group commitment stage, and view your anonymised shared airport ride.'}
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-[#102A43] mb-1">Demo Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#8DB7DE] focus:outline-none focus:ring-2 focus:ring-[#16849A] text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#102A43] mb-1">Demo Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#8DB7DE] focus:outline-none focus:ring-2 focus:ring-[#16849A] text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#16849A] hover:bg-[#126f82] text-white font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {loading ? 'Signing in...' : `Sign In as ${isAirline ? 'Demo Airways Operator' : 'Passenger'} (Simulated)`}
            </button>
          </form>
        </div>

        <div className="md:col-span-5 vayra-card-soft p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#102A43] font-bold">
            <KeyRound className="w-4.5 h-4.5 text-[#16849A]" />
            <span>Demo login (simulated) Credentials</span>
          </div>
          <p className="text-xs text-[#102A43]/75">
            Simulated authentication only. Click any account below to sign in immediately:
          </p>

          <div className="space-y-2.5">
            {demoAccounts.map((acc) => (
              <div key={acc.email} className="bg-white rounded-xl p-3.5 border border-[#D7E8F4] space-y-2">
                <div>
                  <div className="text-sm font-bold text-[#102A43]">{acc.name}</div>
                  <div className="text-xs font-medium text-[#16849A]">{acc.label}</div>
                </div>
                <div className="text-xs text-[#102A43]/80 font-mono bg-[#EAF4FA]/70 px-2.5 py-1.5 rounded-lg">
                  <div>Email: {acc.email}</div>
                  <div>Password: {acc.password}</div>
                </div>
                <button
                  type="button"
                  onClick={() => quickFillAndLogin(acc)}
                  className="w-full py-1.5 rounded-lg bg-[#EAF4FA] hover:bg-[#d8ecf8] text-[#102A43] font-semibold text-xs border border-[#8DB7DE] transition-colors cursor-pointer"
                >
                  Use & Sign In
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
