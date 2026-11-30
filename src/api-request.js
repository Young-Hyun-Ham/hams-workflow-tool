import { hasBody, interpolate, parseHeaders, queryEntries, resolvePayload, resolveUrl, usesQuery } from './workflow-values.js';

export async function requestApi(options, values, base, signal) {
  let url;
  let body;
  let headers;
  try {
    url = resolveUrl(options.url, base, values);
  } catch (error) {
    throw new Error('URL · ' + error.message);
  }
  if (usesQuery(options.method)) {
    try {
      for (const { key, value } of queryEntries(options)) {
        if (key) url.searchParams.append(interpolate(key, values), interpolate(value, values));
      }
    } catch (error) {
      throw new Error('Query · ' + error.message);
    }
  }
  if (options.method === 'HEAD') headers = parseHeaders(options.headers);
  if (hasBody(options.method) && options.payload?.trim()) {
    try {
      body = JSON.stringify(resolvePayload(JSON.parse(options.payload), values));
    } catch (error) {
      throw new Error('Payload · ' + error.message);
    }
  }
  const timeout = AbortSignal.timeout(10_000);
  try {
    const response = await fetch(url, {
      method: options.method,
      credentials: 'omit',
      headers: body === undefined ? headers : { 'Content-Type': 'application/json' },
      body,
      signal: AbortSignal.any([signal, timeout]),
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    if (options.method === 'HEAD') return null;
    const text = await response.text();
    if (text === '') return null;
    const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    return type === 'application/json' || type?.endsWith('+json') ? JSON.parse(text) : text;
  } catch (error) {
    signal.throwIfAborted();
    if (timeout.aborted) throw new Error('API 요청 시간이 초과되었습니다.');
    if (error instanceof SyntaxError) throw new Error('JSON 응답을 해석할 수 없습니다.');
    if (error instanceof TypeError) throw new Error('API 요청에 실패했습니다. 네트워크와 CORS 설정을 확인하세요.');
    throw error;
  }
}
