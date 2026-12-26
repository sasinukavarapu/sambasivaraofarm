import crypto from 'node:crypto';
import {
  createStorageAdapter,
  decryptField,
  encryptField,
  hashPassword,
  signHmacToken,
  verifyHmacToken,
  verifyPassword,
} from './storageAdapter.mjs';

const MAX_BODY_BYTES = 64 * 1024;
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12;

export const DEFAULT_PRICE_TIERS = [
  { id: '250ml', label: '250 ml', litres: 0.25, price: 23 },
  { id: '500ml', label: '500 ml', litres: 0.5, price: 45 },
  { id: '750ml', label: '750 ml', litres: 0.75, price: 68 },
  { id: '1l', label: '1 Liter', litres: 1, price: 90 },
  { id: '1_25l', label: '1.25 Liter', litres: 1.25, price: 113 },
  { id: '1_5l', label: '1.5 Liter', litres: 1.5, price: 135 },
  { id: '2l', label: '2 Liters', litres: 2, price: 180 },
];

export function calculatePrice(litres, tiers = DEFAULT_PRICE_TIERS, baseRatePerLiter = 90) {
  const qty = Number(litres);
  if (!Number.isFinite(qty) || qty <= 0) return 0;
  const matched = tiers.find((t) => Math.abs(t.litres - qty) < 0.001);
  if (matched) return Number(matched.price);
  return Math.round(qty * baseRatePerLiter);
}

function toDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function sanitizeText(value, maxLen = 120) {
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

export function sanitizePhone(value) {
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
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') return true;
    if (typeof obj[key] === 'object' && hasUnsafePrototypeKeys(obj[key])) return true;
  }
  return false;
}

function isPrivateLanHost(hostname) {
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]') return true;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;
  const m172 = hostname.match(/^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  return Boolean(m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31);
}

function getAllowedOriginSet() {
  return new Set(
    String(
      process.env.MILK_ALLOWED_ORIGINS ||
        'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173'
    )
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean)
  );
}

function getRequestHost(req) {
  const raw = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  return raw.split(',')[0].trim().split(':')[0].toLowerCase();
}

function isAllowedOrigin(origin, req) {
  if (!origin) return false;
  if (getAllowedOriginSet().has(origin)) return true;
  try {
    const u = new URL(origin);
    const reqHost = getRequestHost(req);
    if (u.protocol === 'https:' && reqHost && u.hostname.toLowerCase() === reqHost) {
      return true;
    }
    if (process.env.MILK_ALLOW_LOCALHOST !== 'false' && u.protocol === 'http:' && isPrivateLanHost(u.hostname)) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

function getClientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || String(req.headers['x-real-ip'] || '').trim() || req.socket?.remoteAddress || '127.0.0.1';
}

function buildSecurityHeaders(req, rateMeta) {
  const origin = req.headers.origin;
  const hostHdr = getRequestHost(req);
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  const isTrustworthyContext =
    hostHdr === 'localhost' || hostHdr === '127.0.0.1' || proto === 'https' || Boolean(req.socket?.encrypted);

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

  if (isAllowedOrigin(origin, req)) {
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

  let parsed = req.body;
  if (parsed === undefined) {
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
    try {
      parsed = JSON.parse(raw);
    } catch {
      const err = new Error('Malformed JSON payload');
      err.status = 400;
      throw err;
    }
  } else if (typeof parsed === 'string') {
    if (Buffer.byteLength(parsed) > MAX_BODY_BYTES) {
      const err = new Error('Request payload too large');
      err.status = 413;
      throw err;
    }
    try {
      parsed = JSON.parse(parsed);
    } catch {
      const err = new Error('Malformed JSON payload');
      err.status = 400;
      throw err;
    }
  } else if (Buffer.byteLength(JSON.stringify(parsed)) > MAX_BODY_BYTES) {
    const err = new Error('Request payload too large');
    err.status = 413;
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

function buildInitialDb() {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const currentDay = today.getDate();

  const customers = [
    { id: 'SD-101', name: 'Ramesh Naidu', phone: '9848011223', route: 'Dawn Route A · Benz Circle', defaultMorningLitres: 1, defaultEveningLitres: 0.5, active: true, createdAt: '2026-08-14' },
    { id: 'SD-102', name: 'Lakshmi Devi', phone: '9848044556', route: 'Dawn Route A · Mogalrajpuram', defaultMorningLitres: 2, defaultEveningLitres: 1, active: true, createdAt: '2026-09-02' },
    { id: 'SD-103', name: 'Srinivas Rao', phone: '9848077889', route: 'Dawn Route B · Patamata', defaultMorningLitres: 0.5, defaultEveningLitres: 0.5, active: true, createdAt: '2026-10-11' },
    { id: 'SD-104', name: 'Padmavathi Garu', phone: '9848099001', route: 'Dawn Route B · Governorpet', defaultMorningLitres: 1, defaultEveningLitres: 0.75, active: true, createdAt: '2026-11-05' },
    { id: 'SD-105', name: 'Anjaneyulu Prasad', phone: '9848033445', route: 'Dawn Route C · Auto Nagar', defaultMorningLitres: 1.5, defaultEveningLitres: 1, active: true, createdAt: '2026-11-18' },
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
    payments: [],
    settings: {
      dairyName: 'Sambasiva Dairy',
      baseRatePerLiter: 90,
      priceTiers: DEFAULT_PRICE_TIERS,
      morningWindow: '05:30 AM – 09:00 AM',
      eveningWindow: '05:30 PM – 08:30 PM',
    },
  };
}

function buildInitialPortalDb() {
  const members = [
    { id: 'SD-101', name: 'Ramesh Naidu', phone: '9848011223', route: 'Dawn Route A · Benz Circle', milkPlan: '1 LITRE / Day', milkLitres: 1, milkRate: 90, gheePlan: '500 ML / Month', active: true, joinedAt: '2026-08-14' },
    { id: 'SD-102', name: 'Lakshmi Devi', phone: '9848044556', route: 'Dawn Route A · Mogalrajpuram', milkPlan: '2 LITRES / Day', milkLitres: 2, milkRate: 180, gheePlan: '1000 ML / Month', active: true, joinedAt: '2026-09-02' },
    { id: 'SD-103', name: 'Srinivas Rao', phone: '9848077889', route: 'Dawn Route B · Patamata', milkPlan: '500 ML / Day', milkLitres: 0.5, milkRate: 45, gheePlan: '250 ML / Month', active: true, joinedAt: '2026-10-11' },
    { id: 'SD-104', name: 'Padmavathi Garu', phone: '9848099001', route: 'Dawn Route B · Governorpet', milkPlan: '1 LITRE / Day', milkLitres: 1, milkRate: 90, gheePlan: 'None', active: true, joinedAt: '2026-11-05' },
  ];

  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const currentDay = today.getDate();
  const attendance = {};

  members.forEach((member, mIdx) => {
    attendance[member.id] = {};
    for (let day = 1; day <= currentDay; day++) {
      const key = toDateKey(new Date(year, month, day));
      const pattern = (day + mIdx * 3) % 11;
      let status = 'delivered';
      let note = 'Morning doorstep drop · 5:45 AM';
      if (pattern === 0) {
        status = 'paused';
        note = 'Customer paused morning delivery';
      } else if (pattern === 7 && day < currentDay) {
        status = 'absent';
        note = 'Gate locked · Packet returned';
      }
      const gheeDelivered = member.gheePlan !== 'None' && (day === 3 || day === 18) && status === 'delivered' ? 1 : 0;
      attendance[member.id][key] = {
        status,
        milkLitres: status === 'delivered' ? member.milkLitres : 0,
        gheePackets: gheeDelivered,
        note: gheeDelivered ? `${note} + ${member.gheePlan} packet` : note,
      };
    }
  });

  return { members, attendance };
}

function maskPhone(phone) {
  const p = String(phone || '');
  if (p.length <= 4) return '****';
  return `${'*'.repeat(Math.max(4, p.length - 4))}${p.slice(-4)}`;
}

function checkRateLimit(bucketMap, key, maxHits, windowMs) {
  const now = Date.now();
  const valid = (bucketMap.get(key) || []).filter((ts) => now - ts < windowMs);
  if (valid.length >= maxHits) {
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - valid[0])) / 1000));
    bucketMap.set(key, valid);
    return { allowed: false, remaining: 0, retryAfterSec, limit: maxHits };
  }
  valid.push(now);
  bucketMap.set(key, valid);
  return { allowed: true, remaining: Math.max(0, maxHits - valid.length), retryAfterSec: 0, limit: maxHits };
}

