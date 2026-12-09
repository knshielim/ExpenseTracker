/** Original inline illustrations. Colours come from theme tokens so they adapt to light/dark and accents. */
const P = 'rgb(var(--brand-500))';
const P2 = 'rgb(var(--brand-200))';
const SUN = 'rgb(var(--sun))';
const SURF = 'rgb(var(--surface-3))';
const LINE = 'rgb(var(--border-strong))';

export function PocketIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 120" className={className} aria-hidden>
      <ellipse cx="80" cy="108" rx="56" ry="6" fill={SURF} />
      <path d="M38 40h84v26a42 42 0 0 1-84 0z" fill={P2} opacity=".55" />
      <path
        d="M38 40h84v26a42 42 0 0 1-84 0z"
        fill="none"
        stroke={P}
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path d="M46 48h68" stroke={P} strokeWidth="2" strokeDasharray="4 5" strokeLinecap="round" />
      <circle cx="80" cy="24" r="12" fill={SUN} />
      <path d="M75 24h10" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <circle cx="58" cy="14" r="5" fill={SUN} opacity=".5" />
      <circle cx="104" cy="12" r="3.5" fill={SUN} opacity=".4" />
      <path d="M66 70c4 5 24 5 28 0" stroke={P} strokeWidth="4" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function SproutIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 120" className={className} aria-hidden>
      <ellipse cx="80" cy="108" rx="50" ry="6" fill={SURF} />
      <path d="M58 78h44l-6 28H64z" fill={SUN} opacity=".85" />
      <rect x="54" y="72" width="52" height="10" rx="4" fill={SUN} />
      <path d="M80 72V40" stroke={P} strokeWidth="4" strokeLinecap="round" />
      <path d="M80 52c-16 0-24-10-24-22 14 0 24 8 24 22z" fill={P} />
      <path d="M80 44c0-14 10-24 26-24 0 14-10 24-26 24z" fill={P2} stroke={P} strokeWidth="3" />
      <circle cx="122" cy="34" r="6" fill="none" stroke={LINE} strokeWidth="2" />
      <circle cx="36" cy="50" r="4" fill={P2} />
    </svg>
  );
}

export function SearchIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 120" className={className} aria-hidden>
      <ellipse cx="80" cy="108" rx="50" ry="6" fill={SURF} />
      <rect x="40" y="22" width="64" height="78" rx="10" fill={SURF} stroke={LINE} strokeWidth="2" />
      <rect x="52" y="38" width="40" height="6" rx="3" fill={LINE} />
      <rect x="52" y="52" width="28" height="6" rx="3" fill={LINE} />
      <rect x="52" y="66" width="34" height="6" rx="3" fill={LINE} />
      <circle cx="104" cy="66" r="20" fill="rgb(var(--surface))" stroke={P} strokeWidth="5" />
      <path d="M118 80l14 14" stroke={P} strokeWidth="7" strokeLinecap="round" />
      <path d="M96 62a8 8 0 0 1 8-6" stroke={P2} strokeWidth="3" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function CalendarIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 120" className={className} aria-hidden>
      <ellipse cx="80" cy="108" rx="50" ry="6" fill={SURF} />
      <rect
        x="36"
        y="24"
        width="88"
        height="76"
        rx="12"
        fill="rgb(var(--surface))"
        stroke={LINE}
        strokeWidth="2"
      />
      <rect x="36" y="24" width="88" height="20" rx="10" fill={P} />
      <rect x="54" y="16" width="6" height="16" rx="3" fill={P} />
      <rect x="100" y="16" width="6" height="16" rx="3" fill={P} />
      {[0, 1, 2, 3].map((c) =>
        [0, 1].map((r) => (
          <rect
            key={`${c}-${r}`}
            x={48 + c * 18}
            y={54 + r * 18}
            width="10"
            height="10"
            rx="3"
            fill={c === 2 && r === 1 ? SUN : SURF}
          />
        )),
      )}
    </svg>
  );
}

export function ChartIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 120" className={className} aria-hidden>
      <ellipse cx="80" cy="108" rx="54" ry="6" fill={SURF} />
      <rect x="40" y="64" width="16" height="36" rx="4" fill={P2} />
      <rect x="64" y="48" width="16" height="52" rx="4" fill={P} opacity=".7" />
      <rect x="88" y="34" width="16" height="66" rx="4" fill={P} />
      <rect x="112" y="56" width="16" height="44" rx="4" fill={SUN} />
      <path
        d="M38 58l26-16 24 8 30-26"
        stroke={SUN}
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="118" cy="24" r="5" fill={SUN} />
    </svg>
  );
}

export function TrophyIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 120" className={className} aria-hidden>
      <ellipse cx="80" cy="108" rx="44" ry="6" fill={SURF} />
      <path d="M56 20h48v24a24 24 0 0 1-48 0z" fill={SUN} />
      <path
        d="M56 28H42a14 14 0 0 0 14 18M104 28h14a14 14 0 0 1-14 18"
        stroke={SUN}
        strokeWidth="5"
        fill="none"
      />
      <rect x="74" y="66" width="12" height="18" fill={SUN} opacity=".8" />
      <rect x="60" y="84" width="40" height="14" rx="4" fill={P} />
      <path
        d="M72 36l6 6 12-12"
        stroke="#fff"
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="34" cy="20" r="3" fill={P} />
      <circle cx="128" cy="14" r="4" fill={P2} />
      <path d="M132 40l4 4M30 44l-4 4" stroke={P} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Small decorative illustration for the monthly summary strip */
export function CoinsIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 80" className={className} aria-hidden>
      <ellipse cx="60" cy="72" rx="44" ry="5" fill={SURF} />
      <rect x="22" y="44" width="32" height="26" rx="4" fill={P2} />
      <rect x="58" y="28" width="32" height="42" rx="4" fill={P} opacity=".85" />
      <circle cx="96" cy="22" r="12" fill={SUN} />
      <path d="M91 22h10" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <path
        d="M26 40l20-14 16 6 22-18"
        stroke={P}
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
