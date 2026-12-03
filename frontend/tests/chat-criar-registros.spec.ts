import { expect, test, type Page } from '@playwright/test';
import { entrarComo, instalarApi } from './support/api';

const textoPrivado = 'Organizar visita às 14h com toda a equipe.';
const inicio = '2026-09-25T09:00:00-03:00';
const fim = '2026-09-25T10:00:00-03:00';

async function abrirChat(page: Page, perfil: 'gestor' | 'inspetor') {
  await instalarApi(page);
  const base = { id: 7, titulo: 'Orientações da equipe', criada_em: inicio, atualizada_em: inicio,
    participantes: [{ id: 1, nome: 'Gestor de teste' }, { id: 2, nome: 'Inspetor de teste' }] };
  await page.route('**/api/conversas/**', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/conversas/') return route.fulfill({ json: { resultados: [base] } });
    if (path === '/api/conversas/7/') return route.fulfill({ json: {
      ...base, mensagens: [{ id: 9, texto: textoPrivado, criada_em: inicio, autor_id: 1, autor_nome: 'Gestor de teste' }],
    } });
    return route.fallback();
  });
  await entrarComo(page, perfil);
  await page.goto('/chats');
  await page.getByRole('button', { name: /Orientações da equipe/ }).click();
  await expect(page.getByText(textoPrivado)).toBeVisible();
}

async function menu(page: Page, nome: string) {
  await page.getByRole('button', { name: 'Ações da mensagem' }).click();
  await page.getByRole('menuitem', { name: nome }).click();
  return page.getByRole('dialog');
}

test('gestor confirma compromisso com horários e convidados escolhidos e abre o dia na agenda', async ({ page }) => {
  await abrirChat(page, 'gestor');
  const escritos: Record<string, unknown>[] = [];
  await page.route('**/api/compromissos/**', async route => {
    if (route.request().method() === 'POST') {
      escritos.push(route.request().postDataJSON());
      return route.fulfill({ status: 201, json: { ...escritos.at(-1), id: 42 } });
    }
    return route.fulfill({ json: { results: escritos.map(item => ({
      ...item, id: 42, participantes: [{ id: 2, nome: 'Inspetor de teste' }], demanda: null,
    })) } });
  });
  const modal = await menu(page, 'Criar compromisso');
  await expect(modal.getByLabel('Título')).toHaveValue('');
  await expect(modal.getByLabel('Início')).toHaveValue('');
  await expect(modal.getByLabel('Fim')).toHaveValue('');
  await expect(modal.getByLabel('Inspetor de teste')).not.toBeChecked();
  await expect(modal.getByRole('checkbox', { name: 'Incluir trecho da mensagem na descrição' })).not.toBeChecked();
  await modal.getByRole('button', { name: 'Voltar' }).click();
  await expect(modal).toHaveCount(0);
  expect(escritos).toHaveLength(0);

  await menu(page, 'Criar compromisso');
  await modal.getByLabel('Título').fill('Vistoria confirmada');
  await modal.getByLabel('Início').fill('2026-09-25T09:00');
  await modal.getByLabel('Fim').fill('2026-09-25T08:00');
  await modal.getByLabel('Inspetor de teste').check();
  await modal.getByRole('button', { name: 'Salvar compromisso' }).click();
  await expect(modal.getByRole('alert')).toContainText('O fim deve ser posterior ao início.');
  expect(escritos).toHaveLength(0);
  await modal.getByLabel('Fim').fill('2026-09-25T10:00');
  await modal.getByRole('checkbox', { name: 'Incluir trecho da mensagem na descrição' }).check();
  await modal.getByRole('button', { name: 'Salvar compromisso' }).click();
  await expect(page.getByRole('link', { name: 'Abrir compromisso na agenda' })).toHaveAttribute('href', '/agenda?data=2026-09-25&compromisso=42');
  expect(escritos).toHaveLength(1);
  expect(escritos[0]).toMatchObject({ inicio, fim, participante_ids: [2], descricao: textoPrivado });
  await page.getByRole('link', { name: 'Abrir compromisso na agenda' }).click();
  await expect(page.locator('#compromisso-42')).toBeFocused();
  await expect(page.locator('#compromisso-42')).toContainText('Vistoria confirmada');
});

test('demanda iniciada no chat mantém a checagem SEI e não copia trecho sem seleção', async ({ page }) => {
  await abrirChat(page, 'gestor');
  const escritos: Record<string, unknown>[] = [];
  await page.route('**/api/demandas/', async route => {
    if (route.request().method() !== 'POST') return route.fallback();
    escritos.push(route.request().postDataJSON());
    return route.fulfill({ status: 201, json: { ...escritos.at(-1), id: 43 } });
  });
  const modal = await menu(page, 'Criar demanda');
  await modal.getByLabel('Título').fill('Demanda revisada');
  const sei = modal.getByLabel('Número do processo SEI');
  await sei.fill('PROCESSO-FICTICIO-001');
  await sei.blur();
  await expect(modal.getByText('Demanda já cadastrada')).toBeVisible();
  expect(escritos).toHaveLength(0);
  await sei.fill('98765.432109/2026-18');
  await modal.getByLabel('Prazo (horário de Fortaleza)').fill('2026-09-25T10:00');
  await modal.getByRole('button', { name: 'Salvar demanda' }).click();
  await expect(page.getByRole('link', { name: 'Abrir demanda' })).toHaveAttribute('href', '/demandas/43');
  expect(escritos).toHaveLength(1);
  expect(escritos[0]).toMatchObject({ descricao: '' });
});

test('inspetor não recebe os atalhos de criação no chat', async ({ page }) => {
  await abrirChat(page, 'inspetor');
  await expect(page.getByRole('button', { name: 'Ações da mensagem' })).toHaveCount(0);
});
