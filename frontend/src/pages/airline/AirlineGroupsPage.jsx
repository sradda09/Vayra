import { useEffect, useState } from 'react';
import { Users, XCircle } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export function AirlineGroupsPage() {
  const { token } = useAuth();
  const [groups, setGroups] = useState([]);
  const [minEdits, setMinEdits] = useState({});
  const [releaseTarget, setReleaseTarget] = useState(null);
  const [releaseReason, setReleaseReason] = useState('');
  const [releaseAction, setReleaseAction] = useState('release');
  const [feedback, setFeedback] = useState('');

  const loadGroups = async () => {
    const res = await apiRequest('/api/airline/groups', { token });
    setGroups(res.groups || []);
    const edits = {};
    for (const g of res.groups || []) {
      edits[g.group_id] = g.min_group_size;
    }
    setMinEdits(edits);
  };

  useEffect(() => {
    loadGroups();
  }, [token]);

  const handleSaveMin = async (groupId) => {
    setFeedback('');
    try {
      await apiRequest(`/api/airline/groups/${groupId}/min-size`, {
        method: 'PATCH',
        token,
        body: { min_group_size: Number(minEdits[groupId]) },
      });
      setFeedback(`Updated minimum group size for ${groupId}.`);
      await loadGroups();
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const handleReleaseSubmit = async (e) => {
    e.preventDefault();
    if (!releaseTarget) return;
    setFeedback('');
    try {
      const res = await apiRequest(`/api/airline/groups/${releaseTarget}/release`, {
        method: 'POST',
        token,
        body: { reason: releaseReason, action: releaseAction },
      });
      setFeedback(
        `Group ${releaseTarget} ${res.status}. ${res.notified_passengers} passenger(s) notified.`
      );
      setReleaseTarget(null);
      setReleaseReason('');
      await loadGroups();
    } catch (err) {
      setFeedback(err.message);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#16849A]">
          Demo Airways Group Inventory
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102A43]">Travel Groups & Manifests</h1>
      </div>

      {feedback && (
        <div className="vayra-card-soft px-4 py-3 text-sm font-semibold text-[#102A43] border-[#16849A]">
          {feedback}
        </div>
      )}

      {releaseTarget && (
        <form onSubmit={handleReleaseSubmit} className="vayra-card-soft p-5 space-y-3 border-rose-300">
          <div className="font-bold text-[#102A43]">
            Release / Cancel Group {releaseTarget} (Reason Required)
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <select
              value={releaseAction}
              onChange={(e) => setReleaseAction(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#8DB7DE] bg-white text-sm"
            >
              <option value="release">Release Group (Keep Requests)</option>
              <option value="cancel">Cancel Group & Bookings</option>
            </select>
            <input
              type="text"
              required
              minLength={5}
              placeholder="Required reason (notifies affected passengers)"
              value={releaseReason}
              onChange={(e) => setReleaseReason(e.target.value)}
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-[#8DB7DE] bg-white text-sm"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold cursor-pointer"
            >
              Confirm {releaseAction === 'release' ? 'Release' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={() => setReleaseTarget(null)}
              className="px-4 py-2 rounded-xl bg-white border border-[#8DB7DE] text-xs font-semibold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </form>
      )}

      <div className="space-y-5">
        {groups.map((g) => (
          <div key={g.group_id} className="vayra-card p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-[#16849A]">{g.group_id}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#EAF4FA] border border-[#8DB7DE] text-xs font-semibold text-[#102A43]">
                    {g.status} · {g.feasibility}
                  </span>
                </div>
                <h2 className="text-xl font-extrabold text-[#102A43] mt-1">
                  {g.origin} → {g.destination} · {g.travel_date} ({g.time_preference})
                </h2>
                <p className="text-xs text-[#102A43]/75">
                  Interested: <strong>{g.interested_count}</strong> seats · Confirmed:{' '}
                  <strong>{g.confirmed_count}</strong> seats · Target fare: ₹{g.target_fare?.toLocaleString()}
                </p>
                {g.release_reason && (
                  <p className="text-xs text-rose-700 font-semibold mt-1">Release Reason: {g.release_reason}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-1.5 bg-[#EAF4FA] px-3 py-1.5 rounded-xl border border-[#8DB7DE]">
                  <span className="text-xs font-semibold text-[#102A43]">Min size:</span>
                  <input
                    type="number"
                    min={2}
                    max={50}
                    value={minEdits[g.group_id] ?? g.min_group_size}
                    onChange={(e) => setMinEdits((p) => ({ ...p, [g.group_id]: e.target.value }))}
                    className="w-14 px-2 py-1 rounded-lg border border-[#8DB7DE] bg-white text-xs font-bold text-center"
                  />
                  <button
                    onClick={() => handleSaveMin(g.group_id)}
                    className="px-2.5 py-1 rounded-lg bg-[#16849A] text-white text-xs font-semibold cursor-pointer"
                  >
                    Save
                  </button>
                </div>

                {g.status !== 'Released' && g.status !== 'Cancelled' && (
                  <button
                    onClick={() => setReleaseTarget(g.group_id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    Release / Cancel Group
                  </button>
                )}
              </div>
            </div>

            {/* Full Passenger Manifest (Airline Portal Only) */}
            <div className="overflow-x-auto border-t border-[#D7E8F4] pt-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#16849A] mb-2">
                <Users className="w-3.5 h-3.5" />
                <span>Full Passenger Manifest ({g.manifest.length})</span>
              </div>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="text-[#102A43]/60 uppercase border-b border-[#EAF4FA]">
                    <th className="py-1.5 pr-3">ID</th>
                    <th className="py-1.5 pr-3">Name</th>
                    <th className="py-1.5 pr-3">Contact</th>
                    <th className="py-1.5 pr-3">Seats</th>
                    <th className="py-1.5 pr-3">Drop Area</th>
                    <th className="py-1.5">Stage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAF4FA]">
                  {g.manifest.map((p) => (
                    <tr key={p.passenger_id}>
                      <td className="py-2 pr-3 font-mono font-semibold">{p.passenger_id}</td>
                      <td className="py-2 pr-3 font-semibold text-[#102A43]">{p.name}</td>
                      <td className="py-2 pr-3 text-[#102A43]/75">{p.phone} · {p.email}</td>
                      <td className="py-2 pr-3">{p.travellers_count}</td>
                      <td className="py-2 pr-3">{p.final_destination}</td>
                      <td className="py-2 font-semibold text-[#16849A]">{p.stage}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
