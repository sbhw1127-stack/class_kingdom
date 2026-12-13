import { useState } from 'react';
import { Check, Coins, Minus, Plus } from 'lucide-react';
import { type Citizen, type Kingdom, type LedgerKind, getMinistryInfo } from '../types/kingdom';
import { bulkAdjustCurrency } from '../services/kingdomService';
import { BottomSheet } from './BottomSheet';

interface BulkRewardSheetProps {
  open: boolean;
  onClose: () => void;
  kingdom: Kingdom;
  citizens: Citizen[];
  onDone: (message: string) => void;
}

const REWARD_PRESETS = [
  { label: '과제 제출', amount: 20, kind: 'bonus' as LedgerKind, castle: 5 },
  { label: '수업 태도 우수', amount: 15, kind: 'bonus' as LedgerKind, castle: 5 },
  { label: '선행 칭찬', amount: 25, kind: 'bonus' as LedgerKind, castle: 10 },
  { label: '행사 참여', amount: 30, kind: 'bonus' as LedgerKind, castle: 10 },
];

const FINE_PRESETS = [
  { label: '지각 과태료', amount: -15, kind: 'fine' as LedgerKind, castle: 0 },
  { label: '청소 불이행', amount: -15, kind: 'fine' as LedgerKind, castle: 0 },
  { label: '바른 말 미준수', amount: -20, kind: 'fine' as LedgerKind, castle: 0 },
];

const QUICK_AMOUNTS = [10, 15, 20, 30, 50];

