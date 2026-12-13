import { useState } from 'react';
import { Check, MessageSquarePlus, Plus, Scale, ScrollText, Sparkles, Trash2, X } from 'lucide-react';
import type { Citizen, Kingdom, LawArticle, Petition, ServiceRequest } from '../types/kingdom';
import {
  createLawArticle,
  createPetition,
  deleteLawArticle,
  issueRoyalPardon,
  replyToPetition,
  resolveServiceRequest,
  submitServiceRequest,
} from '../services/kingdomService';
import { BottomSheet } from './BottomSheet';

interface LawParliamentTabProps {
  kingdom: Kingdom;
  citizens: Citizen[];
  laws: LawArticle[];
  petitions: Petition[];
  serviceRequests: ServiceRequest[];
  nextChapterNo: number;
  isKingView: boolean;
  activeCitizen: Citizen | null;
  onNotify: (msg: string) => void;
}

const SERVICE_PRESETS = [
  { label: '칠판 깨끗이 닦기', offset: 15 },
  { label: '교실 쓰레기통 비우기', offset: 15 },
  { label: '아침 창문 환기 담당', offset: 10 },
  { label: '학급 문고 책 정리', offset: 20 },
];

export function LawParliamentTab({
  kingdom,
  citizens,
  laws,
  petitions,
  serviceRequests,
  nextChapterNo,
  isKingView,
  activeCitizen,
  onNotify,
}: LawParliamentTabProps) {
  const [subTab, setSubTab] = useState<'constitution' | 'service' | 'petitions'>('constitution');
  const [busy, setBusy] = useState(false);
  const pardonStorageKey = `ck_dismissed_pardon_${kingdom.id}`;
  const [dismissedPardonNote, setDismissedPardonNote] = useState<string>(() => {
    try {
      return window.localStorage.getItem(pardonStorageKey) || '';
    } catch {
      return '';
    }
  });

  const handleDismissPardon = () => {
    if (!kingdom.lastPardonNote) return;
    setDismissedPardonNote(kingdom.lastPardonNote);
    try {
      window.localStorage.setItem(pardonStorageKey, kingdom.lastPardonNote);
    } catch {
      // Ignore storage errors
    }
  };

  // Add Law Sheet
  const [lawOpen, setLawOpen] = useState(false);
  const [articleNo, setArticleNo] = useState(laws.length + 1);
  const [lawTitle, setLawTitle] = useState('');
  const [lawContent, setLawContent] = useState('');
  const [lawFine, setLawFine] = useState(15);
  const [lawService, setLawService] = useState('칠판 깨끗이 닦기 1회');

  // Royal Pardon Sheet
  const [pardonOpen, setPardonOpen] = useState(false);
  const [pardonNote, setPardonNote] = useState('시험 종료와 우리 반의 노력을 축하하며 모든 미납 과태료와 경고를 탕감해요!');

  // Service Request Sheet
  const [serviceOpen, setServiceOpen] = useState(false);
  const [srvCitizenId, setSrvCitizenId] = useState(activeCitizen?.id || citizens[0]?.id || '');
  const [srvTask, setSrvTask] = useState(SERVICE_PRESETS[0].label);
  const [srvOffset, setSrvOffset] = useState(SERVICE_PRESETS[0].offset);

  // Petition Sheet
  const [petitionOpen, setPetitionOpen] = useState(false);
  const [petTitle, setPetTitle] = useState('');
  const [petContent, setPetContent] = useState('');
  const [petAnon, setPetAnon] = useState(true);

  // Reply state per petition
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const finedCount = citizens.filter((c) => c.unpaidFines > 0 || c.warnings > 0).length;

  const handleAddLaw = async () => {
    if (!lawTitle.trim() || !lawContent.trim()) return;
    setBusy(true);
    try {
      await createLawArticle(kingdom.id, {
        articleNo,
        title: lawTitle,
        content: lawContent,
        fineAmount: lawFine,
        serviceOption: lawService,
      });
      setLawTitle('');
      setLawContent('');
      setLawOpen(false);
      onNotify(`헌법 제${articleNo}조가 공포되었어요!`);
    } finally {
      setBusy(false);
    }
  };

  const handlePardon = async () => {
    setBusy(true);
    try {
      await issueRoyalPardon(kingdom, citizens, pardonNote, nextChapterNo);
      setDismissedPardonNote('');
      try {
        window.localStorage.removeItem(pardonStorageKey);
      } catch {
        // Ignore storage errors
      }
      setPardonOpen(false);
      onNotify('국왕의 대사면령이 선포되어 밀린 과태료와 경고가 모두 탕감되었어요!');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitService = async () => {
    const target = isKingView
      ? citizens.find((c) => c.id === srvCitizenId) ?? citizens[0]
      : activeCitizen;
    if (!target || !srvTask.trim()) {
      onNotify('봉사를 신청할 주민을 선택해 주세요.');
      return;
    }
    setBusy(true);
    try {
      await submitServiceRequest(kingdom.id, target, srvTask, srvOffset);
      setServiceOpen(false);
      onNotify(`${target.nickname}님의 면죄부 봉사 신청이 접수되었어요.`);
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePetition = async () => {
    if (!petTitle.trim() || !petContent.trim()) return;
    setBusy(true);
    try {
      await createPetition(kingdom.id, {
        title: petTitle,
        content: petContent,
        isAnonymous: petAnon,
        authorLabel: activeCitizen?.nickname || (isKingView ? '국왕' : '오리 주민'),
      });
      setPetTitle('');
      setPetContent('');
      setPetitionOpen(false);
      onNotify('청원 게시판에 건의가 등록되었어요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-royal text-[#4A3B2C]">왕국 헌법 및 의회</h2>
          <p className="text-xs text-[#7D6B55] mt-0.5">
            학급 회의로 제정한 규칙, 면죄부 봉사 대체, 국왕의 대사면령, 청원 게시판
          </p>
        </div>

        {isKingView && (
          <button
            type="button"
            onClick={() => setPardonOpen(true)}
            className="min-h-[44px] px-4 rounded-2xl bg-[#E5A93B] border-b-[3px] border-[#BD821C] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#D6972A] transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            <span>국왕의 대사면령 ({finedCount}명 대상)</span>
          </button>
        )}
      </div>

      {/* Recent Royal Pardon Notice (Dismissible in Student View) */}
      {kingdom.lastPardonNote && (isKingView || dismissedPardonNote !== kingdom.lastPardonNote) && (
        <div className="bg-[#FFF8E3] border-2 border-[#EED9A1] rounded-3xl p-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <Sparkles className="w-5 h-5 text-[#D6972A] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-royal text-[#8A5A08]">최근 국왕의 대사면령</p>
              <p className="text-xs text-[#6E5322] mt-0.5 leading-relaxed">{kingdom.lastPardonNote}</p>
            </div>
          </div>
          {!isKingView && (
            <button
              type="button"
              onClick={handleDismissPardon}
              aria-label="최근 국왕의 대사면령 닫기"
              className="min-w-[34px] min-h-[34px] -mt-1 -mr-1 rounded-xl text-[#9A7426] hover:text-[#6B4E16] hover:bg-[#FCEEC5] flex items-center justify-center shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="grid grid-cols-3 gap-1 p-1 bg-[#EAE2C9] rounded-2xl flex-1 sm:flex-none">
          {[
            { id: 'constitution', label: `왕국 헌법 (${laws.length})` },
            { id: 'service', label: `면죄부 봉사 (${serviceRequests.filter((r) => r.status === 'pending').length})` },
            { id: 'petitions', label: `청원 (${petitions.filter((p) => p.status === 'open').length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as 'constitution' | 'service' | 'petitions')}
              className={`min-h-[42px] px-3 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                subTab === t.id ? 'bg-[#FFFDF6] text-[#328560] shadow-xs' : 'text-[#7D6B55]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {isKingView && subTab === 'constitution' && (
          <button
            type="button"
            onClick={() => {
              setArticleNo(laws.length + 1);
              setLawOpen(true);
            }}
            className="min-h-[44px] px-4 rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>헌법 조항 추가</span>
          </button>
        )}
        {subTab === 'service' && (
          <button
            type="button"
            onClick={() => {
              setSrvCitizenId(activeCitizen?.id || citizens[0]?.id || '');
              setServiceOpen(true);
            }}
            className="min-h-[44px] px-4 rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
          >
            <Scale className="w-4 h-4" />
            <span>봉사 대체 신청</span>
          </button>
        )}
        {subTab === 'petitions' && (
          <button
            type="button"
            onClick={() => setPetitionOpen(true)}
            className="min-h-[44px] px-4 rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
          >
            <MessageSquarePlus className="w-4 h-4" />
            <span>청원 작성</span>
          </button>
        )}
      </div>

      {/* Constitution Articles */}
      {subTab === 'constitution' && (
        <div className="space-y-3">
          {laws.length === 0 ? (
            <div className="storybook-card rounded-[28px] py-12 text-center text-sm text-[#7D6B55]">
              아직 제정된 헌법 조항이 없어요. 첫 학급 회의 규칙을 추가해 보세요.
            </div>
          ) : (
            laws.map((law) => (
              <article
                key={law.id}
                className="storybook-card rounded-[28px] p-5 flex items-start justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-[#7D6B55] mb-1">
                    <ScrollText className="w-3.5 h-3.5 text-[#46A87C]" />
                    <span className="font-mono font-bold text-[#328560]">제{law.articleNo}조</span>
                    <span>·</span>
                    <span className="font-bold">과태료 {law.fineAmount} {kingdom.currencyName}</span>
                  </div>
                  <h3 className="text-lg font-royal text-[#4A3B2C]">{law.title}</h3>
                  <p className="text-sm text-[#5C4C3A] mt-1.5 leading-relaxed">{law.content}</p>
                  {law.serviceOption && (
                    <p className="text-xs font-bold text-[#328560] mt-2.5">
                      면죄부 봉사 대체 · {law.serviceOption}
                    </p>
                  )}
                </div>

                {isKingView && (
                  <button
                    type="button"
                    aria-label={`제${law.articleNo}조 삭제`}
                    onClick={async () => {
                      await deleteLawArticle(kingdom.id, law.id);
                      onNotify(`제${law.articleNo}조가 삭제되었어요.`);
                    }}
                    className="p-2 text-[#9A8A74] hover:text-[#C24C57] hover:bg-[#FFF2F2] rounded-xl shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </article>
            ))
          )}
        </div>
      )}

      {/* Community Service (Indulgence) */}
      {subTab === 'service' && (
        <section className="storybook-card rounded-[28px] overflow-hidden">
          {serviceRequests.length === 0 ? (
            <div className="py-12 px-4 text-center text-sm text-[#7D6B55]">
              접수된 면죄부 봉사 신청이 없어요. 과태료 대신 칠판 닦기 등 봉사로 감면받을 수 있어요.
            </div>
          ) : (
            <ul className="divide-y divide-[#F0E8D4]">
              {serviceRequests.map((req) => {
                const target = citizens.find((c) => c.id === req.citizenId);
                return (
                  <li key={req.id} className="px-5 py-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#4A3B2C] truncate">{req.taskLabel}</p>
                      <p className="text-xs text-[#7D6B55] mt-0.5">
                        {req.citizenNickname} · 감면 {req.fineOffset} {kingdom.currencyName} ·{' '}
                        {req.status === 'pending' ? '승인 대기' : req.status === 'approved' ? '승인 완료' : '반려됨'}
                      </p>
                    </div>

                    {isKingView && req.status === 'pending' ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await resolveServiceRequest(
                                kingdom.id,
                                req.id,
                                'approved',
                                target,
                                req.fineOffset,
                                req.taskLabel
                              );
                              onNotify(`${req.citizenNickname}님의 봉사 대체 승인 완료!`);
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="min-h-[40px] px-3 rounded-xl bg-[#46A87C] border-b-2 border-[#2E7D58] text-white text-xs font-bold flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>승인</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await resolveServiceRequest(
                                kingdom.id,
                                req.id,
                                'rejected',
                                target,
                                req.fineOffset,
                                req.taskLabel
                              );
                              onNotify('봉사 신청이 반려되었어요.');
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="min-h-[40px] px-2.5 rounded-xl border-2 border-[#E5D9B8] text-[#7D6B55] text-xs font-bold flex items-center"
                          aria-label="반려"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs font-bold text-[#9A8A74] shrink-0">
                        {req.status === 'approved' ? '감면 완료' : req.status === 'rejected' ? '반려' : '검토 중'}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* Petition Board */}
      {subTab === 'petitions' && (
        <div className="space-y-3">
          {petitions.length === 0 ? (
            <div className="storybook-card rounded-[28px] py-12 text-center text-sm text-[#7D6B55]">
              등록된 청원이 없어요. 불편 사항이나 학급 건의를 익명 또는 닉네임으로 올려 보세요.
            </div>
          ) : (
            petitions.map((pet) => (
              <article key={pet.id} className="storybook-card rounded-[28px] p-5 space-y-3">
                <div>
                  <p className="text-xs font-bold text-[#7D6B55]">
                    {pet.authorLabel} · {pet.status === 'answered' ? '국왕 답변 완료' : '검토 중'}
                  </p>
                  <h3 className="text-lg font-royal text-[#4A3B2C] mt-0.5">{pet.title}</h3>
                  <p className="text-sm text-[#5C4C3A] mt-1.5 leading-relaxed">{pet.content}</p>
                </div>

                {pet.kingReply && (
                  <div className="p-3.5 rounded-2xl bg-[#EEF9F1] border border-[#CBEAD6] text-xs text-[#286C4D] leading-relaxed">
                    <span className="font-bold text-[#328560] block mb-1">{kingdom.kingTitle} 답변</span>
                    {pet.kingReply}
                  </div>
                )}

                {isKingView && pet.status === 'open' && (
                  <div className="flex items-center gap-2 pt-2 border-t-2 border-dashed border-[#EADFC2]">
                    <input
                      type="text"
                      maxLength={300}
                      value={replyDrafts[pet.id] ?? ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [pet.id]: e.target.value }))
                      }
                      placeholder="국왕 공식 답변을 입력하세요..."
                      className="flex-1 min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-xs"
                    />
                    <button
                      type="button"
                      disabled={busy || !(replyDrafts[pet.id] ?? '').trim()}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await replyToPetition(kingdom.id, pet.id, replyDrafts[pet.id]);
                          onNotify('청원 답변이 등록되었어요.');
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="min-h-[44px] px-4 rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-xs font-bold whitespace-nowrap disabled:opacity-50"
                    >
                      답변 등록
                    </button>
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      )}

      {/* Add Law Sheet */}
      <BottomSheet
        open={lawOpen}
        onClose={() => setLawOpen(false)}
        title="왕국 헌법 조항 추가"
        footer={
          <button
            type="button"
            disabled={busy || !lawTitle.trim() || !lawContent.trim()}
            onClick={handleAddLaw}
            className="w-full min-h-[48px] rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-sm font-bold"
          >
            헌법 조항 공포
          </button>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">조항 번호</label>
              <input
                type="number"
                min={1}
                max={99}
                value={articleNo}
                onChange={(e) => setArticleNo(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white font-mono text-sm"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">조항 제목</label>
              <input
                type="text"
                maxLength={50}
                value={lawTitle}
                onChange={(e) => setLawTitle(e.target.value)}
                placeholder="예: 수업 시간 경청의 의무"
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#5C4C3A] mb-1">규칙 내용</label>
            <textarea
              rows={3}
              maxLength={240}
              value={lawContent}
              onChange={(e) => setLawContent(e.target.value)}
              placeholder="우리 반 주민 모두가 지킬 약속을 적어 주세요."
              className="w-full p-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">과태료</label>
              <input
                type="number"
                min={0}
                value={lawFine}
                onChange={(e) => setLawFine(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white font-mono text-sm"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">면죄부 봉사 대체</label>
              <input
                type="text"
                maxLength={80}
                value={lawService}
                onChange={(e) => setLawService(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
              />
            </div>
          </div>
        </div>
      </BottomSheet>

      {/* Royal Pardon Sheet */}
      <BottomSheet
        open={pardonOpen}
        onClose={() => setPardonOpen(false)}
        title="국왕의 대사면령 선포"
        subtitle="모든 주민의 밀린 과태료와 경고를 0으로 탕감하고 연대기에 기록해요."
        footer={
          <button
            type="button"
            disabled={busy}
            onClick={handlePardon}
            className="w-full min-h-[48px] rounded-2xl bg-[#E5A93B] border-b-[3px] border-[#BD821C] text-white text-sm font-bold hover:bg-[#D6972A]"
          >
            {busy ? '선포 중...' : '대사면령 선포하기'}
          </button>
        }
      >
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#FFF8E3] border border-[#EED9A1] text-xs text-[#7D5308] leading-relaxed">
            현재 미납 과태료 또는 경고가 있는 주민 <strong>{finedCount}명</strong>의 기록이 즉시 초기화돼요. 시험 종료일, 스승의 날, 체육대회 우승 등 뜻깊은 날에 사용해 보세요.
          </div>
          <div>
            <label className="block text-xs font-bold text-[#5C4C3A] mb-1">대사면령 선포문</label>
            <textarea
              rows={3}
              maxLength={120}
              value={pardonNote}
              onChange={(e) => setPardonNote(e.target.value)}
              className="w-full p-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
            />
          </div>
        </div>
      </BottomSheet>

      {/* Service Request Sheet */}
      <BottomSheet
        open={serviceOpen}
        onClose={() => setServiceOpen(false)}
        title="면죄부 봉사 대체 신청"
        subtitle="과태료 대신 왕국 봉사 활동으로 책임을 다해요."
        footer={
          <button
            type="button"
            disabled={busy || !srvTask.trim()}
            onClick={handleSubmitService}
            className="w-full min-h-[48px] rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-sm font-bold"
          >
            봉사 신청 제출
          </button>
        }
      >
        <div className="space-y-4">
          {isKingView && citizens.length > 0 && (
            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">신청 주민</label>
              <select
                value={srvCitizenId}
                onChange={(e) => setSrvCitizenId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] text-sm bg-white"
              >
                {citizens.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nickname} (미납 {c.unpaidFines})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <span className="block text-xs font-bold text-[#5C4C3A] mb-2">봉사 항목 선택</span>
            <div className="grid grid-cols-2 gap-2">
              {SERVICE_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setSrvTask(p.label);
                    setSrvOffset(p.offset);
                  }}
                  className={`min-h-[44px] px-3 py-2 rounded-2xl text-xs font-bold border-2 text-left ${
                    srvTask === p.label
                      ? 'bg-[#46A87C] text-white border-[#46A87C]'
                      : 'bg-white text-[#5C4C3A] border-[#ECE2C8]'
                  }`}
                >
                  {p.label} (-{p.offset})
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">봉사 내용</label>
              <input
                type="text"
                maxLength={60}
                value={srvTask}
                onChange={(e) => setSrvTask(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">감면액</label>
              <input
                type="number"
                min={0}
                value={srvOffset}
                onChange={(e) => setSrvOffset(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white font-mono text-sm"
              />
            </div>
          </div>
        </div>
      </BottomSheet>

      {/* Petition Sheet */}
      <BottomSheet
        open={petitionOpen}
        onClose={() => setPetitionOpen(false)}
        title="왕국 청원 게시판 작성"
        footer={
          <button
            type="button"
            disabled={busy || !petTitle.trim() || !petContent.trim()}
            onClick={handleCreatePetition}
            className="w-full min-h-[48px] rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-sm font-bold"
          >
            청원 올리기
          </button>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#5C4C3A] mb-1">건의 제목</label>
            <input
              type="text"
              maxLength={60}
              value={petTitle}
              onChange={(e) => setPetTitle(e.target.value)}
              placeholder="예: 점심시간 신청곡 투표 방식 개선 건의"
              className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#5C4C3A] mb-1">상세 내용</label>
            <textarea
              rows={4}
              maxLength={400}
              value={petContent}
              onChange={(e) => setPetContent(e.target.value)}
              placeholder="우리 반이 더 좋아질 수 있는 아이디어나 불편 사항을 적어 주세요."
              className="w-full p-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
            />
          </div>
          <label className="flex items-center gap-2.5 p-3 rounded-2xl bg-[#EEF9F1] border border-[#CBEAD6] cursor-pointer">
            <input
              type="checkbox"
              checked={petAnon}
              onChange={(e) => setPetAnon(e.target.checked)}
              className="w-4 h-4 accent-[#46A87C]"
            />
            <span className="text-xs font-bold text-[#286C4D]">익명 오리 주민으로 올리기</span>
          </label>
        </div>
      </BottomSheet>
    </div>
  );
}
