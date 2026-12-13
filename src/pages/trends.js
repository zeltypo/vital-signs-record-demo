import { Chart, LineController, LineElement, PointElement, LinearScale, Legend, Tooltip } from 'chart.js';
import { button, el, failure, notice } from '../components/dom.js';
import { reportDownload } from '../components/report-download.js';
import { displayDate, displayTick, displayTime, localFields, recentBounds } from '../utils/datetime.js';
import { groups, measurements } from '../utils/validation.js';

Chart.register(LineController, LineElement, PointElement, LinearScale, Legend, Tooltip);
const colors = ['#1d4ed8', '#0f766e'];
const textPageSize = 15;

export function trendsPage(store) {
  const metric = el('select', { id: 'trend-metric', class: 'form-select', onchange: showCurrent },
    groups.map((group, index) => el('option', { value: index }, group.label)));
  const range = el('select', { id: 'trend-range', class: 'form-select', onchange: load },
    el('option', { value: '7' }, 'Last 7 Days'),
    el('option', { value: '30' }, 'Last 30 Days'),
    el('option', { value: 'all' }, 'All Records'));
  const results = el('div');
  const node = el('section', {},
    el('div', { class: 'page-heading-actions' },
      el('h1', { tabindex: '-1' }, 'Trends'), reportDownload(store)),
    el('section', { class: 'panel trends-panel', 'aria-label': 'Measurement trends' },
      el('div', { class: 'filters' },
        el('div', { class: 'field' }, el('label', { for: metric.id }, 'Measurement'), metric),
        el('div', { class: 'field' }, el('label', { for: range.id }, 'Date Range'), range)),
      results));

  let rows;
  let chart;
  let request = 0;

  async function load() {
    const id = ++request;
    const bounds = range.value === 'all' ? {} : recentBounds(Number(range.value));
    chart?.destroy();
    chart = null;
    rows = null;
    results.replaceChildren(notice('Loading trends…'));
    try {
      const records = await store.trend(bounds);
      if (request !== id || !node.isConnected) return;
      rows = records;
      showCurrent();
    } catch (error) {
      if (request === id && node.isConnected) results.replaceChildren(
        notice(failure(error, 'Could not load trends.'), 'danger'), button('Retry', load));
    }
  }

  function showCurrent() {
    if (!rows) return;
    chart?.destroy();
    chart = null;
    const group = groups[Number(metric.value)];
    const unit = measurements[group.keys[0]].unit;
    const readings = rows.filter(row => group.keys.some(key => row[key] != null));
    if (!readings.length) {
      results.replaceChildren(notice('No ' + group.label.toLowerCase() + ' readings in this date range.'));
      return;
    }
    const sameDay = localFields(rows[0].recorded_at).date === localFields(rows.at(-1).recorded_at).date;
    const tickLabel = sameDay ? displayTime : displayTick;

    const canvas = el('canvas', { role: 'img', 'aria-label': group.label + ' in ' + unit + '. The readings are listed below.' });
    const legend = el('ul', { class: 'chart-legend', 'aria-label': 'Chart legend' }, group.keys.map((key, index) =>
      el('li', {}, el('span', { class: 'legend-swatch line-' + index, 'aria-hidden': 'true' }),
        group.keys.length === 1 ? group.label : measurements[key].label)));
    const table = el('details', { class: 'trend-readings' }, el('summary', {}, 'View Chart Readings'));
    results.replaceChildren(legend, el('div', { class: 'chart-frame' }, canvas), table);
    addTextReadings(table, readings, group, unit);
    const font = () => fontSize();
    chart = new Chart(canvas, {
      type: 'line',
      data: {
        datasets: group.keys.map((key, index) => ({
          label: group.keys.length === 1 ? group.label : measurements[key].label,
          data: rows.map(row => ({ x: Date.parse(row.recorded_at), y: row[key] })),
          borderColor: colors[index], backgroundColor: colors[index],
          borderDash: index ? [6, 4] : [],
          spanGaps: false, pointRadius: 3, pointHoverRadius: 6, pointHitRadius: 14,
        })),
      },
      options: {
        animation: false, maintainAspectRatio: false, parsing: false,
        interaction: { mode: 'nearest', axis: 'x', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            titleFont: font, bodyFont: font,
            callbacks: {
              title: items => displayDate(items[0].parsed.x) + ' · ' + displayTime(items[0].parsed.x),
              label: item => item.dataset.label + ' · ' + item.parsed.y + ' ' + unit,
            },
          },
        },
        scales: {
          x: { type: 'linear', bounds: 'data', ticks: {
            autoSkip: true, autoSkipPadding: 18, align: 'inner', maxRotation: 0, font,
            count: ({ chart }) => chart.width < 440 ? 2 : 4,
            callback(value, index, ticks) {
              const label = tickLabel(value);
              return index > 0 && tickLabel(ticks[index - 1].value) === label ? null : label;
            },
          } },
          y: { title: { text: unit, display: true, font }, ticks: { font } },
        },
      },
    });
  }

  return {
    node, start: load, resizeText: () => chart?.update('none'),
    dispose: () => { request++; chart?.destroy(); },
  };
}

function fontSize() {
  const root = parseFloat(getComputedStyle(document.documentElement).fontSize);
  return { size: Math.max(12, Math.round(root * 0.8)) };
}

function addTextReadings(details, rows, group, unit) {
  const content = el('div');
  details.append(content);
  let page = 0;
  const pages = Math.ceil(rows.length / textPageSize);

  function render(focus = false) {
    const list = el('ul', { class: 'trend-text-list' },
      rows.slice(page * textPageSize, (page + 1) * textPageSize).map(row => el('li', {},
        el('strong', {}, displayDate(row.recorded_at) + ' · ' + displayTime(row.recorded_at)),
        el('span', {}, group.keys.map(key =>
          (group.keys.length > 1 ? measurements[key].label + ' ' : '') + row[key] + ' ' + unit).join(' / ')))));
    content.replaceChildren(list);
    if (pages > 1) {
      const status = el('span', { role: 'status', tabindex: '-1' }, 'Page ' + (page + 1) + ' of ' + pages);
      content.append(el('nav', { class: 'pagination-controls', 'aria-label': 'Chart reading pages' },
        button('Previous', () => { page--; render(true); }, undefined, { disabled: !page }), status,
        button('Next', () => { page++; render(true); }, undefined, { disabled: page + 1 >= pages })));
      if (focus) status.focus();
    }
  }
  render();
}
