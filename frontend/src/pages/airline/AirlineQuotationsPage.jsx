import { useEffect, useState } from 'react';
import { FileText, Plus } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export function AirlineQuotationsPage() {
  const { token } = useAuth();
  const [quotations, setQuotations] = useState([]);
  const [groups, setGroups] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editFare, setEditFare] = useState('');
  const [form, setForm] = useState({
    group_id: 'GRP-BOM-GOI-02',
    fare_per_seat: 3750,
    validity_hours: 48,
    deposit_deadline: '2026-12-12',
    group_rules: 'Simulated group quote: minimum threshold applies; 25% deposit.',
  });
  const [feedback, setFeedback] = useState('');

  const loadAll = async () => {
    const [qRes, gRes] = await Promise.all([
      apiRequest('/api/airline/quotations', { token }),
      apiRequest('/api/airline/groups', { token }),
    ]);
    setQuotations(qRes.quotations || []);
    setGroups(gRes.groups || []);
  };

  useEffect(() => {
    loadAll();
  }, [token]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setFeedback('');
    try {
      await apiRequest('/api/airline/quotations', {
        method: 'POST',
        token,
        body: {
          ...form,
          fare_per_seat: Number(form.fare_per_seat),
          validity_hours: Number(form.validity_hours),
        },
      });
      setFeedback(`Created simulated quotation for ${form.group_id}.`);
      await loadAll();
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const handleSaveEdit = async (qid) => {
    await apiRequest(`/api/airline/quotations/${qid}`, {
      method: 'PATCH',
      token,
      body: { fare_per_seat: Number(editFare) },
    });
    setEditingId(null);
    setFeedback(`Updated simulated quote ${qid}.`);
    await loadAll();
  };

  const handleWithdraw = async (qid) => {
    await apiRequest(`/api/airline/quotations/${qid}/withdraw`, {
      method: 'POST',
      token,
    });
    setFeedback(`Withdrew simulated quote ${qid}.`);
    await loadAll();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#16849A]">
          Demo Airways Fare Desk · Simulated Quotations
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102A43]">Group Fare Quotations</h1>
      </div>

      {feedback && (
        <div className="vayra-card-soft px-4 py-3 text-sm font-semibold text-[#102A43] border-[#16849A]">
          {feedback}
        </div>
      )}

      {/* Create Quote Form */}
      <form onSubmit={handleCreate} className="vayra-card-soft p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-[#102A43]">
            <Plus className="w-4 h-4 text-[#16849A]" />
            <span>Create Group Fare Quote (Simulated)</span>
          </div>
          <span className="px-2.5 py-0.5 rounded bg-white text-xs font-bold text-[#16849A] border border-[#8DB7DE]">
            Simulated
          </span>
        </div>

        <div className="grid sm:grid-cols-4 gap-3">
          <select
            value={form.group_id}
            onChange={(e) => setForm((p) => ({ ...p, group_id: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-[#8DB7DE] bg-white text-sm"
          >
            {groups.map((g) => (
              <option key={g.group_id} value={g.group_id}>
                {g.group_id} ({g.origin}→{g.destination})
              </option>
            ))}
          </select>
          <input
            type="number"
            required
            placeholder="Fare per seat (₹)"
            value={form.fare_per_seat}
            onChange={(e) => setForm((p) => ({ ...p, fare_per_seat: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-[#8DB7DE] bg-white text-sm"
          />
          <input
            type="number"
            required
            placeholder="Validity (hours)"
            value={form.validity_hours}
            onChange={(e) => setForm((p) => ({ ...p, validity_hours: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-[#8DB7DE] bg-white text-sm"
          />
          <input
            type="date"
            required
            value={form.deposit_deadline}
            onChange={(e) => setForm((p) => ({ ...p, deposit_deadline: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-[#8DB7DE] bg-white text-sm"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={form.group_rules}
            onChange={(e) => setForm((p) => ({ ...p, group_rules: e.target.value }))}
            className="flex-1 px-3 py-2 rounded-xl border border-[#8DB7DE] bg-white text-sm"
          />
          <button
            type="submit"
            className="px-5 py-2 rounded-xl bg-[#16849A] text-white text-sm font-semibold cursor-pointer"
          >
            Issue Simulated Quote
          </button>
        </div>
      </form>

      {/* Quotes List */}
      <div className="grid md:grid-cols-2 gap-4">
        {quotations.map((q) => (
          <div key={q.quotation_id} className="vayra-card p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#16849A]" />
                  <span className="text-xs font-bold text-[#16849A]">{q.quotation_id}</span>
                  <span className="px-2 py-0.5 rounded bg-[#EAF4FA] text-[10px] font-bold text-[#102A43] border border-[#8DB7DE]">
                    Simulated
                  </span>
                </div>
                <h2 className="text-lg font-extrabold text-[#102A43] mt-1">
                  {q.group_id} · {q.route}
                </h2>
                <p className="text-xs text-[#102A43]/75">
                  Deposit by {q.deposit_deadline} · Valid {q.validity_hours}h · {q.status}
                </p>
              </div>
              <div className="text-right">
                <div className="text-2xl font-extrabold text-[#102A43]">₹{q.fare_per_seat.toLocaleString()}</div>
                <div className="text-[11px] text-[#102A43]/70">per seat</div>
              </div>
            </div>

            <p className="text-xs text-[#102A43]/80 bg-[#EAF4FA]/70 p-2.5 rounded-lg">{q.group_rules}</p>

            <div className="text-xs">
              <span className="font-bold text-[#102A43]">Accepted by ({q.accepted_passengers.length}): </span>
              <span className="text-[#16849A] font-medium">
                {q.accepted_passengers.length ? q.accepted_passengers.join(', ') : 'None yet'}
              </span>
            </div>

            {editingId === q.quotation_id ? (
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="number"
                  value={editFare}
                  onChange={(e) => setEditFare(e.target.value)}
                  className="w-28 px-2.5 py-1.5 rounded-lg border border-[#8DB7DE] text-xs"
                />
                <button
                  onClick={() => handleSaveEdit(q.quotation_id)}
                  className="px-3 py-1.5 rounded-lg bg-[#16849A] text-white text-xs font-semibold cursor-pointer"
                >
                  Save Fare
                </button>
                <button
                  onClick={() => setEditingId(null)}
                  className="px-3 py-1.5 rounded-lg border border-[#8DB7DE] text-xs cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => {
                    setEditingId(q.quotation_id);
                    setEditFare(q.fare_per_seat);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#EAF4FA] border border-[#8DB7DE] text-xs font-semibold cursor-pointer"
                >
                  Edit Fare
                </button>
                {!q.status.includes('Withdrawn') && (
                  <button
                    onClick={() => handleWithdraw(q.quotation_id)}
                    className="px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold cursor-pointer"
                  >
                    Withdraw Quote
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
