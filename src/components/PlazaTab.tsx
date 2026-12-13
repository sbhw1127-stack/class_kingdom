import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Castle,
  Crown,
  Home,
  MessageCircle,
  Send,
  Sparkles,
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

interface PlazaActor {
  key: string;
  senderType: 'king' | 'citizen';
  citizenId: string;
  name: string;
  subtitle: string;
  avatar: AvatarProfile;
  isMe: boolean;
}

interface WalkerSim {
  x: number;
  y: number;
  tx: number;
  ty: number;
  facing: 1 | -1;
  walking: boolean;
  waitMs: number;
  phase: number;
  speed: number;
}

interface WalkBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

const STAGE_WALK_BOUNDS: Record<number, WalkBounds> = {
  1: { minX: 22, maxX: 78, minY: 57, maxY: 85 },
  2: { minX: 16, maxX: 84, minY: 57, maxY: 91 },
  3: { minX: 16, maxX: 73, minY: 58, maxY: 88 },
  4: { minX: 18, maxX: 75, minY: 56, maxY: 89 },
};

const STAGE_ICONS = [Home, Trees, Castle, Crown];
const QUICK_GREETINGS = ['안녕!', '오늘도 화이팅!', '고마워요!', '우리 반 최고!'];

function randomInRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function formatMessageTime(msg: PlazaMessage): string {
  const date = msg.createdAt?.toDate ? msg.createdAt.toDate() : null;
  if (!date) return '방금';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function PlazaWalkerSprite({
  actor,
  sim,
  bubbleText,
  onSelect,
}: {
  actor: PlazaActor;
  sim: WalkerSim;
  bubbleText: string | null;
  onSelect: () => void;
}) {
  const isKing = actor.senderType === 'king';
  const bobOffset = sim.walking ? Math.abs(Math.sin(sim.phase * 7.5)) * 4.5 : Math.sin(sim.phase * 2.1) * 1.1;
  const tiltDeg = sim.walking ? Math.sin(sim.phase * 7.5) * 4.2 : 0;
  const leftFootY = sim.walking ? Math.max(0, Math.sin(sim.phase * 7.5)) * 2.8 : 0;
  const rightFootY = sim.walking ? Math.max(0, -Math.sin(sim.phase * 7.5)) * 2.8 : 0;

  return (
    <div
      style={{
        left: `${sim.x}%`,
        top: `${sim.y}%`,
        zIndex: Math.round(sim.y * 10) + (bubbleText ? 900 : actor.isMe ? 40 : 0),
      }}
      className="absolute -translate-x-1/2 -translate-y-full select-none pointer-events-auto"
    >
      {/* Live Speech Bubble */}
      {bubbleText && (
        <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-50 max-w-[170px] sm:max-w-[205px]">
          <div className="relative rounded-2xl bg-[#FFFDF6] border-2 border-[#E5D9B8] px-2.5 py-1.5 shadow-md text-[11px] font-bold text-[#4A3B2C] leading-snug break-words text-center">
            {bubbleText}
            <span
              aria-hidden="true"
              className="absolute left-1/2 -bottom-[6px] -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-[#FFFDF6] border-r-2 border-b-2 border-[#E5D9B8]"
            />
          </div>
        </div>
      )}

      {/* Clickable Character Body */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        title={`${actor.name} (${actor.subtitle})`}
        className="group relative flex flex-col items-center cursor-pointer focus:outline-none"
      >
        {/* Ground Shadow */}
        <span
          aria-hidden="true"
          className="absolute bottom-[17px] w-9 h-2.5 rounded-full bg-[#241B12]/28 blur-[1px]"
        />

        {/* Animated Mini Animal Crossing Avatar Figure */}
        <div
          style={{
            transform: `translateY(${-bobOffset}px) rotate(${tiltDeg}deg)`,
          }}
          className="relative flex flex-col items-center transition-transform duration-75"
        >
          {/* Head Portrait */}
          <div
            style={{ transform: `scaleX(${sim.facing})` }}
            className={`relative z-10 rounded-full ${
              isKing
                ? 'ring-2 ring-[#F5C542] shadow-md'
                : actor.isMe
                ? 'ring-2 ring-[#46A87C] shadow-md'
                : 'ring-2 ring-[#FFFDF6] shadow-sm'
            }`}
          >
            <AvatarBadge avatar={actor.avatar} size={isKing ? 42 : 36} />
          </div>

          {/* Mini Chibi Body & Walking Feet */}
          <div className="relative -mt-2 flex flex-col items-center">
            {isKing ? (
              <svg width="34" height="22" viewBox="0 0 34 22" aria-hidden="true" className="overflow-visible">
                {/* Royal Cape & Tunic */}
                <path
                  d="M 6 4 Q 17 0 28 4 L 30 16 Q 17 19 4 16 Z"
                  fill={actor.avatar.outfitColor}
                  stroke="#4A3B2C"
                  strokeWidth="1.2"
                />
                <path d="M 11 4 L 17 11 L 23 4" fill="none" stroke="#F8D15B" strokeWidth="2" strokeLinecap="round" />
                {/* Stepping Boots */}
                <ellipse cx="12.5" cy={18 - leftFootY} rx="3.4" ry="2.4" fill="#5B3A29" />
                <ellipse cx="21.5" cy={18 - rightFootY} rx="3.4" ry="2.4" fill="#5B3A29" />
              </svg>
            ) : (
              <svg width="32" height="20" viewBox="0 0 32 20" aria-hidden="true" className="overflow-visible">
                {/* Little Duck Wings */}
                <ellipse cx="6.5" cy="8.5" rx="3.5" ry="4.5" fill={actor.avatar.baseColor} stroke="#4A3B2C" strokeWidth="1" />
                <ellipse cx="25.5" cy="8.5" rx="3.5" ry="4.5" fill={actor.avatar.baseColor} stroke="#4A3B2C" strokeWidth="1" />
                {/* Round Cozy Sweater Body */}
                <ellipse cx="16" cy="9" rx="8.5" ry="6.8" fill={actor.avatar.outfitColor} stroke="#4A3B2C" strokeWidth="1.2" />
                {/* Cute Orange Webbed Feet */}
                <ellipse cx="12" cy={16.5 - leftFootY} rx="3.5" ry="2.1" fill="#FF9933" stroke="#B85A10" strokeWidth="0.9" />
                <ellipse cx="20" cy={16.5 - rightFootY} rx="3.5" ry="2.1" fill="#FF9933" stroke="#B85A10" strokeWidth="0.9" />
              </svg>
            )}
          </div>
        </div>

        {/* Nameplate */}
        <span
          className={`mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold leading-tight whitespace-nowrap shadow-xs border ${
            isKing
              ? 'bg-[#FFF5CC] border-[#E8B63E] text-[#6E4906]'
              : actor.isMe
              ? 'bg-[#46A87C] border-[#2E7D58] text-white'
              : 'bg-[#FFFDF6]/95 border-[#E5D9B8] text-[#4A3B2C]'
          }`}
        >
          {isKing ? `👑 ${actor.name}` : actor.name}
        </span>
      </button>
    </div>
  );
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
  const [clickTarget, setClickTarget] = useState<{ x: number; y: number; id: number } | null>(null);
  const [focusedActor, setFocusedActor] = useState<PlazaActor | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const plazaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isKingView) {
      setPreviewStageNum(null);
      setConfirmClearAll(false);
    }
  }, [isKingView]);

  const displayedStage = isKingView
    ? CASTLE_STAGES.find((s) => s.stage === previewStageNum) ?? currentStage
    : currentStage;

  const walkBounds = STAGE_WALK_BOUNDS[displayedStage.stage] ?? STAGE_WALK_BOUNDS[2];

  // Build list of all roaming characters: Teacher King + every Student Duck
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

  // Physics / autonomous roaming state map
  const simsRef = useRef<Record<string, WalkerSim>>({});
  const [renderPositions, setRenderPositions] = useState<Record<string, WalkerSim>>({});
  const boundsRef = useRef<WalkBounds>(walkBounds);
  boundsRef.current = walkBounds;

  // Keep actors initialized and clamped inside the displayed stage's plaza courtyard
  useEffect(() => {
    const b = boundsRef.current;
    const nextSims: Record<string, WalkerSim> = {};
    actors.forEach((actor, idx) => {
      const prev = simsRef.current[actor.key];
      if (prev) {
        nextSims[actor.key] = {
          ...prev,
          x: clamp(prev.x, b.minX, b.maxX),
          y: clamp(prev.y, b.minY, b.maxY),
          tx: clamp(prev.tx, b.minX, b.maxX),
          ty: clamp(prev.ty, b.minY, b.maxY),
        };
      } else {
        // Spread characters neatly across the courtyard on entry
        const cols = Math.max(3, Math.ceil(Math.sqrt(actors.length)));
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const totalRows = Math.max(1, Math.ceil(actors.length / cols));
        const x = clamp(
          b.minX + ((col + 0.5) / cols) * (b.maxX - b.minX) + randomInRange(-4, 4),
          b.minX,
          b.maxX
        );
        const y = clamp(
          b.minY + ((row + 0.5) / totalRows) * (b.maxY - b.minY) + randomInRange(-3, 3),
          b.minY,
          b.maxY
        );
        nextSims[actor.key] = {
          x,
          y,
          tx: randomInRange(b.minX, b.maxX),
          ty: randomInRange(b.minY, b.maxY),
          facing: Math.random() > 0.5 ? 1 : -1,
          walking: Math.random() > 0.35,
          waitMs: randomInRange(400, 2600),
          phase: Math.random() * Math.PI * 2,
          speed: actor.senderType === 'king' ? 7.2 : randomInRange(5.8, 8.6),
        };
      }
    });
    simsRef.current = nextSims;
    setRenderPositions({ ...nextSims });
  }, [actors, displayedStage.stage]);

  // Smooth autonomous wandering loop (~30fps UI sync for crisp, light CPU performance)
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let accumUi = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;
      accumUi += dt;
      const b = boundsRef.current;

      const sims = simsRef.current;
      for (const key of Object.keys(sims)) {
        const s = sims[key];
        s.phase += dt;

        if (s.walking) {
          const dx = s.tx - s.x;
          const dy = s.ty - s.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 1.0) {
            s.x = s.tx;
            s.y = s.ty;
            s.walking = false;
            s.waitMs = randomInRange(1400, 4200);
          } else {
            const step = s.speed * dt;
            const ratio = Math.min(1, step / dist);
            s.x = clamp(s.x + dx * ratio, b.minX, b.maxX);
            s.y = clamp(s.y + dy * ratio, b.minY, b.maxY);
            if (Math.abs(dx) > 0.15) {
              s.facing = dx >= 0 ? 1 : -1;
            }
          }
        } else {
          s.waitMs -= dt * 1000;
          if (s.waitMs <= 0) {
            s.tx = randomInRange(b.minX, b.maxX);
            s.ty = randomInRange(b.minY, b.maxY);
            s.walking = true;
          }
        }
      }

      if (accumUi >= 0.033) {
        accumUi = 0;
        const snapshot: Record<string, WalkerSim> = {};
        for (const k of Object.keys(sims)) {
          snapshot[k] = { ...sims[k] };
        }
        setRenderPositions(snapshot);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Periodic 1s clock so speech bubbles expire cleanly after 9 seconds
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Auto-scroll chat log when new messages arrive
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  // Map recent messages (< 9s old) to floating speech bubbles above the speaker's head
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

  // Click anywhere on the plaza courtyard to walk your character there
  const handlePlazaClick = (e: React.MouseEvent<HTMLDivElement>) => {
    setFocusedActor(null);
    const el = plazaRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;
    const b = boundsRef.current;
    const tx = clamp(rawX, b.minX, b.maxX);
    const ty = clamp(rawY, b.minY, b.maxY);

    const myActor = actors.find((a) => a.isMe);
    if (myActor && simsRef.current[myActor.key]) {
      const s = simsRef.current[myActor.key];
      s.tx = tx;
      s.ty = ty;
      s.walking = true;
      s.waitMs = 0;
      if (Math.abs(tx - s.x) > 0.2) {
        s.facing = tx >= s.x ? 1 : -1;
      }
      const id = Date.now();
      setClickTarget({ x: tx, y: ty, id });
      window.setTimeout(() => {
        setClickTarget((prev) => (prev?.id === id ? null : prev));
      }, 650);
    }
  };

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
            {displayedStage.name} 광장
          </h2>
          <p className="text-xs text-[#7D6B55] mt-0.5">
            모여봐요 동물의 숲 마을 광장처럼 우리 반 친구들과 국왕님이 함께 모여 이야기를 나눠요
          </p>
        </div>

        {/* Teacher Stage Preview Switcher */}
        {isKingView && (
          <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#EAE2C9] self-start sm:self-auto">
            {CASTLE_STAGES.map((st, idx) => {
              const Icon = STAGE_ICONS[idx];
              const isSelected = displayedStage.stage === st.stage;
              const isCurrent = currentStage.stage === st.stage;
              return (
                <button
                  key={st.stage}
                  type="button"
                  onClick={() => setPreviewStageNum(st.stage === currentStage.stage ? null : st.stage)}
                  className={`min-h-[36px] px-2.5 rounded-xl text-xs font-bold flex items-center gap-1 transition-all whitespace-nowrap ${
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

      {/* Main Split Workspace: Interactive Plaza Stage + Live All-Class Chat */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Interactive Animal Crossing Resident Services Plaza */}
        <section className="xl:col-span-8 storybook-card rounded-[30px] p-3 sm:p-4 space-y-3">
          <div
            ref={plazaRef}
            onClick={handlePlazaClick}
            className="relative aspect-[16/10] min-h-[290px] sm:min-h-[380px] w-full rounded-[22px] overflow-hidden border-2 border-[#E5D9B8] bg-[#7CC096] cursor-pointer select-none"
          >
            {/* Stage-Themed Animal Crossing Plaza Backdrop */}
            <img
              src={displayedStage.plazaImage}
              alt={`${displayedStage.name} 동물의 숲 마을 광장 배경`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover pointer-events-none"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#1E3124]/18 via-transparent to-[#1E3124]/20 pointer-events-none" />

            {/* Top Plaza Signpost Banner */}
            <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
              <div className="flex items-center gap-2 bg-[#FFFDF6]/95 px-3 py-1.5 rounded-2xl border-2 border-[#E5D9B8] shadow-xs">
                <KingdomFlag
                  primary={kingdom.flagPrimary}
                  secondary={kingdom.flagSecondary}
                  pattern={kingdom.flagPattern}
                  emblem={kingdom.flagEmblem}
                  className="w-6 h-4"
                />
                <span className="text-xs font-royal text-[#4A3B2C] truncate max-w-[160px] sm:max-w-[230px]">
                  {displayedStage.stage}단계 · {displayedStage.name} 광장
                </span>
              </div>

              <div className="flex items-center gap-1.5 bg-[#FFFDF6]/95 px-3 py-1.5 rounded-2xl border-2 border-[#E5D9B8] text-xs font-bold text-[#2F7252] shadow-xs">
                <Users className="w-3.5 h-3.5 text-[#46A87C]" />
                <span>{actors.length}명 산책 중</span>
              </div>
            </div>

            {/* Click-to-Walk Ripple Marker */}
            {clickTarget && (
              <span
                aria-hidden="true"
                style={{ left: `${clickTarget.x}%`, top: `${clickTarget.y}%` }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-8 h-4 rounded-full border-2 border-[#FFE684] bg-[#46A87C]/30 animate-ping z-10"
              />
            )}

            {/* Roaming Teacher & Student Characters */}
            {actors.map((actor) => {
              const sim = renderPositions[actor.key];
              if (!sim) return null;
              return (
                <PlazaWalkerSprite
                  key={actor.key}
                  actor={actor}
                  sim={sim}
                  bubbleText={activeBubbles[actor.key] ?? null}
                  onSelect={() => setFocusedActor(actor)}
                />
              );
            })}

            {/* Clicked Character Mini Card */}
            {focusedActor && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-3 left-3 z-[980] max-w-[260px] rounded-2xl bg-[#FFFDF6]/98 border-2 border-[#E5D9B8] px-3.5 py-2.5 shadow-lg flex items-center gap-2.5"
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
            <div className="absolute bottom-2.5 right-3 z-20 pointer-events-none hidden sm:flex items-center gap-1 bg-[#2E241B]/65 text-[#FFFDF6] px-2.5 py-1 rounded-xl text-[11px] font-bold">
              <Sparkles className="w-3 h-3 text-[#FFE684]" />
              <span>광장 바닥을 클릭하면 내 캐릭터가 걸어가요</span>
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
              말풍선은 광장 캐릭터 머리 위에도 9초간 떠요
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
                  첫 인사를 남기면 광장 위 캐릭터 머리 위에 말풍선이 떠올라요!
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
