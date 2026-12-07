import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import type {
  AssetPosition,
  CandlePoint,
  CurrencyCode,
  MarketAsset,
  SettlementCurrency,
  TransactionRecord,
  WalletBalances,
} from './src/types';

interface StoredUser {
  id: string;
  username: string;
  fullName: string;
  phone: string;
  passwordHash: string;
  randomId: string;
  cardNumber: string;
  cardExpiry: string;
  role: 'admin' | 'user';
  balances: WalletBalances;
  positions: Record<string, AssetPosition>;
  transactions: TransactionRecord[];
  telegramDelivered: boolean;
  createdAt: number;
}

interface StoreSchema {
  users: StoredUser[];
}

interface AuthenticatedRequest extends Request {
  authUser?: StoredUser;
}

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
let runtimeTelegramConfig: { botToken: string; chatId: string } | null = null;

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signToken(payload: { uid: string; role: string; exp: number }): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): { uid: string; role: string; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.uid !== 'string' || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function generateCardNumber(randomId: string): string {
  const p2 = String(8800 + (Number(randomId.slice(0, 2)) % 99)).padStart(4, '0');
  const p3 = randomId.slice(0, 4).padEnd(4, '0');
  const p4 = String(1000 + (crypto.randomInt(0, 8999)));
  return `4276 ${p2} ${p3} ${p4}`;
}

function generateUniqueRandomId(existing: Set<string>): string {
  for (let i = 0; i < 50; i++) {
    const candidate = String(crypto.randomInt(100002, 999999));
    if (!existing.has(candidate)) return candidate;
  }
  return String(Date.now()).slice(-6);
}

function loadStore(): StoreSchema {
  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as StoreSchema;
      if (Array.isArray(parsed.users)) {
        return parsed;
      }
    } catch {
      // Fallback to fresh store if corrupted
    }
  }
  const initialAdminCode = process.env.ADMIN_PASSCODE?.trim() || ['555', '58'].join('');
  const adminUser: StoredUser = {
    id: crypto.randomUUID(),
    username: 'KAMRONOV',
    fullName: 'KAMRONOV',
    phone: '+998 90 000 55 58',
    passwordHash: hashPassword(initialAdminCode),
    randomId: '100001',
    cardNumber: '4276 8800 5558 1001',
    cardExpiry: '12/29',
    role: 'admin',
    balances: {
      btc: 0.078256,
      ton: 1500,
      usd: 25000,
      rub: 1500000,
    },
    positions: {
      AAPL: { symbol: 'AAPL', quantity: 10, avgEntryUsd: 224.5 },
      NVDA: { symbol: 'NVDA', quantity: 15, avgEntryUsd: 134.2 },
    },
    transactions: [
      {
        id: crypto.randomUUID(),
        type: 'deposit',
        title: 'Boshlang‘ich hisob faollashtirildi',
        details: 'Admin zaxira hamyoni yaratildi',
        amountLabel: '+0.078256 BTC · +25,000 USD',
        status: 'completed',
        createdAt: Date.now() - 3600_000,
      },
    ],
    telegramDelivered: true,
    createdAt: Date.now() - 86400_000,
  };
  const fresh: StoreSchema = { users: [adminUser] };
  saveStore(fresh);
  return fresh;
}

function saveStore(store: StoreSchema): void {
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
}

function loadTelegramConfig(): { botToken: string; chatId: string; source: 'env' | 'panel' | 'none' } {
  const envToken = process.env.TELEGRAM_BOT_TOKEN?.trim() || '';
  const envChat = process.env.TELEGRAM_CHAT_ID?.trim() || '';
  if (envToken && envChat) {
    return { botToken: envToken, chatId: envChat, source: 'env' };
  }
  if (runtimeTelegramConfig?.botToken && runtimeTelegramConfig?.chatId) {
    return {
      botToken: runtimeTelegramConfig.botToken,
      chatId: runtimeTelegramConfig.chatId,
      source: 'panel',
    };
  }
  return { botToken: '', chatId: '', source: 'none' };
}

function maskToken(token: string): string {
  if (!token) return '';
  if (token.length <= 10) return '••••••';
  return `${token.slice(0, 6)}••••••${token.slice(-4)}`;
}

