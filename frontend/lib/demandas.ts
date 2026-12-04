import { prazoParaApi } from './prazos';
import { ApiError, csrfToken } from './auth';

export type SegmentoDemanda = 'anteriores' | 'atrasadas' | 'pendentes' | 'aceitas' | 'andamento' | 'avaliacao' | 'correcao' | 'criticas' | 'alta_prioridade' | 'concluidas' | 'canceladas';
export type StatusDemanda = 'pendente' | 'aceita' | 'em_andamento' | 'aguardando_avaliacao' | 'em_correcao' | 'concluida' | 'cancelada';
export type DemandaResumo = { somente_leitura?: boolean; consulta_encerrada_em?: string; id: number; titulo: string; sei_numero: string; status: StatusDemanda; prioridade: 'baixa' | 'media' | 'alta'; prazo: string; critica: boolean; atrasada: boolean; responsavel: { id: number; nome: string } | null; equipes_ids: number[]; equipes: Array<{ id: number; nome: string }> };
export type PaginaDemandas = { count: number; next: string | null; previous: string | null; results: DemandaResumo[] };
export type EventoDemanda = { id: number; tipo: 'demanda_criada' | 'demanda_editada' | 'responsavel_alterado' | 'status_alterado' | 'comentario' | 'andamento' | 'anexo_adicionado' | 'anexo_removido'; autor: { id: number; nome: string }; criado_em: string; status_anterior: string; status_novo: string; texto: string; realizado: string; pendente: string };
export type DemandaDetalhe = Omit<DemandaResumo, 'status'> & { status: StatusDemanda; descricao: string; origem: string; criada_em: string; atualizada_em: string; historico: EventoDemanda[]; status_disponiveis?: Array<{ status: StatusDemanda; exige_texto: boolean }> };
export type AnexoDemanda = { id: number; nome_original: string; mime_type: string; tamanho: number; autor: { id: number; nome: string }; criado_em: string; download_url: string };
export type Inspetor = { id: number; nome: string };
export type DadosDemanda = { titulo: string; sei_numero: string; descricao: string; origem: string; prioridade: 'baixa' | 'media' | 'alta'; prazo: string; critica: boolean; responsavel_id: number | null; equipes_ids: number[] };
export type FiltrosDemandas = { seiNumero: string; responsavel: string; prazoDe: string; prazoAte: string; atrasada: boolean; semResponsavel: boolean };
export type PossivelDuplicidadeSei = { id: number; titulo: string; origem: string; sei_numero: string; acessivel: boolean };
export type SolicitacaoParticipacao = { id: number; demanda: { id: number; sei_numero: string; titulo: string; origem: string }; equipe: { id: number; nome: string }; status: 'pendente' | 'aprovada' | 'recusada'; solicitante: { id: number; nome: string }; criada_em: string; decidida_em: string | null };
export type CamposImportacaoSei = { sei_numero: string; assunto: string; tipo_processo: string; unidade: string; data_autuacao: string | null };
export type ImportacaoSei = { id: number; origem: 'texto' | 'extensao'; status: 'validada' | 'com_erros' | 'confirmada' | 'descartada'; campos: CamposImportacaoSei; avisos: string[]; erros: string[]; possiveis_duplicidades: PossivelDuplicidadeSei[]; demanda_id: number | null; criada_em: string; expira_em: string; confirmada_em: string | null };

async function resposta<T>(response: Response): Promise<T> {
  if (response.ok) return response.json() as Promise<T>;
  const body = await response.json().catch(() => ({})) as Record<string, string | string[]>;
  const primeira = Object.values(body).find(value => typeof value === 'string' || Array.isArray(value));
  throw new ApiError(response.status, body.detail as string ?? (Array.isArray(primeira) ? primeira[0] : primeira) ?? 'Não foi possível concluir a operação.');
}