const DEFAULT_CUSTOMER_PASSWORD = 'viewerSD@123';

export function buildCustomerViewerEmail(name, fallbackId = 'customer') {
  const slug = String(name ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
  return `${slug || String(fallbackId || 'customer').toLowerCase()}@SDviewer`;
}

function getDefaultCustomerPin() {
  return sanitizeText(process.env.MILK_DEFAULT_CUSTOMER_PIN || '', 32) || DEFAULT_CUSTOMER_PASSWORD;
}

function computeCredFingerprint(email, pass, secret) {
  return crypto.createHmac('sha256', secret).update(`${email}:${pass}`).digest('hex');
}

function buildAuthUsersFromEnv(customers, tokenSecret) {
  const adminEmail = (process.env.MILK_ADMIN_EMAIL || 'admin@sambasivadairy.in').toLowerCase();
  const viewerEmail = (process.env.MILK_VIEWER_EMAIL || 'viewer@sambasivadairy.in').toLowerCase();
  const adminPass = process.env.MILK_ADMIN_PASSWORD;
  const viewerPass = process.env.MILK_VIEWER_PASSWORD;

  if (!adminPass || !viewerPass) {
    const err = new Error(
      'Server authentication is not configured. Set MILK_ADMIN_PASSWORD and MILK_VIEWER_PASSWORD in environment variables.'
    );
    err.status = 503;
    throw err;
  }

  const custPin = getDefaultCustomerPin();
  const defaultPinFp = computeCredFingerprint('default-cust', custPin, tokenSecret);
  const users = [
    {
      id: 'USR-ADMIN',
      role: 'admin',
      name: 'Sambasiva Farm Admin',
      username: adminEmail,
      email: adminEmail,
      accountStatus: 'active',
      lastLogin: null,
      passwordHash: hashPassword(adminPass),
      envFingerprint: computeCredFingerprint(adminEmail, adminPass, tokenSecret),
      createdAt: new Date().toISOString(),
    },
    {
      id: 'USR-VIEWER',
      role: 'viewer',
      name: 'Dairy Auditor (Viewer)',
      username: viewerEmail,
      email: viewerEmail,
      accountStatus: 'active',
      lastLogin: null,
      passwordHash: hashPassword(viewerPass),
      envFingerprint: computeCredFingerprint(viewerEmail, viewerPass, tokenSecret),
      createdAt: new Date().toISOString(),
    },
  ];

  for (const c of customers || []) {
    const generatedEmail = buildCustomerViewerEmail(c.name, c.id).toLowerCase();
    users.push({
      id: `USR-${c.id}`,
      role: 'viewer',
      name: c.name,
      customerId: c.id,
      username: generatedEmail,
      email: generatedEmail,
      customUsername: false,
      accountStatus: 'active',
      lastLogin: null,
      passwordHash: hashPassword(custPin),
      usesDefaultPin: true,
      defaultPinFingerprint: defaultPinFp,
      createdAt: new Date().toISOString(),
    });
  }

  return { users };
}

/**
 * Create the reusable HTTP handler for both Node HTTP server and Vercel Serverless Function.
 */
export function createMilkAttendanceHandler() {
  const storage = createStorageAdapter();
  const generalBuckets = new Map();
  const loginBuckets = new Map();

  async function readMilkDb(aesKey) {
    const raw = await storage.readJson('milk_db');
    if (!raw) {
      const seeded = buildInitialDb();
      await writeMilkDb(seeded, aesKey);
      return seeded;
    }
    return {
      ...raw,
      customers: (raw.customers || []).map((c) => ({
        id: sanitizeText(c.id, 30),
        name: sanitizeText(c.name, 80),
        phone: decryptField(c.phone, aesKey),
        route: sanitizeText(c.route, 120),
        defaultMorningLitres: Number(c.defaultMorningLitres ?? 1),
        defaultEveningLitres: Number(c.defaultEveningLitres ?? 0.5),
        active: c.active !== false,
        createdAt: c.createdAt || toDateKey(new Date()),
      })),
      payments: Array.isArray(raw.payments)
        ? raw.payments.map((p) => ({
            id: sanitizeText(p.id, 48),
            customerId: sanitizeText(p.customerId, 30),
            amount: Math.max(0, Number(p.amount || 0)),
            paymentDate: sanitizeText(p.paymentDate, 12),
            paymentMethod: sanitizeText(p.paymentMethod || 'Cash', 32),
            transactionReference: sanitizeText(p.transactionReference || '', 80),
            note: sanitizeText(p.note || '', 200),
            recordedBy: sanitizeText(p.recordedBy || 'Admin', 80),
            createdAt: p.createdAt || new Date().toISOString(),
          }))
        : [],
    };
  }

  async function writeMilkDb(db, aesKey) {
    const encrypted = {
      ...db,
      customers: (db.customers || []).map((c) => ({
        ...c,
        phone: encryptField(c.phone, aesKey),
      })),
      payments: Array.isArray(db.payments) ? db.payments : [],
    };
    await storage.writeJson('milk_db', encrypted);
  }

  async function readPortalDb(aesKey) {
    const raw = await storage.readJson('portal_db');
    if (!raw) {
      const seeded = buildInitialPortalDb();
      await writePortalDb(seeded, aesKey);
      return seeded;
    }
    return {
      members: (raw.members || []).map(({ pin: _drop, ...m }) => ({
        ...m,
        id: sanitizeText(m.id, 30),
        name: sanitizeText(m.name, 80),
        phone: decryptField(m.phone, aesKey),
        route: sanitizeText(m.route, 120),
      })),
      attendance: raw.attendance || {},
    };
  }

  async function writePortalDb(portalDb, aesKey) {
    const encrypted = {
      members: (portalDb.members || []).map(({ pin: _drop, ...m }) => ({
        ...m,
        phone: encryptField(m.phone, aesKey),
      })),
      attendance: portalDb.attendance || {},
    };
    await storage.writeJson('portal_db', encrypted);
  }

  async function readAuthDb(customersFallback, tokenSecret) {
    const existing = await storage.readJson('auth_db');
    if (!existing) {
      const seeded = buildAuthUsersFromEnv(customersFallback, tokenSecret);
      await storage.writeJson('auth_db', seeded);
      return seeded;
    }

    // Keep Admin / Viewer env credentials synced if rotated in environment variables
    let updated = false;
    const adminEmail = (process.env.MILK_ADMIN_EMAIL || '').toLowerCase();
    const adminPass = process.env.MILK_ADMIN_PASSWORD || '';
    if (adminEmail && adminPass) {
      const fp = computeCredFingerprint(adminEmail, adminPass, tokenSecret);
      const adminIdx = existing.users.findIndex((u) => u.id === 'USR-ADMIN');
      if (adminIdx >= 0 && existing.users[adminIdx].envFingerprint !== fp) {
        existing.users[adminIdx] = {
          ...existing.users[adminIdx],
          email: adminEmail,
          passwordHash: hashPassword(adminPass),
          envFingerprint: fp,
        };
        updated = true;
      }
    }

    const viewerEmail = (process.env.MILK_VIEWER_EMAIL || '').toLowerCase();
    const viewerPass = process.env.MILK_VIEWER_PASSWORD || '';
    if (viewerEmail && viewerPass) {
      const fp = computeCredFingerprint(viewerEmail, viewerPass, tokenSecret);
      const viewerIdx = existing.users.findIndex((u) => u.id === 'USR-VIEWER');
      if (viewerIdx >= 0 && existing.users[viewerIdx].envFingerprint !== fp) {
        existing.users[viewerIdx] = {
          ...existing.users[viewerIdx],
          email: viewerEmail,
          passwordHash: hashPassword(viewerPass),
          envFingerprint: fp,
        };
        updated = true;
      }
    }

    const defaultPin = getDefaultCustomerPin();
    const defaultPinFp = computeCredFingerprint('default-cust', defaultPin, tokenSecret);
    const userByCustId = new Map();
    for (const u of existing.users) {
      if (u.customerId) userByCustId.set(String(u.customerId).toUpperCase(), u);
    }

    for (const c of customersFallback || []) {
      const cid = String(c.id || '').toUpperCase();
      if (!cid) continue;
      const expectedEmail = buildCustomerViewerEmail(c.name, c.id).toLowerCase();
      const existingUser = userByCustId.get(cid);
      if (!existingUser) {
        const entry = {
          id: `USR-${c.id}`,
          role: 'viewer',
          name: c.name,
          customerId: c.id,
          username: expectedEmail,
          email: expectedEmail,
          customUsername: false,
          accountStatus: 'active',
          lastLogin: null,
          passwordHash: hashPassword(defaultPin),
          usesDefaultPin: true,
          defaultPinFingerprint: defaultPinFp,
          createdAt: new Date().toISOString(),
        };
        existing.users.push(entry);
        userByCustId.set(cid, entry);
        updated = true;
      } else {
        if (!existingUser.accountStatus) {
          existingUser.accountStatus = 'active';
          updated = true;
        }
        if (!existingUser.username) {
          existingUser.username = existingUser.email || expectedEmail;
          updated = true;
        }
        if (!existingUser.customUsername && (existingUser.email !== expectedEmail || existingUser.username !== expectedEmail)) {
          existingUser.email = expectedEmail;
          existingUser.username = expectedEmail;
          updated = true;
        }
        if (existingUser.name !== c.name) {
          existingUser.name = c.name;
          updated = true;
        }
        if (existingUser.usesDefaultPin !== false && existingUser.defaultPinFingerprint !== defaultPinFp) {
          existingUser.passwordHash = hashPassword(defaultPin);
          existingUser.usesDefaultPin = true;
          existingUser.defaultPinFingerprint = defaultPinFp;
          updated = true;
        }
      }
    }

    if (updated) {
      await storage.writeJson('auth_db', existing);
    }
    return existing;
  }

  function sanitizeAuthUser(u) {
    if (!u) return null;
    return {
      id: u.id,
      role: u.role,
      name: u.name,
      customerId: u.customerId || null,
      username: u.username || u.email || '',
      email: u.email || '',
      customUsername: Boolean(u.customUsername),
      accountStatus: u.accountStatus === 'blocked' ? 'blocked' : 'active',
      lastLogin: u.lastLogin || null,
      createdAt: u.createdAt || null,
      usesDefaultPin: u.usesDefaultPin !== false,
    };
  }

  function mergeCustomerDirectory(customers, portalMembers) {
    const map = new Map();
    for (const c of [...(customers || []), ...(portalMembers || [])]) {
      const key = String(c.id || '').toUpperCase();
      if (key && !map.has(key)) map.set(key, c);
    }
    return Array.from(map.values());
  }

  async function upsertCustomerAuth(authDb, customerId, name, rawPin, tokenSecret = '', opts = {}) {
    const customPin = sanitizeText(rawPin || '', 32);
    const defaultPin = getDefaultCustomerPin();
    const defaultPinFp = tokenSecret ? computeCredFingerprint('default-cust', defaultPin, tokenSecret) : '';
    const idx = authDb.users.findIndex((u) => (u.customerId || '').toUpperCase() === customerId.toUpperCase());
    const prev = idx >= 0 ? authDb.users[idx] : null;
    const generatedEmail = buildCustomerViewerEmail(name, customerId).toLowerCase();

    let nextUsername = prev?.username || generatedEmail;
    let nextEmail = prev?.email || generatedEmail;
    let customUsername = Boolean(prev?.customUsername);

    if (opts.username !== undefined) {
      const cleanedUser = sanitizeText(opts.username, 80).toLowerCase().replace(/\s+/g, '');
      if (cleanedUser) {
        nextUsername = cleanedUser;
        nextEmail = cleanedUser;
        customUsername = cleanedUser !== generatedEmail;
      } else {
        nextUsername = generatedEmail;
        nextEmail = generatedEmail;
        customUsername = false;
      }
    } else if (!customUsername) {
      nextUsername = generatedEmail;
      nextEmail = generatedEmail;
    }

    let nextPasswordHash = prev?.passwordHash;
    let usesDefaultPin = prev?.usesDefaultPin !== false;
    let pinForReturn = defaultPin;

    if (customPin.length >= 4) {
      nextPasswordHash = hashPassword(customPin);
      usesDefaultPin = false;
      pinForReturn = customPin;
    } else if (!nextPasswordHash) {
      nextPasswordHash = hashPassword(defaultPin);
      usesDefaultPin = true;
      pinForReturn = defaultPin;
    }

    const accountStatus = opts.accountStatus
      ? opts.accountStatus === 'blocked'
        ? 'blocked'
        : 'active'
      : prev?.accountStatus === 'blocked'
        ? 'blocked'
        : 'active';

    const entry = {
      id: `USR-${customerId}`,
      role: 'viewer',
      name,
      customerId,
      username: nextUsername,
      email: nextEmail,
      customUsername,
      accountStatus,
      lastLogin: prev?.lastLogin || null,
      passwordHash: nextPasswordHash,
      usesDefaultPin,
      ...(usesDefaultPin && defaultPinFp ? { defaultPinFingerprint: defaultPinFp } : {}),
      createdAt: prev?.createdAt || new Date().toISOString(),
    };
    if (idx >= 0) authDb.users[idx] = { ...prev, ...entry };
    else authDb.users.push(entry);
    await storage.writeJson('auth_db', authDb);
    return { pin: pinForReturn, account: sanitizeAuthUser(entry) };
  }

  return async function handleRequest(req, res) {
    const origin = req.headers.origin;
    if (origin && !isAllowedOrigin(origin, req)) {
      return sendJson(req, res, 403, { error: 'CORS origin not allowed.' });
    }

    const ip = getClientIp(req);
    const rateMeta = checkRateLimit(generalBuckets, ip, 120, 60 * 1000);
    if (!rateMeta.allowed) {
      return sendJson(req, res, 429, { error: 'Too many requests. Please slow down and try again.' }, rateMeta);
    }

    if (req.method === 'OPTIONS') {
      res.writeHead(204, buildSecurityHeaders(req, rateMeta));
      res.end();
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
    const routeParam = url.searchParams.get('__route');
    const pathname = routeParam
      ? routeParam.startsWith('/') ? routeParam : `/${routeParam}`
      : url.pathname.replace(/^\/api\/milk-attendance/, '') || '/';

    const isProduction = (process.env.MILK_API_MODE || process.env.NODE_ENV) !== 'development';
    const debugMode = process.env.DEBUG === 'true' && !isProduction;

    try {
      if (req.method === 'GET' && pathname === '/health') {
        return sendJson(
          req,
          res,
          200,
          { ok: true, service: 'milk-attendance-api', storageMode: storage.mode },
          rateMeta
        );
      }

      const secrets = await storage.getSecrets();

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

        const db = await readMilkDb(secrets.aesKey);
        const portalDb = await readPortalDb(secrets.aesKey);
        const allCustomers = mergeCustomerDirectory(db.customers, portalDb.members);
        const authDb = await readAuthDb(allCustomers, secrets.tokenSecret);

        if (role === 'admin') {
          const adminUser = authDb.users.find(
            (u) => u.role === 'admin' && (u.email === cleanId || (cleanId === 'admin' && u.id === 'USR-ADMIN'))
          );
          if (!adminUser || !verifyPassword(rawPin, adminUser.passwordHash)) {
            return sendJson(req, res, 401, { error: 'Invalid Administrator credentials.' }, loginLimit);
          }
          if (adminUser.accountStatus === 'blocked') {
            return sendJson(req, res, 403, { error: 'Administrator account is blocked.' }, loginLimit);
          }
          loginBuckets.delete(loginKey);
          adminUser.lastLogin = new Date().toISOString();
          await storage.writeJson('auth_db', authDb);
          const user = { role: 'admin', name: adminUser.name, email: adminUser.email };
          return sendJson(req, res, 200, { user, token: signHmacToken(user, secrets.tokenSecret, TOKEN_TTL_MS) }, rateMeta);
        }

        const auditorUser = authDb.users.find(
          (u) =>
            u.role === 'viewer' &&
            !u.customerId &&
            (u.email === cleanId || (u.username && u.username.toLowerCase() === cleanId) || (cleanId === 'viewer' && u.id === 'USR-VIEWER'))
        );
        if (auditorUser && verifyPassword(rawPin, auditorUser.passwordHash)) {
          if (auditorUser.accountStatus === 'blocked') {
            return sendJson(req, res, 403, { error: 'Viewer account is blocked.' }, loginLimit);
          }
          loginBuckets.delete(loginKey);
          auditorUser.lastLogin = new Date().toISOString();
          await storage.writeJson('auth_db', authDb);
          const user = { role: 'viewer', name: auditorUser.name, email: auditorUser.email };
          return sendJson(req, res, 200, { user, token: signHmacToken(user, secrets.tokenSecret, TOKEN_TTL_MS) }, rateMeta);
        }

        const cleanPhone = sanitizePhone(body.identifier).replace(/\s+/g, '');
        const isSdViewerEmail = cleanId.endsWith('@sdviewer');
        const sdViewerSlug = isSdViewerEmail
          ? cleanId.replace(/@sdviewer$/, '').replace(/[^a-z0-9]+/g, '')
          : '';
        const authByCustId = new Map(
          authDb.users
            .filter((u) => u.customerId)
            .map((u) => [String(u.customerId).toUpperCase(), u])
        );
        const candidateCustomers = allCustomers.filter((c) => {
          const authEntry = authByCustId.get(String(c.id).toUpperCase());
          if (c.id.toLowerCase() === cleanId) return true;
          if (cleanPhone && String(c.phone || '').replace(/\s+/g, '') === cleanPhone) return true;
          if (authEntry?.username && authEntry.username.toLowerCase() === cleanId) return true;
          if (authEntry?.email && authEntry.email.toLowerCase() === cleanId) return true;
          if (isSdViewerEmail && sdViewerSlug) {
            const custSlug = buildCustomerViewerEmail(c.name, c.id).toLowerCase().replace(/@sdviewer$/, '');
            if (custSlug === sdViewerSlug) return true;
          }
          return false;
        });

        for (const matchedCust of candidateCustomers) {
          const custAuth = authByCustId.get(String(matchedCust.id).toUpperCase());
          if (custAuth && verifyPassword(rawPin, custAuth.passwordHash)) {
            if (custAuth.accountStatus === 'blocked') {
              return sendJson(
                req,
                res,
                403,
                { error: 'Your customer account is blocked. Please contact Sambasiva Dairy admin.' },
                loginLimit
              );
            }
            loginBuckets.delete(loginKey);
            custAuth.lastLogin = new Date().toISOString();
            await storage.writeJson('auth_db', authDb);
            const loginUsername = custAuth.username || custAuth.email || buildCustomerViewerEmail(matchedCust.name, matchedCust.id);
            const user = {
              role: 'viewer',
              name: matchedCust.name,
              customerId: matchedCust.id,
              email: loginUsername,
              username: loginUsername,
            };
            return sendJson(req, res, 200, { user, token: signHmacToken(user, secrets.tokenSecret, TOKEN_TTL_MS) }, rateMeta);
          }
        }

        return sendJson(req, res, 401, { error: 'Invalid Viewer credentials.' }, loginLimit);
      }

      const authHeader = req.headers.authorization || '';
      const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const session = verifyHmacToken(bearer, secrets.tokenSecret);
      if (!session || (await storage.isTokenRevoked(session.jti))) {
        return sendJson(req, res, 401, { error: 'Authentication required.' }, rateMeta);
      }

      if (req.method === 'POST' && pathname === '/auth/logout') {
        await storage.revokeTokenJti(session.jti, session.exp || Date.now() + TOKEN_TTL_MS);
        return sendJson(req, res, 200, { ok: true }, rateMeta);
      }

      const db = await readMilkDb(secrets.aesKey);
      if (session.customerId) {
        const portalSnapshot = await readPortalDb(secrets.aesKey);
        const currentAuthDb = await readAuthDb(
          mergeCustomerDirectory(db.customers, portalSnapshot.members),
          secrets.tokenSecret
        );
        const currentAuth = currentAuthDb.users.find(
          (u) => u.customerId && u.customerId.toUpperCase() === String(session.customerId).toUpperCase()
        );
        if (currentAuth?.accountStatus === 'blocked') {
          return sendJson(
            req,
            res,
            403,
            { error: 'Your customer account has been blocked by Sambasiva Dairy admin.' },
            rateMeta
          );
        }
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
              username: session.username || session.email,
              customerId: session.customerId,
            },
          },
          rateMeta
        );
      }

      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && session.role !== 'admin') {
        return sendJson(
          req,
          res,
          403,
          { error: 'Forbidden: Viewer role has read-only permissions and cannot modify records.' },
          rateMeta
        );
      }

      if (req.method === 'GET' && pathname === '/state') {
        if (session.role === 'admin') {
          return sendJson(req, res, 200, { ...db, storageMode: storage.mode }, rateMeta);
        }
        if (session.customerId) {
          let scopedCustomers = db.customers.filter((c) => c.id === session.customerId);
          if (scopedCustomers.length === 0) {
            const pDb = await readPortalDb(secrets.aesKey);
            const fallbackMember = pDb.members.find((m) => m.id === session.customerId);
            if (fallbackMember) {
              scopedCustomers = [
                {
                  id: fallbackMember.id,
                  name: fallbackMember.name,
                  phone: fallbackMember.phone,
                  route: fallbackMember.route,
                  defaultMorningLitres: fallbackMember.milkLitres || 1,
                  defaultEveningLitres: 0,
                  active: fallbackMember.active !== false,
                  createdAt: fallbackMember.joinedAt || toDateKey(new Date()),
                },
              ];
            }
          }
          return sendJson(
            req,
            res,
            200,
            {
              customers: scopedCustomers,
              attendanceRecords: db.attendanceRecords.filter((r) => r.customerId === session.customerId),
              payments: (db.payments || []).filter((p) => p.customerId === session.customerId),
              settings: db.settings,
              storageMode: storage.mode,
            },
            rateMeta
          );
        }
        return sendJson(
          req,
          res,
          200,
          {
            customers: db.customers.map((c) => ({ ...c, phone: maskPhone(c.phone) })),
            attendanceRecords: db.attendanceRecords,
            payments: db.payments || [],
            settings: db.settings,
            storageMode: storage.mode,
          },
          rateMeta
        );
      }

      if (req.method === 'GET' && pathname === '/admin/accounts') {
        if (session.role !== 'admin') {
          return sendJson(req, res, 403, { error: 'Forbidden: Admin privileges required.' }, rateMeta);
        }
        const portalDb = await readPortalDb(secrets.aesKey);
        const allCustomers = mergeCustomerDirectory(db.customers, portalDb.members);
        const authDb = await readAuthDb(allCustomers, secrets.tokenSecret);
        const accounts = allCustomers.map((c) => {
          const authEntry = authDb.users.find(
            (u) => u.customerId && u.customerId.toUpperCase() === String(c.id).toUpperCase()
          );
          const safeAuth = sanitizeAuthUser(authEntry);
          return {
            customerId: c.id,
            customerName: c.name,
            phone: c.phone || '',
            address: c.route || '',
            customerActive: c.active !== false,
            defaultMorningLitres: Number(c.defaultMorningLitres ?? c.milkLitres ?? 1),
            defaultEveningLitres: Number(c.defaultEveningLitres ?? 0),
            userId: safeAuth?.id || `USR-${c.id}`,
            username: safeAuth?.username || buildCustomerViewerEmail(c.name, c.id).toLowerCase(),
            email: safeAuth?.email || buildCustomerViewerEmail(c.name, c.id).toLowerCase(),
            customUsername: Boolean(safeAuth?.customUsername),
            accountStatus: safeAuth?.accountStatus || 'active',
            lastLogin: safeAuth?.lastLogin || null,
            createdAt: safeAuth?.createdAt || c.createdAt || c.joinedAt || null,
            usesDefaultPin: safeAuth?.usesDefaultPin !== false,
          };
        });
        return sendJson(req, res, 200, { accounts }, rateMeta);
      }

      const accountMatch = pathname.match(/^\/admin\/accounts\/(SD-\d{1,6})$/i);
      if (accountMatch && req.method === 'PUT') {
        if (session.role !== 'admin') {
          return sendJson(req, res, 403, { error: 'Forbidden: Admin privileges required.' }, rateMeta);
        }
        const id = accountMatch[1].toUpperCase();
        const portalDb = await readPortalDb(secrets.aesKey);
        const allCustomers = mergeCustomerDirectory(db.customers, portalDb.members);
        const targetCustomer = allCustomers.find((c) => c.id.toUpperCase() === id);
        if (!targetCustomer) {
          return sendJson(req, res, 404, { error: 'Customer account not found.' }, rateMeta);
        }
        const body = await readBody(req);
        const authDb = await readAuthDb(allCustomers, secrets.tokenSecret);

        if (body.username !== undefined) {
          const candidateUsername = sanitizeText(body.username, 80).toLowerCase().replace(/\s+/g, '');
          if (candidateUsername) {
            const conflict = authDb.users.find(
              (u) =>
                (u.customerId || '').toUpperCase() !== id &&
                ((u.username && u.username.toLowerCase() === candidateUsername) ||
                  (u.email && u.email.toLowerCase() === candidateUsername))
            );
            if (conflict) {
              return sendJson(req, res, 409, { error: 'Username is already assigned to another account.' }, rateMeta);
            }
          }
        }

        const pinText = sanitizeText(body.pin || '', 32);
        if (body.pin !== undefined && pinText && pinText.length < 4) {
          return sendJson(req, res, 400, { error: 'Password must be at least 4 characters.' }, rateMeta);
        }

        const result = await upsertCustomerAuth(
          authDb,
          targetCustomer.id,
          targetCustomer.name,
          pinText.length >= 4 ? pinText : null,
          secrets.tokenSecret,
          {
            ...(body.username !== undefined ? { username: body.username } : {}),
            ...(body.accountStatus !== undefined ? { accountStatus: body.accountStatus } : {}),
          }
        );

        return sendJson(
          req,
          res,
          200,
          {
            account: {
              customerId: targetCustomer.id,
              customerName: targetCustomer.name,
              phone: targetCustomer.phone || '',
              address: targetCustomer.route || '',
              customerActive: targetCustomer.active !== false,
              ...result.account,
            },
          },
          rateMeta
        );
      }

      if (req.method === 'POST' && pathname === '/payments') {
        const body = await readBody(req);
        const customerId = sanitizeText(body.customerId, 30).toUpperCase();
        const amount = Number(body.amount);
        const paymentDate = sanitizeText(body.paymentDate || toDateKey(new Date()), 12);
        const paymentMethod = sanitizeText(body.paymentMethod || 'Cash', 32);
        const transactionReference = sanitizeText(body.transactionReference || '', 80);
        const note = sanitizeText(body.note || '', 200);

        const portalDb = await readPortalDb(secrets.aesKey);
        const allCustomers = mergeCustomerDirectory(db.customers, portalDb.members);
        const matched = allCustomers.find((c) => c.id.toUpperCase() === customerId);
        if (!matched) {
          return sendJson(req, res, 404, { error: 'Customer not found.' }, rateMeta);
        }
        if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
          return sendJson(req, res, 400, { error: 'Valid positive payment amount is required.' }, rateMeta);
        }
        if (!isValidDateKey(paymentDate)) {
          return sendJson(req, res, 400, { error: 'Valid YYYY-MM-DD paymentDate is required.' }, rateMeta);
        }

        const payment = {
          id: `PAY-${Date.now()}-${crypto.randomInt(100, 999)}`,
          customerId: matched.id,
          amount: Math.round(amount * 100) / 100,
          paymentDate,
          paymentMethod: paymentMethod || 'Cash',
          transactionReference,
          note,
          recordedBy: session.name,
          createdAt: new Date().toISOString(),
        };
        db.payments = Array.isArray(db.payments) ? db.payments : [];
        db.payments.unshift(payment);
        await writeMilkDb(db, secrets.aesKey);
        return sendJson(req, res, 201, { payment }, rateMeta);
      }

      const paymentMatch = pathname.match(/^\/payments\/([A-Za-z0-9_-]{4,48})$/);
      if (paymentMatch && req.method === 'DELETE') {
        const payId = paymentMatch[1];
        const before = (db.payments || []).length;
        db.payments = (db.payments || []).filter((p) => p.id !== payId);
        if (db.payments.length === before) {
          return sendJson(req, res, 404, { error: 'Payment record not found.' }, rateMeta);
        }
        await writeMilkDb(db, secrets.aesKey);
        return sendJson(req, res, 200, { deletedId: payId }, rateMeta);
      }

      if (req.method === 'POST' && pathname === '/customers') {
        const body = await readBody(req);
        const name = sanitizeText(body.name, 80);
        const phone = sanitizePhone(body.phone || '0000000000');
        const route = sanitizeText(body.route || 'Dawn Route A', 120);
        if (!name || name.length < 2) {
          return sendJson(req, res, 400, { error: 'Valid customer name is required.' }, rateMeta);
        }
        const maxNum = [...db.customers, ...(await readPortalDb(secrets.aesKey)).members].reduce((m, c) => {
          const n = parseInt(String(c.id).replace(/\D/g, ''), 10);
          return Number.isFinite(n) ? Math.max(m, n) : m;
        }, 100);
        const id = `SD-${maxNum + 1}`;
        const morningLitres = Math.min(100, Math.max(0, Number(body.defaultMorningLitres ?? 1) || 0));
        const eveningLitres = Math.min(100, Math.max(0, Number(body.defaultEveningLitres ?? 0.5) || 0));
        const customer = {
          id,
          name,
          phone,
          route,
          defaultMorningLitres: morningLitres,
          defaultEveningLitres: eveningLitres,
          active: body.active !== false,
          createdAt: toDateKey(new Date()),
        };
        db.customers.unshift(customer);
        await writeMilkDb(db, secrets.aesKey);

        const portalDb = await readPortalDb(secrets.aesKey);
        if (!portalDb.members.some((m) => m.id.toUpperCase() === id.toUpperCase())) {
          const dailyLitres = morningLitres > 0 ? morningLitres : 1;
          portalDb.members.unshift({
            id,
            name,
            phone,
            route,
            milkPlan: `${dailyLitres} ${dailyLitres === 1 ? 'LITRE' : 'LITRES'} / Day`,
            milkLitres: dailyLitres,
            milkRate: calculatePrice(dailyLitres, db.settings?.priceTiers || DEFAULT_PRICE_TIERS, db.settings?.baseRatePerLiter || 90),
            gheePlan: 'None',
            active: customer.active,
            joinedAt: customer.createdAt,
          });
          await writePortalDb(portalDb, secrets.aesKey);
        }

        const authDb = await readAuthDb(mergeCustomerDirectory(db.customers, portalDb.members), secrets.tokenSecret);
        const authResult = await upsertCustomerAuth(authDb, id, name, body.pin, secrets.tokenSecret, {
          ...(body.username !== undefined ? { username: body.username } : {}),
          ...(body.accountStatus !== undefined ? { accountStatus: body.accountStatus } : {}),
        });
        return sendJson(
          req,
          res,
          201,
          {
            customer,
            customerLogin: {
              customerId: id,
              username: authResult.account.username,
              email: authResult.account.email,
              accountStatus: authResult.account.accountStatus,
              pin: authResult.pin,
            },
          },
          rateMeta
        );
      }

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
          defaultMorningLitres: body.defaultMorningLitres !== undefined ? Math.min(100, Math.max(0, Number(body.defaultMorningLitres) || 0)) : db.customers[idx].defaultMorningLitres,
          defaultEveningLitres: body.defaultEveningLitres !== undefined ? Math.min(100, Math.max(0, Number(body.defaultEveningLitres) || 0)) : db.customers[idx].defaultEveningLitres,
          active: body.active !== undefined ? Boolean(body.active) : db.customers[idx].active,
        };
        await writeMilkDb(db, secrets.aesKey);

        const portalDb = await readPortalDb(secrets.aesKey);
        const pIdx = portalDb.members.findIndex((m) => m.id.toUpperCase() === id);
        if (pIdx >= 0) {
          portalDb.members[pIdx] = {
            ...portalDb.members[pIdx],
            name: db.customers[idx].name,
            phone: db.customers[idx].phone,
            route: db.customers[idx].route,
            active: db.customers[idx].active,
          };
          await writePortalDb(portalDb, secrets.aesKey);
        }

        const pinText = sanitizeText(body.pin || '', 32);
        const authDb = await readAuthDb(mergeCustomerDirectory(db.customers, portalDb.members), secrets.tokenSecret);
        let authResult = null;
        if (body.name !== undefined || pinText.length >= 4 || body.username !== undefined || body.accountStatus !== undefined) {
          authResult = await upsertCustomerAuth(
            authDb,
            id,
            db.customers[idx].name,
            pinText.length >= 4 ? pinText : null,
            secrets.tokenSecret,
            {
              ...(body.username !== undefined ? { username: body.username } : {}),
              ...(body.accountStatus !== undefined ? { accountStatus: body.accountStatus } : {}),
            }
          );
        }
        return sendJson(
          req,
          res,
          200,
          {
            customer: db.customers[idx],
            customerLogin: {
              customerId: id,
              username: authResult?.account?.username || buildCustomerViewerEmail(db.customers[idx].name, id),
              email: authResult?.account?.email || buildCustomerViewerEmail(db.customers[idx].name, id),
              accountStatus: authResult?.account?.accountStatus || 'active',
            },
          },
          rateMeta
        );
      }

      if (custMatch && req.method === 'DELETE') {
        const id = custMatch[1].toUpperCase();
        if (!db.customers.some((c) => c.id.toUpperCase() === id)) {
          return sendJson(req, res, 404, { error: 'Customer not found.' }, rateMeta);
        }
        db.customers = db.customers.filter((c) => c.id.toUpperCase() !== id);
        db.attendanceRecords = db.attendanceRecords.filter((r) => r.customerId.toUpperCase() !== id);
        db.payments = (db.payments || []).filter((p) => p.customerId.toUpperCase() !== id);
        await writeMilkDb(db, secrets.aesKey);

        const portalDb = await readPortalDb(secrets.aesKey);
        if (portalDb.members.some((m) => m.id.toUpperCase() === id) || portalDb.attendance[id]) {
          portalDb.members = portalDb.members.filter((m) => m.id.toUpperCase() !== id);
          delete portalDb.attendance[id];
          await writePortalDb(portalDb, secrets.aesKey);
        }

        const authDb = await readAuthDb(mergeCustomerDirectory(db.customers, portalDb.members), secrets.tokenSecret);
        authDb.users = authDb.users.filter((u) => (u.customerId || '').toUpperCase() !== id);
        await storage.writeJson('auth_db', authDb);
        return sendJson(req, res, 200, { deletedId: id }, rateMeta);
      }

      if (req.method === 'POST' && pathname === '/attendance') {
        const body = await readBody(req);
        const customerId = sanitizeText(body.customerId, 30);
        const date = sanitizeText(body.date, 12);
        const mealSession = sanitizeText(body.session, 16);
        if (!customerId || !isValidDateKey(date) || !['morning', 'evening'].includes(mealSession)) {
          return sendJson(req, res, 400, { error: 'Valid customerId, YYYY-MM-DD date, and session (morning|evening) are required.' }, rateMeta);
        }
        if (!db.customers.some((c) => c.id === customerId)) {
          return sendJson(req, res, 404, { error: 'Customer not found.' }, rateMeta);
        }
        const keyId = `${customerId}__${date}__${mealSession}`;
        if (db.attendanceRecords.some((r) => r.id === keyId)) {
          return sendJson(req, res, 409, { error: `Duplicate attendance rejected for ${customerId} on ${date} (${mealSession}).` }, rateMeta);
        }
        const present = Boolean(body.present);
        const litres = present ? Math.min(100, Math.max(0, Number(body.litres || 0) || 0)) : 0;
        const computedPrice = calculatePrice(litres, db.settings.priceTiers, db.settings.baseRatePerLiter);
        const price = present && body.customPriceOverride ? Math.min(100000, Math.max(0, Number(body.price ?? computedPrice) || 0)) : computedPrice;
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
        await writeMilkDb(db, secrets.aesKey);
        return sendJson(req, res, 201, { record }, rateMeta);
      }

      if (req.method === 'PUT' && pathname === '/attendance/upsert') {
        const body = await readBody(req);
        const customerId = sanitizeText(body.customerId, 30);
        const date = sanitizeText(body.date, 12);
        const mealSession = sanitizeText(body.session, 16);
        if (!customerId || !isValidDateKey(date) || !['morning', 'evening'].includes(mealSession)) {
          return sendJson(req, res, 400, { error: 'Valid customerId, YYYY-MM-DD date, and session (morning|evening) are required.' }, rateMeta);
        }
        if (!db.customers.some((c) => c.id === customerId)) {
          return sendJson(req, res, 404, { error: 'Customer not found.' }, rateMeta);
        }
        const present = Boolean(body.present);
        const litres = present ? Math.min(100, Math.max(0, Number(body.litres || 0) || 0)) : 0;
        const computedPrice = calculatePrice(litres, db.settings.priceTiers, db.settings.baseRatePerLiter);
        const price = present && body.customPriceOverride ? Math.min(100000, Math.max(0, Number(body.price ?? computedPrice) || 0)) : computedPrice;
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
        await writeMilkDb(db, secrets.aesKey);
        return sendJson(req, res, 200, { record }, rateMeta);
      }

      const clearDayMatch = pathname.match(/^\/attendance\/day\/(\d{4}-\d{2}-\d{2})$/);
      if (clearDayMatch && req.method === 'DELETE') {
        const targetDate = clearDayMatch[1];
        const sessionFilter = sanitizeText(url.searchParams.get('session') || '', 16);
        const before = db.attendanceRecords.length;
        db.attendanceRecords = db.attendanceRecords.filter((r) => {
          if (r.date !== targetDate) return true;
          if (sessionFilter && ['morning', 'evening'].includes(sessionFilter)) return r.session !== sessionFilter;
          return false;
        });
        await writeMilkDb(db, secrets.aesKey);
        return sendJson(req, res, 200, { clearedDate: targetDate, removedCount: before - db.attendanceRecords.length }, rateMeta);
      }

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
        if (body.morningWindow) db.settings.morningWindow = sanitizeText(body.morningWindow, 48);
        if (body.eveningWindow) db.settings.eveningWindow = sanitizeText(body.eveningWindow, 48);
        await writeMilkDb(db, secrets.aesKey);
        return sendJson(req, res, 200, { settings: db.settings }, rateMeta);
      }

      // === Portal Ledger Sync Endpoints (#portal: AdminPortal & CustomerPortal) ===
      const portalDb = await readPortalDb(secrets.aesKey);

      if (req.method === 'GET' && pathname === '/portal/state') {
        if (session.role === 'admin') {
          return sendJson(req, res, 200, { ...portalDb, storageMode: storage.mode }, rateMeta);
        }
        if (session.customerId) {
          let scopedMembers = portalDb.members.filter((m) => m.id === session.customerId);
          let scopedAtt = portalDb.attendance[session.customerId] || null;
          if (scopedMembers.length === 0) {
            const fallbackCust = db.customers.find((c) => c.id === session.customerId);
            if (fallbackCust) {
              const dailyL = Number(fallbackCust.defaultMorningLitres || 1);
              scopedMembers = [
                {
                  id: fallbackCust.id,
                  name: fallbackCust.name,
                  phone: fallbackCust.phone,
                  route: fallbackCust.route,
                  milkPlan: `${dailyL} ${dailyL === 1 ? 'LITRE' : 'LITRES'} / Day`,
                  milkLitres: dailyL,
                  milkRate: calculatePrice(dailyL, db.settings?.priceTiers || DEFAULT_PRICE_TIERS, db.settings?.baseRatePerLiter || 90),
                  gheePlan: 'None',
                  active: fallbackCust.active !== false,
                  joinedAt: fallbackCust.createdAt || toDateKey(new Date()),
                },
              ];
              if (!scopedAtt) {
                scopedAtt = {};
                db.attendanceRecords
                  .filter((r) => r.customerId === session.customerId)
                  .forEach((r) => {
                    const prev = scopedAtt[r.date] || { status: 'absent', milkLitres: 0, gheePackets: 0, note: '' };
                    const addL = r.present ? Number(r.litres || 0) : 0;
                    const nextL = prev.milkLitres + addL;
                    scopedAtt[r.date] = {
                      status: nextL > 0 ? 'delivered' : 'absent',
                      milkLitres: nextL,
                      gheePackets: 0,
                      note: r.note || prev.note || 'Milk collection record',
                    };
                  });
              }
            }
          }
          return sendJson(
            req,
            res,
            200,
            {
              members: scopedMembers,
              attendance: { [session.customerId]: scopedAtt || {} },
              storageMode: storage.mode,
            },
            rateMeta
          );
        }
        return sendJson(
          req,
          res,
          200,
          {
            members: portalDb.members.map((m) => ({ ...m, phone: maskPhone(m.phone) })),
            attendance: portalDb.attendance,
            storageMode: storage.mode,
          },
          rateMeta
        );
      }

      if (req.method === 'POST' && pathname === '/portal/members') {
        const body = await readBody(req);
        const name = sanitizeText(body.name, 80);
        const phone = sanitizePhone(body.phone || '');
        if (!name || name.length < 2) {
          return sendJson(req, res, 400, { error: 'Valid member name is required.' }, rateMeta);
        }
        const maxNum = [...portalDb.members, ...db.customers].reduce((m, c) => {
          const n = parseInt(String(c.id).replace(/\D/g, ''), 10);
          return Number.isFinite(n) ? Math.max(m, n) : m;
        }, 100);
        const id = sanitizeText(body.id, 30) || `SD-${maxNum + 1}`;
        const milkLitres = Math.min(100, Math.max(0, Number(body.milkLitres ?? 1) || 0));
        const member = {
          id,
          name,
          phone,
          route: sanitizeText(body.route || 'Dawn Route A', 120),
          milkPlan: sanitizeText(body.milkPlan || '1 LITRE / Day', 40),
          milkLitres,
          milkRate: Math.min(10000, Math.max(0, Number(body.milkRate ?? 90) || 0)),
          gheePlan: sanitizeText(body.gheePlan || 'None', 40),
          active: body.active !== false,
          joinedAt: sanitizeText(body.joinedAt, 20) || toDateKey(new Date()),
        };
        const todayKey = toDateKey(new Date());
        const initEntry = {
          status: 'delivered',
          milkLitres,
          gheePackets: 0,
          note: 'Joined Sambasiva Dawn Route',
        };
        portalDb.members.unshift(member);
        portalDb.attendance[id] = { ...(portalDb.attendance[id] || {}), [todayKey]: initEntry };
        await writePortalDb(portalDb, secrets.aesKey);

        if (!db.customers.some((c) => c.id.toUpperCase() === id.toUpperCase())) {
          db.customers.unshift({
            id,
            name,
            phone,
            route: member.route,
            defaultMorningLitres: milkLitres > 0 ? milkLitres : 1,
            defaultEveningLitres: 0,
            active: member.active,
            createdAt: member.joinedAt,
          });
          await writeMilkDb(db, secrets.aesKey);
        }

        const authDb = await readAuthDb(mergeCustomerDirectory(db.customers, portalDb.members), secrets.tokenSecret);
        const authResult = await upsertCustomerAuth(authDb, id, name, body.pin, secrets.tokenSecret, {
          ...(body.username !== undefined ? { username: body.username } : {}),
          ...(body.accountStatus !== undefined ? { accountStatus: body.accountStatus } : {}),
        });
        return sendJson(
          req,
          res,
          201,
          {
            member,
            dateKey: todayKey,
            attendanceEntry: initEntry,
            customerLogin: {
              customerId: id,
              username: authResult.account.username,
              email: authResult.account.email,
              accountStatus: authResult.account.accountStatus,
              pin: authResult.pin,
            },
          },
          rateMeta
        );
      }

      const portalMemberMatch = pathname.match(/^\/portal\/members\/(SD-\d{1,6})$/i);
      if (portalMemberMatch && req.method === 'PUT') {
        const id = portalMemberMatch[1].toUpperCase();
        const idx = portalDb.members.findIndex((m) => m.id.toUpperCase() === id);
        if (idx === -1) return sendJson(req, res, 404, { error: 'Member not found.' }, rateMeta);
        const body = await readBody(req);
        const prev = portalDb.members[idx];
        portalDb.members[idx] = {
          ...prev,
          name: body.name !== undefined ? sanitizeText(body.name, 80) : prev.name,
          phone: body.phone !== undefined ? sanitizePhone(body.phone) : prev.phone,
          route: body.route !== undefined ? sanitizeText(body.route, 120) : prev.route,
          milkPlan: body.milkPlan !== undefined ? sanitizeText(body.milkPlan, 40) : prev.milkPlan,
          milkLitres: body.milkLitres !== undefined ? Math.min(100, Math.max(0, Number(body.milkLitres) || 0)) : prev.milkLitres,
          milkRate: body.milkRate !== undefined ? Math.min(10000, Math.max(0, Number(body.milkRate) || 0)) : prev.milkRate,
          gheePlan: body.gheePlan !== undefined ? sanitizeText(body.gheePlan, 40) : prev.gheePlan,
          active: body.active !== undefined ? Boolean(body.active) : prev.active,
        };
        await writePortalDb(portalDb, secrets.aesKey);

        const cIdx = db.customers.findIndex((c) => c.id.toUpperCase() === id);
        if (cIdx >= 0) {
          db.customers[cIdx] = {
            ...db.customers[cIdx],
            name: portalDb.members[idx].name,
            phone: portalDb.members[idx].phone,
            route: portalDb.members[idx].route,
            active: portalDb.members[idx].active,
          };
          await writeMilkDb(db, secrets.aesKey);
        }

        const pinText = sanitizeText(body.pin || '', 32);
        let authResult = null;
        if (body.name !== undefined || pinText.length >= 4) {
          const authDb = await readAuthDb(mergeCustomerDirectory(db.customers, portalDb.members), secrets.tokenSecret);
          authResult = await upsertCustomerAuth(authDb, id, portalDb.members[idx].name, pinText.length >= 4 ? pinText : null, secrets.tokenSecret);
        }
        return sendJson(
          req,
          res,
          200,
          {
            member: portalDb.members[idx],
            customerLogin: {
              customerId: id,
              username: authResult?.account?.username || buildCustomerViewerEmail(portalDb.members[idx].name, id),
              email: authResult?.account?.email || buildCustomerViewerEmail(portalDb.members[idx].name, id),
            },
          },
          rateMeta
        );
      }

      if (portalMemberMatch && req.method === 'DELETE') {
        const id = portalMemberMatch[1].toUpperCase();
        if (!portalDb.members.some((m) => m.id.toUpperCase() === id)) {
          return sendJson(req, res, 404, { error: 'Member not found.' }, rateMeta);
        }
        portalDb.members = portalDb.members.filter((m) => m.id.toUpperCase() !== id);
        delete portalDb.attendance[id];
        await writePortalDb(portalDb, secrets.aesKey);

        if (db.customers.some((c) => c.id.toUpperCase() === id)) {
          db.customers = db.customers.filter((c) => c.id.toUpperCase() !== id);
          db.attendanceRecords = db.attendanceRecords.filter((r) => r.customerId.toUpperCase() !== id);
          db.payments = (db.payments || []).filter((p) => p.customerId.toUpperCase() !== id);
          await writeMilkDb(db, secrets.aesKey);
        }

        const authDb = await readAuthDb(mergeCustomerDirectory(db.customers, portalDb.members), secrets.tokenSecret);
        authDb.users = authDb.users.filter((u) => (u.customerId || '').toUpperCase() !== id);
        await storage.writeJson('auth_db', authDb);
        return sendJson(req, res, 200, { deletedId: id }, rateMeta);
      }

      if (req.method === 'PUT' && pathname === '/portal/attendance') {
        const body = await readBody(req);
        const memberId = sanitizeText(body.memberId, 30);
        const dateKey = sanitizeText(body.dateKey, 12);
        const rec = body.record || {};
        if (!memberId || !isValidDateKey(dateKey)) {
          return sendJson(req, res, 400, { error: 'Valid memberId and YYYY-MM-DD dateKey are required.' }, rateMeta);
        }
        const status = ['delivered', 'paused', 'absent'].includes(rec.status) ? rec.status : 'delivered';
        const cleanRec = {
          status,
          milkLitres: status === 'delivered' ? Math.min(100, Math.max(0, Number(rec.milkLitres ?? 0) || 0)) : 0,
          gheePackets: status === 'delivered' ? Math.min(50, Math.max(0, Number(rec.gheePackets ?? 0) || 0)) : 0,
          note: sanitizeText(rec.note || '', 240),
        };
        portalDb.attendance[memberId] = {
          ...(portalDb.attendance[memberId] || {}),
          [dateKey]: cleanRec,
        };
        await writePortalDb(portalDb, secrets.aesKey);
        return sendJson(req, res, 200, { memberId, dateKey, record: cleanRec }, rateMeta);
      }

      if (req.method === 'POST' && pathname === '/portal/attendance/mark-all') {
        const body = await readBody(req);
        const dateKey = sanitizeText(body.dateKey, 12);
        if (!isValidDateKey(dateKey)) {
          return sendJson(req, res, 400, { error: 'Valid YYYY-MM-DD dateKey is required.' }, rateMeta);
        }
        for (const m of portalDb.members) {
          if (!m.active) continue;
          const existing = portalDb.attendance[m.id]?.[dateKey];
          portalDb.attendance[m.id] = {
            ...(portalDb.attendance[m.id] || {}),
            [dateKey]: {
              status: 'delivered',
              milkLitres: existing?.milkLitres || m.milkLitres,
              gheePackets: existing?.gheePackets ?? existing?.gheeJars ?? 0,
              note: existing?.note || 'Morning doorstep drop · 5:45 AM',
            },
          };
        }
        await writePortalDb(portalDb, secrets.aesKey);
        return sendJson(req, res, 200, { attendance: portalDb.attendance }, rateMeta);
      }

      return sendJson(req, res, 404, { error: 'Endpoint not found.' }, rateMeta);
    } catch (err) {
      const status = err.status || 500;
      if (debugMode) {
        console.error('[API Error]', err);
      }
      const safeMsg = status < 500 ? err.message : 'Internal server error';
      return sendJson(req, res, status, { error: safeMsg }, rateMeta);
    }
  };
}
