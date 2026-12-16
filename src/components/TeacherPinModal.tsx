import { useCallback, useEffect, useState } from 'react';
import { Delete, Lock, ShieldCheck, X } from 'lucide-react';
import { verifyTeacherPin } from '../utils/teacherPin';

interface TeacherPinModalProps {
  open: boolean;
  expectedPinHash?: string;
  title?: string;
  subtitle?: string;
  onClose: () => void;
  onSuccess: (verifiedPin: string) => void;
}

const MAX_ATTEMPTS = 5;
const COOLDOWN_SECONDS = 10;

export function TeacherPinModal({
  open,
  expectedPinHash,
  title = '교사 화면 잠금 해제',
  subtitle = '교사 전용 4자리 비밀번호를 입력하세요',
  onClose,
  onSuccess,
}: TeacherPinModalProps) {
  const [digits, setDigits] = useState('');
  const [error, setError] = useState('');
  const [failedCount, setFailedCount] = useState(0);
  const [cooldownLeft, setCooldownLeft] = useState(0);
  const [checking, setChecking] = useState(false);

  // Reset input whenever opened
  useEffect(() => {
    if (open) {
      setDigits('');
      setError('');
    }
  }, [open]);

  // Cooldown timer after repeated wrong attempts
  useEffect(() => {
    if (cooldownLeft <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownLeft]);

  const verifyPin = useCallback(
    async (candidate: string) => {
      if (candidate.length !== 4 || checking || cooldownLeft > 0) return;
      setChecking(true);
      try {
        const matched = await verifyTeacherPin(candidate, expectedPinHash);
        if (matched) {
          setDigits('');
          setError('');
          setFailedCount(0);
          onSuccess(candidate);
        } else {
          const nextFailed = failedCount + 1;
          setFailedCount(nextFailed);
          setDigits('');
          if (nextFailed >= MAX_ATTEMPTS) {
            setCooldownLeft(COOLDOWN_SECONDS);
            setFailedCount(0);
            setError(`비밀번호를 여러 번 틀려 ${COOLDOWN_SECONDS}초 동안 잠겼어요.`);
          } else {
            setError(`교사 비밀번호가 올바르지 않아요. (${nextFailed}/${MAX_ATTEMPTS})`);
          }
        }
      } finally {
        setChecking(false);
      }
    },
    [checking, cooldownLeft, expectedPinHash, failedCount, onSuccess]
  );

  const appendDigit = useCallback(
    (d: string) => {
      if (checking || cooldownLeft > 0) return;
      setError('');
      setDigits((prev) => {
        if (prev.length >= 4) return prev;
        const next = prev + d;
        if (next.length === 4) {
          void verifyPin(next);
        }
        return next;
      });
    },
    [checking, cooldownLeft, verifyPin]
  );

  const backspace = useCallback(() => {
    if (checking) return;
    setError('');
    setDigits((prev) => prev.slice(0, -1));
  }, [checking]);

  // Keyboard support
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'Backspace') {
        backspace();
      } else if (/^[0-9]$/.test(e.key)) {
        appendDigit(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, backspace, appendDigit]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#3A2E21]/50 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="교사 화면 비밀번호 입력"
    >
      <div
        className="w-full max-w-xs bg-[#FFFDF6] border-2 border-[#E5D9B8] rounded-[30px] shadow-2xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#EEF9F1] border-2 border-[#CBEAD6] text-[#328560] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-royal text-[#4A3B2C] leading-tight">{title}</h3>
              <p className="text-[11px] text-[#7D6B55]">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="min-w-[36px] min-h-[36px] -mr-1 -mt-1 rounded-xl flex items-center justify-center text-[#8A7863] hover:bg-[#F3ECD6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4-Digit PIN Indicator Dots */}
        <div className="py-2 flex items-center justify-center gap-3.5" aria-live="polite">
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < digits.length;
            return (
              <div
                key={idx}
                className={`w-11 h-12 rounded-2xl border-2 flex items-center justify-center transition-all ${
                  filled
                    ? 'bg-[#E8F7EE] border-[#46A87C]'
                    : 'bg-white border-[#E5D9B8]'
                }`}
              >
                <span
                  className={`w-3.5 h-3.5 rounded-full transition-transform ${
                    filled ? 'bg-[#328560] scale-100' : 'bg-[#E5D9B8]/60 scale-75'
                  }`}
                />
              </div>
            );
          })}
        </div>

        {/* Status / Error Message */}
        <div className="min-h-[20px] text-center">
          {cooldownLeft > 0 ? (
            <p className="text-xs font-bold text-[#C24C57]">
              잠시 후 다시 시도해 주세요 ({cooldownLeft}초)
            </p>
          ) : error ? (
            <p className="text-xs font-bold text-[#C24C57]">{error}</p>
          ) : (
            <p className="text-[11px] text-[#8A7863] flex items-center justify-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#46A87C]" />
              <span>학생 접근 보호를 위해 비밀번호가 필요해요</span>
            </p>
          )}
        </div>

        {/* Numeric Keypad */}
        <div className="grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
            <button
              key={num}
              type="button"
              disabled={checking || cooldownLeft > 0}
              onClick={() => appendDigit(num)}
              className="min-h-[48px] rounded-2xl bg-white border-2 border-[#E5D9B8] border-b-[3px] font-mono text-lg font-bold text-[#4A3B2C] hover:bg-[#FAF3DF] active:scale-[0.96] transition-all disabled:opacity-45"
            >
              {num}
            </button>
          ))}
          <button
            type="button"
            disabled={checking || digits.length === 0}
            onClick={() => {
              setDigits('');
              setError('');
            }}
            className="min-h-[48px] rounded-2xl bg-[#FAF5E6] border-2 border-[#E5D9B8] text-xs font-bold text-[#7D6B55] hover:bg-[#F3ECD6] disabled:opacity-45"
          >
            초기화
          </button>
          <button
            type="button"
            disabled={checking || cooldownLeft > 0}
            onClick={() => appendDigit('0')}
            className="min-h-[48px] rounded-2xl bg-white border-2 border-[#E5D9B8] border-b-[3px] font-mono text-lg font-bold text-[#4A3B2C] hover:bg-[#FAF3DF] active:scale-[0.96] transition-all disabled:opacity-45"
          >
            0
          </button>
          <button
            type="button"
            disabled={checking || digits.length === 0}
            onClick={backspace}
            aria-label="한 글자 지우기"
            className="min-h-[48px] rounded-2xl bg-[#FAF5E6] border-2 border-[#E5D9B8] text-[#7D6B55] flex items-center justify-center hover:bg-[#F3ECD6] disabled:opacity-45"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
