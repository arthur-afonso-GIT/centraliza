import { extractVisibleFields } from './extractor.js';

const extensionApi = globalThis.browser ?? globalThis.chrome;
const send = document.getElementById('send');
const status = document.getElementById('status');

function isSupportedMockPage(value) {
  try {
    const url = new URL(value);
    return ['http://localhost:3000', 'https://centralizavisat.vercel.app'].includes(url.origin)
      && url.pathname.startsWith('/mock-sei/');
  } catch {
    return false;
  }
}

send.addEventListener('click', async () => {
  send.disabled = true;
  status.textContent = 'Lendo campos visíveis…';
  try {
    const [active] = await extensionApi.tabs.query({ active: true, currentWindow: true });
    if (!active?.id || !active.url || !isSupportedMockPage(active.url)) {
      throw new Error('Abra primeiro uma página fictícia do SEI no Centraliza.');
    }
    const [result] = await extensionApi.scripting.executeScript({ target: { tabId: active.id }, func: extractVisibleFields });
    const captured = result?.result;
    if (!captured || captured.version !== 1) throw new Error('Não foi possível ler os campos desta página.');
    status.textContent = 'Abrindo a revisão…';
    const response = await extensionApi.runtime.sendMessage({ type: 'open-capture', payload: captured, sourceUrl: active.url });
    if (!response?.ok) throw new Error(response?.error || 'Não foi possível abrir a revisão.');
    window.close();
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : 'Não foi possível enviar a captura.';
    send.disabled = false;
  }
});
