import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Moon,
  PenSquare,
  Pin,
  RefreshCw,
  Sun,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import type {
  BulletinNoteColor,
  BulletinPinStyle,
  BulletinPost,
  Kingdom,
} from '../types/kingdom';
import { createBulletinPost, deleteBulletinPost } from '../services/kingdomService';
import {
  OKDANG_SCHOOL_INFO,
  fetchOkdangMealsForWeek,
  fetchOkdangScheduleForMonth,
  formatYmd,
  getMondayOfWeek,
  type SchoolMealDay,
  type SchoolScheduleItem,
} from '../services/neisService';
import { BottomSheet } from './BottomSheet';
import { WeatherEffectsOverlay, WeatherLiveBadge } from './WeatherEffectsOverlay';
import { useKstDayNight } from '../utils/kstTime';
import { useJeonnamWeather } from '../services/weatherService';

interface BulletinTabProps {
  kingdom: Kingdom;
  posts: BulletinPost[];
  isKingView: boolean;
  onNotify: (msg: string) => void;
}

const NOTE_STYLES: Record<
  BulletinNoteColor,
  { label: string; bg: string; border: string; fold: string; swatch: string }
> = {
  cream: {
    label: '크림 메모지',
    bg: 'bg-[#FCF6E1]',
    border: 'border-[#E6D9B2]',
    fold: 'from-transparent to-[#E9DCBA]',
    swatch: '#FCF6E1',
  },
  mint: {
    label: '민트 메모지',
    bg: 'bg-[#E5F6E9]',
    border: 'border-[#BFE3C8]',
    fold: 'from-transparent to-[#CBEAD2]',
    swatch: '#E5F6E9',
  },
  butter: {
    label: '버터 메모지',
    bg: 'bg-[#FDF1BE]',
    border: 'border-[#EBD68B]',
    fold: 'from-transparent to-[#EED995]',
    swatch: '#FDF1BE',
  },
  sky: {
    label: '하늘 메모지',
    bg: 'bg-[#E5F3FB]',
    border: 'border-[#BEDCF0]',
    fold: 'from-transparent to-[#C8E4F5]',
    swatch: '#E5F3FB',
  },
  peach: {
    label: '복숭아 메모지',
    bg: 'bg-[#FDECE4]',
    border: 'border-[#F0CFC0]',
    fold: 'from-transparent to-[#F2D3C5]',
    swatch: '#FDECE4',
  },
};

const PIN_OPTIONS: Array<{ id: BulletinPinStyle; label: string }> = [
  { id: 'pink_flower', label: '분홍 꽃 압정' },
  { id: 'yellow_flower', label: '노랑 꽃 압정' },
  { id: 'blue_pin', label: '파랑 압정' },
  { id: 'green_pin', label: '초록 압정' },
  { id: 'red_pin', label: '빨강 압정' },
];

function PushPin({ style }: { style: BulletinPinStyle }) {
  if (style === 'pink_flower' || style === 'yellow_flower') {
    const petal = style === 'pink_flower' ? '#F362B4' : '#F8C62E';
    const center = style === 'pink_flower' ? '#FFE259' : '#D47A16';
    const stroke = style === 'pink_flower' ? '#C73D8C' : '#C98A12';
    return (
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" className="drop-shadow-xs">
        <g fill={petal} stroke={stroke} strokeWidth="0.9">
          <circle cx="13" cy="6.2" r="4.1" />
          <circle cx="19.4" cy="10.8" r="4.1" />
          <circle cx="17" cy="18.2" r="4.1" />
          <circle cx="9" cy="18.2" r="4.1" />
          <circle cx="6.6" cy="10.8" r="4.1" />
        </g>
        <circle cx="13" cy="13" r="3.4" fill={center} />
        <circle cx="11.9" cy="11.8" r="1.1" fill="#FFFFFF" opacity="0.7" />
      </svg>
    );
  }

  const fill =
    style === 'blue_pin' ? '#2567E8' : style === 'green_pin' ? '#2BA866' : '#E84A5F';
  const rim =
    style === 'blue_pin' ? '#1743A6' : style === 'green_pin' ? '#1C7847' : '#B52B3E';
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" className="drop-shadow-xs">
      <circle cx="9" cy="9" r="6.8" fill={fill} stroke={rim} strokeWidth="1.4" />
      <circle cx="6.8" cy="6.6" r="2.2" fill="#FFFFFF" opacity="0.55" />
    </svg>
  );
}

function CanaryBirdSvg({ facing = 'left' }: { facing?: 'left' | 'right' | 'front' }) {
  if (facing === 'front') {
    return (
      <svg width="50" height="46" viewBox="0 0 50 46" aria-hidden="true" className="drop-shadow-sm">
        {/* Feet */}
        <path d="M 20 38 L 19 43 M 19 43 L 15 43 M 19 43 L 22 43" stroke="#D97B16" strokeWidth="2.1" strokeLinecap="round" />
        <path d="M 30 38 L 31 43 M 31 43 L 28 43 M 31 43 L 35 43" stroke="#D97B16" strokeWidth="2.1" strokeLinecap="round" />
        {/* Lime-green upright tail behind */}
        <path d="M 21 15 L 18 4 Q 25 1 32 4 L 29 15 Z" fill="#8FE32E" />
        {/* Fluffy round yellow body */}
        <ellipse cx="25" cy="27" rx="13.5" ry="12" fill="#FFE63B" />
        <circle cx="25" cy="18" r="9.5" fill="#FFEC57" />
        {/* Side wing shading */}
        <ellipse cx="14.5" cy="28" rx="3.2" ry="6.2" fill="#F2C81B" opacity="0.6" />
        <ellipse cx="35.5" cy="28" rx="3.2" ry="6.2" fill="#F2C81B" opacity="0.6" />
        {/* Eyes & small beak */}
        <circle cx="21" cy="17.5" r="1.8" fill="#2F231B" />
        <circle cx="29" cy="17.5" r="1.8" fill="#2F231B" />
        <circle cx="20.4" cy="16.9" r="0.6" fill="#FFFFFF" />
        <circle cx="28.4" cy="16.9" r="0.6" fill="#FFFFFF" />
        <polygon points="22.5,20 27.5,20 25,24" fill="#F08A24" />
      </svg>
    );
  }
  return (
    <svg
      width="60"
      height="44"
      viewBox="0 0 64 44"
      aria-hidden="true"
      className={`drop-shadow-sm ${facing === 'right' ? '-scale-x-100' : ''}`}
    >
      {/* Feet perched on roof */}
      <path d="M 24 37 L 23 42 M 23 42 L 19 42 M 23 42 L 26 42" stroke="#D97B16" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M 31 37 L 31 42 M 31 42 L 28 42 M 31 42 L 35 42" stroke="#D97B16" strokeWidth="2.2" strokeLinecap="round" />
      {/* Lime-tipped upward tail */}
      <path d="M 41 25 L 58 8 Q 61 6 59 11 L 46 30 Z" fill="#92E62E" />
      <path d="M 41 25 L 52 15 L 45 29 Z" fill="#FFE135" />
      {/* Plump sunny yellow bird body */}
      <ellipse cx="29" cy="26" rx="16.5" ry="12" fill="#FFE63B" />
      {/* Head crest */}
      <path d="M 16 17 Q 18 9 25 14 Q 20 16 16 17 Z" fill="#FFE63B" />
      <circle cx="21" cy="20" r="9.5" fill="#FFEB4D" />
      {/* Wing shadow */}
      <ellipse cx="32" cy="27" rx="9" ry="5.8" fill="#F6CD1E" opacity="0.65" />
      {/* Beak */}
      <polygon points="12.5,20.5 5.5,22.5 12.5,25" fill="#F08A24" />
      {/* Eye */}
      <circle cx="17.8" cy="18.8" r="1.9" fill="#2F231B" />
      <circle cx="17.2" cy="18.1" r="0.65" fill="#FFFFFF" />
    </svg>
  );
}