export async function listarDemandas(segmento: SegmentoDemanda, page: number, filtros?: FiltrosDemandas, signal?: AbortSignal): Promise<PaginaDemandas> {
  if (segmento === 'anteriores') {
    const query = new URLSearchParams({ page: String(page), page_size: '4' });
    if (filtros?.seiNumero) query.set('sei_numero', filtros.seiNumero);
    return resposta<PaginaDemandas>(await fetch(`/api/demandas/consultas-anteriores/?${query}`, { credentials: 'same-origin', signal }));
  }
  const query = new URLSearchParams(segmento === 'atrasadas' ? { atrasada: 'true' } : segmento === 'pendentes' ? { status: 'pendente' } : segmento === 'aceitas' ? { status: 'aceita' } : segmento === 'andamento' ? { status: 'em_andamento' } : segmento === 'avaliacao' ? { status: 'aguardando_avaliacao' } : segmento === 'correcao' ? { status: 'em_correcao' } : segmento === 'concluidas' ? { status: 'concluida' } : segmento === 'canceladas' ? { status: 'cancelada' } : segmento === 'alta_prioridade' ? { prioridade: 'alta' } : { critica: 'true' });
  query.set('page', String(page)); query.set('page_size', '4');
  if (filtros?.responsavel) query.set('responsavel', filtros.responsavel);
  if (filtros?.seiNumero) query.set('sei_numero', filtros.seiNumero);
  if (filtros?.prazoDe) query.set('prazo_de', filtros.prazoDe);
  if (filtros?.prazoAte) query.set('prazo_ate', filtros.prazoAte);
  if (filtros?.atrasada) query.set('atrasada', 'true');
  if (filtros?.semResponsavel) query.set('sem_responsavel', 'true');
  const response = await fetch(`/api/demandas/?${query}`, { credentials: 'same-origin', signal });
  return resposta<PaginaDemandas>(response);
}

export async function obterDemanda(id: number, signal?: AbortSignal) {
  return resposta<DemandaDetalhe>(await fetch(`/api/demandas/${id}/`, { credentials: 'same-origin', signal }));
}

export async function alterarPrioridade(id: number, prioridade: DemandaResumo['prioridade']) {
  const token = await csrfToken();
  return resposta<DemandaDetalhe>(await fetch(`/api/demandas/${id}/prioridade/`, {
    method: 'PATCH', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-CSRFToken': token },
    body: JSON.stringify({ prioridade }),
  }));
}

export async function alterarStatus(id: number, status: StatusDemanda, texto = '') {
  const token = await csrfToken();
  return resposta<DemandaDetalhe>(await fetch(`/api/demandas/${id}/status/`, {
    method: 'PATCH', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-CSRFToken': token },
    body: JSON.stringify({ status, texto }),
  }));
}

export async function adicionarComentario(id: number, texto: string) {
  const token = await csrfToken();
  return resposta<EventoDemanda>(await fetch(`/api/demandas/${id}/historico/`, {
    method: 'POST', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-CSRFToken': token },
    body: JSON.stringify({ texto }),
  }));
}

export async function registrarAndamento(id: number, realizado: string, pendente: string) {
  const token = await csrfToken();
  return resposta<DemandaDetalhe>(await fetch(`/api/demandas/${id}/andamentos/`, {
    method: 'POST', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-CSRFToken': token },
    body: JSON.stringify({ realizado, pendente }),
  }));
}

export async function listarInspetores(signal?: AbortSignal) {
  const response = await fetch('/api/usuarios/inspetores/', { credentials: 'same-origin', signal });
  return resposta<{ resultados: Inspetor[] }>(response).then(data => data.resultados);
}

export async function listarDemandasParaAgenda(signal?: AbortSignal) {
  const response = await fetch('/api/demandas/?page=1&page_size=50', { credentials: 'same-origin', signal });
  return resposta<PaginaDemandas>(response).then(data => data.results);
}

export async function salvarDemanda(dados: DadosDemanda, id?: number, atualizadaEm?: string, prazoOriginal?: string) {
  const token = await csrfToken();
  const payload: Partial<DadosDemanda> & { atualizada_em?: string } = { ...dados, prazo: prazoParaApi(dados.prazo), atualizada_em: atualizadaEm };
  if (!id && payload.equipes_ids?.length === 0) delete payload.equipes_ids;
  if (id && dados.prazo === prazoOriginal) delete payload.prazo;
  return resposta<DemandaDetalhe>(await fetch(id ? `/api/demandas/${id}/` : '/api/demandas/', {
    method: id ? 'PATCH' : 'POST', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-CSRFToken': token },
    body: JSON.stringify(payload),
  }));
}

