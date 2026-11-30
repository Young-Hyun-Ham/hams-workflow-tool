export const methods = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'];
export const hasBody = method => ['POST', 'PUT', 'PATCH'].includes(method);
export const usesQuery = method => method === 'GET' || method === 'DELETE';
export const defaultHeaders = '{"Content-Type":"application/json"}';

export function queryEntries(options) {
  return options.query ?? (options.queryKey || options.queryValue
    ? [{ key: options.queryKey ?? '', value: options.queryValue ?? '' }]
    : []);
}

export function parseHeaders(text = defaultHeaders) {
  const entries = JSON.parse(text.trim() || defaultHeaders);
  if (!entries || typeof entries !== 'object' || Array.isArray(entries) ||
      Object.values(entries).some(value => typeof value !== 'string')) {
    throw new Error('요청 헤더를 문자열 값의 JSON 객체로 입력하세요.');
  }
  const headers = new Headers(entries);
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  return headers;
}
const namePattern = /^[A-Za-z_][A-Za-z0-9_]*$/;
const token = /(?<!{){{\s*([A-Za-z_][A-Za-z0-9_]*)\s*}}(?!})/g;

function lookup(values, name) {
  if (!values.has(name)) throw new Error('정의되지 않은 변수 ' + name);
  return values.get(name);
}

export function interpolate(text, values, format = value => typeof value === 'string' ? value : JSON.stringify(value)) {
  if (/{{|}}/.test(text.replace(token, ''))) throw new Error('잘못된 변수 표현식입니다.');
  return text.replace(token, (_, name) => format(lookup(values, name)));
}

export function resolvePayload(value, values) {
  if (typeof value === 'string') {
    const match = /^{{\s*([A-Za-z_][A-Za-z0-9_]*)\s*}}$/.exec(value);
    return match ? lookup(values, match[1]) : interpolate(value, values);
  }
  if (Array.isArray(value)) return value.map(item => resolvePayload(item, values));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, resolvePayload(item, values)]));
  }
  return value;
}

export function resolveUrl(template, base, values) {
  const parts = /^(https?:\/\/[^/?#]+|\/(?!\/))([^#]*)(#.*)?$/i.exec(template);
  if (!parts || /[\\\u0000-\u0020]/.test(template.replace(token, '')) ||
      /{{|}}/.test(parts[1] + (parts[3] ?? ''))) {
    throw new Error('HTTP(S) URL 또는 /로 시작하는 경로를 입력하세요. 변수는 경로와 쿼리에만 사용할 수 있습니다.');
  }
  const prefix = parts[1];
  const suffix = values ? interpolate(parts[2], values, value => {
    if (!['string', 'number', 'boolean'].includes(typeof value)) throw new Error('URL 변수는 문자열, 숫자 또는 불리언이어야 합니다.');
    return encodeURIComponent(value);
  }) : parts[2].replace(token, 'value');
  const url = new URL(prefix + suffix + (parts[3] ?? ''), base);
  const origin = prefix === '/' ? new URL(base).origin : new URL(prefix).origin;
  if (url.origin !== origin || !['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('요청 URL의 출처 또는 형식을 확인하세요.');
  }
  return url;
}

export function validateOptions(node, options, base) {
  const field = node.type === 'slot' ? 'name' : 'resultName';
  if (node.type === 'slot' || node.type === 'api') {
    const name = options[field] ?? '';
    if (!namePattern.test(name)) return { field, message: '영문 또는 밑줄로 시작하는 변수명을 입력하세요.' };
  }
  if (node.type !== 'api') return;
  if (!methods.includes(options.method)) return { field: 'method', message: 'HTTP 메서드를 선택하세요.' };
  if (usesQuery(options.method)) {
    const index = queryEntries(options).findIndex(({ key, value }) => value && !key.trim());
    if (index !== -1) return { field: 'query', index, message: '쿼리 키를 입력하세요.' };
  }
  if (options.method === 'HEAD') {
    try {
      parseHeaders(options.headers);
    } catch {
      return { field: 'headers', message: '유효한 HTTP 헤더 이름과 문자열 값을 JSON 객체로 입력하세요.' };
    }
  }
  try {
    resolveUrl(options.url ?? '', base);
  } catch (error) {
    return { field: 'url', message: error.message };
  }
  if (hasBody(options.method) && options.payload?.trim()) {
    try {
      JSON.parse(options.payload);
    } catch {
      return { field: 'payload', message: '유효한 JSON을 입력하세요.' };
    }
  }
}
