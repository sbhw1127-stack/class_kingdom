import { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ClipboardList,
  EyeOff,
  Flame,
  Gift,
  Minus,
  Plus,
  Swords,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import {
  CHRONICLE_TAG_LABELS,
  type ChronicleEntry,
  type ChronicleTag,
  type Citizen,
  type Kingdom,
  type KingdomQuest,
  type QuestKind,
  type StudentDailyQuest,
} from '../types/kingdom';
import {
  awardHiddenQuest,
  bulkAssignStudentDailyQuests,
  createChronicle,
  createQuest,
  deleteChronicleAndRenumber,
  deleteQuest,
  deleteStudentDailyQuest,
  deleteStudentDailyQuestBatch,
  updateQuestProgress,
  updateStudentDailyQuestProgress,
} from '../services/kingdomService';
import { BottomSheet } from './BottomSheet';
import { DragonBossStage } from './DragonBossStage';

interface QuestsChronicleTabProps {
  kingdom: Kingdom;
  citizens: Citizen[];
  quests: KingdomQuest[];
  studentDailyQuests: StudentDailyQuest[];
  chronicles: ChronicleEntry[];
  isKingView: boolean;
  activeCitizen: Citizen | null;
  onNotify: (msg: string) => void;
}

export function QuestsChronicleTab({
  kingdom,
  citizens,
  quests,
  studentDailyQuests,
  chronicles,
  isKingView,
  activeCitizen,
  onNotify,
}: QuestsChronicleTabProps) {
  const [subTab, setSubTab] = useState<'quests' | 'chronicle'>('quests');
  const [busyId, setBusyId] = useState('');
  const [victoryBanner, setVictoryBanner] = useState('');

  // Add Quest Sheet
  const [questOpen, setQuestOpen] = useState(false);
  const [qKind, setQKind] = useState<QuestKind>('coop');
  const [qTitle, setQTitle] = useState('');
  const [qDesc, setQDesc] = useState('');
  const [qTarget, setQTarget] = useState(5);
  const [qCurrency, setQCurrency] = useState(30);
  const [qCastle, setQCastle] = useState(30);

  // Bulk Assign Student Daily Quest Sheet
  const [bulkDailyOpen, setBulkDailyOpen] = useState(false);
  const [bdTitle, setBdTitle] = useState('');
  const [bdDesc, setBdDesc] = useState('');
  const [bdTarget, setBdTarget] = useState(3);
  const [bdCurrency, setBdCurrency] = useState(15);
  const [bdCastle, setBdCastle] = useState(5);
  const [bdSelectedIds, setBdSelectedIds] = useState<string[]>([]);

  // Hidden Quest Surprise Award Sheet
  const [awardTargetQuest, setAwardTargetQuest] = useState<KingdomQuest | null>(null);
  const [awardCitizenId, setAwardCitizenId] = useState(citizens[0]?.id || '');

  // Add Chronicle Sheet
  const [chronicleOpen, setChronicleOpen] = useState(false);
  const [chrTitle, setChrTitle] = useState('');
  const [chrSummary, setChrSummary] = useState('');
  const [chrDate, setChrDate] = useState(new Date().toISOString().slice(0, 10));
  const [chrTag, setChrTag] = useState<ChronicleTag>('festival');

  const expeditions = quests.filter((q) => q.kind === 'expedition');
  const coopAndDaily = quests.filter((q) => q.kind === 'coop' || q.kind === 'daily');
  const hiddenQuests = isKingView ? quests.filter((q) => q.kind === 'hidden') : [];
  const nextChapterNo = chronicles.reduce((max, c) => Math.max(max, c.chapterNo), 0) + 1;

  // Group per-student daily quests by batchId (sorted by seatNo inside each batch)
  const groupedStudentQuests = useMemo(() => {
    const seatMap = new Map(citizens.map((c) => [c.id, c.seatNo]));
    const groups = new Map<
      string,
      {
        batchId: string;
        title: string;
        description: string;
        targetCount: number;
        rewardCurrency: number;
        rewardCastlePoints: number;
        items: StudentDailyQuest[];
      }
    >();

    for (const item of studentDailyQuests) {
      if (!isKingView && activeCitizen && item.citizenId !== activeCitizen.id) {
        continue;
      }
      const existing = groups.get(item.batchId);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.set(item.batchId, {
          batchId: item.batchId,
          title: item.title,
          description: item.description,
          targetCount: item.targetCount,
          rewardCurrency: item.rewardCurrency,
          rewardCastlePoints: item.rewardCastlePoints,
          items: [item],
        });
      }
    }

    return Array.from(groups.values()).map((g) => ({
      ...g,
      items: g.items.sort(
        (a, b) => (seatMap.get(a.citizenId) ?? 999) - (seatMap.get(b.citizenId) ?? 999)
      ),
    }));
  }, [studentDailyQuests, citizens, isKingView, activeCitizen]);

  const openBulkDailyModal = () => {
    setBdSelectedIds(citizens.map((c) => c.id));
    setBulkDailyOpen(true);
  };

  const toggleBdCitizen = (id: string) => {
    setBdSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleProgress = async (q: KingdomQuest, nextCount: number) => {
    const clamped = Math.max(0, Math.min(q.targetCount, Math.round(nextCount)));
    if (clamped === q.currentCount) return;
    setBusyId(q.id);
    try {
      const justCompleted = await updateQuestProgress(
        kingdom,
        q.id,
        clamped,
        q.targetCount,
        q.rewardCurrency,
        q.rewardCastlePoints,
        citizens,
        q.title,
        q.kind,
        nextChapterNo,
        q.status
      );
      if (justCompleted) {
        if (q.kind === 'expedition') {
          setVictoryBanner(
            `드래곤 토벌 성공! "${q.title}" 원정 완료 — 전원 +${q.rewardCurrency} ${kingdom.currencyName}, 성 성장 +${q.rewardCastlePoints}pt!`
          );
        } else {
          onNotify(`"${q.title}" 달성! 보상과 성 성장 포인트가 지급되었어요.`);
        }
      } else {
        onNotify(`"${q.title}" 진행도 변경 (${clamped}/${q.targetCount})`);
      }
    } finally {
      setBusyId('');
    }
  };

  const handleDeleteQuest = async (q: KingdomQuest) => {
    setBusyId(q.id);
    try {
      await deleteQuest(kingdom.id, q.id);
      onNotify(`"${q.title}" 퀘스트가 삭제되었어요.`);
    } finally {
      setBusyId('');
    }
  };

  const handleBulkAssignDaily = async () => {
    const targets = citizens.filter((c) => bdSelectedIds.includes(c.id));
    if (!bdTitle.trim() || targets.length === 0) return;
    setBusyId('bulk_daily');
    try {
      await bulkAssignStudentDailyQuests(kingdom.id, targets, {
        title: bdTitle,
        description: bdDesc,
        targetCount: bdTarget,
        rewardCurrency: bdCurrency,
        rewardCastlePoints: bdCastle,
      });
      setBdTitle('');
      setBdDesc('');
      setBulkDailyOpen(false);
      onNotify(`${targets.length}명에게 개별 일일 퀘스트를 일괄 부여했어요.`);
    } finally {
      setBusyId('');
    }
  };

  const handleStudentDailyStep = async (item: StudentDailyQuest, delta: number) => {
    const nextVal = Math.max(0, Math.min(item.targetCount, item.currentCount + delta));
    if (nextVal === item.currentCount) return;
    setBusyId(item.id);
    try {
      const citizen = citizens.find((c) => c.id === item.citizenId);
      const res = await updateStudentDailyQuestProgress(kingdom, item, citizen, delta);
      if (res.rewardGranted) {
        onNotify(
          `${item.citizenNickname}님 "${item.title}" 달성! +${item.rewardCurrency} ${kingdom.currencyName} 지급`
        );
      } else {
        onNotify(`${item.citizenNickname}님 진행도 ${res.nextCount}/${item.targetCount}`);
      }
    } finally {
      setBusyId('');
    }
  };

  const handleDeleteStudentDaily = async (item: StudentDailyQuest) => {
    setBusyId(item.id);
    try {
      await deleteStudentDailyQuest(kingdom.id, item.id);
      onNotify(`${item.citizenNickname}님의 개별 퀘스트가 삭제되었어요.`);
    } finally {
      setBusyId('');
    }
  };

  const handleDeleteStudentDailyBatch = async (batchId: string, title: string, ids: string[]) => {
    setBusyId(batchId);
    try {
      await deleteStudentDailyQuestBatch(kingdom.id, ids);
      onNotify(`"${title}" 학생별 퀘스트(${ids.length}건)가 모두 삭제되었어요.`);
    } finally {
      setBusyId('');
    }
  };

  const handleCreateQuest = async () => {
    if (!qTitle.trim()) return;
    setBusyId('create_quest');
    try {
      await createQuest(kingdom.id, {
        kind: qKind,
        title: qTitle,
        description: qDesc,
        targetCount: qKind === 'hidden' ? 1 : qTarget,
        rewardCurrency: qCurrency,
        rewardCastlePoints: qCastle,
      });
      setQTitle('');
      setQDesc('');
      setQuestOpen(false);
      onNotify(
        qKind === 'hidden' ? '교사 비밀 히든 퀘스트가 등록되었어요.' : '새 퀘스트가 등록되었어요.'
      );
    } finally {
      setBusyId('');
    }
  };

  const handleAwardHidden = async () => {
    if (!awardTargetQuest) return;
    const citizen = citizens.find((c) => c.id === awardCitizenId);
    if (!citizen) return;
    setBusyId(awardTargetQuest.id);
    try {
      await awardHiddenQuest(
        kingdom,
        awardTargetQuest.id,
        awardTargetQuest.title,
        awardTargetQuest.rewardCurrency,
        awardTargetQuest.rewardCastlePoints,
        citizen
      );
      setVictoryBanner(
        `히든 선행 깜짝 보상! ${citizen.nickname}님에게 +${awardTargetQuest.rewardCurrency} ${kingdom.currencyName} 지급 완료!`
      );
      setAwardTargetQuest(null);
    } finally {
      setBusyId('');
    }
  };

  const handleCreateChronicle = async () => {
    if (!chrTitle.trim() || !chrSummary.trim()) return;
    setBusyId('create_chr');
    try {
      const formattedTitle = chrTitle.startsWith('제') ? chrTitle : `제${nextChapterNo}장: ${chrTitle}`;
      await createChronicle(kingdom.id, {
        chapterNo: nextChapterNo,
        title: formattedTitle,
        summary: chrSummary,
        eventDate: chrDate,
        tag: chrTag,
      });
      setChrTitle('');
      setChrSummary('');
      setChronicleOpen(false);
      onNotify('왕국 연대기에 새 장이 기록되었어요.');
    } finally {
      setBusyId('');
    }
  };

  const handleDeleteChronicle = async (ch: ChronicleEntry) => {
    setBusyId(`del_chr_${ch.id}`);
    try {
      await deleteChronicleAndRenumber(kingdom.id, ch.id, chronicles);
      onNotify(`제${ch.chapterNo}장 삭제 완료! 남은 장 번호가 차례대로 재정렬되었어요.`);
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-royal text-[#4A3B2C]">퀘스트 · 원정 · 연대기</h2>
          <p className="text-xs text-[#7D6B55] mt-0.5">
            드래곤 원정, 주간 협동, 학생별 일일 퀘스트와 우리 반 숲속 이야기 타임라인
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#EAE2C9] rounded-2xl">
            <button
              type="button"
              onClick={() => setSubTab('quests')}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap ${
                subTab === 'quests' ? 'bg-[#FFFDF6] text-[#328560] shadow-xs' : 'text-[#7D6B55]'
              }`}
            >
              퀘스트 · 원정
            </button>
            <button
              type="button"
              onClick={() => setSubTab('chronicle')}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap ${
                subTab === 'chronicle' ? 'bg-[#FFFDF6] text-[#328560] shadow-xs' : 'text-[#7D6B55]'
              }`}
            >
              왕국 연대기 ({chronicles.length})
            </button>
          </div>

          {isKingView && subTab === 'quests' && (
            <>
              <button
                type="button"
                onClick={openBulkDailyModal}
                disabled={citizens.length === 0}
                className="min-h-[44px] px-3.5 rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-xs font-bold flex items-center gap-1.5 hover:bg-[#3A966C] disabled:opacity-50 whitespace-nowrap"
              >
                <Users className="w-4 h-4" />
                <span>학생별 일일 부여</span>
              </button>
              <button
                type="button"
                onClick={() => setQuestOpen(true)}
                className="min-h-[44px] px-3.5 rounded-2xl bg-[#52B2C9] border-b-[3px] border-[#368BA0] text-white text-xs font-bold flex items-center gap-1 hover:bg-[#43A1B8] whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>퀘스트 추가</span>
              </button>
            </>
          )}

          {isKingView && subTab === 'chronicle' && (
            <button
              type="button"
              onClick={() => setChronicleOpen(true)}
              className="min-h-[44px] px-3.5 rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-xs font-bold flex items-center gap-1 hover:bg-[#3A966C] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>연대기 기록</span>
            </button>
          )}
        </div>
      </div>

      {/* Dragon Raid / Hidden Quest Victory Banner */}
      {victoryBanner && (
        <div className="bg-[#46A87C] border-2 border-[#2E7D58] text-white rounded-[26px] p-5 flex items-center justify-between gap-4 shadow-md">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#FFE684]/25 text-[#FFE99C] flex items-center justify-center shrink-0">
              <Trophy className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold leading-snug">{victoryBanner}</p>
          </div>
          <button
            type="button"
            onClick={() => setVictoryBanner('')}
            className="text-xs text-[#E4F7EE] hover:text-white font-bold shrink-0"
          >
            닫기
          </button>
        </div>
      )}

      {subTab === 'quests' ? (
        <div className="space-y-5">
          {/* Dragon Expedition Cards */}
          {expeditions.map((exp) => {
            const pct = Math.min(100, Math.round((exp.currentCount / Math.max(1, exp.targetCount)) * 100));
            const cleared = exp.status === 'completed';
            return (
              <section
                key={exp.id}
                className="storybook-card rounded-[28px] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
              >
                <DragonBossStage title={exp.title} pct={pct} cleared={cleared} />

                <div className="lg:col-span-7 p-5 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm text-[#5C4C3A] leading-relaxed">{exp.description}</p>
                      {isKingView && (
                        <button
                          type="button"
                          disabled={busyId === exp.id}
                          onClick={() => handleDeleteQuest(exp)}
                          aria-label={`${exp.title} 삭제`}
                          className="min-w-[40px] min-h-[40px] -mt-1 -mr-1 rounded-xl text-[#9A8A74] hover:text-[#C24C57] hover:bg-[#FFF2F2] flex items-center justify-center shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <p className="text-xs font-bold text-[#7D6B55] mt-1.5">
                      토벌 보상 · 전원 +{exp.rewardCurrency} {kingdom.currencyName} · 성 성장 +{exp.rewardCastlePoints}pt
                    </p>

                    <div className="mt-4">
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="font-bold text-[#4A3B2C]">원정 달성도</span>
                        <span className="font-mono font-bold text-[#328560] tabular-nums">
                          {exp.currentCount} / {exp.targetCount} ({cleared ? 100 : pct}%)
                        </span>
                      </div>
                      <div className="relative h-3.5 bg-[#EFE8D5] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            cleared ? 'bg-[#46A87C]' : 'bg-gradient-to-r from-[#46A87C] via-[#E5A93B] to-[#D95B66]'
                          }`}
                          style={{ width: `${cleared ? 100 : pct}%` }}
                        />
                        {/* Milestone tick marks at 30%, 50%, 80% */}
                        {[30, 50, 80].map((mark) => (
                          <span
                            key={mark}
                            aria-hidden="true"
                            className="absolute top-0 bottom-0 w-[2px] bg-[#FFFDF6]/80"
                            style={{ left: `${mark}%` }}
                          />
                        ))}
                      </div>

                      {/* 30% / 50% / 80% / 100% Boss Defeat Milestones */}
                      <div className="grid grid-cols-4 gap-1.5 mt-2.5">
                        {[
                          { threshold: 30, label: '30%', stage: '1차 타격' },
                          { threshold: 50, label: '50%', stage: '용 지침' },
                          { threshold: 80, label: '80%', stage: '비틀거림' },
                          { threshold: 100, label: '100%', stage: '토벌 완료' },
                        ].map((m) => {
                          const reached = cleared || pct >= m.threshold;
                          return (
                            <div
                              key={m.threshold}
                              className={`px-2 py-1.5 rounded-xl border text-center transition-colors ${
                                reached
                                  ? m.threshold === 100
                                    ? 'bg-[#E8F7EE] border-[#8DD3AE] text-[#226446]'
                                    : 'bg-[#FFF6DA] border-[#ECC871] text-[#8E5B13]'
                                  : 'bg-[#FAF6EB] border-[#EAE0C8] text-[#9A8A74]'
                              }`}
                            >
                              <p className="font-mono text-[11px] font-bold leading-none tabular-nums">
                                {reached ? '✓ ' : ''}
                                {m.label}
                              </p>
                              <p className="text-[10px] font-bold mt-0.5 leading-tight truncate">{m.stage}</p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {isKingView && (
                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t-2 border-dashed border-[#EADFC2]">
                      <button
                        type="button"
                        disabled={busyId === exp.id || exp.currentCount <= 0}
                        onClick={() => handleProgress(exp, exp.currentCount - 5)}
                        className="min-h-[42px] px-3.5 rounded-xl bg-[#FFF2F2] border-2 border-[#F3C9C9] border-b-[3px] text-[#C24C57] text-xs font-bold flex items-center gap-1 hover:bg-[#FDE4E4] disabled:opacity-40 whitespace-nowrap"
                      >
                        <Minus className="w-3.5 h-3.5" />
                        <span>5점 차감</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === exp.id || exp.currentCount >= exp.targetCount}
                        onClick={() => handleProgress(exp, exp.currentCount + 5)}
                        className="min-h-[42px] px-3.5 rounded-xl bg-[#E8F7EE] border-2 border-[#B5E2C9] border-b-[3px] text-[#286C4D] text-xs font-bold flex items-center gap-1 hover:bg-[#D8F1E2] disabled:opacity-40 whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>5점 추가</span>
                      </button>
                      {!cleared && (
                        <button
                          type="button"
                          disabled={busyId === exp.id}
                          onClick={() => handleProgress(exp, exp.targetCount)}
                          className="min-h-[42px] px-4 rounded-xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-xs font-bold flex items-center gap-1.5 hover:bg-[#3A966C] whitespace-nowrap"
                        >
                          <Swords className="w-3.5 h-3.5 text-[#FFE684]" />
                          <span>토벌 완료</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </section>
            );
          })}

          {/* Per-Student Daily Quests Section */}
          <section className="storybook-card rounded-[28px] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-[#46A87C]" />
                <h3 className="text-lg font-royal text-[#4A3B2C]">
                  {isKingView ? '학생별 일일 퀘스트 관리' : '나에게 부여된 일일 퀘스트'}
                </h3>
              </div>
              {isKingView && (
                <button
                  type="button"
                  onClick={openBulkDailyModal}
                  disabled={citizens.length === 0}
                  className="min-h-[38px] px-3 rounded-xl bg-[#E8F7EE] border-2 border-[#B5E2C9] text-[#286C4D] text-xs font-bold hover:bg-[#D8F1E2] disabled:opacity-50 whitespace-nowrap"
                >
                  + 일괄 부여하기
                </button>
              )}
            </div>

            {groupedStudentQuests.length === 0 ? (
              <p className="text-xs text-[#7D6B55] py-6 text-center bg-[#FAF5E6] rounded-2xl">
                {isKingView
                  ? '아직 학생별로 일괄 부여된 일일 퀘스트가 없어요. 위 버튼을 눌러 학생마다 개별 퀘스트를 부여해 보세요.'
                  : '현재 나에게 부여된 개별 일일 퀘스트가 없어요.'}
              </p>
            ) : (
              <div className="space-y-4">
                {groupedStudentQuests.map((group) => {
                  const doneCount = group.items.filter((i) => i.status === 'completed').length;
                  return (
                    <div
                      key={group.batchId}
                      className="rounded-2xl border-2 border-[#EADFC2] bg-[#FAF6EB] p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#7D6B55]">
                            목표 {group.targetCount}회 · 보상 +{group.rewardCurrency} {kingdom.currencyName}
                            {group.rewardCastlePoints > 0 ? ` · 성 +${group.rewardCastlePoints}pt` : ''}
                            {isKingView ? ` · ${doneCount}/${group.items.length}명 달성` : ''}
                          </p>
                          <h4 className="text-base font-royal text-[#4A3B2C] mt-0.5">{group.title}</h4>
                          {group.description && (
                            <p className="text-xs text-[#6E5C49] mt-0.5 leading-relaxed">{group.description}</p>
                          )}
                        </div>

                        {isKingView && (
                          <button
                            type="button"
                            disabled={busyId === group.batchId}
                            onClick={() =>
                              handleDeleteStudentDailyBatch(
                                group.batchId,
                                group.title,
                                group.items.map((x) => x.id)
                              )
                            }
                            className="min-h-[38px] px-2.5 rounded-xl border-2 border-[#F3C9C9] bg-[#FFF2F2] text-[#C24C57] text-xs font-bold flex items-center gap-1 hover:bg-[#FDE4E4] shrink-0 whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>전체 삭제</span>
                          </button>
                        )}
                      </div>

                      {/* Individual Student Progress Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {group.items.map((item) => {
                          const pct = Math.min(
                            100,
                            Math.round((item.currentCount / Math.max(1, item.targetCount)) * 100)
                          );
                          const isDone = item.status === 'completed';
                          return (
                            <div
                              key={item.id}
                              className={`p-3 rounded-2xl border-2 flex items-center justify-between gap-3 ${
                                isDone
                                  ? 'bg-[#E8F7EE] border-[#B5E2C9]'
                                  : 'bg-[#FFFDF6] border-[#ECE2C8]'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2 mb-1">
                                  <span className="text-xs font-bold text-[#4A3B2C] truncate">
                                    {item.citizenNickname}
                                  </span>
                                  <span
                                    className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                                      isDone ? 'text-[#286C4D]' : 'text-[#328560]'
                                    }`}
                                  >
                                    {item.currentCount} / {item.targetCount}
                                    {isDone ? ' 완료' : ''}
                                  </span>
                                </div>
                                <div className="h-2 bg-[#EFE8D5] rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all duration-200 ${
                                      isDone ? 'bg-[#46A87C]' : 'bg-[#52B2C9]'
                                    }`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>

                              {isKingView && (
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    disabled={busyId === item.id || item.currentCount <= 0}
                                    onClick={() => handleStudentDailyStep(item, -1)}
                                    aria-label={`${item.citizenNickname} 진행률 차감`}
                                    className="min-w-[38px] min-h-[38px] rounded-xl bg-[#FFF2F2] border-2 border-[#F3C9C9] text-[#C24C57] flex items-center justify-center hover:bg-[#FDE4E4] disabled:opacity-35"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyId === item.id || item.currentCount >= item.targetCount}
                                    onClick={() => handleStudentDailyStep(item, 1)}
                                    aria-label={`${item.citizenNickname} 진행률 추가`}
                                    className="min-w-[38px] min-h-[38px] rounded-xl bg-[#46A87C] text-white flex items-center justify-center hover:bg-[#3A966C] disabled:opacity-35"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyId === item.id}
                                    onClick={() => handleDeleteStudentDaily(item)}
                                    aria-label={`${item.citizenNickname} 퀘스트 삭제`}
                                    className="min-w-[36px] min-h-[38px] rounded-xl text-[#9A8A74] hover:text-[#C24C57] hover:bg-[#FFF2F2] flex items-center justify-center"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Weekly Co-op & Class Daily Quests */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {coopAndDaily.map((q) => {
              const pct = Math.min(100, Math.round((q.currentCount / Math.max(1, q.targetCount)) * 100));
              const cleared = q.status === 'completed';
              return (
                <article
                  key={q.id}
                  className="storybook-card rounded-[28px] p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#7D6B55] mb-1">
                      <span className="font-bold">{q.kind === 'coop' ? '주간 협동 퀘스트' : '학급 공통 일일 퀘스트'}</span>
                      <div className="flex items-center gap-2">
                        <span className={cleared ? 'text-[#286C4D] font-bold' : 'font-mono font-bold tabular-nums'}>
                          {cleared ? '달성 완료' : `${q.currentCount}/${q.targetCount}`}
                        </span>
                        {isKingView && (
                          <button
                            type="button"
                            disabled={busyId === q.id}
                            onClick={() => handleDeleteQuest(q)}
                            aria-label={`${q.title} 삭제`}
                            className="p-1.5 text-[#9A8A74] hover:text-[#C24C57] rounded-lg hover:bg-[#FFF2F2]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <h3 className="text-lg font-royal text-[#4A3B2C]">{q.title}</h3>
                    <p className="text-xs text-[#6E5C49] mt-1 leading-relaxed">{q.description}</p>

                    <div className="h-2.5 bg-[#EFE8D5] rounded-full overflow-hidden mt-3">
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${
                          cleared ? 'bg-[#46A87C]' : 'bg-[#52B2C9]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t-2 border-dashed border-[#EADFC2]">
                    <span className="text-xs font-bold text-[#7D6B55]">
                      보상 +{q.rewardCurrency} {kingdom.currencyName} · 성 +{q.rewardCastlePoints}pt
                    </span>
                    {isKingView && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={busyId === q.id || q.currentCount <= 0}
                          onClick={() => handleProgress(q, q.currentCount - 1)}
                          className="min-h-[40px] px-3 rounded-xl bg-[#FFF2F2] border-2 border-[#F3C9C9] border-b-[3px] text-[#C24C57] text-xs font-bold flex items-center gap-1 hover:bg-[#FDE4E4] disabled:opacity-35 whitespace-nowrap"
                        >
                          <Minus className="w-3.5 h-3.5" />
                          <span>1</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === q.id || q.currentCount >= q.targetCount}
                          onClick={() => handleProgress(q, q.currentCount + 1)}
                          className="min-h-[40px] px-3.5 rounded-xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-xs font-bold flex items-center gap-1 hover:bg-[#3A966C] disabled:opacity-35 whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>1 진행</span>
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Teacher-Only Hidden Quests */}
          {isKingView && (
            <section className="storybook-card rounded-[28px] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <EyeOff className="w-4 h-4 text-[#D6972A]" />
                  <h3 className="text-lg font-royal text-[#4A3B2C]">교사 비밀 히든 퀘스트</h3>
                </div>
                <span className="text-xs font-bold text-[#8A7863]">학생 화면에는 비공개</span>
              </div>

              {hiddenQuests.length === 0 ? (
                <p className="text-xs text-[#7D6B55] py-4">
                  아직 숨겨둔 선행 미션이 없어요. 우측 상단에서 히든 퀘스트를 추가해 보세요.
                </p>
              ) : (
                <ul className="divide-y divide-[#F0E8D4]">
                  {hiddenQuests.map((hq) => (
                    <li key={hq.id} className="py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#4A3B2C] truncate">{hq.title}</p>
                        <p className="text-xs text-[#7D6B55] mt-0.5">
                          {hq.description} · 보상 +{hq.rewardCurrency} {kingdom.currencyName}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {hq.status === 'active' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setAwardCitizenId(citizens[0]?.id || '');
                              setAwardTargetQuest(hq);
                            }}
                            className="min-h-[40px] px-3.5 rounded-xl bg-[#E5A93B] border-b-[3px] border-[#BD821C] text-white text-xs font-bold flex items-center gap-1 whitespace-nowrap"
                          >
                            <Gift className="w-3.5 h-3.5" />
                            <span>깜짝 보상</span>
                          </button>
                        ) : (
                          <span className="text-xs text-[#286C4D] font-bold">지급 완료</span>
                        )}
                        <button
                          type="button"
                          disabled={busyId === hq.id}
                          onClick={() => handleDeleteQuest(hq)}
                          aria-label={`${hq.title} 삭제`}
                          className="min-w-[40px] min-h-[40px] rounded-xl text-[#9A8A74] hover:text-[#C24C57] hover:bg-[#FFF2F2] flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      ) : (
        /* Kingdom Chronicle Timeline */
        <section className="storybook-card rounded-[28px] p-5 sm:p-6">
          {chronicles.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#7D6B55]">
              아직 기록된 연대기가 없어요. 우리 반의 첫 전설을 기록해 보세요.
            </div>
          ) : (
            <ol className="space-y-6">
              {chronicles.map((ch) => (
                <li key={ch.id} className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-2xl bg-[#EEF9F1] border-2 border-[#CBEAD6] text-[#286C4D] font-mono text-xs font-bold flex items-center justify-center shrink-0">
                    {ch.chapterNo}장
                  </div>
                  <div className="min-w-0 flex-1 pb-5 border-b-2 border-dashed border-[#EADFC2] last:border-none">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs font-bold text-[#7D6B55] mb-1">
                          <BookOpen className="w-3.5 h-3.5 text-[#46A87C]" />
                          <span>{CHRONICLE_TAG_LABELS[ch.tag]}</span>
                          <span>·</span>
                          <span className="font-mono">{ch.eventDate}</span>
                        </div>
                        <h3 className="text-lg font-royal text-[#4A3B2C]">{ch.title}</h3>
                      </div>
                      {isKingView && (
                        <button
                          type="button"
                          disabled={busyId !== ''}
                          onClick={() => handleDeleteChronicle(ch)}
                          aria-label={`${ch.title} 삭제`}
                          className="min-w-[40px] min-h-[40px] rounded-xl text-[#9A8A74] hover:text-[#C24C57] hover:bg-[#FFF2F2] flex items-center justify-center shrink-0 disabled:opacity-40"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <p className="text-sm text-[#5C4C3A] mt-1.5 leading-relaxed">{ch.summary}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {/* Bulk Assign Per-Student Daily Quest Sheet */}
      <BottomSheet
        open={bulkDailyOpen}
        onClose={() => setBulkDailyOpen(false)}
        title="학생별 일일 퀘스트 일괄 부여"
        subtitle="선택한 모든 오리 주민에게 개별 진행률이 기록되는 일일 퀘스트를 한 번에 부여해요."
        footer={
          <button
            type="button"
            disabled={busyId === 'bulk_daily' || !bdTitle.trim() || bdSelectedIds.length === 0}
            onClick={handleBulkAssignDaily}
            className="w-full min-h-[48px] rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-sm font-bold disabled:opacity-50"
          >
            {busyId === 'bulk_daily'
              ? '부여 중...'
              : `${bdSelectedIds.length}명에게 일일 퀘스트 일괄 부여`}
          </button>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#5C4C3A] mb-1">퀘스트 제목</label>
            <input
              type="text"
              maxLength={60}
              value={bdTitle}
              onChange={(e) => setBdTitle(e.target.value)}
              placeholder="예: 오늘 친구에게 칭찬 3번 하기"
              className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#5C4C3A] mb-1">퀘스트 내용</label>
            <textarea
              rows={2}
              maxLength={160}
              value={bdDesc}
              onChange={(e) => setBdDesc(e.target.value)}
              placeholder="학생이 실천해야 할 구체적인 행동을 적어 주세요."
              className="w-full p-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">목표 횟수</label>
              <input
                type="number"
                min={1}
                max={1000}
                value={bdTarget}
                onChange={(e) => setBdTarget(Math.max(1, Number(e.target.value) || 1))}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">보상 {kingdom.currencyName}</label>
              <input
                type="number"
                min={0}
                max={10000}
                value={bdCurrency}
                onChange={(e) => setBdCurrency(Math.max(0, Number(e.target.value) || 0))}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">성 성장 pt</label>
              <input
                type="number"
                min={0}
                max={500}
                value={bdCastle}
                onChange={(e) => setBdCastle(Math.max(0, Number(e.target.value) || 0))}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-[#5C4C3A]">
                대상 학생 ({bdSelectedIds.length}/{citizens.length}명)
              </span>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setBdSelectedIds(citizens.map((c) => c.id))}
                  className="text-[#328560] font-bold hover:underline"
                >
                  전체 선택
                </button>
                <span className="text-[#D4C7A9]">·</span>
                <button
                  type="button"
                  onClick={() => setBdSelectedIds([])}
                  className="text-[#8A7863] hover:underline"
                >
                  해제
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto pr-1">
              {citizens.map((c) => {
                const selected = bdSelectedIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleBdCitizen(c.id)}
                    className={`min-h-[44px] px-3 py-2 rounded-2xl border-2 text-left flex items-center justify-between gap-2 transition-colors ${
                      selected
                        ? 'border-[#46A87C] bg-[#E8F7EE] text-[#286C4D]'
                        : 'border-[#ECE2C8] bg-white text-[#5C4C3A]'
                    }`}
                  >
                    <span className="text-xs font-bold truncate">
                      {c.seatNo}번 {c.nickname}
                    </span>
                    {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </BottomSheet>

      {/* Create Class Quest Sheet */}
      <BottomSheet
        open={questOpen}
        onClose={() => setQuestOpen(false)}
        title="새 퀘스트 · 원정 등록"
        footer={
          <button
            type="button"
            disabled={busyId === 'create_quest' || !qTitle.trim()}
            onClick={handleCreateQuest}
            className="w-full min-h-[48px] rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-sm font-bold"
          >
            퀘스트 등록
          </button>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                { id: 'coop', label: '주간 협동' },
                { id: 'daily', label: '공통 일일' },
                { id: 'expedition', label: '드래곤 원정' },
                { id: 'hidden', label: '히든(비밀)' },
              ] as Array<{ id: QuestKind; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setQKind(opt.id)}
                className={`min-h-[40px] rounded-xl text-xs font-bold border-2 whitespace-nowrap ${
                  qKind === opt.id
                    ? 'bg-[#46A87C] text-white border-[#46A87C]'
                    : 'bg-white text-[#5C4C3A] border-[#ECE2C8]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-bold text-[#5C4C3A] mb-1">퀘스트 제목</label>
            <input
              type="text"
              maxLength={60}
              value={qTitle}
              onChange={(e) => setQTitle(e.target.value)}
              placeholder="예: 전원 체육복 챙기기 주간 미션"
              className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#5C4C3A] mb-1">설명</label>
            <textarea
              rows={2}
              maxLength={160}
              value={qDesc}
              onChange={(e) => setQDesc(e.target.value)}
              className="w-full p-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">목표 수치</label>
              <input
                type="number"
                min={1}
                disabled={qKind === 'hidden'}
                value={qKind === 'hidden' ? 1 : qTarget}
                onChange={(e) => setQTarget(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white font-mono text-sm disabled:bg-[#FAF5E6]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">화폐 보상</label>
              <input
                type="number"
                min={0}
                value={qCurrency}
                onChange={(e) => setQCurrency(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">성 성장 pt</label>
              <input
                type="number"
                min={0}
                value={qCastle}
                onChange={(e) => setQCastle(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white font-mono text-sm"
              />
            </div>
          </div>
        </div>
      </BottomSheet>

      {/* Hidden Quest Award Sheet */}
      <BottomSheet
        open={awardTargetQuest !== null}
        onClose={() => setAwardTargetQuest(null)}
        title="히든 선행 깜짝 보상 지급"
        subtitle={awardTargetQuest?.title}
        footer={
          <button
            type="button"
            disabled={!awardCitizenId || busyId !== ''}
            onClick={handleAwardHidden}
            className="w-full min-h-[48px] rounded-2xl bg-[#E5A93B] border-b-[3px] border-[#BD821C] text-white text-sm font-bold flex items-center justify-center gap-1.5"
          >
            <Flame className="w-4 h-4" />
            <span>깜짝 보상 지급하기</span>
          </button>
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-[#6E5C49]">
            선행을 실천한 오리 주민을 선택하면 화폐 +{awardTargetQuest?.rewardCurrency} {kingdom.currencyName}과 성 성장 +{awardTargetQuest?.rewardCastlePoints}pt가 즉시 지급돼요.
          </p>
          <select
            value={awardCitizenId}
            onChange={(e) => setAwardCitizenId(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] text-sm bg-white"
          >
            {citizens.map((c) => (
              <option key={c.id} value={c.id}>
                {c.seatNo}번 {c.nickname}
              </option>
            ))}
          </select>
        </div>
      </BottomSheet>

      {/* Add Chronicle Sheet */}
      <BottomSheet
        open={chronicleOpen}
        onClose={() => setChronicleOpen(false)}
        title={`왕국 연대기 제${nextChapterNo}장 기록`}
        footer={
          <button
            type="button"
            disabled={busyId === 'create_chr' || !chrTitle.trim() || !chrSummary.trim()}
            onClick={handleCreateChronicle}
            className="w-full min-h-[48px] rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-sm font-bold"
          >
            연대기에 기록
          </button>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#5C4C3A] mb-1">장 제목</label>
            <input
              type="text"
              maxLength={60}
              value={chrTitle}
              onChange={(e) => setChrTitle(e.target.value)}
              placeholder="예: 체육대회의 전설"
              className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#5C4C3A] mb-1">이야기 내용</label>
            <textarea
              rows={3}
              maxLength={300}
              value={chrSummary}
              onChange={(e) => setChrSummary(e.target.value)}
              placeholder="우리 반이 함께 이뤄낸 순간을 이야기로 남겨 보세요."
              className="w-full p-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">날짜</label>
              <input
                type="date"
                value={chrDate}
                onChange={(e) => setChrDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">분류</label>
              <select
                value={chrTag}
                onChange={(e) => setChrTag(e.target.value as ChronicleTag)}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] text-sm bg-white"
              >
                {(Object.keys(CHRONICLE_TAG_LABELS) as ChronicleTag[]).map((t) => (
                  <option key={t} value={t}>
                    {CHRONICLE_TAG_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
