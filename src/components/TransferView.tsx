import React, { useMemo, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Copy, Check, Search, Send, UserCheck } from 'lucide-react';
import type { MarketAsset, UserProfile } from '../types';

interface TransferViewProps {
  user: UserProfile;
  assets: MarketAsset[];
  usdToRub: number;
  token: string;
  onUserUpdate: (user: UserProfile) => void;
}

export const TransferView: React.FC<TransferViewProps> = ({
  user,
  assets,
  usdToRub,
  token,
  onUserUpdate,
}) => {
  const [recipientId, setRecipientId] = useState('');
  const [amount, setAmount] = useState('0.005');
  const [lookupResult, setLookupResult] = useState<{ fullName: string; randomId: string } | null>(
    null
  );
  const [loading, setLoading] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);
  const [copiedMyId, setCopiedMyId] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const btcUsd = assets.find((a) => a.symbol === 'BTC')?.price || 89450;
  const amountNum = Number(amount) || 0;
  const usdValue = amountNum * btcUsd;
  const rubValue = usdValue * usdToRub;

  const transferHistory = useMemo(
    () => user.transactions.filter((t) => t.type === 'transfer_in' || t.type === 'transfer_out'),
    [user.transactions]
  );

  const handleCopyMyId = () => {
    navigator.clipboard?.writeText(user.randomId);
    setCopiedMyId(true);
    setTimeout(() => setCopiedMyId(false), 1800);
  };

  const handleLookup = async () => {
    const clean = recipientId.trim();
    if (!clean) return;
    setFeedback(null);
    setLookupResult(null);
    setLookingUp(true);
    try {
      const res = await fetch('/api/wallet/lookup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ randomId: clean }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || 'ID topilmadi' });
        return;
      }
      if (data.isSelf) {
        setFeedback({ type: 'err', text: 'O‘zingizning ID raqamingizga yubora olmaysiz' });
        return;
      }
      setLookupResult({ fullName: data.fullName, randomId: data.randomId });
    } catch {
      setFeedback({ type: 'err', text: 'Server bilan aloqa xatosi' });
    } finally {
      setLookingUp(false);
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setLoading(true);
    try {
      const res = await fetch('/api/wallet/transfer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          randomId: recipientId.trim(),
          amount: amountNum,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || 'O‘tkazma amalga oshmadi' });
        return;
      }
      onUserUpdate(data.user);
      setLookupResult(null);
      setRecipientId('');
      setFeedback({
        type: 'ok',
        text: `${amountNum} BTC muvaffaqiyatli yuborildi → ${data.recipientName}`,
      });
    } catch {
      setFeedback({ type: 'err', text: 'Server bilan aloqa xatosi' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-white">
            Random ID orqali BTC yuborish
          </h1>
          <p className="text-sm text-slate-400">
            Foydalanuvchining 6 xonali ID raqamini kiriting va komissiyasiz Bitcoin o‘tkazing.
          </p>
        </div>

        <div className="bg-[#0E1420] border border-slate-800 rounded-xl px-4 py-2.5 flex items-center gap-4">
          <div>
            <div className="text-[11px] text-slate-400">Sizning shaxsiy ID</div>
            <div className="text-sm font-mono-num font-bold text-amber-400">ID-{user.randomId}</div>
          </div>
          <button
            type="button"
            onClick={handleCopyMyId}
            className="p-2 rounded-lg bg-[#070B12] border border-slate-800 hover:border-amber-500 text-slate-300 transition-colors cursor-pointer"
            title="ID nusxalash"
          >
            {copiedMyId ? (
              <Check className="w-4 h-4 text-emerald-400" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Transfer Form */}
        <div className="lg:col-span-6 bg-[#0E1420] border border-slate-800/90 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between bg-[#070B12] border border-slate-800 rounded-xl px-4 py-3">
            <span className="text-xs text-slate-400">Yuborish uchun mavjud BTC</span>
            <span className="text-base font-mono-num font-bold text-amber-400">
              {user.balances.btc.toFixed(6)} BTC
            </span>
          </div>

          <form onSubmit={handleTransfer} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="p2p-id" className="block text-xs font-medium text-slate-300">
                Qabul qiluvchi Random ID
              </label>
              <div className="flex gap-2">
                <input
                  id="p2p-id"
                  type="text"
                  required
                  value={recipientId}
                  onChange={(e) => {
                    setRecipientId(e.target.value);
                    setLookupResult(null);
                  }}
                  placeholder="Masalan: 100001 yoki 482910"
                  className="flex-1 bg-[#070B12] border border-slate-800 focus:border-amber-500 rounded-xl px-4 py-2.5 text-sm font-mono-num text-white outline-none"
                />
                <button
                  type="button"
                  disabled={lookingUp || !recipientId.trim()}
                  onClick={handleLookup}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs font-medium text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>{lookingUp ? 'Qidirilmoqda...' : 'Tekshirish'}</span>
                </button>
              </div>
            </div>

            {lookupResult && (
              <div className="flex items-center justify-between bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-3 text-xs">
                <div className="flex items-center gap-2 text-emerald-300">
                  <UserCheck className="w-4 h-4 shrink-0" />
                  <span>
                    Qabul qiluvchi: <strong>{lookupResult.fullName}</strong>
                  </span>
                </div>
                <span className="font-mono-num text-emerald-400">ID-{lookupResult.randomId}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="p2p-amount" className="block text-xs font-medium text-slate-300">
                Yuboriladigan BTC miqdori
              </label>
              <input
                id="p2p-amount"
                type="number"
                step="any"
                min="0.000001"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full bg-[#070B12] border border-slate-800 focus:border-amber-500 rounded-xl px-4 py-3 text-lg font-mono-num font-bold text-white outline-none"
              />
              <div className="flex items-center justify-between text-xs font-mono-num text-slate-400 pt-1">
                <span>≈ ${usdValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                <span>≈ ₽{rubValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {[0.1, 0.25, 0.5, 1].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setAmount((user.balances.btc * pct).toFixed(6))}
                  className="py-2 rounded-lg bg-[#070B12] border border-slate-800 hover:border-slate-600 text-xs font-mono-num text-slate-300 cursor-pointer"
                >
                  {pct * 100}%
                </button>
              ))}
            </div>

            {feedback && (
              <div
                className={`text-xs px-4 py-3 rounded-xl border flex items-center gap-2 ${
                  feedback.type === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/40 text-rose-300'
                }`}
              >
                {feedback.type === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                <span>{feedback.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || amountNum <= 0}
              className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-sm py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{loading ? 'Yuborilmoqda...' : 'BTC yuborishni tasdiqlash'}</span>
            </button>
          </form>
        </div>

        {/* P2P Transfer Ledger */}
        <div className="lg:col-span-6 bg-[#0E1420] border border-slate-800/90 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800/80 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-white">
              ID o‘tkazmalar tarixi
            </h2>
            <span className="text-xs font-mono-num text-slate-400">
              {transferHistory.length} ta amal
            </span>
          </div>

          {transferHistory.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              Hali ID orqali BTC yuborilmagan yoki qabul qilinmagan.
            </div>
          ) : (
            <div className="divide-y divide-slate-800/60 max-h-[440px] overflow-y-auto">
              {transferHistory.map((tx) => {
                const outgoing = tx.type === 'transfer_out';
                return (
                  <div
                    key={tx.id}
                    className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-slate-800/20"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 text-sm font-medium text-white">
                        <ArrowUpRight
                          className={`w-4 h-4 shrink-0 ${
                            outgoing ? 'text-rose-400' : 'text-emerald-400 rotate-180'
                          }`}
                        />
                        <span className="truncate">{tx.title}</span>
                      </div>
                      <div className="text-xs text-slate-400">
                        {tx.details} · {new Date(tx.createdAt).toLocaleString('uz-UZ')}
                      </div>
                    </div>
                    <div
                      className={`text-sm font-mono-num font-semibold shrink-0 ${
                        outgoing ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      {tx.amountLabel}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
