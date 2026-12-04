import assert from 'node:assert/strict';
import test from 'node:test';

test('entrega somente à nova aba criada para a captura', async () => {
  let listener;
  const created = [];
  const injections = [];
  const values = new Map();
  globalThis.chrome = {
    runtime: { onMessage: { addListener: callback => { listener = callback; } } },
    tabs: {
      create: async options => { created.push(options.url); return { id: created.length + 71 }; },
      get: async id => ({ id, status: 'complete' }),
      onUpdated: { addListener() {}, removeListener() {} },
    },
    scripting: { executeScript: async options => {
      injections.push(options.target.tabId);
      globalThis.sessionStorage = { setItem: (key, value) => values.set(key, value) };
      globalThis.window = { dispatchEvent() {} };
      globalThis.Event = class {};
      options.func(...options.args);
    } },
  };
  await import('./background.js');
  const send = message => new Promise(resolve => {
    const held = listener(message, {}, resolve);
    assert.equal(held, true);
  });
  const payload = { version: 1, sei_numero: 'SEI-001', origem: 'Sindicato' };
  assert.deepEqual(await send({
    type: 'open-capture',
    payload,
    sourceUrl: 'https://centralizavisat.vercel.app/mock-sei/processo.html',
  }), { ok: true });
  assert.deepEqual(created, ['https://centralizavisat.vercel.app/captura-sei']);
  assert.deepEqual(injections, [72]);
  assert.deepEqual(JSON.parse(values.get('centraliza:captura-sei:v1')), { version: 1, sei_numero: 'SEI-001', origem: 'Sindicato', aviso: '' });
  assert.deepEqual(await send({
    type: 'open-capture',
    payload,
    sourceUrl: 'http://localhost:3000/mock-sei/documento.html',
  }), { ok: true });
  assert.deepEqual(created, [
    'https://centralizavisat.vercel.app/captura-sei',
    'http://localhost:3000/captura-sei',
  ]);
  assert.deepEqual(injections, [72, 73]);
  assert.deepEqual(await send({
    type: 'open-capture',
    payload,
    sourceUrl: 'https://example.com/mock-sei/processo.html',
  }), { ok: false, error: 'Esta página não é um exemplo SEI autorizado.' });
  assert.equal(created.length, 2);
});