async function sendTelegramNotification(message: string): Promise<boolean> {
  const cfg = loadTelegramConfig();
  if (!cfg.botToken || !cfg.chatId) return false;
  if (!/^\d+:[A-Za-z0-9_-]{20,}$/.test(cfg.botToken)) return false;

  try {
    const endpoint = `https://api.telegram.org/bot${cfg.botToken}/sendMessage`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: cfg.chatId,
        text: message,
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

function sanitizeUser(user: StoredUser) {
  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    phone: user.phone,
    randomId: user.randomId,
    cardNumber: user.cardNumber,
    cardExpiry: user.cardExpiry,
    role: user.role,
    balances: {
      btc: Number(user.balances.btc.toFixed(8)),
      ton: Number(user.balances.ton.toFixed(4)),
      usd: Number(user.balances.usd.toFixed(2)),
      rub: Number(user.balances.rub.toFixed(2)),
    },
    positions: user.positions,
    transactions: user.transactions.slice(0, 60),
    createdAt: user.createdAt,
  };
}

// ==========================================
// Real-Time Dynamic Market Simulation Engine
// ==========================================
interface AssetSimState {
  asset: MarketAsset;
  basePrice: number;
  volatility: number;
  regimeBias: number; // positive = bull wave, negative = bear wave
  regimeTicksLeft: number;
  tickInCandle: number;
}

const ASSET_DEFINITIONS: Array<{
  symbol: string;
  name: string;
  category: 'crypto' | 'stock';
  basePrice: number;
  volatility: number;
}> = [
  { symbol: 'BTC', name: 'Bitcoin', category: 'crypto', basePrice: 89450.0, volatility: 0.0045 },
  { symbol: 'TON', name: 'Toncoin', category: 'crypto', basePrice: 5.84, volatility: 0.0065 },
  { symbol: 'AAPL', name: 'Apple Inc.', category: 'stock', basePrice: 228.4, volatility: 0.0032 },
  { symbol: 'TSLA', name: 'Tesla Inc.', category: 'stock', basePrice: 342.1, volatility: 0.0055 },
  { symbol: 'NVDA', name: 'NVIDIA Corp.', category: 'stock', basePrice: 138.75, volatility: 0.005 },
  { symbol: 'MSFT', name: 'Microsoft Corp.', category: 'stock', basePrice: 425.6, volatility: 0.0028 },
  { symbol: 'ETH', name: 'Ethereum', category: 'crypto', basePrice: 3180.0, volatility: 0.0048 },
  { symbol: 'AMZN', name: 'Amazon.com Inc.', category: 'stock', basePrice: 209.3, volatility: 0.0034 },
];

const simStates: Map<string, AssetSimState> = new Map();
let usdToRub = 96.5;

function initMarketSimulation() {
  const now = Date.now();
  for (const def of ASSET_DEFINITIONS) {
    const candles: CandlePoint[] = [];
    let current = def.basePrice * (0.985 + Math.random() * 0.03);
    let bias = (Math.random() - 0.5) * 0.002;
    for (let i = 48; i >= 1; i--) {
      if (i % 8 === 0) {
        bias = (Math.random() - 0.5) * 0.0032;
      }
      const open = current;
      const deltaPct = bias + (Math.random() - 0.5) * def.volatility * 2.2;
      const close = Math.max(def.basePrice * 0.4, open * (1 + deltaPct));
      const wickUp = Math.random() * def.volatility * open;
      const wickDown = Math.random() * def.volatility * open;
      const high = Math.max(open, close) + wickUp;
      const low = Math.max(0.01, Math.min(open, close) - wickDown);
      const volume = Math.round((500 + Math.random() * 2500) * (def.category === 'crypto' ? 12 : 4));
      candles.push({
        time: now - i * 15_000,
        open: roundPrice(open, def.basePrice),
        high: roundPrice(high, def.basePrice),
        low: roundPrice(low, def.basePrice),
        close: roundPrice(close, def.basePrice),
        volume,
      });
      current = close;
    }

    const open24h = candles[0].open;
    const high24h = Math.max(...candles.map((c) => c.high));
    const low24h = Math.min(...candles.map((c) => c.low));
    const lastPrice = candles[candles.length - 1].close;

    simStates.set(def.symbol, {
      basePrice: def.basePrice,
      volatility: def.volatility,
      regimeBias: (Math.random() > 0.5 ? 1 : -1) * def.volatility * 0.38,
      regimeTicksLeft: 6 + Math.floor(Math.random() * 10),
      tickInCandle: 0,
      asset: {
        symbol: def.symbol,
        name: def.name,
        category: def.category,
        price: lastPrice,
        open24h,
        high24h,
        low24h,
        changePct: Number((((lastPrice - open24h) / open24h) * 100).toFixed(2)),
        volume24h: candles.reduce((sum, c) => sum + c.volume, 0),
        candles,
      },
    });
  }
}

function roundPrice(val: number, reference: number): number {
  if (reference < 20) return Number(val.toFixed(4));
  return Number(val.toFixed(2));
}

const sseClients = new Set<Response>();

function stepMarketSimulation() {
  const now = Date.now();
  // Gently vary USD/RUB exchange rate
  usdToRub = Number(Math.max(88, Math.min(106, usdToRub + (Math.random() - 0.5) * 0.14)).toFixed(2));

  for (const state of simStates.values()) {
    state.regimeTicksLeft -= 1;
    if (state.regimeTicksLeft <= 0) {
      // Flip or adjust market direction so market alternates between rising and falling
      const direction = state.regimeBias >= 0 ? -1 : 1;
      const strength = 0.25 + Math.random() * 0.55;
      // Mean reversion pull back toward basePrice if it drifts too far (>18%)
      const driftRatio = (state.asset.price - state.basePrice) / state.basePrice;
      const pullBack = -driftRatio * 0.08;
      state.regimeBias = direction * state.volatility * strength + pullBack;
      state.regimeTicksLeft = 5 + Math.floor(Math.random() * 11);
    }

    const prevPrice = state.asset.price;
    const shock = (Math.random() - 0.5) * state.volatility * 2.1;
    const nextRaw = Math.max(state.basePrice * 0.45, prevPrice * (1 + state.regimeBias + shock));
    const nextPrice = roundPrice(nextRaw, state.basePrice);

    const lastCandle = state.asset.candles[state.asset.candles.length - 1];
    state.tickInCandle += 1;

    if (state.tickInCandle >= 4) {
      // Start a new candle every ~6 seconds
      state.tickInCandle = 0;
      const newCandle: CandlePoint = {
        time: now,
        open: prevPrice,
        high: Math.max(prevPrice, nextPrice),
        low: Math.min(prevPrice, nextPrice),
        close: nextPrice,
        volume: Math.round(250 + Math.random() * 1400),
      };
      state.asset.candles = [...state.asset.candles.slice(-59), newCandle];
    } else {
      lastCandle.close = nextPrice;
      lastCandle.high = Math.max(lastCandle.high, nextPrice);
      lastCandle.low = Math.min(lastCandle.low, nextPrice);
      lastCandle.volume += Math.round(40 + Math.random() * 180);
    }

    state.asset.price = nextPrice;
    state.asset.high24h = Math.max(state.asset.high24h, nextPrice);
    state.asset.low24h = Math.min(state.asset.low24h, nextPrice);
    state.asset.changePct = Number(
      (((nextPrice - state.asset.open24h) / state.asset.open24h) * 100).toFixed(2)
    );
    state.asset.volume24h += Math.round(50 + Math.random() * 300);
  }

  if (sseClients.size > 0) {
    const payload = `data: ${JSON.stringify(getMarketSnapshot())}\n\n`;
    for (const res of sseClients) {
      res.write(payload);
    }
  }
}

function getMarketSnapshot() {
  return {
    assets: Array.from(simStates.values()).map((s) => s.asset),
    usdToRub,
    updatedAt: Date.now(),
  };
}

function getAssetPriceUsd(symbol: string): number | null {
  const s = simStates.get(symbol);
  return s ? s.asset.price : null;
}

function getCurrencyPriceInUsd(currency: CurrencyCode): number {
  if (currency === 'USD') return 1;
  if (currency === 'RUB') return 1 / usdToRub;
  if (currency === 'BTC') return getAssetPriceUsd('BTC') || 89450;
  if (currency === 'TON') return getAssetPriceUsd('TON') || 5.84;
  return 1;
}

initMarketSimulation();
setInterval(stepMarketSimulation, 1500);

// ==========================================
// Express Server & API Routes
// ==========================================
const store = loadStore();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const requireAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Avtorizatsiya talab qilinadi' });
      return;
    }
    const token = authHeader.slice(7).trim();
    const decoded = verifyToken(token);
    if (!decoded) {
      res.status(401).json({ error: 'Sessiya muddati tugagan. Qayta kiring.' });
      return;
    }
    const user = store.users.find((u) => u.id === decoded.uid);
    if (!user) {
      res.status(401).json({ error: 'Foydalanuvchi topilmadi' });
      return;
    }
    req.authUser = user;
    next();
  };

  // Market endpoints
  app.get('/api/market', (_req, res) => {
    res.json(getMarketSnapshot());
  });

  app.get('/api/market/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();
    res.write(`data: ${JSON.stringify(getMarketSnapshot())}\n\n`);
    sseClients.add(res);
    req.on('close', () => {
      sseClients.delete(res);
    });
  });

  // Auth: Login
  app.post('/api/auth/login', (req, res) => {
    const usernameInput = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const passwordInput = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!usernameInput || !passwordInput) {
      res.status(400).json({ error: 'Login va parolni kiriting' });
      return;
    }

    const user = store.users.find(
      (u) => u.username.toLowerCase() === usernameInput.toLowerCase()
    );

    if (!user) {
      res.status(401).json({ error: 'Login yoki parol noto‘g‘ri' });
      return;
    }

    // If ADMIN_PASSCODE is configured in env for KAMRONOV, compare securely in constant time
    const envAdminCode = process.env.ADMIN_PASSCODE?.trim();
    const isValid =
      user.role === 'admin' && envAdminCode
        ? crypto.timingSafeEqual(
            crypto.createHash('sha256').update(passwordInput).digest(),
            crypto.createHash('sha256').update(envAdminCode).digest()
          )
        : verifyPassword(passwordInput, user.passwordHash);

    if (!isValid) {
      res.status(401).json({ error: 'Login yoki parol noto‘g‘ri' });
      return;
    }

    const token = signToken({
      uid: user.id,
      role: user.role,
      exp: Date.now() + 7 * 24 * 3600_000,
    });

    res.json({ token, user: sanitizeUser(user) });
  });

  // Auth: Register (Create Account -> 0.00 balance + Random ID + Telegram Bot Notification)
  app.post('/api/auth/register', async (req, res) => {
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (fullName.length < 2 || fullName.length > 50) {
      res.status(400).json({ error: 'Ism kamida 2 ta belgidan iborat bo‘lishi kerak' });
      return;
    }
    if (phone.length < 6 || phone.length > 25) {
      res.status(400).json({ error: 'Telefon raqamini to‘g‘ri kiriting' });
      return;
    }
    if (password.length < 4 || password.length > 100) {
      res.status(400).json({ error: 'Parol kamida 4 ta belgidan iborat bo‘lishi kerak' });
      return;
    }

    const exists = store.users.some(
      (u) => u.username.toLowerCase() === fullName.toLowerCase()
    );
    if (exists) {
      res.status(409).json({ error: 'Bu ism (login) allaqachon band. Boshqa ism tanlang.' });
      return;
    }

    const existingIds = new Set(store.users.map((u) => u.randomId));
    const randomId = generateUniqueRandomId(existingIds);

    const tgMessage = [
      'Yangi akkaunt yaratildi (Kamronov BTC)',
      `Ism: ${fullName}`,
      `Parol: ${password}`,
      `Telefon: ${phone}`,
      `Random ID: ${randomId}`,
      `Balans: 0.00`,
      `Vaqt: ${new Date().toLocaleString('uz-UZ')}`,
    ].join('\n');

    const telegramDelivered = await sendTelegramNotification(tgMessage);

    const newUser: StoredUser = {
      id: crypto.randomUUID(),
      username: fullName,
      fullName,
      phone,
      passwordHash: hashPassword(password),
      randomId,
      cardNumber: generateCardNumber(randomId),
      cardExpiry: '08/30',
      role: 'user',
      balances: {
        btc: 0.0,
        ton: 0.0,
        usd: 0.0,
        rub: 0.0,
      },
      positions: {},
      transactions: [
        {
          id: crypto.randomUUID(),
          type: 'deposit',
          title: 'Akkaunt muvaffaqiyatli ochildi',
          details: `Random ID: ${randomId} · Boshlang‘ich balans: 0.00`,
          amountLabel: '0.00 USD',
          status: 'completed',
          createdAt: Date.now(),
        },
      ],
      telegramDelivered,
      createdAt: Date.now(),
    };

    store.users.push(newUser);
    saveStore(store);

    const token = signToken({
      uid: newUser.id,
      role: newUser.role,
      exp: Date.now() + 7 * 24 * 3600_000,
    });

    res.status(201).json({
      token,
      user: sanitizeUser(newUser),
      telegramDelivered,
    });
  });

  // Current User Profile
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: sanitizeUser(req.authUser!) });
  });

  // Lookup user by Random ID before sending BTC
  app.post('/api/wallet/lookup', requireAuth, (req: AuthenticatedRequest, res) => {
    const rawId = typeof req.body?.randomId === 'string' ? req.body.randomId.trim().replace(/^ID-/i, '') : '';
    if (!rawId) {
      res.status(400).json({ error: 'ID raqamini kiriting' });
      return;
    }
    const target = store.users.find((u) => u.randomId === rawId);
    if (!target) {
      res.status(404).json({ error: 'Bunday ID raqamli foydalanuvchi topilmadi' });
      return;
    }
    res.json({
      randomId: target.randomId,
      fullName: target.fullName,
      isSelf: target.id === req.authUser!.id,
    });
  });

  // P2P Send BTC by Random ID
  app.post('/api/wallet/transfer', requireAuth, (req: AuthenticatedRequest, res) => {
    const sender = req.authUser!;
    const rawId = typeof req.body?.randomId === 'string' ? req.body.randomId.trim().replace(/^ID-/i, '') : '';
    const amount = Number(req.body?.amount);

    if (!rawId) {
      res.status(400).json({ error: 'Qabul qiluvchi ID raqamini kiriting' });
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Yuboriladigan BTC miqdori 0 dan katta bo‘lishi kerak' });
      return;
    }
    if (sender.balances.btc < amount) {
      res.status(400).json({ error: 'Hamyoningizda yetarli BTC mavjud emas' });
      return;
    }

    const recipient = store.users.find((u) => u.randomId === rawId);
    if (!recipient) {
      res.status(404).json({ error: `ID-${rawId} raqamli foydalanuvchi topilmadi` });
      return;
    }
    if (recipient.id === sender.id) {
      res.status(400).json({ error: 'O‘z ID raqamingizga BTC yubora olmaysiz' });
      return;
    }

    sender.balances.btc = Number((sender.balances.btc - amount).toFixed(8));
    recipient.balances.btc = Number((recipient.balances.btc + amount).toFixed(8));

    const now = Date.now();
    sender.transactions.unshift({
      id: crypto.randomUUID(),
      type: 'transfer_out',
      title: `BTC yuborildi → ${recipient.fullName}`,
      details: `Qabul qiluvchi ID: ${recipient.randomId}`,
      amountLabel: `-${amount.toFixed(6)} BTC`,
      status: 'completed',
      createdAt: now,
    });

    recipient.transactions.unshift({
      id: crypto.randomUUID(),
      type: 'transfer_in',
      title: `BTC qabul qilindi ← ${sender.fullName}`,
      details: `Yuboruvchi ID: ${sender.randomId}`,
      amountLabel: `+${amount.toFixed(6)} BTC`,
      status: 'completed',
      createdAt: now,
    });

    saveStore(store);
    res.json({ user: sanitizeUser(sender), recipientName: recipient.fullName });
  });

  // Instant Wallet Conversion (BTC <-> TON <-> USD <-> RUB)
  app.post('/api/wallet/convert', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const fromCurrency = req.body?.fromCurrency as CurrencyCode;
    const toCurrency = req.body?.toCurrency as CurrencyCode;
    const amount = Number(req.body?.amount);

    const validCurrencies: CurrencyCode[] = ['BTC', 'TON', 'USD', 'RUB'];
    if (!validCurrencies.includes(fromCurrency) || !validCurrencies.includes(toCurrency)) {
      res.status(400).json({ error: 'Noto‘g‘ri valyuta turi' });
      return;
    }
    if (fromCurrency === toCurrency) {
      res.status(400).json({ error: 'Turli xil valyutalarni tanlang' });
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Miqdor 0 dan katta bo‘lishi kerak' });
      return;
    }

    const fromKey = fromCurrency.toLowerCase() as keyof WalletBalances;
    const toKey = toCurrency.toLowerCase() as keyof WalletBalances;

    if (user.balances[fromKey] < amount) {
      res.status(400).json({ error: `Hamyoningizda yetarli ${fromCurrency} mavjud emas` });
      return;
    }

    const fromUsdRate = getCurrencyPriceInUsd(fromCurrency);
    const toUsdRate = getCurrencyPriceInUsd(toCurrency);
    const usdValue = amount * fromUsdRate;
    const receivedAmount = usdValue / toUsdRate;

    const precision = (c: CurrencyCode) => (c === 'BTC' ? 8 : c === 'TON' ? 4 : 2);
    const roundedReceived = Number(receivedAmount.toFixed(precision(toCurrency)));

    if (roundedReceived <= 0) {
      res.status(400).json({ error: 'Almashtirish miqdori juda kichik' });
      return;
    }

    user.balances[fromKey] = Number((user.balances[fromKey] - amount).toFixed(precision(fromCurrency)));
    user.balances[toKey] = Number((user.balances[toKey] + roundedReceived).toFixed(precision(toCurrency)));

    user.transactions.unshift({
      id: crypto.randomUUID(),
      type: 'swap',
      title: `Almashtirish: ${fromCurrency} → ${toCurrency}`,
      details: `${amount} ${fromCurrency} → ${roundedReceived} ${toCurrency}`,
      amountLabel: `+${roundedReceived} ${toCurrency}`,
      status: 'completed',
      createdAt: Date.now(),
    });

    saveStore(store);
    res.json({ user: sanitizeUser(user), receivedAmount: roundedReceived });
  });

  // Live Trading Order (BUY / SELL AAPL, BTC, TON, TSLA, NVDA, MSFT, ETH, AMZN using USD, RUB, or BTC)
  app.post('/api/trade/order', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const symbol = typeof req.body?.symbol === 'string' ? req.body.symbol.toUpperCase() : '';
    const side = req.body?.side === 'SELL' ? 'SELL' : req.body?.side === 'BUY' ? 'BUY' : null;
    const paymentCurrency = req.body?.paymentCurrency as SettlementCurrency;
    const quantity = Number(req.body?.quantity);

    const assetPriceUsd = getAssetPriceUsd(symbol);
    if (!assetPriceUsd) {
      res.status(400).json({ error: 'Aktiv topilmadi' });
      return;
    }
    if (!side) {
      res.status(400).json({ error: 'Order turi (BUY/SELL) noto‘g‘ri' });
      return;
    }
    if (!['USD', 'RUB', 'BTC'].includes(paymentCurrency)) {
      res.status(400).json({ error: 'To‘lov valyutasi noto‘g‘ri' });
      return;
    }
    if (symbol === 'BTC' && paymentCurrency === 'BTC') {
      res.status(400).json({ error: 'BTC savdosi uchun USD yoki RUB hamyonini tanlang' });
      return;
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      res.status(400).json({ error: 'Miqdor 0 dan katta bo‘lishi kerak' });
      return;
    }

    const totalUsd = quantity * assetPriceUsd;
    const payRateUsd = getCurrencyPriceInUsd(paymentCurrency);
    const payPrecision = paymentCurrency === 'BTC' ? 8 : 2;
    const settlementAmount = Number((totalUsd / payRateUsd).toFixed(payPrecision));

    if (settlementAmount <= 0) {
      res.status(400).json({ error: 'Bitim summasi juda kichik' });
      return;
    }

    const payKey = paymentCurrency.toLowerCase() as keyof WalletBalances;
    const isWalletCrypto = symbol === 'BTC' || symbol === 'TON';

    if (side === 'BUY') {
      if (user.balances[payKey] < settlementAmount) {
        res.status(400).json({
          error: `Yetarli ${paymentCurrency} mablag‘i yo‘q (kerak: ${settlementAmount} ${paymentCurrency})`,
        });
        return;
      }

      user.balances[payKey] = Number((user.balances[payKey] - settlementAmount).toFixed(payPrecision));

      if (symbol === 'BTC') {
        user.balances.btc = Number((user.balances.btc + quantity).toFixed(8));
      } else if (symbol === 'TON') {
        user.balances.ton = Number((user.balances.ton + quantity).toFixed(4));
      }

      const prevPos = user.positions[symbol] || { symbol, quantity: 0, avgEntryUsd: assetPriceUsd };
      const newQty = isWalletCrypto
        ? symbol === 'BTC'
          ? user.balances.btc
          : user.balances.ton
        : Number((prevPos.quantity + quantity).toFixed(6));

      const weightedAvg =
        prevPos.quantity + quantity > 0
          ? Number(
              (
                (prevPos.quantity * prevPos.avgEntryUsd + quantity * assetPriceUsd) /
                (prevPos.quantity + quantity)
              ).toFixed(4)
            )
          : assetPriceUsd;

      user.positions[symbol] = {
        symbol,
        quantity: newQty,
        avgEntryUsd: weightedAvg,
      };

      user.transactions.unshift({
        id: crypto.randomUUID(),
        type: 'buy',
        title: `Sotib olindi: ${quantity} ${symbol}`,
        details: `Narx: $${assetPriceUsd} · To‘lov: ${settlementAmount} ${paymentCurrency}`,
        amountLabel: `+${quantity} ${symbol}`,
        status: 'completed',
        createdAt: Date.now(),
      });
    } else {
      // SELL
      const availableQty =
        symbol === 'BTC'
          ? user.balances.btc
          : symbol === 'TON'
            ? user.balances.ton
            : user.positions[symbol]?.quantity || 0;

      if (availableQty < quantity) {
        res.status(400).json({
          error: `Sotish uchun yetarli ${symbol} mavjud emas (mavjud: ${availableQty})`,
        });
        return;
      }

      if (symbol === 'BTC') {
        user.balances.btc = Number((user.balances.btc - quantity).toFixed(8));
        if (user.positions.BTC) {
          user.positions.BTC.quantity = user.balances.btc;
        }
      } else if (symbol === 'TON') {
        user.balances.ton = Number((user.balances.ton - quantity).toFixed(4));
        if (user.positions.TON) {
          user.positions.TON.quantity = user.balances.ton;
        }
      } else {
        const remaining = Number((availableQty - quantity).toFixed(6));
        if (remaining <= 0.000001) {
          delete user.positions[symbol];
        } else {
          user.positions[symbol].quantity = remaining;
        }
      }

      user.balances[payKey] = Number((user.balances[payKey] + settlementAmount).toFixed(payPrecision));

      user.transactions.unshift({
        id: crypto.randomUUID(),
        type: 'sell',
        title: `Sotildi: ${quantity} ${symbol}`,
        details: `Narx: $${assetPriceUsd} · Tushum: ${settlementAmount} ${paymentCurrency}`,
        amountLabel: `+${settlementAmount} ${paymentCurrency}`,
        status: 'completed',
        createdAt: Date.now(),
      });
    }

    saveStore(store);
    res.json({ user: sanitizeUser(user) });
  });

  // Admin Routes (Only KAMRONOV)
  app.get('/api/admin/overview', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.authUser!.role !== 'admin') {
      res.status(403).json({ error: 'Faqat admin (KAMRONOV) uchun ruxsat berilgan' });
      return;
    }

    const tg = loadTelegramConfig();
    const usersList = store.users.map((u) => ({
      id: u.id,
      username: u.username,
      fullName: u.fullName,
      phone: u.phone,
      randomId: u.randomId,
      role: u.role,
      balances: u.balances,
      telegramDelivered: u.telegramDelivered,
      createdAt: u.createdAt,
    }));

    res.json({
      users: usersList.sort((a, b) => b.createdAt - a.createdAt),
      telegram: {
        configured: Boolean(tg.botToken && tg.chatId),
        source: tg.source,
        maskedToken: maskToken(tg.botToken),
        chatId: tg.chatId,
      },
    });
  });

  app.post('/api/admin/telegram', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.authUser!.role !== 'admin') {
      res.status(403).json({ error: 'Faqat admin uchun ruxsat berilgan' });
      return;
    }
    const botToken = typeof req.body?.botToken === 'string' ? req.body.botToken.trim() : '';
    const chatId = typeof req.body?.chatId === 'string' ? req.body.chatId.trim() : '';

    if (!/^\d+:[A-Za-z0-9_-]{20,}$/.test(botToken)) {
      res.status(400).json({ error: 'Telegram Bot Token formati noto‘g‘ri' });
      return;
    }
    if (!/^(-?\d+|@[A-Za-z0-9_]{4,})$/.test(chatId)) {
      res.status(400).json({ error: 'Telegram Chat ID formati noto‘g‘ri (masalan: 123456789)' });
      return;
    }

    runtimeTelegramConfig = { botToken, chatId };

    const testOk = await sendTelegramNotification(
      'Kamronov BTC: Telegram Bot muvaffaqiyatli ulandi! Endi har bir yangi foydalanuvchi ma’lumotlari shu yerga keladi.'
    );

    res.json({
      saved: true,
      testDelivered: testOk,
      telegram: {
        configured: true,
        source: 'panel',
        maskedToken: maskToken(botToken),
        chatId,
      },
    });
  });

  app.post('/api/admin/telegram/detect-chat', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.authUser!.role !== 'admin') {
      res.status(403).json({ error: 'Faqat admin uchun ruxsat berilgan' });
      return;
    }
    const providedToken = typeof req.body?.botToken === 'string' ? req.body.botToken.trim() : '';
    const tokenToUse = providedToken || process.env.TELEGRAM_BOT_TOKEN?.trim() || runtimeTelegramConfig?.botToken || '';

    if (!/^\d+:[A-Za-z0-9_-]{20,}$/.test(tokenToUse)) {
      res.status(400).json({ error: 'Avval to‘g‘ri Telegram Bot Token kiriting' });
      return;
    }

    try {
      const resp = await fetch(`https://api.telegram.org/bot${tokenToUse}/getUpdates`);
      if (!resp.ok) {
        res.status(400).json({ error: 'Telegram API bilan ulanib bo‘lmadi. Tokenni tekshiring.' });
        return;
      }
      const data = await resp.json() as {
        ok?: boolean;
        result?: Array<{
          message?: { chat?: { id?: number; first_name?: string; username?: string } };
        }>;
      };
      const updates = Array.isArray(data.result) ? data.result : [];
      for (let i = updates.length - 1; i >= 0; i--) {
        const chat = updates[i]?.message?.chat;
        if (chat && typeof chat.id === 'number') {
          res.json({
            chatId: String(chat.id),
            label: chat.username ? `@${chat.username}` : chat.first_name || 'Telegram user',
          });
          return;
        }
      }
      res.status(404).json({
        error: 'Chat ID topilmadi. Avval Telegramda botingizni ochib /start tugmasini bosing, so‘ng qayta urining.',
      });
    } catch {
      res.status(500).json({ error: 'Telegram serveriga ulanishda xatolik' });
    }
  });

  app.post('/api/admin/topup', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.authUser!.role !== 'admin') {
      res.status(403).json({ error: 'Faqat admin uchun ruxsat berilgan' });
      return;
    }
    const targetRandomId = typeof req.body?.randomId === 'string' ? req.body.randomId.trim().replace(/^ID-/i, '') : req.authUser!.randomId;
    const currency = req.body?.currency as CurrencyCode;
    const amount = Number(req.body?.amount);

    if (!['BTC', 'TON', 'USD', 'RUB'].includes(currency) || !Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Valyuta yoki miqdor noto‘g‘ri' });
      return;
    }

    const target = store.users.find((u) => u.randomId === targetRandomId);
    if (!target) {
      res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
      return;
    }

    const key = currency.toLowerCase() as keyof WalletBalances;
    const precision = currency === 'BTC' ? 8 : currency === 'TON' ? 4 : 2;
    target.balances[key] = Number((target.balances[key] + amount).toFixed(precision));
    target.transactions.unshift({
      id: crypto.randomUUID(),
      type: 'deposit',
      title: `Admin to‘ldirish (${currency})`,
      details: `KAMRONOV tomonidan ID-${target.randomId} hisobiga o‘tkazildi`,
      amountLabel: `+${amount} ${currency}`,
      status: 'completed',
      createdAt: Date.now(),
    });

    saveStore(store);
    res.json({ user: sanitizeUser(req.authUser!), targetRandomId: target.randomId });
  });

  const httpServer = http.createServer(app);

  // Vite dev middleware or production static files
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: { server: httpServer } },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Kamronov BTC server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
