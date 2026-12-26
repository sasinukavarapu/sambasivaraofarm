import {
  sanitizeIdentifier,
  sanitizeNumber,
  sanitizePhone,
  sanitizeText,
} from '../../../utils/sanitize';

const SESSION_KEY = 'sambasiva_milk_module_session_v1';
const API_BASE = '/api/milk-attendance';

export function loadModuleSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.token || !parsed?.user?.role) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveModuleSession(sessionData) {
  try {
    localStorage.removeItem(SESSION_KEY);
    if (sessionData) {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
    } else {
      sessionStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function assertAdminSession(sessionData) {
  if (!sessionData || sessionData.user?.role !== 'admin' || !sessionData.token) {
    const err = new Error('Forbidden: Administrator privileges are required for this action.');
    err.status = 403;
    throw err;
  }
}

async function apiRequest(path, options = {}, token) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function loginMilkModule(role, identifier, pin) {
  const cleanRole = sanitizeText(role, 16).toLowerCase();
  const cleanId = sanitizeIdentifier(identifier, 80);
  const rawPin = String(pin ?? '').slice(0, 128);

  const data = await apiRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ role: cleanRole, identifier: cleanId, pin: rawPin }),
  });

  const sessionData = { user: data.user, token: data.token };
  saveModuleSession(sessionData);
  return sessionData;
}

export async function verifyModuleSession(sessionData) {
  if (!sessionData?.token) return null;
  try {
    const data = await apiRequest('/auth/me', { method: 'GET' }, sessionData.token);
    return data.user ? { ...sessionData, user: data.user } : null;
  } catch {
    saveModuleSession(null);
    return null;
  }
}

export async function logoutMilkModule(sessionData) {
  try {
    if (sessionData?.token) {
      await apiRequest('/auth/logout', { method: 'POST', body: '{}' }, sessionData.token);
    }
  } catch {
    // Clear local session regardless
  } finally {
    saveModuleSession(null);
  }
}

export async function fetchMilkState(sessionData) {
  if (!sessionData?.token) {
    const err = new Error('Authentication required.');
    err.status = 401;
    throw err;
  }
  return apiRequest('/state', { method: 'GET' }, sessionData.token);
}

export async function createCustomer(sessionData, payload) {
  assertAdminSession(sessionData);
  const rawPin = payload.pin ? String(payload.pin).trim().slice(0, 32) : '';
  const rawUsername = payload.username
    ? sanitizeIdentifier(payload.username, 80).toLowerCase().replace(/\s+/g, '')
    : '';
  const cleanPayload = {
    name: sanitizeText(payload.name, 80),
    phone: sanitizePhone(payload.phone || '0000000000'),
    route: sanitizeText(payload.route || 'Dawn Route A', 120),
    defaultMorningLitres: sanitizeNumber(payload.defaultMorningLitres, { min: 0, max: 100 }),
    defaultEveningLitres: sanitizeNumber(payload.defaultEveningLitres, { min: 0, max: 100 }),
    active: payload.active !== false,
    ...(rawPin.length >= 4 ? { pin: rawPin } : {}),
    ...(rawUsername ? { username: rawUsername } : {}),
  };
  const res = await apiRequest(
    '/customers',
    { method: 'POST', body: JSON.stringify(cleanPayload) },
    sessionData.token
  );
  return {
    ...res.customer,
    ...(res.customerLogin?.pin ? { _assignedPin: res.customerLogin.pin } : {}),
  };
}

export async function updateCustomer(sessionData, id, patch) {
  assertAdminSession(sessionData);
  const rawPin = patch.pin ? String(patch.pin).trim().slice(0, 32) : '';
  const cleanPatch = {
    ...(patch.name !== undefined ? { name: sanitizeText(patch.name, 80) } : {}),
    ...(patch.phone !== undefined ? { phone: sanitizePhone(patch.phone) } : {}),
    ...(patch.route !== undefined ? { route: sanitizeText(patch.route, 120) } : {}),
    ...(patch.defaultMorningLitres !== undefined
      ? {
          defaultMorningLitres: sanitizeNumber(patch.defaultMorningLitres, {
            min: 0,
            max: 100,
          }),
        }
      : {}),
    ...(patch.defaultEveningLitres !== undefined
      ? {
          defaultEveningLitres: sanitizeNumber(patch.defaultEveningLitres, {
            min: 0,
            max: 100,
          }),
        }
      : {}),
    ...(patch.active !== undefined ? { active: Boolean(patch.active) } : {}),
    ...(rawPin.length >= 4 ? { pin: rawPin } : {}),
  };
  const res = await apiRequest(
    `/customers/${encodeURIComponent(id)}`,
    { method: 'PUT', body: JSON.stringify(cleanPatch) },
    sessionData.token
  );
  return res.customer;
}

