// Todwai mascot: a frog peeking out of a wallet (same drawing as app/icon.svg)
export default function Logo({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 200 200" className={className}>
      <rect width="200" height="200" rx="44" fill="#7BE3F5"/>
      <rect x="46" y="62" width="108" height="80" rx="38" fill="#8FE36B" stroke="#0E1117" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="70" cy="66" r="25" fill="#8FE36B" stroke="#0E1117" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="70" cy="66" r="14.000000000000002" fill="#FFFFFF"/>
      <circle cx="70" cy="67" r="9" fill="#0E1117"/>
      <circle cx="73.0" cy="64.0" r="3.0" fill="#FFFFFF"/>
      <circle cx="130" cy="66" r="25" fill="#8FE36B" stroke="#0E1117" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="130" cy="66" r="14.000000000000002" fill="#FFFFFF"/>
      <circle cx="130" cy="67" r="9" fill="#0E1117"/>
      <circle cx="133.0" cy="64.0" r="3.0" fill="#FFFFFF"/>
      <path d="M82 98q18 14 36 0" fill="none" stroke="#0E1117" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/>
      <ellipse cx="66" cy="98" rx="10" ry="6" fill="#FF9B9B"/>
      <ellipse cx="134" cy="98" rx="10" ry="6" fill="#FF9B9B"/>
      <rect x="28" y="112" width="144" height="66" rx="16" fill="#B9764A" stroke="#0E1117" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M38 124h124" stroke="#FFFFFF" strokeWidth="4" strokeDasharray="8 9" opacity=".6"/>
      <rect x="134" y="132" width="40" height="28" rx="10" fill="#9A5E38" stroke="#0E1117" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="150" cy="146" r="6" fill="#FFD84D"/>
      <ellipse cx="62" cy="114" rx="15" ry="11" fill="#8FE36B" stroke="#0E1117" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/>
      <ellipse cx="122" cy="114" rx="15" ry="11" fill="#8FE36B" stroke="#0E1117" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}
