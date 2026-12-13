import { useState } from 'react';
import {
  ArrowRight,
  ClipboardList,
  Lock,
  Scale,
  Settings,
  ShoppingBag,
  Smile,
  Swords,
  Trees,
  Users,
} from 'lucide-react';
import type { AvatarProfile, CastleStage, Kingdom } from '../types/kingdom';
import { KingdomFlag } from './KingdomFlag';
import { AvatarBadge } from './AvatarBadge';
import { NightAtmosphereOverlay } from './NightAtmosphereOverlay';
import { WeatherEffectsOverlay, WeatherLiveBadge } from './WeatherEffectsOverlay';
import type { JeonnamWeather } from '../services/weatherService';

export type KingdomDestinationTab = 'plaza' | 'bulletin' | 'citizens' | 'shop' | 'law' | 'quests' | 'profile';

export interface LockedStageNotice {
  stage: number;
  name: string;
  minPoints: number;
  neededPoints: number;
  isPastStage: boolean;
}

interface CastleInteractiveMapProps {
  kingdom: Kingdom;
  displayedStage: CastleStage;
  currentStageNum: number;
  previewStageNum: number | null;
  lockedStageNotice?: LockedStageNotice | null;
  onDismissLockedNotice?: () => void;
  isKingView: boolean;
  isNightScene: boolean;
  weather: JeonnamWeather | null;
  citizenCount: number;
  currentAvatar: AvatarProfile;
  onNavigate: (tab: KingdomDestinationTab) => void;
  onOpenSettings: () => void;
}

interface LandmarkSpot {
  tab: KingdomDestinationTab;
  label: string;
  placeName: string;
  description: string;
  icon: typeof Users;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  xPercent: number;
  yPercent: number;
  align: 'left' | 'center' | 'right';
}

