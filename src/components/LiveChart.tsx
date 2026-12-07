import React, { useMemo, useState } from 'react';
import type { CandlePoint } from '../types';

interface LiveChartProps {
  symbol: string;
  candles: CandlePoint[];
  currentPrice: number;
  chartMode: 'candles' | 'area';
}

export const LiveChart: React.FC<LiveChartProps> = ({
  symbol,
  candles,
  currentPrice,
  chartMode,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 900;
  const height = 400;
  const padTop = 18;
  const padBottom = 34;
  const padLeft = 12;
  const padRight = 78;
  const chartW = width - padLeft - padRight;
  const priceAreaH = height - padTop - padBottom - 46;
  const volTop = padTop + priceAreaH + 10;
  const volH = 36;

  const { minPrice, maxPrice, maxVol, yTicks } = useMemo(() => {
    if (!candles.length) {
      return { minPrice: 0, maxPrice: 100, maxVol: 1, yTicks: [25, 50, 75, 100] };
    }
    let lo = Infinity;
    let hi = -Infinity;
    let vMax = 1;
    for (const c of candles) {
      if (c.low < lo) lo = c.low;
      if (c.high > hi) hi = c.high;
      if (c.volume > vMax) vMax = c.volume;
    }
    if (currentPrice < lo) lo = currentPrice;
    if (currentPrice > hi) hi = currentPrice;

    const span = Math.max(hi - lo, hi * 0.002);
    const paddedMin = lo - span * 0.12;
    const paddedMax = hi + span * 0.12;
    const ticks = Array.from({ length: 5 }, (_, i) => {
      return paddedMin + ((paddedMax - paddedMin) * i) / 4;
    });
    return { minPrice: paddedMin, maxPrice: paddedMax, maxVol: vMax, yTicks: ticks };
  }, [candles, currentPrice]);

  const toY = (price: number) => {
    const ratio = (price - minPrice) / Math.max(maxPrice - minPrice, 1e-9);
    return padTop + priceAreaH - ratio * priceAreaH;
  };

  const count = candles.length;
  const stepX = count > 1 ? chartW / count : chartW;
  const candleBodyW = Math.max(3, Math.min(12, stepX * 0.62));

  const formatPrice = (val: number) => {
    if (val < 20) return val.toFixed(4);
    if (val < 1000) return val.toFixed(2);
    return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  const areaPath = useMemo(() => {
    if (candles.length === 0) return { line: '', area: '' };
    const pts = candles.map((c, idx) => {
      const x = padLeft + idx * stepX + stepX / 2;
      const y = toY(c.close);
      return { x, y };
    });
    const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ');
    const last = pts[pts.length - 1];
    const first = pts[0];
    const baseY = padTop + priceAreaH;
    const area = `${line} L ${last.x.toFixed(2)} ${baseY} L ${first.x.toFixed(2)} ${baseY} Z`;
    return { line, area };
  }, [candles, stepX, minPrice, maxPrice]);

  const lastCandle = candles[candles.length - 1];
  const isOverallUp =
    candles.length > 1 ? candles[candles.length - 1].close >= candles[0].open : true;

  const activeCandle = hoverIdx !== null && candles[hoverIdx] ? candles[hoverIdx] : lastCandle;
  const currentPriceY = toY(currentPrice);

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!candles.length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const idx = Math.floor((relX - padLeft) / stepX);
    if (idx >= 0 && idx < candles.length) {
      setHoverIdx(idx);
    } else {
      setHoverIdx(null);
    }
  };

  return (
    <div className="relative w-full select-none">
      {activeCandle && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono-num text-slate-400 px-2 pb-2">
          <span className="text-slate-200 font-semibold">{symbol}/USD</span>
          <span>O: <span className="text-slate-200">{formatPrice(activeCandle.open)}</span></span>
          <span>H: <span className="text-emerald-400">{formatPrice(activeCandle.high)}</span></span>
          <span>L: <span className="text-rose-400">{formatPrice(activeCandle.low)}</span></span>
          <span>C: <span className="text-white">{formatPrice(activeCandle.close)}</span></span>
          <span>Vol: <span className="text-slate-300">{activeCandle.volume}</span></span>
          <span className="text-slate-500">{formatTime(activeCandle.time)}</span>
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[340px] sm:h-[400px] overflow-visible"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id={`areaGrad-${symbol}`} x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor={isOverallUp ? '#10B981' : '#EF4444'}
              stopOpacity="0.3"
            />
            <stop
              offset="100%"
              stopColor={isOverallUp ? '#10B981' : '#EF4444'}
              stopOpacity="0.0"
            />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines & Y axis labels */}
        {yTicks.map((tick, i) => {
          const y = toY(tick);
          return (
            <g key={i}>
              <line
                x1={padLeft}
                y1={y}
                x2={padLeft + chartW}
                y2={y}
                stroke="#1E293B"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <text
                x={padLeft + chartW + 8}
                y={y + 4}
                fill="#64748B"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {formatPrice(tick)}
              </text>
            </g>
          );
        })}

        {/* Volume Histogram at Bottom */}
        {candles.map((c, idx) => {
          const xCenter = padLeft + idx * stepX + stepX / 2;
          const barH = Math.max(2, (c.volume / maxVol) * volH);
          const isBull = c.close >= c.open;
          return (
            <rect
              key={`vol-${c.time}-${idx}`}
              x={xCenter - candleBodyW / 2}
              y={volTop + volH - barH}
              width={candleBodyW}
              height={barH}
              fill={isBull ? '#10B981' : '#EF4444'}
              opacity="0.28"
              rx="1"
            />
          );
        })}

        {/* Candles or Area */}
        {chartMode === 'area' ? (
          <g>
            <path d={areaPath.area} fill={`url(#areaGrad-${symbol})`} />
            <path
              d={areaPath.line}
              fill="none"
              stroke={isOverallUp ? '#10B981' : '#EF4444'}
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </g>
        ) : (
          <g>
            {candles.map((c, idx) => {
              const xCenter = padLeft + idx * stepX + stepX / 2;
              const yOpen = toY(c.open);
              const yClose = toY(c.close);
              const yHigh = toY(c.high);
              const yLow = toY(c.low);
              const isBull = c.close >= c.open;
              const color = isBull ? '#10B981' : '#EF4444';
              const bodyTop = Math.min(yOpen, yClose);
              const bodyHeight = Math.max(2, Math.abs(yClose - yOpen));

              return (
                <g key={`${c.time}-${idx}`}>
                  <line
                    x1={xCenter}
                    y1={yHigh}
                    x2={xCenter}
                    y2={yLow}
                    stroke={color}
                    strokeWidth="1.25"
                  />
                  <rect
                    x={xCenter - candleBodyW / 2}
                    y={bodyTop}
                    width={candleBodyW}
                    height={bodyHeight}
                    fill={color}
                    rx="1"
                  />
                </g>
              );
            })}
          </g>
        )}

        {/* Hover crosshair */}
        {hoverIdx !== null && candles[hoverIdx] && (
          <g>
            <line
              x1={padLeft + hoverIdx * stepX + stepX / 2}
              y1={padTop}
              x2={padLeft + hoverIdx * stepX + stepX / 2}
              y2={volTop + volH}
              stroke="#475569"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <circle
              cx={padLeft + hoverIdx * stepX + stepX / 2}
              cy={toY(candles[hoverIdx].close)}
              r="4"
              fill="#F59E0B"
              stroke="#070B12"
              strokeWidth="1.5"
            />
          </g>
        )}

        {/* Current live price line + label */}
        <g>
          <line
            x1={padLeft}
            y1={currentPriceY}
            x2={padLeft + chartW}
            y2={currentPriceY}
            stroke="#F59E0B"
            strokeWidth="1"
            strokeDasharray="4 4"
            opacity="0.9"
          />
          <rect
            x={padLeft + chartW + 4}
            y={currentPriceY - 10}
            width={72}
            height={20}
            rx="4"
            fill="#F59E0B"
          />
          <text
            x={padLeft + chartW + 40}
            y={currentPriceY + 3.5}
            textAnchor="middle"
            fill="#070B12"
            fontSize="10"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            {formatPrice(currentPrice)}
          </text>
        </g>

        {/* Bottom X axis timestamps */}
        {candles
          .filter((_, idx) => idx % Math.max(1, Math.floor(candles.length / 5)) === 0)
          .map((c) => {
            const idx = candles.indexOf(c);
            const x = padLeft + idx * stepX + stepX / 2;
            return (
              <text
                key={c.time}
                x={x}
                y={height - 8}
                textAnchor="middle"
                fill="#64748B"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {formatTime(c.time)}
              </text>
            );
          })}
      </svg>
    </div>
  );
};
