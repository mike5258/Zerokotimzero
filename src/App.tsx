import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  CandlestickChart,
  LogOut,
  Send,
  Shield,
  User,
} from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { AuthScreen } from './components/AuthScreen';
import { ProfileView } from './components/ProfileView';
import { TradingTerminal } from './components/TradingTerminal';
import { TransferView } from './components/TransferView';
import { WalletSwap } from './components/WalletSwap';
import type { MarketAsset, UserProfile } from './types';

type ActiveTab = 'profile' | 'transfer' | 'swap' | 'trade' | 'admin';

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('profile');
  const [assets, setAssets] = useState<MarketAsset[]>([]);
  const [usdToRub, setUsdToRub] = useState<number>(96.5);

  useEffect(() => {
    let active = true;

    fetch('/api/market')
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data.assets)) setAssets(data.assets);
        if (typeof data.usdToRub === 'number') setUsdToRub(data.usdToRub);
      })
      .catch(() => {});

    const eventSource = new EventSource('/api/market/stream');
    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (Array.isArray(data.assets)) setAssets(data.assets);
        if (typeof data.usdToRub === 'number') setUsdToRub(data.usdToRub);
      } catch {
        // ignore
      }
    };

    return () => {
      active = false;
      eventSource.close();
    };
  }, []);

  const handleAuthenticated = (newToken: string, loggedUser: UserProfile) => {
    setToken(newToken);
    setUser(loggedUser);
    setActiveTab('profile');
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
  };

  if (!token || !user) {
    return <AuthScreen assets={assets} onAuthenticated={handleAuthenticated} />;
  }

  const bottomNavItems: Array<{
    id: ActiveTab;
    label: string;
    icon: typeof User;
  }> = [
    { id: 'profile', label: 'Profil', icon: User },
    { id: 'transfer', label: 'Yuborish', icon: Send },
    { id: 'swap', label: 'Almashtirish', icon: ArrowLeftRight },
    { id: 'trade', label: 'Bozor', icon: CandlestickChart },
  ];

  if (user.role === 'admin') {
    bottomNavItems.push({ id: 'admin', label: 'Admin', icon: Shield });
  }

  return (
    <div className="min-h-screen bg-[#070B12] text-slate-100 flex flex-col">
      {/* Clean Top Bar: Brand + Active Section Indicator + Logout */}
      <header className="sticky top-0 z-30 bg-[#070B12]/95 backdrop-blur border-b border-slate-800/80 px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          Kamronov BTC
        </button>

        <span className="hidden sm:inline text-xs font-mono-num text-slate-400 whitespace-nowrap shrink-0">
          {user.fullName} · ID-{user.randomId}
        </span>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Chiqish</span>
        </button>
      </header>

      <main className="flex-1 pb-24">
        {activeTab === 'profile' && (
          <ProfileView
            user={user}
            assets={assets}
            usdToRub={usdToRub}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'transfer' && (
          <TransferView
            user={user}
            assets={assets}
            usdToRub={usdToRub}
            token={token}
            onUserUpdate={setUser}
          />
        )}

        {activeTab === 'swap' && (
          <WalletSwap
            user={user}
            assets={assets}
            usdToRub={usdToRub}
            token={token}
            onUserUpdate={setUser}
          />
        )}

        {activeTab === 'trade' && (
          <TradingTerminal
            assets={assets}
            usdToRub={usdToRub}
            user={user}
            token={token}
            onUserUpdate={setUser}
          />
        )}

        {activeTab === 'admin' && user.role === 'admin' && (
          <AdminPanel user={user} token={token} onUserUpdate={setUser} />
        )}
      </main>

      {/* Dedicated Bottom Navigation Dock: Profil · Yuborish · Almashtirish · Bozor · Admin */}
      <nav
        aria-label="Asosiy bo‘limlar"
        className="fixed bottom-0 inset-x-0 z-40 bg-[#0B111C]/95 backdrop-blur-md border-t border-slate-800/90"
      >
        <div className="max-w-[760px] mx-auto px-2 py-1.5 flex items-center justify-around gap-1">
          {bottomNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex-1 flex flex-col items-center justify-center gap-1 py-1.5 px-2 rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-amber-500/12 text-amber-400'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-amber-400' : 'text-slate-400'}`} />
                <span className="text-[11px] font-semibold tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
