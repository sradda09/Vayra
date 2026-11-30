import { useEffect, useState } from 'react';
import { CarFront, CheckCircle2, RefreshCw } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export function AirlineCabsPage() {
  const { token } = useAuth();
  const [cabs, setCabs] = useState([]);
  const [feedback, setFeedback] = useState('');

  const loadCabs = async () => {
    const res = await apiRequest('/api/airline/cabs', { token });
    setCabs(res.cabs || []);
  };

  useEffect(() => {
    loadCabs();
  }, [token]);

  const handleFindSharedRides = async () => {
    setFeedback('');
    const res = await apiRequest('/api/airline/cabs/match', { method: 'POST', token });
    setCabs(res.cabs || []);
    setFeedback(`Recalculated shared airport rides: ${res.cabs.length} vehicle group(s) paired.`);
  };

  const handleConfirmRide = async (cabId) => {
    setFeedback('');
    await apiRequest('/api/airline/cabs/confirm', {
      method: 'POST',
      token,
      body: { cab_id: cabId },
    });
    setFeedback(`Shared ride ${cabId} confirmed (Demo) and riders notified.`);
    await loadCabs();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#16849A]">
            Last-Mile Coordination · Full Airline View
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102A43]">Shared Airport Cabs</h1>
          <p className="text-sm text-[#102A43]/75">
            Confirmed passengers paired by arrival airport, arrival window, destination zone, and luggage capacity.
          </p>
        </div>

        <button
          onClick={handleFindSharedRides}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16849A] hover:bg-[#126f82] text-white text-sm font-semibold cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          Find Shared Ride
        </button>
      </div>

      {feedback && (
        <div className="vayra-card-soft px-4 py-3 text-sm font-semibold text-[#102A43] border-[#16849A]">
          {feedback}
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-5">
        {cabs.map((c) => (
          <div key={c.cab_id} className="vayra-card p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <CarFront className="w-4.5 h-4.5 text-[#16849A]" />
                  <span className="text-xs font-bold text-[#16849A]">{c.cab_id}</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#EAF4FA] text-[11px] font-semibold text-[#102A43] border border-[#8DB7DE]">
                    {c.status}
                  </span>
                </div>
                <h2 className="text-lg font-extrabold text-[#102A43] mt-1">
                  {c.airport} Airport → {c.zone}
                </h2>
                <p className="text-xs text-[#102A43]/75">
                  {c.arrival_date} · Pickup window: {c.pickup_window}
                </p>
              </div>
              <div className="text-right">
                <div className="text-xl font-extrabold text-[#102A43]">₹{c.cost_per_person}</div>
                <div className="text-[11px] text-[#102A43]/70">per person (illustrative)</div>
              </div>
            </div>

            <div className="vayra-card-soft p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span>
                Suggested Vehicle: <strong>{c.vehicle_type}</strong>
              </span>
              <span>
                Seats: <strong>{c.occupied_seats}/{c.seat_capacity}</strong> · Luggage:{' '}
                <strong>{c.total_luggage}/{c.luggage_capacity}</strong>
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-[#16849A]">Confirmed Riders (Full Airline Manifest)</div>
              {c.riders.map((r) => (
                <div
                  key={r.passenger_id}
                  className="flex items-center justify-between bg-[#EAF4FA]/50 px-3 py-2 rounded-lg border border-[#D7E8F4] text-xs"
                >
                  <div>
                    <span className="font-bold text-[#102A43]">{r.name}</span>{' '}
                    <span className="text-[#102A43]/70">({r.phone})</span>
                    <div className="text-[11px] text-[#102A43]/75">
                      Drop: {r.final_destination} · Flight {r.flight_code}
                    </div>
                  </div>
                  <div className="text-right font-semibold text-[#16849A]">
                    Arr {r.arrival_time}
                    <div className="text-[11px] text-[#102A43]/70">{r.travellers_count} seat(s)</div>
                  </div>
                </div>
              ))}
            </div>

            {c.status !== 'Confirmed (Demo)' && (
              <button
                onClick={() => handleConfirmRide(c.cab_id)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#16849A] hover:bg-[#126f82] text-white text-xs font-semibold cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Confirm Ride (Demo)
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