export function CastleInteractiveMap({
  kingdom,
  displayedStage,
  currentStageNum,
  previewStageNum,
  lockedStageNotice = null,
  onDismissLockedNotice,
  isKingView,
  isNightScene,
  weather,
  citizenCount,
  currentAvatar,
  onNavigate,
  onOpenSettings,
}: CastleInteractiveMapProps) {
  const [hoveredTab, setHoveredTab] = useState<KingdomDestinationTab | null>(null);

  const landmarks: LandmarkSpot[] = [
    {
      tab: 'citizens',
      label: '주민',
      placeName: '오리 주민 광장',
      description: `우리 반 ${citizenCount}명의 오리 주민 명단과 1인 1역 관직·작위 승급을 확인해요.`,
      icon: Users,
      accentBg: 'bg-[#46A87C]',
      accentText: 'text-[#286C4D]',
      accentBorder: 'border-[#338560]',
      xPercent: 16,
      yPercent: 55,
      align: 'left',
    },
    {
      tab: 'shop',
      label: '상점',
      placeName: '왕국 특권 상점',
      description: `모은 ${kingdom.currencyName}(으)로 자리 선택권·간식 쿠폰을 사고 경매에 참여해요.`,
      icon: ShoppingBag,
      accentBg: 'bg-[#E59235]',
      accentText: 'text-[#9A580B]',
      accentBorder: 'border-[#BE721E]',
      xPercent: 31,
      yPercent: 34,
      align: 'left',
    },
    {
      tab: 'profile',
      label: '프로필',
      placeName: '3D 캐릭터 하우스',
      description: isKingView
        ? '국왕 사람 캐릭터의 왕관·왕 옷과 학생 오리 도감을 꾸며요.'
        : '내 3D 오리 캐릭터의 표정, 깃털 색, 옷과 악세서리를 꾸며요.',
      icon: Smile,
      accentBg: 'bg-[#4CA7C2]',
      accentText: 'text-[#246D80]',
      accentBorder: 'border-[#33829A]',
      xPercent: 51,
      yPercent: 45,
      align: 'center',
    },
    {
      tab: 'law',
      label: '헌법',
      placeName: '숲속 의회 · 헌법',
      description: '우리 반 왕국 헌법 조항, 봉사 대체 신청과 익명 청원함을 확인해요.',
      icon: Scale,
      accentBg: 'bg-[#866BC4]',
      accentText: 'text-[#5A4296]',
      accentBorder: 'border-[#6A50A8]',
      xPercent: 70,
      yPercent: 34,
      align: 'right',
    },
    {
      tab: 'quests',
      label: '퀘스트',
      placeName: '원정 게시판 · 연대기',
      description: '드래곤 원정, 주간 협동·일일 퀘스트와 우리 반 숲속 연대기를 봐요.',
      icon: Swords,
      accentBg: 'bg-[#D95B66]',
      accentText: 'text-[#A63540]',
      accentBorder: 'border-[#B5424C]',
      xPercent: 84,
      yPercent: 55,
      align: 'right',
    },
    {
      tab: 'plaza',
      label: '광장',
      placeName: '숲속 마을 광장',
      description: '우리 반 친구들과 국왕님이 자유롭게 거니는 동물의 숲 마을 광장에서 전체 채팅을 나눠요.',
      icon: Trees,
      accentBg: 'bg-[#3FA17B]',
      accentText: 'text-[#246C50]',
      accentBorder: 'border-[#2A7B5C]',
      xPercent: 42,
      yPercent: 68,
      align: 'center',
    },
    {
      tab: 'bulletin',
      label: '게시판',
      placeName: '마을 알림 게시판',
      description: '영광옥당중학교 급식메뉴, 학사일정과 선생님이 붙여 둔 공지 메모를 확인해요.',
      icon: ClipboardList,
      accentBg: 'bg-[#6F845D]',
      accentText: 'text-[#4B5D3C]',
      accentBorder: 'border-[#4F6140]',
      xPercent: 61,
      yPercent: 68,
      align: 'center',
    },
  ];

  return (
    <div
      className={`relative aspect-[16/10] min-h-[290px] sm:min-h-[340px] w-full rounded-[24px] border-2 select-none transition-colors duration-500 ${
        isNightScene ? 'bg-[#141C3D] border-[#3B4A7E]' : 'bg-[#6DB894] border-[#E5D9B8]'
      }`}
    >
      {/* Clipped Background Artwork & Contrast Scrim (auto KST Day / Night) */}
      <div className="absolute inset-0 rounded-[22px] overflow-hidden">
        <img
          src={displayedStage.image}
          alt={`${displayedStage.name} 동물의 숲 스타일 인터랙티브 왕국 지도`}
          referrerPolicy="no-referrer"
          className={`w-full h-full object-cover transition-[opacity,filter] duration-700 ${
            isNightScene
              ? 'brightness-[0.52] contrast-[1.12] saturate-[0.86] -hue-rotate-10'
              : weather?.condition === 'rain' || weather?.condition === 'thunder'
              ? 'brightness-[0.88] saturate-[0.88]'
              : weather?.condition === 'cloudy' || weather?.condition === 'fog'
              ? 'brightness-[0.94] saturate-[0.92]'
              : ''
          }`}
        />
        {isNightScene && <NightAtmosphereOverlay variant="kingdom" />}
        {weather && (
          <WeatherEffectsOverlay condition={weather.condition} isNight={isNightScene} />
        )}
        <div
          className={`absolute inset-0 bg-gradient-to-t ${
            isNightScene
              ? 'from-[#0D1433]/88 via-transparent to-transparent'
              : 'from-[#1E3124]/85 via-[#1E3124]/15 to-[#1E3124]/15'
          }`}
        />
      </div>

      {/* Top Overlay: Kingdom Flag, Live Jeonnam Weather & Edit */}
      <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
          <div
            className={`flex items-center gap-2 px-3 py-1.5 rounded-2xl shadow-xs border-2 ${
              isNightScene
                ? 'bg-[#1D2548]/95 text-[#EEF3FF] border-[#4D609B]'
                : 'bg-[#FFFDF6] text-[#4A3B2C] border-[#E5D9B8]'
            }`}
          >
            <KingdomFlag
              primary={kingdom.flagPrimary}
              secondary={kingdom.flagSecondary}
              pattern={kingdom.flagPattern}
              emblem={kingdom.flagEmblem}
              className="w-7 h-5"
            />
            <span className="text-xs font-royal truncate max-w-[140px] sm:max-w-[180px]">
              {kingdom.name}
            </span>
          </div>
          <WeatherLiveBadge weather={weather} isNight={isNightScene} compact />
        </div>

        {isKingView && (
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="왕국 설정"
            className={`pointer-events-auto min-h-[38px] px-3 rounded-2xl border-2 text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap ${
              isNightScene
                ? 'bg-[#1D2548]/95 text-[#EEF3FF] border-[#4D609B] hover:bg-[#293463]'
                : 'bg-[#FFFDF6] text-[#4A3B2C] border-[#E5D9B8] hover:bg-[#FAF3DF]'
            }`}
          >
            <Settings className={`w-3.5 h-3.5 ${isNightScene ? 'text-[#FFE28A]' : 'text-[#46A87C]'}`} />
            <span>섬 꾸미기</span>
          </button>
        )}
      </div>

      {/* Interactive Island Landmark Hotspots */}
      <div
        role="navigation"
        aria-label="왕국 배경 바로가기 지도"
        className="absolute inset-0 z-20 pointer-events-none"
      >
        {landmarks.map((spot) => {
          const Icon = spot.icon;
          const isHovered = hoveredTab === spot.tab;
          const tooltipHorizontalClass =
            spot.align === 'left'
              ? 'left-0'
              : spot.align === 'right'
              ? 'right-0'
              : 'left-1/2 -translate-x-1/2';
          const tailHorizontalClass =
            spot.align === 'left'
              ? 'left-6'
              : spot.align === 'right'
              ? 'right-6'
              : 'left-1/2 -translate-x-1/2';

          return (
            <div
              key={spot.tab}
              style={{ left: `${spot.xPercent}%`, top: `${spot.yPercent}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto ${
                isHovered ? 'z-40' : 'z-20'
              }`}
              onMouseEnter={() => setHoveredTab(spot.tab)}
              onMouseLeave={() => setHoveredTab((prev) => (prev === spot.tab ? null : prev))}
            >
              {/* Hover / Focus Animal Crossing Speech-Bubble Tooltip */}
              <div
                role="tooltip"
                aria-hidden={!isHovered}
                className={`pointer-events-none absolute bottom-full mb-3 w-[215px] sm:w-[240px] rounded-2xl bg-[#FFFDF6] border-2 border-[#E5D9B8] px-3.5 py-2.5 shadow-lg transition-all duration-150 ease-out ${tooltipHorizontalClass} ${
                  isHovered
                    ? 'opacity-100 translate-y-0 scale-100'
                    : 'opacity-0 translate-y-1.5 scale-95'
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  {spot.tab === 'profile' ? (
                    <AvatarBadge avatar={currentAvatar} size={26} />
                  ) : (
                    <span
                      className={`w-6 h-6 rounded-xl ${spot.accentBg} text-white flex items-center justify-center shrink-0`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                  )}
                  <div className="min-w-0 leading-tight">
                    <p className="text-xs font-royal text-[#4A3B2C] truncate">
                      {spot.label} · {spot.placeName}
                    </p>
                  </div>
                </div>
                <p className="text-[11px] text-[#5C4C3A] leading-relaxed">
                  {spot.description}
                </p>
                <p className={`mt-1.5 text-[11px] font-bold flex items-center gap-1 ${spot.accentText}`}>
                  <span>클릭해서 들어가기</span>
                  <ArrowRight className="w-3 h-3" />
                </p>
                {/* Speech Bubble Pointer */}
                <span
                  aria-hidden="true"
                  className={`absolute -bottom-[7px] w-3 h-3 rotate-45 bg-[#FFFDF6] border-r-2 border-b-2 border-[#E5D9B8] ${tailHorizontalClass}`}
                />
              </div>

              {/* Clickable Island Signpost Pin */}
              <button
                type="button"
                onClick={() => onNavigate(spot.tab)}
                onFocus={() => setHoveredTab(spot.tab)}
                onBlur={() => setHoveredTab((prev) => (prev === spot.tab ? null : prev))}
                aria-label={`${spot.label} (${spot.placeName})로 이동 — ${spot.description}`}
                className={`group relative min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-2xl bg-[#FFFDF6] border-2 border-[#E5D9B8] border-b-[3px] shadow-md flex items-center gap-1.5 transition-transform duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFE99C] focus-visible:ring-offset-2 focus-visible:ring-offset-[#2F523B] cursor-pointer whitespace-nowrap ${
                  isHovered
                    ? '-translate-y-1 scale-105 border-[#46A87C]'
                    : 'hover:-translate-y-1 hover:scale-105'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-xl ${spot.accentBg} border-b-2 ${spot.accentBorder} text-white flex items-center justify-center shrink-0`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-royal text-[#4A3B2C] tracking-tight">
                  {spot.label}
                </span>
                {/* Wooden Signpost Ground Stem */}
                <span
                  aria-hidden="true"
                  className="absolute left-1/2 -bottom-[7px] -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-[#FFFDF6] border-r-2 border-b-2 border-[#E5D9B8]"
                />
              </button>
            </div>
          );
        })}
      </div>

      {/* Locked Chapter Overlay (Student View) */}
      {lockedStageNotice && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label={`${lockedStageNotice.stage}단계 잠금 안내`}
          onClick={onDismissLockedNotice}
          className="absolute inset-0 z-30 rounded-[22px] bg-[#1E3124]/75 flex items-center justify-center p-4 cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[300px] rounded-[24px] bg-[#FFFDF6] border-2 border-[#E5D9B8] px-5 py-5 text-center shadow-xl space-y-2.5 cursor-default"
          >
            <div className="w-14 h-14 rounded-2xl bg-[#FFF6DC] border-2 border-[#EED9A1] text-[#C98A1A] flex items-center justify-center mx-auto shadow-xs">
              <Lock className="w-7 h-7" strokeWidth={2.3} />
            </div>
            <div className="space-y-1">
              <p className="text-[11px] font-bold text-[#8A7863]">
                {lockedStageNotice.stage}단계 · {lockedStageNotice.name}
              </p>
              <p className="text-base font-royal text-[#4A3B2C] leading-snug">
                포인트를 모아 왕국을 확장시키세요!
              </p>
              <p className="text-xs text-[#6E5C49] leading-relaxed">
                {lockedStageNotice.isPastStage
                  ? `지금 우리 반은 ${displayedStage.stage}단계(${displayedStage.name})에 머물고 있어요.`
                  : `해금까지 ${lockedStageNotice.neededPoints}pt 남았어요 (목표 ${lockedStageNotice.minPoints}pt)`}
              </p>
            </div>
            <button
              type="button"
              onClick={onDismissLockedNotice}
              className="w-full min-h-[42px] px-4 rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-xs font-bold hover:bg-[#3A966C] active:scale-[0.98] transition-all"
            >
              현재 챕터로 돌아가기
            </button>
          </div>
        </div>
      )}

      {/* Bottom Overlay: Stage Title, Motto & Quiet Map Hint */}
      <div className="absolute bottom-3 left-4 right-4 z-10 pointer-events-none flex items-end justify-between gap-3 text-white">
        <div className="min-w-0">
          <p className="text-xs text-[#FFE99C] font-bold mb-0.5 truncate">
            {displayedStage.stage}단계 · {kingdom.castleGoalLabel}
            {previewStageNum && previewStageNum !== currentStageNum ? ' (미리보기)' : ''}
          </p>
          <h2 className="text-xl sm:text-3xl leading-tight drop-shadow-xs truncate">
            {displayedStage.name}
          </h2>
          <p className="text-xs text-[#F5F8F2] mt-0.5 line-clamp-1">{displayedStage.subtitle}</p>
        </div>

        <p className="hidden sm:block text-[11px] font-bold text-[#FFE99C] shrink-0 whitespace-nowrap drop-shadow-xs">
          장소를 클릭해 바로 이동해요
        </p>
      </div>
    </div>
  );
}
