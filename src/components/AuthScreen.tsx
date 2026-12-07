import React, { useState } from 'react';
import {
  ArrowRight,
  CreditCard,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import type { MarketAsset, UserProfile } from '../types';
import { AssetBadge, MiniSparkline } from './AssetBadge';

interface AuthScreenProps {
  assets: MarketAsset[];
  onAuthenticated: (token: string, user: UserProfile) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ assets, onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewSymbols = ['BTC', 'TON', 'AAPL', 'TSLA', 'NVDA'];
  const previewAssets = previewSymbols
    .map((sym) => assets.find((a) => a.symbol === sym))
    .filter((a): a is MarketAsset => Boolean(a));

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Kirishda xatolik yuz berdi');
        return;
      }
      onAuthenticated(data.token, data.user);
    } catch {
      setError('Server bilan aloqa uzildi');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, phone, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Ro‘yxatdan o‘tishda xatolik yuz berdi');
        return;
      }
      onAuthenticated(data.token, data.user);
    } catch {
      setError('Server bilan aloqa uzildi');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070B12] text-slate-100 flex flex-col">
      <header className="border-b border-slate-800/80 px-6 lg:px-12 py-4 flex items-center justify-between gap-8">
        <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          Kamronov BTC
        </span>
        <span className="text-xs text-slate-400 hidden sm:inline">
          Kripto hamyon · Real vaqtli birja · Random ID o‘tkazmalar
        </span>
      </header>

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-6 py-10 lg:py-14 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left: Editorial Headline + Live Market Watchtable */}
        <section className="lg:col-span-7 space-y-7">
          <div className="space-y-4 max-w-xl">
            <p className="text-xs font-semibold text-amber-400 tracking-wide">
              Raqamli Aktivlar va Global Aksiyalar Birjasi
            </p>
            <h1
              className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.12]"
              style={{ textWrap: 'balance' }}
            >
              BTC hamyon, tezkor almashtirish va jonli bozor savdosi
            </h1>
            <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
              Shaxsiy virtual karta va Random ID oling, Bitcoinni TON, Rubl (₽) va Dollar ($) ga
              ayirboshlang hamda Apple, Tesla, NVIDIA va Bitcoin grafiklarida real vaqtda savdo
              qiling.
            </p>
          </div>

          {/* Live Market Table Preview */}
          <div className="bg-[#0E1420] border border-slate-800/90 rounded-2xl overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
              <span className="font-medium text-slate-200">Jonli bozor kotirovkalari</span>
              <span>Real vaqtda yangilanadi</span>
            </div>
            <div className="divide-y divide-slate-800/60">
              {previewAssets.map((asset) => {
                const up = asset.changePct >= 0;
                return (
                  <div
                    key={asset.symbol}
                    className="px-5 py-3 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <AssetBadge symbol={asset.symbol} size="sm" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white">{asset.symbol}</div>
                        <div className="text-xs text-slate-400 truncate">{asset.name}</div>
                      </div>
                    </div>

                    <div className="hidden sm:block">
                      <MiniSparkline candles={asset.candles} positive={up} />
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-sm font-mono-num font-semibold text-white">
                        ${asset.price.toLocaleString('en-US', { minimumFractionDigits: asset.price < 20 ? 4 : 2 })}
                      </div>
                      <div
                        className={`text-xs font-mono-num ${
                          up ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {up ? '+' : ''}
                        {asset.changePct.toFixed(2)}%
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4 text-xs text-slate-400">
            <div className="flex items-center gap-2.5">
              <CreditCard className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Virtual karta va 6 xonali ID</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>0.00 boshlang‘ich balans</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Globe className="w-4 h-4 text-sky-400 shrink-0" />
              <span>50 ta davlat bozor reytingi</span>
            </div>
          </div>
        </section>

        {/* Right: Login / Register Panel */}
        <section className="lg:col-span-5">
          <div className="bg-[#0E1420] border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xl shadow-black/40">
            <div className="space-y-1">
              <h2 className="font-display text-xl font-bold text-white">
                {mode === 'login' ? 'Shaxsiy kabinetga kirish' : 'Yangi akkaunt yaratish'}
              </h2>
              <p className="text-xs text-slate-400">
                {mode === 'login'
                  ? 'Login va parolingizni kiriting'
                  : 'Ro‘yxatdan o‘tish uchun ma’lumotlaringizni to‘ldiring'}
              </p>
            </div>

            <div className="grid grid-cols-2 p-1 bg-[#070B12] border border-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'login'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Kirish
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`py-2 px-3 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'register'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Akkaunt ochish
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs px-3.5 py-2.5 rounded-xl"
              >
                {error}
              </div>
            )}

            {mode === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="login-username" className="block text-xs font-medium text-slate-300">
                    Login / Ism
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-username"
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="KAMRONOV"
                      className="w-full bg-[#070B12] border border-slate-800 focus:border-amber-500 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-600 outline-none transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="login-password" className="block text-xs font-medium text-slate-300">
                    Parol
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Parolingiz"
                      className="w-full bg-[#070B12] border border-slate-800 focus:border-amber-500 rounded-xl pl-10 pr-10 py-2.5 text-sm text-white placeholder:text-slate-600 outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-semibold text-sm py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{loading ? 'Tekshirilmoqda...' : 'Hisobga kirish'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="reg-name" className="block text-xs font-medium text-slate-300">
                    Ismingiz (Login)
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="reg-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Masalan: Azizbek"
                      className="w-full bg-[#070B12] border border-slate-800 focus:border-amber-500 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-600 outline-none transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-phone" className="block text-xs font-medium text-slate-300">
                    Telefon raqamingiz
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="reg-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+998 90 123 45 67"
                      className="w-full bg-[#070B12] border border-slate-800 focus:border-amber-500 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-600 outline-none transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-password" className="block text-xs font-medium text-slate-300">
                    Parol yarating
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={4}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Kamida 4 ta belgi"
                      className="w-full bg-[#070B12] border border-slate-800 focus:border-amber-500 rounded-xl pl-10 pr-10 py-2.5 text-sm text-white placeholder:text-slate-600 outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Yangi akkaunt 0.00 balans, virtual karta va BTC qabul qilish uchun shaxsiy
                  Random ID bilan yaratiladi.
                </p>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-semibold text-sm py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{loading ? 'Yaratilmoqda...' : 'Akkaunt yaratish'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};