export async function deleteCustomer(sessionData, id) {
  assertAdminSession(sessionData);
  await apiRequest(
    `/customers/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
    sessionData.token
  );
  return id;
}

export async function upsertAttendanceRecord(sessionData, payload) {
  assertAdminSession(sessionData);
  const cleanPayload = {
    customerId: sanitizeText(payload.customerId, 30),
    date: sanitizeText(payload.date, 12),
    session: payload.session === 'evening' ? 'evening' : 'morning',
    present: Boolean(payload.present),
    litres: sanitizeNumber(payload.litres, { min: 0, max: 100 }),
    customPriceOverride: Boolean(payload.customPriceOverride),
    ...(payload.price !== undefined
      ? { price: sanitizeNumber(payload.price, { min: 0, max: 100000, decimals: 0 }) }
      : {}),
    note: sanitizeText(payload.note || '', 240),
  };
  const res = await apiRequest(
    '/attendance/upsert',
    { method: 'PUT', body: JSON.stringify(cleanPayload) },
    sessionData.token
  );
  return res.record;
}

export async function clearAttendanceDay(sessionData, date, sessionName = '') {
  assertAdminSession(sessionData);
  const cleanDate = sanitizeText(date, 12);
  const qs =
    sessionName && ['morning', 'evening'].includes(sessionName)
      ? `?session=${encodeURIComponent(sessionName)}`
      : '';
  return apiRequest(
    `/attendance/day/${encodeURIComponent(cleanDate)}${qs}`,
    { method: 'DELETE' },
    sessionData.token
  );
}

export async function updateModuleSettings(sessionData, settingsPatch) {
  assertAdminSession(sessionData);
  const cleanSettings = {
    ...(Array.isArray(settingsPatch.priceTiers)
      ? {
          priceTiers: settingsPatch.priceTiers.slice(0, 20).map((t) => ({
            id: sanitizeText(t.id, 24),
            label: sanitizeText(t.label, 32),
            litres: sanitizeNumber(t.litres, { min: 0.05, max: 50 }),
            price: sanitizeNumber(t.price, { min: 0, max: 100000, decimals: 0 }),
          })),
        }
      : {}),
    ...(settingsPatch.baseRatePerLiter !== undefined
      ? {
          baseRatePerLiter: sanitizeNumber(settingsPatch.baseRatePerLiter, {
            min: 1,
            max: 5000,
            decimals: 0,
          }),
        }
      : {}),
    ...(settingsPatch.morningWindow
      ? { morningWindow: sanitizeText(settingsPatch.morningWindow, 48) }
      : {}),
    ...(settingsPatch.eveningWindow
      ? { eveningWindow: sanitizeText(settingsPatch.eveningWindow, 48) }
      : {}),
  };
  const res = await apiRequest(
    '/settings',
    { method: 'PUT', body: JSON.stringify(cleanSettings) },
    sessionData.token
  );
  return res.settings;
}

export async function fetchPortalState(sessionData) {
  if (!sessionData?.token) {
    const err = new Error('Authentication required.');
    err.status = 401;
    throw err;
  }
  return apiRequest('/portal/state', { method: 'GET' }, sessionData.token);
}

export async function createPortalMember(sessionData, memberPayload, rawPin) {
  assertAdminSession(sessionData);
  const cleanPayload = {
    id: sanitizeText(memberPayload.id, 30),
    name: sanitizeText(memberPayload.name, 80),
    phone: sanitizePhone(memberPayload.phone || ''),
    route: sanitizeText(memberPayload.route || 'Dawn Route A', 120),
    milkPlan: sanitizeText(memberPayload.milkPlan || '1 LITRE / Day', 40),
    milkLitres: sanitizeNumber(memberPayload.milkLitres, { min: 0, max: 100 }),
    milkRate: sanitizeNumber(memberPayload.milkRate, { min: 0, max: 10000, decimals: 0 }),
    gheePlan: sanitizeText(memberPayload.gheePlan || 'None', 40),
    active: memberPayload.active !== false,
    joinedAt: sanitizeText(memberPayload.joinedAt || '', 20),
    ...(rawPin ? { pin: String(rawPin).slice(0, 32) } : {}),
  };
  return apiRequest(
    '/portal/members',
    { method: 'POST', body: JSON.stringify(cleanPayload) },
    sessionData.token
  );
}

export async function updatePortalMember(sessionData, memberId, patch) {
  assertAdminSession(sessionData);
  const cleanPatch = {
    ...(patch.name !== undefined ? { name: sanitizeText(patch.name, 80) } : {}),
    ...(patch.phone !== undefined ? { phone: sanitizePhone(patch.phone) } : {}),
    ...(patch.route !== undefined ? { route: sanitizeText(patch.route, 120) } : {}),
    ...(patch.milkPlan !== undefined ? { milkPlan: sanitizeText(patch.milkPlan, 40) } : {}),
    ...(patch.milkLitres !== undefined
      ? { milkLitres: sanitizeNumber(patch.milkLitres, { min: 0, max: 100 }) }
      : {}),
    ...(patch.milkRate !== undefined
      ? { milkRate: sanitizeNumber(patch.milkRate, { min: 0, max: 10000, decimals: 0 }) }
      : {}),
    ...(patch.gheePlan !== undefined ? { gheePlan: sanitizeText(patch.gheePlan, 40) } : {}),
    ...(patch.active !== undefined ? { active: Boolean(patch.active) } : {}),
    ...(patch.pin && String(patch.pin).trim().length >= 4
      ? { pin: String(patch.pin).trim().slice(0, 32) }
      : {}),
  };
  if (Object.keys(cleanPatch).length === 0) return null;
  return apiRequest(
    `/portal/members/${encodeURIComponent(memberId)}`,
    { method: 'PUT', body: JSON.stringify(cleanPatch) },
    sessionData.token
  );
}

export async function deletePortalMember(sessionData, memberId) {
  assertAdminSession(sessionData);
  return apiRequest(
    `/portal/members/${encodeURIComponent(memberId)}`,
    { method: 'DELETE' },
    sessionData.token
  );
}

export async function upsertPortalAttendance(sessionData, memberId, dateKey, record) {
  assertAdminSession(sessionData);
  const cleanRecord = {
    status: ['delivered', 'paused', 'absent'].includes(record?.status) ? record.status : 'delivered',
    milkLitres: sanitizeNumber(record?.milkLitres, { min: 0, max: 100 }),
    gheePackets: sanitizeNumber(record?.gheePackets ?? record?.gheeJars ?? 0, {
      min: 0,
      max: 50,
      decimals: 0,
    }),
    note: sanitizeText(record?.note || '', 240),
  };
  return apiRequest(
    '/portal/attendance',
    {
      method: 'PUT',
      body: JSON.stringify({
        memberId: sanitizeText(memberId, 30),
        dateKey: sanitizeText(dateKey, 12),
        record: cleanRecord,
      }),
    },
    sessionData.token
  );
}

export async function markAllPortalDelivered(sessionData, dateKey) {
  assertAdminSession(sessionData);
  return apiRequest(
    '/portal/attendance/mark-all',
    {
      method: 'POST',
      body: JSON.stringify({ dateKey: sanitizeText(dateKey, 12) }),
    },
    sessionData.token
  );
}

export async function fetchAdminAccounts(sessionData) {
  assertAdminSession(sessionData);
  return apiRequest('/admin/accounts', { method: 'GET' }, sessionData.token);
}

export async function updateAdminAccount(sessionData, customerId, patch) {
  assertAdminSession(sessionData);
  const cleanPatch = {
    ...(patch.username !== undefined
      ? { username: sanitizeIdentifier(patch.username, 80).toLowerCase().replace(/\s+/g, '') }
      : {}),
    ...(patch.pin !== undefined && String(patch.pin).trim().length > 0
      ? { pin: String(patch.pin).trim().slice(0, 32) }
      : {}),
    ...(patch.accountStatus !== undefined
      ? { accountStatus: patch.accountStatus === 'blocked' ? 'blocked' : 'active' }
      : {}),
  };
  return apiRequest(
    `/admin/accounts/${encodeURIComponent(customerId)}`,
    { method: 'PUT', body: JSON.stringify(cleanPatch) },
    sessionData.token
  );
}

export async function createPayment(sessionData, payload) {
  assertAdminSession(sessionData);
  const cleanPayload = {
    customerId: sanitizeText(payload.customerId, 30),
    amount: sanitizeNumber(payload.amount, { min: 0.01, max: 1000000, decimals: 2 }),
    paymentDate: sanitizeText(payload.paymentDate, 12),
    paymentMethod: sanitizeText(payload.paymentMethod || 'Cash', 32),
    transactionReference: sanitizeText(payload.transactionReference || '', 80),
    note: sanitizeText(payload.note || '', 200),
  };
  return apiRequest(
    '/payments',
    { method: 'POST', body: JSON.stringify(cleanPayload) },
    sessionData.token
  );
}

export async function deletePayment(sessionData, paymentId) {
  assertAdminSession(sessionData);
  return apiRequest(
    `/payments/${encodeURIComponent(paymentId)}`,
    { method: 'DELETE' },
    sessionData.token
  );
}
