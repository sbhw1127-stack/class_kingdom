import type { Timestamp } from 'firebase/firestore';

export type FlagPattern = 'horizontal' | 'vertical' | 'diagonal' | 'nordic';
export type FlagEmblem = 'crown' | 'shield' | 'star' | 'oak' | 'sun' | 'book';
export type MinistryCode =
  | 'none'
  | 'prime_minister'
  | 'vice_minister'
  | 'finance'
  | 'environment'
  | 'pr'
  | 'welfare';

export type LedgerKind =
  | 'salary'
  | 'bonus'
  | 'tax'
  | 'fine'
  | 'shop'
  | 'auction'
  | 'service'
  | 'pardon'
  | 'hidden';

export type ShopCategory = 'privilege' | 'homework' | 'music' | 'snack' | 'special';
export type QuestKind = 'coop' | 'daily' | 'expedition' | 'hidden';
export type ChronicleTag = 'founding' | 'festival' | 'expedition' | 'pardon' | 'milestone';

export interface Kingdom {
  id: string;
  ownerId: string;
  name: string;
  motto: string;
  kingTitle: string;
  currencyName: string;
  inviteCode: string;
  flagPrimary: string;
  flagSecondary: string;
  flagPattern: FlagPattern;
  flagEmblem: FlagEmblem;
  treasuryFund: number;
  castlePoints: number;
  castleGoalPoints: number;
  castleGoalLabel: string;
  seatTaxAmount: number;
  lastPardonNote: string;
  teacherPinHash?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Citizen {
  id: string;
  nickname: string;
  seatNo: number;
  ministry: MinistryCode;
  roleDetail: string;
  balance: number;
  lifetimeEarned: number;
  unpaidFines: number;
  warnings: number;
  badges: string[];
  linkedUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LedgerEntry {
  id: string;
  citizenId: string;
  citizenNickname: string;
  kind: LedgerKind;
  amount: number;
  reason: string;
  actorUid: string;
  createdAt?: Timestamp;
}

export interface ShopItem {
  id: string;
  title: string;
  description: string;
  price: number;
  stock: number;
  category: ShopCategory;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OwnedCoupon {
  id: string;
  citizenId: string;
  citizenNickname: string;
  itemId: string;
  itemTitle: string;
  pricePaid: number;
  status: 'active' | 'used';
  buyerUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AuctionItem {
  id: string;
  title: string;
  description: string;
  startPrice: number;
  currentBid: number;
  highestBidderId: string;
  highestBidderNickname: string;
  status: 'open' | 'closed';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LawArticle {
  id: string;
  articleNo: number;
  title: string;
  content: string;
  fineAmount: number;
  serviceOption: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Petition {
  id: string;
  authorUid: string;
  authorLabel: string;
  isAnonymous: boolean;
  title: string;
  content: string;
  status: 'open' | 'answered';
  kingReply: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

// Increment by 0.1 on each release (v1.4 -> v1.5 -> ...)
export const APP_VERSION = 'v2.7';

export type AvatarSpecies = 'human' | 'duck';
export type AvatarGender = 'female' | 'male' | 'neutral';
export type AvatarEyeSize = 'small' | 'medium' | 'large';
export type AvatarEyeShape = 'round' | 'sparkle' | 'happy' | 'sleepy' | 'starry' | 'cat' | 'wink';
export type AvatarNoseShape =
  | 'triangle'
  | 'button'
  | 'round'
  | 'peach'
  | 'classic_flat'
  | 'chubby_round'
  | 'cute_tiny'
  | 'wide_smile';
export type AvatarMouthShape =
  | 'smile'
  | 'cat_w'
  | 'open_happy'
  | 'o_cute'
  | 'grin'
  | 'gentle'
  | 'happy_open'
  | 'w_beak'
  | 'whistle'
  | 'shy';
export type AvatarHairStyle =
  | 'none'
  | 'bob'
  | 'short_fluffy'
  | 'pigtails'
  | 'ponytail'
  | 'curly'
  | 'prince_part';
export type AvatarOutfitStyle =
  | 'royal_robe'
  | 'prince_tunic'
  | 'queen_gown'
  | 'knight_cloak'
  | 'imperial_cape'
  | 'nook_sweater'
  | 'overall_denim'
  | 'sailor_shirt'
  | 'hoodie'
  | 'ribbon_dress'
  | 'explorer_vest';
export type AvatarCrownStyle =
  | 'none'
  | 'classic_gold'
  | 'mini_tiara'
  | 'imperial_orb'
  | 'flower_crown'
  | 'star_diadem';
export type AvatarAccessory =
  | 'none'
  | 'round_glasses'
  | 'leaf_hat'
  | 'beret'
  | 'ribbon_bow'
  | 'flower_pin'
  | 'scarf'
  | 'star_shades'
  | 'backpack'
  | 'monocle';

export interface AvatarProfile {
  id: string;
  targetType: 'king' | 'citizen';
  citizenId: string;
  ownerUid: string;
  species: AvatarSpecies;
  gender: AvatarGender;
  baseColor: string;
  eyeSize: AvatarEyeSize;
  eyeShape: AvatarEyeShape;
  noseShape: AvatarNoseShape;
  mouthShape: AvatarMouthShape;
  hairStyle: AvatarHairStyle;
  hairColor: string;
  outfitStyle: AvatarOutfitStyle;
  outfitColor: string;
  crownStyle: AvatarCrownStyle;
  accessory: AvatarAccessory;
  bio: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export function createDefaultKingAvatar(ownerUid = ''): AvatarProfile {
  return {
    id: 'king',
    targetType: 'king',
    citizenId: '',
    ownerUid,
    species: 'human',
    gender: 'neutral',
    baseColor: '#FFE0C4',
    eyeSize: 'medium',
    eyeShape: 'sparkle',
    noseShape: 'triangle',
    mouthShape: 'smile',
    hairStyle: 'short_fluffy',
    hairColor: '#5B3A29',
    outfitStyle: 'royal_robe',
    outfitColor: '#C93B4B',
    crownStyle: 'classic_gold',
    accessory: 'none',
    bio: '우리 반 숲속 왕국에 온 걸 환영해요!',
  };
}

export function createDefaultDuckAvatar(citizenId: string, seedIndex = 0): AvatarProfile {
  const featherPalette = ['#FFE066', '#FFF8E7', '#F5D4A0', '#A8E6CF', '#FFB7B2', '#A2D2FF', '#D6C2FF'];
  const outfitPalette = ['#46A87C', '#52B2C9', '#E87575', '#F2B63D', '#7A8CE2', '#F29C6B'];
  const outfitStyles: AvatarOutfitStyle[] = [
    'nook_sweater',
    'overall_denim',
    'sailor_shirt',
    'hoodie',
    'ribbon_dress',
    'explorer_vest',
  ];
  const accessories: AvatarAccessory[] = [
    'leaf_hat',
    'round_glasses',
    'beret',
    'ribbon_bow',
    'flower_pin',
    'scarf',
  ];
  return {
    id: `citizen_${citizenId}`,
    targetType: 'citizen',
    citizenId,
    ownerUid: '',
    species: 'duck',
    gender: seedIndex % 2 === 0 ? 'female' : 'male',
    baseColor: featherPalette[seedIndex % featherPalette.length],
    eyeSize: 'medium',
    eyeShape: seedIndex % 3 === 0 ? 'sparkle' : 'round',
    noseShape: 'classic_flat',
    mouthShape: 'smile',
    hairStyle: 'none',
    hairColor: '#5B3A29',
    outfitStyle: outfitStyles[seedIndex % outfitStyles.length],
    outfitColor: outfitPalette[seedIndex % outfitPalette.length],
    crownStyle: 'none',
    accessory: accessories[seedIndex % accessories.length],
    bio: '꽥꽥! 오늘도 즐거운 학급왕국 주민이에요.',
  };
}

export interface KingdomQuest {
  id: string;
  kind: QuestKind;
  title: string;
  description: string;
  targetCount: number;
  currentCount: number;
  rewardCurrency: number;
  rewardCastlePoints: number;
  status: 'active' | 'completed';
  isHidden: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StudentDailyQuest {
  id: string;
  batchId: string;
  citizenId: string;
  citizenNickname: string;
  title: string;
  description: string;
  targetCount: number;
  currentCount: number;
  rewardCurrency: number;
  rewardCastlePoints: number;
  rewardPaid: boolean;
  status: 'active' | 'completed';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ChronicleEntry {
  id: string;
  chapterNo: number;
  title: string;
  summary: string;
  eventDate: string;
  tag: ChronicleTag;
  createdAt?: Timestamp;
}

export interface ServiceRequest {
  id: string;
  citizenId: string;
  citizenNickname: string;
  taskLabel: string;
  fineOffset: number;
  status: 'pending' | 'approved' | 'rejected';
  requesterUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PlazaMessage {
  id: string;
  senderType: 'king' | 'citizen';
  senderCitizenId: string;
  senderName: string;
  text: string;
  senderUid: string;
  createdAt?: Timestamp;
}

export type BulletinNoteColor = 'cream' | 'mint' | 'butter' | 'sky' | 'peach';
export type BulletinPinStyle = 'pink_flower' | 'yellow_flower' | 'blue_pin' | 'green_pin' | 'red_pin';

export interface BulletinPost {
  id: string;
  title: string;
  content: string;
  authorName: string;
  noteColor: BulletinNoteColor;
  pinStyle: BulletinPinStyle;
  pinned: boolean;
  authorUid: string;
  createdAt?: Timestamp;
}

export interface NobleRank {
  id: string;
  title: string;
  minEarned: number;
  nextMinEarned: number | null;
  weeklySalary: number;
  privilege: string;
}

export const NOBLE_RANKS: NobleRank[] = [
  { id: 'commoner', title: '평민', minEarned: 0, nextMinEarned: 200, weeklySalary: 20, privilege: '왕국 기본 시민권' },
  { id: 'knight', title: '기사', minEarned: 200, nextMinEarned: 500, weeklySalary: 25, privilege: '주급 +5 · 회의 우선 질문권' },
  { id: 'baron', title: '남작', minEarned: 500, nextMinEarned: 900, weeklySalary: 30, privilege: '주급 +10 · 학급 안건 발의권' },
  { id: 'count', title: '백작', minEarned: 900, nextMinEarned: 1500, weeklySalary: 35, privilege: '주급 +15 · 의회 대표 발언권' },
  { id: 'duke', title: '공작', minEarned: 1500, nextMinEarned: null, weeklySalary: 45, privilege: '주급 +25 · 명예 의장단 참여' },
];

export function getNobleRank(lifetimeEarned: number): NobleRank {
  let current = NOBLE_RANKS[0];
  for (const rank of NOBLE_RANKS) {
    if (lifetimeEarned >= rank.minEarned) {
      current = rank;
    }
  }
  return current;
}

export interface MinistryInfo {
  code: MinistryCode;
  label: string;
  shortLabel: string;
  defaultDuty: string;
}

export const MINISTRIES: MinistryInfo[] = [
  { code: 'prime_minister', label: '재상 (회장)', shortLabel: '재상', defaultDuty: '학급 의회 주재 및 안건 총괄' },
  { code: 'vice_minister', label: '부재상 (부회장)', shortLabel: '부재상', defaultDuty: '의회 보좌 및 부서 협력 조정' },
  { code: 'finance', label: '재무부 장관', shortLabel: '재무부', defaultDuty: '화폐 지급·세금·과태료 장부 기록' },
  { code: 'environment', label: '환경부 장관', shortLabel: '환경부', defaultDuty: '청소 구역 점검·분리수거·환기 관리' },
  { code: 'pr', label: '공보부 장관', shortLabel: '공보부', defaultDuty: '알림장·시간표·칠판 정리 및 공지 전달' },
  { code: 'welfare', label: '복지부 장관', shortLabel: '복지부', defaultDuty: '생일자 축하 및 학급 비품 대여 관리' },
  { code: 'none', label: '왕국 시민', shortLabel: '시민', defaultDuty: '왕국 헌법 준수 및 협동 퀘스트 참여' },
];

export function getMinistryInfo(code: MinistryCode): MinistryInfo {
  return MINISTRIES.find((m) => m.code === code) ?? MINISTRIES[MINISTRIES.length - 1];
}

export interface CastleStage {
  stage: number;
  name: string;
  subtitle: string;
  minPoints: number;
  nextPoints: number | null;
  image: string;
  plazaImage: string;
}

export const CASTLE_STAGES: CastleStage[] = [
  {
    stage: 1,
    name: '개척 오두막',
    subtitle: '우리 반 숲속 왕국이 첫 텐트와 오두막을 지은 시작점',
    minPoints: 0,
    nextPoints: 100,
    image: '/src/assets/images/ac_stage1_tent_1797142531505.jpg',
    plazaImage: '/src/assets/images/ac_plaza_stage1_cabin_1797151586916.jpg',
  },
  {
    stage: 2,
    name: '평화의 마을',
    subtitle: '함께 모은 선행으로 광장과 나무 다리가 놓인 아기자기한 마을',
    minPoints: 100,
    nextPoints: 250,
    image: '/src/assets/images/ac_stage2_village_1797142532393.jpg',
    plazaImage: '/src/assets/images/ac_plaza_stage2_village_1797151588883.jpg',
  },
  {
    stage: 3,
    name: '수호의 성채',
    subtitle: '민트 지붕과 꽃 정원 분수대가 어우러진 학급 성',
    minPoints: 250,
    nextPoints: 500,
    image: '/src/assets/images/ac_stage3_fortress_1797142532528.jpg',
    plazaImage: '/src/assets/images/ac_plaza_stage3_fortress_1797151589485.jpg',
  },
  {
    stage: 4,
    name: '찬란한 왕성',
    subtitle: '모두의 협동으로 완성된 에메랄드 바다 앞 전설의 대왕성',
    minPoints: 500,
    nextPoints: null,
    image: '/src/assets/images/ac_stage4_palace_1797142531323.jpg',
    plazaImage: '/src/assets/images/ac_plaza_stage4_palace_1797151590198.jpg',
  },
];

export const DRAGON_IMAGE_URL = '/src/assets/images/ac_expedition_dragon_1797142531422.jpg';

export const DRAGON_STAGE_IMAGES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: DRAGON_IMAGE_URL,
  1: '/src/assets/images/ac_dragon_stage30_1797149549549.jpg',
  2: '/src/assets/images/ac_dragon_stage50_1797149550862.jpg',
  3: '/src/assets/images/ac_dragon_stage80_1797149552354.jpg',
  4: '/src/assets/images/ac_dragon_stage100_1797149553769.jpg',
};

export function getCastleStage(points: number): CastleStage {
  let current = CASTLE_STAGES[0];
  for (const s of CASTLE_STAGES) {
    if (points >= s.minPoints) {
      current = s;
    }
  }
  return current;
}

export const PRESET_BADGES = [
  '독서왕',
  '정리의 달인',
  '평화의 기사',
  '칭찬 전도사',
  '시간 수호자',
  '질문 탐험가',
  '환경 지킴이',
  '배려의 빛',
];

export const FLAG_COLOR_PRESETS = [
  { name: '숲 민트', hex: '#46A87C' },
  { name: '섬 하늘색', hex: '#52B2C9' },
  { name: '꿀 노랑', hex: '#E5A93B' },
  { name: '딸기 코랄', hex: '#E36B70' },
  { name: '라벤더 꽃', hex: '#8A78C9' },
  { name: '크림 아이보리', hex: '#F6EED9' },
];

export const SHOP_CATEGORY_LABELS: Record<ShopCategory, string> = {
  privilege: '자리·특권',
  homework: '과제·청소',
  music: '음악·자유',
  snack: '간식 교환',
  special: '특별 보상',
};

export const LEDGER_KIND_LABELS: Record<LedgerKind, string> = {
  salary: '주급 지급',
  bonus: '보너스',
  tax: '자리세',
  fine: '과태료',
  shop: '상점 구매',
  auction: '월말 경매',
  service: '봉사 대체',
  pardon: '대사면령',
  hidden: '히든 보상',
};

export const CHRONICLE_TAG_LABELS: Record<ChronicleTag, string> = {
  founding: '건국',
  festival: '행사',
  expedition: '원정 승리',
  pardon: '대사면',
  milestone: '성 성장',
};

// Validation helpers synchronized with firebase-blueprint.json
export function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}
