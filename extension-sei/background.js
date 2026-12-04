const extensionApi = globalThis.browser ?? globalThis.chrome;
const ALLOWED_ORIGINS = new Set([
  'http://localhost:3000',
  'https://centralizavisat.vercel.app',
]);

function getCentralizaOrigin(sourceUrl) {
  let url;
  try {
    url = new URL(sourceUrl);
  } catch {
    throw new Error('Esta página não é um exemplo SEI autorizado.');
  }
  if (!ALLOWED_ORIGINS.has(url.origin) || !url.pathname.startsWith('/mock-sei/')) {
    throw new Error('Esta página não é um exemplo SEI autorizado.');
  }
  return url.origin;
}

function awaitComplete(tabId) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => finish(new Error('A aba do Centraliza demorou para abrir.')), 15000);
    function finish(error) {
      clearTimeout(timeout);
      extensionApi.tabs.onUpdated.removeListener(updated);
      if (error) reject(error); else resolve();
    }
    function updated(id, change) { if (id === tabId && change.status === 'complete') finish(); }
    extensionApi.tabs.onUpdated.addListener(updated);
    extensionApi.tabs.get(tabId).then(tab => { if (tab.status === 'complete') finish(); }).catch(finish);
  });
}

async function openCapture(payload, sourceUrl) {
  if (payload?.version !== 1 || typeof payload.sei_numero !== 'string' || typeof payload.origem !== 'string') {
    throw new Error('Os campos capturados são inválidos.');
  }
  const origin = getCentralizaOrigin(sourceUrl);
  const safe = { version: 1, sei_numero: payload.sei_numero.slice(0, 80), origem: payload.origem.slice(0, 200), aviso: typeof payload.aviso === 'string' ? payload.aviso.slice(0, 300) : '' };
  const tab = await extensionApi.tabs.create({ url: `${origin}/captura-sei`, active: true });
  if (!tab.id) throw new Error('Não foi possível abrir a aba de revisão.');
  await awaitComplete(tab.id);
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await extensionApi.scripting.executeScript({
        target: { tabId: tab.id },
        func: value => {
          sessionStorage.setItem('centraliza:captura-sei:v1', JSON.stringify(value));
          window.dispatchEvent(new Event('centraliza:captura-sei'));
        },
        args: [safe],
      });
      return;
    } catch (error) {
      if (attempt === 4) throw error;
      await new Promise(resolve => setTimeout(resolve, 200));
    }
  }
}

extensionApi.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'open-capture') return false;
  openCapture(message.payload, message.sourceUrl)
    .then(() => sendResponse({ ok: true }))
    .catch(error => sendResponse({ ok: false, error: error instanceof Error ? error.message : 'Não foi possível abrir a revisão.' }));
  return true;
});
