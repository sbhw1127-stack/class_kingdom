import { useId } from 'react';
import type { AvatarProfile } from '../types/kingdom';

interface AvatarBadgeProps {
  avatar: AvatarProfile;
  size?: number;
  className?: string;
}

export function AvatarBadge({ avatar, size = 44, className = '' }: AvatarBadgeProps) {
  const uniqueId = useId();
  const isHuman = avatar.species === 'human';
  const eyeR = avatar.eyeSize === 'small' ? 2.6 : avatar.eyeSize === 'large' ? 4.2 : 3.4;

  const renderEyes = (y: number, spread: number) => {
    const lx = 32 - spread;
    const rx = 32 + spread;
    switch (avatar.eyeShape) {
      case 'happy':
        return (
          <g stroke="#2F231B" strokeWidth="2.4" strokeLinecap="round" fill="none">
            <path d={`M ${lx - eyeR} ${y + 1} Q ${lx} ${y - eyeR * 1.1} ${lx + eyeR} ${y + 1}`} />
            <path d={`M ${rx - eyeR} ${y + 1} Q ${rx} ${y - eyeR * 1.1} ${rx + eyeR} ${y + 1}`} />
          </g>
        );
      case 'sleepy':
        return (
          <g stroke="#2F231B" strokeWidth="2.2" strokeLinecap="round" fill="none">
            <path d={`M ${lx - eyeR} ${y} Q ${lx} ${y + eyeR * 0.7} ${lx + eyeR} ${y}`} />
            <path d={`M ${rx - eyeR} ${y} Q ${rx} ${y + eyeR * 0.7} ${rx + eyeR} ${y}`} />
          </g>
        );
      case 'wink':
        return (
          <g>
            <circle cx={lx} cy={y} r={eyeR} fill="#2A1F18" />
            <circle cx={lx - eyeR * 0.3} cy={y - eyeR * 0.3} r={eyeR * 0.34} fill="#FFFFFF" />
            <path
              d={`M ${rx - eyeR} ${y + 0.8} Q ${rx} ${y - eyeR} ${rx + eyeR} ${y + 0.8}`}
              stroke="#2F231B"
              strokeWidth="2.3"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        );
      default:
        return (
          <g>
            <circle cx={lx} cy={y} r={eyeR} fill="#2A1F18" />
            <circle cx={rx} cy={y} r={eyeR} fill="#2A1F18" />
            <circle cx={lx - eyeR * 0.32} cy={y - eyeR * 0.32} r={eyeR * 0.36} fill="#FFFFFF" />
            <circle cx={rx - eyeR * 0.32} cy={y - eyeR * 0.32} r={eyeR * 0.36} fill="#FFFFFF" />
            {(avatar.eyeShape === 'sparkle' || avatar.eyeShape === 'starry') && (
              <>
                <circle cx={lx + eyeR * 0.3} cy={y + eyeR * 0.3} r={eyeR * 0.22} fill="#FFF8D2" />
                <circle cx={rx + eyeR * 0.3} cy={y + eyeR * 0.3} r={eyeR * 0.22} fill="#FFF8D2" />
              </>
            )}
          </g>
        );
    }
  };

  if (isHuman) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        className={`shrink-0 rounded-full overflow-hidden ${className}`}
        aria-hidden="true"
      >
        <defs>
          <clipPath id={`clip-h-${uniqueId}`}>
            <circle cx="32" cy="32" r="30" />
          </clipPath>
        </defs>
        <circle cx="32" cy="32" r="30" fill="#DDF3F8" stroke="#E5D9B8" strokeWidth="2.5" />
        <g clipPath={`url(#clip-h-${uniqueId})`}>
          {/* Royal Outfit Shoulders */}
          <path d="M 10 64 Q 32 45 54 64 Z" fill={avatar.outfitColor} />
          <path d="M 23 53 L 32 61 L 41 53" fill="none" stroke="#F8D15B" strokeWidth="2.5" strokeLinecap="round" />

          {/* Back Hair */}
          {avatar.hairStyle === 'bob' && (
            <ellipse cx="32" cy="34" rx="19" ry="18" fill={avatar.hairColor} />
          )}
          {avatar.hairStyle === 'pigtails' && (
            <>
              <circle cx="13" cy="35" r="7.5" fill={avatar.hairColor} />
              <circle cx="51" cy="35" r="7.5" fill={avatar.hairColor} />
            </>
          )}
          {avatar.hairStyle === 'ponytail' && (
            <circle cx="46" cy="24" r="8" fill={avatar.hairColor} />
          )}

          {/* Ears & Head */}
          <circle cx="16.5" cy="36" r="3.6" fill={avatar.baseColor} />
          <circle cx="47.5" cy="36" r="3.6" fill={avatar.baseColor} />
          <circle cx="32" cy="35" r="15.5" fill={avatar.baseColor} />

          {/* Hair Top / Bangs */}
          <path
            d="M 16 31.5 C 16.5 19.5, 47.5 19.5, 48 31.5 C 44.5 25, 39 25, 32 26 C 25 25, 19.5 25, 16 31.5 Z"
            fill={avatar.hairColor}
          />
          {avatar.hairStyle === 'curly' && (
            <g fill={avatar.hairColor}>
              <circle cx="20" cy="24" r="5" />
              <circle cx="28" cy="21" r="5.5" />
              <circle cx="36" cy="21" r="5.5" />
              <circle cx="44" cy="24" r="5" />
            </g>
          )}

          {/* Rosy Cheeks */}
          <ellipse cx="21" cy="39.5" rx="3.4" ry="2.1" fill="#F69CA1" opacity="0.58" />
          <ellipse cx="43" cy="39.5" rx="3.4" ry="2.1" fill="#F69CA1" opacity="0.58" />

          {/* Eyes */}
          {renderEyes(35.5, 6.8)}

          {/* Cute AC Nose */}
          {avatar.noseShape === 'triangle' ? (
            <polygon points="32,37 29.4,40.8 34.6,40.8" fill="#E88B68" />
          ) : (
            <circle cx="32" cy="39.2" r="2.2" fill="#E89378" />
          )}

          {/* Smile */}
          <path
            d="M 28.5 43.2 Q 32 46.2 35.5 43.2"
            fill="none"
            stroke="#7C3F2D"
            strokeWidth="1.9"
            strokeLinecap="round"
          />

          {/* Glasses if selected */}
          {(avatar.accessory === 'round_glasses' || avatar.accessory === 'star_shades') && (
            <g stroke="#4A3B2C" strokeWidth="1.7" fill={avatar.accessory === 'star_shades' ? '#2A221E' : 'none'}>
              <circle cx="25.2" cy="35.5" r="5.2" />
              <circle cx="38.8" cy="35.5" r="5.2" />
              <line x1="30.4" y1="35.5" x2="33.6" y2="35.5" />
            </g>
          )}

          {/* Crown */}
          {avatar.crownStyle === 'flower_crown' ? (
            <g>
              <circle cx="22" cy="20" r="3.4" fill="#FF9EB5" />
              <circle cx="29" cy="18.5" r="3.6" fill="#FFE066" />
              <circle cx="36" cy="18.5" r="3.6" fill="#FFFFFF" />
              <circle cx="42" cy="20" r="3.4" fill="#A0E4CB" />
            </g>
          ) : avatar.crownStyle !== 'none' ? (
            <g>
              <path
                d="M 21 21 L 23 11 L 28.5 16.5 L 32 9.5 L 35.5 16.5 L 41 11 L 43 21 Z"
                fill="#F7C744"
                stroke="#C98A1A"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              <circle cx="32" cy="17.2" r="1.7" fill="#E0485A" />
            </g>
          ) : null}
        </g>
      </svg>
    );
  }

  // Student Duck Portrait
  const beakWidth =
    avatar.noseShape === 'wide_smile'
      ? 10.5
      : avatar.noseShape === 'cute_tiny'
      ? 6.4
      : avatar.noseShape === 'chubby_round'
      ? 8.8
      : 8.2;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={`shrink-0 rounded-full overflow-hidden ${className}`}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={`clip-d-${uniqueId}`}>
          <circle cx="32" cy="32" r="30" />
        </clipPath>
      </defs>
      <circle cx="32" cy="32" r="30" fill="#E7F6EA" stroke="#E5D9B8" strokeWidth="2.5" />
      <g clipPath={`url(#clip-d-${uniqueId})`}>
        {/* Outfit Shoulders */}
        <path d="M 11 64 Q 32 45 53 64 Z" fill={avatar.outfitColor} />
        <ellipse cx="32" cy="53" rx="8" ry="3.2" fill="#FFFDF6" opacity="0.65" />

        {/* Duck Top Feather Tuft */}
        <ellipse cx="30" cy="18" rx="3.2" ry="5.5" transform="rotate(-15 30 18)" fill={avatar.baseColor} />
        <ellipse cx="35" cy="18.5" rx="2.7" ry="4.5" transform="rotate(18 35 18.5)" fill={avatar.baseColor} />

        {/* Plump Duck Head */}
        <ellipse cx="32" cy="35" rx="16.5" ry="15" fill={avatar.baseColor} />

        {/* Cute Rosy Cheeks */}
        <ellipse cx="20" cy="37.5" rx="3.5" ry="2.2" fill="#FF98A0" opacity="0.62" />
        <ellipse cx="44" cy="37.5" rx="3.5" ry="2.2" fill="#FF98A0" opacity="0.62" />

        {/* Eyes */}
        {renderEyes(32.5, 7.6)}

        {/* Orange Duck Beak */}
        <ellipse cx="32" cy="40" rx={beakWidth} ry="4.4" fill="#FF9933" stroke="#D96B16" strokeWidth="1" />
        <path
          d={`M ${32 - beakWidth * 0.62} 40 Q 32 ${avatar.mouthShape === 'happy_open' ? 43.2 : 41.6} ${32 + beakWidth * 0.62} 40`}
          fill="none"
          stroke="#A8470A"
          strokeWidth="1.4"
          strokeLinecap="round"
        />

        {/* Head Accessories */}
        {avatar.accessory === 'leaf_hat' && (
          <g>
            <ellipse cx="32" cy="19.5" rx="11" ry="4.5" fill="#46A87C" />
            <path d="M 32 16 Q 36 11 40 13" stroke="#2D7B57" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          </g>
        )}
        {avatar.accessory === 'beret' && (
          <ellipse cx="34" cy="20" rx="12" ry="5" transform="rotate(-10 34 20)" fill="#E06370" />
        )}
        {avatar.accessory === 'ribbon_bow' && (
          <g fill="#FF7596">
            <polygon points="32,20 24,15 24,25" />
            <polygon points="32,20 40,15 40,25" />
            <circle cx="32" cy="20" r="2.8" fill="#FFE066" />
          </g>
        )}
        {avatar.accessory === 'flower_pin' && (
          <g transform="translate(43, 22)">
            <circle cx="0" cy="-3.2" r="2.6" fill="#FFFFFF" />
            <circle cx="3.2" cy="0" r="2.6" fill="#FFFFFF" />
            <circle cx="0" cy="3.2" r="2.6" fill="#FFFFFF" />
            <circle cx="-3.2" cy="0" r="2.6" fill="#FFFFFF" />
            <circle cx="0" cy="0" r="2.2" fill="#FFD147" />
          </g>
        )}
        {(avatar.accessory === 'round_glasses' || avatar.accessory === 'star_shades') && (
          <g stroke="#4A3B2C" strokeWidth="1.7" fill={avatar.accessory === 'star_shades' ? '#2A221E' : 'none'}>
            <circle cx="24.4" cy="32.5" r="5" />
            <circle cx="39.6" cy="32.5" r="5" />
            <line x1="29.4" y1="32.5" x2="34.6" y2="32.5" />
          </g>
        )}
        {avatar.accessory === 'scarf' && (
          <path d="M 19 48 Q 32 53 45 48" stroke="#E86B6B" strokeWidth="4.5" strokeLinecap="round" fill="none" />
        )}
      </g>
    </svg>
  );
}
