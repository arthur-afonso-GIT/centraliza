/** Tipos e validação de entrada; a filtragem de conteúdo é feita pela API. */
export type ParticipanteConversa = { id: number; nome: string };
export type ParticipanteMencionavel = ParticipanteConversa & { identificador: string };
export type MencaoMensagem = { usuario_id: number; inicio: number; fim: number };
export type CitacaoMensagem = { id: number; autor_nome: string; trecho: string };
export type AnexoConversa =
  | { id: number; removido: true }
  | { id: number; removido?: false; nome_original: string; tamanho: number; download_url: string };

export type MensagemConversa = {
  id: number;
  texto: string;
  criada_em: string;
  autor_id: number;
  autor_nome: string;
  anexo?: AnexoConversa | null;
  mencoes?: MencaoMensagem[];
  resposta_a?: CitacaoMensagem | null;
  versao?: number;
  editada_em?: string | null;
  removida_em?: string | null;
  alteravel_ate?: string;
};
export type ConversaFiltravel = {
  id: number;
  titulo: string;
  criada_em: string;
  atualizada_em: string;
  participantes: ParticipanteConversa[];
  mensagens: MensagemConversa[];
  ultima_mensagem_lida_id?: number;
  nao_lidas?: number;
  ultima_mensagem?: string | null;
  proximo_cursor?: string | null;
  cursor_alteracoes?: number;
  mensagens_alteradas?: MensagemConversa[];
  mencionaveis?: ParticipanteMencionavel[];
};
export type FiltrosConversa = {
  palavraChave?: string;
  dataInicio?: string;
  dataFim?: string;
  participanteId?: number | null;
};
export function filtrosValidos(filtros: FiltrosConversa): boolean {
  return !filtros.dataInicio || !filtros.dataFim || filtros.dataInicio <= filtros.dataFim;
}
