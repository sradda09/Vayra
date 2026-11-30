import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CarFront,
  CheckCircle2,
  Plane,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { VayraLogo } from '../components/VayraLogo';

export function LandingPage() {
  return (
    <div className="bg-white">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-18 lg:pb-20">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EAF4FA] border border-[#8DB7DE]/60 text-xs font-semibold text-[#16849A]">
              <Plane className="w-3.5 h-3.5" />
              <span>VAYRA – Together, We Fly.</span>
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#102A43] leading-[1.12]">
              Your Journey Is Better Together.
            </h1>

            <p className="text-lg text-[#102A43]/80 max-w-2xl leading-relaxed">
              VAYRA connects travellers heading along similar routes and dates to form compatible flight groups, unlock coordinated airline group fare quotations, share airport cabs, and keep groups intact when delays or cancellations happen.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/login/passenger"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#16849A] hover:bg-[#126f82] text-white font-semibold shadow-sm transition-colors"
              >
                Find My Travel Group
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/how-it-works"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#EAF4FA] hover:bg-[#dbeefa] text-[#102A43] font-semibold border border-[#8DB7DE] transition-colors"
              >
                How It Works
              </Link>
            </div>

            {/* Dual Role Entry Points */}
            <div className="pt-4 border-t border-[#D7E8F4]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#16849A] mb-3">
                Simulated Portal Access
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  to="/login/passenger"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-[#EAF4FA] text-[#102A43] font-semibold text-sm border border-[#8DB7DE] transition-colors"
                >
                  <Users className="w-4 h-4 text-[#16849A]" />
                  Continue as Passenger
                </Link>
                <Link
                  to="/login/airline"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-[#EAF4FA] text-[#102A43] font-semibold text-sm border border-[#102A43]/25 transition-colors"
                >
                  <ShieldCheck className="w-4 h-4 text-[#16849A]" />
                  Continue as Airline (Demo Airways)
                </Link>
              </div>
            </div>
          </div>

          {/* Right Overview Card */}
          <div className="lg:col-span-5">
            <div className="vayra-card-soft p-6 sm:p-8 space-y-5">
              <div className="flex items-center justify-between">
                <VayraLogo size="md" />
                <span className="px-2.5 py-1 rounded-full bg-white text-[#16849A] text-xs font-semibold border border-[#8DB7DE]">
                  Core USP
                </span>
              </div>
              <p className="text-xl font-bold text-[#102A43]">
                Not just forming groups. Keeping them together.
              </p>
              <div className="space-y-3">
                {[
                  {
                    icon: Users,
                    title: 'Privacy-First Group Demand',
                    desc: 'Travellers see anonymous aggregate demand (“7 of 10 interested”)—never personal details.',
                  },
                  {
                    icon: CheckCircle2,
                    title: 'Coordinated Group Quotes',
                    desc: 'Demo Airways issues transparent simulated group fares and tracks per-seat commitments.',
                  },
                  {
                    icon: RefreshCw,
                    title: 'Dynamic Recovery Engine',
                    desc: 'Waitlist, date shifts, group merges, and cab recalculations—always airline-approved.',
                  },
                  {
                    icon: CarFront,
                    title: 'Shared Airport Cabs',
                    desc: 'Confirmed travellers arriving in the same window share last-mile rides cleanly.',
                  },
                ].map((item) => (
                  <div key={item.title} className="bg-white rounded-xl p-3.5 border border-[#D7E8F4] flex gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[#EAF4FA] flex items-center justify-center shrink-0">
                      <item.icon className="w-4.5 h-4.5 text-[#16849A]" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-[#102A43]">{item.title}</div>
                      <div className="text-xs text-[#102A43]/75 mt-0.5">{item.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
