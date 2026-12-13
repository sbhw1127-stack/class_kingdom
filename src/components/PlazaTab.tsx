import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Castle,
  Crown,
  Home,
  MessageCircle,
  Moon,
  Send,
  Sparkles,
  Sun,
  Trash2,
  Trees,
  Users,
} from 'lucide-react';
import {
  CASTLE_STAGES,
  createDefaultDuckAvatar,
  createDefaultKingAvatar,
  getCastleStage,
  getMinistryInfo,
  type AvatarProfile,
  type Citizen,
  type Kingdom,
  type PlazaMessage,
} from '../types/kingdom';
import {
  clearPlazaMessages,
  deletePlazaMessage,
  sendPlazaMessage,
} from '../services/kingdomService';
import { AvatarBadge } from './AvatarBadge';
import { KingdomFlag } from './KingdomFlag';
import { NightAtmosphereOverlay } from './NightAtmosphereOverlay';
import { Plaza3DOverlay, type PlazaActor } from './Plaza3DOverlay';
import { WeatherEffectsOverlay, WeatherLiveBadge } from './WeatherEffectsOverlay';
import { useKstDayNight } from '../utils/kstTime';
import { useJeonnamWeather } from '../services/weatherService';

interface PlazaTabProps {
  kingdom: Kingdom;
  citizens: Citizen[];
  avatars: AvatarProfile[];
  messages: PlazaMessage[];
  isKingView: boolean;
  isOwnerKing: boolean;
  activeCitizen: Citizen | null;
  onNotify: (msg: string) => void;
}

const STAGE_ICONS = [Home, Trees, Castle, Crown];
const QUICK_GREETINGS = ['안녕!', '오늘도 화이팅!', '고마워요!', '우리 반 최고!'];

