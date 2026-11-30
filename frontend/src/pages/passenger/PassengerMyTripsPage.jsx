import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CarFront,
  Check,
  Plane,
  ShieldCheck,
  X,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { CommitmentPipeline } from '../../components/CommitmentPipeline';
import { useAuth } from '../../context/AuthContext';

export function PassengerMyTripsPage() {
  const { token, user } = useAuth();
  const [trips, setTrips] = useState([]);
  const [proposals, setProposals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [tripsRes, propsRes] = await Promise.all([
        apiRequest('/api/passenger/trips', { token }),
        apiRequest('/api/passenger/proposals', { token }),
      ]);
      setTrips(tripsRes.trips || []);
      setProposals(propsRes.proposals || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token]);

  const handleQuoteDecision = async (quotationId, passengerId, decision) => {
    setFeedback('');
    try {
      await apiRequest(`/api/passenger/quotations/${quotationId}/respond`, {
        method: 'POST',
        token,
        body: { decision, passenger_id: passengerId },
      });
      setFeedback(`Simulated quotation ${decision}ed successfully.`);
      await loadData();
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const handleCancelOwn = async (passengerId) => {
    setFeedback('');
    try {
      await apiRequest(`/api/passenger/bookings/${passengerId}/cancel`, {
        method: 'POST',
        token,
      });
      setFeedback(`Booking ${passengerId} cancelled (recorded by ${user.name}).`);
      await loadData();
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const handleProposalRespond = async (proposalId, decision) => {
    setFeedback('');
    try {
      await apiRequest(`/api/passenger/proposals/${proposalId}/respond`, {
        method: 'POST',
        token,
        body: { decision },
      });
      setFeedback(`Proposed change ${decision}.`);
      await loadData();
    } catch (err) {
      setFeedback(err.message);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#16849A]">
            My Bookings Only · Strict Ownership Enforced
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102A43]">My Trips & Shared Rides</h1>
          <p className="text-sm text-[#102A43]/75">
            Track your commitment stage, respond to simulated group fare quotes, review proposed recovery changes, and view your anonymised shared cab.
          </p>
        </div>
      </div>

      {feedback && (
        <div className="vayra-card-soft px-4 py-3 text-sm font-semibold text-[#102A43] border-[#16849A]">
          {feedback}
        </div>
      )}

      {/* Proposed Changes from Airline Recovery Engine */}
      {proposals.length > 0 && (
        <div className="vayra-card-soft p-5 space-y-3 border-[#16849A]">
          <div className="flex items-center gap-2 text-[#102A43] font-bold">
            <AlertCircle className="w-5 h-5 text-[#16849A]" />
            <span>Proposed Changes Requiring Your Decision</span>
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            {proposals.map((prop) => (
              <div key={prop.proposal_id} className="bg-white rounded-xl p-4 border border-[#D7E8F4] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-[#EAF4FA] text-[#16849A] text-xs font-bold">
                    {prop.change_type}
                  </span>
                  <span className="text-xs font-semibold text-[#102A43]/70 capitalize">
                    Status: {prop.passenger_status}
                  </span>
                </div>
                <div className="text-sm font-bold text-[#102A43]">{prop.title}</div>
                <p className="text-xs text-[#102A43]/80">{prop.description}</p>
                {prop.passenger_status === 'pending' && (
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => handleProposalRespond(prop.proposal_id, 'accepted')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#16849A] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" /> Accept Change
                    </button>
                    <button
                      onClick={() => handleProposalRespond(prop.proposal_id, 'rejected')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#8DB7DE] text-[#102A43] text-xs font-semibold cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="vayra-card p-8 text-center text-sm text-[#102A43]/70">Loading your trips...</div>
      ) : trips.length === 0 ? (
        <div className="vayra-card p-8 text-center text-sm text-[#102A43]/70">You have no bookings yet.</div>
      ) : (
        <div className="space-y-6">
          {trips.map(({ booking, group, flight, quotation, shared_cab }) => (
            <div key={booking.passenger_id} className="vayra-card p-6 space-y-5">
              {/* Header */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-[#16849A]">{booking.passenger_id}</span>
                    <span className="text-xs text-[#102A43]/60">· {booking.travellers_count} seat(s)</span>
                    {flight && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EAF4FA] text-xs font-semibold text-[#102A43]">
                        <Plane className="w-3 h-3 text-[#16849A]" />
                        {flight.airline} {flight.flight_number} ({flight.scheduled_departure} → {flight.scheduled_arrival}
                        {flight.delay_minutes > 0 ? `, +${flight.delay_minutes}m delay` : ''})
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl font-extrabold text-[#102A43] mt-1">
                    {booking.origin} → {booking.destination} · {booking.travel_date}
                  </h2>
                  <p className="text-xs text-[#102A43]/75">
                    Window: {booking.time_preference} · Drop zone: {booking.final_destination}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {booking.stage !== 'Cancelled' ? (
                    <button
                      onClick={() => handleCancelOwn(booking.passenger_id)}
                      className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer"
                    >
                      Cancel My Booking
                    </button>
                  ) : (
                    <span className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                      Cancelled by {booking.cancelled_by}
                    </span>
                  )}
                </div>
              </div>

              {/* Commitment Stage Pipeline */}
              <CommitmentPipeline currentStage={booking.stage} />

              <div className="grid md:grid-cols-3 gap-4">
                {/* Anonymous Group Status */}
                <div className="vayra-card-soft p-4 space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#16849A]">
                    Travel Group Status
                  </div>
                  {group ? (
                    <>
                      <div className="text-sm font-bold text-[#102A43]">{group.group_id}</div>
                      <div className="text-xs text-[#102A43]/80">
                        {group.interested_count} of {group.max_group_size} seats interested · Min {group.min_group_size}
                      </div>
                      <div className="text-xs font-semibold text-[#16849A]">
                        Status: {group.status} ({group.feasibility})
                      </div>
                      {group.release_reason && (
                        <div className="text-xs text-rose-700 font-medium">Reason: {group.release_reason}</div>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-[#102A43]/75">Awaiting group match on this route.</p>
                  )}
                </div>

                {/* Quotation Card */}
                <div className="vayra-card-soft p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#16849A]">
                      Group Quotation
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white text-[10px] font-bold text-[#102A43] border border-[#8DB7DE]">
                      Simulated
                    </span>
                  </div>
                  {quotation ? (
                    <>
                      <div className="text-lg font-extrabold text-[#102A43]">
                        ₹{quotation.fare_per_seat.toLocaleString()}{' '}
                        <span className="text-xs font-medium text-[#102A43]/70">/ seat</span>
                      </div>
                      <div className="text-xs text-[#102A43]/80">
                        {quotation.airline} · Deposit by {quotation.deposit_deadline}
                      </div>
                      <div className="text-[11px] text-[#102A43]/70">{quotation.group_rules}</div>
                      <div className="text-xs font-semibold text-[#16849A]">
                        Your Response: {quotation.my_response}
                      </div>
                      {booking.stage !== 'Cancelled' && quotation.my_response !== 'Accepted' && (
                        <div className="flex gap-2 pt-1">
                          <button
                            onClick={() => handleQuoteDecision(quotation.quotation_id, booking.passenger_id, 'accept')}
                            className="px-3 py-1.5 rounded-lg bg-[#16849A] text-white text-xs font-semibold cursor-pointer"
                          >
                            Accept Quote
                          </button>
                          <button
                            onClick={() => handleQuoteDecision(quotation.quotation_id, booking.passenger_id, 'decline')}
                            className="px-3 py-1.5 rounded-lg bg-white border border-[#8DB7DE] text-[#102A43] text-xs font-semibold cursor-pointer"
                          >
                            Decline
                          </button>
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-[#102A43]/75">No active simulated quote issued for this group yet.</p>
                  )}
                </div>

                {/* Shared Airport Cab Card (Strictly Anonymised) */}
                <div className="vayra-card-soft p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#16849A]">
                      <CarFront className="w-3.5 h-3.5" /> Shared Airport Cab
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#102A43] bg-white px-2 py-0.5 rounded border border-[#8DB7DE]">
                      <ShieldCheck className="w-3 h-3 text-[#16849A]" /> Anonymised
                    </span>
                  </div>
                  {shared_cab ? (
                    <>
                      <div className="text-sm font-bold text-[#102A43]">
                        {shared_cab.vehicle_type} · ₹{shared_cab.cost_per_person}/person{' '}
                        <span className="text-[11px] font-normal">(illustrative)</span>
                      </div>
                      <div className="text-xs text-[#102A43]/80">
                        Zone: {shared_cab.zone} · Pickup: {shared_cab.pickup_window}
                      </div>
                      <div className="text-xs font-semibold text-[#16849A]">{shared_cab.status}</div>
                      <div className="space-y-1 pt-1">
                        {shared_cab.riders.map((r, i) => (
                          <div
                            key={i}
                            className="flex items-center justify-between bg-white px-2.5 py-1 rounded-lg border border-[#D7E8F4] text-xs"
                          >
                            <span className="font-semibold text-[#102A43]">{r.label}</span>
                            <span className="text-[#102A43]/75">Arrives {r.arrival_time}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-[#102A43]/75">
                      {booking.cab_required
                        ? 'Shared ride assigns automatically once your booking is Accepted/Confirmed.'
                        : 'Cab matching not requested for this trip.'}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
