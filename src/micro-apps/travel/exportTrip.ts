import type { TravelTrip } from './types';
import { formatMoney, getActiveCurrency, getCurrencySymbol } from '../../core/currency';
import { computeTripSettlements } from './store';

function escXml(v: string | number | undefined | null): string {
  const s = v === undefined || v === null ? '' : String(v);
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildWorksheet(name: string, rows: Array<Array<string | number>>): string {
  const safeName = name.slice(0, 31).replace(/[\\/?*[\]]/g, '');
  const xmlRows = rows
    .map(
      (row) =>
        `<Row>${row
          .map((cell) => {
            const isNum = typeof cell === 'number' && Number.isFinite(cell);
            return `<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${escXml(
              cell
            )}</Data></Cell>`;
          })
          .join('')}</Row>`
    )
    .join('\n');
  return `<Worksheet ss:Name="${escXml(safeName)}"><Table>${xmlRows}</Table></Worksheet>`;
}

/**
 * Exports a multi-sheet Microsoft Excel workbook (.xls SpreadsheetML)
 * that opens natively in Excel and Google Sheets with separate tabs.
 */
export function exportTripToExcel(trip: TravelTrip): void {
  const estStays = trip.stays.reduce((a, b) => a + (b.costTotal || 0), 0);
  const actStays = trip.stays.reduce((a, b) => a + (b.actualCost ?? b.costTotal ?? 0), 0);
  const estTr = trip.transports.reduce((a, b) => a + (b.cost || 0), 0);
  const actTr = trip.transports.reduce((a, b) => a + (b.actualCost ?? b.cost ?? 0), 0);
  const estStops = trip.stops.reduce((a, b) => a + (b.estimatedCost || 0), 0);
  const actStops = trip.stops.reduce((a, b) => a + (b.actualCost ?? b.estimatedCost ?? 0), 0);

  const overviewSheet = buildWorksheet('Overview', [
    ['Orbit Hub Travel Plan', trip.title],
    ['Destination', trip.destination],
    ['Dates', `${trip.startDate} to ${trip.endDate}`],
    ['Duration', `${trip.numDays} Days / ${Math.max(0, trip.numDays - 1)} Nights`],
    ['Travelers', trip.travelers],
    ['Target Budget (INR)', trip.budgetTarget],
    ['Total Estimated (INR)', estStays + estTr + estStops],
    ['Total Actual (INR)', actStays + actTr + actStops],
    ['Per Person Actual (INR)', Math.round((actStays + actTr + actStops) / Math.max(1, trip.travelers))],
  ]);

  const itineraryRows: Array<Array<string | number>> = [
    [
      'Day',
      'From',
      'To (Place)',
      'When to Visit',
      'Category',
      'Dist (km)',
      'Drive (min)',
      'Est. Cost (INR)',
      'Actual Cost (INR)',
      'Visited',
      'Notes',
    ],
    ...trip.stops
      .slice()
      .sort((a, b) => a.dayNumber - b.dayNumber)
      .map((s) => [
        `Day ${s.dayNumber}`,
        s.fromPlace || '',
        s.placeName,
        s.visitTime || '',
        s.category,
        s.distanceFromPrevKm || 0,
        s.travelMinsFromPrev || 0,
        s.estimatedCost || 0,
        s.actualCost ?? 0,
        s.visited ? 'Yes' : 'No',
        s.notes || '',
      ]),
  ];

  const staysRows: Array<Array<string | number>> = [
    ['Stay / Hotel', 'Address', 'Check-In', 'Check-Out', 'Est. Cost (INR)', 'Actual Cost (INR)', 'Booked', 'Ref'],
    ...trip.stays.map((st) => [
      st.name,
      st.address || '',
      st.checkIn,
      st.checkOut,
      st.costTotal || 0,
      st.actualCost ?? 0,
      st.booked ? 'Yes' : 'Pending',
      st.bookingRef || '',
    ]),
  ];

  const transportRows: Array<Array<string | number>> = [
    ['Mode', 'Title', 'From', 'To', 'Date & Time', 'Est. Cost (INR)', 'Actual Cost (INR)', 'Ref'],
    ...trip.transports.map((tr) => [
      tr.mode.toUpperCase(),
      tr.title,
      tr.fromPlace,
      tr.toPlace,
      tr.dateTime || '',
      tr.cost || 0,
      tr.actualCost ?? 0,
      tr.bookingRef || '',
    ]),
  ];

  const budgetRows: Array<Array<string | number>> = [
    ['Category', 'Estimated (INR)', 'Actual (INR)', 'Variance (Est - Actual)'],
    ['Stays & Hotels', estStays, actStays, estStays - actStays],
    ['Transport & Transit', estTr, actTr, estTr - actTr],
    ['Activities & Food Stops', estStops, actStops, estStops - actStops],
    [
      'TOTAL',
      estStays + estTr + estStops,
      actStays + actTr + actStops,
      estStays + estTr + estStops - (actStays + actTr + actStops),
    ],
  ];

  const members = trip.splitMembers || ['Me'];
  const { settlements } = computeTripSettlements(members, trip.splitExpenses || []);
  const splitRows: Array<Array<string | number>> = [
    ['Expense', 'Paid By', 'Date', 'Amount (INR)', 'Notes'],
    ...(trip.splitExpenses || []).map((e) => [e.title, e.paidBy, e.date, e.amount, e.notes || '']),
    ['', '', '', '', ''],
    ['Settlements (Who Pays Whom)', 'From', 'To', 'Amount (INR)', ''],
    ...settlements.map((s) => ['Pay', s.from, s.to, s.amount, '']),
  ];

  const workbookXml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  ${overviewSheet}
  ${buildWorksheet('Itinerary', itineraryRows)}
  ${buildWorksheet('Stays', staysRows)}
  ${buildWorksheet('Transport', transportRows)}
  ${buildWorksheet('Budget vs Actuals', budgetRows)}
  ${buildWorksheet('Trip Splits', splitRows)}
</Workbook>`;

  const blob = new Blob([workbookXml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${trip.title.replace(/[^a-z0-9_-]+/gi, '_')}_Travel_Plan.xls`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Generates a real PDF file via Electron's native printToPDF Save Dialog,
 * or prints via a hidden iframe in browser/PWA mode (never opens about:blank).
 */
export async function exportTripToPDF(
  trip: TravelTrip
): Promise<{ ok: boolean; canceled?: boolean; filePath?: string; error?: string }> {
  const estStays = trip.stays.reduce((a, b) => a + (b.costTotal || 0), 0);
  const actStays = trip.stays.reduce((a, b) => a + (b.actualCost ?? b.costTotal ?? 0), 0);
  const estTr = trip.transports.reduce((a, b) => a + (b.cost || 0), 0);
  const actTr = trip.transports.reduce((a, b) => a + (b.actualCost ?? b.cost ?? 0), 0);
  const estStops = trip.stops.reduce((a, b) => a + (b.estimatedCost || 0), 0);
  const actStops = trip.stops.reduce((a, b) => a + (b.actualCost ?? b.estimatedCost ?? 0), 0);
  const totalEst = estStays + estTr + estStops;
  const totalAct = actStays + actTr + actStops;

  const members = trip.splitMembers || ['Me'];
  const { settlements } = computeTripSettlements(members, trip.splitExpenses || []);

  const daysHtml = Array.from({ length: trip.numDays }, (_, i) => i + 1)
    .map((dayNum) => {
      const stops = trip.stops.filter((s) => s.dayNumber === dayNum);
      if (stops.length === 0) return '';
      const sym = getCurrencySymbol(getActiveCurrency());
      const fm = (n: number) => formatMoney(n, getActiveCurrency(), { decimals: 0 });
      return `
        <h3>Day ${dayNum}</h3>
        <table>
          <thead>
            <tr><th>#</th><th>From → To</th><th>When</th><th>Dist / Drive</th><th>Est. ${sym}</th><th>Actual ${sym}</th><th>Notes</th></tr>
          </thead>
          <tbody>
            ${stops
              .map(
                (s, idx) => `
              <tr>
                <td>${idx + 1}</td>
                <td>${s.fromPlace ? `${escXml(s.fromPlace)} → ` : ''}<strong>${escXml(s.placeName)}</strong></td>
                <td>${escXml(s.visitTime || '-')}</td>
                <td>${s.distanceFromPrevKm ? `${s.distanceFromPrevKm} km` : '-'} ${
                  s.travelMinsFromPrev ? `/ ${s.travelMinsFromPrev}m` : ''
                }</td>
                <td>${fm(s.estimatedCost || 0)}</td>
                <td>${fm(s.actualCost ?? 0)}</td>
                <td>${escXml(s.notes || '')}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>`;
    })
    .join('');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escXml(trip.title)} — Travel Plan</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #0F172A; margin: 28px; font-size: 12px; }
    h1 { margin: 0 0 4px; font-size: 22px; }
    h2 { margin: 20px 0 8px; font-size: 15px; border-bottom: 2px solid #E2E8F0; padding-bottom: 4px; }
    h3 { margin: 14px 0 6px; font-size: 13px; color: #0E7490; }
    .meta { color: #475569; margin-bottom: 16px; }
    .kpis { display: flex; gap: 12px; margin-bottom: 16px; }
    .kpi { flex: 1; border: 1px solid #CBD5E1; border-radius: 8px; padding: 10px; }
    .kpi .lbl { font-size: 10px; text-transform: uppercase; color: #64748B; }
    .kpi .val { font-size: 16px; font-weight: 700; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
    th, td { border: 1px solid #CBD5E1; padding: 6px 8px; text-align: left; }
    th { background: #F1F5F9; font-size: 11px; }
    @media print { body { margin: 14px; } }
  </style>
</head>
<body>
  <h1>${escXml(trip.title)} (${escXml(trip.destination)})</h1>
  <div class="meta">
    ${escXml(trip.startDate)} → ${escXml(trip.endDate)} · ${trip.numDays} Days / ${Math.max(
    0,
    trip.numDays - 1
  )} Nights · ${trip.travelers} Travelers
  </div>
  <div class="kpis">
    <div class="kpi"><div class="lbl">Target Budget</div><div class="val">${formatMoney(trip.budgetTarget, getActiveCurrency(), { decimals: 0 })}</div></div>
    <div class="kpi"><div class="lbl">Estimated Total</div><div class="val">${formatMoney(totalEst, getActiveCurrency(), { decimals: 0 })}</div></div>
    <div class="kpi"><div class="lbl">Actual Spent</div><div class="val">${formatMoney(totalAct, getActiveCurrency(), { decimals: 0 })}</div></div>
    <div class="kpi"><div class="lbl">Per Person (Actual)</div><div class="val">${formatMoney(Math.round(
      totalAct / Math.max(1, trip.travelers)
    ), getActiveCurrency(), { decimals: 0 })}</div></div>
  </div>

  <h2>Day-by-Day Itinerary & Route</h2>
  ${daysHtml || '<p>No stops added yet.</p>'}

  <h2>Stays & Hotels</h2>
  ${
    trip.stays.length === 0
      ? '<p>No stays added.</p>'
      : `<table><thead><tr><th>Property</th><th>Dates</th><th>Est. ${getCurrencySymbol(getActiveCurrency())}</th><th>Actual ${getCurrencySymbol(getActiveCurrency())}</th><th>Ref</th></tr></thead><tbody>
          ${trip.stays
            .map(
              (st) =>
                `<tr><td><strong>${escXml(st.name)}</strong><br/>${escXml(
                  st.address || ''
                )}</td><td>${escXml(st.checkIn)} → ${escXml(
                  st.checkOut
                )}</td><td>${formatMoney(st.costTotal, getActiveCurrency(), { decimals: 0 })}</td><td>${formatMoney(
                  st.actualCost ?? 0, getActiveCurrency(), { decimals: 0 }
                )}</td><td>${escXml(st.bookingRef || '-')}</td></tr>`
            )
            .join('')}
        </tbody></table>`
  }

  <h2>Transport & Transit</h2>
  ${
    trip.transports.length === 0
      ? '<p>No transport added.</p>'
      : `<table><thead><tr><th>Mode</th><th>Carrier</th><th>Route</th><th>Date/Time</th><th>Est. ${getCurrencySymbol(getActiveCurrency())}</th><th>Actual ${getCurrencySymbol(getActiveCurrency())}</th></tr></thead><tbody>
          ${trip.transports
            .map(
              (tr) =>
                `<tr><td>${escXml(tr.mode.toUpperCase())}</td><td>${escXml(
                  tr.title
                )}</td><td>${escXml(tr.fromPlace)} → ${escXml(tr.toPlace)}</td><td>${escXml(
                  tr.dateTime || '-'
                )}</td><td>${formatMoney(tr.cost, getActiveCurrency(), { decimals: 0 })}</td><td>${formatMoney(
                  tr.actualCost ?? 0, getActiveCurrency(), { decimals: 0 }
                )}</td></tr>`
            )
            .join('')}
        </tbody></table>`
  }

  ${
    settlements.length > 0
      ? `<h2>Trip Split Settlements</h2>
         <ul>${settlements
           .map(
             (s) =>
               `<li><strong>${escXml(s.from)}</strong> pays <strong>${escXml(
                 s.to
               )}</strong>: ${formatMoney(s.amount, getActiveCurrency(), { decimals: 0 })}</li>`
           )
           .join('')}</ul>`
      : ''
  }
</body>
</html>`;

  const fileName = `${trip.title.replace(/[^a-z0-9_-]+/gi, '_')}_Travel_Plan.pdf`;
  if (window.orbitDesktop?.exportHtmlToPdf) {
    return window.orbitDesktop.exportHtmlToPdf(html, fileName);
  }

  // Browser / PWA fallback: hidden iframe print (never opens about:blank)
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => iframe.remove(), 1500);
    }, 250);
  } else {
    iframe.remove();
  }
  return { ok: true };
}
