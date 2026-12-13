import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Sparkles, Swords, Trophy } from 'lucide-react';
import { DRAGON_STAGE_IMAGES } from '../types/kingdom';

interface DragonBossStageProps {
  title: string;
  pct: number;
  cleared: boolean;
}

type BossPhase = 0 | 1 | 2 | 3 | 4;

const ALL_PHASES: BossPhase[] = [0, 1, 2, 3, 4];

function getBossPhase(pct: number, cleared: boolean): BossPhase {
  if (cleared || pct >= 100) return 4;
  if (pct >= 80) return 3;
  if (pct >= 50) return 2;
  if (pct >= 30) return 1;
  return 0;
}

const PHASE_META: Record<
  BossPhase,
  {
    badge: string;
    statusText: string;
    callout: string;
    alt: string;
  }
> = {
  0: {
    badge: '0% · 숲속 드래곤 등장',
    statusText: '별빛 언덕 위의 민트 드래곤과 학급 합동 보스전!',
    callout: '원정 시작! 숲속 드래곤에 도전해요!',
    alt: '동물의 숲 스타일 숲속 언덕 위 민트 드래곤 일러스트',
  },
  1: {
    badge: '30% 돌파 · 1차 반격',
    statusText: '반짝이는 별빛 공격에 드래곤이 깜짝 놀랐어요!',
    callout: '30% 돌파! 1차 협동 공격 명중!',
    alt: '30% 달성 - 별빛 공격에 깜짝 놀라 반창고를 붙인 민트 드래곤 일러스트',
  },
  2: {
    badge: '50% 돌파 · 절반 공략',
    statusText: '연속 별빛 콤보에 드래곤이 땀을 뻘뻘 흘려요!',
    callout: '50% 돌파! 드래곤이 지치기 시작했어요!',
    alt: '50% 달성 - 땀을 흘리며 지쳐가는 민트 드래곤 일러스트',
  },
  3: {
    badge: '80% 돌파 · 최후의 일격 직전',
    statusText: '어질어질 별이 빙글빙글! 조금만 더 힘을 모아요!',
    callout: '80% 돌파! 최후의 일격 직전!',
    alt: '80% 달성 - 어지러워하며 별이 빙글빙글 도는 민트 드래곤 일러스트',
  },
  4: {
    badge: '100% · 드래곤 토벌 완료!',
    statusText: '드래곤이 백기를 들고 항복했어요! 왕국에 평화가 왔어요!',
    callout: '100% 토벌 성공! 우리 반의 승리!',
    alt: '100% 토벌 완료 - 백기를 들고 항복한 민트 드래곤과 보물상자 일러스트',
  },
};

function playStageChime(phase: BossPhase) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes =
      phase === 4
        ? [523.25, 659.25, 783.99, 1046.5]
        : phase >= 1
          ? [392.0, 523.25, 659.25]
          : [330.0, 392.0];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = phase === 4 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.085);
      gain.gain.setValueAtTime(0.001, now + idx * 0.085);
      gain.gain.exponentialRampToValueAtTime(0.055, now + idx * 0.085 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.085 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.085);
      osc.stop(now + idx * 0.085 + 0.28);
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 800);
  } catch {
    // Ignore Web Audio restrictions when autoplay is unavailable
  }
}

