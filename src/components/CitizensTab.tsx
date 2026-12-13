import { useState } from 'react';
import {
  Award,
  Check,
  ChevronRight,
  Coins,
  Copy,
  Landmark,
  RotateCcw,
  Smile,
  Trash2,
  Unlink,
  UserPlus,
  Wallet,
} from 'lucide-react';
import {
  MINISTRIES,
  NOBLE_RANKS,
  PRESET_BADGES,
  createDefaultDuckAvatar,
  type AvatarProfile,
  type Citizen,
  type Kingdom,
  type MinistryCode,
  getMinistryInfo,
  getNobleRank,
} from '../types/kingdom';
import {
  addCitizen,
  addUnpaidFine,
  bulkAdjustCurrency,
  collectSeatTaxes,
  deleteCitizen,
  payUnpaidFinesWithGold,
  payWeeklySalaries,
  resetCitizenCurrency,
  unlinkCitizenAccount,
  updateCitizenProfile,
} from '../services/kingdomService';
import { AvatarBadge } from './AvatarBadge';
import { BottomSheet } from './BottomSheet';

interface CitizensTabProps {
  kingdom: Kingdom;
  citizens: Citizen[];
  avatars: AvatarProfile[];
  isKingView: boolean;
  isOwnerKing: boolean;
  activeCitizen: Citizen | null;
  currentUid: string;
  onOpenBulkReward: () => void;
  onOpenProfile: () => void;
  onNotify: (msg: string) => void;
}