function formatMessageTime(msg: PlazaMessage): string {
  const date = msg.createdAt?.toDate ? msg.createdAt.toDate() : null;
  if (!date) return '방금';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function PlazaTab({
  kingdom,
  citizens,
  avatars,
  messages,
  isKingView,
  isOwnerKing,
  activeCitizen,
  onNotify,
}: PlazaTabProps) {
  const currentStage = getCastleStage(kingdom.castlePoints);
  const [previewStageNum, setPreviewStageNum] = useState<number | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [sending, setSending] = useState(false);
  const [deletingId, setDeletingId] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);
  const [focusedActor, setFocusedActor] = useState<PlazaActor | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const { kstClock, timePreview, setTimePreview, isNightScene } = useKstDayNight();
  const weather = useJeonnamWeather();

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isKingView) {
      setPreviewStageNum(null);
      setConfirmClearAll(false);
    }
  }, [isKingView]);

  const displayedStage = isKingView
    ? CASTLE_STAGES.find((s) => s.stage === previewStageNum) ?? currentStage
    : currentStage;

  // Build list of all 3D roaming characters: Teacher King + every Student Duck
  const actors = useMemo<PlazaActor[]>(() => {
    const kingAvatar = avatars.find((a) => a.id === 'king') ?? createDefaultKingAvatar(kingdom.ownerId);
    const list: PlazaActor[] = [
      {
        key: 'king',
        senderType: 'king',
        citizenId: '',
        name: kingdom.kingTitle || '국왕',
        subtitle: '학급 국왕 · 교사',
        avatar: kingAvatar,
        isMe: isKingView,
      },
    ];

    citizens.forEach((c, idx) => {
      const duckAvatar =
        avatars.find((a) => a.id === `citizen_${c.id}`) ?? createDefaultDuckAvatar(c.id, idx);
      const ministry = getMinistryInfo(c.ministry);
      list.push({
        key: `citizen_${c.id}`,
        senderType: 'citizen',
        citizenId: c.id,
        name: c.nickname,
        subtitle: `${c.seatNo}번 · ${ministry.shortLabel}`,
        avatar: duckAvatar,
        isMe: !isKingView && activeCitizen?.id === c.id,
      });
    });

    return list;
  }, [avatars, citizens, kingdom.kingTitle, kingdom.ownerId, isKingView, activeCitizen?.id]);

  // Periodic 1s clock so speech bubbles expire cleanly after 9.5 seconds
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Auto-scroll chat log when new messages arrive
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  // Map recent messages (< 9.5s old) to floating speech bubbles above the 3D speaker's head
  const activeBubbles = useMemo<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    const bubbleWindowMs = 9500;
    for (const msg of messages) {
      const createdMs = msg.createdAt?.toMillis ? msg.createdAt.toMillis() : nowMs;
      if (nowMs - createdMs <= bubbleWindowMs) {
        const actorKey =
          msg.senderType === 'king' ? 'king' : msg.senderCitizenId ? `citizen_${msg.senderCitizenId}` : '';
        if (actorKey) {
          map[actorKey] = msg.text;
        }
      }
    }
    return map;
  }, [messages, nowMs]);

  // Current speaker identity
  const canSendAsStudent = !isKingView && activeCitizen !== null;
  const canSendChat = isKingView || canSendAsStudent;

  const handleSendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? chatInput).trim();
    if (!text || sending) return;
    if (!canSendChat) {
      onNotify('먼저 프로필 탭에서 본인 오리 캐릭터를 연결해 주세요.');
      return;
    }

    setSending(true);
    try {
      await sendPlazaMessage(kingdom.id, {
        senderType: isKingView ? 'king' : 'citizen',
        senderCitizenId: isKingView ? '' : activeCitizen?.id ?? '',
        senderName: isKingView ? kingdom.kingTitle || '국왕' : activeCitizen?.nickname ?? '오리 주민',
        text,
      });
      if (!overrideText) setChatInput('');
      setNowMs(Date.now());
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '메시지 전송에 실패했어요.');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteSingle = async (messageId: string) => {
    if (!isKingView || deletingId) return;
    setDeletingId(messageId);
    try {
      await deletePlazaMessage(kingdom.id, messageId);
      onNotify('채팅 메시지가 삭제되었어요.');
    } finally {
      setDeletingId('');
    }
  };

  const handleClearAll = async () => {
    if (!isKingView || messages.length === 0 || clearingAll) return;
    setClearingAll(true);
    try {
      await clearPlazaMessages(
        kingdom.id,
        messages.map((m) => m.id)
      );
      setConfirmClearAll(false);
      onNotify('광장 전체 채팅이 깨끗이 비워졌어요.');
    } finally {
      setClearingAll(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-royal text-[#4A3B2C]">
            {displayedStage.name} 3D 광장
          </h2>
          <p className="text-xs text-[#7D6B55] mt-0.5">
            나만의 3D 국왕·오리 캐릭터로 모여봐요 동물의 숲 마을 광장을 산책하며 이야기를 나눠요
          </p>
        </div>

        {/* Right Controls: KST Day/Night Toggle + Teacher Stage Preview Switcher */}
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[#EAE2C9]">
            <button
              type="button"
              onClick={() => setTimePreview('auto')}
              className={`min-h-[34px] px-2.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 transition-all whitespace-nowrap ${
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
              className={`min-h-[34px] px-2 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 transition-all whitespace-nowrap ${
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
              className={`min-h-[34px] px-2 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 transition-all whitespace-nowrap ${
                timePreview === 'night'
                  ? 'bg-[#2B3358] text-[#F2F5FF] shadow-xs'
                  : 'text-[#7D6B55] hover:text-[#4A3B2C]'
              }`}
            >
              <Moon className="w-3 h-3" />
              <span>저녁</span>
            </button>
          </div>

          {isKingView && (
            <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#EAE2C9]">
              {CASTLE_STAGES.map((st, idx) => {
                const Icon = STAGE_ICONS[idx];
                const isSelected = displayedStage.stage === st.stage;
                const isCurrent = currentStage.stage === st.stage;
                return (
                  <button
                    key={st.stage}
                    type="button"
                    onClick={() => setPreviewStageNum(st.stage === currentStage.stage ? null : st.stage)}
                    className={`min-h-[34px] px-2.5 rounded-xl text-xs font-bold flex items-center gap-1 transition-all whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#FFFDF6] text-[#286C4D] shadow-xs'
                        : 'text-[#7D6B55] hover:text-[#4A3B2C]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{st.name.split(' ')[1] ?? st.name}</span>
                    {isCurrent && <span className="w-1.5 h-1.5 rounded-full bg-[#46A87C]" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Main Split Workspace: Interactive 3D Plaza Stage + Live All-Class Chat */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Interactive Animal Crossing Resident Services 3D Plaza */}
        <section className="xl:col-span-8 storybook-card rounded-[30px] p-3 sm:p-4 space-y-3">
          <div
            className={`relative aspect-[16/10] min-h-[320px] sm:min-h-[420px] w-full rounded-[22px] overflow-hidden border-2 select-none transition-colors duration-500 ${
              isNightScene
                ? 'border-[#3B4A7E] bg-[#141C3D]'
                : 'border-[#E5D9B8] bg-[#7CC096]'
            }`}
          >
            {/* Stage-Themed Animal Crossing Plaza Backdrop (auto KST Day / Night + Jeonnam Weather) */}
            <img
              src={displayedStage.plazaImage}
              alt={`${displayedStage.name} 동물의 숲 마을 광장 배경`}
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover pointer-events-none transition-[filter] duration-700 ${
                isNightScene
                  ? 'brightness-[0.52] contrast-[1.12] saturate-[0.86] -hue-rotate-10'
                  : weather?.condition === 'rain' || weather?.condition === 'thunder'
                  ? 'brightness-[0.88] saturate-[0.88]'
                  : weather?.condition === 'cloudy' || weather?.condition === 'fog'
                  ? 'brightness-[0.94] saturate-[0.92]'
                  : ''
              }`}
            />
            {isNightScene ? (
              <NightAtmosphereOverlay variant="plaza" />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-b from-[#1E3124]/15 via-transparent to-[#1E3124]/18 pointer-events-none" />
            )}

            {/* Top Plaza Signpost Banner */}
            <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
              <div className="flex flex-wrap items-center gap-1.5">
                <div
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-2xl border-2 shadow-xs ${
                    isNightScene
                      ? 'bg-[#1D2548]/95 border-[#4D609B] text-[#EEF3FF]'
                      : 'bg-[#FFFDF6]/95 border-[#E5D9B8] text-[#4A3B2C]'
                  }`}
                >
                  <KingdomFlag
                    primary={kingdom.flagPrimary}
                    secondary={kingdom.flagSecondary}
                    pattern={kingdom.flagPattern}
                    emblem={kingdom.flagEmblem}
                    className="w-6 h-4"
                  />
                  <span className="text-xs font-royal truncate max-w-[145px] sm:max-w-[205px]">
                    {displayedStage.stage}단계 · {displayedStage.name} 광장
                  </span>
                </div>
                <WeatherLiveBadge weather={weather} isNight={isNightScene} compact />
              </div>

              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border-2 text-xs font-bold shadow-xs ${
                  isNightScene
                    ? 'bg-[#1D2548]/95 border-[#4D609B] text-[#DCE8FF]'
                    : 'bg-[#FFFDF6]/95 border-[#E5D9B8] text-[#2F7252]'
                }`}
              >
                <Users className={`w-3.5 h-3.5 ${isNightScene ? 'text-[#FFE28A]' : 'text-[#46A87C]'}`} />
                <span>3D {actors.length}명 산책 중</span>
              </div>
            </div>

            {/* Live Three.js 3D Characters Overlay + Synced Nameplates & Speech Bubbles */}
            <Plaza3DOverlay
              actors={actors}
              stageNum={displayedStage.stage}
              isNightScene={isNightScene}
              activeBubbles={activeBubbles}
              onSelectActor={(actor) => setFocusedActor(actor)}
              onClearFocus={() => setFocusedActor(null)}
            />

            {/* Live Jeonnam Weather Effects (Rain / Snow / Clouds / Fog over 3D Plaza) */}
            {weather && (
              <WeatherEffectsOverlay
                condition={weather.condition}
                isNight={isNightScene}
                className="z-[15]"
              />
            )}

            {/* Clicked Character Mini Card */}
            {focusedActor && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-3 left-3 z-[980] max-w-[260px] rounded-2xl bg-[#FFFDF6] border-2 border-[#E5D9B8] px-3.5 py-2.5 shadow-lg flex items-center gap-2.5"
              >
                <AvatarBadge avatar={focusedActor.avatar} size={38} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-royal text-[#4A3B2C] truncate">
                    {focusedActor.senderType === 'king' ? `👑 ${focusedActor.name}` : focusedActor.name}
                  </p>
                  <p className="text-[11px] font-bold text-[#46A87C] truncate">{focusedActor.subtitle}</p>
                  {focusedActor.avatar.bio && (
                    <p className="text-[11px] text-[#6E5C49] line-clamp-1 mt-0.5">
                      “{focusedActor.avatar.bio}”
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setFocusedActor(null)}
                  className="text-xs font-bold text-[#9A8A74] hover:text-[#4A3B2C] px-1"
                  aria-label="닫기"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Quiet Bottom Walk Hint */}
            <div className="absolute bottom-2.5 right-3 z-20 pointer-events-none hidden sm:flex items-center gap-1 bg-[#2E241B]/75 text-[#FFFDF6] px-2.5 py-1 rounded-xl text-[11px] font-bold">
              <Sparkles className="w-3 h-3 text-[#FFE684]" />
              <span>광장 바닥을 클릭하면 내 3D 캐릭터가 걸어가요</span>
            </div>
          </div>

          {/* Quick Greeting Chips */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-[#7D6B55] mr-0.5">빠른 인사</span>
              {QUICK_GREETINGS.map((greet) => (
                <button
                  key={greet}
                  type="button"
                  disabled={sending || !canSendChat}
                  onClick={() => handleSendMessage(greet)}
                  className="min-h-[32px] px-2.5 rounded-xl bg-[#FAF5E6] border border-[#E5D9B8] text-[#5C4C3A] text-xs font-bold hover:bg-[#E8F7EE] hover:border-[#B5E2C9] hover:text-[#286C4D] transition-colors disabled:opacity-45 whitespace-nowrap"
                >
                  {greet}
                </button>
              ))}
            </div>
            <span className="text-[11px] font-bold text-[#8A7863]">
              말풍선은 3D 캐릭터 머리 위에도 9초간 떠요
            </span>
          </div>
        </section>

        {/* Real-Time All-Class Plaza Chat Panel */}
        <section className="xl:col-span-4 storybook-card rounded-[30px] flex flex-col h-[460px] xl:h-[520px] overflow-hidden">
          {/* Chat Header */}
          <div className="px-4 py-3.5 border-b-2 border-dashed border-[#EADFC2] flex items-center justify-between gap-2 bg-[#FFFDF6]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-8 h-8 rounded-2xl bg-[#E8F7EE] border border-[#CBEAD6] text-[#328560] flex items-center justify-center shrink-0">
                <MessageCircle className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-royal text-[#4A3B2C] truncate">광장 전체 채팅</h3>
                <p className="text-[11px] text-[#7D6B55] truncate">
                  {isKingView
                    ? `${kingdom.kingTitle}로 대화 · 교사 삭제 가능`
                    : activeCitizen
                    ? `${activeCitizen.nickname}(으)로 대화 중`
                    : isOwnerKing
                    ? '학생 보호 화면'
                    : '프로필에서 내 오리를 연결해 주세요'}
                </p>
              </div>
            </div>

            {isKingView && messages.length > 0 && (
              !confirmClearAll ? (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="min-h-[34px] px-2.5 rounded-xl bg-[#FFF2F2] border border-[#F3C9C9] text-[#C24C57] text-[11px] font-bold inline-flex items-center gap-1 hover:bg-[#FDE4E4] whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>전체 비우기</span>
                </button>
              ) : (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={clearingAll}
                    onClick={() => setConfirmClearAll(false)}
                    className="min-h-[32px] px-2 rounded-lg bg-white border border-[#E5D9B8] text-[#5C4C3A] text-[11px] font-bold"
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    disabled={clearingAll}
                    onClick={handleClearAll}
                    className="min-h-[32px] px-2.5 rounded-lg bg-[#D9535F] text-white text-[11px] font-bold hover:bg-[#C2434E]"
                  >
                    {clearingAll ? '삭제 중...' : '전체 삭제'}
                  </button>
                </div>
              )
            )}
          </div>

          {/* Live Messages List */}
          <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-2.5 bg-[#FBF7EB]">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-1.5">
                <MessageCircle className="w-8 h-8 text-[#CBBFA4]" />
                <p className="text-xs font-bold text-[#7D6B55]">아직 광장에 대화가 없어요</p>
                <p className="text-[11px] text-[#9A8A74]">
                  첫 인사를 남기면 3D 캐릭터 머리 위에 말풍선이 떠올라요!
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isKingMsg = msg.senderType === 'king';
                const speakerActor = actors.find((a) =>
                  isKingMsg ? a.senderType === 'king' : a.citizenId === msg.senderCitizenId
                );
                const speakerAvatar =
                  speakerActor?.avatar ??
                  (isKingMsg
                    ? createDefaultKingAvatar(kingdom.ownerId)
                    : createDefaultDuckAvatar(msg.senderCitizenId || msg.id, 0));

                return (
                  <div
                    key={msg.id}
                    className={`group flex items-start gap-2 rounded-2xl p-2.5 border ${
                      isKingMsg
                        ? 'bg-[#FFF9E4] border-[#EFE0B4]'
                        : 'bg-[#FFFDF6] border-[#ECE2C8]'
                    }`}
                  >
                    <AvatarBadge avatar={speakerAvatar} size={32} className="mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-bold truncate ${
                            isKingMsg ? 'text-[#8A5A08]' : 'text-[#4A3B2C]'
                          }`}
                        >
                          {isKingMsg ? `👑 ${msg.senderName}` : msg.senderName}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-[10px] font-mono text-[#9A8A74] tabular-nums">
                            {formatMessageTime(msg)}
                          </span>
                          {isKingView && (
                            <button
                              type="button"
                              disabled={deletingId === msg.id}
                              onClick={() => handleDeleteSingle(msg.id)}
                              aria-label={`${msg.senderName}의 채팅 삭제`}
                              title="채팅 삭제"
                              className="w-6 h-6 rounded-lg text-[#C24C57] hover:bg-[#FFF0F0] flex items-center justify-center transition-colors disabled:opacity-40"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-[#4A3B2C] mt-0.5 leading-relaxed break-words">
                        {msg.text}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Chat Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="p-3 border-t-2 border-[#EADFC2] bg-[#FFFDF6] flex items-center gap-2"
          >
            <input
              type="text"
              maxLength={200}
              disabled={!canSendChat || sending}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={
                canSendChat
                  ? '광장 친구들에게 인사나 이야기를 남겨 보세요...'
                  : '프로필에서 내 오리를 먼저 연결해 주세요'
              }
              className="flex-1 min-h-[42px] px-3.5 rounded-2xl border-2 border-[#E5D9B8] bg-white text-xs text-[#4A3B2C] placeholder:text-[#A4957F] focus:outline-none focus:border-[#46A87C] disabled:bg-[#F5EFE0]"
            />
            <button
              type="submit"
              disabled={!canSendChat || sending || !chatInput.trim()}
              aria-label="채팅 보내기"
              className="min-h-[42px] px-3.5 rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-xs font-bold flex items-center gap-1 hover:bg-[#3A966C] disabled:opacity-45 transition-colors whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>전송</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
