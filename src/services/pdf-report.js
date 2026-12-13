import { Chart, Legend, LineController, LineElement, LinearScale, PointElement } from 'chart.js';
import { jsPDF } from 'jspdf';
import { displayDate, displayTick, displayTime, localFields, timeZone } from '../utils/datetime.js';
import { groups, measurements } from '../utils/validation.js';

Chart.register(LineController, LineElement, PointElement, LinearScale, Legend);

const margin = 14;
const table = [
  { label: ['Date'], width: 30, value: row => localFields(row.recorded_at).date },
  { label: ['Time'], width: 26, value: row => displayTime(row.recorded_at) },
  { label: ['BP', 'mmHg'], width: 24, value: row => row.systolic == null || row.diastolic == null
    ? '-' : row.systolic + '/' + row.diastolic },
  { label: ['SpO2', '%'], width: 18, value: row => row.oxygen_saturation ?? '-' },
  { label: ['Pulse', 'bpm'], width: 18, value: row => row.pulse_rate ?? '-' },
  { label: ['Temp.', '°C'], width: 20, value: row => row.temperature ?? '-' },
  { label: ['Resp. rate', '/min'], width: 22, value: row => row.respiratory_rate ?? '-' },
  { label: ['Glucose', 'mg/dL'], width: 24, value: row => row.blood_glucose ?? '-' },
];

export function createReport(rows, bounds, days, demo) {
  const document = new jsPDF({ format: 'a4', unit: 'mm', compress: true });
  const pageWidth = document.internal.pageSize.getWidth();
  const pageHeight = document.internal.pageSize.getHeight();
  const width = pageWidth - margin * 2;
  const start = Date.parse(bounds.from);
  const end = Date.parse(bounds.to) - 1;
  const period = displayDate(start) + ' to ' + displayDate(end);
  const zone = timeZone === 'Asia/Manila' ? 'Philippine time' : timeZone;
  const plottedGroups = groups.filter(group => rows.some(row => group.keys.some(key => row[key] != null)));
  document.setProperties({ title: 'Vital Signs Report', subject: period, creator: 'Vital Signs Record' });

  function heading(section, patientLine = false) {
    document.setTextColor(20, 30, 43).setFont('helvetica', 'bold').setFontSize(20);
    document.text(demo ? 'Vital Signs Report - Sample' : 'Vital Signs Report', margin, 21);
    document.setFont('helvetica', 'normal').setFontSize(10);
    document.text(period + ' | ' + zone, margin, 28);
    document.text(rows.length + (rows.length === 1 ? ' reading' : ' readings') + ' | ' + section, margin, 34);
    if (patientLine) document.text('Patient name: ___________________________________', margin, 42);
  }

  const columns = table.reduce((coordinates, column) => {
    coordinates.push((coordinates.at(-1) ?? margin) + column.width);
    return coordinates;
  }, [margin]);
  const rowHeight = 7;
  const rowsPerPage = Math.floor((pageHeight - 57 - 22) / rowHeight);
  for (let offset = 0; offset < rows.length; offset += rowsPerPage) {
    if (offset) document.addPage();
    heading('Readings (oldest first)', !offset);
    document.setFillColor(230, 237, 243).rect(margin, 47, width, 10, 'F');
    document.setFont('helvetica', 'bold').setFontSize(9);
    table.forEach((column, index) => {
      document.text(column.label, columns[index] + 1.7, 51);
    });
    document.setFont('helvetica', 'normal').setFontSize(9);
    rows.slice(offset, offset + rowsPerPage).forEach((row, index) => {
      const y = 57 + index * rowHeight;
      if (index % 2 === 0) document.setFillColor(247, 249, 251).rect(margin, y, width, rowHeight, 'F');
      table.forEach((column, columnIndex) => {
        const text = String(column.value(row));
        document.setFontSize(9);
        const textWidth = document.getTextWidth(text);
        document.setFontSize(9 * Math.min(1, (column.width - 3.4) / textWidth));
        document.text(text, columns[columnIndex] + 1.7, y + 4.7);
      });
    });
  }

  for (let offset = 0; offset < plottedGroups.length; offset += 3) {
    document.addPage();
    heading('Trends');
    plottedGroups.slice(offset, offset + 3).forEach((group, index) => {
      const y = 51 + index * 75;
      const unit = measurements[group.keys[0]].unit;
      document.setFont('helvetica', 'bold').setFontSize(13);
      document.text(group.label + ' (' + unit + ')', margin, y);
      document.addImage(chartImage(group, rows, start, end), 'PNG', margin, y + 4, width, 59);
    });
  }

  const pages = document.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    document.setPage(page).setFont('helvetica', 'normal').setFontSize(9).setTextColor(63, 76, 92);
    const label = demo ? 'Sample readings only' : 'Patient or caregiver recorded measurements';
    document.text(label + ' | Page ' + page + ' of ' + pages, margin, pageHeight - 11);
  }
  const prefix = demo ? 'Sample-Vital-Signs' : 'Vital-Signs';
  return { document, filename: prefix + '-' + days + '-days-' + localFields(end).date + '.pdf' };
}

function chartImage(group, rows, start, end) {
  const canvas = window.document.createElement('canvas');
  canvas.width = 980;
  canvas.height = 318;
  const colors = ['#234972', '#25654d'];
  const font = { size: 18 };
  const chart = new Chart(canvas, {
    type: 'line',
    data: {
      datasets: group.keys.map((key, index) => ({
        label: measurements[key].label,
        data: rows.map(row => ({ x: Date.parse(row.recorded_at), y: row[key] ?? null })),
        borderColor: colors[index], backgroundColor: colors[index], borderWidth: 3,
        borderDash: index ? [10, 6] : [], spanGaps: false,
        pointStyle: index ? 'rectRot' : 'circle', pointRadius: rows.length > 120 ? 1.5 : 3,
      })),
    },
    options: {
      responsive: false, devicePixelRatio: 1, animation: false, parsing: false,
      plugins: { legend: { display: group.keys.length > 1, labels: { font, usePointStyle: true } } },
      scales: {
        x: { type: 'linear', min: start, max: end, ticks: {
          count: 5, maxRotation: 0, align: 'inner', font, callback: displayTick,
        } },
        y: { ticks: { maxTicksLimit: 5, font } },
      },
    },
  });
  try {
    return canvas.toDataURL('image/png');
  } finally {
    chart.destroy();
  }
}