function WhiteOwlSvg({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const scale = size === 'sm' ? 0.88 : size === 'lg' ? 1.08 : 0.98;
  return (
    <svg
      width={Math.round(54 * scale)}
      height={Math.round(52 * scale)}
      viewBox="0 0 54 52"
      aria-hidden="true"
      className="drop-shadow-[0_4px_6px_rgba(12,16,38,0.45)]"
    >
      {/* Tiny tucked feet */}
      <path d="M 21 46 L 20 50 M 20 50 L 17 50 M 20 50 L 23 50" stroke="#9EA8B8" strokeWidth="2" strokeLinecap="round" />
      <path d="M 33 46 L 34 50 M 34 50 L 31 50 M 34 50 L 37 50" stroke="#9EA8B8" strokeWidth="2" strokeLinecap="round" />
      {/* Fluffy white snowy owl body */}
      <ellipse cx="27" cy="33" rx="17" ry="15" fill="#DFE5F2" />
      <ellipse cx="27" cy="31.5" rx="15" ry="13.5" fill="#F1F4FA" />
      {/* Folded side wings */}
      <path d="M 11 27 Q 10 38 17 44 Q 15 35 16 28 Z" fill="#C7D0E2" />
      <path d="M 43 27 Q 44 38 37 44 Q 39 35 38 28 Z" fill="#C7D0E2" />
      {/* Subtle downy belly feathers */}
      <path d="M 21 35 Q 23 37 25 35 M 29 35 Q 31 37 33 35 M 25 40 Q 27 42 29 40" stroke="#BCC6DA" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      {/* Round snowy owl head */}
      <ellipse cx="27" cy="17.5" rx="13.5" ry="11.5" fill="#EEF2FA" />
      {/* Facial disc */}
      <ellipse cx="22" cy="18.5" rx="5.2" ry="4.5" fill="#FFFFFF" opacity="0.9" />
      <ellipse cx="32" cy="18.5" rx="5.2" ry="4.5" fill="#FFFFFF" opacity="0.9" />
      {/* Gentle brow V */}
      <path d="M 18 15 L 27 18 L 36 15" stroke="#B6C0D4" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      {/* Big dark owl eyes */}
      <circle cx="22.2" cy="18.6" r="2.3" fill="#20253A" />
      <circle cx="31.8" cy="18.6" r="2.3" fill="#20253A" />
      <circle cx="21.5" cy="17.8" r="0.8" fill="#FFFFFF" />
      <circle cx="31.1" cy="17.8" r="0.8" fill="#FFFFFF" />
      {/* Cute small beak */}
      <polygon points="25.2,20.4 28.8,20.4 27,24.2" fill="#7D8799" />
    </svg>
  );
}

function formatPostDate(post: BulletinPost): string {
  const dt = post.createdAt?.toDate ? post.createdAt.toDate() : null;
  if (!dt) return '방금 게시됨';
  return `${dt.getFullYear()}.${String(dt.getMonth() + 1).padStart(2, '0')}.${String(dt.getDate()).padStart(2, '0')}`;
}

function computeDdayLabel(ymd: string): string | null {
  const today = new Date();
  const baseToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const target = new Date(Number(ymd.slice(0, 4)), Number(ymd.slice(4, 6)) - 1, Number(ymd.slice(6, 8)));
  const diffDays = Math.round((target.getTime() - baseToday.getTime()) / 86400000);
  if (diffDays === 0) return '오늘';
  if (diffDays > 0 && diffDays <= 14) return `D-${diffDays}`;
  return null;
}

export function BulletinTab({ kingdom, posts, isKingView, onNotify }: BulletinTabProps) {
  const [sectionFilter, setSectionFilter] = useState<'all' | 'meal' | 'schedule' | 'notices'>('all');
  const { kstClock, timePreview, setTimePreview, isNightScene } = useKstDayNight();
  const weather = useJeonnamWeather();
  const birdCount = Math.min(3, Math.max(2, posts.length + 1));

  // Meal week state (영광옥당중학교)
  const [weekMonday, setWeekMonday] = useState<Date>(() => getMondayOfWeek(new Date()));
  const [meals, setMeals] = useState<SchoolMealDay[]>([]);
  const [selectedMealYmd, setSelectedMealYmd] = useState<string>('');
  const [mealsLoading, setMealsLoading] = useState(true);
  const [mealsError, setMealsError] = useState('');
  const [showAllergens, setShowAllergens] = useState(false);

  // Schedule month state (영광옥당중학교)
  const [schedYear, setSchedYear] = useState<number>(() => new Date().getFullYear());
  const [schedMonth, setSchedMonth] = useState<number>(() => new Date().getMonth() + 1);
  const [schedules, setSchedules] = useState<SchoolScheduleItem[]>([]);
  const [schedLoading, setSchedLoading] = useState(true);
  const [schedError, setSchedError] = useState('');
  const [showSaturdayOff, setShowSaturdayOff] = useState(false);

  // Teacher composer & reader modal
  const [composeOpen, setComposeOpen] = useState(false);
  const [readingPost, setReadingPost] = useState<BulletinPost | null>(null);
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postColor, setPostColor] = useState<BulletinNoteColor>('cream');
  const [postPin, setPostPin] = useState<BulletinPinStyle>('pink_flower');
  const [postPinned, setPostPinned] = useState(false);
  const [savingPost, setSavingPost] = useState(false);
  const [deletingPostId, setDeletingPostId] = useState('');

  // Fetch live meals whenever selected week changes
  useEffect(() => {
    let cancelled = false;
    setMealsLoading(true);
    setMealsError('');
    fetchOkdangMealsForWeek(weekMonday)
      .then((list) => {
        if (cancelled) return;
        setMeals(list);
        const todayYmd = formatYmd(new Date());
        const exactToday = list.find((m) => m.ymd === todayYmd);
        const upcoming = list.find((m) => m.ymd >= todayYmd);
        setSelectedMealYmd(exactToday?.ymd ?? upcoming?.ymd ?? list[0]?.ymd ?? '');
      })
      .catch((err) => {
        if (cancelled) return;
        setMealsError(err instanceof Error ? err.message : '급식 메뉴를 불러오지 못했어요.');
      })
      .finally(() => {
        if (!cancelled) setMealsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [weekMonday]);

  // Fetch live academic schedule whenever selected month changes
  useEffect(() => {
    let cancelled = false;
    setSchedLoading(true);
    setSchedError('');
    fetchOkdangScheduleForMonth(schedYear, schedMonth)
      .then((list) => {
        if (cancelled) return;
        setSchedules(list);
      })
      .catch((err) => {
        if (cancelled) return;
        setSchedError(err instanceof Error ? err.message : '학사일정을 불러오지 못했어요.');
      })
      .finally(() => {
        if (!cancelled) setSchedLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [schedYear, schedMonth]);

  const sortedPosts = useMemo(() => {
    return [...posts].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
      const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
      return tb - ta;
    });
  }, [posts]);

  const visibleSchedules = useMemo(
    () => (showSaturdayOff ? schedules : schedules.filter((s) => !s.isSaturdayOff)),
    [schedules, showSaturdayOff]
  );

  const selectedMeal = meals.find((m) => m.ymd === selectedMealYmd) ?? meals[0] ?? null;

  const shiftWeek = (deltaWeeks: number) => {
    setWeekMonday((prev) => new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + deltaWeeks * 7));
  };

  const shiftMonth = (deltaMonths: number) => {
    const dt = new Date(schedYear, schedMonth - 1 + deltaMonths, 1);
    setSchedYear(dt.getFullYear());
    setSchedMonth(dt.getMonth() + 1);
  };

  const weekRangeLabel = (() => {
    const fri = new Date(weekMonday.getFullYear(), weekMonday.getMonth(), weekMonday.getDate() + 4);
    return `${weekMonday.getMonth() + 1}/${weekMonday.getDate()} ~ ${fri.getMonth() + 1}/${fri.getDate()}`;
  })();

  const handleCreatePost = async () => {
    if (!postTitle.trim() || !postContent.trim()) return;
    setSavingPost(true);
    try {
      await createBulletinPost(kingdom.id, {
        title: postTitle,
        content: postContent,
        authorName: kingdom.kingTitle || '국왕',
        noteColor: postColor,
        pinStyle: postPin,
        pinned: postPinned,
      });
      setPostTitle('');
      setPostContent('');
      setPostPinned(false);
      setComposeOpen(false);
      onNotify('게시판에 새 공지 메모지가 붙었어요!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '게시글 등록에 실패했어요.');
    } finally {
      setSavingPost(false);
    }
  };

  const handleDeletePost = async (post: BulletinPost) => {
    if (!isKingView || deletingPostId) return;
    setDeletingPostId(post.id);
    try {
      await deleteBulletinPost(kingdom.id, post.id);
      if (readingPost?.id === post.id) setReadingPost(null);
      onNotify(`"${post.title}" 공지가 게시판에서 내려졌어요.`);
    } finally {
      setDeletingPostId('');
    }
  };

  const showMeal = sectionFilter === 'all' || sectionFilter === 'meal';
  const showSchedule = sectionFilter === 'all' || sectionFilter === 'schedule';
  const showNotices = sectionFilter === 'all' || sectionFilter === 'notices';

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img
            src="/assets/aistudio/image_f3f6dbdd.png"
            alt="동물의 숲 마을 게시판"
            className="w-12 h-12 rounded-2xl object-cover border-2 border-[#E5D9B8] shadow-xs shrink-0"
          />
          <div>
            <h2 className="text-2xl font-royal text-[#4A3B2C]">우리 반 마을 게시판</h2>
            <p className="text-xs text-[#7D6B55] mt-0.5">
              {OKDANG_SCHOOL_INFO.schoolName} 실시간 급식메뉴 · 학사일정 · 선생님 공지 메모
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={OKDANG_SCHOOL_INFO.homepageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[42px] px-3 rounded-2xl bg-[#FFFDF6] border-2 border-[#E5D9B8] text-[#5C4C3A] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#FAF3DF] whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#46A87C]" />
            <span>학교 홈페이지</span>
          </a>
          {isKingView && (
            <button
              type="button"
              onClick={() => setComposeOpen(true)}
              className="min-h-[42px] px-4 rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#3A966C] whitespace-nowrap"
            >
              <PenSquare className="w-4 h-4" />
              <span>게시판 글 작성</span>
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Bar + KST Day/Night Switch */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1 p-1 bg-[#EAE2C9] rounded-2xl w-full sm:w-fit overflow-x-auto">
          {[
            { id: 'all', label: '전체 보기' },
            { id: 'meal', label: '급식메뉴' },
            { id: 'schedule', label: '학사일정' },
            { id: 'notices', label: `선생님 공지 (${posts.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSectionFilter(tab.id as 'all' | 'meal' | 'schedule' | 'notices')}
              className={`flex-1 sm:flex-none min-h-[38px] px-3.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                sectionFilter === tab.id ? 'bg-[#FFFDF6] text-[#286C4D] shadow-xs' : 'text-[#7D6B55]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Live KST Auto / Day / Night Scene Control */}
        <div className="flex items-center gap-1 p-1 bg-[#EAE2C9] rounded-2xl">
          {[
            { id: 'auto', label: `한국시간 (${kstClock.label})` },
            { id: 'day', label: '낮' },
            { id: 'night', label: '저녁' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTimePreview(opt.id as 'auto' | 'day' | 'night')}
              className={`min-h-[34px] px-2.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                timePreview === opt.id
                  ? opt.id === 'night' || (opt.id === 'auto' && kstClock.isNight)
                    ? 'bg-[#2C3768] text-[#FFEFA8] shadow-xs'
                    : 'bg-[#FFFDF6] text-[#286C4D] shadow-xs'
                  : 'text-[#7D6B55]'
              }`}
            >
              {opt.id === 'day' && <Sun className="w-3.5 h-3.5 text-[#E59E23]" />}
              {opt.id === 'night' && <Moon className="w-3.5 h-3.5 text-[#7F8CE0]" />}
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Animal Crossing Bulletin Board Scene: Bright Day (Yellow Birds) / Starry Night (White Owls) + Live Jeonnam Weather */}
      <section
        className={`relative rounded-[32px] overflow-hidden border-2 shadow-md pt-10 sm:pt-12 px-3 sm:px-6 pb-0 transition-colors duration-500 ${
          isNightScene
            ? weather?.condition === 'rain' || weather?.condition === 'thunder'
              ? 'border-[#333F66] bg-gradient-to-b from-[#131933] via-[#212B52] to-[#313D69]'
              : 'border-[#3B4673] bg-gradient-to-b from-[#1A1F3F] via-[#2A3466] to-[#3B467B]'
            : weather?.condition === 'rain' || weather?.condition === 'thunder'
            ? 'border-[#B6C2CE] bg-gradient-to-b from-[#6B849E] via-[#8EA5BD] to-[#B7C7D8]'
            : weather?.condition === 'cloudy' || weather?.condition === 'fog'
            ? 'border-[#C7CFD6] bg-gradient-to-b from-[#89A8C7] via-[#AEC5DC] to-[#D4E2EE]'
            : 'border-[#D7CAA8] bg-gradient-to-b from-[#69B5F5] via-[#9FD4FA] to-[#CDE8FC]'
        }`}
      >
        {/* Sky Atmosphere: Daytime Clouds & Apple Tree vs. Nighttime Stars, Moon & Glowing Lamp */}
        {!isNightScene ? (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-4 left-8 w-24 h-7 rounded-full bg-white/80 blur-[1px]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-9 right-16 w-32 h-8 rounded-full bg-white/75 blur-[1px]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-4 right-10 sm:right-20 w-24 h-24 rounded-full bg-[#4FA866] border-4 border-[#3E8E53] opacity-90"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-5 right-16 sm:right-28 w-7 h-7 rounded-full bg-[#E8524A] border-2 border-[#B8322B]"
            />
          </>
        ) : (
          <>
            {/* Twinkling Night Stars */}
            {[
              { top: '14px', left: '12%', size: 4 },
              { top: '26px', left: '28%', size: 3 },
              { top: '18px', left: '48%', size: 5 },
              { top: '34px', left: '66%', size: 3.5 },
              { top: '16px', left: '82%', size: 4.5 },
              { top: '46px', left: '90%', size: 3 },
              { top: '42px', left: '19%', size: 3 },
            ].map((st, idx) => (
              <span
                key={idx}
                aria-hidden="true"
                style={{ top: st.top, left: st.left, width: st.size, height: st.size }}
                className="pointer-events-none absolute rounded-full bg-[#FFF7C2] shadow-[0_0_8px_#FFF7C2] animate-pulse"
              />
            ))}
            {/* Soft Moonlit Cloud Wisps */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-6 left-10 w-32 h-8 rounded-full bg-[#53609B]/45 blur-[3px]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-4 right-12 w-12 h-12 rounded-full bg-[#FFF4C2] shadow-[0_0_24px_rgba(255,244,194,0.65)] opacity-90"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-3 right-10 w-11 h-11 rounded-full bg-[#222B56]"
            />
            {/* Warm Glowing Streetlamp Halo on Left */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-10 left-3 w-24 h-24 rounded-full bg-[#FFE28A]/20 blur-xl"
            />
          </>
        )}

        {/* Live Jeonnam Weather Effects over the Bulletin Board Scene */}
        {weather && (
          <WeatherEffectsOverlay
            condition={weather.condition}
            isNight={isNightScene}
            className="z-[25]"
          />
        )}

        {/* Bulletin Board Structure */}
        <div className="relative z-10 max-w-5xl mx-auto">
          {/* Perched Birds (Day: Yellow Canary Birds / Night: Fluffy White Snowy Owls) */}
          <div className="relative flex flex-wrap items-end justify-between gap-2 px-4 sm:px-10 -mb-2 z-20 pointer-events-none">
            <div className="flex items-end gap-1.5 sm:gap-3">
              {!isNightScene ? (
                <>
                  <div className="animate-bounce [animation-duration:3.2s]">
                    <CanaryBirdSvg facing="front" />
                  </div>
                  {birdCount >= 2 && (
                    <div className="animate-bounce [animation-duration:3.7s] [animation-delay:0.4s]">
                      <CanaryBirdSvg facing="right" />
                    </div>
                  )}
                  {birdCount >= 3 && (
                    <div className="hidden sm:block animate-bounce [animation-duration:3.4s] [animation-delay:0.8s]">
                      <CanaryBirdSvg facing="left" />
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="animate-bounce [animation-duration:4.1s]">
                    <WhiteOwlSvg size="sm" />
                  </div>
                  {birdCount >= 2 && (
                    <div className="animate-bounce [animation-duration:4.6s] [animation-delay:0.5s]">
                      <WhiteOwlSvg size="md" />
                    </div>
                  )}
                  {birdCount >= 3 && (
                    <div className="hidden sm:block animate-bounce [animation-duration:4.3s] [animation-delay:0.9s]">
                      <WhiteOwlSvg size="lg" />
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="mb-2.5 flex flex-wrap items-center justify-end gap-1.5">
              <WeatherLiveBadge weather={weather} isNight={isNightScene} compact />
              <span
                className={`px-3 py-1 rounded-full border-2 text-[11px] font-bold shadow-xs inline-flex items-center gap-1.5 ${
                  isNightScene
                    ? 'bg-[#252E54]/95 border-[#5B6AA6] text-[#F2F5FF]'
                    : 'bg-[#FFFDF6]/95 border-[#E5D9B8] text-[#4A3B2C]'
                }`}
              >
                {isNightScene ? (
                  <Moon className="w-3.5 h-3.5 text-[#FFE684]" />
                ) : (
                  <Sun className="w-3.5 h-3.5 text-[#E59E23]" />
                )}
                <span>
                  {isNightScene ? '밤 부엉이' : '낮 노란새'} · KST {kstClock.label}
                </span>
              </span>
            </div>
          </div>

          {/* Sloped Wooden Roof (Day: Sunlit Olive Green / Night: Moonlit Indigo-Slate) */}
          <div
            className={`relative mx-0 sm:mx-1 h-8 sm:h-10 rounded-t-[14px] border-2 shadow-inner transition-colors duration-500 ${
              isNightScene
                ? 'bg-gradient-to-b from-[#6E80B8] via-[#4D5D92] to-[#323F69] border-[#253052]'
                : 'bg-gradient-to-b from-[#8CA177] via-[#7A8F67] to-[#637752] border-[#4F6140]'
            }`}
          >
            <div className="absolute inset-x-3 top-1.5 h-1 rounded-full bg-white/20" />
            {/* Metallic Silver Hinges */}
            <div className="absolute -bottom-2.5 left-1/4 w-6 h-4 rounded-xs bg-gradient-to-b from-[#ECEFF1] to-[#B6BEC4] border border-[#6E777E] shadow-xs flex flex-col justify-around px-1">
              <span className="h-0.5 bg-[#6E777E]/60 rounded-full" />
              <span className="h-0.5 bg-[#6E777E]/60 rounded-full" />
            </div>
            <div className="absolute -bottom-2.5 right-1/4 w-6 h-4 rounded-xs bg-gradient-to-b from-[#ECEFF1] to-[#B6BEC4] border border-[#6E777E] shadow-xs flex flex-col justify-around px-1">
              <span className="h-0.5 bg-[#6E777E]/60 rounded-full" />
              <span className="h-0.5 bg-[#6E777E]/60 rounded-full" />
            </div>
          </div>

          {/* Outer Wooden Frame around Corkboard */}
          <div
            className={`relative mx-1 sm:mx-3 p-3 sm:p-5 border-x-2 border-b-2 rounded-b-[12px] shadow-xl transition-colors duration-500 ${
              isNightScene
                ? 'bg-gradient-to-b from-[#3A4A53] to-[#2B3741] border-[#202A33]'
                : 'bg-gradient-to-b from-[#6F845D] to-[#5E724E] border-[#4A5B3C]'
            }`}
          >
            {/* Corkboard Surface (Day: Warm Sunlit Cork / Night: Cozy Moonlit Cork) */}
            <div
              className={`relative rounded-[10px] p-4 sm:p-6 border-[4px] shadow-[inset_0_4px_14px_rgba(32,20,10,0.42)] min-h-[360px] transition-colors duration-500 ${
                isNightScene ? 'border-[#25313B]' : 'border-[#516442]'
              }`}
              style={{
                backgroundColor: isNightScene ? '#8A6D51' : '#C99B68',
                backgroundImage: isNightScene
                  ? 'radial-gradient(rgba(30, 24, 38, 0.28) 1.2px, transparent 1.2px), radial-gradient(rgba(235, 220, 200, 0.14) 1px, transparent 1px)'
                  : 'radial-gradient(rgba(116, 75, 34, 0.22) 1.2px, transparent 1.2px), radial-gradient(rgba(255, 232, 198, 0.22) 1px, transparent 1px)',
                backgroundSize: '18px 18px, 27px 27px',
                backgroundPosition: '0 0, 9px 9px',
              }}
            >
              {/* Pinned Notes Masonry/Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                {/* PINNED NOTE 1: 영광옥당중학교 급식메뉴 */}
                {showMeal && (
                  <article className="relative rounded-[6px] bg-[#E5F6E9] border border-[#BFE3C8] p-4 sm:p-5 shadow-[0_6px_14px_rgba(61,39,17,0.28)] -rotate-[0.6deg] hover:rotate-0 transition-transform">
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <PushPin style="pink_flower" />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 pb-2.5 border-b-2 border-dashed border-[#B7DDC1]">
                      <div className="flex items-center gap-2">
                        <UtensilsCrossed className="w-4 h-4 text-[#2E7D58]" />
                        <h3 className="text-base font-royal text-[#26543E]">
                          {OKDANG_SCHOOL_INFO.schoolName} 급식메뉴
                        </h3>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => shiftWeek(-1)}
                          aria-label="이전 주 급식"
                          className="w-7 h-7 rounded-lg bg-white/85 border border-[#BFE3C8] text-[#2E7D58] flex items-center justify-center hover:bg-white"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setWeekMonday(getMondayOfWeek(new Date()))}
                          className="px-2 h-7 rounded-lg bg-white/85 border border-[#BFE3C8] text-[11px] font-bold text-[#2E7D58] hover:bg-white whitespace-nowrap"
                        >
                          {weekRangeLabel}
                        </button>
                        <button
                          type="button"
                          onClick={() => shiftWeek(1)}
                          aria-label="다음 주 급식"
                          className="w-7 h-7 rounded-lg bg-white/85 border border-[#BFE3C8] text-[#2E7D58] flex items-center justify-center hover:bg-white"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {mealsLoading ? (
                      <div className="py-10 flex items-center justify-center gap-2 text-xs font-bold text-[#3B7056]">
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>나이스(NEIS)에서 영광옥당중 급식표를 가져오는 중...</span>
                      </div>
                    ) : mealsError ? (
                      <div className="py-8 text-center space-y-2">
                        <p className="text-xs font-bold text-[#A63A44]">{mealsError}</p>
                        <button
                          type="button"
                          onClick={() => setWeekMonday(new Date(weekMonday.getTime()))}
                          className="px-3 py-1.5 rounded-xl bg-white border border-[#BFE3C8] text-xs font-bold text-[#2E7D58]"
                        >
                          다시 불러오기
                        </button>
                      </div>
                    ) : meals.length === 0 ? (
                      <div className="py-8 text-center space-y-2">
                        <p className="text-xs font-bold text-[#3B7056]">
                          이 주({weekRangeLabel})에는 등록된 급식 식단이 없어요.
                        </p>
                        <p className="text-[11px] text-[#5C7F6C]">
                          방학·휴일 기간이거나 식단표가 아직 등록되지 않았을 수 있어요. 화살표로 다른 주를 확인해 보세요!
                        </p>
                      </div>
                    ) : (
                      <div className="mt-3 space-y-3">
                        {/* Weekday Selector Tabs */}
                        <div className="flex flex-wrap gap-1.5">
                          {meals.map((m) => {
                            const active = selectedMeal?.ymd === m.ymd;
                            const isToday = m.ymd === formatYmd(new Date());
                            return (
                              <button
                                key={m.ymd}
                                type="button"
                                onClick={() => setSelectedMealYmd(m.ymd)}
                                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all whitespace-nowrap ${
                                  active
                                    ? 'bg-[#3C9A6E] border-[#297451] text-white shadow-xs'
                                    : 'bg-white/80 border-[#C6E5CE] text-[#35664D] hover:bg-white'
                                }`}
                              >
                                {m.dateLabel}
                                {isToday ? ' · 오늘' : ''}
                              </button>
                            );
                          })}
                        </div>

                        {/* Selected Day Menu */}
                        {selectedMeal && (
                          <div className="rounded-2xl bg-white/85 border border-[#C6E5CE] p-3.5 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-royal text-[#26543E]">
                                {selectedMeal.dateLabel} · {selectedMeal.mealName}
                              </span>
                              <div className="flex items-center gap-2">
                                {selectedMeal.calories && (
                                  <span className="text-[11px] font-mono font-bold text-[#3C8E65]">
                                    {selectedMeal.calories}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setShowAllergens((prev) => !prev)}
                                  className="text-[10px] font-bold text-[#5A876E] underline"
                                >
                                  {showAllergens ? '알레르기 숨기기' : '알레르기 번호'}
                                </button>
                              </div>
                            </div>

                            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {selectedMeal.dishes.map((dish, idx) => (
                                <li
                                  key={`${selectedMeal.ymd}-${idx}`}
                                  className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#F3FBF5] border border-[#DCF0E2] text-xs text-[#2F473B]"
                                >
                                  <span className="font-bold truncate">{dish.name}</span>
                                  {showAllergens && dish.allergens && (
                                    <span className="text-[10px] font-mono text-[#7C9A89] shrink-0">
                                      ({dish.allergens})
                                    </span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                )}

                {/* PINNED NOTE 2: 영광옥당중학교 학사일정 */}
                {showSchedule && (
                  <article className="relative rounded-[6px] bg-[#FCF6E1] border border-[#E6D9B2] p-4 sm:p-5 shadow-[0_6px_14px_rgba(61,39,17,0.28)] rotate-[0.7deg] hover:rotate-0 transition-transform">
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <PushPin style="yellow_flower" />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 pb-2.5 border-b-2 border-dashed border-[#E4D5A9]">
                      <div className="flex items-center gap-2">
                        <CalendarDays className="w-4 h-4 text-[#B87B0E]" />
                        <h3 className="text-base font-royal text-[#5C4418]">
                          {OKDANG_SCHOOL_INFO.schoolName} 학사일정
                        </h3>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => shiftMonth(-1)}
                          aria-label="이전 달 학사일정"
                          className="w-7 h-7 rounded-lg bg-white/85 border border-[#E6D9B2] text-[#8A5A08] flex items-center justify-center hover:bg-white"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const now = new Date();
                            setSchedYear(now.getFullYear());
                            setSchedMonth(now.getMonth() + 1);
                          }}
                          className="px-2.5 h-7 rounded-lg bg-white/85 border border-[#E6D9B2] text-[11px] font-bold text-[#8A5A08] hover:bg-white whitespace-nowrap"
                        >
                          {schedYear}년 {schedMonth}월
                        </button>
                        <button
                          type="button"
                          onClick={() => shiftMonth(1)}
                          aria-label="다음 달 학사일정"
                          className="w-7 h-7 rounded-lg bg-white/85 border border-[#E6D9B2] text-[#8A5A08] flex items-center justify-center hover:bg-white"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {schedLoading ? (
                      <div className="py-10 flex items-center justify-center gap-2 text-xs font-bold text-[#8A6D3B]">
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>나이스(NEIS)에서 영광옥당중 학사일정을 가져오는 중...</span>
                      </div>
                    ) : schedError ? (
                      <div className="py-8 text-center text-xs font-bold text-[#A63A44]">{schedError}</div>
                    ) : visibleSchedules.length === 0 ? (
                      <div className="py-8 text-center space-y-2">
                        <p className="text-xs font-bold text-[#8A6D3B]">
                          {schedYear}년 {schedMonth}월 주요 학사일정이 없어요.
                        </p>
                        {schedules.length > 0 && !showSaturdayOff && (
                          <button
                            type="button"
                            onClick={() => setShowSaturdayOff(true)}
                            className="text-[11px] font-bold text-[#B87B0E] underline"
                          >
                            토요휴업일 포함해 보기 ({schedules.length}건)
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="mt-3 space-y-2">
                        <div className="max-h-[255px] overflow-y-auto pr-1 space-y-1.5">
                          {visibleSchedules.map((ev) => {
                            const dday = computeDdayLabel(ev.ymd);
                            return (
                              <div
                                key={`${ev.ymd}-${ev.eventName}`}
                                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border ${
                                  ev.isHoliday
                                    ? 'bg-[#FFF3F1] border-[#F4CFC9]'
                                    : 'bg-white/85 border-[#EFE2BD]'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[11px] font-mono font-bold text-[#9C6C14] whitespace-nowrap">
                                      {ev.dateLabel}
                                    </span>
                                    <span className="text-[10px] font-bold text-[#9A8A74]">
                                      {ev.gradesLabel}
                                    </span>
                                  </div>
                                  <p
                                    className={`text-xs font-bold truncate mt-0.5 ${
                                      ev.isHoliday ? 'text-[#B8453E]' : 'text-[#4A3B2C]'
                                    }`}
                                  >
                                    {ev.eventName}
                                  </p>
                                </div>
                                {dday && (
                                  <span className="shrink-0 px-2 py-0.5 rounded-lg bg-[#FCE7A8] text-[#7D5308] font-mono text-[10px] font-bold">
                                    {dday}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        <div className="flex items-center justify-between pt-1 text-[11px] text-[#8A6D3B]">
                          <span>나이스(NEIS) 실시간 연동</span>
                          <button
                            type="button"
                            onClick={() => setShowSaturdayOff((prev) => !prev)}
                            className="font-bold underline"
                          >
                            {showSaturdayOff ? '토요휴업일 숨기기' : '토요휴업일 포함'}
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                )}

                {/* TEACHER BULLETIN POSTS AS PINNED PASTEL NOTES */}
                {showNotices &&
                  sortedPosts.map((post, idx) => {
                    const palette = NOTE_STYLES[post.noteColor] ?? NOTE_STYLES.cream;
                    const tilts = [
                      '-rotate-[1.1deg]',
                      'rotate-[0.9deg]',
                      '-rotate-[0.5deg]',
                      'rotate-[1.2deg]',
                    ];
                    const tiltClass = tilts[idx % tilts.length];
                    return (
                      <article
                        key={post.id}
                        onClick={() => setReadingPost(post)}
                        className={`group relative rounded-[6px] ${palette.bg} border ${palette.border} p-4 sm:p-5 shadow-[0_6px_14px_rgba(61,39,17,0.28)] ${tiltClass} hover:rotate-0 hover:-translate-y-0.5 transition-all cursor-pointer`}
                      >
                        {/* Top Decorative Pushpin */}
                        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                          <PushPin style={post.pinStyle} />
                        </div>

                        <div className="flex items-start justify-between gap-2 pt-1">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              {post.pinned && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#FFE699] text-[#7D5308] text-[10px] font-bold">
                                  <Pin className="w-2.5 h-2.5" />
                                  <span>중요</span>
                                </span>
                              )}
                              <h3 className="text-base font-royal text-[#4A3B2C] truncate">{post.title}</h3>
                            </div>
                            <p className="text-[11px] font-bold text-[#8A7863] mt-0.5">
                              {post.authorName} · {formatPostDate(post)}
                            </p>
                          </div>

                          {isKingView && (
                            <button
                              type="button"
                              disabled={deletingPostId === post.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeletePost(post);
                              }}
                              aria-label={`${post.title} 공지 삭제`}
                              className="w-8 h-8 rounded-xl text-[#C24C57] hover:bg-white/80 flex items-center justify-center shrink-0 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>

                        <p className="mt-2.5 text-xs text-[#4A3B2C] leading-relaxed whitespace-pre-line line-clamp-4">
                          {post.content}
                        </p>

                        <p className="mt-2.5 text-[11px] font-bold text-[#46A87C]">
                          눌러서 전체 메모 읽기 →
                        </p>
                      </article>
                    );
                  })}

                {/* Empty teacher notice prompt when filtering only notices */}
                {showNotices && sortedPosts.length === 0 && sectionFilter === 'notices' && (
                  <div className="lg:col-span-2 relative rounded-[6px] bg-[#FCF6E1] border border-[#E6D9B2] p-8 text-center shadow-md space-y-2.5">
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <PushPin style="blue_pin" />
                    </div>
                    <p className="text-sm font-royal text-[#4A3B2C]">아직 붙어 있는 선생님 공지 메모가 없어요</p>
                    <p className="text-xs text-[#7D6B55]">
                      {isKingView
                        ? '오른쪽 위 "게시판 글 작성" 버튼을 눌러 우리 반 안내 메모를 붙여 보세요!'
                        : '선생님이 새 소식을 붙이면 노란 새와 함께 이곳에 나타나요.'}
                    </p>
                  </div>
                )}
              </div>

              {/* Cute spare red & blue pins in the bottom-left cork corner just like Animal Crossing */}
              <div aria-hidden="true" className="pointer-events-none flex items-center gap-2 mt-5 opacity-90">
                <span className="w-3 h-3 rounded-full bg-[#E84A5F] border border-[#A62436] shadow-xs" />
                <span className="w-3 h-3 rounded-full bg-[#2567E8] border border-[#16419C] shadow-xs translate-y-1.5" />
              </div>
            </div>

            {/* Metallic Bottom Latch Handle */}
            <div
              aria-hidden="true"
              className="mx-auto mt-2 w-14 h-2.5 rounded-full bg-gradient-to-b from-[#DFE5E8] to-[#9DA6AC] border border-[#5D666C]"
            />
          </div>

          {/* Wooden Support Legs Standing on Plaza Brick Ground */}
          <div aria-hidden="true" className="flex items-end justify-between px-8 sm:px-14">
            <div
              className={`w-6 sm:w-8 h-9 sm:h-11 border-x-2 relative transition-colors duration-500 ${
                isNightScene
                  ? 'bg-gradient-to-r from-[#28333D] via-[#34424E] to-[#232D36] border-[#1B232B]'
                  : 'bg-gradient-to-r from-[#586B49] via-[#6B8059] to-[#526444] border-[#425236]'
              }`}
            >
              <div
                className={`absolute -bottom-1 -left-1 -right-1 h-2 rounded-xs border ${
                  isNightScene ? 'bg-[#868FA3] border-[#5F687D]' : 'bg-[#DCD6C8] border-[#A69E8C]'
                }`}
              />
            </div>
            <div
              className={`w-6 sm:w-8 h-9 sm:h-11 border-x-2 relative transition-colors duration-500 ${
                isNightScene
                  ? 'bg-gradient-to-r from-[#28333D] via-[#34424E] to-[#232D36] border-[#1B232B]'
                  : 'bg-gradient-to-r from-[#586B49] via-[#6B8059] to-[#526444] border-[#425236]'
              }`}
            >
              <div
                className={`absolute -bottom-1 -left-1 -right-1 h-2 rounded-xs border ${
                  isNightScene ? 'bg-[#868FA3] border-[#5F687D]' : 'bg-[#DCD6C8] border-[#A69E8C]'
                }`}
              />
            </div>
          </div>
        </div>

        {/* Plaza Brick Floor Strip (Day: Sunlit Terracotta / Night: Moonlit Dusk Brick) */}
        <div
          aria-hidden="true"
          className={`-mx-3 sm:-mx-6 h-7 border-t-2 transition-colors duration-500 ${
            isNightScene ? 'border-[#54404A]' : 'border-[#C78556]'
          }`}
          style={{
            backgroundColor: isNightScene ? '#674D52' : '#DA9664',
            backgroundImage: isNightScene
              ? 'repeating-linear-gradient(90deg, rgba(32, 22, 42, 0.34) 0 2px, transparent 2px 34px), repeating-linear-gradient(0deg, rgba(32, 22, 42, 0.3) 0 2px, transparent 2px 14px)'
              : 'repeating-linear-gradient(90deg, rgba(145, 76, 36, 0.25) 0 2px, transparent 2px 34px), repeating-linear-gradient(0deg, rgba(145, 76, 36, 0.22) 0 2px, transparent 2px 14px)',
          }}
        />
      </section>

      {/* Teacher Write Bulletin Post Sheet */}
      <BottomSheet
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="게시판 새 메모지 작성"
        subtitle="작성한 글은 동물의 숲 코르크 게시판에 바로 압정으로 붙어요."
        footer={
          <button
            type="button"
            disabled={savingPost || !postTitle.trim() || !postContent.trim()}
            onClick={handleCreatePost}
            className="w-full min-h-[48px] rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-sm font-bold hover:bg-[#3A966C] disabled:opacity-50"
          >
            {savingPost ? '붙이는 중...' : '게시판에 메모 붙이기'}
          </button>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#5C4C3A] mb-1">제목</label>
            <input
              type="text"
              maxLength={50}
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              placeholder="예: 내일 체육대회 준비물 안내"
              className="w-full min-h-[44px] px-3.5 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#5C4C3A] mb-1">내용</label>
            <textarea
              rows={5}
              maxLength={600}
              value={postContent}
              onChange={(e) => setPostContent(e.target.value)}
              placeholder="학생들에게 전달할 알림장, 준비물, 행사 소식을 자유롭게 적어 주세요."
              className="w-full p-3.5 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm leading-relaxed"
            />
          </div>

          {/* Note Paper Color Picker */}
          <div>
            <p className="text-xs font-bold text-[#5C4C3A] mb-2">메모지 색상</p>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(NOTE_STYLES) as BulletinNoteColor[]).map((colorKey) => {
                const st = NOTE_STYLES[colorKey];
                const active = postColor === colorKey;
                return (
                  <button
                    key={colorKey}
                    type="button"
                    onClick={() => setPostColor(colorKey)}
                    className={`min-h-[38px] px-3 rounded-xl border-2 text-xs font-bold flex items-center gap-1.5 transition-all ${
                      active ? 'border-[#46A87C] ring-2 ring-[#46A87C]/25' : 'border-[#E5D9B8]'
                    }`}
                    style={{ backgroundColor: st.swatch }}
                  >
                    <span>{st.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pushpin Style Picker */}
          <div>
            <p className="text-xs font-bold text-[#5C4C3A] mb-2">압정 모양</p>
            <div className="flex flex-wrap gap-2">
              {PIN_OPTIONS.map((pin) => {
                const active = postPin === pin.id;
                return (
                  <button
                    key={pin.id}
                    type="button"
                    onClick={() => setPostPin(pin.id)}
                    className={`min-h-[40px] px-3 rounded-xl border-2 text-xs font-bold flex items-center gap-1.5 bg-white ${
                      active ? 'border-[#46A87C] bg-[#E8F7EE] text-[#286C4D]' : 'border-[#E5D9B8] text-[#5C4C3A]'
                    }`}
                  >
                    <PushPin style={pin.id} />
                    <span>{pin.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pin to top toggle */}
          <label className="flex items-center gap-2.5 p-3 rounded-2xl bg-[#FAF5E6] border border-[#E5D9B8] cursor-pointer">
            <input
              type="checkbox"
              checked={postPinned}
              onChange={(e) => setPostPinned(e.target.checked)}
              className="w-4 h-4 accent-[#46A87C]"
            />
            <span className="text-xs font-bold text-[#4A3B2C]">중요 공지로 상단에 우선 표시</span>
          </label>
        </div>
      </BottomSheet>

      {/* Full Notice Reader Sheet */}
      <BottomSheet
        open={readingPost !== null}
        onClose={() => setReadingPost(null)}
        title={readingPost?.title ?? ''}
        subtitle={readingPost ? `${readingPost.authorName} · ${formatPostDate(readingPost)}` : ''}
        footer={
          readingPost ? (
            <div className="flex items-center gap-2">
              {isKingView && (
                <button
                  type="button"
                  disabled={deletingPostId === readingPost.id}
                  onClick={() => handleDeletePost(readingPost)}
                  className="min-h-[46px] px-4 rounded-2xl border-2 border-[#F3C9C9] bg-[#FFF2F2] text-[#C24C57] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#FDE4E4]"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>삭제</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setReadingPost(null)}
                className="flex-1 min-h-[46px] rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-sm font-bold hover:bg-[#3A966C]"
              >
                닫기
              </button>
            </div>
          ) : undefined
        }
      >
        {readingPost && (
          <div
            className={`relative rounded-2xl p-5 border-2 ${
              (NOTE_STYLES[readingPost.noteColor] ?? NOTE_STYLES.cream).bg
            } ${(NOTE_STYLES[readingPost.noteColor] ?? NOTE_STYLES.cream).border}`}
          >
            <div className="flex items-center gap-2 mb-3">
              <PushPin style={readingPost.pinStyle} />
              {readingPost.pinned && (
                <span className="px-2 py-0.5 rounded-lg bg-[#FFE699] text-[#7D5308] text-[11px] font-bold">
                  중요 공지
                </span>
              )}
            </div>
            <p className="text-sm text-[#4A3B2C] leading-relaxed whitespace-pre-line">
              {readingPost.content}
            </p>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
