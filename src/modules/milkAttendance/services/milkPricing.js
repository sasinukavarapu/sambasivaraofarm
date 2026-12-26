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

/**
 * Shared customer monthly billing & daily payment status calculation using saved attendance prices & payment ledger.
 */
export function computeCustomerMonthlyBilling({
  customerId,
  attendanceRecords = [],
  payments = [],
  year,
  monthIndex,
}) {
  const monthPrefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const monthStart = `${monthPrefix}-01`;
  const monthEnd = `${monthPrefix}-31`;

  const custRecords = attendanceRecords.filter((r) => r.customerId === customerId);
  const custPayments = payments.filter((p) => p.customerId === customerId);

  let previousMilkCost = 0;
  let monthMilkCost = 0;
  let monthLitres = 0;
  let monthMorningLitres = 0;
  let monthEveningLitres = 0;
  let deliveredDays = 0;

  const byDate = {};

  for (const r of custRecords) {
    if (!r.date) continue;
    if (r.date < monthStart && r.present) {
      previousMilkCost += Number(r.price || 0);
    }
    if (r.date.startsWith(monthPrefix)) {
      if (!byDate[r.date]) {
        byDate[r.date] = {
          date: r.date,
          morningLitres: 0,
          eveningLitres: 0,
          totalLitres: 0,
          amount: 0,
          delivered: false,
          morningNote: '',
          eveningNote: '',
        };
      }
      if (r.present) {
        const qty = Number(r.litres || 0);
        const amt = Number(r.price || 0);
        byDate[r.date].delivered = true;
        byDate[r.date].totalLitres += qty;
        byDate[r.date].amount += amt;
        if (r.session === 'morning') {
          byDate[r.date].morningLitres += qty;
          byDate[r.date].morningNote = r.note || '';
          monthMorningLitres += qty;
        } else {
          byDate[r.date].eveningLitres += qty;
          byDate[r.date].eveningNote = r.note || '';
          monthEveningLitres += qty;
        }
        monthLitres += qty;
        monthMilkCost += amt;
      }
    }
  }

  let previousPaid = 0;
  let monthPaid = 0;
  const monthPayments = [];
  for (const p of custPayments) {
    const pDate = p.paymentDate || '';
    const amt = Number(p.amount || 0);
    if (pDate < monthStart) {
      previousPaid += amt;
    } else if (pDate.startsWith(monthPrefix)) {
      monthPaid += amt;
      monthPayments.push(p);
    }
  }
  monthPayments.sort((a, b) => (b.paymentDate || '').localeCompare(a.paymentDate || ''));

  const previousBalance = Math.max(0, Math.round(previousMilkCost - previousPaid));
  const priorCredit = Math.max(0, Math.round(previousPaid - previousMilkCost));
  const totalPayable = Math.max(0, Math.round(previousBalance + monthMilkCost - priorCredit));
  const remainingBalance = Math.max(0, Math.round(totalPayable - monthPaid));

  // Allocate payments chronologically up through end of selected month to mark daily Paid vs Pending indicators
  const totalPaidUpToMonthEnd = custPayments
    .filter((p) => (p.paymentDate || '') <= monthEnd)
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  let remainingPaymentBudget = totalPaidUpToMonthEnd - previousMilkCost;
  if (previousMilkCost > totalPaidUpToMonthEnd) {
    remainingPaymentBudget = 0;
  }

  const days = getMonthDays(year, monthIndex);
  const dailyRows = days.map((d) => {
    const dayData = byDate[d.dateKey];
    if (!dayData || !dayData.delivered) {
      return {
        ...d,
        date: d.dateKey,
        morningLitres: 0,
        eveningLitres: 0,
        totalLitres: 0,
        amount: 0,
        delivered: false,
        paymentStatus: 'none',
      };
    }
    deliveredDays += 1;
    let paymentStatus = 'pending';
    if (dayData.amount <= 0 || remainingPaymentBudget >= dayData.amount - 0.01) {
      paymentStatus = 'paid';
      remainingPaymentBudget -= dayData.amount;
    } else {
      remainingPaymentBudget = Math.max(0, remainingPaymentBudget);
    }
    return {
      ...d,
      ...dayData,
      paymentStatus,
    };
  });

  return {
    monthPrefix,
    monthLitres,
    monthMorningLitres,
    monthEveningLitres,
    monthMilkCost: Math.round(monthMilkCost),
    previousBalance,
    totalPayable,
    monthPaid: Math.round(monthPaid),
    remainingBalance,
    deliveredDays,
    dailyRows,
    monthPayments,
  };
}
