interface LogoProps {
  size?: number
  withWordmark?: boolean
}

/**
 * Original X-inspired PrashtechXAI mark: two interlocking forest strokes with a
 * coral spark at the crossing. Drawn from scratch — not derived from any brand.
 */
export function Logo({ size = 36, withWordmark = false }: LogoProps) {
  return (
    <div className="flex items-center gap-3">
      <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label="PrashtechXAI logo">
        <defs>
          <linearGradient id="pxg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#3d5c4c" />
            <stop offset="100%" stopColor="#203529" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="44" height="44" rx="12" fill="url(#pxg)" />
        <path d="M13 13 L24 24 L13 35" stroke="#f3fadb" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M35 13 L24 24 L35 35" stroke="#f3fadb" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity="0.55" />
        <circle cx="24" cy="24" r="4.2" fill="#ff7f50" />
      </svg>
      {withWordmark && (
        <div className="leading-tight">
          <div className="text-base font-bold tracking-tight text-cream">PrashtechXAI</div>
          <div className="text-[11px] text-cream/60">Intelligence Beyond Limits.</div>
        </div>
      )}
    </div>
  )
}
