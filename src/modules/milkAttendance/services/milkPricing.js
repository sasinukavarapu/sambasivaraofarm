export const DEFAULT_PRICE_TIERS = [
  { id: '250ml', label: '250 ml', litres: 0.25, price: 23 },
  { id: '500ml', label: '500 ml', litres: 0.5, price: 45 },
  { id: '750ml', label: '750 ml', litres: 0.75, price: 68 },
  { id: '1l', label: '1 Liter', litres: 1, price: 90 },
  { id: '1_25l', label: '1.25 Liter', litres: 1.25, price: 113 },
  { id: '1_5l', label: '1.5 Liter', litres: 1.5, price: 135 },
  { id: '2l', label: '2 Liters', litres: 2, price: 180 },
];

export function toDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calculateMilkPrice(
  litres,
  priceTiers = DEFAULT_PRICE_TIERS,
  baseRatePerLiter = 90
) {
  const qty = Number(litres);
  if (!Number.isFinite(qty) || qty <= 0) return 0;
  const matched = priceTiers.find((t) => Math.abs(Number(t.litres) - qty) < 0.001);
  if (matched) return Number(matched.price);
  return Math.round(qty * Number(baseRatePerLiter || 90));
}

export function formatLitres(val) {
  const n = Number(val || 0);
  return `${Number.isInteger(n) ? n : n.toFixed(2).replace(/\.?0+$/, '')} L`;
}

export function formatINR(val) {
  return `₹${Math.round(Number(val || 0)).toLocaleString('en-IN')}`;
}

export function getMonthDays(year, monthIndex) {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const list = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(year, monthIndex, d);
    list.push({
      day: d,
      dateKey: toDateKey(dt),
      weekday: dt.getDay(),
      shortLabel: dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
    });
  }
  return list;
}
