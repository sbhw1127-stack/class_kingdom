interface NightAtmosphereOverlayProps {
  variant?: 'plaza' | 'kingdom';
}

const NIGHT_STARS: Array<{ x: number; y: number; r: number; opacity: number }> = [
  { x: 6, y: 11, r: 1.5, opacity: 0.9 },
  { x: 13, y: 18, r: 1.1, opacity: 0.72 },
  { x: 21, y: 9, r: 1.7, opacity: 0.92 },
  { x: 29, y: 15, r: 1.1, opacity: 0.68 },
  { x: 38, y: 8, r: 1.4, opacity: 0.85 },
  { x: 47, y: 14, r: 1.2, opacity: 0.75 },
  { x: 56, y: 7, r: 1.6, opacity: 0.88 },
  { x: 64, y: 17, r: 1.1, opacity: 0.65 },
  { x: 72, y: 10, r: 1.5, opacity: 0.86 },
  { x: 80, y: 19, r: 1.1, opacity: 0.72 },
  { x: 92, y: 13, r: 1.4, opacity: 0.82 },
  { x: 17, y: 26, r: 0.95, opacity: 0.55 },
  { x: 43, y: 23, r: 1.0, opacity: 0.58 },
  { x: 69, y: 25, r: 0.95, opacity: 0.52 },
];

/**
 * Cozy Animal Crossing starry evening/night atmosphere overlay for Plaza & Kingdom backdrops.
 * Pointer-events-none and zero backdrop-filter so WebGL and hotspots stay responsive.
 */
export function NightAtmosphereOverlay({ variant = 'plaza' }: NightAtmosphereOverlayProps) {
  return (
    <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden">
      {/* Deep starry twilight sky gradient blending down into moonlit village evening */}
      <div
        className="absolute inset-0"
        style={{
          background:
            variant === 'kingdom'
              ? 'linear-gradient(180deg, rgba(10, 17, 48, 0.78) 0%, rgba(19, 31, 76, 0.44) 44%, rgba(12, 20, 48, 0.34) 100%)'
              : 'linear-gradient(180deg, rgba(10, 17, 48, 0.74) 0%, rgba(20, 32, 78, 0.38) 48%, rgba(12, 19, 44, 0.28) 100%)',
        }}
      />

      {/* Crisp Crescent Moon & Starry Sky SVG */}
      <svg
        viewBox="0 0 100 62"
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-0 w-full h-[64%]"
      >
        <defs>
          <radialGradient id={`moonHalo_${variant}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFF4BE" stopOpacity="0.46" />
            <stop offset="55%" stopColor="#D6E2FF" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#D6E2FF" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`lanternGlow_${variant}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFD882" stopOpacity="0.34" />
            <stop offset="60%" stopColor="#FFB85C" stopOpacity="0.11" />
            <stop offset="100%" stopColor="#FFB85C" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Starfield */}
        {NIGHT_STARS.map((st, idx) => (
          <circle
            key={idx}
            cx={st.x}
            cy={st.y}
            r={st.r * 0.34}
            fill="#FFFBE6"
            opacity={st.opacity}
          />
        ))}

        {/* Two subtle 4-point sparkles */}
        <path
          d="M 21 7.2 L 21.35 8.65 L 22.8 9 L 21.35 9.35 L 21 10.8 L 20.65 9.35 L 19.2 9 L 20.65 8.65 Z"
          fill="#FFF7C8"
          opacity="0.92"
        />
        <path
          d="M 56 5.4 L 56.3 6.7 L 57.6 7 L 56.3 7.3 L 56 8.6 L 55.7 7.3 L 54.4 7 L 55.7 6.7 Z"
          fill="#E8F0FF"
          opacity="0.88"
        />

        {/* Glowing Crescent Moon (top-right sky) */}
        <g transform="translate(86, 13)">
          <circle cx="0" cy="0" r="8.5" fill={`url(#moonHalo_${variant})`} />
          <path
            d="M 1.4 -3.8 A 4.1 4.1 0 1 0 1.4 3.8 A 3.25 3.25 0 1 1 1.4 -3.8 Z"
            fill="#FFF3B8"
          />
        </g>

        {/* Soft cozy warm lantern/window ambient glow along mid village/castle horizon */}
        {variant === 'kingdom' ? (
          <>
            <ellipse cx="50" cy="48" rx="18" ry="9" fill={`url(#lanternGlow_${variant})`} />
            <ellipse cx="26" cy="54" rx="10" ry="6" fill={`url(#lanternGlow_${variant})`} />
            <ellipse cx="75" cy="53" rx="10" ry="6" fill={`url(#lanternGlow_${variant})`} />
          </>
        ) : (
          <>
            <ellipse cx="18" cy="54" rx="11" ry="7" fill={`url(#lanternGlow_${variant})`} />
            <ellipse cx="50" cy="50" rx="16" ry="8" fill={`url(#lanternGlow_${variant})`} />
            <ellipse cx="82" cy="54" rx="11" ry="7" fill={`url(#lanternGlow_${variant})`} />
          </>
        )}
      </svg>
    </div>
  );
}
