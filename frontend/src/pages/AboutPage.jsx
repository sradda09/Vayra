import { ShieldCheck, Lock, RefreshCw, Layers } from 'lucide-react';

export function AboutPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="space-y-3">
        <span className="inline-block px-3 py-1 rounded-full bg-[#EAF4FA] text-[#16849A] text-xs font-semibold border border-[#8DB7DE]">
          About VAYRA
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#102A43]">
          Not Just Forming Groups. Keeping Them Together.
        </h1>
        <p className="text-[#102A43]/80 text-base leading-relaxed max-w-3xl">
          Traditional group bookings collapse the moment a few passengers cancel or a flight shifts. VAYRA combines transparent rule-based grouping, simulated airline quotation tracking, anonymised shared airport cabs, and an interactive Dynamic Recovery Engine.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-5">
        <div className="vayra-card-soft p-6 space-y-2">
          <div className="flex items-center gap-2 text-[#16849A] font-bold">
            <Lock className="w-5 h-5" />
            <span>Strict Role & Ownership Separation</span>
          </div>
          <p className="text-sm text-[#102A43]/80">
            Passengers see only their own trips, notifications, anonymous route demand, and anonymised co-riders (“Rider 1, Rider 2”). Airline operators manage groups, quotations, flights, and recovery proposals.
          </p>
        </div>

        <div className="vayra-card-soft p-6 space-y-2">
          <div className="flex items-center gap-2 text-[#16849A] font-bold">
            <RefreshCw className="w-5 h-5" />
            <span>Human-Approved Recovery</span>
          </div>
          <p className="text-sm text-[#102A43]/80">
            Confirmed bookings are never silently mutated. Recovery plans are proposed by the engine, approved by Demo Airways, and accepted or rejected by affected passengers.
          </p>
        </div>

        <div className="vayra-card p-6 space-y-2">
          <div className="flex items-center gap-2 text-[#16849A] font-bold">
            <Layers className="w-5 h-5" />
            <span>Transparent Optimization</span>
          </div>
          <p className="text-sm text-[#102A43]/80">
            Matching uses deterministic rules (route, flexible date overlap, departure window, budget) and OR-Tools constraint matching—no black-box claims.
          </p>
        </div>

        <div className="vayra-card p-6 space-y-2">
          <div className="flex items-center gap-2 text-[#16849A] font-bold">
            <ShieldCheck className="w-5 h-5" />
            <span>Simulated Prototype Disclosure</span>
          </div>
          <p className="text-sm text-[#102A43]/80">
            All logins, fares, Demo Airways schedules, quotations, cab pairings, and revenue assumptions in this application are simulated for demonstration.
          </p>
        </div>
      </div>
    </div>
  );
}
