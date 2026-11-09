#!/usr/bin/env node
// Local WebMCP demo server: static demo page + WebSocket relay + Streamable
// HTTP MCP endpoint. OpenCode connects to http://127.0.0.1:9334/mcp; the demo
// page connects to the relay widget over ws://127.0.0.1:9333.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';

import { RelayBridgeServer, LocalRelayMcpServer } from '@mcp-b/webmcp-local-relay';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/server';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(SCRIPT_DIR, '../..');
const STATIC_ROOTS = [
  { prefix: '/demo/browser/', dir: resolve(REPO_ROOT, 'demo/browser') },
  { prefix: '/lib/', dir: resolve(REPO_ROOT, 'lib') },
];
const HOST = process.env.WEBMCP_HOST || '127.0.0.1';
const HTTP_PORT = Number(process.env.WEBMCP_HTTP_PORT || 9334);
const RELAY_PORT = Number(process.env.WEBMCP_RELAY_PORT || 9333);
const AUTH_TOKEN = process.env.WEBMCP_TOKEN || '';
const PAGE_ORIGINS = [...new Set([
  `http://${HOST}:${HTTP_PORT}`,
  `http://127.0.0.1:${HTTP_PORT}`,
  `http://localhost:${HTTP_PORT}`,
])];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function log(...args) {
  console.log('[webmcp-demo]', ...args);
}

function json(res, status, body) {
  const text = JSON.stringify(body, null, 2);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(text);
}

function authorized(req) {
  if (!AUTH_TOKEN) return true;
  const auth = req.headers.authorization || '';
  const key = req.headers['x-api-key'] || '';
  return auth === `Bearer ${AUTH_TOKEN}` || (Array.isArray(key) ? key.includes(AUTH_TOKEN) : key === AUTH_TOKEN);
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return chunks.length ? Buffer.concat(chunks) : undefined;
}

async function toWebRequest(req) {
  const url = new URL(req.url || '/', `http://${req.headers.host || `${HOST}:${HTTP_PORT}`}`);
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    headers.set(name, Array.isArray(value) ? value.join(', ') : value);
  }
  const method = (req.method || 'GET').toUpperCase();
  const body = method === 'GET' || method === 'HEAD' ? undefined : await readBody(req);
  return new Request(url, { method, headers, body });
}

async function writeWebResponse(res, response) {
  res.statusCode = response.status;
  response.headers.forEach((value, name) => {
    res.setHeader(name, value);
  });
  if (!response.body) {
    res.end();
    return;
  }
  const stream = Readable.fromWeb(response.body);
  stream.on('error', (error) => {
    console.error('[webmcp-demo] response stream error:', error);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });
  stream.pipe(res);
}

function safeStaticPath(pathname) {
  if (pathname === '/demo/browser' || pathname === '/demo/browser/') {
    return resolve(REPO_ROOT, 'demo/browser/index.html');
  }
  for (const { prefix, dir } of STATIC_ROOTS) {
    if (!pathname.startsWith(prefix)) continue;
    const relative = pathname.slice(prefix.length);
    const filePath = resolve(dir, relative);
    if (filePath !== dir && !filePath.startsWith(dir + sep)) return null;
    return filePath;
  }
  return null;
}

