import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Moon,
  Snowflake,
  Sun,
} from 'lucide-react';
import type { JeonnamWeather, WeatherCondition } from '../services/weatherService';

// Deterministic rain & snow particle layouts (zero Math.random during render)
const RAIN_DROPS = Array.from({ length: 34 }, (_, i) => ({
  leftPct: ((i * 29 + 7) % 98) + 1,
  delaySec: -((i * 0.17) % 1.35),
  durationSec: 0.72 + (i % 5) * 0.11,
  heightPx: 14 + (i % 4) * 5,
  opacity: 0.42 + (i % 3) * 0.16,
}));

const SNOW_FLAKES = Array.from({ length: 28 }, (_, i) => ({
  leftPct: ((i * 31 + 5) % 96) + 2,
  delaySec: -((i * 0.43) % 4.6),
  durationSec: 3.4 + (i % 5) * 0.75,
  sizePx: 4 + (i % 4) * 2,
  opacity: 0.62 + (i % 3) * 0.14,
}));

interface WeatherEffectsOverlayProps {
  condition: WeatherCondition;
  isNight: boolean;
  className?: string;
}

/**
 * Smooth, pointer-events-none weather atmosphere & precipitation overlay
 * shared across Kingdom Map, 3D Plaza, and Bulletin Board.
 */
