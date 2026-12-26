import { buildCustomerViewerEmail, sanitizePhone, sanitizeText } from '../utils/sanitize';
import { loginMilkModule } from '../modules/milkAttendance/services/milkAttendanceApi';

const STORAGE_KEY = 'sambasiva_dairy_attendance_v2';
const SESSION_KEY = 'sambasiva_dairy_session_v1';

export const MILK_PLAN_OPTIONS = [
  { label: '500 ML / Day', litres: 0.5, ratePerDay: 45 },
  { label: '750 ML / Day', litres: 0.75, ratePerDay: 68 },
  { label: '1 LITRE / Day', litres: 1, ratePerDay: 90 },
  { label: '1.25 LITRES / Day', litres: 1.25, ratePerDay: 113 },
  { label: '1.5 LITRES / Day', litres: 1.5, ratePerDay: 135 },
  { label: '2 LITRES / Day', litres: 2, ratePerDay: 180 },
  { label: 'No Milk Plan', litres: 0, ratePerDay: 0 },
];

export const GHEE_PLAN_OPTIONS = [
  { label: 'None', price: 0 },
  { label: '250 ML / Month', price: 250 },
  { label: '500 ML / Month', price: 500 },
  { label: '750 ML / Month', price: 750 },
  { label: '1000 ML / Month', price: 1000 },
];

export function toDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMonthDays(year, monthIndex) {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const list = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const dt = new Date(year, monthIndex, day);
    list.push({
      day,
      dateKey: toDateKey(dt),
      weekday: dt.getDay(),
    });
  }
  return list;
}

function fallbackHash32(str) {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ ch, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function hashMemberPin(pin, existingSalt) {
  let saltB64 = existingSalt;
  if (!saltB64) {
    const bytes = new Uint8Array(12);
    if (globalThis.crypto?.getRandomValues) {
      globalThis.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    saltB64 = btoa(String.fromCharCode(...bytes));
  }
  const payload = `${saltB64}:${String(pin)}`;
  if (globalThis.crypto?.subtle) {
    const data = new TextEncoder().encode(payload);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
    const hashHex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `sha256$${saltB64}$${hashHex}`;
  }
  return `fnv64$${saltB64}$${fallbackHash32(payload)}`;
}

export async function verifyMemberPin(pin, pinHash) {
  const parts = String(pinHash || '').split('$');
  if (parts.length !== 3 || !['sha256', 'fnv64'].includes(parts[0])) return false;
  const computed = await hashMemberPin(pin, parts[1]);
  return computed === pinHash;
}

function buildSeedAttendance(members) {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const currentDay = today.getDate();
  const records = {};

  members.forEach((member, mIdx) => {
    records[member.id] = {};
    for (let day = 1; day <= currentDay; day++) {
      const dt = new Date(year, month, day);
      const key = toDateKey(dt);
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

      const gheeDelivered =
        member.gheePlan !== 'None' && (day === 3 || day === 18) && status === 'delivered'
          ? 1
          : 0;

      records[member.id][key] = {
        status,
        milkLitres: status === 'delivered' ? member.milkLitres : 0,
        gheePackets: gheeDelivered,
        note: gheeDelivered ? `${note} + ${member.gheePlan} packet` : note,
      };
    }
  });

  return records;
}

const INITIAL_MEMBERS = [
  {
    id: 'SD-101',
    name: 'Ramesh Naidu',
    phone: '9848011223',
    route: 'Dawn Route A · Benz Circle',
    milkPlan: '1 LITRE / Day',
    milkLitres: 1,
    milkRate: 90,
    gheePlan: '500 ML / Month',
    active: true,
    joinedAt: '2026-08-14',
  },
  {
    id: 'SD-102',
    name: 'Lakshmi Devi',
    phone: '9848044556',
    route: 'Dawn Route A · Mogalrajpuram',
    milkPlan: '2 LITRES / Day',
    milkLitres: 2,
    milkRate: 180,
    gheePlan: '1000 ML / Month',
    active: true,
    joinedAt: '2026-09-02',
  },
  {
    id: 'SD-103',
    name: 'Srinivas Rao',
    phone: '9848077889',
    route: 'Dawn Route B · Patamata',
    milkPlan: '500 ML / Day',
    milkLitres: 0.5,
    milkRate: 45,
    gheePlan: '250 ML / Month',
    active: true,
    joinedAt: '2026-10-11',
  },
  {
    id: 'SD-104',
    name: 'Padmavathi Garu',
    phone: '9848099001',
    route: 'Dawn Route B · Governorpet',
    milkPlan: '1 LITRE / Day',
    milkLitres: 1,
    milkRate: 90,
    gheePlan: 'None',
    active: true,
    joinedAt: '2026-11-05',
  },
];

function stripPlaintextPins(data) {
  return {
    ...data,
    members: (data.members || []).map(({ pin: _drop, ...m }) => ({
      ...m,
      name: sanitizeText(m.name, 80),
      phone: sanitizePhone(m.phone),
      route: sanitizeText(m.route, 120),
    })),
  };
}

export function loadPortalData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.members) && parsed?.attendance) {
        return stripPlaintextPins(parsed);
      }
    }
  } catch {
    // Fallback to initial seed data
  }

  const seeded = {
    members: INITIAL_MEMBERS,
    attendance: buildSeedAttendance(INITIAL_MEMBERS),
  };
  savePortalData(seeded);
  return seeded;
}

