import React from 'react';
import type { CandlePoint } from '../types';

export const AssetBadge: React.FC<{ symbol: string; size?: 'sm' | 'md' | 'lg' }> = ({
  symbol,
  size = 'md',
}) => {
  const dims =
    size === 'sm'
      ? 'w-7 h-7 text-[10px]'
      : size === 'lg'
        ? 'w-10 h-10 text-sm'
        : 'w-8 h-8 text-xs';

  const configs: Record<string, { bg: string; fg: string; label: string }> = {
    BTC: { bg: 'bg-amber-500/15 border-amber-500/40', fg: 'text-amber-400', label: '₿' },
    TON: { bg: 'bg-sky-500/15 border-sky-500/40', fg: 'text-sky-400', label: '◈' },
    ETH: { bg: 'bg-indigo-500/15 border-indigo-500/40', fg: 'text-indigo-400', label: 'Ξ' },
    AAPL: { bg: 'bg-slate-200/10 border-slate-500/40', fg: 'text-slate-100', label: 'A' },
    TSLA: { bg: 'bg-rose-500/15 border-rose-500/40', fg: 'text-rose-400', label: 'T' },
    NVDA: { bg: 'bg-emerald-500/15 border-emerald-500/40', fg: 'text-emerald-400', label: 'N' },
    MSFT: { bg: 'bg-cyan-500/15 border-cyan-500/40', fg: 'text-cyan-400', label: 'M' },
    AMZN: { bg: 'bg-orange-500/15 border-orange-500/40', fg: 'text-orange-400', label: 'a' },
  };

  const cfg = configs[symbol] || {
    bg: 'bg-slate-800 border-slate-700',
    fg: 'text-slate-200',
    label: symbol.slice(0, 2),
  };

  return (
    <div
      className={`${dims} ${cfg.bg} ${cfg.fg} border rounded-lg flex items-center justify-center font-display font-bold shrink-0 select-none`}
      aria-hidden="true"
    >
      {cfg.label}
    </div>
  );
};

export const MiniSparkline: React.FC<{ candles: CandlePoint[]; positive: boolean }> = ({
  candles,
  positive,
}) => {
  const slice = candles.slice(-18);
  if (slice.length < 2) return null;

  const w = 72;
  const h = 24;
  let min = Infinity;
  let max = -Infinity;
  for (const c of slice) {
    if (c.close < min) min = c.close;
    if (c.close > max) max = c.close;
  }
  const span = Math.max(max - min, 1e-6);

  const pts = slice
    .map((c, i) => {
      const x = (i / (slice.length - 1)) * w;
      const y = h - 2 - ((c.close - min) / span) * (h - 4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0 overflow-visible">
      <polyline
        fill="none"
        stroke={positive ? '#10B981' : '#EF4444'}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
};
