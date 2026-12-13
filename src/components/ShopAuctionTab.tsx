import { useState } from 'react';
import { CheckCircle2, Gavel, Plus, ShoppingBag, Ticket, Trash2, TrendingUp } from 'lucide-react';
import {
  LEDGER_KIND_LABELS,
  SHOP_CATEGORY_LABELS,
  type AuctionItem,
  type Citizen,
  type Kingdom,
  type LedgerEntry,
  type OwnedCoupon,
  type ShopCategory,
  type ShopItem,
} from '../types/kingdom';
import {
  clearLedgerEntries,
  closeAuction,
  createAuction,
  createShopItem,
  deleteAuctionItem,
  deleteLedgerEntry,
  deleteShopItem,
  markCouponUsed,
  placeAuctionBid,
  purchaseShopItem,
} from '../services/kingdomService';
import { BottomSheet } from './BottomSheet';

interface ShopAuctionTabProps {
  kingdom: Kingdom;
  citizens: Citizen[];
  ledger: LedgerEntry[];
  shopItems: ShopItem[];
  coupons: OwnedCoupon[];
  auctions: AuctionItem[];
  isKingView: boolean;
  activeCitizen: Citizen | null;
  onNotify: (msg: string) => void;
}

export function ShopAuctionTab({
  kingdom,
  citizens,
  ledger,
  shopItems,
  coupons,
  auctions,
  isKingView,
  activeCitizen,
  onNotify,
}: ShopAuctionTabProps) {
  const [subTab, setSubTab] = useState<'shop' | 'auction' | 'wallet' | 'ledger'>('shop');
  const [selectedBuyerId, setSelectedBuyerId] = useState<string>(activeCitizen?.id || citizens[0]?.id || '');
  const [busyId, setBusyId] = useState('');
  const [confirmClearLedger, setConfirmClearLedger] = useState(false);

  // Add Shop Item Sheet
  const [addShopOpen, setAddShopOpen] = useState(false);
  const [itemTitle, setItemTitle] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemPrice, setItemPrice] = useState(60);
  const [itemStock, setItemStock] = useState(10);
  const [itemCat, setItemCat] = useState<ShopCategory>('privilege');

  // Add Auction Sheet
  const [addAuctionOpen, setAddAuctionOpen] = useState(false);
  const [aucTitle, setAucTitle] = useState('');
  const [aucDesc, setAucDesc] = useState('');
  const [aucStart, setAucStart] = useState(100);

  // Bid state per auction
  const [bidInputs, setBidInputs] = useState<Record<string, number>>({});

  const actingCitizen = isKingView
    ? citizens.find((c) => c.id === selectedBuyerId) ?? citizens[0] ?? null
    : activeCitizen;

  const visibleCoupons = isKingView
    ? coupons
    : activeCitizen
    ? coupons.filter((c) => c.citizenId === activeCitizen.id)
    : [];

  const handlePurchase = async (item: ShopItem) => {
    if (!actingCitizen) {
      onNotify('먼저 구매할 주민 닉네임을 선택해 주세요.');
      return;
    }
    setBusyId(item.id);
    try {
      await purchaseShopItem(kingdom.id, actingCitizen, item);
      onNotify(`${actingCitizen.nickname}님이 "${item.title}" 쿠폰을 구매했어요!`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '구매에 실패했어요.');
    } finally {
      setBusyId('');
    }
  };

  const handleCreateShop = async () => {
    if (!itemTitle.trim()) return;
    setBusyId('create_shop');
    try {
      await createShopItem(kingdom.id, {
        title: itemTitle,
        description: itemDesc,
        price: itemPrice,
        stock: itemStock,
        category: itemCat,
      });
      setItemTitle('');
      setItemDesc('');
      setAddShopOpen(false);
      onNotify('새 너굴 상점 쿠폰이 등록되었어요!');
    } finally {
      setBusyId('');
    }
  };

  const handleCreateAuction = async () => {
    if (!aucTitle.trim()) return;
    setBusyId('create_auc');
    try {
      await createAuction(kingdom.id, {
        title: aucTitle,
        description: aucDesc,
        startPrice: aucStart,
      });
      setAucTitle('');
      setAucDesc('');
      setAddAuctionOpen(false);
      onNotify('월말 경매 품목이 개설되었어요!');
    } finally {
      setBusyId('');
    }
  };

  const handleBid = async (auction: AuctionItem, amount: number) => {
    if (!actingCitizen) {
      onNotify('입찰할 주민 닉네임을 선택해 주세요.');
      return;
    }
    setBusyId(auction.id);
    try {
      await placeAuctionBid(kingdom.id, auction, actingCitizen, amount);
      onNotify(`${actingCitizen.nickname}님이 ${amount} ${kingdom.currencyName}에 입찰했어요!`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '입찰에 실패했어요.');
    } finally {
      setBusyId('');
    }
  };

  const handleCloseAuction = async (auction: AuctionItem) => {
    setBusyId(auction.id);
    try {
      const winner = citizens.find((c) => c.id === auction.highestBidderId);
      await closeAuction(kingdom.id, auction, winner);
      onNotify(
        winner
          ? `${winner.nickname}님에게 ${auction.currentBid} ${kingdom.currencyName}으로 낙찰 완료!`
          : '경매가 마감되었어요.'
      );
    } finally {
      setBusyId('');
    }
  };

  const handleDeleteAuction = async (auction: AuctionItem) => {
    setBusyId(`del_auc_${auction.id}`);
    try {
      await deleteAuctionItem(kingdom.id, auction.id);
      onNotify(`"${auction.title}" 경매가 삭제되었어요.`);
    } finally {
      setBusyId('');
    }
  };

  const handleDeleteLedgerEntry = async (entryId: string) => {
    setBusyId(`ledger_${entryId}`);
    try {
      await deleteLedgerEntry(kingdom.id, entryId);
      onNotify('재무 장부 내역이 삭제되었어요.');
    } finally {
      setBusyId('');
    }
  };

  const handleClearLedger = async () => {
    if (ledger.length === 0) return;
    setBusyId('clear_ledger');
    try {
      await clearLedgerEntries(
        kingdom.id,
        ledger.map((e) => e.id)
      );
      setConfirmClearLedger(false);
      onNotify(`재무 장부 ${ledger.length}건이 모두 삭제되었어요.`);
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Active Buyer Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-royal text-[#4A3B2C]">왕국 상점 및 월말 경매</h2>
          <p className="text-xs text-[#7D6B55] mt-0.5">
            모은 {kingdom.currencyName}으로 특권 쿠폰을 구매하거나 희귀 경매에 참여해요.
          </p>
        </div>

        {citizens.length > 0 && (
          <div className="flex items-center gap-2 bg-[#FFFDF6] px-3.5 py-1.5 rounded-2xl border-2 border-[#E5D9B8]">
            <span className="text-xs font-bold text-[#7D6B55] whitespace-nowrap">
              {isKingView ? '구매·입찰 주민' : '내 잔액'}
            </span>
            {isKingView ? (
              <select
                aria-label="구매할 주민 선택"
                value={actingCitizen?.id ?? ''}
                onChange={(e) => setSelectedBuyerId(e.target.value)}
                className="min-h-[36px] text-xs font-bold text-[#4A3B2C] bg-transparent focus:outline-none"
              >
                {citizens.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nickname} ({c.balance})
                  </option>
                ))}
              </select>
            ) : (
              <span className="font-mono text-sm font-bold text-[#328560] tabular-nums">
                {actingCitizen ? `${actingCitizen.balance} ${kingdom.currencyName}` : '미선택'}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Sub-navigation */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-[#EAE2C9] rounded-2xl flex-1 sm:flex-none">
          {[
            { id: 'shop', label: '특권 상점' },
            { id: 'auction', label: `월말 경매 (${auctions.filter((a) => a.status === 'open').length})` },
            { id: 'wallet', label: `쿠폰 지갑 (${visibleCoupons.filter((c) => c.status === 'active').length})` },
            { id: 'ledger', label: `재무 장부 (${ledger.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as 'shop' | 'auction' | 'wallet' | 'ledger')}
              className={`min-h-[42px] px-3 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                subTab === t.id ? 'bg-[#FFFDF6] text-[#328560] shadow-xs' : 'text-[#7D6B55]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {isKingView && subTab === 'shop' && (
          <button
            type="button"
            onClick={() => setAddShopOpen(true)}
            className="min-h-[44px] px-4 rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-xs font-bold flex items-center gap-1.5 hover:bg-[#3A966C] whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>쿠폰 추가</span>
          </button>
        )}
        {isKingView && subTab === 'auction' && (
          <button
            type="button"
            onClick={() => setAddAuctionOpen(true)}
            className="min-h-[44px] px-4 rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-xs font-bold flex items-center gap-1.5 hover:bg-[#3A966C] whitespace-nowrap"
          >
            <Gavel className="w-4 h-4" />
            <span>경매 개설</span>
          </button>
        )}
      </div>

      {/* Sub-tab 1: Kingdom Shop */}
      {subTab === 'shop' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {shopItems.length === 0 ? (
            <div className="col-span-full storybook-card rounded-[28px] py-12 text-center text-sm text-[#7D6B55]">
              등록된 상점 쿠폰이 없어요.
            </div>
          ) : (
            shopItems.map((item) => {
              const canAfford = (actingCitizen?.balance ?? 0) >= item.price;
              const soldOut = item.stock <= 0;
              return (
                <article
                  key={item.id}
                  className="storybook-card rounded-[28px] p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-bold text-[#46A87C]">
                        {SHOP_CATEGORY_LABELS[item.category]} · 남은 수량 {item.stock}개
                      </span>
                      {isKingView && (
                        <button
                          type="button"
                          aria-label={`${item.title} 삭제`}
                          onClick={async () => {
                            await deleteShopItem(kingdom.id, item.id);
                            onNotify(`"${item.title}" 삭제됨`);
                          }}
                          className="p-1.5 text-[#9A8A74] hover:text-[#C24C57] rounded-xl hover:bg-[#FFF2F2]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <h3 className="text-lg font-royal text-[#4A3B2C]">{item.title}</h3>
                    <p className="text-xs text-[#6E5C49] mt-1.5 leading-relaxed">{item.description}</p>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-3 border-t-2 border-dashed border-[#EADFC2]">
                    <div>
                      <span className="font-mono text-lg font-bold text-[#B87B0E] tabular-nums">{item.price}</span>
                      <span className="text-xs font-bold text-[#8A7863] ml-1">{kingdom.currencyName}</span>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === item.id || soldOut || !canAfford || !actingCitizen}
                      onClick={() => handlePurchase(item)}
                      className="min-h-[44px] px-4 rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-xs font-bold flex items-center gap-1.5 hover:bg-[#3A966C] disabled:bg-[#EAE2C9] disabled:border-[#D6CCB0] disabled:text-[#8A7863] transition-colors whitespace-nowrap"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>{soldOut ? '품절' : !canAfford ? '잔액 부족' : '구매하기'}</span>
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Sub-tab 2: Monthly Auctions */}
      {subTab === 'auction' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {auctions.length === 0 ? (
            <div className="col-span-full storybook-card rounded-[28px] py-12 text-center text-sm text-[#7D6B55]">
              진행 중인 월말 경매가 없어요.
            </div>
          ) : (
            auctions.map((auc) => {
              const nextMin = Math.max(auc.startPrice, auc.currentBid + 10);
              const customBid = bidInputs[auc.id] ?? nextMin;
              const isOpen = auc.status === 'open';
              return (
                <article
                  key={auc.id}
                  className="storybook-card rounded-[28px] p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#7D6B55] mb-1">
                      <span className="font-bold">
                        {isOpen ? '경매 진행 중' : '낙찰 마감'} · 시작가 {auc.startPrice}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {auc.highestBidderNickname && (
                          <span className="font-bold text-[#328560]">
                            최고 입찰 · {auc.highestBidderNickname}
                          </span>
                        )}
                        {isKingView && (
                          <button
                            type="button"
                            disabled={busyId !== ''}
                            onClick={() => handleDeleteAuction(auc)}
                            aria-label={`${auc.title} 경매 삭제`}
                            className="min-w-[34px] min-h-[34px] -mr-1 rounded-xl text-[#9A8A74] hover:text-[#C24C57] hover:bg-[#FFF2F2] flex items-center justify-center disabled:opacity-40"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                    <h3 className="text-lg font-royal text-[#4A3B2C]">{auc.title}</h3>
                    <p className="text-xs text-[#6E5C49] mt-1 leading-relaxed">{auc.description}</p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#FFF8E3] border-2 border-dashed border-[#EED9A1] flex items-center justify-between">
                    <span className="text-xs font-bold text-[#946E24]">현재 최고 입찰가</span>
                    <span className="font-mono text-2xl font-bold text-[#B87B0E] tabular-nums">
                      {auc.currentBid > 0 ? auc.currentBid : auc.startPrice} {kingdom.currencyName}
                    </span>
                  </div>

                  {isOpen && (
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={Math.max(auc.startPrice, auc.currentBid + 1)}
                          value={customBid}
                          onChange={(e) =>
                            setBidInputs((prev) => ({ ...prev, [auc.id]: Number(e.target.value) }))
                          }
                          className="w-28 min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white font-mono text-sm tabular-nums"
                        />
                        <button
                          type="button"
                          disabled={busyId === auc.id || !actingCitizen}
                          onClick={() => handleBid(auc, customBid)}
                          className="flex-1 min-h-[44px] px-4 rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-xs font-bold hover:bg-[#3A966C] disabled:opacity-50 whitespace-nowrap"
                        >
                          {actingCitizen ? `${actingCitizen.nickname} 입찰하기` : '입찰하기'}
                        </button>
                      </div>

                      {isKingView && (
                        <button
                          type="button"
                          disabled={busyId === auc.id}
                          onClick={() => handleCloseAuction(auc)}
                          className="w-full min-h-[42px] rounded-2xl border-2 border-[#EED9A1] bg-[#FFF8E3] text-[#7D5308] text-xs font-bold hover:bg-[#FCEFC7] whitespace-nowrap"
                        >
                          경매 마감 및 낙찰자 정산
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Sub-tab 3: Owned Coupon Wallet */}
      {subTab === 'wallet' && (
        <section className="storybook-card rounded-[28px] overflow-hidden">
          {visibleCoupons.length === 0 ? (
            <div className="py-12 px-4 text-center text-sm text-[#7D6B55]">
              보유 중인 쿠폰이 없어요. 상점에서 특권 쿠폰을 구매해 보세요.
            </div>
          ) : (
            <ul className="divide-y divide-[#F0E8D4]">
              {visibleCoupons.map((cpn) => (
                <li key={cpn.id} className="px-5 py-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                        cpn.status === 'active'
                          ? 'bg-[#FFF6DC] text-[#B87B0E] border border-[#EED9A1]'
                          : 'bg-[#F2ECE0] text-[#A2937E]'
                      }`}
                    >
                      <Ticket className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-bold truncate ${
                          cpn.status === 'used' ? 'text-[#A2937E] line-through' : 'text-[#4A3B2C]'
                        }`}
                      >
                        {cpn.itemTitle}
                      </p>
                      <p className="text-xs text-[#7D6B55] mt-0.5">
                        {cpn.citizenNickname} · {cpn.pricePaid} {kingdom.currencyName} ·{' '}
                        {cpn.status === 'active' ? '사용 가능' : '사용 완료'}
                      </p>
                    </div>
                  </div>

                  {cpn.status === 'active' ? (
                    <button
                      type="button"
                      disabled={busyId === cpn.id}
                      onClick={async () => {
                        setBusyId(cpn.id);
                        try {
                          await markCouponUsed(kingdom.id, cpn.id);
                          onNotify(`"${cpn.itemTitle}" 사용 완료 처리됨`);
                        } finally {
                          setBusyId('');
                        }
                      }}
                      className="min-h-[42px] px-3.5 rounded-2xl border-2 border-[#E5D9B8] bg-[#FFFDF6] text-xs font-bold text-[#4A3B2C] hover:bg-[#FAF3DF] whitespace-nowrap"
                    >
                      사용 처리
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#9A8A74] whitespace-nowrap">
                      <CheckCircle2 className="w-4 h-4" />
                      사용됨
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Sub-tab 4: Kingdom Finance Ledger (Relocated from Kingdom Home) */}
      {subTab === 'ledger' && (
        <section className="storybook-card rounded-[28px] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#46A87C]" />
              <h3 className="text-lg font-royal text-[#4A3B2C]">최근 왕국 재무 장부</h3>
              <span className="text-xs font-bold text-[#8A7863]">· {ledger.length}건</span>
            </div>

            {isKingView && ledger.length > 0 && (
              confirmClearLedger ? (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-[#C24C57]">모두 지울까요?</span>
                  <button
                    type="button"
                    disabled={busyId !== ''}
                    onClick={handleClearLedger}
                    className="min-h-[36px] px-3 rounded-xl bg-[#C24C57] text-white text-xs font-bold hover:bg-[#AA3E48] disabled:opacity-50 whitespace-nowrap"
                  >
                    {busyId === 'clear_ledger' ? '삭제 중...' : '전체 삭제'}
                  </button>
                  <button
                    type="button"
                    disabled={busyId !== ''}
                    onClick={() => setConfirmClearLedger(false)}
                    className="min-h-[36px] px-2.5 rounded-xl bg-[#F2ECE0] text-[#6E5C49] text-xs font-bold hover:bg-[#E7DEC9] whitespace-nowrap"
                  >
                    취소
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busyId !== ''}
                  onClick={() => setConfirmClearLedger(true)}
                  className="min-h-[38px] px-3 rounded-xl border-2 border-[#F3C9C9] bg-[#FFF2F2] text-[#C24C57] text-xs font-bold inline-flex items-center gap-1 hover:bg-[#FDE4E4] disabled:opacity-50 whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>장부 전체 비우기</span>
                </button>
              )
            )}
          </div>

          {ledger.length === 0 ? (
            <p className="text-xs text-[#8A7863] py-8 text-center">아직 화폐 거래 내역이 없어요.</p>
          ) : (
            <ul className="divide-y divide-[#F0E8D4]">
              {ledger.map((entry) => (
                <li key={entry.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#4A3B2C] truncate">{entry.reason}</p>
                    <p className="text-xs text-[#8A7863] mt-0.5">
                      {entry.citizenNickname} · {LEDGER_KIND_LABELS[entry.kind]}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`font-mono text-sm font-bold tabular-nums ${
                        entry.amount > 0
                          ? 'text-[#328560]'
                          : entry.amount < 0
                          ? 'text-[#C24C57]'
                          : 'text-[#8A7863]'
                      }`}
                    >
                      {entry.amount > 0 ? `+${entry.amount}` : entry.amount}
                    </span>
                    {isKingView && (
                      <button
                        type="button"
                        disabled={busyId !== ''}
                        onClick={() => handleDeleteLedgerEntry(entry.id)}
                        aria-label={`${entry.reason} 재무 장부 삭제`}
                        className="min-w-[36px] min-h-[36px] rounded-xl text-[#9A8A74] hover:text-[#C24C57] hover:bg-[#FFF2F2] flex items-center justify-center disabled:opacity-40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Create Shop Item Sheet */}
      <BottomSheet
        open={addShopOpen}
        onClose={() => setAddShopOpen(false)}
        title="새 특권 쿠폰 추가"
        footer={
          <button
            type="button"
            disabled={busyId === 'create_shop' || !itemTitle.trim()}
            onClick={handleCreateShop}
            className="w-full min-h-[48px] rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-sm font-bold"
          >
            상점에 등록
          </button>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#5C4C3A] mb-1">쿠폰 이름</label>
            <input
              type="text"
              maxLength={40}
              value={itemTitle}
              onChange={(e) => setItemTitle(e.target.value)}
              placeholder="예: 짝꿍 지정권"
              className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#5C4C3A] mb-1">사용 안내</label>
            <textarea
              rows={2}
              maxLength={120}
              value={itemDesc}
              onChange={(e) => setItemDesc(e.target.value)}
              placeholder="쿠폰의 효력과 사용 조건을 간단히 적어 주세요."
              className="w-full p-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">가격</label>
              <input
                type="number"
                min={1}
                value={itemPrice}
                onChange={(e) => setItemPrice(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">수량</label>
              <input
                type="number"
                min={1}
                value={itemStock}
                onChange={(e) => setItemStock(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#5C4C3A] mb-1">분류</label>
              <select
                value={itemCat}
                onChange={(e) => setItemCat(e.target.value as ShopCategory)}
                className="w-full min-h-[44px] px-2.5 rounded-2xl border-2 border-[#E5D9B8] text-xs bg-white"
              >
                {(Object.keys(SHOP_CATEGORY_LABELS) as ShopCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {SHOP_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </BottomSheet>

      {/* Create Auction Sheet */}
      <BottomSheet
        open={addAuctionOpen}
        onClose={() => setAddAuctionOpen(false)}
        title="월말 희귀 경매 개설"
        footer={
          <button
            type="button"
            disabled={busyId === 'create_auc' || !aucTitle.trim()}
            onClick={handleCreateAuction}
            className="w-full min-h-[48px] rounded-2xl bg-[#46A87C] border-b-[3px] border-[#2E7D58] text-white text-sm font-bold"
          >
            경매 시작하기
          </button>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#5C4C3A] mb-1">경매 희귀 품목</label>
            <input
              type="text"
              maxLength={50}
              value={aucTitle}
              onChange={(e) => setAucTitle(e.target.value)}
              placeholder="예: 인기 간식 세트 교환권"
              className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#5C4C3A] mb-1">설명</label>
            <textarea
              rows={2}
              maxLength={140}
              value={aucDesc}
              onChange={(e) => setAucDesc(e.target.value)}
              placeholder="한 달에 한 번 열리는 특별 보상 설명"
              className="w-full p-3 rounded-2xl border-2 border-[#E5D9B8] bg-white text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#5C4C3A] mb-1">시작 입찰가 ({kingdom.currencyName})</label>
            <input
              type="number"
              min={1}
              value={aucStart}
              onChange={(e) => setAucStart(Number(e.target.value))}
              className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#E5D9B8] bg-white font-mono text-sm"
            />
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
