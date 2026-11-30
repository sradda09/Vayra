import { useState } from 'react';
import { Briefcase, Calculator, CarFront, Plane, Users } from 'lucide-react';

export function AirlineBusinessModelPage() {
  const [monthlyPassengers, setMonthlyPassengers] = useState(2500);
  const [agentSharePct, setAgentSharePct] = useState(20);
  const [cabAttachPct, setCabAttachPct] = useState(65);

  const feePerConfirmedPassenger = 300; // Illustrative assumption (₹300)
  const agentCommissionPerReferredPax = 120; // Illustrative assumption
  const cabCommissionPerRide = 80; // Illustrative assumption

  const platformFeeRevenue = monthlyPassengers * feePerConfirmedPassenger;
  const agentRevenue = Math.round((monthlyPassengers * (agentSharePct / 100)) * agentCommissionPerReferredPax);
  const estimatedCabRides = Math.round((monthlyPassengers * (cabAttachPct / 100)) / 2.5);
  const cabRevenue = estimatedCabRides * cabCommissionPerRide;
  const totalMonthly = platformFeeRevenue + agentRevenue + cabRevenue;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#16849A]">
          Illustrative Commercial Framework (Simulated Assumptions)
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#102A43]">VAYRA Business Model</h1>
      </div>

      {/* Stakeholder Benefits */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            icon: Users,
            title: 'Travellers',
            points: [
              'Group airfare savings without coordinating manually',
              'Shared last-mile airport cab cost reduction',
              'Resilient recovery options during delays or cancellations',
            ],
          },
          {
            icon: Plane,
            title: 'Airlines (Demo Airways)',
            points: [
              'Predictable load consolidation on key routes',
              'Higher group retention via Dynamic Recovery Engine',
              'Reduced ad-hoc group desk manual overhead',
            ],
          },
          {
            icon: Briefcase,
            title: 'Travel Agents',
            points: [
              'Channel referral commissions on group seats',
              'Structured commitment tracking and quotation workflow',
              'Automated fallback proposals instead of lost bookings',
            ],
          },
          {
            icon: CarFront,
            title: 'Cab Partners',
            points: [
              'Pre-clustered airport arrival waves & zones',
              'Higher seat utilization via Sedan/SUV/Van matching',
              'Lower idle airport waiting time',
            ],
          },
        ].map((card) => (
          <div key={card.title} className="vayra-card p-5 space-y-3">
            <div className="flex items-center gap-2 text-[#16849A] font-bold">
              <card.icon className="w-5 h-5" />
              <h2 className="text-[#102A43]">{card.title}</h2>
            </div>
            <ul className="space-y-1.5 text-xs text-[#102A43]/80">
              {card.points.map((pt) => (
                <li key={pt} className="flex items-start gap-1.5">
                  <span className="text-[#16849A] font-bold">•</span>
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {/* Revenue Streams & Calculator */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 vayra-card-soft p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-[#102A43]">Core Revenue Streams</h2>
          <div className="space-y-3 text-sm">
            <div className="bg-white p-3.5 rounded-xl border border-[#D7E8F4]">
              <div className="font-bold text-[#102A43]">1. Fee per Confirmed Passenger</div>
              <p className="text-xs text-[#102A43]/75 mt-0.5">
                Illustrative assumption: ₹300 per confirmed passenger seat ticketed through VAYRA.
              </p>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-[#D7E8F4]">
              <div className="font-bold text-[#102A43]">2. Agent Referral Commission</div>
              <p className="text-xs text-[#102A43]/75 mt-0.5">
                Illustrative assumption: ₹120 per agent-originated confirmed passenger.
              </p>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-[#D7E8F4]">
              <div className="font-bold text-[#102A43]">3. Shared Cab Ride Commission</div>
              <p className="text-xs text-[#102A43]/75 mt-0.5">
                Illustrative assumption: ₹80 per completed shared airport cab cluster.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 vayra-card p-6 space-y-5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Calculator className="w-5 h-5 text-[#16849A]" />
              <h2 className="text-lg font-extrabold text-[#102A43]">Illustrative Revenue Calculator</h2>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#EAF4FA] text-xs font-semibold text-[#16849A] border border-[#8DB7DE]">
              Assumption: ₹300 / confirmed passenger
            </span>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#102A43] mb-1">
                Confirmed Passengers / Month
              </label>
              <input
                type="number"
                min={100}
                step={100}
                value={monthlyPassengers}
                onChange={(e) => setMonthlyPassengers(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-xl border border-[#8DB7DE] text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#102A43] mb-1">
                Agent Referral Share (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={agentSharePct}
                onChange={(e) => setAgentSharePct(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-xl border border-[#8DB7DE] text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#102A43] mb-1">
                Cab Opt-In Rate (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={cabAttachPct}
                onChange={(e) => setCabAttachPct(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-xl border border-[#8DB7DE] text-sm font-bold"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-4 gap-3 pt-2">
            <div className="vayra-card-soft p-3.5">
              <div className="text-[11px] font-semibold text-[#102A43]/70">Passenger Fees (₹300/pax)</div>
              <div className="text-lg font-extrabold text-[#102A43]">₹{platformFeeRevenue.toLocaleString()}</div>
            </div>
            <div className="vayra-card-soft p-3.5">
              <div className="text-[11px] font-semibold text-[#102A43]/70">Agent Commissions</div>
              <div className="text-lg font-extrabold text-[#102A43]">₹{agentRevenue.toLocaleString()}</div>
            </div>
            <div className="vayra-card-soft p-3.5">
              <div className="text-[11px] font-semibold text-[#102A43]/70">Cab Commissions ({estimatedCabRides} rides)</div>
              <div className="text-lg font-extrabold text-[#102A43]">₹{cabRevenue.toLocaleString()}</div>
            </div>
            <div className="bg-[#16849A] text-white rounded-2xl p-3.5">
              <div className="text-[11px] font-semibold text-white/85">Illustrative Monthly Total</div>
              <div className="text-xl font-extrabold">₹{totalMonthly.toLocaleString()}</div>
            </div>
          </div>
          <p className="text-[11px] text-[#102A43]/65">
            Note: All unit fees (₹300/confirmed passenger, ₹120 agent commission, ₹80 cab commission) are illustrative modelling assumptions only.
          </p>
        </div>
      </div>
    </div>
  );
}
