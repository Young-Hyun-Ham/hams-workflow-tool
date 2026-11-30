import { nodes as sampleNodes, edges as sampleEdges, monthlyCounts } from './sample-data.js';
import { createGraph } from './graph.js';
import { createChart } from './chart.js';
import { outputsFor } from './ports.js';
import { defaultHeaders, hasBody, methods, queryEntries, usesQuery, validateOptions } from './workflow-values.js';
import { setupSimulator } from './simulator.js';

let selectedId = null;
let chartType = 'bar';
let nodes = sampleNodes.map(node => ({ ...node }));
let edges = [...sampleEdges];
let nextNodeId = 0;

const selectionName = document.querySelector('#selection-name');
const selectionDetails = document.querySelector('#selection-details');
const previousSteps = document.querySelector('#previous');
const nextSteps = document.querySelector('#next');
const graph = document.querySelector('#graph');
const graphCanvas = graph.parentElement;
const canvasTools = [...graphCanvas.querySelectorAll('[data-canvas-tool]')];
const zoomIn = document.querySelector('#zoom-in');
const zoomReset = document.querySelector('#zoom-reset');
const zoomOut = document.querySelector('#zoom-out');
const contextMenu = document.querySelector('#graph-context-menu');
const contextAction = document.querySelector('#graph-context-action');
const nodeForm = document.querySelector('#node-form');
const nodeName = document.querySelector('#node-name');
const deleteNode = document.querySelector('#delete-node');
const nodeType = document.querySelector('#node-type');
const nodeOutputs = document.querySelector('#node-outputs');
const branchOutputForm = document.querySelector('#branch-output-form');
const branchOutputName = document.querySelector('#branch-output-name');
const nodeOptions = document.querySelector('#node-options');
const nodeOptionsPanel = nodeOptions.closest('details');
const optionStatus = nodeOptions.querySelector('[role="status"]');
const optionFields = [...nodeOptions.querySelectorAll('[data-option]')];
const queryOptions = document.querySelector('#query-options');
const queryRow = document.querySelector('#query-row');
const fieldsByType = { message: ['value'], slot: ['name', 'value'], api: ['url', 'method', 'resultName'] };
const optionInput = name => nodeOptions.elements.namedItem(name);

function visibleFields(type) {
  const fields = fieldsByType[type] ?? [];
  if (type !== 'api') return fields;
  const method = optionInput('method').value;
  if (hasBody(method)) return [...fields, 'payload'];
  return method === 'HEAD' ? [...fields, 'headers'] : fields;
}

function createQueryRow({ key = '', value = '' } = {}) {
  const row = queryRow.content.firstElementChild.cloneNode(true);
  const [keyInput, valueInput] = row.querySelectorAll('input');
  keyInput.value = key;
  valueInput.value = value;
  return row;
}
const edgeForm = document.querySelector('#edge-form');
const edgeFrom = document.querySelector('#edge-from');
const edgeOutput = document.querySelector('#edge-output');
const edgeTo = document.querySelector('#edge-to');
const edgeList = document.querySelector('#edge-list');
const connectEdge = document.querySelector('#connect-edge');
const deleteEdge = document.querySelector('#delete-edge');
const edgeStatus = document.querySelector('#edge-status');
let graphView;
let drag;
let pan;
let tool = 'select';
let scale = 100;
let viewX = 0;
let viewY = 0;
let pendingNodePoint;

function setOptions(select, options, emptyLabel) {
  const previous = select.value;
  select.replaceChildren();
  for (const { id, label } of options.length ? options : [{ id: '', label: emptyLabel }]) {
    const option = document.createElement('option');
    option.value = id;
    option.textContent = label;
    select.append(option);
  }
  if (options.some(option => option.id === previous)) select.value = previous;
  select.disabled = options.length === 0;
}

