export type CurrencyCode = 'BTC' | 'TON' | 'USD' | 'RUB';
export type SettlementCurrency = 'USD' | 'RUB' | 'BTC';

export interface CandlePoint {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface MarketAsset {
  symbol: string;
  name: string;
  category: 'crypto' | 'stock';
  price: number;
  open24h: number;
  high24h: number;
  low24h: number;
  changePct: number;
  volume24h: number;
  candles: CandlePoint[];
}

export interface MarketSnapshot {
  assets: MarketAsset[];
  usdToRub: number;
  updatedAt: number;
}

export interface WalletBalances {
  btc: number;
  ton: number;
  usd: number;
  rub: number;
}

export interface AssetPosition {
  symbol: string;
  quantity: number;
  avgEntryUsd: number;
}

export interface TransactionRecord {
  id: string;
  type: 'transfer_out' | 'transfer_in' | 'swap' | 'buy' | 'sell' | 'deposit';
  title: string;
  details: string;
  amountLabel: string;
  status: 'completed';
  createdAt: number;
}

export interface UserProfile {
  id: string;
  username: string;
  fullName: string;
  phone: string;
  randomId: string;
  cardNumber: string;
  cardExpiry: string;
  role: 'admin' | 'user';
  balances: WalletBalances;
  positions: Record<string, AssetPosition>;
  transactions: TransactionRecord[];
  createdAt: number;
}

export interface AdminUserSummary {
  id: string;
  username: string;
  fullName: string;
  phone: string;
  randomId: string;
  role: 'admin' | 'user';
  balances: WalletBalances;
  telegramDelivered: boolean;
  createdAt: number;
}

export interface TelegramStatus {
  configured: boolean;
  source: 'env' | 'panel' | 'none';
  maskedToken: string;
  chatId: string;
}

export interface RegionRank {
  rank: number;
  name: string;
  code: string;
  tradersCount: number;
  volumeBtc: number;
  growthPct: number;
}
