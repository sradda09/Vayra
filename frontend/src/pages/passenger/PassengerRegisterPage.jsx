import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, PlaneTakeoff } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export function PassengerRegisterPage() {
  const { token, user } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: '+91-98110-11999',
    origin: 'DEL',
    destination: 'BLR',
    travel_date: '2026-12-15',
    time_preference: 'Morning',
    flexible_dates: true,
    budget: 5600,
    travellers_count: 1,
    final_destination: 'Koramangala 5th Block',
    cab_required: true,
    luggage_count: 1,
  });
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [error, setError] = useState('');

  const update = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setConfirmation(null);
    try {
      const res = await apiRequest('/api/passenger/register', {
        method: 'POST',
        token,
        body: {
          ...form,
          budget: Number(form.budget),
          travellers_count: Number(form.travellers_count),
          luggage_count: Number(form.luggage_count),
        },
      });
      setConfirmation(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="space-y-1">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#16849A]">
          Passenger Portal · New Trip Registration (Simulated)
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102A43]">
          Register Your Group Travel Preferences
        </h1>
        <p className="text-sm text-[#102A43]/75">
          Share your route, budget, and airport cab preference to join an anonymous compatible travel group.
        </p>
      </div>

      {confirmation && (
        <div className="vayra-card-soft p-5 border-[#16849A] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-[#16849A] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-bold text-[#102A43]">
                {confirmation.message} ({confirmation.booking.passenger_id})
              </h2>
              <p className="text-sm text-[#102A43]/80">
                Route {confirmation.booking.origin} → {confirmation.booking.destination} on{' '}
                {confirmation.booking.travel_date} · Stage:{' '}
                <span className="font-semibold text-[#16849A]">{confirmation.booking.stage}</span>
                {confirmation.matched_group_id ? ` · Group ${confirmation.matched_group_id}` : ''}
              </p>
            </div>
          </div>
          <Link
            to="/passenger/trips"
            className="px-4 py-2 rounded-xl bg-[#16849A] text-white text-sm font-semibold shrink-0 text-center"
          >
            View My Trips
          </Link>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">{error}</div>
      )}

      <form onSubmit={handleSubmit} className="vayra-card p-6 sm:p-8 space-y-5">
        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#102A43] mb-1">Full Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => update('name', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#8DB7DE] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#102A43] mb-1">Email</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => update('email', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#8DB7DE] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#102A43] mb-1">Phone</label>
            <input
              type="text"
              required
              value={form.phone}
              onChange={(e) => update('phone', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#8DB7DE] text-sm"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#102A43] mb-1">Origin Airport</label>
            <select
              value={form.origin}
              onChange={(e) => update('origin', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#8DB7DE] text-sm bg-white"
            >
              <option value="DEL">DEL (Delhi)</option>
              <option value="BOM">BOM (Mumbai)</option>
              <option value="BLR">BLR (Bengaluru)</option>
              <option value="HYD">HYD (Hyderabad)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#102A43] mb-1">Destination Airport</label>
            <select
              value={form.destination}
              onChange={(e) => update('destination', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#8DB7DE] text-sm bg-white"
            >
              <option value="BLR">BLR (Bengaluru)</option>
              <option value="GOI">GOI (Goa)</option>
              <option value="HYD">HYD (Hyderabad)</option>
              <option value="DEL">DEL (Delhi)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#102A43] mb-1">Travel Date</label>
            <input
              type="date"
              required
              value={form.travel_date}
              onChange={(e) => update('travel_date', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#8DB7DE] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#102A43] mb-1">Time Preference</label>
            <select
              value={form.time_preference}
              onChange={(e) => update('time_preference', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#8DB7DE] text-sm bg-white"
            >
              <option value="Morning">Morning</option>
              <option value="Afternoon">Afternoon</option>
              <option value="Evening">Evening</option>
              <option value="Night">Night</option>
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#102A43] mb-1">Max Budget (₹/seat)</label>
            <input
              type="number"
              min={1500}
              required
              value={form.budget}
              onChange={(e) => update('budget', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#8DB7DE] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#102A43] mb-1">No. of Travellers</label>
            <input
              type="number"
              min={1}
              max={9}
              required
              value={form.travellers_count}
              onChange={(e) => update('travellers_count', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#8DB7DE] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#102A43] mb-1">Final City Destination</label>
            <input
              type="text"
              required
              value={form.final_destination}
              onChange={(e) => update('final_destination', e.target.value)}
              placeholder="e.g., Koramangala"
              className="w-full px-3 py-2 rounded-xl border border-[#8DB7DE] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#102A43] mb-1">Check-in Bags</label>
            <input
              type="number"
              min={0}
              max={6}
              value={form.luggage_count}
              onChange={(e) => update('luggage_count', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#8DB7DE] text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-1">
          <label className="inline-flex items-center gap-2 text-sm text-[#102A43] cursor-pointer">
            <input
              type="checkbox"
              checked={form.flexible_dates}
              onChange={(e) => update('flexible_dates', e.target.checked)}
              className="w-4 h-4 accent-[#16849A]"
            />
            <span>Flexible dates (±2 days for higher group feasibility)</span>
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-[#102A43] cursor-pointer">
            <input
              type="checkbox"
              checked={form.cab_required}
              onChange={(e) => update('cab_required', e.target.checked)}
              className="w-4 h-4 accent-[#16849A]"
            />
            <span>Match me for a shared airport cab on arrival</span>
          </label>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#16849A] hover:bg-[#126f82] text-white font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
          >
            <PlaneTakeoff className="w-4 h-4" />
            {submitting ? 'Saving Registration...' : 'Save & Match My Group (Simulated)'}
          </button>
        </div>
      </form>
    </div>
  );
}
