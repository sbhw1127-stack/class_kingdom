import type { FlagEmblem, FlagPattern } from '../types/kingdom';

interface KingdomFlagProps {
  primary: string;
  secondary: string;
  pattern: FlagPattern;
  emblem: FlagEmblem;
  className?: string;
}

export function KingdomFlag({ primary, secondary, pattern, emblem, className = 'w-14 h-10' }: KingdomFlagProps) {
  return (
    <svg
      viewBox="0 0 120 80"
      className={`${className} rounded-lg overflow-hidden shadow-xs ring-1 ring-black/10 shrink-0`}
      role="img"
      aria-label="학급왕국 국기"
    >
      <rect width="120" height="80" fill={primary} />

      {pattern === 'horizontal' && (
        <>
          <rect y="26" width="120" height="28" fill={secondary} opacity="0.92" />
          <rect y="24" width="120" height="2" fill="#FFFFFF" opacity="0.45" />
          <rect y="54" width="120" height="2" fill="#FFFFFF" opacity="0.45" />
        </>
      )}

      {pattern === 'vertical' && (
        <>
          <rect x="40" width="40" height="80" fill={secondary} opacity="0.92" />
          <rect x="38" width="2" height="80" fill="#FFFFFF" opacity="0.45" />
          <rect x="80" width="2" height="80" fill="#FFFFFF" opacity="0.45" />
        </>
      )}

      {pattern === 'diagonal' && (
        <>
          <polygon points="0,80 120,0 120,26 26,80" fill={secondary} opacity="0.92" />
          <polygon points="0,54 94,0 120,0 0,80" fill={secondary} opacity="0.22" />
        </>
      )}

      {pattern === 'nordic' && (
        <>
          <rect x="34" width="14" height="80" fill="#FFFFFF" opacity="0.9" />
          <rect y="33" width="120" height="14" fill="#FFFFFF" opacity="0.9" />
          <rect x="37" width="8" height="80" fill={secondary} />
          <rect y="36" width="120" height="8" fill={secondary} />
        </>
      )}

      {/* Center Heraldic Emblem Medallion */}
      <g transform="translate(60, 40)">
        <circle r="17" fill={primary} stroke="#FFFFFF" strokeWidth="2" opacity="0.96" />
        {emblem === 'crown' && (
          <path
            d="M-9 6 L-10 -4 L-4 0 L0 -8 L4 0 L10 -4 L9 6 Z"
            fill={secondary}
            stroke="#FFFFFF"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
        )}
        {emblem === 'shield' && (
          <path
            d="M0 -10 L8 -6 V1 C8 6 4 9 0 11 C-4 9 -8 6 -8 1 V-6 Z"
            fill={secondary}
            stroke="#FFFFFF"
            strokeWidth="1.2"
          />
        )}
        {emblem === 'star' && (
          <polygon
            points="0,-10 3,-3 10,-3 4,2 6,9 0,5 -6,9 -4,2 -10,-3 -3,-3"
            fill={secondary}
            stroke="#FFFFFF"
            strokeWidth="1"
            strokeLinejoin="round"
          />
        )}
        {emblem === 'oak' && (
          <g fill={secondary} stroke="#FFFFFF" strokeWidth="1">
            <circle cx="0" cy="-3" r="6" />
            <circle cx="-4" cy="1" r="4" />
            <circle cx="4" cy="1" r="4" />
            <rect x="-1.5" y="4" width="3" height="6" rx="1" fill="#FFFFFF" stroke="none" />
          </g>
        )}
        {emblem === 'sun' && (
          <g stroke={secondary} strokeWidth="1.8" strokeLinecap="round">
            <circle cx="0" cy="0" r="5" fill={secondary} />
            <line x1="0" y1="-10" x2="0" y2="-7.5" />
            <line x1="0" y1="7.5" x2="0" y2="10" />
            <line x1="-10" y1="0" x2="-7.5" y2="0" />
            <line x1="7.5" y1="0" x2="10" y2="0" />
            <line x1="-7" y1="-7" x2="-5.3" y2="-5.3" />
            <line x1="5.3" y1="5.3" x2="7" y2="7" />
            <line x1="7" y1="-7" x2="5.3" y2="-5.3" />
            <line x1="-5.3" y1="5.3" x2="-7" y2="7" />
          </g>
        )}
        {emblem === 'book' && (
          <path
            d="M-9 -6 C-5 -8 -2 -7 0 -5 C2 -7 5 -8 9 -6 V6 C5 4 2 5 0 7 C-2 5 -5 4 -9 6 Z"
            fill={secondary}
            stroke="#FFFFFF"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
        )}
      </g>
    </svg>
  );
}
