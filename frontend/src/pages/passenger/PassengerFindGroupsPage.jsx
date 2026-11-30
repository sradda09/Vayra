import { useEffect, useState } from 'react';
import { Lock, Users } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export function PassengerFindGroupsPage() {
  const { token } = useAuth();
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [originFilter, setOriginFilter] = useState('');
  const [destFilter, setDestFilter] = useState('');

  const loadGroups = async (orig = '', dest = '') => {
    setLoading(true);
    try {
      const qs = orig && dest ? `?origin=${orig}&destination=${dest}` : '';
      const res = await apiRequest(`/api/passenger/groups${qs}`, { token });
      setGroups(res.groups || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGroups();
  }, [token]);

  const handleFilter = (e) => {
    e.preventDefault();
    loadGroups(originFilter, destFilter);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#16849A]">
            Anonymous Aggregate Demand Only
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102A43]">Find Travel Groups</h1>
          <p className="text-sm text-[#102A43]/75 mt-1">
            Showing route-level aggregates only. Other passengers&apos; names, phones, emails, and budgets are strictly hidden.
          </p>
        </div>

        <form onSubmit={handleFilter} className="flex items-center gap-2 flex-wrap">
          <input
            type="text"
            maxLength={3}
            placeholder="Origin (e.g. DEL)"
            value={originFilter}
            onChange={(e) => setOriginFilter(e.target.value.toUpperCase())}
            className="w-28 px-3 py-2 rounded-xl border border-[#8DB7DE] text-xs font-semibold uppercase"
          />
          <input
            type="text"
            maxLength={3}
            placeholder="Dest (e.g. BLR)"
            value={destFilter}
            onChange={(e) => setDestFilter(e.target.value.toUpperCase())}
            className="w-28 px-3 py-2 rounded-xl border border-[#8DB7DE] text-xs font-semibold uppercase"
          />
          <button
            type="submit"
            className="px-3.5 py-2 rounded-xl bg-[#16849A] text-white text-xs font-semibold cursor-pointer"
          >
            Search Route
          </button>
          <button
            type="button"
            onClick={() => {
              setOriginFilter('');
              setDestFilter('');
              loadGroups('', '');
            }}
            className="px-3 py-2 rounded-xl bg-[#EAF4FA] text-[#102A43] text-xs font-semibold border border-[#8DB7DE] cursor-pointer"
          >
            My Routes
          </button>
        </form>
      </div>

      <div className="vayra-card-soft px-4 py-3 flex items-center gap-2.5 text-xs text-[#102A43]">
        <Lock className="w-4 h-4 text-[#16849A] shrink-0" />
        <span>
          Privacy Guarantee: VAYRA never exposes co-traveller PII on this screen. Only aggregate seat counts and feasibility are returned by the server.
        </span>
      </div>

      {loading ? (
        <div className="vayra-card p-8 text-center text-sm text-[#102A43]/70">Loading anonymous route groups...</div>
      ) : groups.length === 0 ? (
        <div className="vayra-card p-8 text-center text-sm text-[#102A43]/70">
          No active groups matched this route filter yet.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {groups.map((g) => {
            const pct = Math.min(100, Math.round((g.interested_count / Math.max(1, g.max_group_size)) * 100));
            return (
              <div key={g.group_id} className="vayra-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-[#16849A]">{g.group_id}</div>
                    <h2 className="text-xl font-extrabold text-[#102A43]">
                      {g.origin} → {g.destination}
                    </h2>
                    <p className="text-xs text-[#102A43]/75">
                      {g.travel_date} · {g.time_preference} Window
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                      g.feasibility === 'Feasible'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-[#EAF4FA] text-[#102A43] border border-[#8DB7DE]'
                    }`}
                  >
                    {g.status} · {g.feasibility}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#102A43]">
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-[#16849A]" />
                      {g.aggregate_label}
                    </span>
                    <span>Min required: {g.min_group_size}</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-[#EAF4FA] overflow-hidden">
                    <div className="h-full bg-[#16849A] rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
