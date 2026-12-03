import { useCallback, useEffect, useRef, useState } from 'react';
import { EVENTO_LEITURA_CHAT, obterNotificacoesChat, type ConversaNotificada } from '../lib/conversas';

const INTERVALO = 30000;
const MAXIMO_AVISOS = 3;

// A navegação recarrega a página; o último aviso exibido fica na sessão da aba.
function lerAvisado(chave: string) {
  try {
    const valor = window.sessionStorage.getItem(chave);
    return valor === null ? null : Number(valor);
  } catch { return null; }
}

function gravarAvisado(chave: string, id: number) {
  try { window.sessionStorage.setItem(chave, String(id)); } catch { /* sem armazenamento, só o contador */ }
}

export function useNotificacoesChat(usuarioId: number, alertar: boolean) {
  const [total, setTotal] = useState(0);
  const [avisos, setAvisos] = useState<ConversaNotificada[]>([]);
  const mencoesAvisadas = useRef(new Map<string, number>());

  useEffect(() => {
    const chave = `centraliza_chat_avisado_${usuarioId}`;
    let ativo = true;
    let timer: number | undefined;
    let controller: AbortController | null = null;

    async function consultar() {
      window.clearTimeout(timer);
      // Em segundo plano não consulta; retoma quando a aba volta a ficar visível.
      if (!ativo || document.visibilityState !== 'visible') return;
      controller?.abort();
      const pedido = new AbortController();
      controller = pedido;
      try {
        const dados = await obterNotificacoesChat(pedido.signal);
        if (!ativo || pedido.signal.aborted) return;
        setTotal(dados.total);
        const maior = Math.max(0, ...dados.conversas.map(item => item.ultima_mensagem.id));
        const avisado = lerAvisado(chave);
        // Menções ainda não lidas podem aparecer na primeira consulta. As demais seguem o aviso existente.
        const chaveMencao = (conversaId: number) => `${chave}_mencao_${conversaId}`;
        const mencoesNovas = alertar ? dados.conversas.filter(item => {
          const chaveDaConversa = chaveMencao(item.id);
          const ultimaMencao = mencoesAvisadas.current.get(chaveDaConversa) ?? lerAvisado(chaveDaConversa) ?? 0;
          return item.mencao && item.mencao.id > ultimaMencao;
        }).slice(0, MAXIMO_AVISOS) : [];
        for (const item of mencoesNovas) {
          const id = item.mencao!.id;
          const chaveDaConversa = chaveMencao(item.id);
          mencoesAvisadas.current.set(chaveDaConversa, id);
          gravarAvisado(chaveDaConversa, id);
        }
        const novas = avisado === null ? [] : dados.conversas.filter(item => item.ultima_mensagem.id > avisado);
        if (avisado === null || maior > avisado) gravarAvisado(chave, Math.max(maior, avisado ?? 0));
        setAvisos(atuais => {
          if (!alertar) return [];
          const porId = new Map(dados.conversas.map(item => [item.id, item]));
          const exibidos = new Map(mencoesNovas.map(item => [item.id, item]));
          for (const item of atuais) {
            const atual = porId.get(item.id);
            if (atual && !exibidos.has(item.id) && item.mencao && item.mencao.id === atual.mencao?.id) {
              exibidos.set(item.id, atual);
            }
          }
          const comuns = [...novas, ...atuais.filter(item => !item.mencao)];
          for (const item of comuns) {
            const atual = porId.get(item.id);
            if (atual && !exibidos.has(item.id)) {
              exibidos.set(item.id, { ...atual, mencao: undefined });
            }
          }
          return [...exibidos.values()].slice(0, MAXIMO_AVISOS);
        });
      } catch {
        // Falhas e sessão expirada mantêm o último contador; a sessão trata o redirecionamento.
      } finally {
        if (ativo && controller === pedido && document.visibilityState === 'visible') {
          timer = window.setTimeout(consultar, INTERVALO);
        }
      }
    }

    const aoMudarVisibilidade = () => { if (document.visibilityState === 'visible') void consultar(); };
    const aoLer = () => { void consultar(); };
    document.addEventListener('visibilitychange', aoMudarVisibilidade);
    window.addEventListener(EVENTO_LEITURA_CHAT, aoLer);
    void consultar();
    return () => {
      ativo = false;
      controller?.abort();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', aoMudarVisibilidade);
      window.removeEventListener(EVENTO_LEITURA_CHAT, aoLer);
    };
  }, [usuarioId, alertar]);

  const dispensar = useCallback((id: number) => setAvisos(atuais => atuais.filter(aviso => aviso.id !== id)), []);
  return { total, avisos, dispensar };
}
