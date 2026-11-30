import { CheckCircle2, Circle } from 'lucide-react';

const STAGES = [
  'Interested',
  'Matched',
  'Feasible',
  'Quotation Received',
  'Accepted',
  'Confirmed',
];

export function CommitmentPipeline({ currentStage }) {
  if (currentStage === 'Cancelled' || currentStage === 'Waitlisted') {
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#EAF4FA] border border-[#8DB7DE] text-[#102A43]">
        <span>Stage:</span>
        <span className={currentStage === 'Cancelled' ? 'text-rose-700' : 'text-amber-700'}>
          {currentStage}
        </span>
      </div>
    );
  }

  const activeIndex = STAGES.indexOf(currentStage);

  return (
    <div className="w-full overflow-x-auto py-1">
      <div className="flex items-center gap-1.5 min-w-[760px]">
        {STAGES.map((stage, idx) => {
          const reached = activeIndex >= idx;
          const isCurrent = idx === activeIndex;
          return (
            <div key={stage} className="flex items-center flex-1 min-w-0">
              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border w-full justify-center whitespace-nowrap ${
                  isCurrent
                    ? 'bg-[#16849A] text-white border-[#16849A] font-semibold shadow-xs'
                    : reached
                    ? 'bg-[#EAF4FA] text-[#102A43] border-[#8DB7DE]'
                    : 'bg-white text-slate-400 border-slate-200'
                }`}
              >
                {reached ? (
                  <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${isCurrent ? 'text-white' : 'text-[#16849A]'}`} />
                ) : (
                  <Circle className="w-3.5 h-3.5 shrink-0 text-slate-300" />
                )}
                <span>{stage}</span>
              </div>
              {idx < STAGES.length - 1 && (
                <div className={`w-3 h-0.5 shrink-0 mx-0.5 ${reached ? 'bg-[#8DB7DE]' : 'bg-slate-200'}`} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
