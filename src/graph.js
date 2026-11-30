import { svgElement } from './svg.js';
import { outputsFor } from './ports.js';

const halfWidth = 39;
const halfHeight = 19;

function boundary(node, toward) {
  const dx = toward.x - node.x;
  const dy = toward.y - node.y;
  const scale = 1 / Math.max(Math.abs(dx) / halfWidth, Math.abs(dy) / halfHeight);
  return { x: node.x + dx * scale, y: node.y + dy * scale };
}

export function createGraph(svg, nodes, edges, onSelect) {
  svg.replaceChildren();
  const byId = new Map(nodes.map(node => [node.id, node]));
  const defs = svgElement('defs');
  for (const [id, color] of [['arrow', '#667d99'], ['arrow-active', '#1555ba']]) {
    const marker = svgElement('marker', {
      id, viewBox: '0 0 8 8', refX: 8, refY: 4,
      markerWidth: 8, markerHeight: 8, markerUnits: 'userSpaceOnUse', orient: 'auto',
    });
    marker.append(svgElement('path', { d: 'M0 0 L8 4 L0 8 Z', fill: color }));
    defs.append(marker);
  }
  svg.append(defs);

  const parallel = new Map();
  const pairs = new Set(edges.map(edge => JSON.stringify([edge.from, edge.to])));
  const lines = edges.map(edge => {
    const from = byId.get(edge.from);
    const to = byId.get(edge.to);
    const pair = JSON.stringify([edge.from, edge.to]);
    const index = parallel.get(pair) ?? 0;
    parallel.set(pair, index + 1);
    const reversed = pairs.has(JSON.stringify([edge.to, edge.from]));
    const line = svgElement('path', {
      class: 'edge', 'marker-end': 'url(#arrow)', 'aria-hidden': 'true',
    });
    const output = outputsFor(from).find(port => port.id === edge.output);
    const description = `${from.label} · ${output.label} → ${to.label}`;
    line.append(svgElement('title', {}, description));
    svg.append(line);
    const labelText = from.type === 'branch' ? `${output.label} · ${to.label}` : output.label;
    const label = from.type === 'api' || from.type === 'branch'
      ? svgElement('text', {
        class: 'edge-label', 'text-anchor': 'middle', 'dominant-baseline': 'central', 'aria-hidden': 'true',
      }, labelText)
      : null;
    return { edge, line, label, from, to, index, reversed };
  });

  function updatePath({ line, label, from, to, index, reversed }) {
    let path;
    if (from.x === to.x && from.y === to.y) {
      const loop = 46 + 24 * index / (index + 2);
      const direction = from.y < 65 ? 1 : -1;
      const edgeY = from.y + direction * halfHeight;
      const controlY = from.y + direction * loop;
      path = `M ${from.x + 12} ${edgeY} C ${from.x + 30} ${controlY}, ${from.x - 30} ${controlY}, ${from.x - 12} ${edgeY}`;
    } else {
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const offset = 42 * index / (index + 2) + (reversed ? 14 : 0);
      const length = Math.hypot(dx, dy);
      const middle = { x: (from.x + to.x) / 2 - dy / length * offset, y: (from.y + to.y) / 2 + dx / length * offset };
      const start = boundary(from, middle);
      const end = boundary(to, middle);
      path = `M ${start.x} ${start.y} Q ${middle.x} ${middle.y}, ${end.x} ${end.y}`;
    }
    line.setAttribute('d', path);
    if (label) {
      const midpoint = line.getPointAtLength(line.getTotalLength() / 2);
      label.setAttribute('x', midpoint.x);
      label.setAttribute('y', midpoint.y);
    }
  }
  lines.forEach(updatePath);
  for (const { label } of lines) {
    if (label) svg.append(label);
  }

  const groups = nodes.map(node => {
    const characters = Array.from(node.label);
    const visibleLabel = characters.length > 5 ? characters.slice(0, 4).join('') + '…' : node.label;
    const group = svgElement('g', {
      class: 'node', 'data-node-id': node.id, transform: `translate(${node.x} ${node.y})`, tabindex: 0,
      role: 'button', 'aria-label': node.label, 'aria-pressed': 'false',
    });
    group.append(
      svgElement('rect', { x: -halfWidth, y: -halfHeight, width: halfWidth * 2, height: halfHeight * 2, rx: 8 }),
      svgElement('text', { 'text-anchor': 'middle', y: -1 }, visibleLabel),
      svgElement('text', { class: 'node-type', 'text-anchor': 'middle', y: 12 }, node.type),
      svgElement('title', {}, node.label),
    );
    group.addEventListener('click', () => onSelect(node.id));
    group.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onSelect(node.id);
      }
    });
    svg.append(group);
    return { node, group };
  });

  function showSelection(selectedId) {
    const previous = [];
    const next = [];
    for (const { edge, line, label } of lines) {
      const incoming = edge.to === selectedId;
      const outgoing = edge.from === selectedId;
      if (incoming) previous.push(byId.get(edge.from));
      if (outgoing) next.push(byId.get(edge.to));
      line.classList.toggle('active', incoming || outgoing);
      label?.classList.toggle('active', incoming || outgoing);
      line.setAttribute('marker-end', incoming || outgoing ? 'url(#arrow-active)' : 'url(#arrow)');
    }
    const neighbors = new Set([...previous, ...next]);
    for (const { node, group } of groups) {
      const selected = node.id === selectedId;
      group.classList.toggle('selected', selected);
      group.classList.toggle('neighbor', neighbors.has(node));
      group.setAttribute('aria-pressed', selected);
    }
    return { selected: byId.get(selectedId), previous, next };
  }

  function moveNode(id, x, y) {
    const entry = groups.find(({ node }) => node.id === id);
    if (!entry) return;
    const { node, group } = entry;
    node.x = x;
    node.y = y;
    group.setAttribute('transform', `translate(${x} ${y})`);
    for (const line of lines) {
      if (line.from === node || line.to === node) updatePath(line);
    }
  }

  return { showSelection, moveNode };
}
