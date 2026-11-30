import { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, Cpu, Layers, Plane, Users } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export function AirlineDashboardPage() {
  const { token } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/api/airline/dashboard', { token })
      .then(setData)
      .finally(() => setLoading(false));
  }, [token]);

  if (loading || !data) {
    return <div className="max-w-7xl mx-auto p-8 text-sm text-[#102A43]/70">Loading Demo Airways dashboard...</div>;
  }

  const { stats, demand_by_route, groups_by_status, smart_matching } = data;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#16849A]">
            Demo Airways Operations · Simulated
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102A43]">Airline Command Dashboard</h1>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EAF4FA] border border-[#8DB7DE] text-xs font-semibold text-[#102A43]">
          <Cpu className="w-3.5 h-3.5 text-[#16849A]" />
          Solver: {smart_matching.solver}
        </span>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Active Seats', value: stats.active_seats, sub: `${stats.total_passengers} passenger records`, icon: Users },
          { label: 'Confirmed Seats', value: stats.confirmed_seats, sub: 'Ready for ticketing & cabs', icon: CheckCircle2 },
          { label: 'Travel Groups', value: stats.active_groups, sub: `${stats.active_quotations} simulated quotes`, icon: Layers },
          { label: 'Shared Airport Cabs', value: stats.shared_cabs, sub: `${stats.pending_proposals} recovery proposals pending`, icon: Plane },
        ].map((card) => (
          <div key={card.label} className="vayra-card-soft p-5 space-y-1.5">
            <div className="flex items-center justify-between text-[#16849A]">
              <span className="text-xs font-bold uppercase tracking-wider">{card.label}</span>
              <card.icon className="w-4 h-4" />
            </div>
            <div className="text-3xl font-extrabold text-[#102A43]">{card.value}</div>
            <div className="text-xs text-[#102A43]/75">{card.sub}</div>
          </div>
        ))}
      </div>

      {/* Demand by Route & Date + Groups by Status */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 vayra-card p-5 space-y-4">
          <div className="flex items-center gap-2 font-bold text-[#102A43]">
            <BarChart3 className="w-4.5 h-4.5 text-[#16849A]" />
            <h2>Demand by Route & Date</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#D7E8F4] text-xs uppercase text-[#102A43]/60">
                  <th className="py-2 pr-4">Route</th>
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Requests</th>
                  <th className="py-2 pr-4">Total Seats</th>
                  <th className="py-2">Confirmed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAF4FA]">
                {demand_by_route.map((row) => (
                  <tr key={`${row.route}-${row.date}`}>
                    <td className="py-2.5 pr-4 font-bold text-[#102A43]">{row.route}</td>
                    <td className="py-2.5 pr-4 text-[#102A43]/80">{row.date}</td>
                    <td className="py-2.5 pr-4">{row.passengers}</td>
                    <td className="py-2.5 pr-4 font-semibold text-[#16849A]">{row.seats}</td>
                    <td className="py-2.5 font-semibold">{row.confirmed_seats}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-4 vayra-card p-5 space-y-4">
          <h2 className="font-bold text-[#102A43]">Groups by Status</h2>
          <div className="space-y-2.5">
            {groups_by_status.map((item) => (
              <div
                key={item.status}
                className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#EAF4FA] border border-[#D7E8F4]"
              >
                <span className="text-sm font-semibold text-[#102A43]">{item.status}</span>
                <span className="px-2.5 py-0.5 rounded-full bg-white text-[#16849A] font-extrabold text-sm border border-[#8DB7DE]">
                  {item.count}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Smart Matching Cards */}
      <div className="space-y-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#102A43]">
            Transparent Rule-Based Smart Matching
          </h2>
          <p className="text-sm text-[#102A43]/75">
            Deterministic scoring across origin, destination, flexible dates, departure window, and budget—with clear match rationale.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {smart_matching.cards.slice(0, 12).map((c) => (
            <div key={c.passenger_id} className="vayra-card p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#16849A]">{c.passenger_id}</div>
                  <div className="text-base font-bold text-[#102A43]">{c.name}</div>
                  <div className="text-xs text-[#102A43]/75">
                    {c.origin} → {c.destination} · {c.travel_date} ({c.time_preference})
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="inline-block px-2.5 py-1 rounded-lg bg-[#EAF4FA] text-[#16849A] text-xs font-extrabold border border-[#8DB7DE]">
                    {c.compatibility_score}% fit
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs bg-[#EAF4FA]/70 px-3 py-2 rounded-lg">
                <span>
                  Group: <strong>{c.group_id || 'Unassigned'}</strong> ({c.group_size} seats)
                </span>
                <span className="font-semibold text-[#16849A]">{c.group_status}</span>
              </div>

              <ul className="space-y-1 text-xs text-[#102A43]/80">
                {c.match_reasons.map((reason, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="text-[#16849A] font-bold">•</span>
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
