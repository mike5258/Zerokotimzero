import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, CheckCircle2 } from 'lucide-react';
import type { CurrencyCode, MarketAsset, UserProfile } from '../types';

interface WalletSwapProps {
  user: UserProfile;
  assets: MarketAsset[];
  usdToRub: number;
  token: string;
  onUserUpdate: (user: UserProfile) => void;
}

export const WalletSwap: React.FC<WalletSwapProps> = ({
  user,
  assets,
  usdToRub,
  token,
  onUserUpdate,
}) => {
  const [fromCurrency, setFromCurrency] = useState<CurrencyCode>('BTC');
  const [toCurrency, setToCurrency] = useState<CurrencyCode>('TON');
  const [swapAmount, setSwapAmount] = useState<string>('0.01');
  const [swapLoading, setSwapLoading] = useState(false);
  const [swapFeedback, setSwapFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const btcUsd = assets.find((a) => a.symbol === 'BTC')?.price || 89450;
  const tonUsd = assets.find((a) => a.symbol === 'TON')?.price || 5.84;

  const getUsdRate = (curr: CurrencyCode) => {
    if (curr === 'USD') return 1;
    if (curr === 'RUB') return 1 / usdToRub;
    if (curr === 'BTC') return btcUsd;
    return tonUsd;
  };

  const getBalance = (curr: CurrencyCode) => {
    if (curr === 'BTC') return user.balances.btc;
    if (curr === 'TON') return user.balances.ton;
    if (curr === 'USD') return user.balances.usd;
    return user.balances.rub;
  };

  const swapNum = Number(swapAmount) || 0;
  const estimatedOutput = useMemo(() => {
    if (swapNum <= 0 || fromCurrency === toCurrency) return 0;
    const usdVal = swapNum * getUsdRate(fromCurrency);
    return usdVal / getUsdRate(toCurrency);
  }, [swapNum, fromCurrency, toCurrency, btcUsd, tonUsd, usdToRub]);

  const handleFlipCurrencies = () => {
    setFromCurrency(toCurrency);
    setToCurrency(fromCurrency);
    setSwapFeedback(null);
  };

  const handleSwapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSwapFeedback(null);
    setSwapLoading(true);
    try {
      const res = await fetch('/api/wallet/convert', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fromCurrency,
          toCurrency,
          amount: swapNum,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSwapFeedback({ type: 'err', text: data.error || 'Almashtirish amalga oshmadi' });
        return;
      }
      onUserUpdate(data.user);
      setSwapFeedback({
        type: 'ok',
        text: `${swapNum} ${fromCurrency} → ${data.receivedAmount} ${toCurrency} muvaffaqiyatli almashtirildi`,
      });
    } catch {
      setSwapFeedback({ type: 'err', text: 'Server bilan aloqa xatosi' });
    } finally {
      setSwapLoading(false);
    }
  };

  const swapHistory = useMemo(
    () => user.transactions.filter((t) => t.type === 'swap'),
    [user.transactions]
  );

  const walletCards: Array<{
    code: CurrencyCode;
    label: string;
    balance: string;
    usdEquiv: number;
  }> = [
    {
      code: 'BTC',
      label: 'Bitcoin',
      balance: user.balances.btc.toFixed(6),
      usdEquiv: user.balances.btc * btcUsd,
    },
    {
      code: 'TON',
      label: 'Toncoin',
      balance: user.balances.ton.toFixed(2),
      usdEquiv: user.balances.ton * tonUsd,
    },
    {
      code: 'USD',
      label: 'AQSH Dollari',
      balance: user.balances.usd.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
      usdEquiv: user.balances.usd,
    },
    {
      code: 'RUB',
      label: 'Rossiya Rubli',
      balance: user.balances.rub.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
      usdEquiv: user.balances.rub / usdToRub,
    },
  ];

  const livePairs = [
    { label: '1 BTC → TON', value: `${(btcUsd / tonUsd).toLocaleString('en-US', { maximumFractionDigits: 2 })} TON` },
    { label: '1 BTC → USD ($)', value: `$${btcUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}` },
    { label: '1 BTC → RUB (₽)', value: `₽${(btcUsd * usdToRub).toLocaleString('en-US', { maximumFractionDigits: 0 })}` },
    { label: '1 TON → USD ($)', value: `$${tonUsd.toFixed(4)}` },
    { label: '1 TON → RUB (₽)', value: `₽${(tonUsd * usdToRub).toFixed(2)}` },
    { label: '1 USD ($) → RUB (₽)', value: `₽${usdToRub.toFixed(2)}` },
  ];

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="border-b border-slate-800/80 pb-5 space-y-1">
        <h1 className="font-display text-2xl font-bold text-white">
          Hamyon va Valyuta Almashtirish
        </h1>
        <p className="text-sm text-slate-400">
          BTC, TON, Rubl (₽) va Dollar ($) o‘rtasida jonli bozor kursi bo‘yicha oniy konvertatsiya.
        </p>
      </div>

      {/* 4 Wallet Balances Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {walletCards.map((card) => (
          <div
            key={card.code}
            className="bg-[#0E1420] border border-slate-800/90 rounded-2xl p-5 space-y-1.5"
          >
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="font-medium text-slate-300">{card.label}</span>
              <span className="font-mono-num text-amber-400">{card.code}</span>
            </div>
            <div className="text-2xl font-bold font-mono-num text-white">
              {card.code === 'USD' ? '$' : card.code === 'RUB' ? '₽' : ''}
              {card.balance} {card.code === 'BTC' || card.code === 'TON' ? card.code : ''}
            </div>
            <div className="text-xs font-mono-num text-slate-500">
              ≈ ${card.usdEquiv.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        ))}
      </section>

      {/* Main Two Columns: Swap Terminal & Live Rates + History */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 bg-[#0E1420] border border-slate-800/90 rounded-2xl p-6 space-y-5">
          <h2 className="font-display text-base font-bold text-white">Tezkor Almashtirish</h2>

          <form onSubmit={handleSwapSubmit} className="space-y-4">
            <div className="bg-[#070B12] border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Qaysi valyutadan</span>
                <span className="font-mono-num">
                  Mavjud: {getBalance(fromCurrency)} {fromCurrency}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  step="any"
                  min="0.000001"
                  required
                  value={swapAmount}
                  onChange={(e) => setSwapAmount(e.target.value)}
                  className="flex-1 bg-transparent text-2xl font-mono-num font-bold text-white outline-none min-w-0"
                />
                <select
                  value={fromCurrency}
                  onChange={(e) => setFromCurrency(e.target.value as CurrencyCode)}
                  className="bg-[#0E1420] border border-slate-700 rounded-xl px-3.5 py-2 text-sm font-semibold text-white outline-none"
                >
                  <option value="BTC">BTC</option>
                  <option value="TON">TON</option>
                  <option value="USD">USD ($)</option>
                  <option value="RUB">RUB (₽)</option>
                </select>
              </div>
              <div className="flex items-center gap-2 pt-1">
                {[0.25, 0.5, 0.75, 1].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => {
                      const bal = getBalance(fromCurrency);
                      const dec = fromCurrency === 'BTC' ? 6 : fromCurrency === 'TON' ? 4 : 2;
                      setSwapAmount((bal * pct).toFixed(dec));
                    }}
                    className="text-[11px] font-mono-num px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 cursor-pointer"
                  >
                    {pct * 100}%
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-center -my-2 relative z-10">
              <button
                type="button"
                onClick={handleFlipCurrencies}
                aria-label="Valyutalarni almashtirish"
                className="p-2.5 rounded-full bg-slate-800 border border-slate-700 hover:border-amber-500 text-amber-400 transition-colors cursor-pointer"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#070B12] border border-slate-800 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Qaysi valyutaga</span>
                <span className="font-mono-num">
                  Hozirgi: {getBalance(toCurrency)} {toCurrency}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex-1 text-2xl font-mono-num font-bold text-emerald-400 truncate">
                  {estimatedOutput.toLocaleString('en-US', {
                    maximumFractionDigits: toCurrency === 'BTC' ? 6 : toCurrency === 'TON' ? 4 : 2,
                  })}
                </div>
                <select
                  value={toCurrency}
                  onChange={(e) => setToCurrency(e.target.value as CurrencyCode)}
                  className="bg-[#0E1420] border border-slate-700 rounded-xl px-3.5 py-2 text-sm font-semibold text-white outline-none"
                >
                  <option value="TON">TON</option>
                  <option value="RUB">RUB (₽)</option>
                  <option value="USD">USD ($)</option>
                  <option value="BTC">BTC</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400 px-1">
              <span>Jonli kurs:</span>
              <span className="font-mono-num text-slate-200">
                1 {fromCurrency} ={' '}
                {(getUsdRate(fromCurrency) / getUsdRate(toCurrency)).toLocaleString('en-US', {
                  maximumFractionDigits: toCurrency === 'BTC' ? 6 : 4,
                })}{' '}
                {toCurrency}
              </span>
            </div>

            {swapFeedback && (
              <div
                className={`text-xs px-4 py-3 rounded-xl border flex items-center gap-2 ${
                  swapFeedback.type === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/40 text-rose-300'
                }`}
              >
                {swapFeedback.type === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                <span>{swapFeedback.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={swapLoading || fromCurrency === toCurrency || swapNum <= 0}
              className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold text-sm py-3 px-4 rounded-xl transition-colors cursor-pointer"
            >
              {swapLoading ? 'Almashtirilmoqda...' : `${fromCurrency} → ${toCurrency} almashtirish`}
            </button>
          </form>
        </div>

        {/* Right: Live Conversion Rates Matrix + Swap History */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-[#0E1420] border border-slate-800/90 rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-white">Jonli valyuta kurslari</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {livePairs.map((pair) => (
                <div
                  key={pair.label}
                  className="bg-[#070B12] border border-slate-800 rounded-xl px-4 py-3 flex items-center justify-between"
                >
                  <span className="text-xs text-slate-400">{pair.label}</span>
                  <span className="text-xs font-mono-num font-semibold text-white">{pair.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#0E1420] border border-slate-800/90 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800/80 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-white">Almashtirish tarixi</h2>
              <span className="text-xs font-mono-num text-slate-400">{swapHistory.length} ta</span>
            </div>
            {swapHistory.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                Hali konvertatsiya amallari bajarilmagan.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/60 max-h-[260px] overflow-y-auto">
                {swapHistory.map((tx) => (
                  <div key={tx.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-white">{tx.title}</div>
                      <div className="text-xs text-slate-400">
                        {tx.details} · {new Date(tx.createdAt).toLocaleTimeString('uz-UZ')}
                      </div>
                    </div>
                    <div className="text-sm font-mono-num font-semibold text-emerald-400">
                      {tx.amountLabel}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
