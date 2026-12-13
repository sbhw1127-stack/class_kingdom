import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import {
  Castle,
  ClipboardList,
  Lock,
  LogOut,
  Scale,
  ShoppingBag,
  Smile,
  Swords,
  Trees,
  Users,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import {
  APP_VERSION,
  createDefaultDuckAvatar,
  createDefaultKingAvatar,
  type AuctionItem,
  type AvatarProfile,
  type BulletinPost,
  type ChronicleEntry,
  type Citizen,
  type Kingdom,
  type KingdomQuest,
  type LawArticle,
  type LedgerEntry,
  type OwnedCoupon,
  type Petition,
  type PlazaMessage,
  type ServiceRequest,
  type ShopItem,
  type StudentDailyQuest,
} from './types/kingdom';
import { findUserKingdom, linkMemberToCitizen } from './services/kingdomService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthOnboarding } from './components/AuthOnboarding';
import { KingdomFlag } from './components/KingdomFlag';
import { AvatarBadge } from './components/AvatarBadge';
import { BulkRewardSheet } from './components/BulkRewardSheet';
import { KingdomHomeTab } from './components/KingdomHomeTab';
import { BulletinTab } from './components/BulletinTab';
import { CitizensTab } from './components/CitizensTab';
import { ShopAuctionTab } from './components/ShopAuctionTab';
import { LawParliamentTab } from './components/LawParliamentTab';
import { QuestsChronicleTab } from './components/QuestsChronicleTab';
import { TeacherPinModal } from './components/TeacherPinModal';

const PlazaTab = lazy(() =>
  import('./components/PlazaTab').then((m) => ({ default: m.PlazaTab }))
);

const ProfileStudioTab = lazy(() =>
  import('./components/ProfileStudioTab').then((m) => ({ default: m.ProfileStudioTab }))
);

type TabId = 'home' | 'plaza' | 'bulletin' | 'citizens' | 'shop' | 'law' | 'quests' | 'profile';

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: typeof Castle }> = [
  { id: 'home', label: '왕국', icon: Castle },
  { id: 'plaza', label: '광장', icon: Trees },
  { id: 'bulletin', label: '게시판', icon: ClipboardList },
  { id: 'citizens', label: '주민', icon: Users },
  { id: 'shop', label: '상점', icon: ShoppingBag },
  { id: 'law', label: '헌법', icon: Scale },
  { id: 'quests', label: '퀘스트', icon: Swords },
  { id: 'profile', label: '프로필', icon: Smile },
];

function ClassKingdomApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [loadingKingdom, setLoadingKingdom] = useState(true);

  const [kingdom, setKingdom] = useState<Kingdom | null>(null);
  const [memberRole, setMemberRole] = useState<'king' | 'citizen'>('citizen');
  const [memberCitizenId, setMemberCitizenId] = useState<string>('');
  const [viewMode, setViewMode] = useState<'king' | 'student'>('student');
  const [teacherPinUnlocked, setTeacherPinUnlocked] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [selectedCitizenId, setSelectedCitizenId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [bulkOpen, setBulkOpen] = useState(false);
  const [toast, setToast] = useState('');

  // Live subcollections
  const [citizens, setCitizens] = useState<Citizen[]>([]);
  const [avatars, setAvatars] = useState<AvatarProfile[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [shopItems, setShopItems] = useState<ShopItem[]>([]);
  const [coupons, setCoupons] = useState<OwnedCoupon[]>([]);
  const [auctions, setAuctions] = useState<AuctionItem[]>([]);
  const [laws, setLaws] = useState<LawArticle[]>([]);
  const [petitions, setPetitions] = useState<Petition[]>([]);
  const [quests, setQuests] = useState<KingdomQuest[]>([]);
  const [studentDailyQuests, setStudentDailyQuests] = useState<StudentDailyQuest[]>([]);
  const [chronicles, setChronicles] = useState<ChronicleEntry[]>([]);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);
  const [plazaMessages, setPlazaMessages] = useState<PlazaMessage[]>([]);
  const [bulletinPosts, setBulletinPosts] = useState<BulletinPost[]>([]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 2800);
  };

  // Auth Readiness Gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setKingdom(null);
        setMemberRole('citizen');
        setMemberCitizenId('');
        setSelectedCitizenId('');
        setViewMode('student');
        setTeacherPinUnlocked(false);
        setPinModalOpen(false);
        setLoadingKingdom(false);
      }
    });
    return unsub;
  }, []);

  // Load user's kingdom once authenticated (always start in safe locked student mode)
  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;
    setLoadingKingdom(true);
    findUserKingdom(user.uid)
      .then((res) => {
        if (cancelled) return;
        if (res) {
          setKingdom(res.kingdom);
          setMemberRole(res.role);
          setMemberCitizenId(res.citizenId || '');
          setViewMode('student');
          setTeacherPinUnlocked(false);
          setSelectedCitizenId(res.citizenId || '');
        } else {
          setKingdom(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingKingdom(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, user?.uid]);

  // Live Firestore subscriptions (gated on authReady + kingdomId + bounded limits)
  const kingdomId = kingdom?.id ?? '';
  const isOwnerKing = memberRole === 'king';

  useEffect(() => {
    if (!authReady || !user || !kingdomId) return;

    const unsubs: Array<() => void> = [];

    // 1. Kingdom root doc
    unsubs.push(
      onSnapshot(
        doc(db, 'kingdoms', kingdomId),
        (snap) => {
          if (snap.exists()) {
            setKingdom({ id: snap.id, ...(snap.data() as Omit<Kingdom, 'id'>) });
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, `kingdoms/${kingdomId}`)
      )
    );

    // 2. Citizens
    unsubs.push(
      onSnapshot(
        query(collection(db, 'kingdoms', kingdomId, 'citizens'), orderBy('seatNo', 'asc'), limit(60)),
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Citizen, 'id'>) }));
          setCitizens(list);
          if (isOwnerKing) {
            setSelectedCitizenId((prev) => prev || list[0]?.id || '');
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `kingdoms/${kingdomId}/citizens`)
      )
    );

    // 2b. 3D Avatars (King human + Student ducks)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'kingdoms', kingdomId, 'avatars'), limit(70)),
        (snap) => {
          setAvatars(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AvatarProfile, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `kingdoms/${kingdomId}/avatars`)
      )
    );

    // 3. Ledger
    unsubs.push(
      onSnapshot(
        query(collection(db, 'kingdoms', kingdomId, 'ledger'), orderBy('createdAt', 'desc'), limit(25)),
        (snap) => {
          setLedger(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LedgerEntry, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `kingdoms/${kingdomId}/ledger`)
      )
    );

    // 4. Shop Items
    unsubs.push(
      onSnapshot(
        query(collection(db, 'kingdoms', kingdomId, 'shopItems'), orderBy('price', 'asc'), limit(40)),
        (snap) => {
          setShopItems(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ShopItem, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `kingdoms/${kingdomId}/shopItems`)
      )
    );

    // 5. Owned Coupons
    unsubs.push(
      onSnapshot(
        query(collection(db, 'kingdoms', kingdomId, 'coupons'), orderBy('createdAt', 'desc'), limit(40)),
        (snap) => {
          setCoupons(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OwnedCoupon, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `kingdoms/${kingdomId}/coupons`)
      )
    );

    // 6. Auctions
    unsubs.push(
      onSnapshot(
        query(collection(db, 'kingdoms', kingdomId, 'auctions'), orderBy('createdAt', 'desc'), limit(20)),
        (snap) => {
          setAuctions(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuctionItem, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `kingdoms/${kingdomId}/auctions`)
      )
    );

    // 7. Constitution Laws
    unsubs.push(
      onSnapshot(
        query(collection(db, 'kingdoms', kingdomId, 'laws'), orderBy('articleNo', 'asc'), limit(40)),
        (snap) => {
          setLaws(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LawArticle, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `kingdoms/${kingdomId}/laws`)
      )
    );

    // 8. Petitions
    unsubs.push(
      onSnapshot(
        query(collection(db, 'kingdoms', kingdomId, 'petitions'), orderBy('createdAt', 'desc'), limit(30)),
        (snap) => {
          setPetitions(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Petition, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `kingdoms/${kingdomId}/petitions`)
      )
    );

    // 9. Quests
    const questsQuery = isOwnerKing
      ? query(collection(db, 'kingdoms', kingdomId, 'quests'), orderBy('createdAt', 'desc'), limit(30))
      : query(
          collection(db, 'kingdoms', kingdomId, 'quests'),
          where('isHidden', '==', false),
          limit(30)
        );
    unsubs.push(
      onSnapshot(
        questsQuery,
        (snap) => {
          setQuests(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<KingdomQuest, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `kingdoms/${kingdomId}/quests`)
      )
    );

    // 9b. Per-Student Daily Quests
    unsubs.push(
      onSnapshot(
        query(collection(db, 'kingdoms', kingdomId, 'studentDailyQuests'), orderBy('createdAt', 'desc'), limit(200)),
        (snap) => {
          setStudentDailyQuests(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudentDailyQuest, 'id'>) }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `kingdoms/${kingdomId}/studentDailyQuests`)
      )
    );

    // 10. Chronicles
    unsubs.push(
      onSnapshot(
        query(collection(db, 'kingdoms', kingdomId, 'chronicles'), orderBy('chapterNo', 'desc'), limit(100)),
        (snap) => {
          setChronicles(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChronicleEntry, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `kingdoms/${kingdomId}/chronicles`)
      )
    );

    // 11. Community Service Requests
    unsubs.push(
      onSnapshot(
        query(collection(db, 'kingdoms', kingdomId, 'serviceRequests'), orderBy('createdAt', 'desc'), limit(30)),
        (snap) => {
          setServiceRequests(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ServiceRequest, 'id'>) }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `kingdoms/${kingdomId}/serviceRequests`)
      )
    );

    // 12. Real-time Plaza Chat Messages (latest 80, rendered chronologically)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'kingdoms', kingdomId, 'plazaMessages'), orderBy('createdAt', 'desc'), limit(80)),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<PlazaMessage, 'id'>) }))
            .reverse();
          setPlazaMessages(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `kingdoms/${kingdomId}/plazaMessages`)
      )
    );

    // 13. Bulletin Board Posts
    unsubs.push(
      onSnapshot(
        query(collection(db, 'kingdoms', kingdomId, 'bulletinPosts'), orderBy('createdAt', 'desc'), limit(40)),
        (snap) => {
          setBulletinPosts(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BulletinPost, 'id'>) }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `kingdoms/${kingdomId}/bulletinPosts`)
      )
    );

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, user?.uid, kingdomId, isOwnerKing]);

  const handleGoogleLogin = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  const handleRequestTeacherMode = () => {
    if (!isOwnerKing) return;
    if (teacherPinUnlocked) {
      setViewMode('king');
    } else {
      setPinModalOpen(true);
    }
  };

  const handleSwitchToStudentMode = () => {
    setViewMode('student');
    setTeacherPinUnlocked(false);
    showToast('교사 화면이 잠겼어요. 다시 들어가려면 교사 비밀번호가 필요해요.');
  };

  const handlePinUnlock = () => {
    setTeacherPinUnlocked(true);
    setViewMode('king');
    setPinModalOpen(false);
    showToast('교사(국왕) 화면 잠금이 해제되었어요!');
  };

  // For real students, strictly resolve ONLY their own linked duck citizen (never fallback to citizens[0])
  const myLinkedCitizen = useMemo(() => {
    if (isOwnerKing || !user) return null;
    const byUid = citizens.find((c) => c.linkedUid === user.uid);
    if (byUid) return byUid;
    if (memberCitizenId) {
      const byMember = citizens.find(
        (c) => c.id === memberCitizenId && (!c.linkedUid || c.linkedUid === user.uid)
      );
      if (byMember) return byMember;
    }
    return null;
  }, [isOwnerKing, user, citizens, memberCitizenId]);

  const isCitizenLocked = !isOwnerKing && myLinkedCitizen !== null;
  const isKingView = isOwnerKing && viewMode === 'king' && teacherPinUnlocked;
  const activeCitizen = isOwnerKing
    ? citizens.find((c) => c.id === selectedCitizenId) ?? citizens[0] ?? null
    : myLinkedCitizen;
  const nextChapterNo = chronicles.reduce((max, c) => Math.max(max, c.chapterNo), 0) + 1;

  const handleSelectStudentCitizen = async (cid: string) => {
    if (isOwnerKing) {
      setSelectedCitizenId(cid);
      return;
    }
    if (!kingdom || !cid || !user) return;
    if (myLinkedCitizen) {
      showToast('이미 내 오리 캐릭터가 연결되어 있어 다른 학생으로 바꿀 수 없어요.');
      return;
    }
    const target = citizens.find((c) => c.id === cid);
    if (!target) return;
    if (target.linkedUid && target.linkedUid !== user.uid) {
      showToast('이미 다른 학생 계정에 연결된 오리 주민이에요.');
      return;
    }
    try {
      await linkMemberToCitizen(kingdom.id, cid);
      setMemberCitizenId(cid);
      setSelectedCitizenId(cid);
      showToast(`${target.nickname} 오리가 내 캐릭터로 연결되었어요!`);
    } catch {
      showToast('연결에 실패했어요. 이미 다른 학생이 선택했거나 선생님 확인이 필요해요.');
    }
  };

  const currentAvatar = useMemo<AvatarProfile>(() => {
    if (isKingView) {
      return avatars.find((a) => a.id === 'king') ?? createDefaultKingAvatar(user?.uid ?? '');
    }
    if (activeCitizen) {
      const existing = avatars.find((a) => a.id === `citizen_${activeCitizen.id}`);
      if (existing) return existing;
      const idx = Math.max(0, citizens.findIndex((c) => c.id === activeCitizen.id));
      return createDefaultDuckAvatar(activeCitizen.id, idx);
    }
    return createDefaultDuckAvatar('preview', 0);
  }, [isKingView, avatars, activeCitizen, citizens, user?.uid]);

  if (!authReady || (user && loadingKingdom)) {
    return (
      <div className="min-h-screen storybook-bg flex items-center justify-center p-6">
        <div className="text-center space-y-2.5">
          <div className="w-10 h-10 border-3 border-[#46A87C] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold text-[#7D6B55]">숲속 학급왕국 섬으로 이동 중...</p>
        </div>
      </div>
    );
  }

  if (!user || !kingdom) {
    return (
      <AuthOnboarding
        user={user}
        onGoogleLogin={handleGoogleLogin}
        onKingdomReady={(k, role) => {
          setKingdom(k);
          setMemberRole(role);
          setMemberCitizenId('');
          setViewMode('student');
          setTeacherPinUnlocked(false);
          if (role === 'king') {
            setPinModalOpen(true);
          }
        }}
      />
    );
  }

  return (
    <div className="min-h-screen storybook-bg text-[#4A3B2C] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar Rail (NookPhone Warm Cream Panel) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#FFFDF6] border-r-2 border-[#E5D9B8] z-30">
        <div className="p-5 border-b-2 border-dashed border-[#EADFC2] flex items-center gap-3">
          <KingdomFlag
            primary={kingdom.flagPrimary}
            secondary={kingdom.flagSecondary}
            pattern={kingdom.flagPattern}
            emblem={kingdom.flagEmblem}
            className="w-11 h-8"
          />
          <div className="min-w-0">
            <h1 className="text-lg font-royal text-[#4A3B2C] truncate">{kingdom.name}</h1>
            <p className="text-[11px] font-bold text-[#46A87C] truncate">
              {kingdom.currencyName} 숲속 왕국 · {APP_VERSION}
            </p>
          </div>
        </div>

        {/* Mini Character Card shortcut to Profile */}
        <div className="px-3.5 pt-3.5">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`w-full p-2.5 rounded-2xl border-2 flex items-center gap-2.5 text-left transition-all ${
              activeTab === 'profile'
                ? 'bg-[#E8F7EE] border-[#46A87C]'
                : 'bg-[#FAF5E6] border-[#EADFC2] hover:bg-[#F3ECD6]'
            }`}
          >
            <AvatarBadge avatar={currentAvatar} size={42} />
            <div className="min-w-0">
              <p className="text-xs font-royal text-[#4A3B2C] truncate">
                {isKingView ? kingdom.kingTitle : activeCitizen?.nickname ?? '오리 주민'}
              </p>
              <p className="text-[10px] font-bold text-[#46A87C] truncate">
                {isKingView
                  ? '3D 국왕 캐릭터 꾸미기'
                  : isOwnerKing
                  ? '학생 오리 미리보기'
                  : activeCitizen
                  ? '내 3D 오리 꾸미기'
                  : '내 오리 연결하고 꾸미기'}
              </p>
            </div>
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[46px] px-3.5 rounded-2xl flex items-center gap-3 text-sm font-bold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-[#46A87C] text-white border-b-[3px] border-[#2E7D58] shadow-xs'
                    : 'text-[#756451] hover:bg-[#F2F7E9] hover:text-[#328560]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t-2 border-dashed border-[#EADFC2] space-y-2">
          {isOwnerKing && (
            <button
              type="button"
              onClick={isKingView ? handleSwitchToStudentMode : handleRequestTeacherMode}
              className="w-full min-h-[44px] px-3.5 rounded-2xl bg-[#FFF6DC] border-2 border-[#EED9A1] border-b-[3px] text-[#6B4E16] text-xs font-bold flex items-center justify-center gap-2 hover:bg-[#FCEEC5] transition-colors whitespace-nowrap"
            >
              <Lock className={`w-4 h-4 ${isKingView ? 'text-[#46A87C]' : 'text-[#D6972A]'}`} />
              <span>{isKingView ? '학생 화면 전환 (잠금)' : '교사 화면 (잠금)'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full min-h-[40px] px-3.5 rounded-2xl text-[#8A7863] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#F5EFE0] hover:text-[#4A3B2C] whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>로그아웃</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        {/* Compact Mobile Top App Bar (52px height) */}
        <header className="lg:hidden sticky top-0 z-30 h-[52px] bg-[#FFFDF6] border-b-2 border-[#E5D9B8] px-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <KingdomFlag
              primary={kingdom.flagPrimary}
              secondary={kingdom.flagSecondary}
              pattern={kingdom.flagPattern}
              emblem={kingdom.flagEmblem}
              className="w-8 h-6"
            />
            <span className="text-base font-royal text-[#4A3B2C] truncate">{kingdom.name}</span>
            <span className="text-[11px] font-mono font-bold text-[#46A87C] shrink-0">{APP_VERSION}</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              aria-label="내 3D 캐릭터 프로필"
              className="rounded-full ring-2 ring-[#E5D9B8] hover:ring-[#46A87C] transition-all"
            >
              <AvatarBadge avatar={currentAvatar} size={32} />
            </button>
            {isOwnerKing && (
              <button
                type="button"
                onClick={isKingView ? handleSwitchToStudentMode : handleRequestTeacherMode}
                className="min-h-[36px] px-2.5 rounded-xl bg-[#FFF6DC] border border-[#EED9A1] text-[#6B4E16] text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{isKingView ? '잠그기' : '교사 화면'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              aria-label="로그아웃"
              className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#8A7863] hover:bg-[#F5EFE0]"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Teacher Locked Protection Notice Bar */}
        {isOwnerKing && !isKingView && (
          <div className="bg-[#52B2C9] text-white text-xs font-bold px-4 py-2 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 truncate">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">학생 보호 화면이에요. 교사 기능은 비밀번호로 잠겨 있어요.</span>
            </span>
            <button
              type="button"
              onClick={handleRequestTeacherMode}
              className="underline whitespace-nowrap shrink-0"
            >
              교사 잠금 해제
            </button>
          </div>
        )}

        {/* Main Workspace Container */}
        <main
          className={`flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 ${
            activeTab === 'home' ? 'pb-8 lg:pb-10' : 'pb-24 lg:pb-10'
          }`}
        >
          {activeTab === 'home' && (
            <KingdomHomeTab
              kingdom={kingdom}
              citizenCount={citizens.length}
              isKingView={isKingView}
              currentAvatar={currentAvatar}
              onNavigate={(tab) => setActiveTab(tab)}
              onNotify={showToast}
            />
          )}

          {activeTab === 'plaza' && (
            <Suspense
              fallback={
                <div className="storybook-card rounded-[28px] py-16 text-center space-y-2">
                  <div className="w-8 h-8 border-3 border-[#46A87C] border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-xs font-bold text-[#7D6B55]">3D 마을 광장 불러오는 중...</p>
                </div>
              }
            >
              <PlazaTab
                kingdom={kingdom}
                citizens={citizens}
                avatars={avatars}
                messages={plazaMessages}
                isKingView={isKingView}
                isOwnerKing={isOwnerKing}
                activeCitizen={activeCitizen}
                onNotify={showToast}
              />
            </Suspense>
          )}

          {activeTab === 'bulletin' && (
            <BulletinTab
              kingdom={kingdom}
              posts={bulletinPosts}
              isKingView={isKingView}
              onNotify={showToast}
            />
          )}

          {activeTab === 'citizens' && (
            <CitizensTab
              kingdom={kingdom}
              citizens={citizens}
              avatars={avatars}
              isKingView={isKingView}
              isOwnerKing={isOwnerKing}
              activeCitizen={activeCitizen}
              currentUid={user.uid}
              onOpenBulkReward={() => setBulkOpen(true)}
              onOpenProfile={() => setActiveTab('profile')}
              onNotify={showToast}
            />
          )}

          {activeTab === 'shop' && (
            <ShopAuctionTab
              kingdom={kingdom}
              citizens={citizens}
              ledger={ledger}
              shopItems={shopItems}
              coupons={coupons}
              auctions={auctions}
              isKingView={isKingView}
              activeCitizen={activeCitizen}
              onNotify={showToast}
            />
          )}

          {activeTab === 'law' && (
            <LawParliamentTab
              kingdom={kingdom}
              citizens={citizens}
              laws={laws}
              petitions={petitions}
              serviceRequests={serviceRequests}
              nextChapterNo={nextChapterNo}
              isKingView={isKingView}
              activeCitizen={activeCitizen}
              onNotify={showToast}
            />
          )}

          {activeTab === 'quests' && (
            <QuestsChronicleTab
              kingdom={kingdom}
              citizens={citizens}
              quests={quests}
              studentDailyQuests={studentDailyQuests}
              chronicles={chronicles}
              isKingView={isKingView}
              activeCitizen={activeCitizen}
              onNotify={showToast}
            />
          )}

          {activeTab === 'profile' && (
            <Suspense
              fallback={
                <div className="storybook-card rounded-[28px] py-16 text-center space-y-2">
                  <div className="w-8 h-8 border-3 border-[#46A87C] border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-xs font-bold text-[#7D6B55]">3D 캐릭터 스튜디오 불러오는 중...</p>
                </div>
              }
            >
              <ProfileStudioTab
                kingdom={kingdom}
                citizens={citizens}
                avatars={avatars}
                isKingView={isKingView}
                isOwnerKing={isOwnerKing}
                isCitizenLocked={isCitizenLocked}
                activeCitizen={activeCitizen}
                currentUid={user.uid}
                onSelectStudentCitizen={handleSelectStudentCitizen}
                onRequestTeacherUnlock={handleRequestTeacherMode}
                onNotify={showToast}
              />
            </Suspense>
          )}
        </main>
      </div>

      {/* Fixed Mobile Bottom Tab Bar (hidden on Kingdom home map since menus are clickable in the scene) */}
      {activeTab !== 'home' && (
        <nav
          aria-label="하단 주 메뉴"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FFFDF6] border-t-2 border-[#E5D9B8] pb-safe"
        >
          <div className="grid grid-cols-8 h-[60px] items-center px-0.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-2xl mx-0.5 transition-all ${
                    active
                      ? 'bg-[#E8F7EE] text-[#328560]'
                      : 'text-[#8E7D68] hover:text-[#4A3B2C]'
                  }`}
                >
                  <Icon className="w-[19px] h-[19px]" strokeWidth={active ? 2.4 : 1.9} />
                  <span className={`text-[10px] tracking-tight ${active ? 'font-bold' : 'font-medium'}`}>
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* 30-Second Bulk Currency Drawer */}
      {isKingView && (
        <BulkRewardSheet
          open={bulkOpen}
          onClose={() => setBulkOpen(false)}
          kingdom={kingdom}
          citizens={citizens}
          onDone={showToast}
        />
      )}

      {/* Teacher 4-Digit PIN Lock Modal */}
      {isOwnerKing && (
        <TeacherPinModal
          open={pinModalOpen}
          expectedPinHash={kingdom.teacherPinHash}
          onClose={() => setPinModalOpen(false)}
          onSuccess={handlePinUnlock}
        />
      )}

      {/* Animal Crossing Cozy Toast Banner */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#4A3B2C] text-[#FFFDF6] border-2 border-[#E5D9B8] text-xs font-bold px-4 py-2.5 rounded-2xl shadow-lg max-w-[90vw] truncate"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ClassKingdomApp />
    </ErrorBoundary>
  );
}