export function DragonBossStage({ title, pct, cleared }: DragonBossStageProps) {
  const effectivePct = cleared ? 100 : Math.max(0, Math.min(100, pct));
  const phase = getBossPhase(effectivePct, cleared);
  const bossHp = Math.max(0, 100 - effectivePct);
  const meta = PHASE_META[phase];

  const prevPhaseRef = useRef<BossPhase>(phase);
  const prevPctRef = useRef<number>(effectivePct);
  const [burstKey, setBurstKey] = useState(0);
  const [burstText, setBurstText] = useState('');
  const [isShaking, setIsShaking] = useState(false);
  const [showFlash, setShowFlash] = useState(false);

  const triggerBurst = (label: string, targetPhase: BossPhase, withSound: boolean) => {
    setBurstText(label);
    setBurstKey((k) => k + 1);
    setIsShaking(true);
    setShowFlash(true);
    if (withSound) {
      playStageChime(targetPhase);
    }
  };

  useEffect(() => {
    const prevPhase = prevPhaseRef.current;
    const prevPct = prevPctRef.current;
    prevPhaseRef.current = phase;
    prevPctRef.current = effectivePct;

    if (phase > prevPhase) {
      triggerBurst(PHASE_META[phase].callout, phase, true);
    } else if (effectivePct > prevPct) {
      triggerBurst('협동 공격 명중! 드래곤 체력 감소!', phase, false);
    }
  }, [phase, effectivePct]);

  useEffect(() => {
    if (!isShaking) return;
    const timer = window.setTimeout(() => setIsShaking(false), 430);
    return () => window.clearTimeout(timer);
  }, [isShaking, burstKey]);

  useEffect(() => {
    if (!showFlash) return;
    const timer = window.setTimeout(() => setShowFlash(false), 560);
    return () => window.clearTimeout(timer);
  }, [showFlash, burstKey]);

  useEffect(() => {
    if (!burstText) return;
    const timer = window.setTimeout(() => setBurstText(''), 2150);
    return () => window.clearTimeout(timer);
  }, [burstText, burstKey]);

  const dioramaMotionClass =
    phase === 0
      ? 'ac-diorama-idle'
      : phase === 1
        ? 'ac-diorama-hit30'
        : phase === 2
          ? 'ac-diorama-hit50'
          : phase === 3
            ? 'ac-diorama-hit80'
            : 'ac-diorama-victory';

  return (
    <div
      className={`relative lg:col-span-5 aspect-[16/10] sm:aspect-[16/9] lg:aspect-auto lg:min-h-[300px] bg-[#4B8566] overflow-hidden select-none flex flex-col justify-between ${
        isShaking ? 'ac-stage-shake' : ''
      }`}
    >
      {/* Crossfading 3D Clay/Felt Diorama Dragon Artwork (v1.7 Base + 30/50/80/100% Progression) */}
      <div
        key={`stage-motion-${phase}-${burstKey}`}
        className={`absolute inset-0 ${dioramaMotionClass}`}
      >
        {ALL_PHASES.map((p) => (
          <img
            key={p}
            src={DRAGON_STAGE_IMAGES[p]}
            alt={p === phase ? meta.alt : ''}
            aria-hidden={p !== phase}
            referrerPolicy="no-referrer"
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ease-out ${
              p === phase ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          />
        ))}
      </div>

      {/* Subtle Animated Star-Slash & Sparkle Effects Layered Over the Diorama */}
      <svg
        viewBox="0 0 420 240"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full z-10 overflow-visible"
      >
        {/* Flying Star Attack Sparks (30%, 50%, 80%) */}
        {phase >= 1 && phase < 4 && (
          <>
            <g transform="translate(195, 115)">
              <g className="ac-star-slash-1">
                <polygon
                  points="0,-13 3.5,-4 13,-4 5.5,2 8,11 0,6 -8,11 -5.5,2 -13,-4 -3.5,-4"
                  fill="#FFF2A6"
                  stroke="#E59A1D"
                  strokeWidth="1.5"
                />
              </g>
            </g>
            {phase >= 2 && (
              <g transform="translate(225, 92)">
                <g className="ac-star-slash-2">
                  <polygon
                    points="0,-10 3,-3 10,-3 4.5,1.5 6.5,8.5 0,4.5 -6.5,8.5 -4.5,1.5 -10,-3 -3,-3"
                    fill="#A6F2D1"
                    stroke="#328560"
                    strokeWidth="1.4"
                  />
                </g>
              </g>
            )}
            {phase >= 3 && (
              <>
                <g transform="translate(152, 74)">
                  <g className="ac-spark-pop-1">
                    <polygon
                      points="0,-9 2.5,-2.5 9,0 2.5,2.5 0,9 -2.5,2.5 -9,0 -2.5,-2.5"
                      fill="#FFE66D"
                    />
                  </g>
                </g>
                <g transform="translate(268, 70)">
                  <g className="ac-spark-pop-2">
                    <polygon
                      points="0,-10 2.8,-2.8 10,0 2.8,2.8 0,10 -2.8,2.8 -10,0 -2.8,-2.8"
                      fill="#FFFDF6"
                    />
                  </g>
                </g>
              </>
            )}
          </>
        )}

        {/* Celebratory Floating Pastel Confetti at 100% */}
        {phase === 4 && (
          <>
            <g className="ac-confetti-1">
              <rect x="64" y="10" width="8" height="5" rx="2" fill="#FF9AA2" />
              <circle cx="182" cy="14" r="4" fill="#FFE066" />
              <rect x="308" y="12" width="8" height="5" rx="2" fill="#88E0B6" />
            </g>
            <g className="ac-confetti-2">
              <rect x="122" y="8" width="7" height="5" rx="2" fill="#8CD8F8" />
              <rect x="246" y="6" width="8" height="5" rx="2" fill="#FFB37B" />
              <circle cx="360" cy="16" r="3.5" fill="#FFE66D" />
            </g>
            <g className="ac-confetti-3">
              <circle cx="96" cy="18" r="3.8" fill="#FFFDF6" />
              <rect x="212" y="14" width="7" height="5" rx="2" fill="#FF9AA2" />
              <rect x="336" y="10" width="7" height="5" rx="2" fill="#FFE066" />
            </g>
          </>
        )}
      </svg>

      {/* Brief Warm Golden Impact Flash on Hit / Milestone Transition */}
      {showFlash && (
        <div
          key={`flash-${burstKey}`}
          aria-hidden="true"
          className="ac-hit-flash pointer-events-none absolute inset-0 z-10 bg-radial from-[#FFF7C2]/70 via-[#FFE28A]/30 to-transparent"
        />
      )}

      {/* Top Overlay: Phase Badge + Replay Button */}
      <div className="relative z-20 flex items-center justify-between gap-2 px-3.5 pt-3">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold shadow-xs border-2 ${
            phase === 4
              ? 'bg-[#FFFDF6]/95 text-[#286C4D] border-[#9AD9B8]'
              : phase >= 2
                ? 'bg-[#FFFDF6]/95 text-[#B36A19] border-[#F0CA75]'
                : 'bg-[#FFFDF6]/95 text-[#4A3B2C] border-[#E5D9B8]'
          }`}
        >
          {phase === 4 ? (
            <Trophy className="w-3.5 h-3.5 text-[#E5A93B]" />
          ) : phase >= 1 ? (
            <Swords className="w-3.5 h-3.5 text-[#D95B66]" />
          ) : (
            <Sparkles className="w-3.5 h-3.5 text-[#52B2C9]" />
          )}
          <span>{meta.badge}</span>
        </span>

        <button
          type="button"
          onClick={() => triggerBurst(meta.callout, phase, true)}
          aria-label="현재 단계 애니메이션 다시보기"
          title="애니메이션 다시보기"
          className="min-w-[34px] min-h-[34px] px-2.5 rounded-xl bg-[#FFFDF6]/92 hover:bg-[#FFFDF6] border-2 border-[#E5D9B8] text-[#5C4C3A] text-[11px] font-bold flex items-center gap-1 shadow-xs transition-transform active:scale-95"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">다시보기</span>
        </button>
      </div>

      {/* Milestone Transition Callout Banner */}
      {burstText && (
        <div
          key={burstKey}
          className="ac-burst-pop pointer-events-none absolute top-13 inset-x-3 z-30 flex justify-center"
        >
          <div
            className={`px-3.5 py-1.5 rounded-2xl border-2 text-xs font-bold shadow-md ${
              phase === 4
                ? 'bg-[#FFF7D6] border-[#E5A93B] text-[#7D4E10]'
                : 'bg-[#FFFDF6] border-[#F2A679] text-[#B3433B]'
            }`}
          >
            {burstText}
          </div>
        </div>
      )}

      {/* Compact Bottom Scrim with Title & Boss HP Bar */}
      <div className="relative z-20 px-4 pb-3.5 pt-8 bg-gradient-to-t from-[#213326]/90 via-[#213326]/55 to-transparent text-white">
        <div className="flex items-end justify-between gap-2 mb-1.5">
          <div className="min-w-0">
            <h3 className="text-lg sm:text-xl font-royal leading-tight truncate">{title}</h3>
            <p className="text-[11px] text-[#E9F7EE] leading-snug mt-0.5">{meta.statusText}</p>
          </div>
          <span className="font-mono text-xs font-bold text-[#FFE99C] tabular-nums shrink-0">
            용 HP {bossHp}%
          </span>
        </div>

        <div className="h-2.5 bg-[#1B2F24]/75 rounded-full overflow-hidden border border-white/25">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              bossHp <= 20
                ? 'bg-[#E56B6F]'
                : bossHp <= 50
                  ? 'bg-[#F2B63D]'
                  : 'bg-[#67C799]'
            }`}
            style={{ width: `${bossHp}%` }}
          />
        </div>
      </div>
    </div>
  );
}
