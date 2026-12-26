import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, '..');

/**
 * Load environment variables from a local .env file when not already populated.
 */
export function loadLocalEnv(envPath = path.join(APP_ROOT, '.env'), { override = false } = {}) {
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
    if (override || !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

function resolveStorageConfig() {
  const kvUrl = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').trim();
  const kvToken = (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (kvUrl && kvToken) {
    return { mode: 'persistent-kv', kvUrl: kvUrl.replace(/\/+$/, ''), kvToken };
  }
  const isVercel = process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);
  const dbDir = isVercel ? path.join(os.tmpdir(), 'sambasiva-db') : path.resolve(__dirname, 'db');
  return { mode: isVercel ? 'ephemeral-tmp' : 'local-file', dbDir };
}

async function kvCommand(cfg, args) {
  const res = await fetch(cfg.kvUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.kvToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  });
  if (!res.ok) {
    throw new Error(`KV store request failed (${res.status})`);
  }
  const data = await res.json();
  if (data?.error) {
    throw new Error(`KV store error: ${data.error}`);
  }
  return data?.result ?? null;
}

function atomicWriteLocalJson(dbDir, filename, data) {
  const targetPath = path.resolve(dbDir, filename);
  if (!targetPath.startsWith(dbDir + path.sep)) {
    throw new Error('Unsafe DB path rejected');
  }
  fs.mkdirSync(dbDir, { recursive: true });
  const json = JSON.stringify(data, null, 2);
  const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, json, { mode: 0o600 });
  try {
    fs.renameSync(tmpPath, targetPath);
  } catch (err) {
    if (err?.code === 'EPERM' || err?.code === 'EBUSY') {
      try {
        fs.unlinkSync(tmpPath);
      } catch {}
      fs.writeFileSync(targetPath, json, { mode: 0o600 });
      return;
    }
    throw err;
  }
}

function readLocalJson(dbDir, filename) {
  const targetPath = path.resolve(dbDir, filename);
  if (!fs.existsSync(targetPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(targetPath, 'utf8'));
  } catch {
    return null;
  }
}

const KEY_FILE_MAP = {
  milk_db: 'milk_attendance.db.json',
  auth_db: 'auth_users.db.json',
  portal_db: 'portal_ledger.db.json',
  runtime_keys: '.runtime_keys.json',
  revoked_tokens: '.revoked_tokens.json',
};

/**
 * Create a unified storage + crypto adapter supporting local encrypted files and Vercel KV / Upstash Redis.
 */
export function createStorageAdapter() {
  const cfg = resolveStorageConfig();
  const memoryRevoked = new Map();

  async function readJson(logicalKey) {
    if (cfg.mode === 'persistent-kv') {
      const raw = await kvCommand(cfg, ['GET', `sambasiva:${logicalKey}`]);
      if (!raw) return null;
      try {
        return typeof raw === 'string' ? JSON.parse(raw) : raw;
      } catch {
        return null;
      }
    }
    const filename = KEY_FILE_MAP[logicalKey] || `${logicalKey}.json`;
    return readLocalJson(cfg.dbDir, filename);
  }

  async function writeJson(logicalKey, value) {
    if (cfg.mode === 'persistent-kv') {
      await kvCommand(cfg, ['SET', `sambasiva:${logicalKey}`, JSON.stringify(value)]);
      return;
    }
    const filename = KEY_FILE_MAP[logicalKey] || `${logicalKey}.json`;
    atomicWriteLocalJson(cfg.dbDir, filename, value);
  }

  let cachedSecrets = null;
  async function getSecrets() {
    if (cachedSecrets) return cachedSecrets;
    const envSecret = process.env.MILK_API_SECRET || '';
    const envDbKey = process.env.MILK_DB_ENCRYPTION_KEY || '';
    if (envSecret && envDbKey) {
      cachedSecrets = {
        tokenSecret: envSecret,
        aesKey: crypto.createHash('sha256').update(envDbKey).digest(),
      };
      return cachedSecrets;
    }
    const stored = (await readJson('runtime_keys')) || {};
    let changed = false;
    if (!envSecret && !stored.tokenSecret) {
      stored.tokenSecret = crypto.randomBytes(48).toString('hex');
      changed = true;
    }
    if (!envDbKey && !stored.dbKey) {
      stored.dbKey = crypto.randomBytes(32).toString('hex');
      changed = true;
    }
    if (changed) {
      await writeJson('runtime_keys', stored);
    }
    const tokenSecret = envSecret || stored.tokenSecret;
    const dbKeyHex = envDbKey || stored.dbKey;
    cachedSecrets = {
      tokenSecret,
      aesKey: crypto.createHash('sha256').update(dbKeyHex).digest(),
    };
    return cachedSecrets;
  }

  async function revokeTokenJti(jti, expMs) {
    if (!jti) return;
    memoryRevoked.set(jti, expMs);
    if (cfg.mode === 'persistent-kv') {
      const ttlSec = Math.max(60, Math.ceil((expMs - Date.now()) / 1000));
      await kvCommand(cfg, ['SET', `sambasiva:revoked:${jti}`, '1', 'EX', String(ttlSec)]);
    }
  }

  async function isTokenRevoked(jti) {
    if (!jti) return false;
    const now = Date.now();
    for (const [k, exp] of memoryRevoked.entries()) {
      if (exp <= now) memoryRevoked.delete(k);
    }
    if (memoryRevoked.has(jti)) return true;
    if (cfg.mode === 'persistent-kv') {
      const found = await kvCommand(cfg, ['GET', `sambasiva:revoked:${jti}`]);
      return Boolean(found);
    }
    return false;
  }

  return {
    mode: cfg.mode,
    readJson,
    writeJson,
    getSecrets,
    revokeTokenJti,
    isTokenRevoked,
  };
}

export function encryptField(plainText, aesKey) {
  const raw = String(plainText ?? '');
  if (!raw) return '';
  if (raw.startsWith('enc$')) return raw;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv);
  const enc = Buffer.concat([cipher.update(raw, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc$${iv.toString('base64url')}$${tag.toString('base64url')}$${enc.toString('base64url')}`;
}

export function decryptField(stored, aesKey) {
  const raw = String(stored ?? '');
  if (!raw.startsWith('enc$')) return raw;
  const parts = raw.split('$');
  if (parts.length !== 4) return '';
  try {
    const [, ivB64, tagB64, dataB64] = parts;
    const decipher = crypto.createDecipheriv('aes-256-gcm', aesKey, Buffer.from(ivB64, 'base64url'));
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

export function hashPassword(secret) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(secret), salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

export function verifyPassword(secret, storedHash) {
  const parts = String(storedHash || '').split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  const derived = crypto.scryptSync(String(secret), salt, 64, { N: 16384, r: 8, p: 1 });
  const storedBuf = Buffer.from(hashHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function signHmacToken(payload, tokenSecret, ttlMs) {
  const enriched = {
    ...payload,
    jti: crypto.randomUUID(),
    iat: Date.now(),
    exp: Date.now() + ttlMs,
  };
  const data = Buffer.from(JSON.stringify(enriched)).toString('base64url');
  const sig = crypto.createHmac('sha256', tokenSecret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyHmacToken(token, tokenSecret) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = crypto.createHmac('sha256', tokenSecret).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}
