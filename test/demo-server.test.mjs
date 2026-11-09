import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = resolve(fileURLToPath(import.meta.url), '../..');
const HTTP_PORT = 19334;
const RELAY_PORT = 19333;
const BASE = `http://127.0.0.1:${HTTP_PORT}`;

const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));

async function waitForHealth(child, output) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (child.exitCode !== null) {
      throw new Error(`server exited before health check:\n${output()}`);
    }
    try {
      const response = await fetch(`${BASE}/healthz`);
      if (response.ok) return;
    } catch {
      // Not listening yet.
    }
    await sleep(100);
  }
  throw new Error(`server did not become healthy:\n${output()}`);
}

test('the demo server exposes a Streamable HTTP MCP endpoint', async (t) => {
  const child = spawn(process.execPath, ['demo/browser/server.mjs'], {
    cwd: REPO,
    env: {
      ...process.env,
      WEBMCP_HTTP_PORT: String(HTTP_PORT),
      WEBMCP_RELAY_PORT: String(RELAY_PORT),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', (chunk) => { output += chunk.toString(); });
  child.stderr.on('data', (chunk) => { output += chunk.toString(); });
  t.after(async () => {
    if (child.exitCode === null) child.kill('SIGTERM');
    await once(child, 'exit');
  });

  await waitForHealth(child, () => output);

  const headers = {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
  };
  const initialize = await fetch(`${BASE}/mcp`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'demo-server-test', version: '1.0.0' },
      },
    }),
  });
  assert.equal(initialize.status, 200);
  const sessionId = initialize.headers.get('mcp-session-id');
  assert.ok(sessionId, 'the server returns an MCP session id');
  const initialized = await initialize.json();
  assert.equal(initialized.result.serverInfo.name, 'webmcp-local-relay');

  const sessionHeaders = { ...headers, 'mcp-session-id': sessionId };
  await fetch(`${BASE}/mcp`, {
    method: 'POST',
    headers: sessionHeaders,
    body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
  });

  const listed = await fetch(`${BASE}/mcp`, {
    method: 'POST',
    headers: sessionHeaders,
    body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
  });
  assert.equal(listed.status, 200);
  const tools = await listed.json();
  const names = tools.result.tools.map((tool) => tool.name).sort();
  assert.deepEqual(names, ['webmcp_list_sources', 'webmcp_list_tools', 'webmcp_open_page']);
});