function updateOutputs() {
  const from = nodes.find(node => node.id === edgeFrom.value);
  const used = new Set(edges.filter(edge => edge.from === from?.id).map(edge => edge.output));
  const available = from ? outputsFor(from).filter(port => !used.has(port.id)) : [];
  setOptions(edgeOutput, available, '연결 가능한 출력 없음');
  connectEdge.disabled = edgeOutput.disabled || edgeTo.disabled;
}

function updateEdgeControls() {
  const options = nodes.map(node => ({ id: node.id, label: `${node.label} (${node.type} · ${node.id})` }));
  setOptions(edgeFrom, options, '노드 없음');
  setOptions(edgeTo, options, '노드 없음');
  updateOutputs();
  const byId = new Map(options.map(option => [option.id, option.label]));
  setOptions(edgeList, edges.map((edge, index) => {
    const source = nodes.find(node => node.id === edge.from);
    const output = outputsFor(source).find(port => port.id === edge.output);
    return { id: String(index), label: `${byId.get(edge.from)} · ${output.label} → ${byId.get(edge.to)}` };
  }), '연결된 간선 없음');
  deleteEdge.disabled = edgeList.disabled;
}

function redrawGraph(id) {
  graphView = createGraph(graph, nodes, edges, selectCanvasNode);
  selectNode(id);
  updateEdgeControls();
}

function selectNode(id) {
  if (selectedId !== id) {
    branchOutputForm.reset();
    branchOutputName.setCustomValidity('');
    updateNodeOptions(nodes.find(node => node.id === id));
  }
  selectedId = id;
  const { selected, previous, next } = graphView.showSelection(selectedId);
  selectionName.textContent = selected ? `${selected.label} (${selected.type})` : '선택한 노드 없음';
  previousSteps.textContent = [...new Set(previous)].map(node => node.label).join(', ') || '없음';
  nextSteps.textContent = [...new Set(next)].map(node => node.label).join(', ') || '없음';
  selectionDetails.hidden = !selected;
  deleteNode.disabled = !selected;
  branchOutputForm.hidden = selected?.type !== 'branch';
  nodeOutputs.textContent = selected ? outputsFor(selected).map(port => port.label).join(', ') : '';
}

function selectCanvasNode(id) {
  if (tool === 'pan') return;
  selectNode(id);
  edgeFrom.value = id;
  updateOutputs();
}

edgeFrom.addEventListener('change', updateOutputs);
edgeForm.addEventListener('submit', event => {
  event.preventDefault();
  const from = nodes.find(node => node.id === edgeFrom.value);
  const to = nodes.find(node => node.id === edgeTo.value);
  const output = edgeOutput.value;
  if (!from || !to || !outputsFor(from).some(port => port.id === output)) return;
  if (edges.some(edge => edge.from === from.id && edge.output === output)) return;
  edges.push({ from: from.id, output, to: to.id });
  redrawGraph(selectedId);
  edgeStatus.textContent = '간선을 연결했습니다.';
});

deleteEdge.addEventListener('click', () => {
  if (edgeList.disabled) return;
  edges.splice(Number(edgeList.value), 1);
  redrawGraph(selectedId);
  edgeStatus.textContent = '간선을 삭제했습니다.';
  if (deleteEdge.disabled) edgeFrom.focus();
});

branchOutputName.addEventListener('input', () => branchOutputName.setCustomValidity(''));
branchOutputForm.addEventListener('submit', event => {
  event.preventDefault();
  const node = nodes.find(candidate => candidate.id === selectedId);
  if (node?.type !== 'branch') return;
  const label = branchOutputName.value.trim();
  if (!label) {
    branchOutputName.setCustomValidity('분기명을 입력하세요.');
    branchOutputName.reportValidity();
    return;
  }
  const outputs = outputsFor(node);
  const output = { id: String(outputs.length + 1), label };
  node.branchOutputs = [...outputs, output];
  redrawGraph(selectedId);
  branchOutputForm.reset();
  edgeFrom.value = node.id;
  updateOutputs();
  edgeOutput.value = output.id;
  edgeStatus.textContent = `‘${label}’ 분기를 추가했습니다.`;
});

