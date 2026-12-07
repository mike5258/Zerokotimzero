import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  CandlestickChart,
  LineChart,
} from 'lucide-react';
import type { MarketAsset, SettlementCurrency, UserProfile } from '../types';
import { AssetBadge, MiniSparkline } from './AssetBadge';
import { LiveChart } from './LiveChart';

interface TradingTerminalProps {
  assets: MarketAsset[];
  usdToRub: number;
  user: UserProfile;
  token: string;
  onUserUpdate: (user: UserProfile) => void;
}

export const TradingTerminal: React.FC<TradingTerminalProps> = ({
  assets,
  usdToRub,
  user,
  token,
  onUserUpdate,
}) => {
  const [selectedSymbol, setSelectedSymbol] = useState<string>('BTC');
  const [marketFilter, setMarketFilter] = useState<'all' | 'crypto' | 'stock'>('all');
  const [chartMode, setChartMode] = useState<'candles' | 'area'>('candles');
  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [paymentCurrency, setPaymentCurrency] = useState<SettlementCurrency>('USD');
  const [quantityInput, setQuantityInput] = useState<string>('0.01');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [bottomTab, setBottomTab] = useState<'positions' | 'orderbook' | 'history'>('positions');

  const selectedAsset = useMemo(
    () => assets.find((a) => a.symbol === selectedSymbol) || assets[0],
    [assets, selectedSymbol]
  );

  const btcPriceUsd = useMemo(
    () => assets.find((a) => a.symbol === 'BTC')?.price || 89450,
    [assets]
  );

  const filteredAssets = useMemo(() => {
    if (marketFilter === 'all') return assets;
    return assets.filter((a) => a.category === marketFilter);
  }, [assets, marketFilter]);

  const effectivePaymentCurrency: SettlementCurrency =
    selectedAsset?.symbol === 'BTC' && paymentCurrency === 'BTC' ? 'USD' : paymentCurrency;

  const getAvailableBalance = (curr: SettlementCurrency) => {
    if (curr === 'USD') return user.balances.usd;
    if (curr === 'RUB') return user.balances.rub;
    return user.balances.btc;
  };

  const getCurrencyUsdRate = (curr: SettlementCurrency) => {
    if (curr === 'USD') return 1;
    if (curr === 'RUB') return 1 / usdToRub;
    return btcPriceUsd;
  };

  const quantityNum = Number(quantityInput) || 0;
  const orderUsdTotal = selectedAsset ? quantityNum * selectedAsset.price : 0;
  const settlementTotal = orderUsdTotal / getCurrencyUsdRate(effectivePaymentCurrency);

  const availableAssetQty = useMemo(() => {
    if (!selectedAsset) return 0;
    if (selectedAsset.symbol === 'BTC') return user.balances.btc;
    if (selectedAsset.symbol === 'TON') return user.balances.ton;
    return user.positions[selectedAsset.symbol]?.quantity || 0;
  }, [selectedAsset, user]);

  // Derived realistic order book ladder around current live asset price
  const orderBook = useMemo(() => {
    if (!selectedAsset) return { asks: [], bids: [] };
    const p = selectedAsset.price;
    const step = p < 20 ? 0.005 : p < 500 ? 0.15 : p < 5000 ? 2.5 : 25;
    const asks = Array.from({ length: 6 }, (_, i) => {
      const price = p + (6 - i) * step;
      const size = Number(((0.25 + ((i * 37) % 100) / 45) * (p < 20 ? 120 : 1)).toFixed(3));
      return { price, size, depthPct: Math.min(100, 22 + ((6 - i) * 13)) };
    });
    const bids = Array.from({ length: 6 }, (_, i) => {
      const price = Math.max(0.01, p - (i + 1) * step);
      const size = Number(((0.3 + ((i * 41) % 100) / 40) * (p < 20 ? 120 : 1)).toFixed(3));
      return { price, size, depthPct: Math.min(100, 25 + ((i + 1) * 12)) };
    });
    return { asks, bids };
  }, [selectedAsset]);

  const handlePercentFill = (pct: number) => {
    if (!selectedAsset) return;
    if (side === 'BUY') {
      const avail = getAvailableBalance(effectivePaymentCurrency);
      const maxUsd = avail * getCurrencyUsdRate(effectivePaymentCurrency);
      const targetQty = (maxUsd * pct) / selectedAsset.price;
      const decimals = selectedAsset.symbol === 'BTC' ? 6 : 4;
      setQuantityInput(targetQty > 0 ? targetQty.toFixed(decimals) : '0');
    } else {
      const targetQty = availableAssetQty * pct;
      const decimals = selectedAsset.symbol === 'BTC' ? 6 : 4;
      setQuantityInput(targetQty > 0 ? targetQty.toFixed(decimals) : '0');
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAsset) return;
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/trade/order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          symbol: selectedAsset.symbol,
          side,
          paymentCurrency: effectivePaymentCurrency,
          quantity: quantityNum,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || 'Order bajarilmadi' });
        return;
      }
      onUserUpdate(data.user);
      setFeedback({
        type: 'ok',
        text:
          side === 'BUY'
            ? `${quantityNum} ${selectedAsset.symbol} muvaffaqiyatli sotib olindi`
            : `${quantityNum} ${selectedAsset.symbol} muvaffaqiyatli sotildi`,
      });
    } catch {
      setFeedback({ type: 'err', text: 'Server bilan aloqa xatosi' });
    } finally {
      setSubmitting(false);
    }
  };

  const formatAssetPrice = (price: number) => {
    if (price < 20) return `$${price.toFixed(4)}`;
    return `$${price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const openPositionsList = useMemo(
    () => Object.values(user.positions).filter((p) => p.quantity > 0.000001),
    [user.positions]
  );

  const tradeTransactions = useMemo(
    () => user.transactions.filter((t) => t.type === 'buy' || t.type === 'sell'),
    [user.transactions]
  );

  if (!selectedAsset) return null;
  const isUp = selectedAsset.changePct >= 0;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Top Selected Asset Ticker Strip */}
      <div className="bg-[#0E1420] border border-slate-800/90 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-center gap-3.5">
          <AssetBadge symbol={selectedAsset.symbol} size="lg" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-lg font-bold text-white">
                {selectedAsset.symbol}/USD
              </h1>
              <span className="text-xs text-slate-400">{selectedAsset.name}</span>
            </div>
            <div className="text-[11px] text-slate-500">
              {selectedAsset.category === 'crypto' ? 'Kriptovalyuta bozori' : 'Fond birjasi aksiyasi'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 sm:gap-8 text-xs">
          <div>
            <div className="text-slate-500">Joriy narx</div>
            <div
              className={`text-lg font-bold font-mono-num ${
                isUp ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {formatAssetPrice(selectedAsset.price)}
            </div>
          </div>
          <div>
            <div className="text-slate-500">24s O‘zgarish</div>
            <div
              className={`font-mono-num font-semibold ${
                isUp ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {isUp ? '+' : ''}
              {selectedAsset.changePct.toFixed(2)}%
            </div>
          </div>
          <div className="hidden sm:block">
            <div className="text-slate-500">24s Maksimum</div>
            <div className="font-mono-num text-slate-200">
              {formatAssetPrice(selectedAsset.high24h)}
            </div>
          </div>
          <div className="hidden sm:block">
            <div className="text-slate-500">24s Minimum</div>
            <div className="font-mono-num text-slate-200">
              {formatAssetPrice(selectedAsset.low24h)}
            </div>
          </div>
          <div className="hidden md:block">
            <div className="text-slate-500">24s Hajm</div>
            <div className="font-mono-num text-slate-200">
              {selectedAsset.volume24h.toLocaleString('en-US')}
            </div>
          </div>
        </div>
      </div>

      {/* Main 3-Column Trading Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Markets Watchlist */}
        <aside className="lg:col-span-3 bg-[#0E1420] border border-slate-800/90 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-slate-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-white">Bozorlar</h2>
              <span className="text-[11px] font-mono-num text-slate-400">
                1$ = {usdToRub.toFixed(2)}₽
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#070B12] rounded-xl border border-slate-800/80">
              {[
                { id: 'all', label: 'Barchasi' },
                { id: 'crypto', label: 'Kripto' },
                { id: 'stock', label: 'Kompaniya' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMarketFilter(tab.id as 'all' | 'crypto' | 'stock')}
                  className={`py-1.5 px-2 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    marketFilter === tab.id
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-800/60">
            {filteredAssets.map((asset) => {
              const active = asset.symbol === selectedAsset.symbol;
              const up = asset.changePct >= 0;
              return (
                <button
                  key={asset.symbol}
                  type="button"
                  onClick={() => {
                    setSelectedSymbol(asset.symbol);
                    setFeedback(null);
                    setQuantityInput(
                      asset.symbol === 'BTC' ? '0.01' : asset.category === 'crypto' ? '10' : '1'
                    );
                  }}
                  className={`w-full px-4 py-3 flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
                    active ? 'bg-amber-500/10' : 'hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AssetBadge symbol={asset.symbol} size="sm" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">{asset.symbol}</div>
                      <div className="text-[11px] text-slate-400 truncate">{asset.name}</div>
                    </div>
                  </div>

                  <div className="hidden xl:block">
                    <MiniSparkline candles={asset.candles} positive={up} />
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono-num font-semibold text-white">
                      {formatAssetPrice(asset.price)}
                    </div>
                    <div
                      className={`text-[11px] font-mono-num flex items-center justify-end gap-0.5 ${
                        up ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {up ? (
                        <ArrowUpRight className="w-3 h-3" />
                      ) : (
                        <ArrowDownRight className="w-3 h-3" />
                      )}
                      <span>
                        {up ? '+' : ''}
                        {asset.changePct.toFixed(2)}%
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Center: Chart + Positions / OrderBook */}
        <section className="lg:col-span-6 space-y-5">
          <div className="bg-[#0E1420] border border-slate-800/90 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <span className="text-xs font-medium text-slate-400">
                Jonli narx grafigi ({selectedAsset.symbol}/USD)
              </span>
              <div className="flex items-center gap-1 p-1 bg-[#070B12] border border-slate-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setChartMode('candles')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                    chartMode === 'candles'
                      ? 'bg-slate-800 text-amber-400'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <CandlestickChart className="w-3.5 h-3.5" />
                  <span>Shamcha</span>
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode('area')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                    chartMode === 'area'
                      ? 'bg-slate-800 text-amber-400'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <LineChart className="w-3.5 h-3.5" />
                  <span>Chiziqli</span>
                </button>
              </div>
            </div>

            <LiveChart
              symbol={selectedAsset.symbol}
              candles={selectedAsset.candles}
              currentPrice={selectedAsset.price}
              chartMode={chartMode}
            />
          </div>

          {/* Positions / Order Book / Trade History */}
          <div className="bg-[#0E1420] border border-slate-800/90 rounded-2xl overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-800/80 flex items-center gap-6 overflow-x-auto">
              <button
                type="button"
                onClick={() => setBottomTab('positions')}
                className={`text-xs sm:text-sm font-medium pb-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  bottomTab === 'positions'
                    ? 'border-amber-500 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                Mening aktivlarim ({openPositionsList.length})
              </button>
              <button
                type="button"
                onClick={() => setBottomTab('orderbook')}
                className={`text-xs sm:text-sm font-medium pb-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  bottomTab === 'orderbook'
                    ? 'border-amber-500 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                Buyurtmalar kitobi
              </button>
              <button
                type="button"
                onClick={() => setBottomTab('history')}
                className={`text-xs sm:text-sm font-medium pb-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  bottomTab === 'history'
                    ? 'border-amber-500 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                Savdo tarixi ({tradeTransactions.length})
              </button>
            </div>

            {bottomTab === 'positions' ? (
              openPositionsList.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-400">
                  Hozircha ochiq pozitsiyalar yo‘q. O‘ng tomondagi panel orqali savdo qiling.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-800/80 text-xs text-slate-400">
                        <th className="text-left font-medium px-4 py-2.5">Aktiv</th>
                        <th className="text-right font-medium px-4 py-2.5">Miqdor</th>
                        <th className="text-right font-medium px-4 py-2.5">Kirish narxi</th>
                        <th className="text-right font-medium px-4 py-2.5">Joriy qiymat</th>
                        <th className="text-right font-medium px-4 py-2.5">Foyda / Zarar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {openPositionsList.map((pos) => {
                        const live = assets.find((a) => a.symbol === pos.symbol);
                        const livePrice = live?.price || pos.avgEntryUsd;
                        const currentVal = pos.quantity * livePrice;
                        const costVal = pos.quantity * pos.avgEntryUsd;
                        const pnl = currentVal - costVal;
                        const pnlPct = costVal > 0 ? (pnl / costVal) * 100 : 0;
                        const profit = pnl >= 0;

                        return (
                          <tr
                            key={pos.symbol}
                            onClick={() => setSelectedSymbol(pos.symbol)}
                            className="hover:bg-slate-800/30 cursor-pointer transition-colors"
                          >
                            <td className="px-4 py-2.5 font-semibold text-white">
                              <div className="flex items-center gap-2">
                                <AssetBadge symbol={pos.symbol} size="sm" />
                                <span>{pos.symbol}</span>
                              </div>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono-num text-slate-200">
                              {pos.quantity}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono-num text-slate-400">
                              {formatAssetPrice(pos.avgEntryUsd)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono-num text-white">
                              ${currentVal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td
                              className={`px-4 py-2.5 text-right font-mono-num ${
                                profit ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {profit ? '+' : ''}${pnl.toFixed(2)} ({profit ? '+' : ''}
                              {pnlPct.toFixed(2)}%)
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            ) : bottomTab === 'orderbook' ? (
              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono-num">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-slate-500 pb-1 border-b border-slate-800">
                    <span>Sotib olish (Bid)</span>
                    <span>Hajm</span>
                  </div>
                  {orderBook.bids.map((row, idx) => (
                    <div key={idx} className="relative flex justify-between py-1 px-2 rounded overflow-hidden">
                      <div
                        className="absolute inset-y-0 right-0 bg-emerald-500/10"
                        style={{ width: `${row.depthPct}%` }}
                      />
                      <span className="relative text-emerald-400">{formatAssetPrice(row.price)}</span>
                      <span className="relative text-slate-300">{row.size}</span>
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-slate-500 pb-1 border-b border-slate-800">
                    <span>Sotish (Ask)</span>
                    <span>Hajm</span>
                  </div>
                  {orderBook.asks.map((row, idx) => (
                    <div key={idx} className="relative flex justify-between py-1 px-2 rounded overflow-hidden">
                      <div
                        className="absolute inset-y-0 right-0 bg-rose-500/10"
                        style={{ width: `${row.depthPct}%` }}
                      />
                      <span className="relative text-rose-400">{formatAssetPrice(row.price)}</span>
                      <span className="relative text-slate-300">{row.size}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : tradeTransactions.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-400">
                Hali savdo bitimlari amalga oshirilmagan.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/60 max-h-60 overflow-y-auto">
                {tradeTransactions.map((tx) => (
                  <div key={tx.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-slate-200">{tx.title}</div>
                      <div className="text-xs text-slate-500">
                        {tx.details} · {new Date(tx.createdAt).toLocaleTimeString('uz-UZ')}
                      </div>
                    </div>
                    <div
                      className={`text-sm font-mono-num font-medium ${
                        tx.type === 'buy' ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {tx.amountLabel}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right: Order Execution Ticket */}
        <aside className="lg:col-span-3 bg-[#0E1420] border border-slate-800/90 rounded-2xl p-5 space-y-5">
          <div className="grid grid-cols-2 p-1 bg-[#070B12] border border-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setSide('BUY');
                setFeedback(null);
              }}
              className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                side === 'BUY'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              SOTIB OLISH
            </button>
            <button
              type="button"
              onClick={() => {
                setSide('SELL');
                setFeedback(null);
              }}
              className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                side === 'SELL'
                  ? 'bg-rose-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              SOTISH
            </button>
          </div>

          <form onSubmit={handlePlaceOrder} className="space-y-4">
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-400">
                {side === 'BUY' ? 'To‘lov valyutasi (Hamyon / BTC)' : 'Tushum valyutasi'}
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['USD', 'RUB', 'BTC'] as SettlementCurrency[]).map((curr) => {
                  const disabled = selectedAsset.symbol === 'BTC' && curr === 'BTC';
                  const active = effectivePaymentCurrency === curr;
                  return (
                    <button
                      key={curr}
                      type="button"
                      disabled={disabled}
                      onClick={() => setPaymentCurrency(curr)}
                      className={`py-2 px-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap cursor-pointer ${
                        disabled
                          ? 'opacity-35 cursor-not-allowed border-slate-800 text-slate-600 bg-[#070B12]'
                          : active
                            ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                            : 'border-slate-800 bg-[#070B12] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      {curr === 'USD' ? 'USD ($)' : curr === 'RUB' ? 'RUB (₽)' : 'BTC'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between text-xs bg-[#070B12] border border-slate-800/80 rounded-xl px-3.5 py-2.5">
              <span className="text-slate-400">
                {side === 'BUY'
                  ? `Mavjud ${effectivePaymentCurrency}:`
                  : `Mavjud ${selectedAsset.symbol}:`}
              </span>
              <span className="font-mono-num font-semibold text-white">
                {side === 'BUY'
                  ? `${getAvailableBalance(effectivePaymentCurrency).toLocaleString('en-US', {
                      maximumFractionDigits: effectivePaymentCurrency === 'BTC' ? 6 : 2,
                    })} ${effectivePaymentCurrency}`
                  : `${availableAssetQty} ${selectedAsset.symbol}`}
              </span>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="order-qty" className="block text-xs font-medium text-slate-300">
                {selectedAsset.symbol} miqdori
              </label>
              <input
                id="order-qty"
                type="number"
                step="any"
                min="0.000001"
                required
                value={quantityInput}
                onChange={(e) => setQuantityInput(e.target.value)}
                className="w-full bg-[#070B12] border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-base font-mono-num font-semibold text-white outline-none transition-colors"
              />
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {[0.25, 0.5, 0.75, 1].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => handlePercentFill(pct)}
                  className="py-1.5 text-[11px] font-mono-num font-medium rounded-lg bg-[#070B12] border border-slate-800 hover:border-slate-600 text-slate-300 transition-colors cursor-pointer"
                >
                  {pct * 100}%
                </button>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-800/80 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Joriy narx:</span>
                <span className="font-mono-num text-slate-200">
                  {formatAssetPrice(selectedAsset.price)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Jami ({effectivePaymentCurrency}):</span>
                <span className="font-mono-num font-semibold text-white">
                  {settlementTotal.toLocaleString('en-US', {
                    minimumFractionDigits: effectivePaymentCurrency === 'BTC' ? 6 : 2,
                    maximumFractionDigits: effectivePaymentCurrency === 'BTC' ? 6 : 2,
                  })}{' '}
                  {effectivePaymentCurrency}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">USD ekvivalenti:</span>
                <span className="font-mono-num text-slate-300">
                  ${orderUsdTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            {feedback && (
              <div
                role="status"
                className={`text-xs px-3.5 py-2.5 rounded-xl border ${
                  feedback.type === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/40 text-rose-300'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || quantityNum <= 0}
              className={`w-full py-3 px-4 rounded-xl text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-50 ${
                side === 'BUY'
                  ? 'bg-emerald-600 hover:bg-emerald-500'
                  : 'bg-rose-600 hover:bg-rose-500'
              }`}
            >
              {submitting
                ? 'Bajarilmoqda...'
                : side === 'BUY'
                  ? `${selectedAsset.symbol} sotib olish`
                  : `${selectedAsset.symbol} sotish`}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
};
