import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const contentTypes = {
  '/index.html': 'text/html; charset=utf-8',
  '/styles.css': 'text/css; charset=utf-8',
};

const methods = ['HEAD', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

function sendJson(response, status, data) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(data));
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://127.0.0.1');
    if (url.pathname === '/api/sample') {
      await handleSample(request, response);
      return;
    }
    const path = url.pathname === '/' ? '/index.html' : url.pathname;
    const type = contentTypes[path] ?? (/^\/src\/[a-z-]+\.js$/.test(path) ? 'text/javascript; charset=utf-8' : undefined);
    if (!type || !['GET', 'HEAD'].includes(request.method)) {
      sendJson(response, 404, { error: 'Not found' });
      return;
    }
    const file = await readFile(new URL('../..' + path, import.meta.url));
    response.writeHead(200, { 'Content-Type': type });
    response.end(request.method === 'HEAD' ? undefined : file);
  } catch (error) {
    if (response.headersSent) {
      response.destroy();
      return;
    }
    sendJson(response, error.code === 'ENOENT' ? 404 : 500, { error: 'Request failed' });
  }
});

const port = Number(process.argv[2] ?? 8000);
server.listen(port, '127.0.0.1', () => {
  console.log('http://127.0.0.1:' + server.address().port);
});

export async function handleSample(request, response) {
  const url = new URL(request.url, 'http://127.0.0.1');
  const { method } = request;
  if (!methods.includes(method)) {
    response.setHeader('Allow', methods.join(', '));
    sendJson(response, 405, { error: 'Method not allowed' });
    return;
  }
  if (method === 'HEAD') {
    response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    response.end();
    return;
  }
  if (method === 'GET') {
    sendJson(response, 200, { method, query: Object.fromEntries(url.searchParams) });
    return;
  }
  if (method === 'DELETE') {
    sendJson(response, 200, { method, action: 'deleted', query: Object.fromEntries(url.searchParams) });
    return;
  }

  let payload;
  try {
    payload = request.body;
    if (payload === undefined) {
      request.setEncoding('utf8');
      let body = '';
      for await (const chunk of request) {
        body += chunk;
        if (body.length > 65_536) {
          sendJson(response, 413, { error: 'Payload too large' });
          return;
        }
      }
      payload = body.trim() ? JSON.parse(body) : null;
    }
  } catch {
    sendJson(response, 400, { error: 'Invalid JSON' });
    return;
  }
  const action = { POST: 'created', PUT: 'replaced', PATCH: 'updated' }[method];
  sendJson(response, method === 'POST' ? 201 : 200, { method, action, payload });
}
