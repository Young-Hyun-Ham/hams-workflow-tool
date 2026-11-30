import { svgElement } from './svg.js';

const left = 52;
const right = 482;
const top = 40;
const bottom = 220;

export function createChart(svg, table, empty, data) {
  const body = table.tBodies[0];
  for (const { month, count } of data) {
    const row = body.insertRow();
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = month;
    row.append(heading);
    row.insertCell().textContent = count;
  }

  const hasData = data.length > 0;
  svg.toggleAttribute('hidden', !hasData);
  table.hidden = !hasData;
  empty.hidden = hasData;

  const maximum = data.reduce((max, { count }) => Math.max(max, count), 0);
  const step = Math.max(1, Math.ceil(maximum / 5));
  const upper = step * 5;
  const slotWidth = (right - left) / data.length;
  const yFor = value => bottom - (value / upper) * (bottom - top);

  return function renderChart(type) {
    if (!hasData) return;
    const title = type === 'bar' ? '막대 차트' : '선 차트';
    svg.replaceChildren(svgElement('title', { id: 'chart-title' }, `월별 처리 건수 ${title}`));
    svg.append(svgElement('text', { x: 12, y: 24 }, '건'));
    for (let tick = 0; tick <= 5; tick++) {
      const value = tick * step;
      const y = yFor(value);
      svg.append(
        svgElement('line', { x1: left, y1: y, x2: right, y2: y, class: tick === 0 ? 'axis' : 'grid-line' }),
        svgElement('text', { x: left - 8, y, 'text-anchor': 'end', 'dominant-baseline': 'middle' }, value),
      );
    }
    const points = data.map(({ month, count }, index) => {
      const x = left + slotWidth * (index + 0.5);
      svg.append(svgElement('text', { x, y: 248, 'text-anchor': 'middle' }, month));
      return { x, y: yFor(count) };
    });

    if (type === 'bar') {
      const width = Math.min(slotWidth * 0.62, 56);
      for (const { x, y } of points) {
        svg.append(svgElement('rect', { class: 'bar', x: x - width / 2, y, width, height: bottom - y }));
      }
    } else {
      if (points.length > 1) {
        svg.append(svgElement('polyline', {
          class: 'chart-line', points: points.map(({ x, y }) => `${x},${y}`).join(' '),
        }));
      }
      for (const { x, y } of points) {
        svg.append(svgElement('circle', { class: 'point', cx: x, cy: y, r: 4 }));
      }
    }
  };
}
