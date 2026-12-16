import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  type AuctionItem,
  type AvatarProfile,
  type ChronicleEntry,
  type ChronicleTag,
  type Citizen,
  type FlagEmblem,
  type FlagPattern,
  type Kingdom,
  type LedgerKind,
  type MinistryCode,
  type QuestKind,
  type ShopCategory,
  type ShopItem,
  type StudentDailyQuest,
  clampString,
  generateInviteCode,
  generateSafeId,
  getNobleRank,
} from '../types/kingdom';
import { verifyTeacherPin } from '../utils/teacherPin';

export interface CreateKingdomInput {
  name: string;
  motto: string;
  currencyName: string;
  flagPrimary: string;
  flagSecondary: string;
  flagPattern: FlagPattern;
  flagEmblem: FlagEmblem;
  seedStarterData: boolean;
  teacherPin: string;
}

export async function findUserKingdom(uid: string): Promise<{ kingdom: Kingdom; role: 'king' | 'citizen'; citizenId: string } | null> {
  // 1. Check owned kingdoms first
  try {
    const ownedQ = query(collection(db, 'kingdoms'), where('ownerId', '==', uid), limit(1));
    const snap = await getDocs(ownedQ);
    if (!snap.empty) {
      const d = snap.docs[0];
      return {
        kingdom: { id: d.id, ...(d.data() as Omit<Kingdom, 'id'>) },
        role: 'king',
        citizenId: '',
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'kingdoms');
  }

  // 2. Check cached joined kingdom from localStorage
  const savedKingdomId = localStorage.getItem(`ck_joined_kingdom_${uid}`);
  if (savedKingdomId) {
    try {
      const memberSnap = await getDoc(doc(db, 'kingdoms', savedKingdomId, 'members', uid));
      if (memberSnap.exists()) {
        const kSnap = await getDoc(doc(db, 'kingdoms', savedKingdomId));
        if (kSnap.exists()) {
          const mData = memberSnap.data() as { role: 'king' | 'citizen'; citizenId: string };
          return {
            kingdom: { id: kSnap.id, ...(kSnap.data() as Omit<Kingdom, 'id'>) },
            role: mData.role,
            citizenId: mData.citizenId || '',
          };
        }
      }
    } catch {
      localStorage.removeItem(`ck_joined_kingdom_${uid}`);
    }
  }

  return null;
}

export async function createKingdom(input: CreateKingdomInput): Promise<Kingdom> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('로그인이 필요합니다.');

  const pinVerified = await verifyTeacherPin(input.teacherPin);
  if (!pinVerified) {
    throw new Error('교사 비밀번호가 올바르지 않아 왕국을 건국할 수 없습니다.');
  }

  const kingdomId = generateSafeId('kdm');
  const inviteCode = generateInviteCode();
  const safeName = clampString(input.name || '해오름 학급왕국', 40);
  const safeMotto = clampString(input.motto || '함께 짓고 함께 빛나는 우리 반', 80);
  const safeCurrency = clampString(input.currencyName || '크라운', 16);

  const kingdomPayload = {
    ownerId: uid,
    name: safeName,
    motto: safeMotto,
    kingTitle: '헌법 수호자 · 국왕',
    currencyName: safeCurrency,
    inviteCode,
    flagPrimary: input.flagPrimary,
    flagSecondary: input.flagSecondary,
    flagPattern: input.flagPattern,
    flagEmblem: input.flagEmblem,
    treasuryFund: input.seedStarterData ? 180 : 0,
    castlePoints: input.seedStarterData ? 135 : 0,
    castleGoalPoints: 500,
    castleGoalLabel: '학급 독서·칭찬 협동 성장',
    seatTaxAmount: 30,
    lastPardonNote: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'kingdoms', kingdomId), kingdomPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `kingdoms/${kingdomId}`);
  }

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'kingdomInvites', inviteCode), {
      kingdomId,
      ownerId: uid,
      kingdomName: safeName,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'kingdoms', kingdomId, 'members', uid), {
      uid,
      kingdomId,
      role: 'king',
      citizenId: '',
      createdAt: serverTimestamp(),
    });

    if (input.seedStarterData) {
      const starterCitizens: Array<{
        nickname: string;
        seatNo: number;
        ministry: MinistryCode;
        roleDetail: string;
        balance: number;
        lifetimeEarned: number;
        unpaidFines: number;
        badges: string[];
      }> = [
        { nickname: '푸른여우', seatNo: 1, ministry: 'prime_minister', roleDetail: '학급 의회 주재 및 안건 총괄', balance: 240, lifetimeEarned: 560, unpaidFines: 0, badges: ['평화의 기사', '독서왕'] },
        { nickname: '별빛고래', seatNo: 2, ministry: 'vice_minister', roleDetail: '의회 보좌 및 부서 협력 조정', balance: 195, lifetimeEarned: 410, unpaidFines: 0, badges: ['배려의 빛'] },
        { nickname: '황금부엉이', seatNo: 3, ministry: 'finance', roleDetail: '화폐 지급 및 세금 장부 관리', balance: 280, lifetimeEarned: 620, unpaidFines: 0, badges: ['시간 수호자'] },
        { nickname: '솔바람다람쥐', seatNo: 4, ministry: 'environment', roleDetail: '청소 구역 점검 및 교실 환기', balance: 150, lifetimeEarned: 290, unpaidFines: 10, badges: ['정리의 달인', '환경 지킴이'] },
        { nickname: '종이비행기', seatNo: 5, ministry: 'pr', roleDetail: '알림장·시간표·칠판 정리', balance: 135, lifetimeEarned: 230, unpaidFines: 0, badges: ['질문 탐험가'] },
        { nickname: '따뜻한코알라', seatNo: 6, ministry: 'welfare', roleDetail: '생일자 축하 및 학급 비품 관리', balance: 170, lifetimeEarned: 340, unpaidFines: 20, badges: ['칭찬 전도사'] },
      ];

      starterCitizens.forEach((c, idx) => {
        const cid = `cit_init_${idx + 1}`;
        batch.set(doc(db, 'kingdoms', kingdomId, 'citizens', cid), {
          nickname: c.nickname,
          seatNo: c.seatNo,
          ministry: c.ministry,
          roleDetail: c.roleDetail,
          balance: c.balance,
          lifetimeEarned: c.lifetimeEarned,
          unpaidFines: c.unpaidFines,
          warnings: 0,
          badges: c.badges,
          linkedUid: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      const starterShop: Array<{ title: string; description: string; price: number; stock: number; category: ShopCategory }> = [
        { title: '자리 우선 선택권', description: '다음 자리 배치 때 원하는 구역을 먼저 선택합니다.', price: 120, stock: 5, category: 'privilege' },
        { title: '청소 1회 면제권', description: '당번 청소 1회를 면제받고 자유롭게 휴식합니다.', price: 80, stock: 8, category: 'homework' },
        { title: '과제 제출 1일 연장권', description: '수행·일반 과제를 하루 연장해 제출할 수 있습니다.', price: 90, stock: 6, category: 'homework' },
        { title: '점심 신청곡 틀기권', description: '점심시간 교실 스피커로 신청곡 1곡을 재생합니다.', price: 45, stock: 12, category: 'music' },
        { title: '왕국 간식 교환권', description: '공동 기금으로 준비된 소소한 간식 1개와 교환합니다.', price: 60, stock: 15, category: 'snack' },
      ];
      starterShop.forEach((item, idx) => {
        batch.set(doc(db, 'kingdoms', kingdomId, 'shopItems', `shop_init_${idx + 1}`), {
          ...item,
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      batch.set(doc(db, 'kingdoms', kingdomId, 'auctions', 'auc_init_1'), {
        title: '시험 끝난 날 보드게임 선택권',
        description: '시험 종료 후 자유시간에 우리 반이 함께할 보드게임을 직접 고릅니다.',
        startPrice: 100,
        currentBid: 120,
        highestBidderId: 'cit_init_3',
        highestBidderNickname: '황금부엉이',
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const starterLaws = [
        { articleNo: 1, title: '시간 약속과 출결의 의무', content: '아침 조회 종이 울리기 전에 자리에 착석하여 하루를 준비합니다.', fineAmount: 15, serviceOption: '아침 교실 창문 환기 1회' },
        { articleNo: 2, title: '바른 언어와 상호 존중', content: '욕설이나 비방 대신 서로를 존중하는 고운 말을 사용합니다.', fineAmount: 20, serviceOption: '친구 3명에게 진심 칭찬 전하기' },
        { articleNo: 3, title: '깨끗한 영토 유지', content: '맡은 청소 구역과 개인 자리 주변 쓰레기를 스스로 정리합니다.', fineAmount: 15, serviceOption: '칠판 깨끗이 닦기 또는 쓰레기통 비우기' },
      ];
      starterLaws.forEach((law, idx) => {
        batch.set(doc(db, 'kingdoms', kingdomId, 'laws', `law_init_${idx + 1}`), {
          ...law,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      const starterQuests: Array<{
        kind: QuestKind;
        title: string;
        description: string;
        targetCount: number;
        currentCount: number;
        rewardCurrency: number;
        rewardCastlePoints: number;
        isHidden: boolean;
      }> = [
        {
          kind: 'expedition',
          title: '수학 단원평가 드래곤 토벌',
          description: '학급 평균 85점 이상 달성 시 에메랄드 드래곤 토벌 성공!',
          targetCount: 85,
          currentCount: 72,
          rewardCurrency: 50,
          rewardCastlePoints: 60,
          isHidden: false,
        },
        {
          kind: 'coop',
          title: '이번 주 지각생 0명 달성하기',
          description: '월요일부터 금요일까지 전원 정시 등교에 성공하면 전원 보너스!',
          targetCount: 5,
          currentCount: 4,
          rewardCurrency: 30,
          rewardCastlePoints: 35,
          isHidden: false,
        },
        {
          kind: 'daily',
          title: '오늘 친구 3명에게 칭찬하기',
          description: '따뜻한 말 한마디로 왕국의 평화를 지킵니다.',
          targetCount: 3,
          currentCount: 2,
          rewardCurrency: 15,
          rewardCastlePoints: 10,
          isHidden: false,
        },
        {
          kind: 'hidden',
          title: '[비밀] 교실 바닥 쓰레기 스스로 줍기',
          description: '아무도 보지 않을 때 교실 환경을 챙긴 시민에게 깜짝 보상을 지급합니다.',
          targetCount: 1,
          currentCount: 0,
          rewardCurrency: 40,
          rewardCastlePoints: 20,
          isHidden: true,
        },
      ];
      starterQuests.forEach((q, idx) => {
        batch.set(doc(db, 'kingdoms', kingdomId, 'quests', `qst_init_${idx + 1}`), {
          ...q,
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      const today = new Date().toISOString().slice(0, 10);
      batch.set(doc(db, 'kingdoms', kingdomId, 'chronicles', 'chr_init_1'), {
        chapterNo: 1,
        title: `제1장: ${safeName}의 건국`,
        summary: '학급 회의를 통해 왕국의 이름과 국기, 첫 헌법을 제정하고 개척 오두막을 세웠습니다.',
        eventDate: today,
        tag: 'founding',
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'kingdoms', kingdomId, 'chronicles', 'chr_init_2'), {
        chapterNo: 2,
        title: '제2장: 평화의 마을 승격',
        summary: '모두가 힘을 합쳐 100 성장 포인트를 돌파해 개척 오두막에서 평화의 마을로 발전했습니다.',
        eventDate: today,
        tag: 'milestone',
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `kingdoms/${kingdomId}`);
  }

  localStorage.setItem(`ck_joined_kingdom_${uid}`, kingdomId);
  return {
    id: kingdomId,
    ownerId: uid,
    name: safeName,
    motto: safeMotto,
    kingTitle: '헌법 수호자 · 국왕',
    currencyName: safeCurrency,
    inviteCode,
    flagPrimary: input.flagPrimary,
    flagSecondary: input.flagSecondary,
    flagPattern: input.flagPattern,
    flagEmblem: input.flagEmblem,
    treasuryFund: input.seedStarterData ? 180 : 0,
    castlePoints: input.seedStarterData ? 135 : 0,
    castleGoalPoints: 500,
    castleGoalLabel: '학급 독서·칭찬 협동 성장',
    seatTaxAmount: 30,
    lastPardonNote: '',
  };
}

export async function joinKingdomByCode(rawCode: string): Promise<Kingdom> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('로그인이 필요합니다.');
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 6 || code.length > 12) {
    throw new Error('초대 코드는 영문 대문자·숫자 6자리입니다.');
  }

  let inviteData: { kingdomId: string; ownerId: string; kingdomName: string } | null = null;
  try {
    const snap = await getDoc(doc(db, 'kingdomInvites', code));
    if (!snap.exists()) {
      throw new Error('존재하지 않는 초대 코드입니다. 선생님께 코드를 확인해 주세요.');
    }
    inviteData = snap.data() as { kingdomId: string; ownerId: string; kingdomName: string };
  } catch (error) {
    if (error instanceof Error && error.message.includes('존재하지 않는')) throw error;
    handleFirestoreError(error, OperationType.GET, `kingdomInvites/${code}`);
  }

  const kingdomId = inviteData!.kingdomId;
  try {
    const memberRef = doc(db, 'kingdoms', kingdomId, 'members', uid);
    const existingMember = await getDoc(memberRef);
    if (!existingMember.exists()) {
      await setDoc(memberRef, {
        uid,
        kingdomId,
        role: 'citizen',
        citizenId: '',
        createdAt: serverTimestamp(),
      });
    }
    const kSnap = await getDoc(doc(db, 'kingdoms', kingdomId));
    if (!kSnap.exists()) throw new Error('왕국 정보를 찾을 수 없습니다.');
    localStorage.setItem(`ck_joined_kingdom_${uid}`, kingdomId);
    return { id: kSnap.id, ...(kSnap.data() as Omit<Kingdom, 'id'>) };
  } catch (error) {
    if (error instanceof Error && error.message.includes('찾을 수 없습니다')) throw error;
    handleFirestoreError(error, OperationType.WRITE, `kingdoms/${kingdomId}/members/${uid}`);
  }
}

export async function linkMemberToCitizen(kingdomId: string, citizenId: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'kingdoms', kingdomId, 'members', uid), { citizenId });
    batch.update(doc(db, 'kingdoms', kingdomId, 'citizens', citizenId), {
      linkedUid: uid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `kingdoms/${kingdomId}/citizens/${citizenId}`);
  }
}

export async function unlinkCitizenAccount(
  kingdomId: string,
  citizenId: string,
  linkedUid: string
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'kingdoms', kingdomId, 'citizens', citizenId), {
      linkedUid: '',
      updatedAt: serverTimestamp(),
    });
    if (linkedUid) {
      batch.update(doc(db, 'kingdoms', kingdomId, 'members', linkedUid), {
        citizenId: '',
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `kingdoms/${kingdomId}/citizens/${citizenId}`);
  }
}

export async function updateKingdomSettings(
  kingdomId: string,
  updates: Partial<
    Pick<
      Kingdom,
      | 'name'
      | 'motto'
      | 'kingTitle'
      | 'currencyName'
      | 'flagPrimary'
      | 'flagSecondary'
      | 'flagPattern'
      | 'flagEmblem'
      | 'castleGoalLabel'
      | 'castleGoalPoints'
      | 'seatTaxAmount'
    >
  >
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.name !== undefined) payload.name = clampString(updates.name, 40) || '학급왕국';
  if (updates.motto !== undefined) payload.motto = clampString(updates.motto, 80);
  if (updates.kingTitle !== undefined) payload.kingTitle = clampString(updates.kingTitle, 30) || '국왕';
  if (updates.currencyName !== undefined) payload.currencyName = clampString(updates.currencyName, 16) || '크라운';
  if (updates.flagPrimary !== undefined) payload.flagPrimary = updates.flagPrimary;
  if (updates.flagSecondary !== undefined) payload.flagSecondary = updates.flagSecondary;
  if (updates.flagPattern !== undefined) payload.flagPattern = updates.flagPattern;
  if (updates.flagEmblem !== undefined) payload.flagEmblem = updates.flagEmblem;
  if (updates.castleGoalLabel !== undefined) payload.castleGoalLabel = clampString(updates.castleGoalLabel, 60) || '공동 목표';
  if (updates.castleGoalPoints !== undefined) payload.castleGoalPoints = Math.max(1, Math.min(100000, Math.round(updates.castleGoalPoints)));
  if (updates.seatTaxAmount !== undefined) payload.seatTaxAmount = Math.max(0, Math.min(10000, Math.round(updates.seatTaxAmount)));

  try {
    await updateDoc(doc(db, 'kingdoms', kingdomId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `kingdoms/${kingdomId}`);
  }
}

export async function addCastlePoints(kingdomId: string, currentPoints: number, delta: number): Promise<void> {
  const nextPoints = Math.max(0, Math.min(100000, Math.round(currentPoints + delta)));
  try {
    await updateDoc(doc(db, 'kingdoms', kingdomId), {
      castlePoints: nextPoints,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `kingdoms/${kingdomId}`);
  }
}

export async function addCitizen(
  kingdomId: string,
  input: { nickname: string; seatNo: number; ministry: MinistryCode; roleDetail: string; initialBalance?: number }
): Promise<void> {
  const id = generateSafeId('cit');
  const balance = Math.max(0, Math.min(100000, Math.round(input.initialBalance ?? 50)));
  try {
    await setDoc(doc(db, 'kingdoms', kingdomId, 'citizens', id), {
      nickname: clampString(input.nickname, 24),
      seatNo: Math.max(1, Math.min(60, Math.round(input.seatNo))),
      ministry: input.ministry,
      roleDetail: clampString(input.roleDetail, 50),
      balance,
      lifetimeEarned: balance,
      unpaidFines: 0,
      warnings: 0,
      badges: [],
      linkedUid: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `kingdoms/${kingdomId}/citizens/${id}`);
  }
}

export async function updateCitizenProfile(
  kingdomId: string,
  citizenId: string,
  updates: Partial<Pick<Citizen, 'nickname' | 'seatNo' | 'ministry' | 'roleDetail' | 'badges' | 'warnings'>>
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.nickname !== undefined) payload.nickname = clampString(updates.nickname, 24);
  if (updates.seatNo !== undefined) payload.seatNo = Math.max(1, Math.min(60, Math.round(updates.seatNo)));
  if (updates.ministry !== undefined) payload.ministry = updates.ministry;
  if (updates.roleDetail !== undefined) payload.roleDetail = clampString(updates.roleDetail, 50);
  if (updates.badges !== undefined) payload.badges = updates.badges.slice(0, 12).map((b) => clampString(b, 24)).filter(Boolean);
  if (updates.warnings !== undefined) payload.warnings = Math.max(0, Math.min(100, Math.round(updates.warnings)));

  try {
    await updateDoc(doc(db, 'kingdoms', kingdomId, 'citizens', citizenId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `kingdoms/${kingdomId}/citizens/${citizenId}`);
  }
}

export async function deleteCitizen(kingdomId: string, citizenId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'kingdoms', kingdomId, 'citizens', citizenId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `kingdoms/${kingdomId}/citizens/${citizenId}`);
  }
}

/**
 * 30-second ultra-fast bulk currency grant/deduction (batch atomic write).
 */
export async function bulkAdjustCurrency(
  kingdom: Kingdom,
  citizens: Citizen[],
  amount: number,
  kind: LedgerKind,
  reason: string,
  castleBonus = 0,
  addWarning = false
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || citizens.length === 0) return;

  const safeAmount = Math.max(-100000, Math.min(100000, Math.round(amount)));
  const safeReason = clampString(reason || '왕국 화폐 정산', 100);
  const batch = writeBatch(db);
  let taxCollected = 0;

  for (const citizen of citizens) {
    let nextBalance = citizen.balance;
    let nextFines = citizen.unpaidFines;
    if (safeAmount >= 0) {
      nextBalance = Math.min(1000000, citizen.balance + safeAmount);
    } else {
      const absAmount = Math.abs(safeAmount);
      const deductible = Math.min(Math.max(0, citizen.balance), absAmount);
      const shortfall = absAmount - deductible;
      nextBalance = Math.max(-100000, citizen.balance - deductible);
      if (kind === 'fine' && shortfall > 0) {
        nextFines = Math.min(100000, citizen.unpaidFines + shortfall);
      }
      if (kind === 'tax') {
        taxCollected += deductible;
        if (shortfall > 0) {
          nextFines = Math.min(100000, citizen.unpaidFines + shortfall);
        }
      }
    }
    // 누적 화폐는 오직 + 지급 내역만 합산
    const nextEarned =
      safeAmount > 0 ? Math.min(1000000, citizen.lifetimeEarned + safeAmount) : citizen.lifetimeEarned;
    const nextWarnings = addWarning ? Math.min(100, citizen.warnings + 1) : citizen.warnings;

    batch.update(doc(db, 'kingdoms', kingdom.id, 'citizens', citizen.id), {
      balance: nextBalance,
      lifetimeEarned: nextEarned,
      unpaidFines: nextFines,
      warnings: nextWarnings,
      updatedAt: serverTimestamp(),
    });

    const entryId = generateSafeId('ldg');
    batch.set(doc(db, 'kingdoms', kingdom.id, 'ledger', entryId), {
      citizenId: citizen.id,
      citizenNickname: citizen.nickname,
      kind,
      amount: safeAmount,
      reason: safeReason,
      actorUid: uid,
      createdAt: serverTimestamp(),
    });
  }

  if (castleBonus > 0 || taxCollected > 0) {
    batch.update(doc(db, 'kingdoms', kingdom.id), {
      castlePoints: Math.min(100000, kingdom.castlePoints + Math.max(0, Math.round(castleBonus))),
      treasuryFund: Math.min(10000000, kingdom.treasuryFund + taxCollected),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `kingdoms/${kingdom.id}/citizens`);
  }
}

export async function resetCitizenCurrency(kingdomId: string, citizen: Citizen): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  const batch = writeBatch(db);
  batch.update(doc(db, 'kingdoms', kingdomId, 'citizens', citizen.id), {
    balance: 0,
    lifetimeEarned: 0,
    unpaidFines: 0,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'kingdoms', kingdomId, 'ledger', generateSafeId('ldg')), {
    citizenId: citizen.id,
    citizenNickname: citizen.nickname,
    kind: 'bonus',
    amount: 0,
    reason: '교사 학생 화폐 초기화 (보유·누적·미납 0)',
    actorUid: uid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `kingdoms/${kingdomId}/citizens/${citizen.id}`);
  }
}

export async function addUnpaidFine(
  kingdomId: string,
  citizen: Citizen,
  rawAmount: number,
  reason = '미납 과태료 부과'
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  const fineAmount = Math.max(1, Math.min(10000, Math.round(rawAmount)));
  const batch = writeBatch(db);
  batch.update(doc(db, 'kingdoms', kingdomId, 'citizens', citizen.id), {
    unpaidFines: Math.min(100000, citizen.unpaidFines + fineAmount),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'kingdoms', kingdomId, 'ledger', generateSafeId('ldg')), {
    citizenId: citizen.id,
    citizenNickname: citizen.nickname,
    kind: 'fine',
    amount: 0,
    reason: clampString(`${reason} (미납 +${fineAmount})`, 100),
    actorUid: uid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `kingdoms/${kingdomId}/citizens/${citizen.id}`);
  }
}

export async function payUnpaidFinesWithGold(
  kingdomId: string,
  citizen: Citizen,
  rawAmount: number
): Promise<number> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('로그인이 필요합니다.');

  const availableGold = Math.max(0, Math.floor(citizen.balance));
  const maxPayable = Math.min(availableGold, Math.max(0, Math.floor(citizen.unpaidFines)));
  const payAmount = Math.min(maxPayable, Math.max(0, Math.floor(rawAmount)));

  if (payAmount <= 0) {
    throw new Error('보유 화폐가 부족해 미납 과태료를 납부할 수 없어요.');
  }

  const batch = writeBatch(db);
  // 보유 화폐 한도 내에서 차감하며 누적 화폐(lifetimeEarned)는 변경하지 않음
  batch.update(doc(db, 'kingdoms', kingdomId, 'citizens', citizen.id), {
    balance: citizen.balance - payAmount,
    unpaidFines: citizen.unpaidFines - payAmount,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'kingdoms', kingdomId, 'ledger', generateSafeId('ldg')), {
    citizenId: citizen.id,
    citizenNickname: citizen.nickname,
    kind: 'fine',
    amount: -payAmount,
    reason: `미납 과태료 보유 화폐 납부 (-${payAmount})`,
    actorUid: uid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return payAmount;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `kingdoms/${kingdomId}/citizens/${citizen.id}`);
    return 0;
  }
}

export async function payWeeklySalaries(kingdom: Kingdom, citizens: Citizen[]): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || citizens.length === 0) return;

  const batch = writeBatch(db);
  for (const citizen of citizens) {
    const rank = getNobleRank(citizen.lifetimeEarned);
    const salary = rank.weeklySalary + (citizen.ministry !== 'none' ? 5 : 0);
    batch.update(doc(db, 'kingdoms', kingdom.id, 'citizens', citizen.id), {
      balance: Math.min(1000000, citizen.balance + salary),
      lifetimeEarned: Math.min(1000000, citizen.lifetimeEarned + salary),
      updatedAt: serverTimestamp(),
    });
    const entryId = generateSafeId('ldg');
    batch.set(doc(db, 'kingdoms', kingdom.id, 'ledger', entryId), {
      citizenId: citizen.id,
      citizenNickname: citizen.nickname,
      kind: 'salary',
      amount: salary,
      reason: `${rank.title} 주급${citizen.ministry !== 'none' ? ' + 관직 수당' : ''}`,
      actorUid: uid,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `kingdoms/${kingdom.id}/citizens`);
  }
}

export async function collectSeatTaxes(kingdom: Kingdom, citizens: Citizen[]): Promise<void> {
  if (kingdom.seatTaxAmount <= 0 || citizens.length === 0) return;
  await bulkAdjustCurrency(
    kingdom,
    citizens,
    -kingdom.seatTaxAmount,
    'tax',
    '월말 자리세(공동 기금 적립)',
    0,
    false
  );
}

export async function issueRoyalPardon(
  kingdom: Kingdom,
  citizens: Citizen[],
  note: string,
  nextChapterNo: number
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  const safeNote = clampString(note || '특별한 날을 맞아 국왕의 대사면령을 선포합니다.', 120);
  const batch = writeBatch(db);

  for (const citizen of citizens) {
    if (citizen.unpaidFines > 0 || citizen.warnings > 0) {
      batch.update(doc(db, 'kingdoms', kingdom.id, 'citizens', citizen.id), {
        unpaidFines: 0,
        warnings: 0,
        updatedAt: serverTimestamp(),
      });
    }
  }

  batch.update(doc(db, 'kingdoms', kingdom.id), {
    lastPardonNote: safeNote,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'kingdoms', kingdom.id, 'ledger', generateSafeId('ldg')), {
    citizenId: 'ALL',
    citizenNickname: '전체 시민',
    kind: 'pardon',
    amount: 0,
    reason: `국왕의 대사면령: ${safeNote.slice(0, 70)}`,
    actorUid: uid,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'kingdoms', kingdom.id, 'chronicles', generateSafeId('chr')), {
    chapterNo: Math.min(999, Math.max(1, nextChapterNo)),
    title: `제${nextChapterNo}장: 국왕의 대사면령`,
    summary: safeNote,
    eventDate: new Date().toISOString().slice(0, 10),
    tag: 'pardon' as ChronicleTag,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `kingdoms/${kingdom.id}`);
  }
}

export async function createShopItem(
  kingdomId: string,
  input: { title: string; description: string; price: number; stock: number; category: ShopCategory }
): Promise<void> {
  const id = generateSafeId('shop');
  try {
    await setDoc(doc(db, 'kingdoms', kingdomId, 'shopItems', id), {
      title: clampString(input.title, 40),
      description: clampString(input.description, 120),
      price: Math.max(1, Math.min(100000, Math.round(input.price))),
      stock: Math.max(0, Math.min(999, Math.round(input.stock))),
      category: input.category,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `kingdoms/${kingdomId}/shopItems/${id}`);
  }
}

export async function deleteShopItem(kingdomId: string, itemId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'kingdoms', kingdomId, 'shopItems', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `kingdoms/${kingdomId}/shopItems/${itemId}`);
  }
}

export async function purchaseShopItem(
  kingdomId: string,
  citizen: Citizen,
  item: ShopItem
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('로그인이 필요합니다.');
  if (item.stock <= 0) throw new Error('품절된 쿠폰입니다.');
  if (citizen.balance < item.price) throw new Error('화폐가 부족합니다.');

  const batch = writeBatch(db);
  batch.update(doc(db, 'kingdoms', kingdomId, 'citizens', citizen.id), {
    balance: citizen.balance - item.price,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'kingdoms', kingdomId, 'shopItems', item.id), {
    stock: item.stock - 1,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'kingdoms', kingdomId, 'coupons', generateSafeId('cpn')), {
    citizenId: citizen.id,
    citizenNickname: citizen.nickname,
    itemId: item.id,
    itemTitle: item.title,
    pricePaid: item.price,
    status: 'active',
    buyerUid: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'kingdoms', kingdomId, 'ledger', generateSafeId('ldg')), {
    citizenId: citizen.id,
    citizenNickname: citizen.nickname,
    kind: 'shop',
    amount: -item.price,
    reason: `상점 쿠폰 구매: ${item.title}`,
    actorUid: uid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `kingdoms/${kingdomId}/coupons`);
  }
}

export async function markCouponUsed(kingdomId: string, couponId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'kingdoms', kingdomId, 'coupons', couponId), {
      status: 'used',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `kingdoms/${kingdomId}/coupons/${couponId}`);
  }
}

export async function createAuction(
  kingdomId: string,
  input: { title: string; description: string; startPrice: number }
): Promise<void> {
  const id = generateSafeId('auc');
  try {
    await setDoc(doc(db, 'kingdoms', kingdomId, 'auctions', id), {
      title: clampString(input.title, 50),
      description: clampString(input.description, 140),
      startPrice: Math.max(1, Math.min(100000, Math.round(input.startPrice))),
      currentBid: 0,
      highestBidderId: '',
      highestBidderNickname: '',
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `kingdoms/${kingdomId}/auctions/${id}`);
  }
}

export async function placeAuctionBid(
  kingdomId: string,
  auction: AuctionItem,
  citizen: Citizen,
  bidAmount: number
): Promise<void> {
  const safeBid = Math.round(bidAmount);
  const minAllowed = Math.max(auction.startPrice, auction.currentBid + 1);
  if (safeBid < minAllowed) {
    throw new Error(`최소 ${minAllowed} 이상 입찰해야 합니다.`);
  }
  if (citizen.balance < safeBid) {
    throw new Error('보유 화폐보다 높은 금액은 입찰할 수 없습니다.');
  }

  try {
    await updateDoc(doc(db, 'kingdoms', kingdomId, 'auctions', auction.id), {
      currentBid: safeBid,
      highestBidderId: citizen.id,
      highestBidderNickname: citizen.nickname,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `kingdoms/${kingdomId}/auctions/${auction.id}`);
  }
}

export async function closeAuction(
  kingdomId: string,
  auction: AuctionItem,
  winner: Citizen | undefined
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  const batch = writeBatch(db);
  batch.update(doc(db, 'kingdoms', kingdomId, 'auctions', auction.id), {
    status: 'closed',
    updatedAt: serverTimestamp(),
  });

  if (winner && auction.currentBid > 0) {
    batch.update(doc(db, 'kingdoms', kingdomId, 'citizens', winner.id), {
      balance: Math.max(-100000, winner.balance - auction.currentBid),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'kingdoms', kingdomId, 'coupons', generateSafeId('cpn')), {
      citizenId: winner.id,
      citizenNickname: winner.nickname,
      itemId: auction.id,
      itemTitle: `[경매 낙찰] ${auction.title}`.slice(0, 40),
      pricePaid: auction.currentBid,
      status: 'active',
      buyerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'kingdoms', kingdomId, 'ledger', generateSafeId('ldg')), {
      citizenId: winner.id,
      citizenNickname: winner.nickname,
      kind: 'auction',
      amount: -auction.currentBid,
      reason: `월말 경매 낙찰: ${auction.title}`,
      actorUid: uid,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `kingdoms/${kingdomId}/auctions/${auction.id}`);
  }
}

export async function createLawArticle(
  kingdomId: string,
  input: { articleNo: number; title: string; content: string; fineAmount: number; serviceOption: string }
): Promise<void> {
  const id = generateSafeId('law');
  try {
    await setDoc(doc(db, 'kingdoms', kingdomId, 'laws', id), {
      articleNo: Math.max(1, Math.min(99, Math.round(input.articleNo))),
      title: clampString(input.title, 50),
      content: clampString(input.content, 240),
      fineAmount: Math.max(0, Math.min(10000, Math.round(input.fineAmount))),
      serviceOption: clampString(input.serviceOption, 80),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `kingdoms/${kingdomId}/laws/${id}`);
  }
}

export async function deleteLawArticle(kingdomId: string, lawId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'kingdoms', kingdomId, 'laws', lawId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `kingdoms/${kingdomId}/laws/${lawId}`);
  }
}

export async function createPetition(
  kingdomId: string,
  input: { title: string; content: string; isAnonymous: boolean; authorLabel: string }
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('로그인이 필요합니다.');
  const id = generateSafeId('pet');
  try {
    await setDoc(doc(db, 'kingdoms', kingdomId, 'petitions', id), {
      authorUid: uid,
      authorLabel: input.isAnonymous ? '익명 시민' : clampString(input.authorLabel || '왕국 시민', 30),
      isAnonymous: input.isAnonymous,
      title: clampString(input.title, 60),
      content: clampString(input.content, 400),
      status: 'open',
      kingReply: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `kingdoms/${kingdomId}/petitions/${id}`);
  }
}

export async function replyToPetition(kingdomId: string, petitionId: string, reply: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'kingdoms', kingdomId, 'petitions', petitionId), {
      status: 'answered',
      kingReply: clampString(reply, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `kingdoms/${kingdomId}/petitions/${petitionId}`);
  }
}

export async function submitServiceRequest(
  kingdomId: string,
  citizen: Citizen,
  taskLabel: string,
  fineOffset: number
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('로그인이 필요합니다.');
  const id = generateSafeId('srv');
  try {
    await setDoc(doc(db, 'kingdoms', kingdomId, 'serviceRequests', id), {
      citizenId: citizen.id,
      citizenNickname: citizen.nickname,
      taskLabel: clampString(taskLabel, 60),
      fineOffset: Math.max(0, Math.min(10000, Math.round(fineOffset))),
      status: 'pending',
      requesterUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `kingdoms/${kingdomId}/serviceRequests/${id}`);
  }
}

export async function resolveServiceRequest(
  kingdomId: string,
  requestId: string,
  decision: 'approved' | 'rejected',
  citizen: Citizen | undefined,
  fineOffset: number,
  taskLabel: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const batch = writeBatch(db);
  batch.update(doc(db, 'kingdoms', kingdomId, 'serviceRequests', requestId), {
    status: decision,
    updatedAt: serverTimestamp(),
  });
  if (decision === 'approved' && citizen) {
    batch.update(doc(db, 'kingdoms', kingdomId, 'citizens', citizen.id), {
      unpaidFines: Math.max(0, citizen.unpaidFines - fineOffset),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'kingdoms', kingdomId, 'ledger', generateSafeId('ldg')), {
      citizenId: citizen.id,
      citizenNickname: citizen.nickname,
      kind: 'service',
      amount: 0,
      reason: `면죄부 봉사 승인(${taskLabel}): 미납 과태료 ${fineOffset} 감면`,
      actorUid: uid,
      createdAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `kingdoms/${kingdomId}/serviceRequests/${requestId}`);
  }
}

export async function createQuest(
  kingdomId: string,
  input: {
    kind: QuestKind;
    title: string;
    description: string;
    targetCount: number;
    rewardCurrency: number;
    rewardCastlePoints: number;
  }
): Promise<void> {
  const id = generateSafeId('qst');
  try {
    await setDoc(doc(db, 'kingdoms', kingdomId, 'quests', id), {
      kind: input.kind,
      title: clampString(input.title, 60),
      description: clampString(input.description, 160),
      targetCount: Math.max(1, Math.min(10000, Math.round(input.targetCount))),
      currentCount: 0,
      rewardCurrency: Math.max(0, Math.min(10000, Math.round(input.rewardCurrency))),
      rewardCastlePoints: Math.max(0, Math.min(500, Math.round(input.rewardCastlePoints))),
      status: 'active',
      isHidden: input.kind === 'hidden',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `kingdoms/${kingdomId}/quests/${id}`);
  }
}

export async function deleteQuest(kingdomId: string, questId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'kingdoms', kingdomId, 'quests', questId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `kingdoms/${kingdomId}/quests/${questId}`);
  }
}

export async function updateQuestProgress(
  kingdom: Kingdom,
  questId: string,
  nextCount: number,
  targetCount: number,
  rewardCurrency: number,
  rewardCastlePoints: number,
  citizens: Citizen[],
  questTitle: string,
  questKind: QuestKind,
  nextChapterNo: number,
  previousStatus: 'active' | 'completed' = 'active'
): Promise<boolean> {
  const uid = auth.currentUser?.uid;
  if (!uid) return false;

  const clamped = Math.max(0, Math.min(targetCount, Math.round(nextCount)));
  const isNowCompleted = clamped >= targetCount;
  const justCompleted = isNowCompleted && previousStatus !== 'completed';

  const batch = writeBatch(db);
  batch.update(doc(db, 'kingdoms', kingdom.id, 'quests', questId), {
    currentCount: clamped,
    status: isNowCompleted ? 'completed' : 'active',
    isHidden: isNowCompleted ? false : questKind === 'hidden',
    updatedAt: serverTimestamp(),
  });

  if (justCompleted) {
    if (rewardCastlePoints > 0) {
      batch.update(doc(db, 'kingdoms', kingdom.id), {
        castlePoints: Math.min(100000, kingdom.castlePoints + rewardCastlePoints),
        updatedAt: serverTimestamp(),
      });
    }
    if (rewardCurrency > 0 && (questKind === 'coop' || questKind === 'expedition')) {
      for (const c of citizens) {
        batch.update(doc(db, 'kingdoms', kingdom.id, 'citizens', c.id), {
          balance: Math.min(1000000, c.balance + rewardCurrency),
          lifetimeEarned: Math.min(1000000, c.lifetimeEarned + rewardCurrency),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'kingdoms', kingdom.id, 'ledger', generateSafeId('ldg')), {
        citizenId: 'ALL',
        citizenNickname: '전체 시민',
        kind: 'bonus',
        amount: rewardCurrency,
        reason: `${questKind === 'expedition' ? '원정 토벌 성공' : '협동 퀘스트 달성'}: ${questTitle}`,
        actorUid: uid,
        createdAt: serverTimestamp(),
      });
    }
    if (questKind === 'expedition') {
      batch.set(doc(db, 'kingdoms', kingdom.id, 'chronicles', generateSafeId('chr')), {
        chapterNo: Math.min(999, Math.max(1, nextChapterNo)),
        title: `제${nextChapterNo}장: ${questTitle} 토벌 성공!`,
        summary: `전원 협력으로 원정 목표를 달성하여 드래곤을 토벌하고 성 성장 +${rewardCastlePoints}을 획득했습니다.`,
        eventDate: new Date().toISOString().slice(0, 10),
        tag: 'expedition' as ChronicleTag,
        createdAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
    return justCompleted;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `kingdoms/${kingdom.id}/quests/${questId}`);
  }
}

export async function bulkAssignStudentDailyQuests(
  kingdomId: string,
  citizens: Citizen[],
  input: {
    title: string;
    description: string;
    targetCount: number;
    rewardCurrency: number;
    rewardCastlePoints: number;
  }
): Promise<void> {
  if (citizens.length === 0) return;
  const batchId = generateSafeId('dqb');
  const safeTitle = clampString(input.title, 60);
  const safeDesc = clampString(input.description, 160);
  const safeTarget = Math.max(1, Math.min(1000, Math.round(input.targetCount)));
  const safeReward = Math.max(0, Math.min(10000, Math.round(input.rewardCurrency)));
  const safeCastle = Math.max(0, Math.min(500, Math.round(input.rewardCastlePoints)));

  const batch = writeBatch(db);
  for (const citizen of citizens) {
    const id = generateSafeId('sdq');
    batch.set(doc(db, 'kingdoms', kingdomId, 'studentDailyQuests', id), {
      batchId,
      citizenId: citizen.id,
      citizenNickname: citizen.nickname,
      title: safeTitle,
      description: safeDesc,
      targetCount: safeTarget,
      currentCount: 0,
      rewardCurrency: safeReward,
      rewardCastlePoints: safeCastle,
      rewardPaid: false,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `kingdoms/${kingdomId}/studentDailyQuests`);
  }
}

export async function updateStudentDailyQuestProgress(
  kingdom: Kingdom,
  assignment: StudentDailyQuest,
  citizen: Citizen | undefined,
  delta: number
): Promise<{ nextCount: number; rewardGranted: boolean }> {
  const uid = auth.currentUser?.uid;
  if (!uid) return { nextCount: assignment.currentCount, rewardGranted: false };

  const nextCount = Math.max(0, Math.min(assignment.targetCount, assignment.currentCount + delta));
  const isNowCompleted = nextCount >= assignment.targetCount;
  const shouldPayReward = isNowCompleted && !assignment.rewardPaid;

  const batch = writeBatch(db);
  batch.update(doc(db, 'kingdoms', kingdom.id, 'studentDailyQuests', assignment.id), {
    currentCount: nextCount,
    status: isNowCompleted ? 'completed' : 'active',
    rewardPaid: assignment.rewardPaid || shouldPayReward,
    updatedAt: serverTimestamp(),
  });

  if (shouldPayReward) {
    if (citizen && assignment.rewardCurrency > 0) {
      batch.update(doc(db, 'kingdoms', kingdom.id, 'citizens', citizen.id), {
        balance: Math.min(1000000, citizen.balance + assignment.rewardCurrency),
        lifetimeEarned: Math.min(1000000, citizen.lifetimeEarned + assignment.rewardCurrency),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'kingdoms', kingdom.id, 'ledger', generateSafeId('ldg')), {
        citizenId: citizen.id,
        citizenNickname: citizen.nickname,
        kind: 'bonus',
        amount: assignment.rewardCurrency,
        reason: `개별 일일 퀘스트 달성: ${assignment.title}`,
        actorUid: uid,
        createdAt: serverTimestamp(),
      });
    }
    if (assignment.rewardCastlePoints > 0) {
      batch.update(doc(db, 'kingdoms', kingdom.id), {
        castlePoints: Math.min(100000, kingdom.castlePoints + assignment.rewardCastlePoints),
        updatedAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
    return { nextCount, rewardGranted: shouldPayReward };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `kingdoms/${kingdom.id}/studentDailyQuests/${assignment.id}`
    );
  }
}

export async function deleteStudentDailyQuest(kingdomId: string, assignmentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'kingdoms', kingdomId, 'studentDailyQuests', assignmentId));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `kingdoms/${kingdomId}/studentDailyQuests/${assignmentId}`
    );
  }
}

export async function deleteStudentDailyQuestBatch(kingdomId: string, assignmentIds: string[]): Promise<void> {
  if (assignmentIds.length === 0) return;
  const batch = writeBatch(db);
  for (const id of assignmentIds) {
    batch.delete(doc(db, 'kingdoms', kingdomId, 'studentDailyQuests', id));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `kingdoms/${kingdomId}/studentDailyQuests`);
  }
}

export async function awardHiddenQuest(
  kingdom: Kingdom,
  questId: string,
  questTitle: string,
  rewardCurrency: number,
  rewardCastlePoints: number,
  citizen: Citizen
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const batch = writeBatch(db);
  batch.update(doc(db, 'kingdoms', kingdom.id, 'citizens', citizen.id), {
    balance: Math.min(1000000, citizen.balance + rewardCurrency),
    lifetimeEarned: Math.min(1000000, citizen.lifetimeEarned + rewardCurrency),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'kingdoms', kingdom.id, 'quests', questId), {
    currentCount: 1,
    status: 'completed',
    isHidden: false,
    updatedAt: serverTimestamp(),
  });
  if (rewardCastlePoints > 0) {
    batch.update(doc(db, 'kingdoms', kingdom.id), {
      castlePoints: Math.min(100000, kingdom.castlePoints + rewardCastlePoints),
      updatedAt: serverTimestamp(),
    });
  }
  batch.set(doc(db, 'kingdoms', kingdom.id, 'ledger', generateSafeId('ldg')), {
    citizenId: citizen.id,
    citizenNickname: citizen.nickname,
    kind: 'hidden',
    amount: rewardCurrency,
    reason: `히든 선행 깜짝 보상: ${questTitle}`,
    actorUid: uid,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `kingdoms/${kingdom.id}/quests/${questId}`);
  }
}

export async function createChronicle(
  kingdomId: string,
  input: { chapterNo: number; title: string; summary: string; eventDate: string; tag: ChronicleTag }
): Promise<void> {
  const id = generateSafeId('chr');
  try {
    await setDoc(doc(db, 'kingdoms', kingdomId, 'chronicles', id), {
      chapterNo: Math.max(1, Math.min(999, Math.round(input.chapterNo))),
      title: clampString(input.title, 60),
      summary: clampString(input.summary, 300),
      eventDate: clampString(input.eventDate || new Date().toISOString().slice(0, 10), 20),
      tag: input.tag,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `kingdoms/${kingdomId}/chronicles/${id}`);
  }
}

export async function deleteChronicleAndRenumber(
  kingdomId: string,
  chronicleId: string,
  allChronicles: ChronicleEntry[]
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'kingdoms', kingdomId, 'chronicles', chronicleId));

  const remaining = allChronicles
    .filter((ch) => ch.id !== chronicleId)
    .sort((a, b) => {
      if (a.chapterNo !== b.chapterNo) return a.chapterNo - b.chapterNo;
      const ta = a.createdAt?.toMillis?.() ?? 0;
      const tb = b.createdAt?.toMillis?.() ?? 0;
      if (ta !== tb) return ta - tb;
      return a.id.localeCompare(b.id);
    });

  remaining.forEach((entry, idx) => {
    const nextChapterNo = idx + 1;
    const nextTitle = clampString(
      entry.title.replace(/^제\s*\d+\s*장/, `제${nextChapterNo}장`),
      60
    );
    if (entry.chapterNo !== nextChapterNo || nextTitle !== entry.title) {
      batch.update(doc(db, 'kingdoms', kingdomId, 'chronicles', entry.id), {
        chapterNo: nextChapterNo,
        title: nextTitle,
      });
    }
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `kingdoms/${kingdomId}/chronicles/${chronicleId}`);
  }
}

export async function saveAvatarProfile(
  kingdomId: string,
  avatar: AvatarProfile,
  existsInFirestore: boolean
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('로그인이 필요합니다.');

  const ref = doc(db, 'kingdoms', kingdomId, 'avatars', avatar.id);
  const safeBio = clampString(avatar.bio, 80);

  if (existsInFirestore) {
    try {
      await updateDoc(ref, {
        ownerUid: avatar.ownerUid || uid,
        gender: avatar.gender,
        baseColor: avatar.baseColor,
        eyeSize: avatar.eyeSize,
        eyeShape: avatar.eyeShape,
        noseShape: avatar.noseShape,
        mouthShape: avatar.mouthShape,
        hairStyle: avatar.species === 'human' ? avatar.hairStyle : 'none',
        hairColor: avatar.hairColor,
        outfitStyle: avatar.outfitStyle,
        outfitColor: avatar.outfitColor,
        crownStyle: avatar.species === 'human' ? avatar.crownStyle : 'none',
        accessory: avatar.accessory,
        bio: safeBio,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `kingdoms/${kingdomId}/avatars/${avatar.id}`);
    }
  } else {
    try {
      await setDoc(ref, {
        targetType: avatar.targetType,
        citizenId: avatar.citizenId,
        ownerUid: avatar.ownerUid || uid,
        species: avatar.species,
        gender: avatar.gender,
        baseColor: avatar.baseColor,
        eyeSize: avatar.eyeSize,
        eyeShape: avatar.eyeShape,
        noseShape: avatar.noseShape,
        mouthShape: avatar.mouthShape,
        hairStyle: avatar.species === 'human' ? avatar.hairStyle : 'none',
        hairColor: avatar.hairColor,
        outfitStyle: avatar.outfitStyle,
        outfitColor: avatar.outfitColor,
        crownStyle: avatar.species === 'human' ? avatar.crownStyle : 'none',
        accessory: avatar.accessory,
        bio: safeBio,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `kingdoms/${kingdomId}/avatars/${avatar.id}`);
    }
  }
}

export async function deleteLedgerEntry(kingdomId: string, entryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'kingdoms', kingdomId, 'ledger', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `kingdoms/${kingdomId}/ledger/${entryId}`);
  }
}

export async function clearLedgerEntries(kingdomId: string, entryIds: string[]): Promise<void> {
  if (entryIds.length === 0) return;
  const batch = writeBatch(db);
  for (const id of entryIds) {
    batch.delete(doc(db, 'kingdoms', kingdomId, 'ledger', id));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `kingdoms/${kingdomId}/ledger`);
  }
}

export async function deleteAuctionItem(kingdomId: string, auctionId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'kingdoms', kingdomId, 'auctions', auctionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `kingdoms/${kingdomId}/auctions/${auctionId}`);
  }
}

export async function updateTeacherPinHash(kingdomId: string, teacherPinHash: string): Promise<void> {
  if (!/^[0-9a-f]{64}$/.test(teacherPinHash)) {
    throw new Error('유효하지 않은 비밀번호 형식입니다.');
  }
  try {
    await updateDoc(doc(db, 'kingdoms', kingdomId), {
      teacherPinHash,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `kingdoms/${kingdomId}`);
  }
}

export async function sendPlazaMessage(
  kingdomId: string,
  input: {
    senderType: 'king' | 'citizen';
    senderCitizenId: string;
    senderName: string;
    text: string;
  }
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('로그인이 필요합니다.');

  const safeText = clampString(input.text, 200);
  if (!safeText) return;
  const safeName = clampString(input.senderName, 32) || (input.senderType === 'king' ? '국왕' : '오리 주민');
  const messageId = generateSafeId('msg');

  try {
    await setDoc(doc(db, 'kingdoms', kingdomId, 'plazaMessages', messageId), {
      senderType: input.senderType,
      senderCitizenId: input.senderType === 'king' ? '' : input.senderCitizenId,
      senderName: safeName,
      text: safeText,
      senderUid: uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `kingdoms/${kingdomId}/plazaMessages/${messageId}`);
  }
}

export async function deletePlazaMessage(kingdomId: string, messageId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'kingdoms', kingdomId, 'plazaMessages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `kingdoms/${kingdomId}/plazaMessages/${messageId}`);
  }
}

export async function clearPlazaMessages(kingdomId: string, messageIds: string[]): Promise<void> {
  if (messageIds.length === 0) return;
  const chunkSize = 400;
  try {
    for (let i = 0; i < messageIds.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const id of messageIds.slice(i, i + chunkSize)) {
        batch.delete(doc(db, 'kingdoms', kingdomId, 'plazaMessages', id));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `kingdoms/${kingdomId}/plazaMessages`);
  }
}

export async function createBulletinPost(
  kingdomId: string,
  input: {
    title: string;
    content: string;
    authorName: string;
    noteColor: 'cream' | 'mint' | 'butter' | 'sky' | 'peach';
    pinStyle: 'pink_flower' | 'yellow_flower' | 'blue_pin' | 'green_pin' | 'red_pin';
    pinned: boolean;
  }
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('로그인이 필요합니다.');

  const safeTitle = clampString(input.title, 50);
  const safeContent = clampString(input.content, 600);
  if (!safeTitle || !safeContent) {
    throw new Error('제목과 내용을 모두 입력해 주세요.');
  }

  const postId = generateSafeId('bul');
  try {
    await setDoc(doc(db, 'kingdoms', kingdomId, 'bulletinPosts', postId), {
      title: safeTitle,
      content: safeContent,
      authorName: clampString(input.authorName, 32) || '국왕',
      noteColor: input.noteColor,
      pinStyle: input.pinStyle,
      pinned: Boolean(input.pinned),
      authorUid: uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `kingdoms/${kingdomId}/bulletinPosts/${postId}`);
  }
}

export async function deleteBulletinPost(kingdomId: string, postId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'kingdoms', kingdomId, 'bulletinPosts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `kingdoms/${kingdomId}/bulletinPosts/${postId}`);
  }
}
