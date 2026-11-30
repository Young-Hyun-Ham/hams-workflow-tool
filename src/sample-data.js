export const nodes = [
  { id: 'request', label: '요청 접수', type: 'message', x: 54, y: 130 },
  { id: 'classify', label: '분류', type: 'branch', outputCount: 2, x: 162, y: 130 },
  { id: 'review', label: '검토', type: 'api', x: 270, y: 65 },
  { id: 'revise', label: '보완', type: 'slot', x: 270, y: 195 },
  { id: 'approve', label: '승인', type: 'message', x: 378, y: 130 },
  { id: 'done', label: '완료', type: 'message', x: 486, y: 130 },
];

export const edges = [
  { from: 'request', output: 'next', to: 'classify' },
  { from: 'classify', output: '1', to: 'review' },
  { from: 'classify', output: '2', to: 'revise' },
  { from: 'review', output: 'success', to: 'approve' },
  { from: 'revise', output: 'next', to: 'approve' },
  { from: 'approve', output: 'next', to: 'done' },
];

export const monthlyCounts = [
  { month: '1월', count: 12 },
  { month: '2월', count: 18 },
  { month: '3월', count: 15 },
  { month: '4월', count: 24 },
  { month: '5월', count: 20 },
  { month: '6월', count: 28 },
];