async function serveStatic(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    json(res, 405, { error: 'method not allowed' });
    return;
  }
  const url = new URL(req.url || '/', `http://${req.headers.host || HOST}`);
  if (url.pathname === '/') {
    res.writeHead(302, { location: '/demo/browser/' });
    res.end();
    return;
  }
  const filePath = safeStaticPath(decodeURIComponent(url.pathname));
  if (!filePath) {
    json(res, 404, { error: 'not found' });
    return;
  }
  let info;
  try {
    info = await stat(filePath);
  } catch {
    json(res, 404, { error: 'not found' });
    return;
  }
  if (!info.isFile()) {
    json(res, 404, { error: 'not found' });
    return;
  }
  res.writeHead(200, {
    'content-type': MIME_TYPES[extname(filePath)] || 'application/octet-stream',
    'content-length': info.size,
    'cache-control': 'no-store',
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(filePath).pipe(res);
}

async function main() {
  // One bridge owns the browser WebSocket connections. Each MCP session gets
  // its own relay facade and HTTP transport, all sharing this bridge, so an
  // OpenCode reconnect can initialize a fresh session without restarting the
  // browser connection.
  const bridge = new RelayBridgeServer({
    host: HOST,
    port: RELAY_PORT,
    portExplicitlySet: true,
    allowedOrigins: PAGE_ORIGINS,
  });
  const sessions = new Map();

  if (process.env.WEBMCP_DEBUG) {
    bridge.on('stateChanged', () => {
      log('relay stateChanged:', JSON.stringify({
        mode: bridge.mode,
        sources: bridge.registry.listSources(),
        tools: bridge.registry.listTools().map((tool) => tool.name),
      }));
    });
  }

  async function createSession() {
    let session;
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: () => randomUUID(),
      enableJsonResponse: true,
      onsessioninitialized: (sessionId) => {
        sessions.set(sessionId, session);
        log('MCP session initialized:', sessionId);
      },
      onsessionclosed: (sessionId) => {
        sessions.delete(sessionId);
        log('MCP session closed:', sessionId);
      },
    });
    const relay = new LocalRelayMcpServer({ bridge, serverVersion: '0.1.0' });
    session = { relay, transport };
    transport.onclose = () => {
      if (transport.sessionId) sessions.delete(transport.sessionId);
    };
    transport.onerror = (error) => console.error('[webmcp-demo] MCP transport error:', error);
    await relay.start();
    await relay.connect(transport);
    return session;
  }

  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || HOST}`);
      if (url.pathname === '/healthz') {
        json(res, 200, {
          ok: true,
          relayPort: bridge.port,
          relayMode: bridge.mode,
          sources: bridge.registry.listSources(),
          tools: bridge.registry.listTools().map((tool) => tool.name),
          mcpSessions: sessions.size,
        });
        return;
      }
      if (url.pathname === '/mcp') {
        if (!authorized(req)) {
          res.writeHead(401, { 'content-type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: 'unauthorized' }));
          return;
        }
        const sessionId = req.headers['mcp-session-id'];
        const sid = Array.isArray(sessionId) ? sessionId[0] : sessionId;
        let session = sid ? sessions.get(sid) : null;
        if (sid && !session) {
          json(res, 404, { error: 'unknown MCP session; initialize again' });
          return;
        }
        if (!session) {
          if ((req.method || '').toUpperCase() !== 'POST') {
            json(res, 400, { error: 'Mcp-Session-Id header is required' });
            return;
          }
          session = await createSession();
        }
        const webRequest = await toWebRequest(req);
        const webResponse = await session.transport.handleRequest(webRequest);
        await writeWebResponse(res, webResponse);
        return;
      }
      await serveStatic(req, res);
    } catch (error) {
      console.error('[webmcp-demo] request error:', error);
      if (!res.headersSent) json(res, 500, { error: String(error && error.message ? error.message : error) });
      else res.end();
    }
  });

  await new Promise((resolvePromise, reject) => {
    server.once('error', reject);
    server.listen(HTTP_PORT, HOST, resolvePromise);
  });

  log(`demo page: http://${HOST}:${HTTP_PORT}/demo/browser/`);
  log(`MCP endpoint: http://${HOST}:${HTTP_PORT}/mcp`);
  log(`relay websocket: ws://${HOST}:${bridge.port}`);
  if (AUTH_TOKEN) log('MCP bearer token authentication is enabled');

  const shutdown = async (signal) => {
    log(`received ${signal}, shutting down`);
    server.close();
    for (const session of sessions.values()) {
      try {
        await session.transport.close();
      } catch (error) {
        console.error('[webmcp-demo] failed to close MCP transport:', error);
      }
    }
    try {
      await bridge.stop();
    } finally {
      process.exit(0);
    }
  };
  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((error) => {
  console.error('[webmcp-demo] fatal:', error);
  process.exit(1);
});