function updateNodeOptions(node) {
  optionStatus.textContent = '';
  const defaults = { method: 'GET', headers: defaultHeaders };
  for (const field of optionFields) {
    const name = field.dataset.option;
    const input = optionInput(name);
    input.value = node?.options?.[name] ?? defaults[name] ?? '';
  }
  const entries = queryEntries(node?.options ?? {});
  queryOptions.replaceChildren(...(entries.length ? entries.map(entry => createQueryRow(entry)) : [createQueryRow()]));
  updateVisibleFields(node?.type);
}

function updateVisibleFields(type) {
  const fields = visibleFields(type);
  nodeOptionsPanel.hidden = fields.length === 0;
  queryOptions.hidden = type !== 'api' || !usesQuery(optionInput('method').value);
  queryOptions.disabled = queryOptions.hidden;
  for (const input of queryOptions.querySelectorAll('input')) input.setCustomValidity('');
  for (const field of optionFields) {
    const input = optionInput(field.dataset.option);
    field.hidden = !fields.includes(field.dataset.option);
    input.disabled = field.hidden;
    input.setCustomValidity('');
  }
}

setOptions(optionInput('method'), methods.map(method => ({ id: method, label: method })), '');
optionInput('method').addEventListener('change', () => updateVisibleFields('api'));
queryOptions.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const row = button.closest('.query-row');
  optionStatus.textContent = '';
  if (button.hasAttribute('data-add')) {
    const added = createQueryRow();
    row.after(added);
    added.querySelector('input').focus();
  } else {
    const next = row.nextElementSibling ?? row.previousElementSibling ?? createQueryRow();
    if (!next.parentElement) row.after(next);
    row.remove();
    next.querySelector('input').focus();
  }
});
nodeOptions.addEventListener('input', event => {
  event.target.setCustomValidity('');
  event.target.closest('.query-row')?.querySelector('input').setCustomValidity('');
  optionStatus.textContent = '';
});
nodeOptions.addEventListener('submit', event => {
  event.preventDefault();
  const node = nodes.find(candidate => candidate.id === selectedId);
  const fields = visibleFields(node?.type);
  if (!fields.length) return;
  const options = Object.fromEntries(fields.map(name => [name, optionInput(name).value]));
  for (const name of ['name', 'url', 'resultName']) {
    if (name in options) options[name] = options[name].trim();
  }
  if (node.type === 'api' && usesQuery(options.method)) {
    options.query = Array.from(queryOptions.children, row => {
      const [key, value] = row.querySelectorAll('input');
      return { key: key.value.trim(), value: value.value };
    });
  }
  const invalid = validateOptions(node, options, document.baseURI);
  if (invalid) {
    const input = invalid.field === 'query'
      ? queryOptions.children[invalid.index].querySelector('input')
      : optionInput(invalid.field);
    input.setCustomValidity(invalid.message);
    input.reportValidity();
    return;
  }
  if (options.query) options.query = options.query.filter(({ key }) => key);
  node.options = options;
  updateNodeOptions(node);
  optionStatus.textContent = '노드 설정을 저장했습니다.';
});
setupSimulator(() => ({ nodes, edges }));

function canvasPoint(event) {
  const matrix = graph.getScreenCTM();
  if (!matrix) return null;
  return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
}

function updateViewport() {
  const { width, height } = graph.getBoundingClientRect();
  if (!width || !height) return;
  const visibleWidth = Math.max(540, width) * 100 / scale;
  graph.setAttribute('viewBox', `${viewX} ${viewY} ${visibleWidth} ${visibleWidth * height / width}`);
}

function changeZoom(next) {
  const { width, height } = graph.viewBox.baseVal;
  const delta = 1 - scale / next;
  viewX += width * delta / 2;
  viewY += height * delta / 2;
  scale = next;
  updateZoom();
}

function updateZoom() {
  zoomReset.textContent = scale + '%';
  zoomIn.disabled = scale === 200;
  zoomOut.disabled = scale === 25;
  updateViewport();
}