export function savePortalData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stripPlaintextPins(data)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSession(session) {
  try {
    localStorage.removeItem(SESSION_KEY);
    if (session) {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } else {
      sessionStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function generateNextMemberId(members) {
  const maxNum = members.reduce((max, m) => {
    const num = parseInt(String(m.id).replace(/\D/g, ''), 10);
    return Number.isFinite(num) ? Math.max(max, num) : max;
  }, 100);
  return `SD-${maxNum + 1}`;
}

export async function authenticateUser(role, identifier, pin, members) {
  const cleanId = sanitizeText(identifier, 80).toLowerCase();
  const rawPin = String(pin ?? '').trim();

  if (role === 'admin') {
    const res = await loginMilkModule('admin', cleanId, rawPin);
    return {
      role: 'admin',
      name: res.user.name,
      email: res.user.email,
      token: res.token,
    };
  }

  // Verify against backend scrypt auth store first so per-customer server PINs always take precedence
  try {
    const res = await loginMilkModule('viewer', cleanId, rawPin);
    if (!res?.user?.customerId) {
      throw new Error('Please sign in with your own Customer ID or Mobile Number.');
    }
    return {
      role: 'customer',
      memberId: res.user.customerId,
      name: res.user.name,
      token: res.token,
    };
  } catch (err) {
    // Only fall back to offline hashed member login when backend API is unreachable
    if (err?.status) {
      throw err;
    }
  }

  const isSdViewerEmail = cleanId.endsWith('@sdviewer');
  const sdViewerSlug = isSdViewerEmail
    ? cleanId.replace(/@sdviewer$/, '').replace(/[^a-z0-9]+/g, '')
    : '';
  const matched = members.find(
    (m) =>
      m.phone.replace(/\s+/g, '') === sanitizePhone(identifier).replace(/\s+/g, '') ||
      m.id.toLowerCase() === cleanId ||
      (isSdViewerEmail &&
        sdViewerSlug &&
        buildCustomerViewerEmail(m.name, m.id).toLowerCase().replace(/@sdviewer$/, '') === sdViewerSlug)
  );
  if (matched?.pinHash && (await verifyMemberPin(rawPin, matched.pinHash))) {
    return {
      role: 'customer',
      memberId: matched.id,
      name: matched.name,
    };
  }
  throw new Error('Invalid Member ID / Phone or PIN.');
}