export function WeatherEffectsOverlay({
  condition,
  isNight,
  className = '',
}: WeatherEffectsOverlayProps) {
  const isRainy = condition === 'rain' || condition === 'thunder';
  const isSnowy = condition === 'snow';
  const isOvercast = condition === 'cloudy' || isRainy || isSnowy;
  const isPartlyCloudy = condition === 'partly_cloudy';
  const isFoggy = condition === 'fog';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      {/* Clear Daytime Golden Sunbeam Glow */}
      {condition === 'clear' && !isNight && (
        <div
          className="absolute -top-10 -right-10 w-56 h-56 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(255, 245, 186, 0.36) 0%, rgba(255, 236, 154, 0.12) 48%, rgba(255, 236, 154, 0) 75%)',
          }}
        />
      )}

      {/* Subtle Overcast Sky Veil for Cloudy / Rainy / Snowy Weather */}
      {isOvercast && (
        <div
          className="absolute inset-0"
          style={{
            background: isNight
              ? 'linear-gradient(180deg, rgba(16, 22, 46, 0.36) 0%, rgba(22, 30, 56, 0.18) 55%, rgba(16, 22, 42, 0.12) 100%)'
              : isRainy
              ? 'linear-gradient(180deg, rgba(78, 98, 126, 0.34) 0%, rgba(102, 122, 148, 0.16) 55%, rgba(78, 96, 118, 0.08) 100%)'
              : 'linear-gradient(180deg, rgba(154, 174, 198, 0.24) 0%, rgba(176, 192, 210, 0.1) 50%, rgba(176, 192, 210, 0) 100%)',
          }}
        />
      )}

      {/* Soft Drifting Clouds (Partly Cloudy / Cloudy / Rain / Snow / Thunder) */}
      {(isPartlyCloudy || isOvercast) && (
        <>
          <div
            className={`ac-cloud-drift-slow absolute top-3 left-[6%] w-28 sm:w-36 h-8 sm:h-10 rounded-full ${
              isNight
                ? 'bg-[#465382]/42'
                : isRainy
                ? 'bg-[#A4B3C7]/62'
                : 'bg-white/62'
            }`}
          />
          <div
            className={`ac-cloud-drift-mid absolute top-7 right-[12%] w-32 sm:w-44 h-9 sm:h-11 rounded-full ${
              isNight
                ? 'bg-[#3C4976]/38'
                : isRainy
                ? 'bg-[#93A4BA]/58'
                : 'bg-white/55'
            }`}
          />
          {isOvercast && (
            <div
              className={`ac-cloud-drift-slow absolute top-1 left-[38%] w-36 sm:w-48 h-10 rounded-full ${
                isNight
                  ? 'bg-[#3A4672]/45'
                  : isRainy
                  ? 'bg-[#8B9DB5]/55'
                  : 'bg-[#E6EEF6]/58'
              }`}
            />
          )}
        </>
      )}

      {/* Soft Drifting Mist Bands for Fog */}
      {isFoggy && (
        <>
          <div
            className="ac-fog-drift absolute inset-x-0 top-[28%] h-20"
            style={{
              background: isNight
                ? 'linear-gradient(90deg, rgba(168,184,218,0.04) 0%, rgba(182,198,230,0.22) 50%, rgba(168,184,218,0.04) 100%)'
                : 'linear-gradient(90deg, rgba(255,255,255,0.08) 0%, rgba(244,248,252,0.44) 50%, rgba(255,255,255,0.08) 100%)',
            }}
          />
          <div
            className="ac-fog-drift-reverse absolute inset-x-0 top-[56%] h-24"
            style={{
              background: isNight
                ? 'linear-gradient(90deg, rgba(168,184,218,0.06) 0%, rgba(182,198,230,0.24) 50%, rgba(168,184,218,0.06) 100%)'
                : 'linear-gradient(90deg, rgba(255,255,255,0.12) 0%, rgba(244,248,252,0.48) 50%, rgba(255,255,255,0.12) 100%)',
            }}
          />
        </>
      )}

      {/* Diagonal Shimmering Rain Streaks */}
      {isRainy && (
        <div className="absolute inset-0">
          {RAIN_DROPS.map((drop, idx) => (
            <span
              key={idx}
              style={{
                left: `${drop.leftPct}%`,
                height: `${drop.heightPx}px`,
                opacity: drop.opacity,
                animationDelay: `${drop.delaySec}s`,
                animationDuration: `${condition === 'thunder' ? drop.durationSec * 0.78 : drop.durationSec}s`,
              }}
              className={`ac-rain-drop absolute -top-6 w-[1.6px] rounded-full ${
                isNight ? 'bg-[#C7DEFF]' : 'bg-[#E6F4FF]'
              }`}
            />
          ))}
        </div>
      )}

      {/* Distant Soft Lightning Flash for Thunderstorms */}
      {condition === 'thunder' && (
        <div className="ac-lightning-flash absolute inset-0 bg-[#E6F0FF]" />
      )}

      {/* Cozy Floating Snowflakes */}
      {isSnowy && (
        <div className="absolute inset-0">
          {SNOW_FLAKES.map((flake, idx) => (
            <span
              key={idx}
              style={{
                left: `${flake.leftPct}%`,
                width: `${flake.sizePx}px`,
                height: `${flake.sizePx}px`,
                opacity: flake.opacity,
                animationDelay: `${flake.delaySec}s`,
                animationDuration: `${flake.durationSec}s`,
              }}
              className="ac-snow-fall absolute -top-4 rounded-full bg-white shadow-[0_0_5px_rgba(255,255,255,0.85)]"
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface WeatherLiveBadgeProps {
  weather: JeonnamWeather | null;
  isNight: boolean;
  compact?: boolean;
}

export function WeatherLiveBadge({ weather, isNight, compact = false }: WeatherLiveBadgeProps) {
  if (!weather) return null;

  const renderIcon = () => {
    const cls = 'w-3.5 h-3.5 shrink-0';
    switch (weather.condition) {
      case 'clear':
        return isNight ? (
          <Moon className={`${cls} text-[#FFE684]`} />
        ) : (
          <Sun className={`${cls} text-[#E59E23]`} />
        );
      case 'partly_cloudy':
        return <CloudSun className={`${cls} ${isNight ? 'text-[#C8D8FF]' : 'text-[#E09B2D]'}`} />;
      case 'cloudy':
        return <Cloud className={`${cls} ${isNight ? 'text-[#B5C6EC]' : 'text-[#738A9E]'}`} />;
      case 'fog':
        return <CloudFog className={`${cls} ${isNight ? 'text-[#B5C6EC]' : 'text-[#7B8FA3]'}`} />;
      case 'rain':
        return <CloudRain className={`${cls} ${isNight ? 'text-[#89C2FF]' : 'text-[#3A84D6]'}`} />;
      case 'snow':
        return <Snowflake className={`${cls} ${isNight ? 'text-[#D6EEFF]' : 'text-[#55A4E0]'}`} />;
      case 'thunder':
        return <CloudLightning className={`${cls} text-[#F5B935]`} />;
    }
  };

  return (
    <span
      title={`${weather.locationName} 실시간 날씨 · ${weather.label} · ${weather.temperatureC}°C · 습도 ${weather.humidityPct}%`}
      className={`inline-flex items-center gap-1.5 rounded-2xl border-2 font-bold shadow-xs whitespace-nowrap ${
        compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
      } ${
        isNight
          ? 'bg-[#1D2548]/95 border-[#4D609B] text-[#EEF3FF]'
          : 'bg-[#FFFDF6]/95 border-[#E5D9B8] text-[#4A3B2C]'
      }`}
    >
      {renderIcon()}
      <span>
        {weather.locationName} · {weather.label} {weather.temperatureC}°C
      </span>
    </span>
  );
}
