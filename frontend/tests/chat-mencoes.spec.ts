import { expect, test } from '@playwright/test';
import type { MencaoMensagem, MensagemConversa } from '../lib/conversas-filtros';
import { entrarComo, instalarApi } from './support/api';

test.use({ hasTouch: true });

test('seleciona homônimos por teclado e toque e conserva o ID no reenvio', async ({ page }) => {
  await instalarApi(page);
  const base = { criada_em: '2026-11-25T12:00:00Z', autor_id: 2, autor_nome: 'Inspetor de teste' };
  const conversa = {
    id: 9, titulo: 'Vistorias', criada_em: base.criada_em, atualizada_em: base.criada_em,
    participantes: [{ id: 2, nome: 'Inspetor de teste' }, { id: 10, nome: 'Bia' }, { id: 11, nome: 'Bia' }],
    mencionaveis: [{ id: 10, nome: 'Bia', identificador: 'bia.um' }, { id: 11, nome: 'Bia', identificador: 'bia.dois' }],
  };
  const mensagens: MensagemConversa[] = [];
  const envios: Array<{ texto: string; client_id: string; mencoes: MencaoMensagem[] }> = [];
  await page.route('**/api/conversas/**', async route => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/api/conversas/membros/') return route.fulfill({ json: { resultados: [] } });
    if (pathname === '/api/conversas/') return route.fulfill({ json: { resultados: [conversa] } });
    if (pathname.endsWith('/mensagens/') && route.request().method() === 'POST') {
      const dados = route.request().postDataJSON() as typeof envios[number];
      envios.push(dados);
      if (envios.length === 1) return route.abort();
      const mensagem = { ...base, id: envios.length, texto: dados.texto, mencoes: dados.mencoes };
      mensagens.push(mensagem);
      return route.fulfill({ json: mensagem });
    }
    return route.fulfill({ json: { ...conversa, mensagens } });
  });

  await entrarComo(page, 'inspetor');
  await page.goto('/chats');
  await page.getByRole('button', { name: /Vistorias/ }).click();
  const campo = page.getByLabel('Mensagem', { exact: true });
  await campo.fill('📎 @Bi');
  const opcoes = page.getByRole('listbox', { name: 'Participantes para mencionar' });
  await expect(opcoes.getByRole('option')).toHaveCount(2);
  await campo.press('ArrowDown');
  await campo.press('Enter');
  await expect(campo).toHaveValue('📎 @Bia ');
  await page.getByRole('button', { name: 'Enviar mensagem' }).click();
  await expect(page.getByRole('alert')).toContainText('Seu texto foi preservado');
  await expect(campo).toHaveValue('📎 @Bia ');
  await page.getByRole('button', { name: 'Tentar enviar novamente' }).click();
  await expect(page.locator('mark')).toHaveText('@Bia');
  expect(envios[1]).toEqual(envios[0]);
  expect(envios[0].mencoes).toEqual([{ usuario_id: 11, inicio: 2, fim: 6 }]);

  await page.setViewportSize({ width: 390, height: 844 });
  await campo.fill('@Bi');
  await opcoes.getByRole('option', { name: /bia\.um/ }).tap();
  await page.getByRole('button', { name: 'Enviar mensagem' }).tap();
  await expect.poll(() => envios.at(-1)?.mencoes[0].usuario_id).toBe(10);
});
