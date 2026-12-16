import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { sanitizeSpreadsheetCell, sanitizeText } from '../../../utils/sanitize';

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(colIdx) {
  let n = colIdx + 1;
  let res = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    res = String.fromCharCode(65 + rem) + res;
    n = Math.floor((n - 1) / 26);
  }
  return res;
}

function buildWorksheetXml(rows) {
  const rowsXml = rows
    .map((cells, rIdx) => {
      const cellsXml = cells
        .map((val, cIdx) => {
          const ref = `${colLetter(cIdx)}${rIdx + 1}`;
          if (typeof val === 'number' && Number.isFinite(val)) {
            return `<c r="${ref}"><v>${val}</v></c>`;
          }
          const safe = escapeXml(sanitizeSpreadsheetCell(val));
          return `<c r="${ref}" t="inlineStr"><is><t>${safe}</t></is></c>`;
        })
        .join('');
      return `<row r="${rIdx + 1}">${cellsXml}</row>`;
    })
    .join('');

  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    `<sheetData>${rowsXml}</sheetData>` +
    '</worksheet>'
  );
}

// CRC-32 table for valid ZIP STORE archive (.xlsx)
const CRC_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tbl[i] = c >>> 0;
  }
  return tbl;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipBlob(entries) {
  const enc = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { name, content } of entries) {
    const nameBytes = enc.encode(name);
    const dataBytes = enc.encode(content);
    const crc = crc32(dataBytes);

    const localHdr = new DataView(new ArrayBuffer(30));
    localHdr.setUint32(0, 0x04034b50, true);
    localHdr.setUint16(4, 20, true);
    localHdr.setUint16(6, 0x0800, true); // UTF-8
    localHdr.setUint16(8, 0, true); // STORE
    localHdr.setUint16(10, 0, true);
    localHdr.setUint16(12, 0, true);
    localHdr.setUint32(14, crc, true);
    localHdr.setUint32(18, dataBytes.length, true);
    localHdr.setUint32(22, dataBytes.length, true);
    localHdr.setUint16(26, nameBytes.length, true);
    localHdr.setUint16(28, 0, true);

    localParts.push(new Uint8Array(localHdr.buffer), nameBytes, dataBytes);

    const centralHdr = new DataView(new ArrayBuffer(46));
    centralHdr.setUint32(0, 0x02014b50, true);
    centralHdr.setUint16(4, 20, true);
    centralHdr.setUint16(6, 20, true);
    centralHdr.setUint16(8, 0x0800, true);
    centralHdr.setUint16(10, 0, true);
    centralHdr.setUint16(12, 0, true);
    centralHdr.setUint16(14, 0, true);
    centralHdr.setUint32(16, crc, true);
    centralHdr.setUint32(20, dataBytes.length, true);
    centralHdr.setUint32(24, dataBytes.length, true);
    centralHdr.setUint16(28, nameBytes.length, true);
    centralHdr.setUint16(30, 0, true);
    centralHdr.setUint16(32, 0, true);
    centralHdr.setUint16(34, 0, true);
    centralHdr.setUint16(36, 0, true);
    centralHdr.setUint32(38, 0, true);
    centralHdr.setUint32(42, offset, true);

    centralParts.push(new Uint8Array(centralHdr.buffer), nameBytes);
    offset += 30 + nameBytes.length + dataBytes.length;
  }

  const centralLen = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new DataView(new ArrayBuffer(22));
  eocd.setUint32(0, 0x06054b50, true);
  eocd.setUint16(4, 0, true);
  eocd.setUint16(6, 0, true);
  eocd.setUint16(8, entries.length, true);
  eocd.setUint16(10, entries.length, true);
  eocd.setUint32(12, centralLen, true);
  eocd.setUint32(16, offset, true);
  eocd.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, new Uint8Array(eocd.buffer)], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function exportMonthlyReportPdf({
  monthLabel,
  customerRows,
  totals,
  dairyName = 'Sambasiva Dairy',
}) {
  const safeMonth = sanitizeText(monthLabel, 60);
  const safeDairy = sanitizeText(dairyName, 60);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  doc.setFillColor(126, 18, 24);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 78, 'F');

  doc.setTextColor(246, 241, 232);
  doc.setFontSize(20);
  doc.text(`${safeDairy} — Monthly Milk Attendance & Collection Report`, 36, 36);
  doc.setFontSize(11);
  doc.setTextColor(242, 184, 48);
  doc.text(
    `Period: ${safeMonth}   |   Total Milk: ${totals.totalLitres.toFixed(2)} L   |   Total Payable: INR ${Math.round(totals.totalAmount)}`,
    36,
    58
  );

  autoTable(doc, {
    startY: 98,
    head: [
      [
        'ID',
        'Customer Name',
        'Route',
        'Morning Days',
        'Morning (L)',
        'Evening Days',
        'Evening (L)',
        'Total Milk (L)',
        'Payable (INR)',
      ],
    ],
    body: customerRows.map((r) => [
      sanitizeText(r.customer.id, 24),
      sanitizeText(r.customer.name, 80),
      sanitizeText(r.customer.route, 100),
      String(r.morningDays),
      r.morningLitres.toFixed(2),
      String(r.eveningDays),
      r.eveningLitres.toFixed(2),
      r.totalLitres.toFixed(2),
      `INR ${Math.round(r.totalAmount)}`,
    ]),
    foot: [
      [
        'TOTAL',
        `${customerRows.length} Customers`,
        '',
        String(totals.morningDays),
        totals.morningLitres.toFixed(2),
        String(totals.eveningDays),
        totals.eveningLitres.toFixed(2),
        totals.totalLitres.toFixed(2),
        `INR ${Math.round(totals.totalAmount)}`,
      ],
    ],
    styles: { fontSize: 9.5, cellPadding: 6 },
    headStyles: { fillColor: [141, 19, 25], textColor: [250, 246, 238] },
    footStyles: { fillColor: [244, 239, 230], textColor: [28, 19, 14], fontStyle: 'bold' },
  });

  const safeSlug = safeMonth.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`sambasiva-milk-report-${safeSlug}.pdf`);
}