zoomIn.addEventListener('click', () => changeZoom(Math.min(200, scale + 25)));
zoomOut.addEventListener('click', () => changeZoom(Math.max(25, scale - 25)));
zoomReset.addEventListener('click', () => {
  scale = 100;
  viewX = 0;
  viewY = 0;
  updateZoom();
});
for (const button of canvasTools) {
  button.addEventListener('click', () => {
    tool = button.dataset.canvasTool;
    graphCanvas.dataset.tool = tool;
    for (const choice of canvasTools) choice.setAttribute('aria-pressed', String(choice === button));
  });
}
new ResizeObserver(updateViewport).observe(graph);

graph.addEventListener('keydown', event => {
  if (tool !== 'pan' || event.altKey || event.ctrlKey || event.metaKey) return;
  const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
  if (!direction) return;
  event.preventDefault();
  const step = graph.viewBox.baseVal.width / 10;
  viewX += direction[0] * step;
  viewY += direction[1] * step;
  updateViewport();
});

graph.addEventListener('pointerdown', event => {
  if (event.button !== 0 || !event.isPrimary || drag || pan) return;
  if (tool === 'pan') {
    const units = graph.viewBox.baseVal.width / graph.getBoundingClientRect().width;
    pan = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, viewX, viewY, units };
    graphCanvas.setAttribute('data-dragging', '');
    graph.focus({ preventScroll: true });
    graph.setPointerCapture(event.pointerId);
    return;
  }
  const group = event.target.closest('[data-node-id]');
  if (!group) {
    if (event.target === graph) selectNode(null);
    return;
  }

  const point = canvasPoint(event);
  if (!point) return;
  const node = nodes.find(candidate => candidate.id === group.dataset.nodeId);
  drag = { pointerId: event.pointerId, id: node.id, offsetX: point.x - node.x, offsetY: point.y - node.y };
  selectCanvasNode(node.id);
  group.focus({ preventScroll: true });
  graph.setPointerCapture(event.pointerId);
});

graph.addEventListener('pointermove', event => {
  if (pan?.pointerId === event.pointerId) {
    viewX = pan.viewX - (event.clientX - pan.x) * pan.units;
    viewY = pan.viewY - (event.clientY - pan.y) * pan.units;
    updateViewport();
    return;
  }
  if (drag?.pointerId !== event.pointerId) return;
  const point = canvasPoint(event);
  if (!point) return;
  graphView.moveNode(drag.id, point.x - drag.offsetX, point.y - drag.offsetY);
});

function endDrag(event) {
  if (drag?.pointerId === event.pointerId) drag = undefined;
  if (pan?.pointerId === event.pointerId) {
    pan = undefined;
    graphCanvas.removeAttribute('data-dragging');
  }
}

graph.addEventListener('pointerup', endDrag);
graph.addEventListener('pointercancel', endDrag);
graph.addEventListener('lostpointercapture', endDrag);

let contextNodeId;
let contextPoint;
let contextFocus;
let longPress;

function closeContextMenu() {
  contextMenu.hidden = true;
}

function openContextMenu(clientX, clientY) {
  contextNodeId = document.elementFromPoint(clientX, clientY)?.closest('[data-node-id]')?.dataset.nodeId ?? null;
  contextPoint = canvasPoint({ clientX, clientY });
  contextFocus = document.activeElement;
  contextAction.textContent = contextNodeId === null ? '노드 추가' : '노드 삭제';
  contextMenu.hidden = false;
  const { width, height } = contextMenu.getBoundingClientRect();
  const viewport = document.documentElement;
  contextMenu.style.left = `${Math.max(0, Math.min(clientX, viewport.clientWidth - width))}px`;
  contextMenu.style.top = `${Math.max(0, Math.min(clientY, viewport.clientHeight - height))}px`;
  contextAction.focus({ preventScroll: true });
}

function cancelLongPress(event) {
  if (longPress?.pointerId !== event.pointerId) return;
  clearTimeout(longPress.timer);
  longPress = undefined;
}

