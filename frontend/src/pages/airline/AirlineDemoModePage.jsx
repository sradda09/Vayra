import { useEffect, useState } from 'react';
import {
  Beaker,
  CarFront,
  FileText,
  Layers,
  RefreshCw,
  RotateCcw,
  Users,
  Zap,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export function AirlineDemoModePage() {
  const { token } = useAuth();
  const [passengers, setPassengers] = useState([]);
  const [selectedPax, setSelectedPax] = useState('PAX-102');
  const [newStage, setNewStage] = useState('Confirmed');
  const [scenarioResult, setScenarioResult] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);

  const loadState = async () => {
    const res = await apiRequest('/api/airline/recovery', { token });
    setPassengers(res.passengers || []);
  };

  useEffect(() => {
    loadState();
  }, [token]);

  const runAction = async (label, fn) => {
    setBusy(true);
    setFeedback('');
    try {
      const msg = await fn();
      setFeedback(msg || `${label} completed.`);
      await loadState();
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#16849A]">
          Airline Portal Only · Simulation Sandbox
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102A43]">Demo Mode Controls</h1>
        <p className="text-sm text-[#102A43]/75">
          Trigger simulated passengers, groups, quotations, cancellations, delays, recovery runs, and the 40-passenger scenario.
        </p>
      </div>

      {feedback && (
        <div className="vayra-card-soft px-4 py-3 text-sm font-semibold text-[#102A43] border-[#16849A]">
          {feedback}
        </div>
      )}

      {/* Ready-made 40-Passenger Scenario */}
      <div className="vayra-card-soft p-6 border-[#16849A] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#16849A]">
            <Zap className="w-4 h-4" /> Ready-Made Stress Scenario
          </div>
          <h2 className="text-xl font-extrabold text-[#102A43]">
            40 Simulated Passengers · 5 Cancellations · Updated Groups & Rides
          </h2>
          <p className="text-xs text-[#102A43]/80">
            Seeds 40 simulated passengers across Demo Airways routes, triggers 5 cancellations, executes the Recovery Engine, and recalculates shared airport cab clusters.
          </p>
        </div>

        <button
          disabled={busy}
          onClick={() =>
            runAction('40-Passenger Scenario', async () => {
              const res = await apiRequest('/api/airline/demo/forty-passenger-scenario', {
                method: 'POST',
                token,
              });
              setScenarioResult(res);
              return `Loaded ${res.summary.total_passengers} simulated passengers, triggered ${res.summary.cancelled_triggered} cancellations, rebuilt ${res.summary.cabs_assigned} shared cabs.`;
            })
          }
          className="px-5 py-3 rounded-xl bg-[#16849A] hover:bg-[#126f82] text-white font-bold text-sm shrink-0 cursor-pointer disabled:opacity-60"
        >
          Run 40-Passenger Scenario
        </button>
      </div>

      {scenarioResult && (
        <div className="vayra-card p-5 grid sm:grid-cols-4 gap-3 text-center">
          <div className="vayra-card-soft p-3">
            <div className="text-xs text-[#102A43]/70">Total Simulated Pax</div>
            <div className="text-2xl font-extrabold text-[#102A43]">{scenarioResult.summary.total_passengers}</div>
          </div>
          <div className="vayra-card-soft p-3">
            <div className="text-xs text-[#102A43]/70">Cancellations Triggered</div>
            <div className="text-2xl font-extrabold text-rose-700">{scenarioResult.summary.cancelled_triggered}</div>
          </div>
          <div className="vayra-card-soft p-3">
            <div className="text-xs text-[#102A43]/70">Active Remaining</div>
            <div className="text-2xl font-extrabold text-[#16849A]">{scenarioResult.summary.active_passengers}</div>
          </div>
          <div className="vayra-card-soft p-3">
            <div className="text-xs text-[#102A43]/70">Recalculated Shared Cabs</div>
            <div className="text-2xl font-extrabold text-[#102A43]">{scenarioResult.summary.cabs_assigned}</div>
          </div>
        </div>
      )}

      {/* Granular Demo Controls */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        <button
          disabled={busy}
          onClick={() =>
            runAction('Load Sample Passengers', async () => {
              const res = await apiRequest('/api/airline/demo/load-sample-passengers', { method: 'POST', token });
              return `Added ${res.created_ids.length} simulated sample passengers.`;
            })
          }
          className="vayra-card p-5 text-left hover:bg-[#EAF4FA]/50 transition-colors cursor-pointer space-y-2"
        >
          <Users className="w-5 h-5 text-[#16849A]" />
          <div className="font-bold text-[#102A43]">Load Sample Passengers</div>
          <p className="text-xs text-[#102A43]/75">Adds 4 extra simulated passengers across DEL→BLR and BOM→GOI.</p>
        </button>

        <button
          disabled={busy}
          onClick={() =>
            runAction('Create Travel Group', async () => {
              const res = await apiRequest('/api/airline/demo/create-group', { method: 'POST', token });
              return `Created new travel group ${res.group.group_id} (${res.group.origin} → ${res.group.destination}).`;
            })
          }
          className="vayra-card p-5 text-left hover:bg-[#EAF4FA]/50 transition-colors cursor-pointer space-y-2"
        >
          <Layers className="w-5 h-5 text-[#16849A]" />
          <div className="font-bold text-[#102A43]">Create Travel Group</div>
          <p className="text-xs text-[#102A43]/75">Spawns a new simulated DEL→GOI travel group and flight.</p>
        </button>

        <button
          disabled={busy}
          onClick={() =>
            runAction('Simulate Airline Quotation', async () => {
              const res = await apiRequest('/api/airline/demo/simulate-quotation', { method: 'POST', token });
              return `Issued simulated quote ${res.quotation.quotation_id} at ₹${res.quotation.fare_per_seat}/seat.`;
            })
          }
          className="vayra-card p-5 text-left hover:bg-[#EAF4FA]/50 transition-colors cursor-pointer space-y-2"
        >
          <FileText className="w-5 h-5 text-[#16849A]" />
          <div className="font-bold text-[#102A43]">Simulate Airline Quotation</div>
          <p className="text-xs text-[#102A43]/75">Creates an instant Demo Airways simulated group fare quote.</p>
        </button>

        <button
          disabled={busy}
          onClick={() =>
            runAction('Trigger Flight Delay (+60m)', async () => {
              const res = await apiRequest('/api/airline/flights/FLT-DA-204', {
                method: 'PATCH',
                token,
                body: { delay_minutes: 60, reason: 'Demo Mode weather delay' },
              });
              return `Delayed DA-204 by 60 mins (${res.affected_passengers.length} pax impacted) and recalculated rides.`;
            })
          }
          className="vayra-card p-5 text-left hover:bg-[#EAF4FA]/50 transition-colors cursor-pointer space-y-2"
        >
          <Beaker className="w-5 h-5 text-[#16849A]" />
          <div className="font-bold text-[#102A43]">Trigger Flight Delay (+60m)</div>
          <p className="text-xs text-[#102A43]/75">Applies a 60-minute delay to Demo Airways DA-204.</p>
        </button>

        <button
          disabled={busy}
          onClick={() =>
            runAction('Run Recovery & Recalculate Rides', async () => {
              const rec = await apiRequest('/api/airline/recovery/run', {
                method: 'POST',
                token,
                body: { scenario: 'flight_delay', flight_id: 'FLT-DA-204', delay_minutes: 60 },
              });
              const cabs = await apiRequest('/api/airline/cabs/match', { method: 'POST', token });
              return `Recovery generated ${rec.result.proposals.length} proposal(s) & recalculated ${cabs.cabs.length} shared cab(s).`;
            })
          }
          className="vayra-card p-5 text-left hover:bg-[#EAF4FA]/50 transition-colors cursor-pointer space-y-2"
        >
          <CarFront className="w-5 h-5 text-[#16849A]" />
          <div className="font-bold text-[#102A43]">Run Recovery & Recalculate Rides</div>
          <p className="text-xs text-[#102A43]/75">Runs delay recovery and refreshes all airport cab groupings.</p>
        </button>

        <button
          disabled={busy}
          onClick={() =>
            runAction('Reset Demo Data', async () => {
              await apiRequest('/api/airline/demo/reset', { method: 'POST', token });
              setScenarioResult(null);
              return 'Demo data reset cleanly to initial seeded state.';
            })
          }
          className="vayra-card p-5 text-left border-rose-200 hover:bg-rose-50/60 transition-colors cursor-pointer space-y-2"
        >
          <RotateCcw className="w-5 h-5 text-rose-600" />
          <div className="font-bold text-rose-700">Reset Demo Data</div>
          <p className="text-xs text-[#102A43]/75">Restores initial 13 passengers, 4 groups, and baseline rides.</p>
        </button>
      </div>

      {/* Change Passenger Status / Trigger Cancellation */}
      <div className="vayra-card p-5 space-y-3">
        <div className="flex items-center gap-2 font-bold text-[#102A43]">
          <RefreshCw className="w-4 h-4 text-[#16849A]" />
          <span>Change Passenger Commitment Stage or Trigger Cancellation</span>
        </div>
        <div className="flex flex-wrap gap-3 items-center">
          <select
            value={selectedPax}
            onChange={(e) => setSelectedPax(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#8DB7DE] text-sm bg-white"
          >
            {passengers.map((p) => (
              <option key={p.passenger_id} value={p.passenger_id}>
                {p.passenger_id} — {p.name} ({p.stage})
              </option>
            ))}
          </select>
          <select
            value={newStage}
            onChange={(e) => setNewStage(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#8DB7DE] text-sm bg-white"
          >
            {['Interested', 'Matched', 'Feasible', 'Quotation Received', 'Accepted', 'Confirmed', 'Waitlisted', 'Cancelled'].map(
              (st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              )
            )}
          </select>
          <button
            disabled={busy}
            onClick={() =>
              runAction('Update Passenger Stage', async () => {
                await apiRequest('/api/airline/demo/change-status', {
                  method: 'POST',
                  token,
                  body: { passenger_id: selectedPax, stage: newStage },
                });
                return `Updated ${selectedPax} stage to ${newStage}.`;
              })
            }
            className="px-4 py-2 rounded-xl bg-[#16849A] text-white text-sm font-semibold cursor-pointer"
          >
            Apply Status Change
          </button>
        </div>
      </div>
    </div>
  );
}
