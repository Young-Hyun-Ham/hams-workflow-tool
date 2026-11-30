export function outputsFor(node) {
  switch (node.type) {
    case 'api':
      return [{ id: 'success', label: '성공' }, { id: 'failure', label: '실패' }];
    case 'branch':
      return node.branchOutputs ?? Array.from({ length: node.outputCount }, (_, index) => ({
        id: String(index + 1),
        label: `분기 ${index + 1}`,
      }));
    default:
      return [{ id: 'next', label: '다음' }];
  }
}
