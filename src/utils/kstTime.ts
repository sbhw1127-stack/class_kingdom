import { useEffect, useState } from 'react';

export type TimePreviewMode = 'auto' | 'day' | 'night';

export interface KstClock {
  hour: number;
  label: string;
  isNight: boolean;
}

/**
 * Reads current Korea Standard Time (Asia/Seoul).
 * Daytime: 06:00 ~ 18:59 KST | Evening/Night: 19:00 ~ 05:59 KST
 */
export function getKstClock(): KstClock {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Seoul',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(new Date());

    const rawHour = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
    const hour = rawHour === 24 ? 0 : rawHour;
    const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
    return {
      hour,
      label: `${String(hour).padStart(2, '0')}:${minute}`,
      isNight: hour >= 19 || hour < 6,
    };
  } catch {
    const now = new Date();
    const hour = now.getHours();
    const minute = String(now.getMinutes()).padStart(2, '0');
    return {
      hour,
      label: `${String(hour).padStart(2, '0')}:${minute}`,
      isNight: hour >= 19 || hour < 6,
    };
  }
}

/**
 * Live KST day/night clock hook (refreshes every 30s) with optional manual Day/Night preview.
 */
export function useKstDayNight(initialMode: TimePreviewMode = 'auto') {
  const [kstClock, setKstClock] = useState<KstClock>(() => getKstClock());
  const [timePreview, setTimePreview] = useState<TimePreviewMode>(initialMode);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setKstClock(getKstClock());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const isNightScene =
    timePreview === 'night' ? true : timePreview === 'day' ? false : kstClock.isNight;

  return {
    kstClock,
    timePreview,
    setTimePreview,
    isNightScene,
  };
}
