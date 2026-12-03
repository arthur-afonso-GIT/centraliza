import { expect, test } from '@playwright/test';
import type { MensagemConversa } from '../lib/conversas-filtros';
import { entrarComo, instalarApi } from './support/api';

test('preserva a citação no reenvio e abre a mensagem original paginada', async ({ page }, testInfo) => {
  await instalarApi(page);
  const base = { criada_em: '2026-11-25T12:00:00Z', autor_id: 1, autor_nome: 'Gestor de teste' };
  const antiga = { ...base, id: 1, texto: 'Orientação antiga' };
  const recente: MensagemConversa = { ...base, id: 2, texto: 'Orientação recente', resposta_a: { id: 1, autor_nome: base.autor_nome, trecho: antiga.texto } };
  const participantes = [{ id: 1, nome: base.autor_nome }, { id: 2, nome: 'Inspetor de teste' }];
  const conversa = { id: 7, titulo: 'Inspeção de rotina', criada_em: base.criada_em, atualizada_em: base.criada_em, participantes, ultima_mensagem: recente.texto };
  const mensagens = [recente];
  const envios: Array<{ client_id: string; resposta_a_id: number; texto: string }> = [];
  await page.route('**/api/conversas/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/conversas/membros/') return route.fulfill({ json: { resultados: [] } });
    if (url.pathname === '/api/conversas/') return route.fulfill({ json: { resultados: [conversa] } });
    if (route.request().method() === 'POST') {
      if (route.request().headers()['content-type']?.startsWith('multipart/form-data')) {
        const multipart = route.request().postData() ?? '';
        expect(multipart).toContain('name="resposta_a_id"\r\n\r\n2\r\n');
        expect(multipart).toContain('name="arquivo"; filename="resposta.pdf"');
        const anexada: MensagemConversa = { ...base, id: 4, texto: '', resposta_a: { id: 2, autor_nome: base.autor_nome, trecho: recente.texto }, anexo: { id: 1, nome_original: 'resposta.pdf', tamanho: 12, download_url: '/api/conversas/7/anexos/1/' } };
        mensagens.push(anexada);
        return route.fulfill({ json: anexada });
      }
      const dados = route.request().postDataJSON() as typeof envios[number];
      envios.push(dados);
      if (envios.length === 1) {
        mensagens.push({ ...base, id: 3, texto: dados.texto, resposta_a: { id: 2, autor_nome: base.autor_nome, trecho: recente.texto } });
        return route.abort();
      }
      return route.fulfill({ json: mensagens[1] });
    }
    return route.fulfill({ json: { ...conversa, mensagens: url.searchParams.get('ancora') === '1' ? [antiga] : mensagens } });
  });
  await entrarComo(page, 'inspetor');
  await page.goto('/chats');
  await page.getByRole('button', { name: /Inspeção de rotina/ }).click();
  const msg = page.locator('[data-mensagem-id="2"]');
  const resposta = page.getByLabel('Mensagem', { exact: true });
  await resposta.fill('Vou confirmar o horário');
  await msg.getByRole('button', { name: 'Responder' }).click();
  await page.getByRole('button', { name: 'Cancelar resposta' }).click();
  await expect(resposta).toHaveValue('Vou confirmar o horário');
  await msg.getByRole('button', { name: 'Responder' }).click();
  await page.getByRole('button', { name: 'Enviar mensagem' }).click();
  await expect(page.getByRole('alert')).toContainText('Seu texto foi preservado');
  await expect(page.getByText('Respondendo a Gestor de teste')).toBeVisible();
  await page.getByRole('button', { name: 'Tentar enviar novamente' }).click();
  await expect(page.getByRole('list', { name: 'Mensagens' }).getByText('Vou confirmar o horário', { exact: true })).toHaveCount(1);
  expect(envios).toHaveLength(2);
  expect(envios[0].resposta_a_id).toBe(2);
  expect(envios[1]).toEqual(envios[0]);

  await page.reload();
  await page.getByRole('button', { name: /Inspeção de rotina/ }).click();
  await expect(page.locator('[data-mensagem-id="3"]').getByRole('button', { name: 'Ir à mensagem de Gestor de teste' })).toBeVisible();
  await expect(resposta).toBeInViewport({ ratio: 1 });
  if (process.env.CENTRALIZA_CHAT_VISUAL) await page.screenshot({ path: testInfo.outputPath('chat-desktop.png') });
  await msg.getByRole('button', { name: 'Ir à mensagem de Gestor de teste' }).click();
  await expect(page.locator('[data-mensagem-id="1"]')).toBeFocused();
  await page.getByRole('button', { name: 'Voltar às mensagens recentes' }).click();
  await expect(msg).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Voltar para conversas' }).click();
  await expect(page.getByRole('button', { name: /Inspeção de rotina/ })).toBeVisible();
  if (process.env.CENTRALIZA_CHAT_VISUAL) await page.screenshot({ path: testInfo.outputPath('chat-celular.png') });
  await page.getByRole('button', { name: /Inspeção de rotina/ }).click();
  await expect(resposta).toBeInViewport({ ratio: 1 });
  if (process.env.CENTRALIZA_CHAT_VISUAL) await page.screenshot({ path: testInfo.outputPath('chat-celular-conversa.png') });
  await msg.getByRole('button', { name: 'Responder' }).click();
  await page.getByLabel(/Anexar arquivo/).setInputFiles({ name: 'resposta.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n') });
  await page.getByRole('button', { name: 'Enviar mensagem' }).click();
  const anexada = page.locator('[data-mensagem-id="4"]');
  await expect(anexada.getByRole('link', { name: 'resposta.pdf' })).toBeVisible();
  await expect(anexada.getByRole('button', { name: 'Ir à mensagem de Gestor de teste' })).toBeVisible();
});
