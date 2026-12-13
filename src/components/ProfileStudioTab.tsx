import { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Check,
  Crown,
  Dices,
  Hand,
  KeyRound,
  Lock,
  Save,
  ShieldCheck,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import {
  createDefaultDuckAvatar,
  createDefaultKingAvatar,
  getMinistryInfo,
  getNobleRank,
  type AvatarAccessory,
  type AvatarCrownStyle,
  type AvatarEyeShape,
  type AvatarEyeSize,
  type AvatarGender,
  type AvatarHairStyle,
  type AvatarMouthShape,
  type AvatarNoseShape,
  type AvatarOutfitStyle,
  type AvatarProfile,
  type Citizen,
  type Kingdom,
} from '../types/kingdom';
import { saveAvatarProfile, updateTeacherPinHash } from '../services/kingdomService';
import { hashTeacherPin, isValidTeacherPin, verifyTeacherPin } from '../utils/teacherPin';
import { Avatar3DCanvas } from './Avatar3DCanvas';
import { AvatarBadge } from './AvatarBadge';

interface ProfileStudioTabProps {
  kingdom: Kingdom;
  citizens: Citizen[];
  avatars: AvatarProfile[];
  isKingView: boolean;
  isOwnerKing: boolean;
  isCitizenLocked: boolean;
  activeCitizen: Citizen | null;
  currentUid: string;
  onSelectStudentCitizen: (citizenId: string) => void | Promise<void>;
  onRequestTeacherUnlock: () => void;
  onNotify: (msg: string) => void;
}

const GENDER_OPTIONS: Array<{ id: AvatarGender; label: string }> = [
  { id: 'female', label: '여자' },
  { id: 'male', label: '남자' },
  { id: 'neutral', label: '중성' },
];

const EYE_SIZE_OPTIONS: Array<{ id: AvatarEyeSize; label: string }> = [
  { id: 'small', label: '작게' },
  { id: 'medium', label: '보통' },
  { id: 'large', label: '크게' },
];

const HUMAN_SKIN_SWATCHES = [
  { name: '복숭아', hex: '#FFE3CC' },
  { name: '살구', hex: '#FFD4B2' },
  { name: '아이보리', hex: '#FFF0DF' },
  { name: '따뜻한 꿀', hex: '#F1BE95' },
  { name: '구릿빛', hex: '#D89A6E' },
  { name: '코코아', hex: '#B4744B' },
];

const DUCK_FEATHER_SWATCHES = [
  { name: '병아리 노랑', hex: '#FFE066' },
  { name: '크림 화이트', hex: '#FFF8E7' },
  { name: '밀크티', hex: '#F5D4A0' },
  { name: '숲 민트', hex: '#A8E6CF' },
  { name: '복숭아', hex: '#FFB7B2' },
  { name: '소다 하늘', hex: '#A2D2FF' },
  { name: '라벤더', hex: '#D6C2FF' },
  { name: '연두 새싹', hex: '#C9EB9B' },
];

const HUMAN_EYE_SHAPES: Array<{ id: AvatarEyeShape; label: string }> = [
  { id: 'sparkle', label: '반짝 눈' },
  { id: 'round', label: '동그란 눈' },
  { id: 'happy', label: '눈웃음' },
  { id: 'sleepy', label: '나른한 눈' },
  { id: 'starry', label: '별빛 눈' },
  { id: 'cat', label: '고양이 눈' },
  { id: 'wink', label: '윙크' },
];

const DUCK_EYE_SHAPES: Array<{ id: AvatarEyeShape; label: string }> = [
  { id: 'round', label: '동그란 눈' },
  { id: 'sparkle', label: '반짝 눈' },
  { id: 'happy', label: '눈웃음' },
  { id: 'sleepy', label: '나른한 눈' },
  { id: 'starry', label: '별빛 눈' },
  { id: 'wink', label: '윙크' },
];

const HUMAN_NOSE_SHAPES: Array<{ id: AvatarNoseShape; label: string }> = [
  { id: 'triangle', label: '동숲 세모코' },
  { id: 'button', label: '단추 코' },
  { id: 'round', label: '동글 코' },
  { id: 'peach', label: '복숭아 코' },
];

const DUCK_NOSE_SHAPES: Array<{ id: AvatarNoseShape; label: string }> = [
  { id: 'classic_flat', label: '기본 오리부리' },
  { id: 'chubby_round', label: '통통 둥근부리' },
  { id: 'cute_tiny', label: '아기 작은부리' },
  { id: 'wide_smile', label: '넓은 웃는부리' },
];

const HUMAN_MOUTH_SHAPES: Array<{ id: AvatarMouthShape; label: string }> = [
  { id: 'smile', label: '방긋 미소' },
  { id: 'cat_w', label: '고양이 입' },
  { id: 'open_happy', label: '활짝 웃음' },
  { id: 'o_cute', label: '오~ 입' },
  { id: 'grin', label: '씨익' },
  { id: 'gentle', label: '온화한 미소' },
];

const DUCK_MOUTH_SHAPES: Array<{ id: AvatarMouthShape; label: string }> = [
  { id: 'smile', label: '방긋 미소' },
  { id: 'happy_open', label: '활짝 꽥꽥' },
  { id: 'w_beak', label: 'w 부리' },
  { id: 'whistle', label: '휘파람' },
  { id: 'grin', label: '씨익' },
  { id: 'shy', label: '수줍은 입' },
];

const HUMAN_HAIR_STYLES: Array<{ id: AvatarHairStyle; label: string }> = [
  { id: 'short_fluffy', label: '폭신 숏컷' },
  { id: 'bob', label: '단발 보브' },
  { id: 'pigtails', label: '양갈래' },
  { id: 'ponytail', label: '포니테일' },
  { id: 'curly', label: '곱슬 파마' },
  { id: 'prince_part', label: '왕자 가르마' },
];

const HAIR_COLOR_SWATCHES = [
  { name: '코코아 밤색', hex: '#5B3A29' },
  { name: '까만 머리', hex: '#2D2624' },
  { name: '꿀 금발', hex: '#E6B85C' },
  { name: '당근 오렌지', hex: '#D9723B' },
  { name: '딸기 핑크', hex: '#E888A4' },
  { name: '밀크 애쉬', hex: '#9A8C7D' },
  { name: '포레스트 민트', hex: '#4D9B7E' },
  { name: '소다 블루', hex: '#5A9BD5' },
  { name: '라벤더', hex: '#9478C9' },
];

const ROYAL_OUTFIT_STYLES: Array<{ id: AvatarOutfitStyle; label: string; desc: string }> = [
  { id: 'royal_robe', label: '국왕 망토 예복', desc: '하얀 퍼 장식과 황금 단추' },
  { id: 'prince_tunic', label: '왕자 튜닉', desc: '황금 어깨띠와 깔끔한 튜닉' },
  { id: 'queen_gown', label: '여왕 드레스', desc: '풍성한 스커트와 허리 리본' },
  { id: 'knight_cloak', label: '기사단 망토', desc: '금빛 흉갑과 휘날리는 망토' },
  { id: 'imperial_cape', label: '황제 대례복', desc: '화려한 금빛 술과 대망토' },
];

const ROYAL_OUTFIT_COLORS = [
  { name: '로열 루비', hex: '#C93B4B' },
  { name: '숲 에메랄드', hex: '#348864' },
  { name: '사파이어 블루', hex: '#3777A8' },
  { name: '황실 퍼플', hex: '#7C57A8' },
  { name: '꿀 골드', hex: '#D6972A' },
  { name: '로즈 핑크', hex: '#D96D8C' },
  { name: '크림 화이트', hex: '#F3ECE0' },
  { name: '미드나잇', hex: '#374863' },
];

const CROWN_STYLES: Array<{ id: AvatarCrownStyle; label: string }> = [
  { id: 'classic_gold', label: '클래식 황금 왕관' },
  { id: 'mini_tiara', label: '미니 티아라' },
  { id: 'imperial_orb', label: '황제 보주 왕관' },
  { id: 'flower_crown', label: '숲속 들꽃 화관' },
  { id: 'star_diadem', label: '별빛 왕관' },
  { id: 'none', label: '왕관 벗기' },
];

const HUMAN_ACCESSORIES: Array<{ id: AvatarAccessory; label: string }> = [
  { id: 'none', label: '없음' },
  { id: 'round_glasses', label: '동글 안경' },
  { id: 'monocle', label: '모노클' },
  { id: 'star_shades', label: '별 선글라스' },
  { id: 'scarf', label: '포근 목도리' },
  { id: 'flower_pin', label: '들꽃 핀' },
];

const DUCK_OUTFIT_STYLES: Array<{ id: AvatarOutfitStyle; label: string }> = [
  { id: 'nook_sweater', label: '너굴 니트' },
  { id: 'overall_denim', label: '데님 멜빵바지' },
  { id: 'sailor_shirt', label: '마린 세일러' },
  { id: 'hoodie', label: '포근 후드티' },
  { id: 'ribbon_dress', label: '리본 원피스' },
  { id: 'explorer_vest', label: '탐험가 조끼' },
];

const DUCK_OUTFIT_COLORS = [
  { name: '숲 민트', hex: '#46A87C' },
  { name: '바다 하늘', hex: '#52B2C9' },
  { name: '딸기 코랄', hex: '#E87575' },
  { name: '꿀 머스타드', hex: '#F2B63D' },
  { name: '라벤더', hex: '#8A78C9' },
  { name: '귤 오렌지', hex: '#F29C6B' },
  { name: '사쿠라 핑크', hex: '#F29CB8' },
  { name: '데님 블루', hex: '#4F74A8' },
];

const DUCK_ACCESSORIES: Array<{ id: AvatarAccessory; label: string }> = [
  { id: 'none', label: '없음' },
  { id: 'leaf_hat', label: '나뭇잎 모자' },
  { id: 'round_glasses', label: '동글 안경' },
  { id: 'beret', label: '화가 베레모' },
  { id: 'ribbon_bow', label: '왕리본' },
  { id: 'flower_pin', label: '들꽃 핀' },
  { id: 'scarf', label: '포근 목도리' },
  { id: 'star_shades', label: '별 선글라스' },
  { id: 'backpack', label: '도토리 가방' },
];

type HumanTab = 'face' | 'hair' | 'outfit' | 'crown';
type DuckTab = 'basic' | 'face' | 'style';

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function ProfileStudioTab({
  kingdom,
  citizens,
  avatars,
  isKingView,
  isOwnerKing,
  isCitizenLocked,
  activeCitizen,
  currentUid,
  onSelectStudentCitizen,
  onRequestTeacherUnlock,
  onNotify,
}: ProfileStudioTabProps) {
  const [teacherMode, setTeacherMode] = useState<'king' | 'students'>('king');
  const [selectedDuckCitizenId, setSelectedDuckCitizenId] = useState<string>(
    activeCitizen?.id ?? citizens[0]?.id ?? ''
  );
  const [pendingClaimId, setPendingClaimId] = useState<string>('');
  const [claiming, setClaiming] = useState(false);
  const [humanTab, setHumanTab] = useState<HumanTab>('face');
  const [duckTab, setDuckTab] = useState<DuckTab>('basic');
  const [cameraPreset, setCameraPreset] = useState<'full' | 'face'>('full');
  const [bounceTrigger, setBounceTrigger] = useState(0);
  const [saving, setSaving] = useState(false);

  // Teacher PIN change form state (visible in Teacher Profile)
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinSuccess, setPinSuccess] = useState('');
  const [savingPin, setSavingPin] = useState(false);

  // Sync selected citizen for student mode or when list updates
  useEffect(() => {
    if (!isKingView && activeCitizen?.id) {
      setSelectedDuckCitizenId(activeCitizen.id);
    } else if (!selectedDuckCitizenId && citizens[0]?.id) {
      setSelectedDuckCitizenId(citizens[0].id);
    }
  }, [isKingView, activeCitizen?.id, citizens, selectedDuckCitizenId]);

  const avatarMap = useMemo(() => {
    const map = new Map<string, AvatarProfile>();
    for (const av of avatars) {
      map.set(av.id, av);
    }
    return map;
  }, [avatars]);

  const editingKing = isKingView && teacherMode === 'king';
  const targetCitizen = useMemo(() => {
    if (editingKing) return null;
    if (!isKingView) return activeCitizen;
    return citizens.find((c) => c.id === selectedDuckCitizenId) ?? citizens[0] ?? null;
  }, [editingKing, isKingView, activeCitizen, citizens, selectedDuckCitizenId]);

  const resolvedSavedAvatar = useMemo<{ profile: AvatarProfile; exists: boolean } | null>(() => {
    if (editingKing) {
      const existing = avatarMap.get('king');
      if (existing) return { profile: existing, exists: true };
      return { profile: createDefaultKingAvatar(currentUid), exists: false };
    }
    if (!targetCitizen) return null;
    const docId = `citizen_${targetCitizen.id}`;
    const existing = avatarMap.get(docId);
    if (existing) return { profile: existing, exists: true };
    const seedIdx = Math.max(0, citizens.findIndex((c) => c.id === targetCitizen.id));
    return { profile: createDefaultDuckAvatar(targetCitizen.id, seedIdx), exists: false };
  }, [editingKing, targetCitizen, avatarMap, currentUid, citizens]);

  const [draft, setDraft] = useState<AvatarProfile>(() =>
    resolvedSavedAvatar?.profile ?? createDefaultKingAvatar(currentUid)
  );
  const [dirty, setDirty] = useState(false);

  // Reset draft whenever target character changes or saved doc refreshes while clean
  const targetKey = resolvedSavedAvatar?.profile.id ?? 'none';
  useEffect(() => {
    if (resolvedSavedAvatar) {
      setDraft(resolvedSavedAvatar.profile);
      setDirty(false);
    }
  }, [targetKey, resolvedSavedAvatar?.exists]);

  // Ownership & lock check:
  // - Teacher unlocked (isKingView): can edit King human avatar and any student duck
  // - Teacher device locked in student-safe mode (isOwnerKing && !isKingView): read-only preview
  // - Logged-in student (!isOwnerKing): can ONLY edit their own linked duck (linkedUid === currentUid)
  const canEdit = isKingView
    ? true
    : !isOwnerKing && Boolean(targetCitizen && targetCitizen.linkedUid === currentUid);

  const unclaimedCitizens = useMemo(
    () => citizens.filter((c) => !c.linkedUid),
    [citizens]
  );

  const handleConfirmClaim = async () => {
    if (!pendingClaimId || claiming) return;
    setClaiming(true);
    try {
      await onSelectStudentCitizen(pendingClaimId);
      setPendingClaimId('');
    } finally {
      setClaiming(false);
    }
  };

  const updateDraft = <K extends keyof AvatarProfile>(key: K, value: AvatarProfile[K]) => {
    if (!canEdit) return;
    setDraft((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    setBounceTrigger((n) => n + 1);
  };

  const handleRandomize = () => {
    if (!canEdit) return;
    if (draft.species === 'human') {
      setDraft((prev) => ({
        ...prev,
        gender: pickRandom(GENDER_OPTIONS).id,
        baseColor: pickRandom(HUMAN_SKIN_SWATCHES).hex,
        eyeSize: pickRandom(EYE_SIZE_OPTIONS).id,
        eyeShape: pickRandom(HUMAN_EYE_SHAPES).id,
        noseShape: pickRandom(HUMAN_NOSE_SHAPES).id,
        mouthShape: pickRandom(HUMAN_MOUTH_SHAPES).id,
        hairStyle: pickRandom(HUMAN_HAIR_STYLES).id,
        hairColor: pickRandom(HAIR_COLOR_SWATCHES).hex,
        outfitStyle: pickRandom(ROYAL_OUTFIT_STYLES).id,
        outfitColor: pickRandom(ROYAL_OUTFIT_COLORS).hex,
        crownStyle: pickRandom(CROWN_STYLES.filter((c) => c.id !== 'none')).id,
        accessory: pickRandom(HUMAN_ACCESSORIES).id,
      }));
    } else {
      setDraft((prev) => ({
        ...prev,
        gender: pickRandom(GENDER_OPTIONS).id,
        baseColor: pickRandom(DUCK_FEATHER_SWATCHES).hex,
        eyeSize: pickRandom(EYE_SIZE_OPTIONS).id,
        eyeShape: pickRandom(DUCK_EYE_SHAPES).id,
        noseShape: pickRandom(DUCK_NOSE_SHAPES).id,
        mouthShape: pickRandom(DUCK_MOUTH_SHAPES).id,
        outfitStyle: pickRandom(DUCK_OUTFIT_STYLES).id,
        outfitColor: pickRandom(DUCK_OUTFIT_COLORS).hex,
        accessory: pickRandom(DUCK_ACCESSORIES).id,
      }));
    }
    setDirty(true);
    setBounceTrigger((n) => n + 1);
  };

  const handleSave = async () => {
    if (!canEdit || !resolvedSavedAvatar) return;
    setSaving(true);
    try {
      await saveAvatarProfile(kingdom.id, draft, resolvedSavedAvatar.exists);
      setDirty(false);
      setBounceTrigger((n) => n + 1);
      onNotify(
        editingKing
          ? '국왕 3D 캐릭터 프로필이 저장되었어요!'
          : `${targetCitizen?.nickname ?? '학생'} 오리 캐릭터가 저장되었어요!`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleChangeTeacherPin = async () => {
    setPinError('');
    setPinSuccess('');
    if (!isValidTeacherPin(currentPin)) {
      setPinError('현재 비밀번호 숫자 4자리를 입력해 주세요.');
      return;
    }
    if (!isValidTeacherPin(newPin)) {
      setPinError('새 비밀번호는 숫자 4자리로 입력해 주세요.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinError('새 비밀번호와 확인 번호가 서로 달라요.');
      return;
    }
    if (currentPin === newPin) {
      setPinError('현재와 다른 새 4자리 비밀번호를 입력해 주세요.');
      return;
    }

    setSavingPin(true);
    try {
      const ok = await verifyTeacherPin(currentPin, kingdom.teacherPinHash);
      if (!ok) {
        setPinError('현재 교사 비밀번호가 올바르지 않아요.');
        return;
      }
      const nextHash = await hashTeacherPin(newPin);
      await updateTeacherPinHash(kingdom.id, nextHash);
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setPinSuccess('교사 화면 비밀번호가 변경되었어요! 다음 잠금 해제부터 새 비밀번호가 적용됩니다.');
      onNotify('교사 화면 비밀번호가 변경되었어요!');
    } finally {
      setSavingPin(false);
    }
  };

  const isHuman = draft.species === 'human';
  const targetRank = targetCitizen ? getNobleRank(targetCitizen.lifetimeEarned) : null;
  const targetMinistry = targetCitizen ? getMinistryInfo(targetCitizen.ministry) : null;

  return (
    <div className="space-y-5">
      {/* Top Studio Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-[#46A87C]">동물의 숲 3D 아바타 스튜디오</p>
          <h2 className="text-2xl font-royal text-[#4A3B2C] leading-tight">
            {isKingView ? '교사(국왕) & 학생 오리 프로필' : '내 오리 주민 3D 캐릭터 꾸미기'}
          </h2>
        </div>

        {isKingView ? (
          <div className="flex items-center gap-1.5 p-1 bg-[#EAE2C9] rounded-2xl w-full sm:w-fit">
            <button
              type="button"
              onClick={() => setTeacherMode('king')}
              className={`flex-1 sm:flex-none min-h-[40px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                teacherMode === 'king'
                  ? 'bg-[#FFFDF6] text-[#328560] shadow-xs'
                  : 'text-[#7D6B55] hover:text-[#4A3B2C]'
              }`}
            >
              <Crown className="w-3.5 h-3.5 text-[#E5A93B]" />
              <span>내 국왕 캐릭터 (사람)</span>
            </button>
            <button
              type="button"
              onClick={() => setTeacherMode('students')}
              className={`flex-1 sm:flex-none min-h-[40px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                teacherMode === 'students'
                  ? 'bg-[#FFFDF6] text-[#328560] shadow-xs'
                  : 'text-[#7D6B55] hover:text-[#4A3B2C]'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-[#52B2C9]" />
              <span>학생 오리 도감 ({citizens.length})</span>
            </button>
          </div>
        ) : isOwnerKing ? (
          <div className="flex items-center gap-2 flex-wrap">
            {citizens.length > 0 && (
              <select
                aria-label="학생 오리 미리보기 선택"
                value={activeCitizen?.id ?? ''}
                onChange={(e) => onSelectStudentCitizen(e.target.value)}
                className="min-h-[42px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-[#FFFDF6] text-xs font-bold text-[#4A3B2C]"
              >
                {citizens.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.seatNo}번 {c.nickname} (미리보기)
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={onRequestTeacherUnlock}
              className="min-h-[42px] px-3.5 rounded-2xl bg-[#FFF6DC] border-2 border-[#EED9A1] text-[#6B4E16] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#FCEEC5] whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5 text-[#D6972A]" />
              <span>교사 잠금 해제</span>
            </button>
          </div>
        ) : isCitizenLocked && activeCitizen ? (
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-[#E8F7EE] border-2 border-[#B5E2C9] text-[#286C4D] text-xs font-bold">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              {activeCitizen.seatNo}번 {activeCitizen.nickname} · 내 오리 전용
            </span>
          </div>
        ) : null}
      </div>

      {/* Shared Classroom Screen Read-Only Notice */}
      {isOwnerKing && !isKingView && (
        <div className="p-3.5 rounded-2xl bg-[#FFF8E3] border-2 border-[#EED9A1] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 text-xs text-[#6B4E16] font-bold">
            <Lock className="w-4 h-4 text-[#D6972A] shrink-0" />
            <span>
              학생 보호 화면에서는 3D 캐릭터를 수정할 수 없어요. 교사 비밀번호로 잠금을 해제하거나, 학생 계정으로 로그인하면 본인 오리만 꾸밀 수 있어요.
            </span>
          </div>
          <button
            type="button"
            onClick={onRequestTeacherUnlock}
            className="shrink-0 min-h-[38px] px-3 rounded-xl bg-[#46A87C] text-white text-xs font-bold hover:bg-[#3A966C] whitespace-nowrap"
          >
            비밀번호 입력
          </button>
        </div>
      )}

      {/* Teacher's Student Duck Roster Strip */}
      {isKingView && teacherMode === 'students' && (
        <section className="storybook-card rounded-[26px] p-3.5">
          {citizens.length === 0 ? (
            <p className="text-xs text-[#7D6B55] text-center py-4">
              아직 등록된 학생 오리 주민이 없어요. 시민 탭에서 학생을 추가해 보세요!
            </p>
          ) : (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {citizens.map((c, idx) => {
                const av = avatarMap.get(`citizen_${c.id}`) ?? createDefaultDuckAvatar(c.id, idx);
                const selected = targetCitizen?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedDuckCitizenId(c.id)}
                    className={`shrink-0 min-h-[60px] px-3 py-2 rounded-2xl border-2 flex items-center gap-2.5 transition-all ${
                      selected
                        ? 'bg-[#E8F7EE] border-[#46A87C] text-[#286C4D]'
                        : 'bg-[#FFFDF6] border-[#EDE3C8] text-[#4A3B2C] hover:bg-[#F7F2E3]'
                    }`}
                  >
                    <AvatarBadge avatar={av} size={38} />
                    <div className="text-left">
                      <p className="text-xs font-bold leading-tight whitespace-nowrap">{c.nickname}</p>
                      <p className="text-[10px] text-[#7D6B55] whitespace-nowrap">
                        {c.seatNo}번 · 오리
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Main Studio Workspace */}
      {!resolvedSavedAvatar ? (
        !isOwnerKing ? (
          <section className="storybook-card rounded-[28px] p-6 sm:p-8 max-w-xl mx-auto space-y-5">
            <div className="text-center space-y-1.5">
              <div className="w-12 h-12 rounded-2xl bg-[#E8F7EE] border-2 border-[#B5E2C9] text-[#286C4D] flex items-center justify-center mx-auto">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-royal text-[#4A3B2C]">내 오리 캐릭터 연결하기</h3>
              <p className="text-xs text-[#7D6B55] leading-relaxed">
                본인의 번호와 닉네임을 선택해 연결해 주세요. 한 번 연결하면 <strong>내 오리 캐릭터만</strong> 꾸밀 수 있어요!
              </p>
            </div>

            {unclaimedCitizens.length === 0 ? (
              <p className="text-xs text-[#7D6B55] text-center py-6 bg-[#FAF5E6] rounded-2xl">
                연결 가능한 오리 주민이 없어요. 선생님께 내 닉네임 등록 또는 연결 해제를 요청해 주세요.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1">
                  {unclaimedCitizens.map((c) => {
                    const idx = Math.max(0, citizens.findIndex((x) => x.id === c.id));
                    const av = avatarMap.get(`citizen_${c.id}`) ?? createDefaultDuckAvatar(c.id, idx);
                    const picked = pendingClaimId === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setPendingClaimId(c.id)}
                        className={`p-2.5 rounded-2xl border-2 flex items-center gap-2 text-left transition-all ${
                          picked
                            ? 'bg-[#E8F7EE] border-[#46A87C] text-[#286C4D]'
                            : 'bg-[#FFFDF6] border-[#ECE2C8] text-[#4A3B2C] hover:bg-[#FAF5E8]'
                        }`}
                      >
                        <AvatarBadge avatar={av} size={34} />
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{c.nickname}</p>
                          <p className="text-[10px] text-[#7D6B55]">{c.seatNo}번</p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={!pendingClaimId || claiming}
                  onClick={handleConfirmClaim}
                  className="w-full min-h-[48px] rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-sm font-bold hover:bg-[#3A966C] disabled:opacity-45"
                >
                  {claiming ? '연결 중...' : '이 오리를 내 캐릭터로 연결하기'}
                </button>
              </>
            )}
          </section>
        ) : (
          <section className="storybook-card rounded-[28px] p-8 text-center space-y-2">
            <p className="text-base font-royal text-[#4A3B2C]">꾸밀 오리 주민을 먼저 골라 주세요</p>
            <p className="text-xs text-[#7D6B55]">
              위쪽 목록에서 학생 오리 주민을 선택하면 3D 캐릭터를 확인할 수 있어요.
            </p>
          </section>
        )
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: 3D Animal Crossing Island Stage */}
          <section className="lg:col-span-6 storybook-card rounded-[28px] p-3.5 sm:p-4 space-y-3.5">
            {/* 3D Canvas Box (No backdrop-filter over WebGL!) */}
            <div className="relative h-[340px] sm:h-[410px] lg:h-[460px] w-full rounded-[22px] overflow-hidden border-2 border-[#BCE0E8] bg-[#D9F1F6]">
              <Avatar3DCanvas
                avatar={draft}
                cameraPreset={cameraPreset}
                bounceTrigger={bounceTrigger}
              />

              {/* Top-left Solid Identity Badge */}
              <div className="absolute top-3 left-3 flex items-center gap-2 bg-[#FFFDF6] border-2 border-[#E5D9B8] px-3 py-1.5 rounded-2xl shadow-xs">
                {isHuman ? (
                  <Crown className="w-4 h-4 text-[#E5A93B] shrink-0" />
                ) : (
                  <Sparkles className="w-4 h-4 text-[#46A87C] shrink-0" />
                )}
                <div className="leading-tight">
                  <p className="text-xs font-royal text-[#4A3B2C]">
                    {isHuman ? kingdom.kingTitle : targetCitizen?.nickname}
                  </p>
                  <p className="text-[10px] font-bold text-[#7D6B55]">
                    {isHuman
                      ? '교사 · 사람 국왕'
                      : `${targetRank?.title ?? '평민'} · ${targetMinistry?.shortLabel ?? '시민'} 오리`}
                  </p>
                </div>
              </div>

              {/* Top-right Solid Camera & Pose Actions */}
              <div className="absolute top-3 right-3 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCameraPreset((p) => (p === 'full' ? 'face' : 'full'))}
                  className="min-h-[38px] px-2.5 rounded-xl bg-[#FFFDF6] border-2 border-[#E5D9B8] text-[#4A3B2C] text-[11px] font-bold flex items-center gap-1 hover:bg-[#F7F1DF] active:scale-[0.97]"
                >
                  <Camera className="w-3.5 h-3.5 text-[#52B2C9]" />
                  <span>{cameraPreset === 'full' ? '얼굴 확대' : '전신 보기'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBounceTrigger((n) => n + 1)}
                  aria-label="캐릭터 인사하기"
                  className="min-h-[38px] min-w-[38px] rounded-xl bg-[#FFFDF6] border-2 border-[#E5D9B8] text-[#4A3B2C] flex items-center justify-center hover:bg-[#F7F1DF] active:scale-[0.97]"
                >
                  <Hand className="w-4 h-4 text-[#E5A93B]" />
                </button>
                {canEdit && (
                  <button
                    type="button"
                    onClick={handleRandomize}
                    aria-label="랜덤 꾸미기"
                    className="min-h-[38px] min-w-[38px] rounded-xl bg-[#FFFDF6] border-2 border-[#E5D9B8] text-[#4A3B2C] flex items-center justify-center hover:bg-[#F7F1DF] active:scale-[0.97]"
                  >
                    <Dices className="w-4 h-4 text-[#46A87C]" />
                  </button>
                )}
              </div>

              {/* Bottom Drag Hint */}
              <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 bg-[#FFFDF6] border border-[#E5D9B8] px-3 py-1 rounded-full text-[11px] font-semibold text-[#7D6B55] whitespace-nowrap">
                화면을 드래그해서 360° 돌려보세요
              </div>
            </div>

            {/* Bio & Save Controls */}
            <div className="space-y-2.5">
              <div>
                <label className="block text-xs font-bold text-[#6E5C49] mb-1">
                  주민 여권 한 줄 인사
                </label>
                <input
                  type="text"
                  maxLength={80}
                  disabled={!canEdit}
                  value={draft.bio}
                  onChange={(e) => {
                    if (!canEdit) return;
                    setDraft((prev) => ({ ...prev, bio: e.target.value }));
                    setDirty(true);
                  }}
                  placeholder={isHuman ? '예: 우리 반 숲속 왕국에 온 걸 환영해요!' : '예: 꽥꽥! 오늘도 즐거운 하루 보내요!'}
                  className="w-full min-h-[44px] px-3.5 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm text-[#4A3B2C] focus:outline-none focus:border-[#46A87C] disabled:bg-[#F7F3E7] disabled:text-[#8A7863]"
                />
              </div>

              <div className="flex items-center gap-2.5">
                {canEdit ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSave}
                    className="flex-1 min-h-[50px] px-4 rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#3A966C] active:scale-[0.98] transition-all disabled:opacity-50"
                  >
                    {saving ? (
                      <span>저장 중...</span>
                    ) : dirty ? (
                      <>
                        <Save className="w-4 h-4" />
                        <span>3D 캐릭터 프로필 저장하기</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>프로필 저장 완료 (다시 저장)</span>
                      </>
                    )}
                  </button>
                ) : (
                  <div className="flex-1 min-h-[48px] px-4 rounded-2xl bg-[#F2ECE0] border-2 border-[#E5D9B8] text-[#7D6B55] text-xs font-bold flex items-center justify-center gap-1.5">
                    <Lock className="w-4 h-4" />
                    <span>읽기 전용 미리보기 (본인 계정 또는 교사 잠금 해제 후 수정 가능)</span>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Right: Categorized Animal Crossing Dressing Panel */}
          <section className={`lg:col-span-6 storybook-card rounded-[28px] p-4 sm:p-5 space-y-5 ${!canEdit ? 'opacity-70 pointer-events-none select-none' : ''}`}>
            {isHuman ? (
              <>
                {/* Human (Teacher King) Category Tabs */}
                <div className="grid grid-cols-4 gap-1.5 p-1 bg-[#EFE7D2] rounded-2xl">
                  {(
                    [
                      { id: 'face', label: '얼굴·성별' },
                      { id: 'hair', label: '머리 모양' },
                      { id: 'outfit', label: '왕 옷' },
                      { id: 'crown', label: '왕관·소품' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setHumanTab(t.id);
                        setCameraPreset(t.id === 'outfit' ? 'full' : t.id === 'face' || t.id === 'hair' ? 'face' : 'full');
                      }}
                      className={`min-h-[40px] rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                        humanTab === t.id
                          ? 'bg-[#FFFDF6] text-[#328560] shadow-xs'
                          : 'text-[#7D6B55] hover:text-[#4A3B2C]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {humanTab === 'face' && (
                  <div className="space-y-4">
                    {/* Gender */}
                    <div>
                      <p className="text-xs font-bold text-[#6E5C49] mb-2">성별</p>
                      <div className="grid grid-cols-3 gap-2">
                        {GENDER_OPTIONS.map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => updateDraft('gender', g.id)}
                            className={`min-h-[42px] rounded-2xl border-2 text-xs font-bold transition-all ${
                              draft.gender === g.id
                                ? 'bg-[#E8F7EE] border-[#46A87C] text-[#286C4D]'
                                : 'bg-white border-[#ECE2C8] text-[#5C4C3A] hover:bg-[#FAF5E8]'
                            }`}
                          >
                            {g.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Skin Color */}
                    <div>
                      <p className="text-xs font-bold text-[#6E5C49] mb-2">피부 톤</p>
                      <div className="flex flex-wrap gap-2.5">
                        {HUMAN_SKIN_SWATCHES.map((sw) => (
                          <button
                            key={sw.hex}
                            type="button"
                            onClick={() => updateDraft('baseColor', sw.hex)}
                            aria-label={sw.name}
                            title={sw.name}
                            className={`w-10 h-10 rounded-full border-3 transition-transform ${
                              draft.baseColor === sw.hex
                                ? 'border-[#46A87C] scale-110 ring-2 ring-[#46A87C]/30'
                                : 'border-white shadow-xs'
                            }`}
                            style={{ backgroundColor: sw.hex }}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Eye Size */}
                    <div>
                      <p className="text-xs font-bold text-[#6E5C49] mb-2">눈 크기</p>
                      <div className="grid grid-cols-3 gap-2">
                        {EYE_SIZE_OPTIONS.map((es) => (
                          <button
                            key={es.id}
                            type="button"
                            onClick={() => updateDraft('eyeSize', es.id)}
                            className={`min-h-[40px] rounded-2xl border-2 text-xs font-bold ${
                              draft.eyeSize === es.id
                                ? 'bg-[#E8F7EE] border-[#46A87C] text-[#286C4D]'
                                : 'bg-white border-[#ECE2C8] text-[#5C4C3A]'
                            }`}
                          >
                            {es.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Eye Shape */}
                    <div>
                      <p className="text-xs font-bold text-[#6E5C49] mb-2">눈 모양</p>
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                        {HUMAN_EYE_SHAPES.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateDraft('eyeShape', opt.id)}
                            className={`min-h-[40px] px-2 rounded-2xl border-2 text-xs font-bold whitespace-nowrap ${
                              draft.eyeShape === opt.id
                                ? 'bg-[#E8F7EE] border-[#46A87C] text-[#286C4D]'
                                : 'bg-white border-[#ECE2C8] text-[#5C4C3A]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Nose Shape */}
                    <div>
                      <p className="text-xs font-bold text-[#6E5C49] mb-2">코 모양</p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {HUMAN_NOSE_SHAPES.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateDraft('noseShape', opt.id)}
                            className={`min-h-[40px] px-2 rounded-2xl border-2 text-xs font-bold whitespace-nowrap ${
                              draft.noseShape === opt.id
                                ? 'bg-[#E8F7EE] border-[#46A87C] text-[#286C4D]'
                                : 'bg-white border-[#ECE2C8] text-[#5C4C3A]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Mouth Shape */}
                    <div>
                      <p className="text-xs font-bold text-[#6E5C49] mb-2">입 모양</p>
                      <div className="grid grid-cols-3 gap-2">
                        {HUMAN_MOUTH_SHAPES.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateDraft('mouthShape', opt.id)}
                            className={`min-h-[40px] px-2 rounded-2xl border-2 text-xs font-bold whitespace-nowrap ${
                              draft.mouthShape === opt.id
                                ? 'bg-[#E8F7EE] border-[#46A87C] text-[#286C4D]'
                                : 'bg-white border-[#ECE2C8] text-[#5C4C3A]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {humanTab === 'hair' && (
                  <div className="space-y-5">
                    <div>
                      <p className="text-xs font-bold text-[#6E5C49] mb-2">머리 모양</p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {HUMAN_HAIR_STYLES.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateDraft('hairStyle', opt.id)}
                            className={`min-h-[48px] px-3 rounded-2xl border-2 text-xs font-bold ${
                              draft.hairStyle === opt.id
                                ? 'bg-[#E8F7EE] border-[#46A87C] text-[#286C4D]'
                                : 'bg-white border-[#ECE2C8] text-[#5C4C3A]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-bold text-[#6E5C49] mb-2">머리 색상</p>
                      <div className="flex flex-wrap gap-2.5">
                        {HAIR_COLOR_SWATCHES.map((sw) => (
                          <button
                            key={sw.hex}
                            type="button"
                            onClick={() => updateDraft('hairColor', sw.hex)}
                            aria-label={sw.name}
                            title={sw.name}
                            className={`w-10 h-10 rounded-full border-3 transition-transform ${
                              draft.hairColor === sw.hex
                                ? 'border-[#46A87C] scale-110 ring-2 ring-[#46A87C]/30'
                                : 'border-white shadow-xs'
                            }`}
                            style={{ backgroundColor: sw.hex }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {humanTab === 'outfit' && (
                  <div className="space-y-5">
                    <div>
                      <p className="text-xs font-bold text-[#6E5C49] mb-2">국왕 의상 (왕 옷)</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {ROYAL_OUTFIT_STYLES.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateDraft('outfitStyle', opt.id)}
                            className={`min-h-[54px] px-3.5 py-2.5 rounded-2xl border-2 text-left transition-all ${
                              draft.outfitStyle === opt.id
                                ? 'bg-[#FFF8E3] border-[#E5A93B] text-[#7D5308]'
                                : 'bg-white border-[#ECE2C8] text-[#5C4C3A] hover:bg-[#FAF5E8]'
                            }`}
                          >
                            <p className="text-xs font-bold">{opt.label}</p>
                            <p className="text-[11px] opacity-75 mt-0.5">{opt.desc}</p>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-bold text-[#6E5C49] mb-2">왕 옷 색상</p>
                      <div className="flex flex-wrap gap-2.5">
                        {ROYAL_OUTFIT_COLORS.map((sw) => (
                          <button
                            key={sw.hex}
                            type="button"
                            onClick={() => updateDraft('outfitColor', sw.hex)}
                            aria-label={sw.name}
                            title={sw.name}
                            className={`w-10 h-10 rounded-full border-3 transition-transform ${
                              draft.outfitColor === sw.hex
                                ? 'border-[#46A87C] scale-110 ring-2 ring-[#46A87C]/30'
                                : 'border-white shadow-xs'
                            }`}
                            style={{ backgroundColor: sw.hex }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {humanTab === 'crown' && (
                  <div className="space-y-5">
                    <div>
                      <p className="text-xs font-bold text-[#6E5C49] mb-2">왕관 모양</p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {CROWN_STYLES.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateDraft('crownStyle', opt.id)}
                            className={`min-h-[48px] px-3 rounded-2xl border-2 text-xs font-bold ${
                              draft.crownStyle === opt.id
                                ? 'bg-[#FFF8E3] border-[#E5A93B] text-[#7D5308]'
                                : 'bg-white border-[#ECE2C8] text-[#5C4C3A]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-bold text-[#6E5C49] mb-2">국왕 악세서리</p>
                      <div className="grid grid-cols-3 gap-2">
                        {HUMAN_ACCESSORIES.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateDraft('accessory', opt.id)}
                            className={`min-h-[42px] px-2 rounded-2xl border-2 text-xs font-bold ${
                              draft.accessory === opt.id
                                ? 'bg-[#E8F7EE] border-[#46A87C] text-[#286C4D]'
                                : 'bg-white border-[#ECE2C8] text-[#5C4C3A]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                {/* Student Duck Category Tabs */}
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#EFE7D2] rounded-2xl">
                  {(
                    [
                      { id: 'basic', label: '성별·깃털' },
                      { id: 'face', label: '눈·부리·입' },
                      { id: 'style', label: '옷·악세서리' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setDuckTab(t.id);
                        setCameraPreset(t.id === 'face' ? 'face' : 'full');
                      }}
                      className={`min-h-[40px] rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                        duckTab === t.id
                          ? 'bg-[#FFFDF6] text-[#328560] shadow-xs'
                          : 'text-[#7D6B55] hover:text-[#4A3B2C]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {duckTab === 'basic' && (
                  <div className="space-y-5">
                    <div className="p-3.5 rounded-2xl bg-[#EEF9F1] border border-[#CBEAD6] flex items-center gap-3">
                      <User className="w-5 h-5 text-[#46A87C] shrink-0" />
                      <p className="text-xs text-[#2D6E4E] leading-relaxed">
                        우리 반 숲속 왕국의 학생 주민들은 모두 귀여운 <strong>오리</strong> 캐릭터예요! 깃털 색과 표정, 옷을 자유롭게 꾸며 보세요.
                      </p>
                    </div>

                    <div>
                      <p className="text-xs font-bold text-[#6E5C49] mb-2">성별</p>
                      <div className="grid grid-cols-3 gap-2">
                        {GENDER_OPTIONS.map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => updateDraft('gender', g.id)}
                            className={`min-h-[44px] rounded-2xl border-2 text-xs font-bold transition-all ${
                              draft.gender === g.id
                                ? 'bg-[#E8F7EE] border-[#46A87C] text-[#286C4D]'
                                : 'bg-white border-[#ECE2C8] text-[#5C4C3A]'
                            }`}
                          >
                            {g.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-bold text-[#6E5C49] mb-2">오리 깃털 색상</p>
                      <div className="grid grid-cols-4 gap-2">
                        {DUCK_FEATHER_SWATCHES.map((sw) => (
                          <button
                            key={sw.hex}
                            type="button"
                            onClick={() => updateDraft('baseColor', sw.hex)}
                            className={`min-h-[54px] p-2 rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all ${
                              draft.baseColor === sw.hex
                                ? 'bg-[#E8F7EE] border-[#46A87C] text-[#286C4D]'
                                : 'bg-white border-[#ECE2C8] text-[#5C4C3A]'
                            }`}
                          >
                            <span
                              className="w-6 h-6 rounded-full border border-black/10"
                              style={{ backgroundColor: sw.hex }}
                            />
                            <span className="text-[10px] font-bold truncate max-w-full">
                              {sw.name}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {duckTab === 'face' && (
                  <div className="space-y-4">
                    {/* Eye Size */}
                    <div>
                      <p className="text-xs font-bold text-[#6E5C49] mb-2">눈 크기</p>
                      <div className="grid grid-cols-3 gap-2">
                        {EYE_SIZE_OPTIONS.map((es) => (
                          <button
                            key={es.id}
                            type="button"
                            onClick={() => updateDraft('eyeSize', es.id)}
                            className={`min-h-[40px] rounded-2xl border-2 text-xs font-bold ${
                              draft.eyeSize === es.id
                                ? 'bg-[#E8F7EE] border-[#46A87C] text-[#286C4D]'
                                : 'bg-white border-[#ECE2C8] text-[#5C4C3A]'
                            }`}
                          >
                            {es.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Eye Shape */}
                    <div>
                      <p className="text-xs font-bold text-[#6E5C49] mb-2">눈 모양</p>
                      <div className="grid grid-cols-3 gap-2">
                        {DUCK_EYE_SHAPES.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateDraft('eyeShape', opt.id)}
                            className={`min-h-[40px] px-2 rounded-2xl border-2 text-xs font-bold ${
                              draft.eyeShape === opt.id
                                ? 'bg-[#E8F7EE] border-[#46A87C] text-[#286C4D]'
                                : 'bg-white border-[#ECE2C8] text-[#5C4C3A]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Beak / Nose Shape */}
                    <div>
                      <p className="text-xs font-bold text-[#6E5C49] mb-2">코 (오리 부리) 모양</p>
                      <div className="grid grid-cols-2 gap-2">
                        {DUCK_NOSE_SHAPES.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateDraft('noseShape', opt.id)}
                            className={`min-h-[42px] px-3 rounded-2xl border-2 text-xs font-bold ${
                              draft.noseShape === opt.id
                                ? 'bg-[#FFF5E2] border-[#F29C38] text-[#9E520B]'
                                : 'bg-white border-[#ECE2C8] text-[#5C4C3A]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Mouth Shape */}
                    <div>
                      <p className="text-xs font-bold text-[#6E5C49] mb-2">입 모양</p>
                      <div className="grid grid-cols-3 gap-2">
                        {DUCK_MOUTH_SHAPES.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateDraft('mouthShape', opt.id)}
                            className={`min-h-[40px] px-2 rounded-2xl border-2 text-xs font-bold ${
                              draft.mouthShape === opt.id
                                ? 'bg-[#E8F7EE] border-[#46A87C] text-[#286C4D]'
                                : 'bg-white border-[#ECE2C8] text-[#5C4C3A]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {duckTab === 'style' && (
                  <div className="space-y-4">
                    {/* Outfit Style */}
                    <div>
                      <p className="text-xs font-bold text-[#6E5C49] mb-2">오리 옷</p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {DUCK_OUTFIT_STYLES.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateDraft('outfitStyle', opt.id)}
                            className={`min-h-[44px] px-2.5 rounded-2xl border-2 text-xs font-bold ${
                              draft.outfitStyle === opt.id
                                ? 'bg-[#E8F7EE] border-[#46A87C] text-[#286C4D]'
                                : 'bg-white border-[#ECE2C8] text-[#5C4C3A]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Outfit Color */}
                    <div>
                      <p className="text-xs font-bold text-[#6E5C49] mb-2">옷 색상</p>
                      <div className="flex flex-wrap gap-2.5">
                        {DUCK_OUTFIT_COLORS.map((sw) => (
                          <button
                            key={sw.hex}
                            type="button"
                            onClick={() => updateDraft('outfitColor', sw.hex)}
                            aria-label={sw.name}
                            title={sw.name}
                            className={`w-10 h-10 rounded-full border-3 transition-transform ${
                              draft.outfitColor === sw.hex
                                ? 'border-[#46A87C] scale-110 ring-2 ring-[#46A87C]/30'
                                : 'border-white shadow-xs'
                            }`}
                            style={{ backgroundColor: sw.hex }}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Accessories */}
                    <div>
                      <p className="text-xs font-bold text-[#6E5C49] mb-2">악세서리</p>
                      <div className="grid grid-cols-3 gap-2">
                        {DUCK_ACCESSORIES.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateDraft('accessory', opt.id)}
                            className={`min-h-[42px] px-2 rounded-2xl border-2 text-xs font-bold ${
                              draft.accessory === opt.id
                                ? 'bg-[#E7F5FA] border-[#52B2C9] text-[#246D80]'
                                : 'bg-white border-[#ECE2C8] text-[#5C4C3A]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}

      {/* Teacher PIN Security Settings Card (Visible in Teacher King Profile) */}
      {isKingView && editingKing && (
        <section className="storybook-card rounded-[28px] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#FFF6DC] border-2 border-[#EED9A1] text-[#B87D14] flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-royal text-[#4A3B2C] leading-tight">교사 화면 비밀번호 변경</h3>
                <p className="text-xs text-[#7D6B55] mt-0.5">
                  교사(국왕) 화면 잠금 해제에 사용하는 숫자 4자리 비밀번호를 변경할 수 있어요.
                </p>
              </div>
            </div>
            <span className="text-[11px] font-bold text-[#328560] bg-[#E8F7EE] border border-[#B5E2C9] px-2.5 py-1 rounded-xl">
              {kingdom.teacherPinHash ? '사용자 지정 비밀번호 사용 중' : '기본 비밀번호 사용 중'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="ck-current-pin" className="block text-xs font-bold text-[#5C4C3A] mb-1">
                현재 비밀번호 (4자리)
              </label>
              <input
                id="ck-current-pin"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                value={currentPin}
                onChange={(e) => {
                  setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setPinError('');
                  setPinSuccess('');
                }}
                placeholder="••••"
                className="w-full min-h-[44px] px-3.5 rounded-2xl border-2 border-[#E5D9B8] bg-white font-mono text-base tracking-[0.35em] text-[#4A3B2C] focus:outline-none focus:border-[#46A87C]"
              />
            </div>

            <div>
              <label htmlFor="ck-new-pin" className="block text-xs font-bold text-[#5C4C3A] mb-1">
                새 비밀번호 (숫자 4자리)
              </label>
              <input
                id="ck-new-pin"
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                maxLength={4}
                value={newPin}
                onChange={(e) => {
                  setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setPinError('');
                  setPinSuccess('');
                }}
                placeholder="••••"
                className="w-full min-h-[44px] px-3.5 rounded-2xl border-2 border-[#E5D9B8] bg-white font-mono text-base tracking-[0.35em] text-[#4A3B2C] focus:outline-none focus:border-[#46A87C]"
              />
            </div>

            <div>
              <label htmlFor="ck-confirm-pin" className="block text-xs font-bold text-[#5C4C3A] mb-1">
                새 비밀번호 확인
              </label>
              <input
                id="ck-confirm-pin"
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                maxLength={4}
                value={confirmPin}
                onChange={(e) => {
                  setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setPinError('');
                  setPinSuccess('');
                }}
                placeholder="••••"
                className="w-full min-h-[44px] px-3.5 rounded-2xl border-2 border-[#E5D9B8] bg-white font-mono text-base tracking-[0.35em] text-[#4A3B2C] focus:outline-none focus:border-[#46A87C]"
              />
            </div>
          </div>

          {(pinError || pinSuccess) && (
            <p
              role="status"
              className={`text-xs font-bold ${pinError ? 'text-[#C24C57]' : 'text-[#286C4D]'}`}
            >
              {pinError || pinSuccess}
            </p>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
            <p className="text-[11px] text-[#8A7863]">
              비밀번호는 암호화되어 안전하게 저장되며, 모든 기기에 즉시 반영돼요.
            </p>
            <button
              type="button"
              disabled={savingPin || currentPin.length < 4 || newPin.length < 4 || confirmPin.length < 4}
              onClick={handleChangeTeacherPin}
              className="min-h-[44px] px-5 rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#3A966C] disabled:opacity-45 whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{savingPin ? '변경 중...' : '비밀번호 변경 저장'}</span>
            </button>
          </div>
        </section>
      )}

      {/* Student Duck Passport Summary (Relocated from Kingdom Home) */}
      {!isHuman && targetCitizen && targetRank && targetMinistry && (
        <section className="storybook-card rounded-[28px] p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#46A87C]">오리 주민 여권</p>
              <h3 className="text-lg font-royal text-[#4A3B2C]">
                {targetCitizen.seatNo}번 {targetCitizen.nickname} · {targetRank.title}
              </h3>
            </div>
            <div className="px-3.5 py-2 rounded-2xl bg-[#FFF8E3] border-2 border-dashed border-[#EED9A1] text-right">
              <p className="text-[11px] font-bold text-[#946E24]">보유 {kingdom.currencyName}</p>
              <p className="text-xl font-bold font-mono tabular-nums text-[#328560]">
                {targetCitizen.balance}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#5E5245]">
            <p>
              담당 부서 · <strong className="text-[#4A3B2C]">{targetMinistry.label}</strong> (
              {targetCitizen.roleDetail || targetMinistry.defaultDuty})
            </p>
            <p>
              작위 혜택 · <strong className="text-[#4A3B2C]">{targetRank.privilege}</strong>
            </p>
          </div>

          {targetCitizen.unpaidFines > 0 && (
            <p className="text-xs text-[#C24C57] font-bold">
              미납 과태료 {targetCitizen.unpaidFines} {kingdom.currencyName} · 헌법 탭에서 봉사로 대체할 수 있어요
            </p>
          )}

          {targetRank.nextMinEarned && (
            <div>
              <div className="flex justify-between text-[11px] font-bold text-[#7D6B55] mb-1">
                <span>다음 작위 승급까지</span>
                <span className="font-mono tabular-nums">
                  {targetCitizen.lifetimeEarned} / {targetRank.nextMinEarned}
                </span>
              </div>
              <div className="h-2.5 bg-[#EFE8D5] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#E5A93B] rounded-full"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round((targetCitizen.lifetimeEarned / targetRank.nextMinEarned) * 100)
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          {targetCitizen.badges.length > 0 && (
            <div className="pt-2 border-t-2 border-dashed border-[#EADFC2]">
              <p className="text-[11px] font-bold text-[#8A7863] mb-1">모은 업적 배지</p>
              <p className="text-xs font-bold text-[#4A3B2C]">{targetCitizen.badges.join(' · ')}</p>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
