/**
 * Security Rules Verification Suite for Class Kingdom (학급왕국)
 * Verifies the "Dirty Dozen" adversarial payloads defined in security_spec.md.
 * Run with Firebase Emulator Suite when testing locally.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  targetPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  rationale: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unverified Admin Email Spoof',
    targetPath: '/kingdoms/k1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'isAdmin() requires request.auth.token.email_verified == true.',
  },
  {
    id: 2,
    name: 'Privilege Escalation on Join',
    targetPath: '/kingdoms/k1/members/studentUid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Self-joining member can only write role == "citizen".',
  },
  {
    id: 3,
    name: 'Self-Enrichment Currency Hack',
    targetPath: '/kingdoms/k1/citizens/c1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'Citizen updates require incoming().balance < existing().balance.',
  },
  {
    id: 4,
    name: 'Shadow Ghost Field Injection',
    targetPath: '/kingdoms/k1/citizens/c1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidCitizen enforces strict keys().hasOnly([...]).',
  },
  {
    id: 5,
    name: 'Path ID Poisoning',
    targetPath: '/kingdoms/k1/laws/invalid..id',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidId enforces ^[a-zA-Z0-9_\\-]+$ and size <= 128.',
  },
  {
    id: 6,
    name: 'Forged Timestamp Attack',
    targetPath: '/kingdoms/k1/petitions/p1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'incoming().createdAt == request.time rejects client-supplied dates.',
  },
  {
    id: 7,
    name: 'Hidden Quest Snooping',
    targetPath: '/kingdoms/k1/quests/hq1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'Active hidden quests deny reads to non-king members.',
  },
  {
    id: 8,
    name: 'Auction Lower-Bid Tampering',
    targetPath: '/kingdoms/k1/auctions/a1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'Citizen bids require incoming().currentBid > existing().currentBid.',
  },
  {
    id: 9,
    name: 'Closed Auction Modification',
    targetPath: '/kingdoms/k1/auctions/a1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'Terminal lock rejects citizen updates once existing().status == "closed".',
  },
  {
    id: 10,
    name: 'Used Coupon Reactivation',
    targetPath: '/kingdoms/k1/coupons/cp1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'Terminal lock rejects citizen updates once existing().status == "used".',
  },
  {
    id: 11,
    name: 'Oversized Array Denial-of-Wallet',
    targetPath: '/kingdoms/k1/citizens/c1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidCitizen caps badges.size() <= 12.',
  },
  {
    id: 12,
    name: 'Cross-Kingdom Data Scraping',
    targetPath: '/kingdoms',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    rationale: 'allow list requires resource.data.ownerId == request.auth.uid || isAdmin().',
  },
];
