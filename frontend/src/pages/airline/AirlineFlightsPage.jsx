import { useEffect, useState } from 'react';
import { Clock, Plane } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export function AirlineFlightsPage() {
  const { token } = useAuth();
  const [flights, setFlights] = useState([]);
  const [edits, setEdits] = useState({});
  const [feedback, setFeedback] = useState('');

  const loadFlights = async () => {
    const res = await apiRequest('/api/airline/flights', { token });
    setFlights(res.flights || []);
    const map = {};
    for (const f of res.flights || []) {
      map[f.flight_id] = {
        scheduled_departure: f.scheduled_departure,
        scheduled_arrival: f.scheduled_arrival,
        delay_minutes: f.delay_minutes,
      };
    }
    setEdits(map);
  };

  useEffect(() => {
    loadFlights();
  }, [token]);

  const handleSave = async (fid) => {
    setFeedback('');
    const res = await apiRequest(`/api/airline/flights/${fid}`, {
      method: 'PATCH',
      token,
      body: {
        ...edits[fid],
        delay_minutes: Number(edits[fid].delay_minutes),
      },
    });
    setFeedback(
      `Updated ${res.flight.flight_number} (${res.flight.status}). ${res.affected_passengers.length} passenger(s) impacted and shared cabs recalculated.`
    );
    await loadFlights();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#16849A]">
          Demo Airways Schedule Operations
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102A43]">Flights & Delay Impact</h1>
      </div>

      {feedback && (
        <div className="vayra-card-soft px-4 py-3 text-sm font-semibold text-[#102A43] border-[#16849A]">
          {feedback}
        </div>
      )}

      <div className="space-y-4">
        {flights.map((f) => {
          const ed = edits[f.flight_id] || {};
          return (
            <div key={f.flight_id} className="vayra-card p-5 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Plane className="w-4 h-4 text-[#16849A]" />
                    <span className="font-extrabold text-[#102A43] text-lg">
                      {f.airline} {f.flight_number}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EAF4FA] text-xs font-semibold text-[#16849A] border border-[#8DB7DE]">
                      {f.status}
                    </span>
                  </div>
                  <div className="text-sm text-[#102A43]/80">
                    {f.origin} → {f.destination} · {f.date}
                  </div>
                </div>

                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#102A43]/70">Departure</label>
                    <input
                      type="time"
                      value={ed.scheduled_departure || f.scheduled_departure}
                      onChange={(e) =>
                        setEdits((p) => ({ ...p, [f.flight_id]: { ...p[f.flight_id], scheduled_departure: e.target.value } }))
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-[#8DB7DE] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#102A43]/70">Arrival</label>
                    <input
                      type="time"
                      value={ed.scheduled_arrival || f.scheduled_arrival}
                      onChange={(e) =>
                        setEdits((p) => ({ ...p, [f.flight_id]: { ...p[f.flight_id], scheduled_arrival: e.target.value } }))
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-[#8DB7DE] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#102A43]/70">Delay (mins)</label>
                    <input
                      type="number"
                      min={0}
                      max={720}
                      value={ed.delay_minutes ?? f.delay_minutes}
                      onChange={(e) =>
                        setEdits((p) => ({ ...p, [f.flight_id]: { ...p[f.flight_id], delay_minutes: e.target.value } }))
                      }
                      className="w-20 px-2.5 py-1.5 rounded-lg border border-[#8DB7DE] text-xs"
                    />
                  </div>
                  <button
                    onClick={() => handleSave(f.flight_id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#16849A] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5" /> Apply Schedule Change
                  </button>
                </div>
              </div>

              <div className="border-t border-[#D7E8F4] pt-3">
                <div className="text-xs font-bold text-[#16849A] mb-2">
                  Affected Passengers ({f.affected_count})
                </div>
                {f.affected_passengers.length === 0 ? (
                  <p className="text-xs text-[#102A43]/60">No active passengers assigned to this flight.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {f.affected_passengers.map((p) => (
                      <span
                        key={p.passenger_id}
                        className="px-2.5 py-1 rounded-lg bg-[#EAF4FA] border border-[#D7E8F4] text-xs text-[#102A43]"
                      >
                        <strong>{p.name}</strong> ({p.passenger_id} · {p.stage})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