export async function verificarNumeroSei(numero: string, signal?: AbortSignal) {
  const query = new URLSearchParams({ sei_numero: numero });
  const response = await fetch(`/api/demandas/verificar-sei/?${query}`, { credentials: 'same-origin', signal });
  return resposta<{ numero_normalizado: string; resultados: PossivelDuplicidadeSei[] }>(response);
}

export async function solicitarParticipacao(demandaId: number) {
  const token = await csrfToken();
  return resposta<SolicitacaoParticipacao>(await fetch(`/api/demandas/${demandaId}/solicitacoes/`, {
    method: 'POST', credentials: 'same-origin', headers: { 'X-CSRFToken': token },
  }));
}

export async function listarSolicitacoes(visao: 'recebidas' | 'minhas', signal?: AbortSignal) {
  return resposta<{ resultados: SolicitacaoParticipacao[] }>(await fetch(`/api/demandas/solicitacoes/?visao=${visao}`, { credentials: 'same-origin', signal })).then(data => data.resultados);
}

export async function decidirParticipacao(id: number, decisao: 'aprovar' | 'recusar') {
  const token = await csrfToken();
  return resposta<SolicitacaoParticipacao>(await fetch(`/api/demandas/solicitacoes/${id}/decisao/`, {
    method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-CSRFToken': token }, body: JSON.stringify({ decisao }),
  }));
}

export async function criarPreviaSei(texto: string) {
  const token = await csrfToken();
  return resposta<ImportacaoSei>(await fetch('/api/importacoes/sei/', {
    method: 'POST', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-CSRFToken': token },
    body: JSON.stringify({ texto }),
  }));
}

export async function atualizarPreviaSei(id: number, campos: CamposImportacaoSei) {
  const token = await csrfToken();
  return resposta<ImportacaoSei>(await fetch(`/api/importacoes/sei/${id}/`, {
    method: 'PATCH', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-CSRFToken': token },
    body: JSON.stringify(campos),
  }));
}

export async function confirmarPreviaSei(id: number, dados: DadosDemanda) {
  const token = await csrfToken();
  return resposta<DemandaDetalhe>(await fetch(`/api/importacoes/sei/${id}/confirmar/`, {
    method: 'POST', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-CSRFToken': token },
    body: JSON.stringify({ ...dados, prazo: prazoParaApi(dados.prazo) }),
  }));
}

export async function descartarPreviaSei(id: number) {
  const token = await csrfToken();
  const response = await fetch(`/api/importacoes/sei/${id}/`, {
    method: 'DELETE', credentials: 'same-origin', headers: { 'X-CSRFToken': token },
  });
  if (!response.ok) await resposta<never>(response);
}

export async function listarAnexos(id: number, signal?: AbortSignal) {
  return resposta<{ resultados: AnexoDemanda[] }>(await fetch(`/api/demandas/${id}/anexos/`, { credentials: 'same-origin', signal })).then(data => data.resultados);
}

export async function enviarAnexo(id: number, arquivo: File) {
  const token = await csrfToken();
  const data = new FormData();
  data.append('arquivo', arquivo);
  return resposta<AnexoDemanda>(await fetch(`/api/demandas/${id}/anexos/`, {
    method: 'POST', credentials: 'same-origin', headers: { 'X-CSRFToken': token }, body: data,
  }));
}

export async function excluirAnexo(demandaId: number, anexoId: number) {
  const token = await csrfToken();
  const response = await fetch(`/api/demandas/${demandaId}/anexos/${anexoId}/`, {
    method: 'DELETE', credentials: 'same-origin', headers: { 'X-CSRFToken': token },
  });
  if (!response.ok) await resposta<never>(response);
}

export async function alterarPrazo(id: number, prazo: string, atualizadaEm?: string) {
  const token = await csrfToken();
  return resposta<DemandaDetalhe>(await fetch(`/api/demandas/${id}/prazo/`, {
    method: 'PATCH', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-CSRFToken': token },
    body: JSON.stringify({ prazo: prazoParaApi(prazo), atualizada_em: atualizadaEm }),
  }));
}
