import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { Crown, KeyRound, Lock, LogIn, ShieldCheck, Sparkles } from 'lucide-react';
import {
  CASTLE_STAGES,
  FLAG_COLOR_PRESETS,
  type FlagEmblem,
  type FlagPattern,
  type Kingdom,
} from '../types/kingdom';
import { createKingdom, joinKingdomByCode } from '../services/kingdomService';
import { KingdomFlag } from './KingdomFlag';
import { TeacherPinModal } from './TeacherPinModal';

interface AuthOnboardingProps {
  user: User | null;
  onGoogleLogin: () => Promise<void>;
  onKingdomReady: (kingdom: Kingdom, role: 'king' | 'citizen') => void;
}

const PATTERNS: Array<{ id: FlagPattern; label: string }> = [
  { id: 'horizontal', label: '가로 띠' },
  { id: 'vertical', label: '세로 띠' },
  { id: 'diagonal', label: '대각선' },
  { id: 'nordic', label: '십자' },
];

const EMBLEMS: Array<{ id: FlagEmblem; label: string }> = [
  { id: 'crown', label: '왕관' },
  { id: 'shield', label: '방패' },
  { id: 'star', label: '별' },
  { id: 'oak', label: '나무' },
  { id: 'sun', label: '태양' },
  { id: 'book', label: '책' },
];

interface FriendlyAuthError {
  title: string;
  guide: string;
}

function formatGoogleAuthError(err: unknown): FriendlyAuthError {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  const msg = err instanceof Error ? err.message : '';
  const combined = `${code} ${msg}`;

  if (combined.includes('auth/popup-closed-by-user')) {
    return {
      title: 'Google 로그인 창이 완료되기 전에 닫혔어요.',
      guide:
        '아래 버튼을 한 번만 다시 누르고, Google 계정을 선택한 뒤 팝업 창이 저절로 닫힐 때까지 기다려 주세요. 카카오톡·네이버 앱 안이라면 크롬이나 사파리로 열어 접속해 주세요.',
    };
  }
  if (combined.includes('auth/cancelled-popup-request')) {
    return {
      title: '로그인 버튼이 여러 번 눌려 이전 창이 취소되었어요.',
      guide: '잠시 후 아래 로그인 버튼을 천천히 한 번만 눌러 다시 시도해 주세요.',
    };
  }
  if (combined.includes('auth/popup-blocked')) {
    return {
      title: '브라우저가 로그인 팝업 창을 막고 있어요.',
      guide:
        '주소창 옆의 팝업 차단을 허용으로 바꾸거나, 크롬·사파리 브라우저에서 다시 열어 로그인해 주세요.',
    };
  }
  if (combined.includes('auth/network-request-failed')) {
    return {
      title: '인터넷 연결이 잠시 불안정해요.',
      guide: '와이파이(Wi-Fi)나 인터넷 연결 상태를 확인한 뒤 다시 로그인 버튼을 눌러 주세요.',
    };
  }
  if (combined.includes('auth/unauthorized-domain')) {
    return {
      title: '현재 접속 주소가 로그인 허용 목록에 아직 등록되지 않았어요.',
      guide: '올바른 학급왕국 주소인지 확인하거나 선생님께 안내를 요청해 주세요.',
    };
  }
  if (combined.includes('auth/web-storage-unsupported')) {
    return {
      title: '브라우저 쿠키·저장소가 꺼져 있어 로그인할 수 없어요.',
      guide: '시크릿 모드를 끄거나 브라우저 설정에서 쿠키를 허용한 뒤 다시 시도해 주세요.',
    };
  }
  return {
    title: 'Google 로그인 중 일시적인 문제가 발생했어요.',
    guide: '화면을 새로고침한 뒤 아래 로그인 버튼을 한 번만 다시 눌러 주세요.',
  };
}

