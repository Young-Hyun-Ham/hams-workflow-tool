import { runWorkflow } from './workflow.js';

export function setupSimulator(getGraph) {
  const open = document.querySelector('#open-simulator');
  const dialog = document.querySelector('#simulator');
  const close = dialog.querySelector('#simulator-close');
  const select = dialog.querySelector('#simulator-node');
  const start = dialog.querySelector('#simulator-start');
  const stop = dialog.querySelector('#simulator-stop');
  const status = dialog.querySelector('#simulator-status');
  const choices = dialog.querySelector('#simulator-choices');
  const log = dialog.querySelector('#simulator-log');
  const output = dialog.querySelector('#simulator-output');
  const tabs = [...dialog.querySelectorAll('[role="tab"]')];
  let graph;
  let running;

  function selectTab(active) {
    for (const tab of tabs) {
      const selected = tab === active;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected;
    }
  }

  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', event => {
      const next = { ArrowLeft: tabs[1 - index], ArrowRight: tabs[1 - index], Home: tabs[0], End: tabs.at(-1) }[event.key];
      if (!next) return;
      event.preventDefault();
      selectTab(next);
      next.focus();
    });
  }

  function updateControls() {
    select.disabled = Boolean(running) || graph.nodes.length === 0;
    start.disabled = select.disabled || !select.value;
    stop.disabled = !running;
  }

  open.addEventListener('click', () => {
    graph = structuredClone(getGraph());
    const destinations = new Set(graph.edges.map(edge => edge.to));
    const roots = graph.nodes.filter(node => !destinations.has(node.id));
    select.replaceChildren(new Option('선택하세요', ''), ...graph.nodes.map(node => new Option(node.label + ' (' + node.id + ')', node.id)));
    select.value = roots.length === 1 ? roots[0].id : '';
    log.replaceChildren();
    output.replaceChildren();
    selectTab(tabs[0]);
    status.textContent = graph.nodes.length ? '시작 노드를 선택하고 시작하세요.' : '캔버스에 노드가 없습니다.';
    updateControls();
    dialog.showModal();
    (select.disabled ? close : select).focus();
  });

  function finish() {
    running?.abort();
    running = undefined;
    dialog.close();
    open.focus();
  }

  close.addEventListener('click', finish);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    finish();
  });
  stop.addEventListener('click', () => running?.abort());
  select.addEventListener('change', updateControls);

  function choose(ports, signal) {
    return new Promise((resolve, reject) => {
      function clear() {
        signal.removeEventListener('abort', cancel);
        choices.replaceChildren();
        choices.hidden = true;
      }
      function cancel() {
        clear();
        reject(signal.reason);
      }
      signal.addEventListener('abort', cancel, { once: true });
      choices.replaceChildren(...ports.map(port => {
        const button = document.createElement('button');
        button.type = 'button';
        button.disabled = Boolean(port.error);
        button.textContent = port.error ? port.label + ' · ' + port.error : port.label;
        button.addEventListener('click', () => {
          clear();
          stop.focus();
          resolve(port.id);
        });
        return button;
      }));
      choices.hidden = false;
      status.textContent += ' · 분기 선택 대기';
      choices.querySelector('button:enabled').focus();
    });
  }

  start.addEventListener('click', async () => {
    if (running || !select.value) return;
    const controller = new AbortController();
    running = controller;
    log.replaceChildren();
    output.replaceChildren();
    updateControls();
    stop.focus();
    try {
      await runWorkflow(graph, select.value, {
        base: document.baseURI,
        signal: controller.signal,
        choose,
        report({ node, detail, message }) {
          status.textContent = node.label + ' · 실행 중';
          const item = document.createElement('li');
          item.textContent = node.label + ' · ' + detail;
          log.append(item);
          if (message) {
            const value = document.createElement('div');
            value.textContent = detail;
            output.append(value);
          }
        },
      });
      if (running === controller) status.textContent = controller.signal.aborted ? '실행 중지' : '실행 완료';
    } catch (error) {
      if (running === controller) {
        status.textContent = controller.signal.aborted ? '실행 중지' : '실행 실패 · ' + error.message;
      }
    } finally {
      if (running === controller) {
        const restoreFocus = document.activeElement === stop;
        running = undefined;
        updateControls();
        if (restoreFocus) start.focus();
      }
    }
  });
}
