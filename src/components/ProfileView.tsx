import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Globe,
  Search,
  Send,
  TrendingUp,
  Wifi,
} from 'lucide-react';
import { REGIONS_TOP_50 } from '../data/regions';
import type { MarketAsset, UserProfile } from '../types';
import { AssetBadge } from './AssetBadge';

interface ProfileViewProps {
  user: UserProfile;
  assets: MarketAsset[];
  usdToRub: number;
  onNavigate: (tab: 'profile' | 'transfer' | 'swap' | 'trade' | 'admin') => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  assets,
  usdToRub,
  onNavigate,
}) => {
  const [copiedId, setCopiedId] = useState(false);
  const [copiedCard, setCopiedCard] = useState(false);
  const [regionQuery, setRegionQuery] = useState('');

  const btcUsd = assets.find((a) => a.symbol === 'BTC')?.price || 89450;
  const tonUsd = assets.find((a) => a.symbol === 'TON')?.price || 5.84;

  const breakdown = useMemo(() => {
    const btcVal = user.balances.btc * btcUsd;
    const tonVal = user.balances.ton * tonUsd;
    const usdVal = user.balances.usd;
    const rubVal = user.balances.rub / usdToRub;
    const stockVal = Object.values(user.positions).reduce((acc, pos) => {
      if (pos.symbol === 'BTC' || pos.symbol === 'TON') return acc;
      const p = assets.find((a) => a.symbol === pos.symbol)?.price || pos.avgEntryUsd;
      return acc + pos.quantity * p;
    }, 0);
    const total = btcVal + tonVal + usdVal + rubVal + stockVal;
    return { btcVal, tonVal, usdVal, rubVal, stockVal, total };
  }, [user, assets, btcUsd, tonUsd, usdToRub]);

  const totalPortfolioUsd = breakdown.total;
  const totalPortfolioRub = totalPortfolioUsd * usdToRub;
  const maxRegionVol = REGIONS_TOP_50[0]?.volumeBtc || 14820.45;

  const handleCopy = (val: string, kind: 'id' | 'card') => {
    navigator.clipboard?.writeText(val);
    if (kind === 'id') {
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } else {
      setCopiedCard(true);
      setTimeout(() => setCopiedCard(false), 1800);
    }
  };

  const filteredRegions = useMemo(() => {
    const q = regionQuery.trim().toLowerCase();
    if (!q) return REGIONS_TOP_50;
    return REGIONS_TOP_50.filter(
      (r) => r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q)
    );
  }, [regionQuery]);

  const pct = (part: number) =>
    totalPortfolioUsd > 0 ? Math.max(0, Math.min(100, (part / totalPortfolioUsd) * 100)) : 0;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-10">
      {/* Top Row: Virtual Titanium Card & Wallet Summary */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 bg-gradient-to-br from-[#1C2438] via-[#0F1625] to-[#080B12] border border-slate-700/80 rounded-2xl p-7 flex flex-col justify-between min-h-[280px] shadow-2xl shadow-black/40">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <span className="text-[11px] font-semibold tracking-wide text-amber-400">
                Kamronov Black Card
              </span>
              <h1 className="font-display text-xl font-bold text-white">{user.fullName}</h1>
              <p className="text-xs font-mono-num text-slate-400">{user.phone}</p>
            </div>

            <div className="flex items-center gap-3 text-slate-400">
              <Wifi className="w-5 h-5 rotate-90" />
              <svg width="38" height="28" viewBox="0 0 38 28" fill="none" aria-hidden="true">
                <rect
                  x="0.5"
                  y="0.5"
                  width="37"
                  height="27"
                  rx="5.5"
                  fill="#D4AF37"
                  fillOpacity="0.18"
                  stroke="#F59E0B"
                  strokeOpacity="0.6"
                />
                <path
                  d="M12 1V27M26 1V27M1 10H12M26 10H37M1 18H12M26 18H37"
                  stroke="#F59E0B"
                  strokeOpacity="0.45"
                />
              </svg>
            </div>
          </div>

          <div className="my-6 space-y-1">
            <div className="text-[11px] text-slate-400">Umumiy hisob qiymati</div>
            <div className="text-3xl font-bold font-mono-num text-white tracking-tight">
              ${totalPortfolioUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="text-xs font-mono-num text-slate-400">
              ≈ ₽{totalPortfolioRub.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-700/60 flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <div className="text-[10px] text-slate-500">Karta raqami</div>
              <button
                type="button"
                onClick={() => handleCopy(user.cardNumber, 'card')}
                className="flex items-center gap-2 font-mono-num text-sm font-semibold text-slate-100 hover:text-amber-300 transition-colors cursor-pointer"
              >
                <span>{user.cardNumber}</span>
                {copiedCard ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                )}
              </button>
            </div>

            <div className="flex items-end gap-5">
              <div className="space-y-1 text-right">
                <div className="text-[10px] text-slate-500">Muddat</div>
                <div className="font-mono-num text-xs text-slate-300">{user.cardExpiry}</div>
              </div>
              <div className="space-y-1 text-right">
                <div className="text-[10px] text-slate-500">Random ID</div>
                <button
                  type="button"
                  onClick={() => handleCopy(user.randomId, 'id')}
                  className="inline-flex items-center gap-1.5 font-mono-num text-sm font-bold text-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
                >
                  <span>ID-{user.randomId}</span>
                  {copiedId ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Wallet Allocation & 4 Balances */}
        <div className="lg:col-span-7 bg-[#0E1420] border border-slate-800/90 rounded-2xl p-6 sm:p-7 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">Hamyon portfeli</h2>
              <span className="text-xs font-mono-num text-slate-400">
                1 BTC = ${btcUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
            </div>

            {/* Clean Portfolio Allocation Bar */}
            <div className="space-y-2">
              <div className="h-2 w-full bg-[#070B12] rounded-full overflow-hidden flex">
                {totalPortfolioUsd > 0 ? (
                  <>
                    <div
                      className="bg-amber-400 h-full"
                      style={{ width: `${pct(breakdown.btcVal)}%` }}
                    />
                    <div
                      className="bg-sky-400 h-full"
                      style={{ width: `${pct(breakdown.tonVal)}%` }}
                    />
                    <div
                      className="bg-emerald-400 h-full"
                      style={{ width: `${pct(breakdown.usdVal)}%` }}
                    />
                    <div
                      className="bg-slate-400 h-full"
                      style={{ width: `${pct(breakdown.rubVal + breakdown.stockVal)}%` }}
                    />
                  </>
                ) : (
                  <div className="bg-slate-800 h-full w-full" />
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div className="bg-[#070B12] border border-slate-800/90 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <AssetBadge symbol="BTC" size="sm" />
                  <span className="text-[11px] font-mono-num text-slate-500">
                    {pct(breakdown.btcVal).toFixed(0)}%
                  </span>
                </div>
                <div className="text-base font-bold font-mono-num text-amber-400">
                  {user.balances.btc.toFixed(6)}
                </div>
                <div className="text-[11px] text-slate-400">Bitcoin (BTC)</div>
              </div>

              <div className="bg-[#070B12] border border-slate-800/90 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <AssetBadge symbol="TON" size="sm" />
                  <span className="text-[11px] font-mono-num text-slate-500">
                    {pct(breakdown.tonVal).toFixed(0)}%
                  </span>
                </div>
                <div className="text-base font-bold font-mono-num text-sky-400">
                  {user.balances.ton.toFixed(2)}
                </div>
                <div className="text-[11px] text-slate-400">Toncoin (TON)</div>
              </div>

              <div className="bg-[#070B12] border border-slate-800/90 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 flex items-center justify-center text-xs font-bold">
                    $
                  </div>
                  <span className="text-[11px] font-mono-num text-slate-500">
                    {pct(breakdown.usdVal).toFixed(0)}%
                  </span>
                </div>
                <div className="text-base font-bold font-mono-num text-emerald-400">
                  ${user.balances.usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className="text-[11px] text-slate-400">Dollar (USD)</div>
              </div>

              <div className="bg-[#070B12] border border-slate-800/90 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="w-7 h-7 rounded-lg bg-slate-500/15 border border-slate-500/40 text-slate-200 flex items-center justify-center text-xs font-bold">
                    ₽
                  </div>
                  <span className="text-[11px] font-mono-num text-slate-500">
                    {pct(breakdown.rubVal).toFixed(0)}%
                  </span>
                </div>
                <div className="text-base font-bold font-mono-num text-slate-100">
                  ₽{user.balances.rub.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className="text-[11px] text-slate-400">Rubl (RUB)</div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => onNavigate('transfer')}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#070B12] border border-slate-800 hover:border-emerald-500/60 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4 text-emerald-400" />
              <span>ID orqali BTC yuborish</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('swap')}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#070B12] border border-slate-800 hover:border-sky-500/60 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4 text-sky-400" />
              <span>TON / ₽ / $ ga almashtirish</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('trade')}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-xs font-semibold text-slate-950 transition-colors cursor-pointer"
            >
              <TrendingUp className="w-4 h-4" />
              <span>Bozor & Savdo</span>
            </button>
          </div>
        </div>
      </section>

      {/* Bottom of Profile: Top 50 Regions Ranking with Russia #1 */}
      <section className="bg-[#0E1420] border border-slate-800/90 rounded-2xl overflow-hidden">
        <div className="p-6 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Globe className="w-5 h-5 text-amber-400" />
              <h2 className="font-display text-lg font-bold text-white">
                Global Regionlar Reytingi (Top 50)
              </h2>
            </div>
            <p className="text-xs text-slate-400">
              50 ta davlat va hududlar bo‘yicha savdo reytingi — 1-o‘rinda Rossiya
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={regionQuery}
              onChange={(e) => setRegionQuery(e.target.value)}
              placeholder="Region qidirish..."
              className="w-full bg-[#070B12] border border-slate-800 focus:border-amber-500 rounded-xl pl-9 pr-3 py-2 text-xs text-white outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#070B12] sticky top-0 z-10 border-b border-slate-800 text-xs text-slate-400">
              <tr>
                <th className="text-left font-medium px-6 py-3">O‘rin</th>
                <th className="text-left font-medium px-6 py-3">Region / Davlat</th>
                <th className="text-right font-medium px-6 py-3">Faol treyderlar</th>
                <th className="text-right font-medium px-6 py-3">24s BTC Hajmi</th>
                <th className="text-right font-medium px-6 py-3">O‘sish</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredRegions.map((reg) => {
                const isFirst = reg.rank === 1;
                const barW = Math.max(4, Math.round((reg.volumeBtc / maxRegionVol) * 100));
                return (
                  <tr
                    key={reg.rank}
                    className={
                      isFirst
                        ? 'bg-amber-500/10 hover:bg-amber-500/15 transition-colors'
                        : 'hover:bg-slate-800/30 transition-colors'
                    }
                  >
                    <td className="px-6 py-3 font-mono-num font-bold">
                      <span className={isFirst ? 'text-amber-400' : 'text-slate-400'}>
                        #{reg.rank}
                      </span>
                    </td>
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-mono-num text-slate-400 w-7">
                          {reg.code}
                        </span>
                        <span
                          className={
                            isFirst ? 'font-bold text-amber-300' : 'font-medium text-slate-200'
                          }
                        >
                          {reg.name}
                        </span>
                        {isFirst && (
                          <span className="text-[11px] font-medium text-amber-400">
                            · 1-o‘rin yetakchi
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-3 text-right font-mono-num text-slate-300">
                      {reg.tradersCount.toLocaleString('en-US')}
                    </td>
                    <td className="px-6 py-3 text-right font-mono-num text-white">
                      <div className="inline-flex flex-col items-end gap-1">
                        <span>
                          {reg.volumeBtc.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}{' '}
                          BTC
                        </span>
                        <div className="w-24 h-1 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${isFirst ? 'bg-amber-400' : 'bg-emerald-500/70'}`}
                            style={{ width: `${barW}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-3 text-right font-mono-num text-emerald-400">
                      +{reg.growthPct.toFixed(1)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