export function AuthOnboarding({ user, onGoogleLogin, onKingdomReady }: AuthOnboardingProps) {
  const [mode, setMode] = useState<'create' | 'join'>('join');
  const [teacherCreatePin, setTeacherCreatePin] = useState('');
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [name, setName] = useState('해오름 숲속왕국');
  const [motto, setMotto] = useState('함께 짓고 함께 빛나는 우리 반 섬');
  const [currencyName, setCurrencyName] = useState('벨');
  const [flagPrimary, setFlagPrimary] = useState('#46A87C');
  const [flagSecondary, setFlagSecondary] = useState('#E5A93B');
  const [flagPattern, setFlagPattern] = useState<FlagPattern>('horizontal');
  const [flagEmblem, setFlagEmblem] = useState<FlagEmblem>('crown');
  const [seedStarterData, setSeedStarterData] = useState(true);
  const [inviteCode, setInviteCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loginError, setLoginError] = useState<FriendlyAuthError | null>(null);

  const handleLogin = async () => {
    if (busy) return;
    setError('');
    setLoginError(null);
    setBusy(true);
    try {
      await onGoogleLogin();
    } catch (err) {
      setLoginError(formatGoogleAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!teacherCreatePin) {
      setPinModalOpen(true);
      setError('새 왕국을 건국하려면 교사 비밀번호 인증이 필요합니다.');
      return;
    }
    if (!name.trim()) {
      setError('왕국 이름을 입력해 주세요.');
      return;
    }
    setBusy(true);
    try {
      const k = await createKingdom({
        name,
        motto,
        currencyName,
        flagPrimary,
        flagSecondary,
        flagPattern,
        flagEmblem,
        seedStarterData,
        teacherPin: teacherCreatePin,
      });
      onKingdomReady(k, 'king');
    } catch (err) {
      setError(err instanceof Error ? err.message : '왕국 건국 중 오류가 발생했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const k = await joinKingdomByCode(inviteCode);
      onKingdomReady(k, 'citizen');
    } catch (err) {
      setError(err instanceof Error ? err.message : '초대 코드 확인에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen storybook-bg flex flex-col lg:flex-row">
        {/* Hero Visual Panel */}
        <div className="relative h-64 sm:h-80 lg:h-auto lg:w-1/2 overflow-hidden bg-[#46A87C]">
          <img
            src={CASTLE_STAGES[3].image}
            alt="함께 지어 올리는 동물의 숲 스타일 학급왕국 섬"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#24382A]/85 via-[#24382A]/25 to-transparent" />
          <div className="absolute bottom-6 left-6 right-6 text-white">
            <p className="text-xs font-bold tracking-wide text-[#FFE99C] mb-1.5">
              동물의 숲 감성 학급 자치 · 3D 캐릭터 프로필 · 협동 성 키우기
            </p>
            <h1 className="text-3xl sm:text-4xl font-royal leading-tight">학급왕국</h1>
          </div>
        </div>

        {/* Sign-in Card */}
        <div className="flex-1 flex items-center justify-center p-5 sm:p-8 lg:p-12">
          <div className="w-full max-w-md storybook-card rounded-[30px] p-6 sm:p-8">
            <div className="flex items-center gap-3 mb-5">
              <KingdomFlag
                primary="#46A87C"
                secondary="#E5A93B"
                pattern="horizontal"
                emblem="crown"
                className="w-12 h-9"
              />
              <div>
                <h2 className="text-xl font-royal text-[#4A3B2C]">우리 반 숲속 왕국 시작하기</h2>
                <p className="text-xs text-[#7D6B55]">교사(국왕)는 사람, 학생은 귀여운 오리 주민!</p>
              </div>
            </div>

            <div className="space-y-3 text-sm text-[#5C4C3A] mb-6 border-y-2 border-dashed border-[#EADFC2] py-4">
              <div className="flex items-start gap-2.5">
                <Crown className="w-4 h-4 text-[#E5A93B] mt-0.5 shrink-0" />
                <span>30초 안에 여러 오리 주민에게 화폐를 정산하고 관직·작위를 운영해요.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-[#46A87C] mt-0.5 shrink-0" />
                <span>교사 국왕과 학생 오리 모두 나만의 3D 캐릭터를 아기자기하게 꾸며요.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#52B2C9] mt-0.5 shrink-0" />
                <span>실명 대신 닉네임을 사용해 학생 개인정보를 안전하게 보호해요.</span>
              </div>
            </div>

            {loginError && (
              <div
                role="alert"
                className="bg-[#FFF4F2] border-2 border-[#F3C9C9] rounded-2xl px-4 py-3 mb-4 space-y-1"
              >
                <p className="text-xs font-bold text-[#B53D47] leading-snug">
                  {loginError.title}
                </p>
                <p className="text-[11px] text-[#7D4347] leading-relaxed">
                  {loginError.guide}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={handleLogin}
              disabled={busy}
              className="w-full min-h-[50px] px-5 py-3 rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#3A966C] active:scale-[0.98] transition-all disabled:opacity-60 whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              <span>{busy ? '로그인 중...' : 'Google 계정으로 섬 입장하기'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen storybook-bg py-6 px-4 sm:py-10">
      <div className="max-w-xl mx-auto">
        <div className="mb-5">
          <h1 className="text-2xl font-royal text-[#4A3B2C]">왕국 건국 및 초대 참여</h1>
          <p className="text-sm text-[#7D6B55] mt-0.5">새 숲속 학급왕국을 세우거나 초대 코드로 입장해요.</p>
        </div>

        {/* Mode Segmented Control (Default: Student Invite Join; Teacher Creation PIN-locked) */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#EAE2C9] rounded-2xl mb-5">
          <button
            type="button"
            onClick={() => {
              setMode('join');
              setError('');
            }}
            className={`min-h-[44px] px-3 py-2 text-sm font-bold rounded-xl transition-colors whitespace-nowrap ${
              mode === 'join' ? 'bg-[#FFFDF6] text-[#328560] shadow-xs' : 'text-[#7D6B55]'
            }`}
          >
            학생 · 초대 코드 참여
          </button>
          <button
            type="button"
            onClick={() => {
              setError('');
              if (teacherCreatePin) {
                setMode('create');
              } else {
                setPinModalOpen(true);
              }
            }}
            className={`min-h-[44px] px-3 py-2 text-sm font-bold rounded-xl transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
              mode === 'create' ? 'bg-[#FFFDF6] text-[#328560] shadow-xs' : 'text-[#7D6B55]'
            }`}
          >
            <Lock className={`w-3.5 h-3.5 ${teacherCreatePin ? 'text-[#46A87C]' : 'text-[#C68B24]'}`} />
            <span>교사 · 새 왕국 건국</span>
          </button>
        </div>

        {error && (
          <div className="mb-4 text-xs text-[#B53D47] bg-[#FFF2F2] border border-[#F3C9C9] rounded-2xl px-4 py-3">
            {error}
          </div>
        )}

        {mode === 'create' && teacherCreatePin ? (
          <form onSubmit={handleCreate} className="storybook-card rounded-[28px] p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-[#EEF9F1] border border-[#CBEAD6] text-xs font-bold text-[#286C4D]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#46A87C]" />
                <span>교사 비밀번호 인증 완료</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setTeacherCreatePin('');
                  setMode('join');
                }}
                className="text-[11px] text-[#5C7A68] hover:text-[#286C4D] underline"
              >
                잠그기
              </button>
            </div>
            {/* Live Flag Preview */}
            <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#EEF9F1] border border-[#CBEAD6]">
              <KingdomFlag
                primary={flagPrimary}
                secondary={flagSecondary}
                pattern={flagPattern}
                emblem={flagEmblem}
                className="w-24 h-16"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#46A87C]">왕국 국기 미리보기</p>
                <p className="text-lg font-royal text-[#4A3B2C] truncate">{name || '우리 반 왕국'}</p>
                <p className="text-xs text-[#7D6B55] truncate">화폐 단위 · {currencyName || '벨'}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#5C4C3A] mb-1.5">왕국 이름</label>
                <input
                  type="text"
                  maxLength={40}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="예: 해오름 숲속왕국"
                  className="w-full min-h-[44px] px-3.5 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm focus:outline-none focus:border-[#46A87C]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#5C4C3A] mb-1.5">왕국 화폐 단위</label>
                <input
                  type="text"
                  maxLength={16}
                  value={currencyName}
                  onChange={(e) => setCurrencyName(e.target.value)}
                  placeholder="예: 벨, 크라운, 도토리"
                  className="w-full min-h-[44px] px-3.5 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm focus:outline-none focus:border-[#46A87C]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1.5">왕국 표어</label>
              <input
                type="text"
                maxLength={80}
                value={motto}
                onChange={(e) => setMotto(e.target.value)}
                placeholder="예: 함께 짓고 함께 빛나는 우리 반 섬"
                className="w-full min-h-[44px] px-3.5 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm focus:outline-none focus:border-[#46A87C]"
              />
            </div>

            {/* Flag Customization */}
            <div className="space-y-3 pt-2 border-t-2 border-dashed border-[#EADFC2]">
              <p className="text-xs font-bold text-[#5C4C3A]">국기 색상 · 패턴 · 문양</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="block text-[11px] text-[#7D6B55] mb-1.5">주 색상</span>
                  <div className="flex flex-wrap gap-2">
                    {FLAG_COLOR_PRESETS.map((c) => (
                      <button
                        key={`p-${c.hex}`}
                        type="button"
                        onClick={() => setFlagPrimary(c.hex)}
                        aria-label={`주 색상 ${c.name}`}
                        className={`w-8 h-8 rounded-full border-2 transition-transform ${
                          flagPrimary === c.hex ? 'border-[#4A3B2C] scale-110' : 'border-white shadow-xs'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <span className="block text-[11px] text-[#7D6B55] mb-1.5">보조 색상</span>
                  <div className="flex flex-wrap gap-2">
                    {FLAG_COLOR_PRESETS.map((c) => (
                      <button
                        key={`s-${c.hex}`}
                        type="button"
                        onClick={() => setFlagSecondary(c.hex)}
                        aria-label={`보조 색상 ${c.name}`}
                        className={`w-8 h-8 rounded-full border-2 transition-transform ${
                          flagSecondary === c.hex ? 'border-[#4A3B2C] scale-110' : 'border-white shadow-xs'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {PATTERNS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setFlagPattern(p.id)}
                    className={`min-h-[40px] rounded-xl text-xs font-bold border-2 transition-colors whitespace-nowrap ${
                      flagPattern === p.id
                        ? 'bg-[#46A87C] text-white border-[#46A87C]'
                        : 'bg-white text-[#5C4C3A] border-[#ECE2C8]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {EMBLEMS.map((em) => (
                  <button
                    key={em.id}
                    type="button"
                    onClick={() => setFlagEmblem(em.id)}
                    className={`min-h-[40px] rounded-xl text-xs font-bold border-2 transition-colors whitespace-nowrap ${
                      flagEmblem === em.id
                        ? 'bg-[#46A87C] text-white border-[#46A87C]'
                        : 'bg-white text-[#5C4C3A] border-[#ECE2C8]'
                    }`}
                  >
                    {em.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#FFF8E4] border border-[#EED9A1] cursor-pointer">
              <input
                type="checkbox"
                checked={seedStarterData}
                onChange={(e) => setSeedStarterData(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#46A87C]"
              />
              <span className="text-xs text-[#5C4C3A] leading-relaxed">
                <strong>샘플 학급왕국 구성 함께 채우기</strong> — 오리 주민 6명(재상·4개 부서 장관), 기본 상점 쿠폰 5종, 헌법 3조, 드래곤 원정 퀘스트를 바로 체험할 수 있어요.
              </span>
            </label>

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[50px] px-5 py-3 rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-sm font-bold hover:bg-[#3A966C] transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {busy ? '왕국 건국 중...' : '숲속 학급왕국 건국하기'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleJoin} className="storybook-card rounded-[28px] p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#E8F7EE] text-[#46A87C] flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-royal text-[#4A3B2C]">초대 코드 입력</h2>
                <p className="text-xs text-[#7D6B55]">선생님이 알려준 6자리 왕국 코드를 입력해요.</p>
              </div>
            </div>

            <input
              type="text"
              maxLength={12}
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              placeholder="예: KDM301"
              className="w-full min-h-[48px] px-4 rounded-2xl border-2 border-[#E5D9B8] bg-white text-center font-mono text-lg tracking-widest uppercase focus:outline-none focus:border-[#46A87C]"
            />

            <button
              type="submit"
              disabled={busy || inviteCode.trim().length < 6}
              className="w-full min-h-[50px] px-5 py-3 rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-sm font-bold hover:bg-[#3A966C] transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {busy ? '입장 확인 중...' : '숲속 왕국 입장하기'}
            </button>
          </form>
        )}
      </div>

      {/* Teacher PIN Gate for Kingdom Founding */}
      <TeacherPinModal
        open={pinModalOpen}
        title="교사 왕국 건국 인증"
        subtitle="교사 비밀번호 4자리를 입력해야 새 왕국을 만들 수 있어요"
        onClose={() => setPinModalOpen(false)}
        onSuccess={(verifiedPin) => {
          setTeacherCreatePin(verifiedPin);
          setPinModalOpen(false);
          setMode('create');
          setError('');
        }}
      />
    </div>
  );
}
