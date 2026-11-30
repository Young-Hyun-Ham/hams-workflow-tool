import { requestApi } from './api-request.js';
import { outputsFor } from './ports.js';
import { interpolate, validateOptions } from './workflow-values.js';

export async function runWorkflow({ nodes, edges }, start, { base, signal, report, choose }) {
  const byId = new Map(nodes.map(node => [node.id, node]));
  const values = new Map();
  const visited = new Set();
  for (let id = start; id;) {
    signal.throwIfAborted();
    const node = byId.get(id);
    if (!node) throw new Error('연결된 노드를 찾을 수 없습니다.');
    if (visited.has(id)) throw new Error(node.label + ' 노드에서 순환 연결을 발견했습니다.');
    visited.add(id);
    report({ node, detail: '실행' });
    const options = node.options ?? {};
    const invalid = validateOptions(node, options, base);
    if (invalid) throw new Error(node.label + ' · ' + invalid.field + ' · ' + invalid.message);

    let output = 'next';
    let branchLabel;
    let failure;
    if (node.type === 'api') {
      try {
        const value = await requestApi(options, values, base, signal);
        signal.throwIfAborted();
        values.set(options.resultName, value);
        output = 'success';
      } catch (error) {
        signal.throwIfAborted();
        failure = error;
        output = 'failure';
        report({ node, detail: error.message });
      }
    } else if (node.type === 'branch') {
      const choices = outputsFor(node).filter(port => edges.some(edge => edge.from === id && edge.output === port.id))
        .map(port => {
          try {
            return { ...port, label: interpolate(port.label, values) };
          } catch (error) {
            return { ...port, error: error.message };
          }
        });
      if (!choices.length) return;
      if (choices.every(choice => choice.error)) {
        throw new Error(node.label + ' · ' + choices.map(choice => choice.label + ' · ' + choice.error).join(', '));
      }
      output = await choose(choices, signal);
      signal.throwIfAborted();
      branchLabel = choices.find(choice => choice.id === output).label;
    } else {
      let value;
      try {
        value = interpolate(options.value ?? '', values);
      } catch (error) {
        throw new Error(node.label + ' · value · ' + error.message);
      }
      if (node.type === 'slot') values.set(options.name, value);
      if (node.type === 'message') report({ node, detail: value, message: true });
    }

    const port = outputsFor(node).find(candidate => candidate.id === output);
    report({ node, detail: '출력 · ' + (branchLabel ?? port.label) });
    id = edges.find(edge => edge.from === node.id && edge.output === output)?.to;
    if (!id && failure) throw new Error(node.label + ' · ' + failure.message);
  }
}