graphCanvas.addEventListener('pointerdown', event => {
  if (tool !== 'select' || event.button !== 0 || event.target.closest('.canvas-controls') ||
      event.pointerType !== 'touch' || !event.isPrimary || longPress) return;
  const { pointerId, clientX, clientY } = event;
  const timer = setTimeout(() => {
    longPress = undefined;
    endDrag({ pointerId });
    openContextMenu(clientX, clientY);
  }, 500);
  longPress = { pointerId, clientX, clientY, timer };
});

graphCanvas.addEventListener('pointermove', event => {
  if (longPress?.pointerId !== event.pointerId) return;
  const distance = Math.hypot(event.clientX - longPress.clientX, event.clientY - longPress.clientY);
  if (distance > 10) cancelLongPress(event);
});
graphCanvas.addEventListener('pointerup', cancelLongPress);
graphCanvas.addEventListener('pointercancel', cancelLongPress);
graphCanvas.addEventListener('lostpointercapture', cancelLongPress);

graphCanvas.addEventListener('contextmenu', event => {
  if (tool !== 'select' || event.target.closest('.canvas-controls')) return;
  event.preventDefault();
  if (event.pointerType === 'touch') return;
  if (!drag) openContextMenu(event.clientX, event.clientY);
});

contextAction.addEventListener('click', () => {
  closeContextMenu();
  if (contextNodeId === null) {
    pendingNodePoint = contextPoint;
    nodeName.focus();
  } else {
    selectNode(contextNodeId);
    removeSelectedNode();
  }
});

document.addEventListener('pointerdown', event => {
  if (!contextMenu.hidden && !contextMenu.contains(event.target)) closeContextMenu();
});
document.addEventListener('keydown', event => {
  if (contextMenu.hidden || event.key !== 'Escape') return;
  event.preventDefault();
  closeContextMenu();
  contextFocus?.focus({ preventScroll: true });
});
window.addEventListener('resize', closeContextMenu);


nodeName.addEventListener('input', () => nodeName.setCustomValidity(''));
nodeForm.addEventListener('submit', event => {
  event.preventDefault();
  const label = nodeName.value.trim();
  if (!label) {
    nodeName.setCustomValidity('노드 이름을 입력하세요.');
    nodeName.reportValidity();
    return;
  }

  const view = graph.viewBox.baseVal;
  const { x, y: startY } = pendingNodePoint ?? { x: view.x + view.width / 2, y: view.y + view.height / 2 };
  pendingNodePoint = undefined;
  let y = startY;
  while (nodes.some(node => Math.abs(node.x - x) < 82 && Math.abs(node.y - y) < 42)) {
    y += 54;
  }
  let id;
  do {
    id = `added-${++nextNodeId}`;
  } while (nodes.some(node => node.id === id));
  const type = nodeType.value;
  const node = { id, label, type, x, y };
  if (type === 'branch') node.outputCount = 2;
  nodes.push(node);
  redrawGraph(id);
  nodeForm.reset();
  graph.querySelector('.node.selected').focus();
});

function removeSelectedNode() {
  if (selectedId === null) return;
  nodes = nodes.filter(node => node.id !== selectedId);
  edges = edges.filter(edge => edge.from !== selectedId && edge.to !== selectedId);
  redrawGraph(null);
  // nodeName.focus();
}
deleteNode.addEventListener('click', removeSelectedNode);

const chartButtons = document.querySelectorAll('[data-chart]');
const renderChart = createChart(
  document.querySelector('#chart'),
  document.querySelector('#chart-data'),
  document.querySelector('#chart-empty'),
  monthlyCounts,
);

function selectChart(type) {
  chartType = type;
  for (const button of chartButtons) {
    button.setAttribute('aria-pressed', button.dataset.chart === chartType);
  }
  renderChart(chartType);
}

for (const button of chartButtons) {
  button.addEventListener('click', () => selectChart(button.dataset.chart));
}

updateZoom();
redrawGraph(selectedId);
selectChart(chartType);
