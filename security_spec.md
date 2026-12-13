# Class Kingdom (학급왕국) Firestore Security Specification

## 1. Data Invariants
1. **Master Gate Isolation**: Every subcollection under `/kingdoms/{kingdomId}` verifies parent kingdom existence and membership/ownership via `/kingdoms/{kingdomId}` and `/kingdoms/{kingdomId}/members/{uid}`.
2. **Role Integrity**: Only the kingdom's `ownerId` (teacher/king) or bootstrapped admin (`sbhw1127@gmail.com`, verified email) can perform king operations (bulk currency grants, ministry assignment, law edits, royal pardons, hidden quest creation/reveal, auction closing, service approval). Self-registering members can only assign themselves `role: "citizen"`.
3. **Privacy / Zero PII**: Student records (`citizens`) strictly store nicknames, seat numbers, ministries, balances, and badges—never real names, emails, or phone numbers.
4. **No Self-Enrichment**: Citizens can only decrease their own balance during a shop purchase and decrement stock by 1; they can never inflate `balance` or `lifetimeEarned` or clear `unpaidFines`.
5. **Hidden Quest Secrecy**: Quests with `isHidden == true && status == 'active'` are unreadable by non-king members at the Firestore rules layer.
6. **Terminal State Locking**: Coupons (`status == 'used'`), auctions (`status == 'closed'`), quests (`status == 'completed'`), and service requests (`status == 'approved' | 'rejected'`) cannot be altered by non-king members once terminal.
7. **Temporal & Structural Integrity**: All `createdAt`/`updatedAt` timestamps must match `request.time`, all IDs match `^[a-zA-Z0-9_\-]+$`, and every string/list has strict upper bounds.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Admin Email Spoof**: Write to `/kingdoms/k1` with `email == 'sbhw1127@gmail.com'` and `email_verified == false` → `PERMISSION_DENIED`.
2. **Privilege Escalation on Join**: Citizen creates `/kingdoms/k1/members/{uid}` with `role: "king"` → `PERMISSION_DENIED`.
3. **Self-Enrichment Currency Hack**: Citizen updates `/kingdoms/k1/citizens/c1` setting `balance: 999999` (higher than existing) → `PERMISSION_DENIED`.
4. **Shadow Ghost Field Injection**: Creating a `Citizen` with extra key `isAdmin: true` → `PERMISSION_DENIED`.
5. **Path ID Poisoning**: Creating `/kingdoms/k1/laws/bad..id/../../x` or 200-char ID → `PERMISSION_DENIED`.
6. **Forged Timestamp Attack**: Creating a `Petition` with client timestamp `createdAt: 2020-01-01` instead of `request.time` → `PERMISSION_DENIED`.
7. **Hidden Quest Snooping**: Citizen reading `/kingdoms/k1/quests/hq1` where `isHidden == true && status == 'active'` → `PERMISSION_DENIED`.
8. **Auction Lower-Bid Tampering**: Citizen bidding `currentBid: 5` on an auction whose `currentBid` is `50` → `PERMISSION_DENIED`.
9. **Closed Auction Modification**: Citizen bidding on an auction with `status: "closed"` → `PERMISSION_DENIED`.
10. **Used Coupon Reactivation**: Citizen updating an `OwnedCoupon` from `status: "used"` back to `status: "active"` → `PERMISSION_DENIED`.
11. **Oversized Array Denial-of-Wallet**: Citizen badge array with 25 elements (`> 12`) → `PERMISSION_DENIED`.
12. **Cross-Kingdom Data Scraping**: Authenticated user querying `/kingdoms` without matching `ownerId == request.auth.uid` → `PERMISSION_DENIED`.
