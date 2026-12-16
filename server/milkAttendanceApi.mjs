import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, '..');
const DB_DIR = path.resolve(__dirname, 'db');
const DB_PATH = path.resolve(DB_DIR, 'milk_attendance.db.json');
const AUTH_DB_PATH = path.resolve(DB_DIR, 'auth_users.db.json');
const RUNTIME_KEY_PATH = path.resolve(DB_DIR, '.runtime_keys.json');

// Load local .env safely without external dependencies
function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(APP_ROOT, '.env'));

const IS_PRODUCTION = (process.env.MILK_API_MODE || process.env.NODE_ENV) !== 'development';
const DEBUG_MODE = process.env.DEBUG === 'true' && !IS_PRODUCTION;
const HOST = process.env.MILK_API_HOST || '127.0.0.1';
const PORT = Number(process.env.MILK_API_PORT || 5174);
const MAX_BODY_BYTES = 64 * 1024;
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

const ALLOWED_ORIGINS = new Set(
  String(
    process.env.MILK_ALLOWED_ORIGINS ||
      'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173'
  )
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
);

function isPrivateLanHost(hostname) {
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]') {
    return true;
  }
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;
  const m172 = hostname.match(/^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) return true;
  return false;
}

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  if (process.env.MILK_ALLOW_LOCALHOST !== 'false') {
    try {
      const u = new URL(origin);
      if (u.protocol === 'http:' && isPrivateLanHost(u.hostname)) {
        return true;
      }
    } catch {
      return false;
    }
  }
  return false;
}

function getOrCreateRuntimeSecrets() {
  fs.mkdirSync(DB_DIR, { recursive: true });
  let runtime = {};
  if (fs.existsSync(RUNTIME_KEY_PATH)) {
    try {
      runtime = JSON.parse(fs.readFileSync(RUNTIME_KEY_PATH, 'utf8'));
    } catch {
      runtime = {};
    }
  }
  let changed = false;
  if (!process.env.MILK_API_SECRET && !runtime.tokenSecret) {
    runtime.tokenSecret = crypto.randomBytes(48).toString('hex');
    changed = true;
  }
  if (!process.env.MILK_DB_ENCRYPTION_KEY && !runtime.dbKey) {
    runtime.dbKey = crypto.randomBytes(32).toString('hex');
    changed = true;
  }
  if (changed) {
    atomicWriteJson(RUNTIME_KEY_PATH, runtime);
  }
  return {
    tokenSecret: process.env.MILK_API_SECRET || runtime.tokenSecret,
    dbKeyHex: process.env.MILK_DB_ENCRYPTION_KEY || runtime.dbKey,
  };
}

function atomicWriteJson(targetPath, data) {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(DB_DIR + path.sep)) {
    throw new Error('Unsafe DB path rejected');
  }
  fs.mkdirSync(DB_DIR, { recursive: true });
  const tmpPath = `${resolved}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { mode: 0o600 });
  fs.renameSync(tmpPath, resolved);
}

const { tokenSecret: TOKEN_SECRET, dbKeyHex: DB_KEY_HEX } = getOrCreateRuntimeSecrets();
const DB_AES_KEY = crypto.createHash('sha256').update(DB_KEY_HEX).digest();

function encryptField(plainText) {
  const raw = String(plainText ?? '');
  if (!raw) return '';
  if (raw.startsWith('enc$')) return raw;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', DB_AES_KEY, iv);
  const enc = Buffer.concat([cipher.update(raw, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc$${iv.toString('base64url')}$${tag.toString('base64url')}$${enc.toString('base64url')}`;
}

function decryptField(stored) {
  const raw = String(stored ?? '');
  if (!raw.startsWith('enc$')) return raw;
  const parts = raw.split('$');
  if (parts.length !== 4) return '';
  try {
    const [, ivB64, tagB64, dataB64] = parts;
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      DB_AES_KEY,
      Buffer.from(ivB64, 'base64url')
    );
    decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(dataB64, 'base64url')),
      decipher.final(),
    ]);
    return dec.toString('utf8');
  } catch {
    return '';
  }
}

// Salted scrypt password hashing (OWASP recommended work factor)
function hashPassword(secret) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(secret), salt, 64, {
    N: 16384,
    r: 8,
    p: 1,
  });
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

