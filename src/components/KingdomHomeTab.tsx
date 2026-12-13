import { useEffect, useState } from 'react';
import {
  Castle,
  Crown,
  Home,
  Lock,
  Minus,
  Moon,
  Plus,
  Sun,
  Trees,
} from 'lucide-react';
import {
  CASTLE_STAGES,
  FLAG_COLOR_PRESETS,
  type AvatarProfile,
  type FlagEmblem,
  type FlagPattern,
  type Kingdom,
  getCastleStage,
} from '../types/kingdom';
import {
  addCastlePoints,
  updateKingdomSettings,
} from '../services/kingdomService';
import { KingdomFlag } from './KingdomFlag';
import { BottomSheet } from './BottomSheet';
import {
  CastleInteractiveMap,
  type KingdomDestinationTab,
  type LockedStageNotice,
} from './CastleInteractiveMap';
import { useKstDayNight } from '../utils/kstTime';
import { useJeonnamWeather } from '../services/weatherService';

interface KingdomHomeTabProps {
  kingdom: Kingdom;
  citizenCount: number;
  isKingView: boolean;
  currentAvatar: AvatarProfile;
  onNavigate: (tab: KingdomDestinationTab) => void;
  onNotify: (msg: string) => void;
}

const STAGE_ICONS = [Home, Trees, Castle, Crown];

