import React, { useEffect, useState } from 'react';
import { Bot, CheckCircle2, PlusCircle, Shield, Users } from 'lucide-react';
import type { AdminUserSummary, CurrencyCode, TelegramStatus, UserProfile } from '../types';

interface AdminPanelProps {
  user: UserProfile;
  token: string;
  onUserUpdate: (user: UserProfile) => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ user, token, onUserUpdate }) => {
  const [adminUsers, setAdminUsers] = useState<AdminUserSummary[]>([]);
  const [tgStatus, setTgStatus] = useState<TelegramStatus | null>(null);
  const [botTokenInput, setBotTokenInput] = useState('');
  const [chatIdInput, setChatIdInput] = useState('');
  const [tgSaving, setTgSaving] = useState(false);
  const [tgFeedback, setTgFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [topupTargetId, setTopupTargetId] = useState(user.randomId);
  const [topupCurrency, setTopupCurrency] = useState<CurrencyCode>('BTC');
  const [topupAmount, setTopupAmount] = useState('0.1');
  const [topupFeedback, setTopupFeedback] = useState<string | null>(null);

  const fetchOverview = async () => {
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setAdminUsers(data.users || []);
      setTgStatus(data.telegram || null);
      if (data.telegram?.chatId && !chatIdInput) {
        setChatIdInput(data.telegram.chatId);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchOverview();
  }, [token]);

  const handleDetectChatId = async () => {
    setTgFeedback(null);
    setTgSaving(true);
    try {
      const res = await fetch('/api/admin/telegram/detect-chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ botToken: botTokenInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTgFeedback({ type: 'err', text: data.error || 'Chat ID aniqlanmadi' });
        return;
      }
      setChatIdInput(data.chatId);
      setTgFeedback({
        type: 'ok',
        text: `Chat ID topildi (${data.label}): ${data.chatId}. Endi Saqlash tugmasini bosing.`,
      });
    } catch {
      setTgFeedback({ type: 'err', text: 'Server bilan aloqa xatosi' });
    } finally {
      setTgSaving(false);
    }
  };

  const handleSaveTelegram = async (e: React.FormEvent) => {
    e.preventDefault();
    setTgFeedback(null);
    setTgSaving(true);
    try {
      const res = await fetch('/api/admin/telegram', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          botToken: botTokenInput.trim(),
          chatId: chatIdInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTgFeedback({ type: 'err', text: data.error || 'Saqlashda xatolik' });
        return;
      }
      setTgStatus(data.telegram);
      setBotTokenInput('');
      setTgFeedback({
        type: data.testDelivered ? 'ok' : 'err',
        text: data.testDelivered
          ? 'Telegram Bot ulandi va test xabari yuborildi!'
          : 'Saqlandi, lekin test xabarini yuborib bo‘lmadi (botga /start bosilganini tekshiring).',
      });
    } catch {
      setTgFeedback({ type: 'err', text: 'Server bilan aloqa xatosi' });
    } finally {
      setTgSaving(false);
    }
  };

  const handleTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    setTopupFeedback(null);
    try {
      const res = await fetch('/api/admin/topup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          randomId: topupTargetId.trim(),
          currency: topupCurrency,
          amount: Number(topupAmount),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTopupFeedback(data.error || 'Xatolik');
        return;
      }
      onUserUpdate(data.user);
      setTopupFeedback(`ID-${data.targetRandomId} hisobiga +${topupAmount} ${topupCurrency} qo‘shildi`);
      fetchOverview();
    } catch {
      setTopupFeedback('Server bilan aloqa xatosi');
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-amber-400" />
            <h1 className="font-display text-2xl font-bold text-white">
              Admin Boshqaruv Paneli (KAMRONOV)
            </h1>
          </div>
          <p className="text-sm text-slate-400">
            Telegram bot bildirishnomalarini ulash, foydalanuvchilar ro‘yxati va balans boshqaruvi.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Telegram Bot Configuration */}
        <div className="lg:col-span-5 bg-[#0E1420] border border-slate-800/90 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bot className="w-5 h-5 text-amber-400" />
              <h2 className="font-display text-base font-bold text-white">
                Telegram Bot Sozlamalari
              </h2>
            </div>
            <span
              className={`text-xs font-medium ${
                tgStatus?.configured ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {tgStatus?.configured ? 'Ulangan' : 'Sozlanmagan'}
            </span>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            Har safar yangi foydalanuvchi Create Account qilganda uning Ismi, Paroli, Telefon
            raqami va Random ID raqami shu bot orqali sizga keladi.
          </p>

          {tgStatus?.configured && (
            <div className="bg-[#070B12] border border-slate-800 rounded-xl px-4 py-3 text-xs space-y-1">
              <div className="text-slate-400">
                Bot Token:{' '}
                <span className="font-mono-num text-slate-200">{tgStatus.maskedToken}</span>
              </div>
              <div className="text-slate-400">
                Chat ID: <span className="font-mono-num text-slate-200">{tgStatus.chatId}</span>
              </div>
            </div>
          )}

          <form onSubmit={handleSaveTelegram} className="space-y-3.5">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">Bot Token</label>
              <input
                type="text"
                required
                value={botTokenInput}
                onChange={(e) => setBotTokenInput(e.target.value)}
                placeholder="BotFather dan olingan token"
                className="w-full bg-[#070B12] border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-mono-num text-white outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-300">Telegram Chat ID</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={chatIdInput}
                  onChange={(e) => setChatIdInput(e.target.value)}
                  placeholder="Masalan: 123456789"
                  className="flex-1 bg-[#070B12] border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs font-mono-num text-white outline-none"
                />
                <button
                  type="button"
                  disabled={tgSaving}
                  onClick={handleDetectChatId}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Chat ID aniqlash
                </button>
              </div>
            </div>

            {tgFeedback && (
              <div
                className={`text-xs px-3.5 py-2.5 rounded-xl border ${
                  tgFeedback.type === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/40 text-rose-300'
                }`}
              >
                {tgFeedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={tgSaving}
              className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs py-2.5 px-4 rounded-xl transition-colors cursor-pointer"
            >
              {tgSaving ? 'Tekshirilmoqda...' : 'Telegram Botni Saqlash va Test Qilish'}
            </button>
          </form>
        </div>

        {/* Registered Users & Balance Manager */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-[#0E1420] border border-slate-800/90 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <PlusCircle className="w-5 h-5 text-emerald-400" />
              <h2 className="font-display text-base font-bold text-white">
                Hisob balansini to‘ldirish (ID bo‘yicha)
              </h2>
            </div>

            <form onSubmit={handleTopup} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <input
                type="text"
                required
                value={topupTargetId}
                onChange={(e) => setTopupTargetId(e.target.value)}
                placeholder="Random ID"
                className="sm:col-span-4 bg-[#070B12] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-mono-num text-white outline-none"
              />
              <input
                type="number"
                step="any"
                min="0.0001"
                required
                value={topupAmount}
                onChange={(e) => setTopupAmount(e.target.value)}
                className="sm:col-span-3 bg-[#070B12] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-mono-num text-white outline-none"
              />
              <select
                value={topupCurrency}
                onChange={(e) => setTopupCurrency(e.target.value as CurrencyCode)}
                className="sm:col-span-2 bg-[#070B12] border border-slate-800 rounded-xl px-3 py-2.5 text-xs font-semibold text-white outline-none"
              >
                <option value="BTC">BTC</option>
                <option value="TON">TON</option>
                <option value="USD">USD</option>
                <option value="RUB">RUB</option>
              </select>
              <button
                type="submit"
                className="sm:col-span-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold py-2.5 px-4 rounded-xl cursor-pointer whitespace-nowrap"
              >
                Qo‘shish
              </button>
            </form>

            {topupFeedback && (
              <div className="flex items-center gap-2 text-xs text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{topupFeedback}</span>
              </div>
            )}
          </div>

          <div className="bg-[#0E1420] border border-slate-800/90 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800/80 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-400" />
                <h2 className="font-display text-base font-bold text-white">
                  Ro‘yxatdan o‘tgan foydalanuvchilar
                </h2>
              </div>
              <span className="text-xs font-mono-num text-slate-400">{adminUsers.length} ta</span>
            </div>

            <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#070B12] text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="text-left font-medium px-4 py-3">Ism</th>
                    <th className="text-left font-medium px-4 py-3">Telefon</th>
                    <th className="text-left font-medium px-4 py-3">ID</th>
                    <th className="text-right font-medium px-4 py-3">BTC</th>
                    <th className="text-right font-medium px-4 py-3">USD</th>
                    <th className="text-right font-medium px-4 py-3">Tanlash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {adminUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-800/30">
                      <td className="px-4 py-3 font-medium text-white">{u.fullName}</td>
                      <td className="px-4 py-3 font-mono-num text-slate-300">{u.phone}</td>
                      <td className="px-4 py-3 font-mono-num text-amber-400">ID-{u.randomId}</td>
                      <td className="px-4 py-3 text-right font-mono-num text-slate-200">
                        {u.balances.btc.toFixed(4)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-num text-slate-300">
                        ${u.balances.usd.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setTopupTargetId(u.randomId)}
                          className="text-amber-400 hover:text-amber-300 underline cursor-pointer"
                        >
                          ID olish
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