export function BulkRewardSheet({ open, onClose, kingdom, citizens, onDone }: BulkRewardSheetProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [direction, setDirection] = useState<'plus' | 'minus'>('plus');
  const [amount, setAmount] = useState(20);
  const [reason, setReason] = useState('과제 기한 내 제출');
  const [kind, setKind] = useState<LedgerKind>('bonus');
  const [castleBonus, setCastleBonus] = useState(5);
  const [addWarning, setAddWarning] = useState(false);
  const [saving, setSaving] = useState(false);

  const toggleId = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const selectAll = () => setSelectedIds(citizens.map((c) => c.id));
  const selectMinisters = () => setSelectedIds(citizens.filter((c) => c.ministry !== 'none').map((c) => c.id));
  const clearSelection = () => setSelectedIds([]);

  const handleSubmit = async () => {
    const targets = citizens.filter((c) => selectedIds.includes(c.id));
    if (targets.length === 0 || amount <= 0) return;

    setSaving(true);
    try {
      const signed = direction === 'plus' ? Math.abs(amount) : -Math.abs(amount);
      await bulkAdjustCurrency(
        kingdom,
        targets,
        signed,
        direction === 'plus' ? kind : 'fine',
        reason.trim() || (direction === 'plus' ? '칭찬 보너스' : '과태료 부과'),
        direction === 'plus' ? castleBonus : 0,
        direction === 'minus' && addWarning
      );
      onDone(
        `${targets.length}명에게 ${signed > 0 ? `+${signed}` : signed} ${kingdom.currencyName} 반영 완료!`
      );
      setSelectedIds([]);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="30초 일괄 화폐 지급 · 차감"
      subtitle="여러 오리 주민을 한 번에 선택해 빠르게 정산해요."
      footer={
        <button
          type="button"
          disabled={saving || selectedIds.length === 0 || amount <= 0}
          onClick={handleSubmit}
          className={`w-full min-h-[48px] px-4 py-3 rounded-2xl text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-45 whitespace-nowrap border-b-[3px] ${
            direction === 'plus'
              ? 'bg-[#46A87C] border-[#2E7D58] hover:bg-[#3A966C]'
              : 'bg-[#E26A6A] border-[#BA4A4A] hover:bg-[#D15A5A]'
          }`}
        >
          <Coins className="w-4 h-4" />
          <span>
            {saving
              ? '정산 중...'
              : `${selectedIds.length}명에게 ${direction === 'plus' ? '+' : '-'}${amount} ${kingdom.currencyName} 적용`}
          </span>
        </button>
      }
    >
      <div className="space-y-5">
        {/* Direction Switch */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#EFE7D2] rounded-2xl">
          <button
            type="button"
            onClick={() => {
              setDirection('plus');
              setKind('bonus');
              setReason('과제 기한 내 제출');
              setCastleBonus(5);
            }}
            className={`min-h-[44px] rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              direction === 'plus' ? 'bg-[#FFFDF6] text-[#328560] shadow-xs' : 'text-[#7D6B55]'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>화폐 지급</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setDirection('minus');
              setKind('fine');
              setReason('규칙 위반 과태료');
              setCastleBonus(0);
            }}
            className={`min-h-[44px] rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              direction === 'minus' ? 'bg-[#FFFDF6] text-[#C24C57] shadow-xs' : 'text-[#7D6B55]'
            }`}
          >
            <Minus className="w-4 h-4" />
            <span>과태료 · 차감</span>
          </button>
        </div>

        {/* Step 1: Multi-select students */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#5C4C3A]">
              1. 대상 주민 선택 ({selectedIds.length}/{citizens.length}명)
            </span>
            <div className="flex items-center gap-2 text-xs">
              <button type="button" onClick={selectAll} className="text-[#328560] font-bold hover:underline">
                전체
              </button>
              <span className="text-[#D4C7A9]">·</span>
              <button type="button" onClick={selectMinisters} className="text-[#328560] font-bold hover:underline">
                장관단
              </button>
              <span className="text-[#D4C7A9]">·</span>
              <button type="button" onClick={clearSelection} className="text-[#8A7863] hover:underline">
                해제
              </button>
            </div>
          </div>

          {citizens.length === 0 ? (
            <p className="text-xs text-[#7D6B55] py-4 text-center bg-[#FAF5E6] rounded-2xl">
              먼저 주민 탭에서 학생 닉네임을 등록해 주세요.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto pr-1">
              {citizens.map((c) => {
                const selected = selectedIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleId(c.id)}
                    className={`min-h-[48px] px-3 py-2 rounded-2xl border-2 text-left transition-all flex items-center justify-between gap-2 ${
                      selected
                        ? 'border-[#46A87C] bg-[#E8F7EE] text-[#286C4D]'
                        : 'border-[#ECE2C8] bg-white text-[#4A3B2C] hover:border-[#D9CAA5]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{c.nickname}</p>
                      <p className="text-[11px] text-[#7D6B55] font-mono tabular-nums truncate">
                        {getMinistryInfo(c.ministry).shortLabel} · {c.balance}
                      </p>
                    </div>
                    {selected && <Check className="w-4 h-4 text-[#46A87C] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Step 2: Quick Reason & Amount Presets */}
        <div>
          <span className="block text-xs font-bold text-[#5C4C3A] mb-2">2. 빠른 항목 선택</span>
          <div className="flex flex-wrap gap-1.5 mb-3">
            {(direction === 'plus' ? REWARD_PRESETS : FINE_PRESETS).map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setReason(preset.label);
                  setAmount(Math.abs(preset.amount));
                  setKind(preset.kind);
                  setCastleBonus(preset.castle);
                }}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold border-2 transition-colors whitespace-nowrap ${
                  reason === preset.label
                    ? 'bg-[#46A87C] text-white border-[#46A87C]'
                    : 'bg-[#FAF5E6] text-[#5C4C3A] border-[#ECE2C8] hover:bg-[#F3ECD6]'
                }`}
              >
                {preset.label} ({preset.amount > 0 ? `+${preset.amount}` : preset.amount})
              </button>
            ))}
          </div>

          <div className="grid grid-cols-5 gap-1.5 mb-3">
            {QUICK_AMOUNTS.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setAmount(val)}
                className={`min-h-[42px] rounded-xl font-mono text-xs font-bold tabular-nums border-2 transition-colors ${
                  amount === val
                    ? 'bg-[#FFF6DC] border-[#E5A93B] text-[#7D5308]'
                    : 'bg-white border-[#ECE2C8] text-[#5C4C3A]'
                }`}
              >
                {direction === 'plus' ? `+${val}` : `-${val}`}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#7D6B55] mb-1">
                직접 금액 ({kingdom.currencyName})
              </label>
              <input
                type="number"
                min={1}
                max={10000}
                value={amount}
                onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white font-mono text-sm tabular-nums focus:outline-none focus:border-[#46A87C]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#7D6B55] mb-1">사유 메모</label>
              <input
                type="text"
                maxLength={100}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm focus:outline-none focus:border-[#46A87C]"
              />
            </div>
          </div>
        </div>

        {/* Optional Castle Growth / Warning */}
        {direction === 'plus' ? (
          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#EEF9F1] border border-[#CBEAD6]">
            <div>
              <p className="text-xs font-bold text-[#286C4D]">학급 성 성장 포인트 함께 적립</p>
              <p className="text-[11px] text-[#4C8568]">칭찬·과제 성취로 우리 반 섬을 키워요</p>
            </div>
            <div className="flex items-center gap-1.5">
              {[0, 5, 10, 20].map((pts) => (
                <button
                  key={pts}
                  type="button"
                  onClick={() => setCastleBonus(pts)}
                  className={`min-h-[36px] px-2.5 rounded-xl text-xs font-mono font-bold ${
                    castleBonus === pts
                      ? 'bg-[#46A87C] text-white'
                      : 'bg-white text-[#5C4C3A] border border-[#CBEAD6]'
                  }`}
                >
                  +{pts}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <label className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-[#FFF2F2] border border-[#F3C9C9] cursor-pointer">
            <input
              type="checkbox"
              checked={addWarning}
              onChange={(e) => setAddWarning(e.target.checked)}
              className="w-4 h-4 accent-[#E26A6A]"
            />
            <span className="text-xs font-medium text-[#A83B45]">
              경고 1회 함께 기록하기 (추후 국왕 대사면령으로 탕감 가능)
            </span>
          </label>
        )}
      </div>
    </BottomSheet>
  );
}