export function KingdomHomeTab({
  kingdom,
  citizenCount,
  isKingView,
  currentAvatar,
  onNavigate,
  onNotify,
}: KingdomHomeTabProps) {
  const currentStage = getCastleStage(kingdom.castlePoints);
  const [previewStageNum, setPreviewStageNum] = useState<number | null>(null);
  const [lockedStageNum, setLockedStageNum] = useState<number | null>(null);
  const [customCastleDelta, setCustomCastleDelta] = useState(15);
  const [busyAction, setBusyAction] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { kstClock, timePreview, setTimePreview, isNightScene } = useKstDayNight();
  const weather = useJeonnamWeather();

  // Reset preview / lock overlay cleanly when switching between teacher & student views
  useEffect(() => {
    if (!isKingView) {
      setPreviewStageNum(null);
    } else {
      setLockedStageNum(null);
    }
  }, [isKingView]);

  // Settings form state
  const [editName, setEditName] = useState(kingdom.name);
  const [editMotto, setEditMotto] = useState(kingdom.motto);
  const [editCurrency, setEditCurrency] = useState(kingdom.currencyName);
  const [editGoalLabel, setEditGoalLabel] = useState(kingdom.castleGoalLabel);
  const [editGoalPoints, setEditGoalPoints] = useState(kingdom.castleGoalPoints);
  const [editTax, setEditTax] = useState(kingdom.seatTaxAmount);
  const [editPrimary, setEditPrimary] = useState(kingdom.flagPrimary);
  const [editSecondary, setEditSecondary] = useState(kingdom.flagSecondary);
  const [editPattern, setEditPattern] = useState<FlagPattern>(kingdom.flagPattern);
  const [editEmblem, setEditEmblem] = useState<FlagEmblem>(kingdom.flagEmblem);

  // In student view, ALWAYS keep the map on the current chapter; only teachers can preview other stages
  const displayedStage = isKingView
    ? CASTLE_STAGES.find((s) => s.stage === previewStageNum) ?? currentStage
    : currentStage;

  const lockedStageNotice: LockedStageNotice | null = (() => {
    if (isKingView || lockedStageNum === null || lockedStageNum === currentStage.stage) {
      return null;
    }
    const target = CASTLE_STAGES.find((s) => s.stage === lockedStageNum);
    if (!target) return null;
    return {
      stage: target.stage,
      name: target.name,
      minPoints: target.minPoints,
      neededPoints: Math.max(0, target.minPoints - kingdom.castlePoints),
      isPastStage: target.stage < currentStage.stage,
    };
  })();

  const progressPct = Math.min(
    100,
    Math.round((kingdom.castlePoints / Math.max(1, kingdom.castleGoalPoints)) * 100)
  );
  const nextStageObj = CASTLE_STAGES.find((s) => s.stage === currentStage.stage + 1) ?? null;
  const remainingToNext = nextStageObj ? Math.max(0, nextStageObj.minPoints - kingdom.castlePoints) : 0;

  const handleAdjustCastle = async (delta: number) => {
    if (delta === 0) return;
    if (delta < 0 && kingdom.castlePoints <= 0) {
      onNotify('성 성장 포인트가 이미 0pt예요.');
      return;
    }
    setBusyAction(`castle_${delta}`);
    try {
      const nextVal = Math.max(0, Math.min(100000, Math.round(kingdom.castlePoints + delta)));
      await addCastlePoints(kingdom.id, kingdom.castlePoints, delta);
      onNotify(
        delta > 0
          ? `성 성장 포인트 +${delta}pt 추가! (현재 ${nextVal}pt)`
          : `성 성장 포인트 ${delta}pt 차감! (현재 ${nextVal}pt)`
      );
    } finally {
      setBusyAction('');
    }
  };

  const handleSaveSettings = async () => {
    setBusyAction('settings');
    try {
      await updateKingdomSettings(kingdom.id, {
        name: editName,
        motto: editMotto,
        currencyName: editCurrency,
        castleGoalLabel: editGoalLabel,
        castleGoalPoints: editGoalPoints,
        seatTaxAmount: editTax,
        flagPrimary: editPrimary,
        flagSecondary: editSecondary,
        flagPattern: editPattern,
        flagEmblem: editEmblem,
      });
      setSettingsOpen(false);
      onNotify('왕국 설정과 국기가 저장되었어요!');
    } finally {
      setBusyAction('');
    }
  };

  const openSettings = () => {
    setEditName(kingdom.name);
    setEditMotto(kingdom.motto);
    setEditCurrency(kingdom.currencyName);
    setEditGoalLabel(kingdom.castleGoalLabel);
    setEditGoalPoints(kingdom.castleGoalPoints);
    setEditTax(kingdom.seatTaxAmount);
    setEditPrimary(kingdom.flagPrimary);
    setEditSecondary(kingdom.flagSecondary);
    setEditPattern(kingdom.flagPattern);
    setEditEmblem(kingdom.flagEmblem);
    setSettingsOpen(true);
  };

  return (
    <div className="max-w-5xl mx-auto">
      {/* Dedicated Full-Width Concept Showcase: Interactive Kingdom Castle Growth Map */}
      <section className="storybook-card rounded-[32px] flex flex-col">
        {/* Framed Miniature Interactive Diorama Window */}
        <div className="p-3 sm:p-4 pb-0">
          <CastleInteractiveMap
            kingdom={kingdom}
            displayedStage={displayedStage}
            currentStageNum={currentStage.stage}
            previewStageNum={isKingView ? previewStageNum : null}
            lockedStageNotice={lockedStageNotice}
            onDismissLockedNotice={() => setLockedStageNum(null)}
            isKingView={isKingView}
            isNightScene={isNightScene}
            weather={weather}
            citizenCount={citizenCount}
            currentAvatar={currentAvatar}
            onNavigate={onNavigate}
            onOpenSettings={openSettings}
          />
        </div>

        {/* Castle Growth Progress Bar, 4-Stage Chapter Selector & Teacher Point Controls */}
        <div className="p-4 sm:p-6 flex flex-col gap-4">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-base sm:text-lg font-royal text-[#4A3B2C]">
                  학급 공동 성 키우기
                </span>
                {nextStageObj && (
                  <span className="text-xs text-[#7D6B55]">
                    {nextStageObj.name}까지 {remainingToNext}pt
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* KST Day / Night Toggle */}
                <div className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-[#EAE2C9]">
                  <button
                    type="button"
                    onClick={() => setTimePreview('auto')}
                    className={`min-h-[28px] px-2 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-all whitespace-nowrap ${
                      timePreview === 'auto'
                        ? 'bg-[#FFFDF6] text-[#286C4D] shadow-xs'
                        : 'text-[#7D6B55] hover:text-[#4A3B2C]'
                    }`}
                  >
                    {kstClock.isNight ? (
                      <Moon className="w-3 h-3 text-[#5A67A8]" />
                    ) : (
                      <Sun className="w-3 h-3 text-[#D99124]" />
                    )}
                    <span>한국시간 ({kstClock.label})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTimePreview('day')}
                    className={`min-h-[28px] px-2 rounded-lg text-[11px] font-bold inline-flex items-center gap-0.5 transition-all whitespace-nowrap ${
                      timePreview === 'day'
                        ? 'bg-[#FFFDF6] text-[#B87410] shadow-xs'
                        : 'text-[#7D6B55] hover:text-[#4A3B2C]'
                    }`}
                  >
                    <Sun className="w-3 h-3" />
                    <span>낮</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTimePreview('night')}
                    className={`min-h-[28px] px-2 rounded-lg text-[11px] font-bold inline-flex items-center gap-0.5 transition-all whitespace-nowrap ${
                      timePreview === 'night'
                        ? 'bg-[#2B3358] text-[#F2F5FF] shadow-xs'
                        : 'text-[#7D6B55] hover:text-[#4A3B2C]'
                    }`}
                  >
                    <Moon className="w-3 h-3" />
                    <span>저녁</span>
                  </button>
                </div>

                <span className="font-mono text-sm font-bold text-[#328560] tabular-nums">
                  {kingdom.castlePoints} / {kingdom.castleGoalPoints} pt ({progressPct}%)
                </span>
              </div>
            </div>

            <div className="h-3.5 w-full bg-[#EFE8D5] rounded-full overflow-hidden p-0.5">
              <div
                className="h-full bg-gradient-to-r from-[#58B986] via-[#E8B63E] to-[#52B2C9] rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* 4-Stage Interactive Chapter Selector */}
            <div className="grid grid-cols-4 gap-2 sm:gap-3 mt-3.5">
              {CASTLE_STAGES.map((st, idx) => {
                const StageIcon = STAGE_ICONS[idx];
                const unlocked = kingdom.castlePoints >= st.minPoints;
                const isCurrentStage = st.stage === currentStage.stage;
                const isStudentLockedStage = !isKingView && !isCurrentStage;
                const isViewing = isKingView
                  ? displayedStage.stage === st.stage
                  : isCurrentStage && lockedStageNum === null;
                const isSelectedLocked = isStudentLockedStage && lockedStageNum === st.stage;
                return (
                  <button
                    key={st.stage}
                    type="button"
                    onClick={() => {
                      if (isKingView) {
                        setPreviewStageNum(st.stage === currentStage.stage ? null : st.stage);
                      } else if (isCurrentStage) {
                        setLockedStageNum(null);
                      } else {
                        setLockedStageNum(st.stage);
                      }
                    }}
                    className={`min-h-[58px] px-2 py-2.5 rounded-2xl text-center transition-all border-2 flex flex-col items-center justify-center gap-0.5 active:scale-[0.97] ${
                      isViewing
                        ? 'border-[#46A87C] bg-[#E8F7EE] text-[#286C4D]'
                        : isSelectedLocked
                        ? 'border-[#E5A93B] bg-[#FFF8E3] text-[#8A5A08]'
                        : isStudentLockedStage
                        ? 'border-[#EFE7D2] bg-[#F8F4E7] text-[#9A8B76] hover:bg-[#F3ECD6]'
                        : unlocked
                        ? 'border-[#E5D9B8] bg-[#FFFDF6] text-[#4A3B2C] hover:bg-[#FAF3DF]'
                        : 'border-[#EFE7D2] bg-[#F8F4E7] text-[#A2937E]'
                    }`}
                  >
                    {isStudentLockedStage ? (
                      <Lock className="w-4 h-4 shrink-0 text-[#B89B6A]" />
                    ) : (
                      <StageIcon className="w-4 h-4 shrink-0" />
                    )}
                    <span className="block text-xs font-royal leading-none truncate">
                      {st.name.split(' ')[1] ?? st.name}
                    </span>
                    <span className="block text-[10px] font-mono tabular-nums opacity-75">
                      {st.minPoints}pt
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Teacher Castle Point Add & Subtract Control Panel */}
          {isKingView && (
            <div className="p-3.5 sm:p-4 rounded-2xl bg-[#F4F8EC] border-2 border-dashed border-[#CBE3C0] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#2F7252]">교사 성 포인트 추가 · 차감</span>
                <span className="text-[11px] font-bold text-[#6E856B]">
                  현재 {kingdom.castlePoints}pt
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                {/* Quick Subtract & Add Buttons */}
                <div className="sm:col-span-7 grid grid-cols-6 gap-1.5">
                  {[-25, -10, -5].map((pts) => (
                    <button
                      key={pts}
                      type="button"
                      disabled={busyAction !== '' || kingdom.castlePoints <= 0}
                      onClick={() => handleAdjustCastle(pts)}
                      className="min-h-[42px] rounded-xl bg-[#FFF2F2] text-[#C24C57] border-2 border-[#F3C9C9] border-b-[3px] text-xs font-mono font-bold hover:bg-[#FDE4E4] active:scale-[0.97] transition-all disabled:opacity-40 whitespace-nowrap"
                    >
                      {pts}
                    </button>
                  ))}
                  {[5, 10, 25].map((pts) => (
                    <button
                      key={pts}
                      type="button"
                      disabled={busyAction !== ''}
                      onClick={() => handleAdjustCastle(pts)}
                      className="min-h-[42px] rounded-xl bg-[#E8F7EE] text-[#286C4D] border-2 border-[#B5E2C9] border-b-[3px] text-xs font-mono font-bold hover:bg-[#D8F1E2] active:scale-[0.97] transition-all disabled:opacity-40 whitespace-nowrap"
                    >
                      +{pts}
                    </button>
                  ))}
                </div>

                {/* Custom Exact Amount Add / Subtract */}
                <div className="sm:col-span-5 flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    aria-label="직접 입력할 성 포인트"
                    value={customCastleDelta}
                    onChange={(e) =>
                      setCustomCastleDelta(Math.max(1, Math.min(1000, Number(e.target.value) || 1)))
                    }
                    className="w-20 min-h-[42px] px-2.5 rounded-xl bg-white border-2 border-[#D6E5CE] font-mono text-sm text-center text-[#4A3B2C] tabular-nums focus:outline-none focus:border-[#46A87C]"
                  />
                  <button
                    type="button"
                    disabled={busyAction !== '' || kingdom.castlePoints <= 0}
                    onClick={() => handleAdjustCastle(-Math.abs(customCastleDelta))}
                    className="flex-1 min-h-[42px] px-2.5 rounded-xl bg-white border-2 border-[#F0C2C8] border-b-[3px] text-[#C24C57] text-xs font-bold flex items-center justify-center gap-1 hover:bg-[#FFF2F2] active:scale-[0.98] disabled:opacity-40 whitespace-nowrap"
                  >
                    <Minus className="w-3.5 h-3.5" />
                    <span>차감</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== ''}
                    onClick={() => handleAdjustCastle(Math.abs(customCastleDelta))}
                    className="flex-1 min-h-[42px] px-2.5 rounded-xl bg-[#46A87C] border-2 border-[#2E7D58] border-b-[3px] text-white text-xs font-bold flex items-center justify-center gap-1 hover:bg-[#3A966C] active:scale-[0.98] disabled:opacity-40 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>추가</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Settings Bottom Sheet */}
      <BottomSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="왕국 정보 및 국기 꾸미기"
        subtitle="학급 회의로 정한 왕국 이름, 국기, 공동 목표를 설정해요."
        footer={
          <button
            type="button"
            disabled={busyAction === 'settings'}
            onClick={handleSaveSettings}
            className="w-full min-h-[48px] rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-sm font-bold hover:bg-[#3A966C] transition-colors"
          >
            {busyAction === 'settings' ? '저장 중...' : '변경 사항 저장'}
          </button>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-[#EEF9F1] border border-[#CBEAD6]">
            <KingdomFlag
              primary={editPrimary}
              secondary={editSecondary}
              pattern={editPattern}
              emblem={editEmblem}
              className="w-20 h-14"
            />
            <div className="min-w-0">
              <p className="text-base font-royal text-[#4A3B2C] truncate">{editName}</p>
              <p className="text-xs text-[#6B7F6E] truncate">{editMotto}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">왕국 이름</label>
              <input
                type="text"
                maxLength={40}
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">화폐 단위</label>
              <input
                type="text"
                maxLength={16}
                value={editCurrency}
                onChange={(e) => setEditCurrency(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#5C4C3A] mb-1">왕국 표어</label>
            <input
              type="text"
              maxLength={80}
              value={editMotto}
              onChange={(e) => setEditMotto(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">
                성 키우기 공동 목표명
              </label>
              <input
                type="text"
                maxLength={60}
                value={editGoalLabel}
                onChange={(e) => setEditGoalLabel(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">월말 자리세 금액</label>
              <input
                type="number"
                min={0}
                max={10000}
                value={editTax}
                onChange={(e) => setEditTax(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#5C4C3A] mb-1">
              왕성 완성 목표 포인트
            </label>
            <input
              type="number"
              min={100}
              max={100000}
              value={editGoalPoints}
              onChange={(e) => setEditGoalPoints(Number(e.target.value))}
              className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white font-mono text-sm"
            />
          </div>

          <div className="space-y-2 pt-2 border-t-2 border-dashed border-[#EADFC2]">
            <p className="text-xs font-bold text-[#5C4C3A]">국기 색상</p>
            <div className="flex flex-wrap gap-2">
              {FLAG_COLOR_PRESETS.map((c) => (
                <button
                  key={`ep-${c.hex}`}
                  type="button"
                  onClick={() => setEditPrimary(c.hex)}
                  className={`w-8 h-8 rounded-full border-2 ${
                    editPrimary === c.hex ? 'border-[#4A3B2C] scale-110' : 'border-white'
                  }`}
                  style={{ backgroundColor: c.hex }}
                  aria-label={`주 색상 ${c.name}`}
                />
              ))}
              <span className="self-center text-xs text-[#8A7863] px-1">/</span>
              {FLAG_COLOR_PRESETS.map((c) => (
                <button
                  key={`es-${c.hex}`}
                  type="button"
                  onClick={() => setEditSecondary(c.hex)}
                  className={`w-8 h-8 rounded-full border-2 ${
                    editSecondary === c.hex ? 'border-[#4A3B2C] scale-110' : 'border-white'
                  }`}
                  style={{ backgroundColor: c.hex }}
                  aria-label={`보조 색상 ${c.name}`}
                />
              ))}
            </div>
            <div className="grid grid-cols-4 gap-1.5 pt-1">
              {(['horizontal', 'vertical', 'diagonal', 'nordic'] as FlagPattern[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setEditPattern(p)}
                  className={`min-h-[38px] rounded-xl text-xs font-bold border-2 ${
                    editPattern === p
                      ? 'bg-[#46A87C] text-white border-[#46A87C]'
                      : 'bg-white text-[#5C4C3A] border-[#ECE2C8]'
                  }`}
                >
                  {p === 'horizontal'
                    ? '가로'
                    : p === 'vertical'
                    ? '세로'
                    : p === 'diagonal'
                    ? '대각'
                    : '십자'}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {(['crown', 'shield', 'star', 'oak', 'sun', 'book'] as FlagEmblem[]).map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setEditEmblem(em)}
                  className={`min-h-[38px] rounded-xl text-xs font-bold border-2 ${
                    editEmblem === em
                      ? 'bg-[#46A87C] text-white border-[#46A87C]'
                      : 'bg-white text-[#5C4C3A] border-[#ECE2C8]'
                  }`}
                >
                  {em === 'crown'
                    ? '왕관'
                    : em === 'shield'
                    ? '방패'
                    : em === 'star'
                    ? '별'
                    : em === 'oak'
                    ? '나무'
                    : em === 'sun'
                    ? '태양'
                    : '책'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