export function CitizensTab({
  kingdom,
  citizens,
  avatars,
  isKingView,
  isOwnerKing,
  activeCitizen,
  currentUid,
  onOpenBulkReward,
  onOpenProfile,
  onNotify,
}: CitizensTabProps) {
  const [filter, setFilter] = useState<'all' | 'ministers' | 'fines'>('all');
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<Citizen | null>(null);
  const [busy, setBusy] = useState(false);
  const [economyAction, setEconomyAction] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [confirmResetCurrency, setConfirmResetCurrency] = useState(false);
  const [studentPayInput, setStudentPayInput] = useState('');
  const [teacherPayInput, setTeacherPayInput] = useState('');

  const liveEditing = editing ? citizens.find((c) => c.id === editing.id) ?? editing : null;

  // Add citizen form
  const [newNickname, setNewNickname] = useState('');
  const [newSeatNo, setNewSeatNo] = useState(citizens.length + 1);
  const [newMinistry, setNewMinistry] = useState<MinistryCode>('none');
  const [newRoleDetail, setNewRoleDetail] = useState('');
  const [newBalance, setNewBalance] = useState(50);

  // Edit citizen form
  const [editNickname, setEditNickname] = useState('');
  const [editSeatNo, setEditSeatNo] = useState(1);
  const [editMinistry, setEditMinistry] = useState<MinistryCode>('none');
  const [editRoleDetail, setEditRoleDetail] = useState('');
  const [editBadges, setEditBadges] = useState<string[]>([]);

  const filtered = citizens.filter((c) => {
    if (filter === 'ministers') return c.ministry !== 'none';
    if (filter === 'fines') return c.unpaidFines > 0 || c.warnings > 0;
    return true;
  });

  const openEdit = (c: Citizen) => {
    if (!isKingView) return;
    setEditing(c);
    setEditNickname(c.nickname);
    setEditSeatNo(c.seatNo);
    setEditMinistry(c.ministry);
    setEditRoleDetail(c.roleDetail);
    setEditBadges(c.badges);
    setConfirmResetCurrency(false);
    const maxPayable = Math.min(Math.max(0, Math.floor(c.balance)), Math.max(0, Math.floor(c.unpaidFines)));
    setTeacherPayInput(maxPayable > 0 ? String(maxPayable) : '');
  };

  const closeEdit = () => {
    setEditing(null);
    setConfirmResetCurrency(false);
    setTeacherPayInput('');
  };

  const handleAddCitizen = async () => {
    if (!newNickname.trim()) return;
    setBusy(true);
    try {
      await addCitizen(kingdom.id, {
        nickname: newNickname,
        seatNo: newSeatNo,
        ministry: newMinistry,
        roleDetail: newRoleDetail || getMinistryInfo(newMinistry).defaultDuty,
        initialBalance: newBalance,
      });
      setNewNickname('');
      setNewSeatNo(citizens.length + 2);
      setNewMinistry('none');
      setNewRoleDetail('');
      setAddOpen(false);
      onNotify(`${newNickname} 오리 주민이 섬에 이사 왔어요!`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!liveEditing || !editNickname.trim()) return;
    setBusy(true);
    try {
      await updateCitizenProfile(kingdom.id, liveEditing.id, {
        nickname: editNickname,
        seatNo: editSeatNo,
        ministry: editMinistry,
        roleDetail: editRoleDetail,
        badges: editBadges,
      });
      closeEdit();
      onNotify(`${editNickname} 주민 정보가 수정되었어요.`);
    } finally {
      setBusy(false);
    }
  };

  const handleQuickSingleAdjust = async (citizen: Citizen, delta: number) => {
    setBusy(true);
    try {
      await bulkAdjustCurrency(
        kingdom,
        [citizen],
        delta,
        delta > 0 ? 'bonus' : 'fine',
        delta > 0 ? '즉시 칭찬 보너스' : '즉시 과태료 차감',
        delta > 0 ? 5 : 0
      );
      onNotify(`${citizen.nickname}님에게 ${delta > 0 ? `+${delta}` : delta} ${kingdom.currencyName} 반영`);
    } finally {
      setBusy(false);
    }
  };

  const handleAddUnpaidFine = async (citizen: Citizen, fineAmount: number) => {
    setBusy(true);
    try {
      await addUnpaidFine(kingdom.id, citizen, fineAmount, '교사 미납 과태료 부과');
      const nextMax = Math.min(Math.max(0, Math.floor(citizen.balance)), citizen.unpaidFines + fineAmount);
      setTeacherPayInput(nextMax > 0 ? String(nextMax) : '');
      onNotify(`${citizen.nickname}님에게 미납 과태료 ${fineAmount} ${kingdom.currencyName}가 부과되었어요.`);
    } finally {
      setBusy(false);
    }
  };

  const handleResetCurrency = async () => {
    if (!liveEditing) return;
    setBusy(true);
    try {
      await resetCitizenCurrency(kingdom.id, liveEditing);
      setConfirmResetCurrency(false);
      setTeacherPayInput('');
      onNotify(`${liveEditing.nickname}님의 보유·누적·미납 화폐가 0으로 초기화되었어요.`);
    } finally {
      setBusy(false);
    }
  };

  const handlePayUnpaidFines = async (
    citizen: Citizen,
    rawInput: string,
    mode: 'student' | 'teacher'
  ) => {
    const maxPayable = Math.min(Math.max(0, Math.floor(citizen.balance)), Math.max(0, Math.floor(citizen.unpaidFines)));
    if (maxPayable <= 0) {
      onNotify('보유 화폐가 부족해 미납 과태료를 제출할 수 없어요.');
      return;
    }
    const parsed = rawInput.trim() === '' ? maxPayable : Math.floor(Number(rawInput));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      onNotify('1 이상의 제출 금액을 입력해 주세요.');
      return;
    }
    const clampedAmount = Math.min(parsed, maxPayable);
    setBusy(true);
    try {
      const paid = await payUnpaidFinesWithGold(kingdom.id, citizen, clampedAmount);
      const remainingFines = Math.max(0, citizen.unpaidFines - paid);
      const nextBalance = citizen.balance - paid;
      const nextMax = Math.min(Math.max(0, Math.floor(nextBalance)), remainingFines);
      if (mode === 'student') {
        setStudentPayInput(nextMax > 0 ? String(nextMax) : '');
      } else {
        setTeacherPayInput(nextMax > 0 ? String(nextMax) : '');
      }
      onNotify(
        remainingFines === 0
          ? `${citizen.nickname}님이 ${paid} ${kingdom.currencyName}을 제출해 미납을 모두 갚았어요!`
          : `${citizen.nickname}님이 ${paid} ${kingdom.currencyName} 제출 완료! 남은 미납: ${remainingFines} ${kingdom.currencyName}`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '미납 과태료 납부에 실패했어요.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCitizen = async () => {
    if (!liveEditing) return;
    setBusy(true);
    try {
      await deleteCitizen(kingdom.id, liveEditing.id);
      onNotify(`${liveEditing.nickname} 주민이 명단에서 제외되었어요.`);
      closeEdit();
    } finally {
      setBusy(false);
    }
  };

  const handleUnlinkCitizen = async () => {
    if (!liveEditing || !liveEditing.linkedUid) return;
    setBusy(true);
    try {
      await unlinkCitizenAccount(kingdom.id, liveEditing.id, liveEditing.linkedUid);
      setEditing((prev) => (prev ? { ...prev, linkedUid: '' } : null));
      onNotify(`${liveEditing.nickname} 학생 계정 연결이 해제되었어요. 이제 다시 연결할 수 있어요.`);
    } finally {
      setBusy(false);
    }
  };

  const handlePaySalaries = async () => {
    if (citizens.length === 0) return;
    setEconomyAction('salary');
    try {
      await payWeeklySalaries(kingdom, citizens);
      onNotify(`전체 ${citizens.length}명에게 작위·관직 주급 지급 완료!`);
    } finally {
      setEconomyAction('');
    }
  };

  const handleCollectTax = async () => {
    if (citizens.length === 0) return;
    setEconomyAction('tax');
    try {
      await collectSeatTaxes(kingdom, citizens);
      onNotify(`월말 자리세(${kingdom.seatTaxAmount} ${kingdom.currencyName}) 징수 및 공동 기금 적립 완료!`);
    } finally {
      setEconomyAction('');
    }
  };

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(kingdom.inviteCode);
      setCopiedCode(true);
      onNotify(`초대 코드 ${kingdom.inviteCode} 복사됨`);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      onNotify(`초대 코드: ${kingdom.inviteCode}`);
    }
  };

  const toggleBadge = (badge: string) => {
    setEditBadges((prev) =>
      prev.includes(badge) ? prev.filter((b) => b !== badge) : prev.length < 12 ? [...prev, badge] : prev
    );
  };

  return (
    <div className="space-y-5">
      {/* Header & Teacher Primary Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-royal text-[#4A3B2C]">오리 주민 명단 및 관직</h2>
          <p className="text-xs text-[#7D6B55] mt-0.5">
            실명 대신 닉네임으로 운영 · 1인 1역 장관 배정 및 3D 오리 프로필 연동
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenProfile}
            className="min-h-[44px] px-3.5 rounded-2xl bg-[#E7F5FA] border-2 border-[#BCE0EC] text-[#246D80] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#D8EEF7] transition-colors whitespace-nowrap"
          >
            <Smile className="w-4 h-4" />
            <span>3D 프로필</span>
          </button>
          {isKingView && (
            <>
              <button
                type="button"
                onClick={onOpenBulkReward}
                className="flex-1 sm:flex-none min-h-[44px] px-4 rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#3A966C] transition-colors whitespace-nowrap"
              >
                <Coins className="w-4 h-4 text-[#FFE684]" />
                <span>일괄 정산</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewSeatNo(citizens.length + 1);
                  setAddOpen(true);
                }}
                className="min-h-[44px] px-3.5 rounded-2xl bg-[#FFFDF6] border-2 border-[#E5D9B8] text-[#4A3B2C] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#FAF3DF] transition-colors whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4 text-[#46A87C]" />
                <span>주민 추가</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Teacher Economy Actions & Invite Code Strip (Relocated from Kingdom Home) */}
      {isKingView && (
        <section className="storybook-card rounded-[26px] p-4 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              disabled={economyAction !== '' || citizens.length === 0}
              onClick={handlePaySalaries}
              className="min-h-[46px] px-3 rounded-2xl border-2 border-[#E5D9B8] border-b-[3px] bg-[#FFF9E6] text-[#5E4A22] text-xs font-bold hover:bg-[#FCEFC7] active:scale-[0.98] transition-all disabled:opacity-50 whitespace-nowrap"
            >
              {economyAction === 'salary' ? '지급 중...' : '주급 일괄 지급'}
            </button>
            <button
              type="button"
              disabled={economyAction !== '' || citizens.length === 0}
              onClick={handleCollectTax}
              className="min-h-[46px] px-3 rounded-2xl border-2 border-[#E5D9B8] border-b-[3px] bg-[#FFF9E6] text-[#5E4A22] text-xs font-bold hover:bg-[#FCEFC7] active:scale-[0.98] transition-all disabled:opacity-50 whitespace-nowrap"
            >
              {economyAction === 'tax' ? '징수 중...' : `자리세 -${kingdom.seatTaxAmount}`}
            </button>
            <div className="px-3 py-2 rounded-2xl bg-[#FFF8E3] border border-[#EFE0B4] flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#9A7426] whitespace-nowrap">공동 기금</span>
              <span className="font-mono text-sm font-bold tabular-nums text-[#B87B0E]">
                {kingdom.treasuryFund}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="min-h-[46px] px-3 rounded-2xl bg-[#E7F5FA] border border-[#C6E6F0] flex items-center justify-between gap-2 hover:bg-[#D8EEF7] transition-colors"
            >
              <span className="text-[11px] font-bold text-[#3C7B8E] whitespace-nowrap">초대 코드</span>
              <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#256D82]">
                <span>{kingdom.inviteCode}</span>
                {copiedCode ? (
                  <Check className="w-3.5 h-3.5 text-[#46A87C]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* Student Self Fine Payment Card (Pay unpaid fines within available gold limit) */}
      {!isKingView && activeCitizen && activeCitizen.unpaidFines > 0 && (() => {
        const availableGold = Math.max(0, Math.floor(activeCitizen.balance));
        const maxPayable = Math.min(availableGold, activeCitizen.unpaidFines);
        const canSubmitFine = isOwnerKing || activeCitizen.linkedUid === currentUid;
        const effectiveValue = studentPayInput === '' ? (maxPayable > 0 ? String(maxPayable) : '') : studentPayInput;
        return (
          <section className="storybook-card rounded-[26px] p-4 sm:p-5 border-2 border-[#F1C9B9] bg-[#FFF8F4] space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-2xl bg-[#FCE7DD] text-[#B84C35] flex items-center justify-center shrink-0">
                  <Wallet className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-royal text-[#5A2D22]">
                    {activeCitizen.nickname}님의 미납 과태료 납부
                  </h3>
                  <p className="text-[11px] text-[#8A5A4B]">
                    보유한 {kingdom.currencyName} 한도 내에서 제출하면 미납이 줄어들어요 (누적 화폐는 + 획득만 집계).
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
                <span className="px-2.5 py-1 rounded-xl bg-white border border-[#F0CFC0] text-[#B84C35] font-bold">
                  미납 {activeCitizen.unpaidFines}
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-white border border-[#CBEAD6] text-[#286C4D] font-bold">
                  보유 {activeCitizen.balance}
                </span>
              </div>
            </div>

            {!canSubmitFine ? (
              <p className="text-xs text-[#8A5A4B] bg-white/80 rounded-2xl px-3.5 py-2.5 border border-[#F2DDD4]">
                본인 오리 계정에 연결한 학생만 미납 과태료를 제출할 수 있어요.
              </p>
            ) : maxPayable <= 0 ? (
              <p className="text-xs text-[#8A5A4B] bg-white/80 rounded-2xl px-3.5 py-2.5 border border-[#F2DDD4]">
                현재 제출할 수 있는 보유 {kingdom.currencyName}가 부족해요. 화폐를 모으거나 헌법 탭에서 봉사로 감면해 보세요.
              </p>
            ) : (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="flex items-center gap-2 flex-1">
                  <input
                    type="number"
                    min={1}
                    max={maxPayable}
                    value={effectiveValue}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === '') {
                        setStudentPayInput('');
                        return;
                      }
                      const num = Math.max(0, Math.min(maxPayable, Math.floor(Number(raw))));
                      setStudentPayInput(String(num));
                    }}
                    placeholder={`1 ~ ${maxPayable}`}
                    className="flex-1 min-h-[44px] px-3.5 rounded-2xl border-2 border-[#EED3C5] bg-white font-mono text-sm font-bold text-[#4A3B2C]"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setStudentPayInput(String(maxPayable))}
                    className="min-h-[44px] px-3 rounded-2xl bg-white border-2 border-[#EED3C5] text-[#8A4A36] text-xs font-bold hover:bg-[#FDEEE7] whitespace-nowrap"
                  >
                    최대 ({maxPayable})
                  </button>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handlePayUnpaidFines(activeCitizen, effectiveValue, 'student')}
                  className="min-h-[44px] px-4 rounded-2xl bg-[#D96B4F] border-b-[3px] border-[#B24D34] text-white text-xs font-bold hover:bg-[#C75D42] disabled:opacity-50 whitespace-nowrap"
                >
                  {busy ? '납부 중...' : `미납 ${kingdom.currencyName} 제출`}
                </button>
              </div>
            )}
          </section>
        );
      })()}

      {/* Noble Rank Progression Strip */}
      <section className="storybook-card rounded-[26px] p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-[#7D6B55]">작위 승급 기준</span>
          <span className="text-[11px] font-bold text-[#328560]">누적 화폐는 + 획득만 집계</span>
        </div>
        <div className="overflow-x-auto">
          <div className="flex items-center justify-between gap-3 min-w-[520px]">
            {NOBLE_RANKS.map((rank, i) => (
              <div key={rank.id} className="flex items-center gap-3 flex-1">
                <div className="min-w-0">
                  <p className="text-xs font-royal text-[#4A3B2C]">{rank.title}</p>
                  <p className="text-[11px] font-mono tabular-nums text-[#7D6B55]">
                    누적 {rank.minEarned}+ · 주급 {rank.weeklySalary}
                  </p>
                </div>
                {i < NOBLE_RANKS.length - 1 && <span className="text-[#D4C7A9] text-xs">→</span>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Filter Segmented Bar */}
      <div className="flex items-center gap-1 p-1 bg-[#EAE2C9] rounded-2xl w-full sm:w-fit">
        {[
          { id: 'all', label: `전체 (${citizens.length})` },
          { id: 'ministers', label: `장관·재상 (${citizens.filter((c) => c.ministry !== 'none').length})` },
          { id: 'fines', label: `미납·경고 (${citizens.filter((c) => c.unpaidFines > 0 || c.warnings > 0).length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id as 'all' | 'ministers' | 'fines')}
            className={`flex-1 sm:flex-none min-h-[40px] px-3.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
              filter === tab.id ? 'bg-[#FFFDF6] text-[#328560] shadow-xs' : 'text-[#7D6B55]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Citizen Roster List with Duck Avatars */}
      <section className="storybook-card rounded-[28px] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <p className="text-sm text-[#7D6B55]">조건에 해당하는 오리 주민이 없어요.</p>
          </div>
        ) : (
          <ul className="divide-y divide-[#F0E8D4]">
            {filtered.map((c, idx) => {
              const rank = getNobleRank(c.lifetimeEarned);
              const ministry = getMinistryInfo(c.ministry);
              const duckAvatar =
                avatars.find((a) => a.id === `citizen_${c.id}`) ?? createDefaultDuckAvatar(c.id, idx);
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => openEdit(c)}
                    disabled={!isKingView}
                    className={`w-full min-h-[72px] px-4 sm:px-5 py-3.5 text-left flex items-center justify-between gap-3 transition-colors ${
                      isKingView ? 'hover:bg-[#F7FBF2] active:bg-[#EDF7E6] cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative shrink-0">
                        <AvatarBadge avatar={duckAvatar} size={46} />
                        <span className="absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded-full bg-[#FFFDF6] border border-[#E5D9B8] text-[10px] font-mono font-bold text-[#4A3B2C] leading-none">
                          {c.seatNo}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-[#4A3B2C] truncate">{c.nickname}</span>
                          <span className="text-xs font-bold text-[#B87B0E] whitespace-nowrap">{rank.title}</span>
                        </div>
                        <p className="text-xs text-[#7D6B55] truncate mt-0.5">
                          {ministry.label}
                          {c.badges.length > 0 ? ` · ${c.badges.slice(0, 2).join(', ')}` : ''}
                          {c.unpaidFines > 0 ? ` · 미납 ${c.unpaidFines}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <p className="font-mono text-base font-bold text-[#328560] tabular-nums">
                          {c.balance}
                        </p>
                        <p className="text-[11px] text-[#9A8A74] font-mono tabular-nums">
                          누적 {c.lifetimeEarned}
                        </p>
                      </div>
                      {isKingView && <ChevronRight className="w-4 h-4 text-[#C9BCA0]" />}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Kingdom Overview Strip: Constitutional Monarchy Structure with Duck Badges */}
      <section className="storybook-card rounded-[28px] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
          <div className="flex items-center gap-2">
            <Landmark className="w-4 h-4 text-[#46A87C]" />
            <h3 className="text-lg font-royal text-[#4A3B2C]">우리 반 왕국 부서 조직도</h3>
          </div>
          <span className="text-xs font-bold text-[#8A7863]">
            {kingdom.kingTitle} · {kingdom.motto}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {(['prime_minister', 'vice_minister', 'finance', 'environment', 'pr', 'welfare'] as const).map(
            (code, i) => {
              const info = getMinistryInfo(code);
              const holders = citizens.filter((c) => c.ministry === code);
              const firstHolder = holders[0];
              const holderIdx = firstHolder
                ? Math.max(0, citizens.findIndex((c) => c.id === firstHolder.id))
                : 0;
              const holderAvatar = firstHolder
                ? avatars.find((a) => a.id === `citizen_${firstHolder.id}`) ??
                  createDefaultDuckAvatar(firstHolder.id, holderIdx)
                : null;
              const tints = [
                'bg-[#E7F5FA] border-[#C6E6F0]',
                'bg-[#F2ECFA] border-[#DDD2F2]',
                'bg-[#FFF8E3] border-[#EFE0B4]',
                'bg-[#E8F7EE] border-[#C1E8D0]',
                'bg-[#FFF2E8] border-[#F4D9C2]',
                'bg-[#FFF0F3] border-[#F3CED8]',
              ];
              return (
                <div key={code} className={`p-3 rounded-2xl border-2 ${tints[i]}`}>
                  <div className="flex items-center justify-between gap-1.5">
                    <p className="text-xs font-royal text-[#4A3B2C]">{info.shortLabel}</p>
                    {holderAvatar && <AvatarBadge avatar={holderAvatar} size={26} />}
                  </div>
                  <p className="text-xs text-[#4A3B2C] font-bold mt-1 truncate">
                    {holders.length > 0 ? holders.map((h) => h.nickname).join(', ') : '공석'}
                  </p>
                  <p className="text-[11px] text-[#7D6B55] mt-0.5 line-clamp-1">{info.defaultDuty}</p>
                </div>
              );
            }
          )}
        </div>
      </section>

      {/* Add Citizen Sheet */}
      <BottomSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="새 오리 주민 등록"
        subtitle="개인정보 보호를 위해 학생 실명 대신 닉네임을 입력해 주세요."
        footer={
          <button
            type="button"
            disabled={busy || !newNickname.trim()}
            onClick={handleAddCitizen}
            className="w-full min-h-[48px] rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-sm font-bold hover:bg-[#3A966C] disabled:opacity-50"
          >
            {busy ? '등록 중...' : '오리 주민 등록 완료'}
          </button>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">닉네임</label>
              <input
                type="text"
                maxLength={24}
                value={newNickname}
                onChange={(e) => setNewNickname(e.target.value)}
                placeholder="예: 노란오리"
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">번호</label>
              <input
                type="number"
                min={1}
                max={60}
                value={newSeatNo}
                onChange={(e) => setNewSeatNo(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#5C4C3A] mb-1">1인 1역 관직 배정</label>
            <select
              value={newMinistry}
              onChange={(e) => {
                const code = e.target.value as MinistryCode;
                setNewMinistry(code);
                setNewRoleDetail(getMinistryInfo(code).defaultDuty);
              }}
              className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] text-sm bg-white"
            >
              {MINISTRIES.map((m) => (
                <option key={m.code} value={m.code}>
                  {m.label} — {m.defaultDuty}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">세부 역할</label>
              <input
                type="text"
                maxLength={50}
                value={newRoleDetail}
                onChange={(e) => setNewRoleDetail(e.target.value)}
                placeholder="예: 우산·충전기 대여 관리"
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">초기 화폐</label>
              <input
                type="number"
                min={0}
                max={10000}
                value={newBalance}
                onChange={(e) => setNewBalance(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white font-mono text-sm"
              />
            </div>
          </div>
        </div>
      </BottomSheet>

      {/* Edit Citizen / Ministry / Badges Sheet */}
      <BottomSheet
        open={liveEditing !== null}
        onClose={closeEdit}
        title={liveEditing ? `${liveEditing.nickname} 관리` : ''}
        subtitle={
          liveEditing
            ? `${getNobleRank(liveEditing.lifetimeEarned).title} · 보유 ${liveEditing.balance} · 누적 ${liveEditing.lifetimeEarned}${
                liveEditing.unpaidFines > 0 ? ` · 미납 ${liveEditing.unpaidFines}` : ''
              } ${kingdom.currencyName}`
            : ''
        }
        footer={
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleDeleteCitizen}
              aria-label="주민 삭제"
              className="min-h-[48px] min-w-[48px] rounded-2xl border-2 border-[#F3C9C9] text-[#C24C57] flex items-center justify-center hover:bg-[#FFF2F2]"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={busy || !editNickname.trim()}
              onClick={handleSaveEdit}
              className="flex-1 min-h-[48px] rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-sm font-bold hover:bg-[#3A966C] disabled:opacity-50"
            >
              {busy ? '저장 중...' : '관직 · 배지 저장'}
            </button>
          </div>
        }
      >
        {liveEditing && (() => {
          const teacherAvailable = Math.max(0, Math.floor(liveEditing.balance));
          const teacherMaxPayable = Math.min(teacherAvailable, liveEditing.unpaidFines);
          const effectiveTeacherPay =
            teacherPayInput === '' ? (teacherMaxPayable > 0 ? String(teacherMaxPayable) : '') : teacherPayInput;
          return (
          <div className="space-y-5">
            {/* Instant 1-tap currency adjustment + reset */}
            <div className="p-3.5 rounded-2xl bg-[#F4F8EC] border border-[#CBEAD6] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#286C4D]">즉시 화폐 지급 · 차감</p>
                <span className="text-[11px] text-[#5B876C] font-bold">누적은 +만 집계</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[10, 20, -10, -20].map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    disabled={busy}
                    onClick={() => handleQuickSingleAdjust(liveEditing, delta)}
                    className={`min-h-[42px] rounded-xl font-mono text-xs font-bold tabular-nums border-2 ${
                      delta > 0
                        ? 'bg-white border-[#B5E2C9] text-[#286C4D] hover:bg-[#E8F7EE]'
                        : 'bg-white border-[#F3C9C9] text-[#C24C57] hover:bg-[#FFF2F2]'
                    }`}
                  >
                    {delta > 0 ? `+${delta}` : delta}
                  </button>
                ))}
              </div>

              {/* Direct unpaid fine assignment + currency reset */}
              <div className="pt-2.5 border-t border-[#D7ECDF] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-[#8A5A4B]">미납 부과</span>
                  {[10, 20].map((fineAmt) => (
                    <button
                      key={fineAmt}
                      type="button"
                      disabled={busy}
                      onClick={() => handleAddUnpaidFine(liveEditing, fineAmt)}
                      className="min-h-[34px] px-2.5 rounded-xl bg-white border border-[#F0CFC0] text-[#B84C35] font-mono text-[11px] font-bold hover:bg-[#FFF2EC]"
                    >
                      +{fineAmt}
                    </button>
                  ))}
                </div>

                {!confirmResetCurrency ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmResetCurrency(true)}
                    className="min-h-[36px] px-3 rounded-xl bg-white border-2 border-[#F1C9C9] text-[#C24C57] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#FFF2F2] whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>학생 화폐 초기화</span>
                  </button>
                ) : (
                  <div className="w-full p-2.5 rounded-xl bg-[#FFF3F3] border border-[#F3C9C9] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#A63A44]">
                      보유·누적·미납을 모두 0으로 초기화할까요?
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmResetCurrency(false)}
                        className="min-h-[34px] px-2.5 rounded-lg bg-white border border-[#E5D9B8] text-[#5C4C3A] text-xs font-bold"
                      >
                        취소
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleResetCurrency}
                        className="min-h-[34px] px-3 rounded-lg bg-[#D9535F] text-white text-xs font-bold hover:bg-[#C2434E]"
                      >
                        초기화 실행
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Pay unpaid fines from student's available gold */}
            {liveEditing.unpaidFines > 0 && (
              <div className="p-3.5 rounded-2xl bg-[#FFF8F4] border border-[#F0CFC0] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#9C3E2A]">미납 과태료 보유 화폐 납부</p>
                  <span className="text-[11px] font-mono font-bold text-[#B84C35] tabular-nums">
                    미납 {liveEditing.unpaidFines} · 한도 {teacherMaxPayable}
                  </span>
                </div>
                {teacherMaxPayable <= 0 ? (
                  <p className="text-[11px] text-[#8A5A4B]">
                    보유 화폐가 부족해 제출할 수 없어요. 화폐를 모으거나 헌법 탭에서 봉사로 감면할 수 있어요.
                  </p>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={teacherMaxPayable}
                      value={effectiveTeacherPay}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === '') {
                          setTeacherPayInput('');
                          return;
                        }
                        const num = Math.max(0, Math.min(teacherMaxPayable, Math.floor(Number(raw))));
                        setTeacherPayInput(String(num));
                      }}
                      className="flex-1 min-h-[40px] px-3 rounded-xl border-2 border-[#EED3C5] bg-white font-mono text-xs font-bold text-[#4A3B2C]"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setTeacherPayInput(String(teacherMaxPayable))}
                      className="min-h-[40px] px-2.5 rounded-xl bg-white border border-[#EED3C5] text-[#8A4A36] text-xs font-bold whitespace-nowrap"
                    >
                      최대
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handlePayUnpaidFines(liveEditing, effectiveTeacherPay, 'teacher')}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#D96B4F] border-b-[2px] border-[#B24D34] text-white text-xs font-bold hover:bg-[#C75D42] disabled:opacity-50 whitespace-nowrap"
                    >
                      미납 제출
                    </button>
                  </div>
                )}
              </div>
            )}

            {liveEditing.linkedUid && (
              <div className="p-3 rounded-2xl bg-[#FFF8E3] border border-[#EFE0B4] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#7D5308]">학생 계정 연결됨</p>
                  <p className="text-[11px] text-[#8A6D3B]">
                    잘못 연결했다면 해제 후 학생이 다시 본인 오리를 고를 수 있어요.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleUnlinkCitizen}
                  className="shrink-0 min-h-[38px] px-3 rounded-xl bg-white border-2 border-[#EED9A1] text-[#7D5308] text-xs font-bold inline-flex items-center gap-1 hover:bg-[#FCEEC5] whitespace-nowrap"
                >
                  <Unlink className="w-3.5 h-3.5" />
                  <span>연결 해제</span>
                </button>
              </div>
            )}

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-bold text-[#5C4C3A] mb-1">닉네임</label>
                <input
                  type="text"
                  maxLength={24}
                  value={editNickname}
                  onChange={(e) => setEditNickname(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#5C4C3A] mb-1">번호</label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={editSeatNo}
                  onChange={(e) => setEditSeatNo(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white font-mono text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">관직 부서</label>
              <select
                value={editMinistry}
                onChange={(e) => {
                  const code = e.target.value as MinistryCode;
                  setEditMinistry(code);
                  setEditRoleDetail(getMinistryInfo(code).defaultDuty);
                }}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] text-sm bg-white"
              >
                {MINISTRIES.map((m) => (
                  <option key={m.code} value={m.code}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">세부 담당 업무</label>
              <input
                type="text"
                maxLength={50}
                value={editRoleDetail}
                onChange={(e) => setEditRoleDetail(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
              />
            </div>

            {/* Badges Assignment */}
            <div>
              <div className="flex items-center gap-1.5 mb-2">
                <Award className="w-4 h-4 text-[#D6972A]" />
                <span className="text-xs font-bold text-[#5C4C3A]">업적 배지 수여</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_BADGES.map((badge) => {
                  const active = editBadges.includes(badge);
                  return (
                    <button
                      key={badge}
                      type="button"
                      onClick={() => toggleBadge(badge)}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-bold border-2 transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#FFF6DC] border-[#E5A93B] text-[#7D5308]'
                          : 'bg-white border-[#ECE2C8] text-[#5C4C3A]'
                      }`}
                    >
                      {active ? `✓ ${badge}` : badge}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          );
        })()}
      </BottomSheet>
    </div>
  );
}
