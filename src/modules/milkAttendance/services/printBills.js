import { sanitizeText } from '../../../utils/sanitize';
import { formatINR } from './milkPricing';
import { assetUrl } from '../../../utils/assetUrl';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function printCustomerBills({
  customers = [],
  monthPrefix,
  monthLabel,
  records = [],
  maskPhones = false,
}) {
  const safeMonthLabel = escapeHtml(sanitizeText(monthLabel || monthPrefix, 48));
  const generatedStamp = escapeHtml(
    new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  );

  const billSections = customers
    .map((cust) => {
      const custRecs = records.filter(
        (r) => r.customerId === cust.id && r.date?.startsWith(monthPrefix) && r.present
      );
      const morningLitres = custRecs
        .filter((r) => r.session === 'morning')
        .reduce((s, r) => s + Number(r.litres || 0), 0);
      const eveningLitres = custRecs
        .filter((r) => r.session === 'evening')
        .reduce((s, r) => s + Number(r.litres || 0), 0);
      const totalLitres = morningLitres + eveningLitres;
      const totalAmount = custRecs.reduce((s, r) => s + Number(r.price || 0), 0);

      if (totalLitres <= 0 && customers.length > 1) return '';

      const safeName = escapeHtml(sanitizeText(cust.name, 80));
      const safeId = escapeHtml(sanitizeText(cust.id, 30));
      const phoneVal = maskPhones ? '******' + String(cust.phone || '').slice(-4) : cust.phone;
      const safePhone = escapeHtml(sanitizeText(phoneVal || '', 24));
      const safeRoute = escapeHtml(sanitizeText(cust.route || '', 120));

      const logoUrl =
        typeof window !== 'undefined'
          ? new URL(assetUrl('assets/sambasiva-icon.jpg'), window.location.href).href
          : '';
      return `
        <section class="bill">
          <div class="header">
            ${logoUrl ? `<img src="${escapeHtml(logoUrl)}" class="logo" alt="Sambasiva Dairy" />` : ''}
            <div class="badge">SAMBASIVA DAIRY</div>
            <h1>Sambasiva Dairy</h1>
            <p>Pure Farm Milk · Monthly Collection Bill</p>
          </div>
          <div class="month">Bill for ${safeMonthLabel}</div>
          <div class="info">
            <div><span class="label">Customer:</span> ${safeName} (${safeId})</div>
            ${safePhone ? `<div><span class="label">Mobile:</span> ${safePhone}</div>` : ''}
            ${safeRoute ? `<div><span class="label">Route:</span> ${safeRoute}</div>` : ''}
          </div>
          <table>
            <thead>
              <tr><th>Description</th><th>Quantity / Amount</th></tr>
            </thead>
            <tbody>
              <tr><td>Morning Milk Total</td><td>${morningLitres.toFixed(2)} L</td></tr>
              <tr><td>Evening Milk Total</td><td>${eveningLitres.toFixed(2)} L</td></tr>
              <tr><td><strong>Total Milk Supplied</strong></td><td><strong>${totalLitres.toFixed(2)} L</strong></td></tr>
              <tr class="total-row">
                <td><strong>Total Payable Bill</strong></td>
                <td><strong>${escapeHtml(formatINR(totalAmount))}</strong></td>
              </tr>
            </tbody>
          </table>
          <div class="footer">Generated on ${generatedStamp} — Sambasiva Dairy</div>
        </section>
      `;
    })
    .filter(Boolean)
    .join('');

  if (!billSections) return false;

  const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Bills - ${safeMonthLabel}</title>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { font-family: 'Segoe UI', Arial, sans-serif; color: #22110c; background: #fffdf7; }
      .bill { max-width: 560px; margin: 20px auto; padding: 26px; border: 1px solid #ead89b; border-radius: 16px; background: #fff; page-break-after: always; }
      .bill:last-child { page-break-after: auto; }
      .logo { display: block; width: 52px; height: 52px; object-fit: cover; object-position: top; border-radius: 999px; border: 2px solid #8d1319; margin: 0 auto 8px; }
      .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; background: #fff4c4; color: #8d1319; font-size: 10px; font-weight: 800; letter-spacing: 0.16em; margin-bottom: 6px; }
      .header { text-align: center; margin-bottom: 16px; border-bottom: 2px solid #8d1319; padding-bottom: 12px; }
      .header h1 { color: #8d1319; font-size: 24px; margin-bottom: 2px; }
      .header p { color: #5c4338; font-size: 12px; }
      .month { text-align: center; margin-bottom: 14px; font-size: 15px; font-weight: 700; color: #8d1319; }
      .info { margin-bottom: 14px; font-size: 13px; line-height: 1.75; background: #fffcf0; padding: 10px 14px; border-radius: 10px; border: 1px solid #f2e2a5; }
      .info .label { font-weight: 700; display: inline-block; width: 82px; color: #5c4338; }
      table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
      th { background: #8d1319; color: #fffdf7; padding: 9px 12px; text-align: left; }
      td { border: 1px solid #ead89b; padding: 9px 12px; }
      .total-row td { border-top: 2px solid #8d1319; background: #fff6c9; font-weight: 800; font-size: 15.5px; color: #22110c; }
      .footer { text-align: center; margin-top: 20px; font-size: 11px; color: #7c6455; }
    </style>
  </head>
  <body>${billSections}</body>
</html>`;

  const win = window.open('', '_blank', 'noopener,noreferrer');
  if (!win) return false;
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    try {
      win.print();
    } catch {
      // Ignore print cancel errors
    }
  }, 350);
  return true;
}
