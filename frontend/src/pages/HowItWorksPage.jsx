import { Link } from 'react-router-dom';
import { ArrowRight, CarFront, CheckCircle2, PlaneTakeoff, RefreshCw, Users } from 'lucide-react';

const STEPS = [
  {
    num: '01',
    icon: PlaneTakeoff,
    title: 'Register Travel Intent',
    desc: 'Passengers enter origin, destination, date window, time preference, budget, and airport cab preference.',
  },
  {
    num: '02',
    icon: Users,
    title: 'Rule-Based Smart Grouping',
    desc: 'Compatible travellers are grouped transparently by route, flexible dates, departure window, and budget.',
  },
  {
    num: '03',
    icon: CheckCircle2,
    title: 'Simulated Airline Group Quote',
    desc: 'Demo Airways creates a group quotation with fare per seat, deposit deadline, and minimum commitment rules.',
  },
  {
    num: '04',
    icon: CarFront,
    title: 'Shared Airport Cab Pairing',
    desc: 'Confirmed passengers arriving in compatible airport windows and destination zones share right-sized vehicles.',
  },
  {
    num: '05',
    icon: RefreshCw,
    title: 'Dynamic Recovery Engine',
    desc: 'When cancellations, delays, or low demand strike, VAYRA proposes waitlist promotions, date shifts, merges, or cab updates for airline & passenger approval.',
  },
];

export function HowItWorksPage() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="max-w-3xl space-y-3">
        <span className="inline-block px-3 py-1 rounded-full bg-[#EAF4FA] text-[#16849A] text-xs font-semibold border border-[#8DB7DE]">
          End-to-End Group Travel Workflow
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#102A43]">How VAYRA Works</h1>
        <p className="text-[#102A43]/80 text-base">
          From initial travel intent to coordinated group airfare and last-mile airport rides—while keeping commitments intact through disruptions.
        </p>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
        {STEPS.map((s) => (
          <div key={s.num} className="vayra-card-soft p-6 space-y-3 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold tracking-widest text-[#16849A] bg-white px-2.5 py-1 rounded-md border border-[#D7E8F4]">
                  STEP {s.num}
                </span>
                <s.icon className="w-5 h-5 text-[#16849A]" />
              </div>
              <h2 className="text-lg font-bold text-[#102A43]">{s.title}</h2>
              <p className="text-sm text-[#102A43]/80 leading-relaxed">{s.desc}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="vayra-card p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-[#102A43]">Ready to explore the simulated portals?</h3>
          <p className="text-sm text-[#102A43]/75">
            Sign in with one-click demo accounts for Passengers or Demo Airways Operations.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/login/passenger"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EAF4FA] border border-[#8DB7DE] text-[#102A43] font-semibold text-sm"
          >
            Passenger Login
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/login/airline"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#16849A] text-white font-semibold text-sm"
          >
            Airline Login
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
