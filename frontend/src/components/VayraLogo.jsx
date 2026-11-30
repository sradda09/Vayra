export function VayraLogo({ size = 'md' }) {
  const iconClass = size === 'lg' ? 'h-11 w-11' : 'h-9 w-9';
  const textClass = size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 44 44"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={iconClass}
        aria-hidden="true"
      >
        <rect width="44" height="44" rx="12" fill="#EAF4FA" stroke="#8DB7DE" strokeWidth="1.5" />
        {/* Dashed route arc */}
        <path
          d="M9 31C14 21 21 16 33 13"
          stroke="#16849A"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeDasharray="3.5 3.5"
        />
        {/* Origin & destination route nodes */}
        <circle cx="9.5" cy="31" r="2.8" fill="#16849A" />
        <circle cx="34" cy="13" r="2.3" fill="#8DB7DE" stroke="#102A43" strokeWidth="1.2" />
        {/* Crisp airplane silhouette */}
        <path
          d="M27.5 14.5L18.2 17.5L15.6 15.2L14 15.9L16 19.3L13.5 20.3L12.1 19.2L11 19.7L12.6 22.1L16.3 21.8L20.5 20.1L18.4 25.3L20.2 25.9L24 19.3L29.1 17.3C30.1 16.9 30.7 15.9 30.4 15.1C30.1 14.3 28.7 14.1 27.5 14.5Z"
          fill="#102A43"
        />
      </svg>
      <div className="leading-tight">
        <span className={`${textClass} font-extrabold tracking-tight text-[#102A43] block`}>VAYRA</span>
        <span className="text-[11px] font-medium text-[#16849A] tracking-wide block -mt-0.5">
          Together, We Fly.
        </span>
      </div>
    </div>
  );
}