export function exportMonthlyReportExcel({ monthLabel, customerRows, dailyRows }) {
  const safeMonth = sanitizeText(monthLabel, 60);

  const summaryRows = [
    [
      'Customer ID',
      'Customer Name',
      'Phone',
      'Route',
      'Morning Days',
      'Morning Litres',
      'Evening Days',
      'Evening Litres',
      'Total Litres',
      'Total Payable (INR)',
    ],
    ...customerRows.map((r) => [
      r.customer.id,
      r.customer.name,
      r.customer.phone,
      r.customer.route,
      Number(r.morningDays),
      Number(r.morningLitres.toFixed(2)),
      Number(r.eveningDays),
      Number(r.eveningLitres.toFixed(2)),
      Number(r.totalLitres.toFixed(2)),
      Math.round(r.totalAmount),
    ]),
  ];

  const logRows = [
    ['Date', 'Customer ID', 'Customer Name', 'Session', 'Status', 'Litres', 'Price (INR)', 'Note'],
    ...dailyRows.map((rec) => [
      rec.date,
      rec.customerId,
      rec.customerName || rec.customerId,
      rec.session,
      rec.present ? 'Supplied' : 'No Milk',
      Number(rec.litres || 0),
      Math.round(Number(rec.price || 0)),
      rec.note || '',
    ]),
  ];

  const entries = [
    {
      name: '[Content_Types].xml',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '</Types>',
    },
    {
      name: '_rels/.rels',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        '</Relationships>',
    },
    {
      name: 'xl/workbook.xml',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        '<sheets>' +
        '<sheet name="Monthly Summary" sheetId="1" r:id="rId1"/>' +
        '<sheet name="Daily Log" sheetId="2" r:id="rId2"/>' +
        '</sheets>' +
        '</workbook>',
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>' +
        '</Relationships>',
    },
    {
      name: 'xl/worksheets/sheet1.xml',
      content: buildWorksheetXml(summaryRows),
    },
    {
      name: 'xl/worksheets/sheet2.xml',
      content: buildWorksheetXml(logRows),
    },
  ];

  const blob = buildZipBlob(entries);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeSlug = safeMonth.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  a.href = url;
  a.download = `sambasiva-milk-report-${safeSlug}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
