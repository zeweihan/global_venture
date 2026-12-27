import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

// Evaluate the service with in-memory settings and fetch; never open the database
// or load .env, and never make a network request.
const source = readFileSync(new URL('../server/services/llm.js', import.meta.url), 'utf8');
assert.ok(source.startsWith("import db from '../db.js';"));
const script = source.replace("import db from '../db.js';", '').replace(/^export /gm, '');

for (const [name, base, endpoint] of [
  ['default', undefined, 'https://openrouter.ai/api/v1/chat/completions'],
  ['empty uses default', '', 'https://openrouter.ai/api/v1/chat/completions'],
  ['configured base', 'https://example.invalid/api/v1', 'https://example.invalid/api/v1/chat/completions'],
  ['trim spaces and trailing slashes', '  https://example.invalid/api/v1///  ', 'https://example.invalid/api/v1/chat/completions'],
]) {
  test(`OpenRouter text and image routes: ${name}`, async () => {
    const requests = [];
    const settings = { llm_provider: 'openrouter', llm_model: 'fixture-model', system_prompt: 'Fixture only', image_enabled: 'true' };
    const env = { OPENROUTER_API_KEY: 'fixture-only' };
    if (base !== undefined) env.OPENROUTER_BASE_URL = base;
    const context = vm.createContext({
      process: { env },
      console: { log() {}, warn() {} },
      db: { prepare: () => ({ all: () => Object.entries(settings).map(([key, value]) => ({ key, value })) }) },
      fetch: async (url, options) => {
        requests.push({ url, options });
        const content = requests.length === 1
          ? JSON.stringify({ title: 'Fixture report', sections: [] })
          : 'data:image/png;base64,Zml4dHVyZQ==';
        return { ok: true, json: async () => ({ choices: [{ message: { content } }] }) };
      },
    });
    vm.runInContext(script, context);
    const report = await context.generateReport({ target_country: 'Fixture' });
    const image = await context.generateImage('Fixture only');
    assert.equal(report.title, 'Fixture report');
    assert.equal(image, 'data:image/png;base64,Zml4dHVyZQ==');
    assert.equal(requests.length, 2);
    for (const request of requests) {
      assert.equal(request.url, endpoint);
      assert.equal(request.options.method, 'POST');
      assert.equal(request.options.headers.Authorization, 'Bearer fixture-only');
    }
  });
}