function verifyPassword(secret, storedHash) {
  const parts = String(storedHash || '').split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  const derived = crypto.scryptSync(String(secret), salt, 64, {
    N: 16384,
    r: 8,
    p: 1,
  });
  const storedBuf = Buffer.from(hashHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

// Strict sanitization & validation helpers
function sanitizeText(value, maxLen = 120) {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/<\s*(script|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<[^>]*>?/g, '')
    .replace(/[<>`]/g, '')
    .replace(/\b(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/gi, '')
    .replace(/\bon\w+\s*=/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizePhone(value) {
  return String(value ?? '')
    .replace(/[^\d+\-\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18);
}

function isValidDateKey(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ''));
}

function hasUnsafePrototypeKeys(obj) {
  if (!obj || typeof obj !== 'object') return false;
  for (const key of Object.keys(obj)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      return true;
    }
    if (typeof obj[key] === 'object' && hasUnsafePrototypeKeys(obj[key])) {
      return true;
    }
  }
  return false;
}

export const DEFAULT_PRICE_TIERS = [
  { id: '250ml', label: '250 ml', litres: 0.25, price: 23 },
  { id: '500ml', label: '500 ml', litres: 0.5, price: 45 },
  { id: '750ml', label: '750 ml', litres: 0.75, price: 68 },
  { id: '1l', label: '1 Liter', litres: 1, price: 90 },
  { id: '1_25l', label: '1.25 Liter', litres: 1.25, price: 113 },
  { id: '1_5l', label: '1.5 Liter', litres: 1.5, price: 135 },
  { id: '2l', label: '2 Liters', litres: 2, price: 180 },
];

function toDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calculatePrice(litres, tiers = DEFAULT_PRICE_TIERS, baseRatePerLiter = 90) {
  const qty = Number(litres);
  if (!Number.isFinite(qty) || qty <= 0) return 0;
  const matched = tiers.find((t) => Math.abs(t.litres - qty) < 0.001);
  if (matched) return Number(matched.price);
  return Math.round(qty * baseRatePerLiter);
}

function buildInitialDb() {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const currentDay = today.getDate();

  const customers = [
    {
      id: 'SD-101',
      name: 'Ramesh Naidu',
      phone: '9848011223',
      route: 'Dawn Route A · Benz Circle',
      defaultMorningLitres: 1,
      defaultEveningLitres: 0.5,
      active: true,
      createdAt: '2026-08-14',
    },
    {
      id: 'SD-102',
      name: 'Lakshmi Devi',
      phone: '9848044556',
      route: 'Dawn Route A · Mogalrajpuram',
      defaultMorningLitres: 2,
      defaultEveningLitres: 1,
      active: true,
      createdAt: '2026-09-02',
    },
    {
      id: 'SD-103',
      name: 'Srinivas Rao',
      phone: '9848077889',
      route: 'Dawn Route B · Patamata',
      defaultMorningLitres: 0.5,
      defaultEveningLitres: 0.5,
      active: true,
      createdAt: '2026-10-11',
    },
    {
      id: 'SD-104',
      name: 'Padmavathi Garu',
      phone: '9848099001',
      route: 'Dawn Route B · Governorpet',
      defaultMorningLitres: 1,
      defaultEveningLitres: 0.75,
      active: true,
      createdAt: '2026-11-05',
    },
    {
      id: 'SD-105',
      name: 'Anjaneyulu Prasad',
      phone: '9848033445',
      route: 'Dawn Route C · Auto Nagar',
      defaultMorningLitres: 1.5,
      defaultEveningLitres: 1,
      active: true,
      createdAt: '2026-11-18',
    },
  ];

  const attendanceRecords = [];
  for (let day = 1; day <= currentDay; day++) {
    const dateKey = toDateKey(new Date(year, month, day));
    customers.forEach((cust, cIdx) => {
      const skipMorning = (day + cIdx * 2) % 13 === 0;
      const mLitres = skipMorning ? 0 : cust.defaultMorningLitres;
      attendanceRecords.push({
        id: `${cust.id}__${dateKey}__morning`,
        customerId: cust.id,
        date: dateKey,
        session: 'morning',
        present: !skipMorning,
        litres: mLitres,
        price: calculatePrice(mLitres, DEFAULT_PRICE_TIERS, 90),
        customPriceOverride: false,
        note: skipMorning ? 'Morning skip requested' : 'Fresh morning milk supplied',
        updatedAt: new Date().toISOString(),
        updatedBy: 'Sambasiva Farm Admin',
      });

      const isPendingTodayEvening = day === currentDay && cIdx % 2 === 1;
      if (!isPendingTodayEvening) {
        const skipEvening = (day + cIdx * 5) % 9 === 0;
        const eLitres = skipEvening ? 0 : cust.defaultEveningLitres;
        attendanceRecords.push({
          id: `${cust.id}__${dateKey}__evening`,
          customerId: cust.id,
          date: dateKey,
          session: 'evening',
          present: !skipEvening,
          litres: eLitres,
          price: calculatePrice(eLitres, DEFAULT_PRICE_TIERS, 90),
          customPriceOverride: false,
          note: skipEvening ? 'No evening supply' : 'Fresh evening milk supplied',
          updatedAt: new Date().toISOString(),
          updatedBy: 'Sambasiva Farm Admin',
        });
      }
    });
  }

  return {
    customers,
    attendanceRecords,
    settings: {
      dairyName: 'Sambasiva Dairy',
      baseRatePerLiter: 90,
      priceTiers: DEFAULT_PRICE_TIERS,
      morningWindow: '05:30 AM – 09:00 AM',
      eveningWindow: '05:30 PM – 08:30 PM',
    },
  };
}

function hydrateDbForRuntime(rawDb) {
  return {
    ...rawDb,
    customers: (rawDb.customers || []).map((c) => ({
      id: sanitizeText(c.id, 30),
      name: sanitizeText(c.name, 80),
      phone: decryptField(c.phone),
      route: sanitizeText(c.route, 120),
      defaultMorningLitres: Number(c.defaultMorningLitres ?? 1),
      defaultEveningLitres: Number(c.defaultEveningLitres ?? 0.5),
      active: c.active !== false,
      createdAt: c.createdAt || toDateKey(new Date()),
    })),
  };
}

function readDb() {
  fs.mkdirSync(DB_DIR, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    const seeded = buildInitialDb();
    writeDb(seeded);
    return seeded;
  }
  const raw = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  return hydrateDbForRuntime(raw);
}

function writeDb(db) {
  const encryptedCopy = {
    ...db,
    customers: (db.customers || []).map((c) => ({
      ...c,
      phone: encryptField(c.phone),
    })),
  };
  atomicWriteJson(DB_PATH, encryptedCopy);
}

function buildInitialAuthDb(customers) {
  const adminEmail = (process.env.MILK_ADMIN_EMAIL || 'admin@sambasivadairy.in').toLowerCase();
  const viewerEmail = (process.env.MILK_VIEWER_EMAIL || 'viewer@sambasivadairy.in').toLowerCase();
  const adminPass = process.env.MILK_ADMIN_PASSWORD;
  const viewerPass = process.env.MILK_VIEWER_PASSWORD;
  const custPin = process.env.MILK_DEFAULT_CUSTOMER_PIN || crypto.randomInt(100000, 999999).toString();

  if (!adminPass || !viewerPass) {
    throw new Error(
      'MILK_ADMIN_PASSWORD and MILK_VIEWER_PASSWORD must be configured in environment (.env) before initializing auth database.'
    );
  }

  const users = [
    {
      id: 'USR-ADMIN',
      role: 'admin',
      name: 'Sambasiva Farm Admin',
      email: adminEmail,
      passwordHash: hashPassword(adminPass),
      createdAt: new Date().toISOString(),
    },
    {
      id: 'USR-VIEWER',
      role: 'viewer',
      name: 'Dairy Auditor (Viewer)',
      email: viewerEmail,
      passwordHash: hashPassword(viewerPass),
      createdAt: new Date().toISOString(),
    },
  ];

  for (const c of customers || []) {
    users.push({
      id: `USR-${c.id}`,
      role: 'viewer',
      name: c.name,
      customerId: c.id,
      email: `${c.id.toLowerCase()}@member.sambasiva.local`,
      passwordHash: hashPassword(custPin),
      createdAt: new Date().toISOString(),
    });
  }

  return { users };
}

function readAuthDb(customersFallback) {
  fs.mkdirSync(DB_DIR, { recursive: true });
  if (!fs.existsSync(AUTH_DB_PATH)) {
    const seeded = buildInitialAuthDb(customersFallback || readDb().customers);
    atomicWriteJson(AUTH_DB_PATH, seeded);
    return seeded;
  }
  return JSON.parse(fs.readFileSync(AUTH_DB_PATH, 'utf8'));
}

function writeAuthDb(authDb) {
  atomicWriteJson(AUTH_DB_PATH, authDb);
}

// Token signing, verification & revocation store
const revokedTokens = new Map(); // jti -> exp timestamp

function pruneRevokedTokens() {
  const now = Date.now();
  for (const [jti, exp] of revokedTokens.entries()) {
    if (exp <= now) revokedTokens.delete(jti);
  }
}

function signToken(payload) {
  const enriched = {
    ...payload,
    jti: crypto.randomUUID(),
    iat: Date.now(),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const data = Buffer.from(JSON.stringify(enriched)).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    if (parsed.jti && revokedTokens.has(parsed.jti)) return null;
    return parsed;
  } catch {
    return null;
  }
}

// Sliding-window Rate Limiters (General API + Login Brute-Force Protection)
const generalBuckets = new Map();
const loginBuckets = new Map();

function checkRateLimit(bucketMap, key, maxHits, windowMs) {
  const now = Date.now();
  const entry = bucketMap.get(key) || [];
  const valid = entry.filter((ts) => now - ts < windowMs);
  if (valid.length >= maxHits) {
    const oldest = valid[0];
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    bucketMap.set(key, valid);
    return { allowed: false, remaining: 0, retryAfterSec, limit: maxHits };
  }
  valid.push(now);
  bucketMap.set(key, valid);
  return {
    allowed: true,
    remaining: Math.max(0, maxHits - valid.length),
    retryAfterSec: 0,
    limit: maxHits,
  };
}

function clearRateLimit(bucketMap, key) {
  bucketMap.delete(key);
}

function getClientIp(req) {
  return req.socket?.remoteAddress || '127.0.0.1';
}

function buildSecurityHeaders(req, rateMeta) {
  const origin = req.headers.origin;
  const hostHdr = String(req.headers.host || '').split(':')[0].toLowerCase();
  const isTrustworthyContext =
    hostHdr === 'localhost' || hostHdr === '127.0.0.1' || req.socket?.encrypted;

  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    Pragma: 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-XSS-Protection': '0',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    ...(isTrustworthyContext ? { 'Cross-Origin-Opener-Policy': 'same-origin' } : {}),
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    Vary: 'Origin',
  };

  if (isAllowedOrigin(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization';
  }

  if (rateMeta) {
    headers['X-RateLimit-Limit'] = String(rateMeta.limit);
    headers['X-RateLimit-Remaining'] = String(rateMeta.remaining);
    if (!rateMeta.allowed && rateMeta.retryAfterSec) {
      headers['Retry-After'] = String(rateMeta.retryAfterSec);
    }
  }

  return headers;
}

function sendJson(req, res, status, body, rateMeta) {
  res.writeHead(status, buildSecurityHeaders(req, rateMeta));
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  const ctype = String(req.headers['content-type'] || '').toLowerCase();
  if (!ctype.includes('application/json')) {
    const err = new Error('Content-Type must be application/json');
    err.status = 415;
    throw err;
  }

  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > MAX_BODY_BYTES) {
      const err = new Error('Request payload too large');
      err.status = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    const err = new Error('Malformed JSON payload');
    err.status = 400;
    throw err;
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    const err = new Error('JSON body must be an object');
    err.status = 400;
    throw err;
  }
  if (hasUnsafePrototypeKeys(parsed)) {
    const err = new Error('Unsafe object keys rejected');
    err.status = 400;
    throw err;
  }
  return parsed;
}

function getAuthSession(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  return verifyToken(token);
}

function maskPhone(phone) {
  const p = String(phone || '');
  if (p.length <= 4) return '****';
  return `${'*'.repeat(Math.max(4, p.length - 4))}${p.slice(-4)}`;
}

// Initialize DB & hashed credentials on boot
const bootDb = readDb();
readAuthDb(bootDb.customers);

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (origin && !isAllowedOrigin(origin)) {
    return sendJson(req, res, 403, { error: 'CORS origin not allowed.' });
  }

  const ip = getClientIp(req);
  const rateMeta = checkRateLimit(generalBuckets, ip, 120, 60 * 1000);
  if (!rateMeta.allowed) {
    return sendJson(
      req,
      res,
      429,
      { error: 'Too many requests. Please slow down and try again.' },
      rateMeta
    );
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, buildSecurityHeaders(req, rateMeta));
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
  const pathname = url.pathname.replace(/^\/api\/milk-attendance/, '') || '/';

  try {
    // Public liveness probe (no sensitive info exposed)
    if (req.method === 'GET' && pathname === '/health') {
      return sendJson(req, res, 200, { ok: true, service: 'milk-attendance-api' }, rateMeta);
    }

    // Hardened Role-Based Login with Scrypt + Brute-Force Rate Limit
    if (req.method === 'POST' && pathname === '/auth/login') {
      const body = await readBody(req);
      const role = sanitizeText(body.role, 16).toLowerCase();
      const cleanId = sanitizeText(body.identifier, 80).toLowerCase();
      const rawPin = String(body.pin ?? '').slice(0, 128);

      const loginKey = `${ip}::${cleanId || 'anon'}`;
      const loginLimit = checkRateLimit(loginBuckets, loginKey, 8, 15 * 60 * 1000);
      if (!loginLimit.allowed) {
        return sendJson(
          req,
          res,
          429,
          { error: 'Too many login attempts. Account temporarily locked for 15 minutes.' },
          loginLimit
        );
      }

      if (!cleanId || !rawPin || !['admin', 'viewer'].includes(role)) {
        return sendJson(req, res, 400, { error: 'Valid role, identifier, and passcode are required.' }, loginLimit);
      }

      const db = readDb();
      const authDb = readAuthDb(db.customers);

      if (role === 'admin') {
        const adminUser = authDb.users.find(
          (u) =>
            u.role === 'admin' &&
            (u.email === cleanId || (cleanId === 'admin' && u.id === 'USR-ADMIN'))
        );

        if (!adminUser || !verifyPassword(rawPin, adminUser.passwordHash)) {
          return sendJson(req, res, 401, { error: 'Invalid Administrator credentials.' }, loginLimit);
        }

        clearRateLimit(loginBuckets, loginKey);
        const user = {
          role: 'admin',
          name: adminUser.name,
          email: adminUser.email,
        };
        const token = signToken(user);
        return sendJson(req, res, 200, { user, token }, rateMeta);
      }

      // Viewer login: either Auditor account or Individual Customer (scoped)
      const auditorUser = authDb.users.find(
        (u) =>
          u.role === 'viewer' &&
          !u.customerId &&
          (u.email === cleanId || (cleanId === 'viewer' && u.id === 'USR-VIEWER'))
      );

      if (auditorUser && verifyPassword(rawPin, auditorUser.passwordHash)) {
        clearRateLimit(loginBuckets, loginKey);
        const user = {
          role: 'viewer',
          name: auditorUser.name,
          email: auditorUser.email,
        };
        const token = signToken(user);
        return sendJson(req, res, 200, { user, token }, rateMeta);
      }

      const matchedCust = db.customers.find(
        (c) =>
          c.id.toLowerCase() === cleanId ||
          c.phone.replace(/\s+/g, '') === sanitizePhone(body.identifier).replace(/\s+/g, '')
      );
      if (matchedCust) {
        const custAuth = authDb.users.find(
          (u) => u.customerId && u.customerId.toLowerCase() === matchedCust.id.toLowerCase()
        );
        if (custAuth && verifyPassword(rawPin, custAuth.passwordHash)) {
          clearRateLimit(loginBuckets, loginKey);
          const user = {
            role: 'viewer',
            name: matchedCust.name,
            customerId: matchedCust.id,
          };
          const token = signToken(user);
          return sendJson(req, res, 200, { user, token }, rateMeta);
        }
      }

      return sendJson(req, res, 401, { error: 'Invalid Viewer credentials.' }, loginLimit);
    }

    // All endpoints below require authenticated session
    const session = getAuthSession(req);
    if (!session) {
      return sendJson(req, res, 401, { error: 'Authentication required.' }, rateMeta);
    }

    if (req.method === 'GET' && pathname === '/auth/me') {
      return sendJson(
        req,
        res,
        200,
        {
          user: {
            role: session.role,
            name: session.name,
            email: session.email,
            customerId: session.customerId,
          },
        },
        rateMeta
      );
    }

    if (req.method === 'POST' && pathname === '/auth/logout') {
      pruneRevokedTokens();
      if (session.jti) {
        revokedTokens.set(session.jti, session.exp || Date.now() + TOKEN_TTL_MS);
      }
      return sendJson(req, res, 200, { ok: true }, rateMeta);
    }

    // Enforce Admin permission on ALL resource-mutating routes on the backend
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && session.role !== 'admin') {
      return sendJson(
        req,
        res,
        403,
        { error: 'Forbidden: Viewer role has read-only permissions and cannot modify records.' },
        rateMeta
      );
    }

    const db = readDb();

    // Scoped GET /state (Least Privilege & PII Protection)
    if (req.method === 'GET' && pathname === '/state') {
      if (session.role === 'admin') {
        return sendJson(req, res, 200, db, rateMeta);
      }
      if (session.customerId) {
        return sendJson(
          req,
          res,
          200,
          {
            customers: db.customers.filter((c) => c.id === session.customerId),
            attendanceRecords: db.attendanceRecords.filter(
              (r) => r.customerId === session.customerId
            ),
            settings: db.settings,
          },
          rateMeta
        );
      }
      // Auditor viewer sees records read-only with customer phone numbers masked
      return sendJson(
        req,
        res,
        200,
        {
          customers: db.customers.map((c) => ({ ...c, phone: maskPhone(c.phone) })),
          attendanceRecords: db.attendanceRecords,
          settings: db.settings,
        },
        rateMeta
      );
    }

    // CREATE Customer (Admin Only)
    if (req.method === 'POST' && pathname === '/customers') {
      const body = await readBody(req);
      const name = sanitizeText(body.name, 80);
      const phone = sanitizePhone(body.phone || '0000000000');
      const route = sanitizeText(body.route || 'Dawn Route A', 120);
      if (!name || name.length < 2) {
        return sendJson(req, res, 400, { error: 'Valid customer name is required.' }, rateMeta);
      }

      const maxNum = db.customers.reduce((m, c) => {
        const n = parseInt(String(c.id).replace(/\D/g, ''), 10);
        return Number.isFinite(n) ? Math.max(m, n) : m;
      }, 100);
      const id = `SD-${maxNum + 1}`;

      const customer = {
        id,
        name,
        phone,
        route,
        defaultMorningLitres: Math.min(100, Math.max(0, Number(body.defaultMorningLitres ?? 1) || 0)),
        defaultEveningLitres: Math.min(100, Math.max(0, Number(body.defaultEveningLitres ?? 0.5) || 0)),
        active: body.active !== false,
        createdAt: toDateKey(new Date()),
      };
      db.customers.unshift(customer);
      writeDb(db);

      // Provision hashed credential entry for new customer
      const authDb = readAuthDb(db.customers);
      const rawPin = sanitizeText(body.pin || '', 32) || process.env.MILK_DEFAULT_CUSTOMER_PIN || '2026';
      authDb.users.push({
        id: `USR-${id}`,
        role: 'viewer',
        name,
        customerId: id,
        email: `${id.toLowerCase()}@member.sambasiva.local`,
        passwordHash: hashPassword(rawPin),
        createdAt: new Date().toISOString(),
      });
      writeAuthDb(authDb);

      return sendJson(req, res, 201, { customer }, rateMeta);
    }

    // UPDATE Customer (Admin Only)
    const custMatch = pathname.match(/^\/customers\/(SD-\d{1,6})$/i);
    if (custMatch && req.method === 'PUT') {
      const id = custMatch[1].toUpperCase();
      const idx = db.customers.findIndex((c) => c.id.toUpperCase() === id);
      if (idx === -1) return sendJson(req, res, 404, { error: 'Customer not found.' }, rateMeta);

      const body = await readBody(req);
      db.customers[idx] = {
        ...db.customers[idx],
        name: body.name !== undefined ? sanitizeText(body.name, 80) : db.customers[idx].name,
        phone: body.phone !== undefined ? sanitizePhone(body.phone) : db.customers[idx].phone,
        route: body.route !== undefined ? sanitizeText(body.route, 120) : db.customers[idx].route,
        defaultMorningLitres:
          body.defaultMorningLitres !== undefined
            ? Math.min(100, Math.max(0, Number(body.defaultMorningLitres) || 0))
            : db.customers[idx].defaultMorningLitres,
        defaultEveningLitres:
          body.defaultEveningLitres !== undefined
            ? Math.min(100, Math.max(0, Number(body.defaultEveningLitres) || 0))
            : db.customers[idx].defaultEveningLitres,
        active: body.active !== undefined ? Boolean(body.active) : db.customers[idx].active,
      };
      writeDb(db);
      return sendJson(req, res, 200, { customer: db.customers[idx] }, rateMeta);
    }

    // DELETE Customer (Admin Only)
    if (custMatch && req.method === 'DELETE') {
      const id = custMatch[1].toUpperCase();
      const exists = db.customers.some((c) => c.id.toUpperCase() === id);
      if (!exists) return sendJson(req, res, 404, { error: 'Customer not found.' }, rateMeta);
      db.customers = db.customers.filter((c) => c.id.toUpperCase() !== id);
      db.attendanceRecords = db.attendanceRecords.filter((r) => r.customerId.toUpperCase() !== id);
      writeDb(db);

      const authDb = readAuthDb(db.customers);
      authDb.users = authDb.users.filter((u) => (u.customerId || '').toUpperCase() !== id);
      writeAuthDb(authDb);

      return sendJson(req, res, 200, { deletedId: id }, rateMeta);
    }

    // CREATE Attendance (Strict duplicate rejection 409)
    if (req.method === 'POST' && pathname === '/attendance') {
      const body = await readBody(req);
      const customerId = sanitizeText(body.customerId, 30);
      const date = sanitizeText(body.date, 12);
      const mealSession = sanitizeText(body.session, 16);

      if (!customerId || !isValidDateKey(date) || !['morning', 'evening'].includes(mealSession)) {
        return sendJson(
          req,
          res,
          400,
          { error: 'Valid customerId, YYYY-MM-DD date, and session (morning|evening) are required.' },
          rateMeta
        );
      }
      if (!db.customers.some((c) => c.id === customerId)) {
        return sendJson(req, res, 404, { error: 'Customer not found.' }, rateMeta);
      }

      const keyId = `${customerId}__${date}__${mealSession}`;
      if (db.attendanceRecords.some((r) => r.id === keyId)) {
        return sendJson(
          req,
          res,
          409,
          { error: `Duplicate attendance rejected for ${customerId} on ${date} (${mealSession}).` },
          rateMeta
        );
      }

      const present = Boolean(body.present);
      const litres = present ? Math.min(100, Math.max(0, Number(body.litres || 0) || 0)) : 0;
      const computedPrice = calculatePrice(
        litres,
        db.settings.priceTiers,
        db.settings.baseRatePerLiter
      );
      const price =
        present && body.customPriceOverride
          ? Math.min(100000, Math.max(0, Number(body.price ?? computedPrice) || 0))
          : computedPrice;

      const record = {
        id: keyId,
        customerId,
        date,
        session: mealSession,
        present,
        litres,
        price,
        customPriceOverride: Boolean(body.customPriceOverride),
        note: sanitizeText(body.note || '', 240),
        updatedAt: new Date().toISOString(),
        updatedBy: session.name,
      };
      db.attendanceRecords.push(record);
      writeDb(db);
      return sendJson(req, res, 201, { record }, rateMeta);
    }

    // UPSERT Attendance (Prevents duplicates for same customer + date + session)
    if (req.method === 'PUT' && pathname === '/attendance/upsert') {
      const body = await readBody(req);
      const customerId = sanitizeText(body.customerId, 30);
      const date = sanitizeText(body.date, 12);
      const mealSession = sanitizeText(body.session, 16);

      if (!customerId || !isValidDateKey(date) || !['morning', 'evening'].includes(mealSession)) {
        return sendJson(
          req,
          res,
          400,
          { error: 'Valid customerId, YYYY-MM-DD date, and session (morning|evening) are required.' },
          rateMeta
        );
      }
      if (!db.customers.some((c) => c.id === customerId)) {
        return sendJson(req, res, 404, { error: 'Customer not found.' }, rateMeta);
      }

      const present = Boolean(body.present);
      const litres = present ? Math.min(100, Math.max(0, Number(body.litres || 0) || 0)) : 0;
      const computedPrice = calculatePrice(
        litres,
        db.settings.priceTiers,
        db.settings.baseRatePerLiter
      );
      const price =
        present && body.customPriceOverride
          ? Math.min(100000, Math.max(0, Number(body.price ?? computedPrice) || 0))
          : computedPrice;

      const keyId = `${customerId}__${date}__${mealSession}`;
      const record = {
        id: keyId,
        customerId,
        date,
        session: mealSession,
        present,
        litres,
        price,
        customPriceOverride: Boolean(body.customPriceOverride),
        note: sanitizeText(body.note || '', 240),
        updatedAt: new Date().toISOString(),
        updatedBy: session.name,
      };

      const existingIdx = db.attendanceRecords.findIndex((r) => r.id === keyId);
      if (existingIdx >= 0) db.attendanceRecords[existingIdx] = record;
      else db.attendanceRecords.push(record);

      writeDb(db);
      return sendJson(req, res, 200, { record }, rateMeta);
    }

    // CLEAR Attendance for a single day (Admin Only)
    const clearDayMatch = pathname.match(/^\/attendance\/day\/(\d{4}-\d{2}-\d{2})$/);
    if (clearDayMatch && req.method === 'DELETE') {
      const targetDate = clearDayMatch[1];
      const sessionFilter = sanitizeText(url.searchParams.get('session') || '', 16);
      const before = db.attendanceRecords.length;
      db.attendanceRecords = db.attendanceRecords.filter((r) => {
        if (r.date !== targetDate) return true;
        if (sessionFilter && ['morning', 'evening'].includes(sessionFilter)) {
          return r.session !== sessionFilter;
        }
        return false;
      });
      writeDb(db);
      return sendJson(
        req,
        res,
        200,
        { clearedDate: targetDate, removedCount: before - db.attendanceRecords.length },
        rateMeta
      );
    }

    // UPDATE Pricing & Settings (Admin Only)
    if (req.method === 'PUT' && pathname === '/settings') {
      const body = await readBody(req);
      if (Array.isArray(body.priceTiers)) {
        db.settings.priceTiers = body.priceTiers.slice(0, 20).map((t) => ({
          id: sanitizeText(t.id, 24),
          label: sanitizeText(t.label, 32),
          litres: Math.min(50, Math.max(0.05, Number(t.litres) || 0.25)),
          price: Math.min(100000, Math.max(0, Number(t.price) || 0)),
        }));
      }
      if (body.baseRatePerLiter !== undefined) {
        db.settings.baseRatePerLiter = Math.min(5000, Math.max(1, Number(body.baseRatePerLiter) || 90));
      }
      if (body.morningWindow) {
        db.settings.morningWindow = sanitizeText(body.morningWindow, 48);
      }
      if (body.eveningWindow) {
        db.settings.eveningWindow = sanitizeText(body.eveningWindow, 48);
      }
      writeDb(db);
      return sendJson(req, res, 200, { settings: db.settings }, rateMeta);
    }

    return sendJson(req, res, 404, { error: 'Endpoint not found.' }, rateMeta);
  } catch (err) {
    const status = err.status || 500;
    if (DEBUG_MODE) {
      console.error('[API Error]', err);
    }
    const safeMsg =
      status < 500 ? err.message : 'Internal server error';
    return sendJson(req, res, status, { error: safeMsg }, rateMeta);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Sambasiva Milk Attendance API listening on http://${HOST}:${PORT} (mode=${IS_PRODUCTION ? 'production' : 'dev'}, debug=${DEBUG_MODE})`);
});
