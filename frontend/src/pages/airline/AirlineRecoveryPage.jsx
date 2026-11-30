import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  Play,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

const SCENARIOS = [
  {
    key: 'cancellation',
    label: 'A. Passenger Cancellation',
    icon: AlertTriangle,
    desc: 'Simulate selected passenger cancellations, recalculate group size & feasibility, and propose waitlist promotion, merge, or date shift.',
  },
  {
    key: 'flight_delay',
    label: 'B. Flight Delay',
    icon: Clock,
    desc: 'Adjust arrival time on a Demo Airways flight, detect impacted riders, and recalculate shared airport cab waves.',
  },
  {
    key: 'insufficient_size',
    label: 'C. Insufficient Group Size',
    icon: Users,
    desc: 'Handle under-threshold groups by extending the date matching window or proposing a group merge.',
  },
];

export function AirlineRecoveryPage() {
  const { token } = useAuth();
  const [state, setState] = useState({ groups: [], passengers: [], flights: [], proposals: [] });
  const [scenario, setScenario] = useState('cancellation');
  const [groupId, setGroupId] = useState('GRP-DEL-BLR-01');
  const [selectedPaxIds, setSelectedPaxIds] = useState([]);
  const [flightId, setFlightId] = useState('FLT-DA-204');
  const [delayMinutes, setDelayMinutes] = useState(75);
  const [extendDays, setExtendDays] = useState(2);
  const [runResult, setRunResult] = useState(null);
  const [running, setRunning] = useState(false);
  const [feedback, setFeedback] = useState('');

  const loadState = async () => {
    const res = await apiRequest('/api/airline/recovery', { token });
    setState(res);
  };

  useEffect(() => {
    loadState();
  }, [token]);

  const groupPassengers = state.passengers.filter(
    (p) => p.group_id === groupId && p.stage !== 'Cancelled'
  );

  const togglePassenger = (pid) => {
    setSelectedPaxIds((prev) =>
      prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]
    );
  };

  const handleScenarioSwitch = (next) => {
    setScenario(next);
    setRunResult(null);
    if (next === 'insufficient_size') {
      const under = state.groups.find((g) => g.interested_count < g.min_group_size);
      if (under) setGroupId(under.group_id);
    } else if (next === 'cancellation') {
      setGroupId('GRP-DEL-BLR-01');
    }
  };

  const handleRunEngine = async () => {
    setRunning(true);
    setFeedback('');
    try {
      const res = await apiRequest('/api/airline/recovery/run', {
        method: 'POST',
        token,
        body: {
          scenario,
          group_id: groupId,
          passenger_ids: selectedPaxIds,
          flight_id: flightId,
          delay_minutes: Number(delayMinutes),
          extend_window_days: Number(extendDays),
        },
      });
      setRunResult(res.result);
      setFeedback(
        `Recovery Engine completed: generated ${res.result.proposals.length} proposed change(s). Confirmed bookings remain untouched until Airline & Passenger approve.`
      );
      await loadState();
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setRunning(false);
    }
  };

  const handleAirlineDecision = async (proposalId, decision) => {
    setFeedback('');
    await apiRequest(`/api/airline/recovery/proposals/${proposalId}/decide`, {
      method: 'POST',
      token,
      body: { decision },
    });
    setFeedback(
      decision === 'approved'
        ? `Proposal ${proposalId} approved and dispatched to the affected passenger.`
        : `Proposal ${proposalId} rejected.`
    );
    await loadState();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#16849A]">
            Flagship Feature · Never Silently Mutates Bookings
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102A43]">
            Dynamic Recovery Engine
          </h1>
          <p className="text-sm text-[#102A43]/75">
            Run interactive disruption simulations, inspect ordered recovery steps, approve proposals, and track passenger responses.
          </p>
        </div>
      </div>

      {feedback && (
        <div className="vayra-card-soft px-4 py-3 text-sm font-semibold text-[#102A43] border-[#16849A]">
          {feedback}
        </div>
      )}

      {/* Scenario Selector Tabs */}
      <div className="grid md:grid-cols-3 gap-4">
        {SCENARIOS.map((sc) => {
          const active = scenario === sc.key;
          return (
            <button
              key={sc.key}
              type="button"
              onClick={() => handleScenarioSwitch(sc.key)}
              className={`text-left p-5 rounded-2xl border transition-all cursor-pointer ${
                active
                  ? 'bg-[#EAF4FA] border-[#16849A] shadow-sm'
                  : 'bg-white border-[#D7E8F4] hover:bg-[#EAF4FA]/50'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-[#102A43]">
                <sc.icon className={`w-4.5 h-4.5 ${active ? 'text-[#16849A]' : 'text-[#8DB7DE]'}`} />
                <span>{sc.label}</span>
              </div>
              <p className="text-xs text-[#102A43]/75 mt-1.5 leading-relaxed">{sc.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Scenario Controls */}
      <div className="vayra-card p-6 space-y-4">
        {scenario === 'cancellation' && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#102A43] mb-1">Select Travel Group</label>
                <select
                  value={groupId}
                  onChange={(e) => {
                    setGroupId(e.target.value);
                    setSelectedPaxIds([]);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#8DB7DE] text-sm bg-white"
                >
                  {state.groups.map((g) => (
                    <option key={g.group_id} value={g.group_id}>
                      {g.group_id} ({g.origin}→{g.destination} · {g.interested_count}/{g.min_group_size} min)
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end">
                <p className="text-xs text-[#102A43]/75">
                  Select one or more passengers below to simulate cancellation impact (leave unchecked to simulate 1st passenger cancelling).
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {groupPassengers.map((p) => {
                const checked = selectedPaxIds.includes(p.passenger_id);
                return (
                  <label
                    key={p.passenger_id}
                    className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs cursor-pointer ${
                      checked
                        ? 'bg-rose-50 border-rose-300 text-rose-800 font-semibold'
                        : 'bg-[#EAF4FA]/70 border-[#D7E8F4] text-[#102A43]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePassenger(p.passenger_id)}
                      className="accent-rose-600"
                    />
                    <span>
                      {p.name} ({p.travellers_count} seat · {p.stage})
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {scenario === 'flight_delay' && (
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#102A43] mb-1">Select Demo Airways Flight</label>
              <select
                value={flightId}
                onChange={(e) => setFlightId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#8DB7DE] text-sm bg-white"
              >
                {state.flights.map((f) => (
                  <option key={f.flight_id} value={f.flight_id}>
                    {f.flight_number} ({f.origin}→{f.destination}, sched arr {f.scheduled_arrival})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#102A43] mb-1">Simulated Delay (minutes)</label>
              <input
                type="number"
                min={15}
                max={360}
                value={delayMinutes}
                onChange={(e) => setDelayMinutes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#8DB7DE] text-sm"
              />
            </div>
          </div>
        )}

        {scenario === 'insufficient_size' && (
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#102A43] mb-1">Select Undersized Group</label>
              <select
                value={groupId}
                onChange={(e) => setGroupId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#8DB7DE] text-sm bg-white"
              >
                {state.groups.map((g) => (
                  <option key={g.group_id} value={g.group_id}>
                    {g.group_id} ({g.origin}→{g.destination} · {g.interested_count}/{g.min_group_size} min)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#102A43] mb-1">Extend Matching Window (days)</label>
              <input
                type="number"
                min={1}
                max={7}
                value={extendDays}
                onChange={(e) => setExtendDays(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#8DB7DE] text-sm"
              />
            </div>
          </div>
        )}

        <div className="pt-2">
          <button
            type="button"
            onClick={handleRunEngine}
            disabled={running}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#16849A] hover:bg-[#126f82] text-white font-bold text-sm shadow-sm cursor-pointer disabled:opacity-60"
          >
            <Play className="w-4 h-4" />
            {running ? 'Running Recovery Engine...' : 'Run Recovery Engine'}
          </button>
        </div>
      </div>

      {/* Before & After + Ordered Steps */}
      {runResult && (
        <div className="vayra-card-soft p-6 space-y-5 border-[#16849A]">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-lg font-extrabold text-[#102A43] flex items-center gap-2">
              <RefreshCw className="w-5 h-5 text-[#16849A]" />
              Before & After Simulation Results ({runResult.route})
            </h2>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="bg-white rounded-xl p-4 border border-[#D7E8F4] space-y-1.5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#102A43]/60">Before Disruption</div>
              <pre className="text-xs text-[#102A43] whitespace-pre-wrap font-sans">
                {Object.entries(runResult.before).map(([k, v]) => (
                  <div key={k} className="flex justify-between py-0.5 border-b border-slate-100">
                    <span className="capitalize text-[#102A43]/75">{k.replace(/_/g, ' ')}</span>
                    <span className="font-bold">{String(v)}</span>
                  </div>
                ))}
              </pre>
            </div>
            <div className="bg-white rounded-xl p-4 border border-[#16849A]/50 space-y-1.5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#16849A]">After Recovery Analysis</div>
              <div className="text-xs text-[#102A43]">
                {Object.entries(runResult.after)
                  .filter(([, v]) => typeof v !== 'object')
                  .map(([k, v]) => (
                    <div key={k} className="flex justify-between py-0.5 border-b border-slate-100">
                      <span className="capitalize text-[#102A43]/75">{k.replace(/_/g, ' ')}</span>
                      <span className="font-bold text-[#16849A]">{String(v)}</span>
                    </div>
                  ))}
              </div>
            </div>
          </div>

          {/* Ordered Recovery Steps */}
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-[#102A43]">
              Ordered Recovery Pipeline (Waitlist → Shift Date → Merge → Split → Release)
            </div>
            <div className="grid sm:grid-cols-5 gap-2.5">
              {runResult.steps.map((st, idx) => (
                <div
                  key={st.step}
                  className={`p-3 rounded-xl border text-xs space-y-1 ${
                    st.triggered
                      ? 'bg-white border-[#16849A] shadow-xs'
                      : 'bg-white/60 border-[#D7E8F4] opacity-70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-[#102A43]">{st.label}</span>
                    {idx < runResult.steps.length - 1 && <ArrowRight className="w-3 h-3 text-[#8DB7DE] hidden sm:inline" />}
                  </div>
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                      st.triggered ? 'bg-[#16849A] text-white' : 'bg-[#EAF4FA] text-[#102A43]/70'
                    }`}
                  >
                    {st.triggered ? 'Triggered' : 'Standby'}
                  </span>
                  <p className="text-[11px] text-[#102A43]/80">{st.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Proposed Changes Approval Queue */}
      <div className="vayra-card p-6 space-y-4">
        <div>
          <h2 className="text-lg font-extrabold text-[#102A43]">
            Proposed Changes Queue (Airline Approval → Passenger Response)
          </h2>
          <p className="text-xs text-[#102A43]/75">
            Approve a proposal to send it to the affected passenger. Their acceptance or rejection updates live below.
          </p>
        </div>

        {state.proposals.length === 0 ? (
          <p className="text-sm text-[#102A43]/70">No proposals generated yet. Run a scenario above to generate proposals.</p>
        ) : (
          <div className="space-y-3">
            {state.proposals.map((pr) => (
              <div
                key={pr.proposal_id}
                className="p-4 rounded-xl bg-[#EAF4FA]/60 border border-[#D7E8F4] flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono font-bold text-[#16849A]">{pr.proposal_id}</span>
                    <span className="px-2 py-0.5 rounded bg-white text-[11px] font-bold text-[#102A43] border border-[#8DB7DE]">
                      {pr.change_type}
                    </span>
                    <span className="text-xs font-semibold text-[#102A43]">
                      Passenger: {pr.passenger_name} ({pr.passenger_id})
                    </span>
                  </div>
                  <div className="text-sm font-bold text-[#102A43]">{pr.title}</div>
                  <div className="text-xs text-[#102A43]/80">{pr.description}</div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span className="px-2.5 py-1 rounded-lg bg-white border border-[#D7E8F4] text-xs font-semibold text-[#102A43]">
                    Airline: <strong className="text-[#16849A]">{pr.airline_status}</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-white border border-[#D7E8F4] text-xs font-semibold text-[#102A43]">
                    Passenger: <strong className="text-[#16849A]">{pr.passenger_status}</strong>
                  </span>

                  {pr.airline_status === 'Pending Airline Approval' && (
                    <>
                      <button
                        onClick={() => handleAirlineDecision(pr.proposal_id, 'approved')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#16849A] text-white text-xs font-semibold cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" /> Approve & Send
                      </button>
                      <button
                        onClick={() => handleAirlineDecision(pr.proposal_id, 'rejected')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-700 text-xs font-semibold cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" /> Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
