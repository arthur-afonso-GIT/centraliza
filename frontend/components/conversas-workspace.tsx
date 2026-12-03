'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type SyntheticEvent } from 'react';
import { ArrowLeft, MessageSquare, Paperclip, Plus, RefreshCw, Send, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { ApiError, type User } from '../lib/auth';
import { EVENTO_LEITURA_CHAT, criarConversa, enviarMensagem, listarConversas, listarMembrosChat, obterConversa, removerAnexoConversa } from '../lib/conversas';
import { filtrosValidos, type CitacaoMensagem, type FiltrosConversa, type MencaoMensagem, type ConversaFiltravel, type MensagemConversa, type ParticipanteConversa } from '../lib/conversas-filtros';
import { aplicarLeitura, conciliarLeituras } from '../lib/conversas-leitura';
import { useConversaLeitura } from '../hooks/use-conversa-leitura';
import ConversasFiltros from './conversas-filtros';
import AcoesMensagemChat from './acoes-mensagem-chat';
import ChatCriarRegistro, { type RegistroCriadoNoChat } from './chat-criar-registro';
import CompositorMencoes from './compositor-mencoes';
import TextoMensagemChat from './texto-mensagem-chat';
import { serializarMencoes } from '../lib/mencoes-chat';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from './ui/alert-dialog';

const horario = (value: string) => new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Fortaleza',
}).format(new Date(value));

function trechoMensagem(mensagem: MensagemConversa): string {
  if (mensagem.removida_em) return 'Mensagem removida';
  const caracteres = [...mensagem.texto];
  return caracteres.length > 160 ? caracteres.slice(0, 160).join('') + '…' : mensagem.texto || 'Anexo';
}

function versaoMaisRecente(anterior: MensagemConversa | undefined, nova: MensagemConversa): MensagemConversa {
  if (!anterior) return nova;
  if ((anterior.versao ?? 0) > (nova.versao ?? 0)) return anterior;
  return anterior.anexo?.removido && !nova.removida_em ? { ...nova, anexo: anterior.anexo } : nova;
}

function combinarConversa(atual: ConversaFiltravel, nova: ConversaFiltravel, usuarioId: number): ConversaFiltravel {
  // Uma leitura iniciada antes de um envio pode chegar depois da confirmação.
  const mensagens = new Map(atual.mensagens.map(message => [message.id, message]));
  nova.mensagens.forEach(message => {
    mensagens.set(message.id, versaoMaisRecente(mensagens.get(message.id), message));
  });
  const combinada = {
    ...nova,
    atualizada_em: atual.atualizada_em > nova.atualizada_em ? atual.atualizada_em : nova.atualizada_em,
    mensagens: [...mensagens.values()].sort((a, b) => a.criada_em.localeCompare(b.criada_em) || a.id - b.id),
  };
  // A leitura confirmada localmente não regride com uma resposta mais antiga.
  return aplicarLeitura(combinada, atual.ultima_mensagem_lida_id ?? 0, usuarioId);
}

export default function ConversasWorkspace({ user }: { user: User }) {
  const router = useRouter();
  const [conversas, setConversas] = useState<ConversaFiltravel[] | null>(null);
  const [filtros, setFiltros] = useState<FiltrosConversa>({});
  const [pesquisando, setPesquisando] = useState(false);
  const [cursorLista, setCursorLista] = useState<string | null>(null);
  const [listaExpandida, setListaExpandida] = useState(false);
  const [maisConversas, setMaisConversas] = useState(false);
  const consultaAtual = useRef(0);
  const [aberta, setAberta] = useState<ConversaFiltravel | null>(null);
  const [registroCriado, setRegistroCriado] = useState<(RegistroCriadoNoChat & { conversaId: number }) | null>(null);
  const [buscaHistorico, setBuscaHistorico] = useState('');
  const [buscaAplicada, setBuscaAplicada] = useState('');
  const [ancoraHistorico, setAncoraHistorico] = useState<number | null>(null);
  const focoMensagem = useRef<number | null>(null);
  const [mencaoAberta, setMencaoAberta] = useState<number | null>(null);
  const [cursorHistorico, setCursorHistorico] = useState<string | null>(null);
  const [maisMensagens, setMaisMensagens] = useState(false);
  const historicoVersao = useRef(0);
  const prepend = useRef<{ height: number; top: number } | null>(null);
  const [membros, setMembros] = useState<ParticipanteConversa[] | null>(null);
  const [erroMembros, setErroMembros] = useState(false);
  const [selecionadaId, setSelecionadaId] = useState<number | null>(null);
  const [mostrarConversa, setMostrarConversa] = useState(false);
  const [criando, setCriando] = useState(false);
  const [titulo, setTitulo] = useState('');
  const [participanteIds, setParticipanteIds] = useState<number[]>([]);
  // Draft and retry identity belong to the conversation, including after switching threads.
  const [rascunhos, setRascunhos] = useState<Record<number, string>>({});
  const [mencoesRascunho, setMencoesRascunho] = useState<Record<number, MencaoMensagem[]>>({});
  const [citacoes, setCitacoes] = useState<Record<number, CitacaoMensagem | null>>({});
  const [arquivos, setArquivos] = useState<Record<number, File | undefined>>({});
  const [removendoAnexo, setRemovendoAnexo] = useState<number | null>(null);
  const envios = useRef<Record<number, { texto: string; arquivo?: File; respostaA?: number; mencoes: string; clientId: string }>>({});
  const envioEmCurso = useRef(false);
  const [enviandoId, setEnviandoId] = useState<number | null>(null);
  const [errosEnvio, setErrosEnvio] = useState<Record<number, string>>({});
  const [estadoAtualizacao, setEstadoAtualizacao] = useState('');
  const [erroAtualizacao, setErroAtualizacao] = useState('');
  const atualizarRef = useRef<() => void>(() => {});
  // Guarda alterações mesmo quando a página antiga ainda está em trânsito.
  const alteracoesConhecidas = useRef(new Map<number, MensagemConversa>());
  const listaRef = useRef<HTMLOListElement>(null);
  const noFim = useRef(true);
  const [novasMensagens, setNovasMensagens] = useState(false);
  const ultimaMensagem = useRef<number | undefined>(undefined);
  const rascunho = selecionadaId === null ? '' : rascunhos[selecionadaId] ?? '';
  const mencoes = selecionadaId === null ? [] : mencoesRascunho[selecionadaId] ?? [];
  const arquivo = selecionadaId === null ? undefined : arquivos[selecionadaId];
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const [tentativa, setTentativa] = useState(0);
  const criacoesLocais = useRef(0);
  const confirmarLeitura = useCallback((id: number, cursor: number, naoLidas?: number) => {
    setConversas(items => items?.map(c => c.id === id ? aplicarLeitura(c, cursor, user.id, naoLidas) : c) ?? null);
    setAberta(c => c?.id === id ? aplicarLeitura(c, cursor, user.id, naoLidas) : c);
    window.dispatchEvent(new Event(EVENTO_LEITURA_CHAT));
  }, [user.id]);

  useEffect(() => {
    const controller = new AbortController();
    const versao = ++consultaAtual.current;
    const timer = window.setTimeout(() => {
      setCursorLista(null); setListaExpandida(false);
      if (!filtrosValidos(filtros)) { setConversas([]); setPesquisando(false); return; }
      setPesquisando(true);
      listarConversas(controller.signal, filtros)
        .then(page => {
          if (controller.signal.aborted || versao !== consultaAtual.current) return;
          setConversas(anteriores => conciliarLeituras(anteriores, page.resultados, user.id)); setCursorLista(page.proximo_cursor ?? null); setErro('');
        })
        .catch((reason: unknown) => {
          if (controller.signal.aborted) return;
          if (reason instanceof ApiError && reason.status === 401) router.replace('/login');
          else setErro('Não foi possível carregar as conversas. Tente novamente.');
        }).finally(() => { if (!controller.signal.aborted) setPesquisando(false); });
    }, filtros.palavraChave ? 300 : 0);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [router, tentativa, filtros, user.id]);

  // O filtro usa os integrantes, mas a lista de conversas não depende dessa consulta.
  useEffect(() => {
    const controller = new AbortController();
    listarMembrosChat(controller.signal)
      .then(team => { if (!controller.signal.aborted) { setMembros(team); setErroMembros(false); } })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        if (reason instanceof ApiError && reason.status === 401) router.replace('/login');
        else setErroMembros(true);
      });
    return () => controller.abort();
  }, [criando, router]);

  async function carregarConversas() {
    if (!cursorLista || maisConversas || pesquisando) return;
    const versao = consultaAtual.current;
    setMaisConversas(true);
    try {
      const page = await listarConversas(AbortSignal.timeout(15000), { ...filtros, cursor: cursorLista });
      if (versao !== consultaAtual.current) return;
      setConversas(items => [...new Map([...(items ?? []), ...page.resultados].map(c => [c.id, c])).values()]);
      setCursorLista(page.proximo_cursor); setListaExpandida(true); setErro('');
    } catch { if (versao === consultaAtual.current) setErro('Não foi possível carregar mais conversas. Tente novamente.'); }
    finally { setMaisConversas(false); }
  }

  useEffect(() => {
    const parametros = new URLSearchParams(window.location.search);
    const alvo = Number(parametros.get('conversa'));
    if (!Number.isSafeInteger(alvo) || alvo <= 0) return;
    const mensagemId = Number(parametros.get('mensagem'));
    const ancora = Number.isSafeInteger(mensagemId) && mensagemId > 0 ? mensagemId : null;
    const controller = new AbortController();
    obterConversa(alvo, controller.signal, { ancora }).then(conversa => {
      if (controller.signal.aborted) return;
      if (ancora) {
        focoMensagem.current = ancora;
        noFim.current = false;
        setAncoraHistorico(ancora);
        setMencaoAberta(ancora);
      }
      setAberta(conversa); setSelecionadaId(alvo); setMostrarConversa(true);
    }).catch(reason => {
      if (!controller.signal.aborted) setErro(reason instanceof ApiError && [403, 404].includes(reason.status)
        ? 'Esta conversa não está disponível.' : 'Não foi possível abrir a conversa do aviso.');
    });
    return () => controller.abort();
  }, []);

  const listaCarregada = conversas !== null;
  useEffect(() => {
    if (!listaCarregada || maisConversas || pesquisando || !filtrosValidos(filtros)) return;
    const controller = new AbortController();
    let timer: number;

    async function atualizarLista() {
      const criacoesAntesDaConsulta = criacoesLocais.current;
      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]);
        const pagina = await listarConversas(signal, filtros);
        const novas = pagina.resultados;
        // A resposta pode ter sido gerada antes da criação de uma conversa local.
        if (controller.signal.aborted || criacoesAntesDaConsulta !== criacoesLocais.current) return;
        if (!listaExpandida) setCursorLista(pagina.proximo_cursor ?? null);
        setConversas(items => {
          const atuaisPorId = new Map(items?.map(item => [item.id, item]));
          const recentes = novas.map(nova => {
            const atual = atuaisPorId.get(nova.id);
            atuaisPorId.delete(nova.id);
            return atual ? combinarConversa(atual, nova, user.id) : nova;
          });
          // O cursor das páginas antigas continua de onde a pessoa parou.
          return listaExpandida ? [...recentes, ...atuaisPorId.values()] : recentes;
        });
      } catch (reason) {
        if (!controller.signal.aborted && reason instanceof ApiError && reason.status === 401) {
          router.replace('/login');
        }
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(atualizarLista, 30000);
      }
    }

    timer = window.setTimeout(atualizarLista, 30000);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [listaCarregada, router, filtros, listaExpandida, maisConversas, pesquisando, user.id]);

  const selecionada = aberta;
  const aplicarAlteracoesConhecidas = useCallback((mensagens: MensagemConversa[]) =>
    mensagens.map(m => {
      const alterada = alteracoesConhecidas.current.get(m.id);
      const atual = alterada ? versaoMaisRecente(m, alterada) : m;
      if (!atual.resposta_a) return atual;
      const citada = alteracoesConhecidas.current.get(atual.resposta_a.id);
      return citada ? { ...atual, resposta_a: { ...atual.resposta_a, trecho: trechoMensagem(citada) } } : atual;
    }), []);

  const receberConversa = useCallback((nova: ConversaFiltravel) => {
    setAberta(atual => {
      if (atual?.id !== nova.id) return atual;
      const combinada = combinarConversa(atual, nova, user.id);
      return { ...combinada, mensagens: aplicarAlteracoesConhecidas(combinada.mensagens) };
    });
  }, [aplicarAlteracoesConhecidas, user.id]);

  function mensagemAlterada(conversaId: number, mensagem: MensagemConversa) {
    const conhecidas = alteracoesConhecidas.current;
    conhecidas.set(mensagem.id, versaoMaisRecente(conhecidas.get(mensagem.id), mensagem));
    setAberta(atual => atual?.id === conversaId
      ? { ...atual, mensagens: aplicarAlteracoesConhecidas(atual.mensagens) }
      : atual);
  }
  const citacaoSalva = selecionada ? citacoes[selecionada.id] : null;
  const originalAtual = citacaoSalva && alteracoesConhecidas.current.get(citacaoSalva.id);
  const citacao = originalAtual ? { ...citacaoSalva!, trecho: trechoMensagem(originalAtual) } : citacaoSalva;
  const contextoHistorico = Boolean(buscaAplicada || ancoraHistorico);
  const lerMensagens = mostrarConversa && (!contextoHistorico || (mencaoAberta !== null && ancoraHistorico === mencaoAberta));
  const { erroLeitura, tentarLeitura } = useConversaLeitura(selecionada, lerMensagens, confirmarLeitura);

  function mudarHistorico(busca: string, ancora: number | null = null) {
    historicoVersao.current++;
    prepend.current = null;
    focoMensagem.current = ancora;
    setMencaoAberta(null);
    noFim.current = !ancora;
    setNovasMensagens(false);
    setCursorHistorico(null);
    setAberta(c => c ? { ...c, mensagens: [] } : null);
    setBuscaAplicada(busca);
    setAncoraHistorico(ancora);
  }

  function focarOriginal(id: number) {
    const alvo = listaRef.current?.querySelector<HTMLElement>(`[data-mensagem-id="${id}"]`);
    if (!alvo) return false;
    alvo.focus({ preventScroll: true });
    alvo.scrollIntoView({ block: 'nearest' });
    return true;
  }

  function abrirCitacao(id: number) {
    if (focarOriginal(id)) return;
    setBuscaHistorico('');
    if (id === ancoraHistorico) atualizarRef.current();
    else mudarHistorico('', id);
  }

  function selecionar(id: number) {
    if (id === selecionadaId && mostrarConversa) return;
    noFim.current = true;
    prepend.current = null;
    ultimaMensagem.current = undefined;
    setNovasMensagens(false);
    setErroAtualizacao('');
    setEstadoAtualizacao('');
    historicoVersao.current++;
    focoMensagem.current = null;
    setMencaoAberta(null);
    setBuscaHistorico(''); setBuscaAplicada(''); setAncoraHistorico(null); setCursorHistorico(null);
    setAberta(conversas?.find(c => c.id === id) ?? null);
    setSelecionadaId(id);
    setMostrarConversa(true);
    setErro('');
  }

  useEffect(() => {
    if (selecionadaId === null || !mostrarConversa) return;
    const controller = new AbortController();
    let timer: number;
    let emCurso = false;
    let inicial = true;
    let ultimoId = 0;
    let cursorAlteracoes: number | undefined;
    alteracoesConhecidas.current = new Map();
    const versao = ++historicoVersao.current;
    async function atualizar(recarregarBusca = false) {
      if (emCurso || controller.signal.aborted) return;
      window.clearTimeout(timer);
      emCurso = true;
      setEstadoAtualizacao('Atualizando mensagens…');
      try {
        let cursor: string | null = null;
        const apos = ultimoId;
        do {
          const nova: ConversaFiltravel = await obterConversa(selecionadaId!, controller.signal,
            { palavraChave: buscaAplicada, ancora: ancoraHistorico, ...(inicial || contextoHistorico ? {} : { apos }), cursor, alteracoesApos: cursorAlteracoes });
          if (controller.signal.aborted || versao !== historicoVersao.current) return;
          cursorAlteracoes = nova.cursor_alteracoes ?? cursorAlteracoes;
          const conhecidas = alteracoesConhecidas.current;
          for (const mensagem of nova.mensagens_alteradas ?? []) {
            conhecidas.set(mensagem.id, versaoMaisRecente(conhecidas.get(mensagem.id), mensagem));
          }
          if (inicial || (contextoHistorico && recarregarBusca)) setCursorHistorico(nova.proximo_cursor ?? null);
          if (contextoHistorico) {
            const substituir = inicial || recarregarBusca;
            setAberta(atual => {
              const pagina = substituir ? nova : atual;
              return pagina && {
                ...pagina,
                mensagens: aplicarAlteracoesConhecidas(pagina.mensagens),
                mencionaveis: nova.mencionaveis ?? pagina.mencionaveis,
              };
            });
          } else receberConversa(nova);
          for (const m of nova.mensagens) ultimoId = Math.max(ultimoId, m.id);
          cursor = !inicial && !contextoHistorico ? nova.proximo_cursor ?? null : null;
        } while (cursor);
        inicial = false;
        if (controller.signal.aborted) return;
        setErroAtualizacao('');
        setEstadoAtualizacao(contextoHistorico ? 'Você está consultando o histórico.' : 'Mensagens atualizadas. Atualização automática a cada 15 segundos.');
      } catch (reason) {
        if (controller.signal.aborted) return;
        if (reason instanceof ApiError && reason.status === 401) router.replace('/login');
        if (ancoraHistorico && reason instanceof ApiError && reason.status === 404) {
          setErroAtualizacao('A mensagem original está indisponível.');
          setEstadoAtualizacao('');
          return;
        }
        if (reason instanceof ApiError && [403, 404].includes(reason.status)) { setAberta(null); setSelecionadaId(null); setTentativa(v => v + 1); }
        setErroAtualizacao('Não foi possível atualizar as mensagens. Tente novamente.');
        setEstadoAtualizacao('');
      } finally {
        emCurso = false;
        if (!controller.signal.aborted) timer = window.setTimeout(atualizar, 15000);
      }
    }
    atualizarRef.current = () => { void atualizar(true); };
    void atualizar();
    return () => { controller.abort(); window.clearTimeout(timer); atualizarRef.current = () => {}; };
  }, [selecionadaId, mostrarConversa, receberConversa, router, buscaAplicada, ancoraHistorico, contextoHistorico, aplicarAlteracoesConhecidas]);

  useLayoutEffect(() => {
    const lista = listaRef.current;
    const ultima = selecionada?.mensagens.at(-1)?.id;
    if (focoMensagem.current && focarOriginal(focoMensagem.current)) {
      focoMensagem.current = null;
    } else if (lista && prepend.current) {
      lista.scrollTop = prepend.current.top + lista.scrollHeight - prepend.current.height;
      prepend.current = null;
    } else if (lista && noFim.current) lista.scrollTop = lista.scrollHeight;
    else if (!contextoHistorico && ultima !== ultimaMensagem.current) setNovasMensagens(true);
    ultimaMensagem.current = ultima;
  }, [selecionada?.mensagens, selecionadaId, mostrarConversa, contextoHistorico]);

  async function criar(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!titulo.trim() || !participanteIds.length || !membros || erroMembros || busy) return;
    setBusy(true); setErro('');
    try {
      const nova = await criarConversa(titulo.trim(), participanteIds);
      criacoesLocais.current++;
      setConversas(items => [nova, ...(items ?? []).filter(item => item.id !== nova.id)]);
      selecionar(nova.id); setAberta(nova); setCriando(false);
      setTitulo(''); setParticipanteIds([]);
    } catch (reason) { setErro(reason instanceof Error ? reason.message : 'Não foi possível criar a conversa.'); }
    finally { setBusy(false); }
  }
  async function enviar(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selecionada || (!rascunho.trim() && !arquivo) || envioEmCurso.current) return;
    const id = selecionada.id;
    const versao = historicoVersao.current;
    const texto = rascunho.trim();
    const respostaA = citacao?.id;
    const mencoesEnvio = serializarMencoes(rascunho, mencoes);
    const chaveMencoes = JSON.stringify(mencoesEnvio);
    const anterior = envios.current[id];
    const envio = anterior?.texto === texto && anterior.arquivo === arquivo
      && anterior.respostaA === respostaA && anterior.mencoes === chaveMencoes
      ? anterior : { texto, arquivo, respostaA, mencoes: chaveMencoes, clientId: crypto.randomUUID() };
    envios.current[id] = envio;
    envioEmCurso.current = true;
    setEnviandoId(id);
    setErrosEnvio(items => ({ ...items, [id]: '' }));
    try {
      const mensagem = await enviarMensagem(id, texto, envio.clientId, {
        arquivo: envio.arquivo, respostaA: envio.respostaA, mencoes: mencoesEnvio,
      });
      const atualizada = versaoMaisRecente(alteracoesConhecidas.current.get(mensagem.id), mensagem);
      if (versao === historicoVersao.current) {
        if (contextoHistorico) {
          setBuscaHistorico('');
          mudarHistorico('');
        } else {
          setAberta(item => {
            if (item?.id !== id) return item;
            const final = versaoMaisRecente(item.mensagens.find(m => m.id === mensagem.id), atualizada);
            return {
              ...item, mensagens: [...item.mensagens.filter(m => m.id !== final.id), final]
                .sort((a, b) => a.criada_em.localeCompare(b.criada_em) || a.id - b.id),
              atualizada_em: mensagem.criada_em,
            };
          });
        }
      }
      setConversas(items => items?.map(c => c.id === id ? { ...c, ultima_mensagem: atualizada.removida_em ? 'Mensagem removida' : atualizada.texto || 'Anexo' } : c) ?? null);
      setRascunhos(items => ({ ...items, [id]: '' }));
      setMencoesRascunho(items => ({ ...items, [id]: [] }));
      setCitacoes(items => ({ ...items, [id]: null }));
      setArquivos(items => ({ ...items, [id]: undefined }));
      delete envios.current[id];
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) router.replace('/login');
      const erro = arquivo
        ? 'Não foi possível confirmar o envio. Seu anexo foi preservado.'
        : 'Não foi possível confirmar o envio. Seu texto foi preservado.';
      setErrosEnvio(items => ({ ...items, [id]: reason instanceof ApiError && reason.status === 400 ? reason.message : erro }));
    } finally { envioEmCurso.current = false; setEnviandoId(null); }
  }
  async function removerAnexo(conversaId: number, mensagem: MensagemConversa) {
    const anexo = mensagem.anexo;
    if (!anexo || anexo.removido || removendoAnexo !== null) return;
    setRemovendoAnexo(anexo.id);
    setErrosEnvio(items => ({ ...items, [conversaId]: '' }));
    try {
      await removerAnexoConversa(conversaId, anexo.id);
      setAberta(item => item?.id === conversaId ? {
        ...item,
        mensagens: item.mensagens.map(m => m.id === mensagem.id && !m.removida_em
          ? { ...m, anexo: { id: anexo.id, removido: true } } : m),
      } : item);
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) router.replace('/login');
      setErrosEnvio(items => ({ ...items, [conversaId]: 'Não foi possível remover o anexo. Tente novamente.' }));
    } finally {
      setRemovendoAnexo(null);
    }
  }
  async function carregarHistorico() {
    if (!selecionadaId || !cursorHistorico || maisMensagens) return;
    const versao = historicoVersao.current;
    setMaisMensagens(true);
    try {
      const nova = await obterConversa(selecionadaId, undefined, { palavraChave: buscaAplicada, ancora: ancoraHistorico, cursor: cursorHistorico });
      if (versao !== historicoVersao.current) return;
      const lista = listaRef.current;
      if (lista) prepend.current = { height: lista.scrollHeight, top: lista.scrollTop };
      receberConversa(nova); setCursorHistorico(nova.proximo_cursor ?? null); setErroAtualizacao('');
    } catch { if (versao === historicoVersao.current) setErroAtualizacao('Não foi possível carregar mensagens anteriores. Tente novamente.'); }
    finally { setMaisMensagens(false); }
  }
  function alternarParticipante(id: number) {
    setParticipanteIds(ids => ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id]);
  }

  if (!conversas && !erro) return <section className="chats-loading"><span className="spinner" /><p>Carregando conversas…</p></section>;
  if (!conversas) return <section className="chats-loading" role="alert"><p>{erro}</p><button className="secondary" onClick={() => { setErro(''); setTentativa(value => value + 1); }}>Tentar novamente</button></section>;

  return <section className={`chats-layout${mostrarConversa ? ' show-conversation' : ''}`} aria-label="Conversas da equipe">
    <div className="chats-sidebar">
      <div className="chats-sidebar-heading"><div><h2>Conversas</h2><span>{conversas.length} conversa{conversas.length === 1 ? '' : 's'}</span></div><button className="secondary" onClick={() => {
        if (!criando) { setMembros(null); setErroMembros(false); }
        setCriando(!criando);
      }}><Plus size={17} /> Nova conversa</button></div>
      {criando && <form className="chats-create" onSubmit={criar}>
        <label htmlFor="conversa-titulo">Assunto<input id="conversa-titulo" maxLength={160} required value={titulo} onChange={event => setTitulo(event.target.value)} placeholder="Ex.: Visita ao estabelecimento" /></label>
        <fieldset><legend>Participantes</legend>
          {erroMembros && <p role="alert">Não foi possível carregar os integrantes da equipe.</p>}
          {!membros && !erroMembros && <output>Carregando integrantes…</output>}
          {membros?.length === 0 && <p>Não há outros integrantes ativos nesta equipe.</p>}
          {membros?.map(member => <label key={member.id}><input type="checkbox" checked={participanteIds.includes(member.id)} onChange={() => alternarParticipante(member.id)} />{member.nome}</label>)}
        </fieldset>
        <div className="chats-create-actions"><button className="primary" disabled={busy || !membros || erroMembros || !titulo.trim() || !participanteIds.length}>Criar conversa</button><button type="button" className="secondary" onClick={() => setCriando(false)}>Cancelar</button></div>
      </form>}
      <ConversasFiltros conversas={conversas} selecionada={selecionadaId} onSelecionar={selecionar} filtros={filtros} onFiltros={setFiltros} membros={membros ?? []} carregando={pesquisando} />
      {cursorLista && <button className="secondary" disabled={maisConversas || pesquisando} onClick={carregarConversas}>{maisConversas ? 'Carregando…' : 'Carregar mais conversas'}</button>}
      {listaExpandida && <button className="secondary" onClick={() => setTentativa(v => v+1)}>Atualizar lista</button>}
    </div>
    <div className="chats-thread">
      {selecionada ? <>
        <header className="chats-thread-heading"><button className="chats-back" onClick={() => { setMostrarConversa(false); setSelecionadaId(null); }} aria-label="Voltar para conversas"><ArrowLeft size={20} /></button><div><h2>{selecionada.titulo}</h2><p>{selecionada.participantes.map(item => item.nome).join(', ')}</p></div><button className="chats-refresh" onClick={() => atualizarRef.current()} aria-label="Atualizar mensagens"><RefreshCw size={18} /></button></header>
        <output className="chats-sync">{estadoAtualizacao}</output>
        {registroCriado?.conversaId === selecionada.id && <div className="chats-record-notice">
          <span role="status">“{registroCriado.titulo}” criado com sucesso.</span>
          <a href={registroCriado.href}>{registroCriado.rotulo}</a>
          <button type="button" className="secondary" onClick={() => setRegistroCriado(null)}>Dispensar</button>
        </div>}
        {erroLeitura && <div className="chats-error" role="alert">Não foi possível registrar a leitura. <button className="secondary" onClick={tentarLeitura}>Tentar novamente</button></div>}
        {erroAtualizacao && <div className="chats-error" role="alert">{erroAtualizacao} <button className="secondary" onClick={() => atualizarRef.current()}>Tentar atualizar novamente</button></div>}
        <form className="chats-composer" onSubmit={event => { event.preventDefault(); const busca = buscaHistorico.trim(); if (busca === buscaAplicada && !ancoraHistorico) atualizarRef.current(); else mudarHistorico(busca); }}><label htmlFor="busca-historico">Buscar no histórico</label><div><input id="busca-historico" type="search" maxLength={200} value={buscaHistorico} onChange={e => setBuscaHistorico(e.target.value)} /><button className="secondary">Buscar mensagens</button></div></form>
        {contextoHistorico && <button type="button" className="secondary" onClick={() => { setBuscaHistorico(''); mudarHistorico(''); }}>Voltar às mensagens recentes</button>}
        {cursorHistorico && <button className="secondary" disabled={maisMensagens} onClick={carregarHistorico}>{maisMensagens ? 'Carregando…' : 'Carregar mensagens anteriores'}</button>}
        <ol ref={listaRef} onScroll={() => { const lista = listaRef.current; if (lista) { noFim.current = lista.scrollHeight - lista.scrollTop - lista.clientHeight < 48; if (noFim.current) setNovasMensagens(false); } }} className="chats-messages" aria-label="Mensagens">
          {selecionada.mensagens.length ? selecionada.mensagens.map(message => <li key={message.id} data-mensagem-id={message.id} tabIndex={-1} className={message.autor_id === user.id ? 'mine' : ''}>
            <strong>{message.autor_id === user.id ? 'Você' : message.autor_nome}</strong>
            {message.resposta_a && <button type="button" className="chats-quote" onClick={() => abrirCitacao(message.resposta_a!.id)} aria-label={`Ir à mensagem de ${message.resposta_a.autor_nome}`}><strong>{message.resposta_a.autor_nome}</strong><span>{message.resposta_a.trecho}</span></button>}
            {message.mencoes?.some(m => m.usuario_id === user.id) && <small className="chats-mention-label">Mencionou você</small>}
            {message.removida_em ? <p>Mensagem removida</p> : message.texto &&
              <TextoMensagemChat texto={message.texto} mencoes={message.mencoes} usuarioId={user.id} />}
            {message.anexo?.removido && <p>Anexo removido</p>}
            {message.anexo && !message.anexo.removido && <div className="chats-attachment">
              <a href={message.anexo.download_url} download><Paperclip size={16} aria-hidden="true" />{message.anexo.nome_original}</a>
              {message.autor_id === user.id && <AlertDialog>
                <AlertDialogTrigger className="icon-action danger" aria-label="Remover anexo" disabled={removendoAnexo !== null}><Trash2 size={16} /></AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Remover este anexo?</AlertDialogTitle>
                    <AlertDialogDescription>O arquivo deixará de ficar disponível na conversa.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Voltar</AlertDialogCancel>
                    <AlertDialogAction className="danger-action" onClick={() => removerAnexo(selecionada.id, message)}>Remover anexo</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>}
            </div>}
            {!message.removida_em && message.editada_em && <small className="chats-message-edited">Editada · {horario(message.editada_em)}</small>}
            {message.autor_id === user.id && <AcoesMensagemChat conversaId={selecionada.id} mensagem={message} onAlterada={mensagemAlterada} />}
            <div className="chats-message-footer">
              {!message.removida_em && <button type="button" disabled={enviandoId === selecionada.id} onClick={() => {
                setCitacoes(items => ({ ...items, [selecionada.id]: { id: message.id, autor_nome: message.autor_nome, trecho: trechoMensagem(message) } }));
                document.getElementById('mensagem-conversa')?.focus();
              }}>Responder</button>}
              {user.perfil === 'gestor' && !message.removida_em && <ChatCriarRegistro texto={message.texto}
                onCriado={registro => setRegistroCriado({ ...registro, conversaId: selecionada.id })} />}
              <time dateTime={message.criada_em}>{horario(message.criada_em)}</time>
            </div>
          </li>) : <li className="chats-no-messages">{contextoHistorico ? 'Nenhuma mensagem neste trecho.' : 'Nenhuma mensagem ainda. Envie a primeira para iniciar a conversa.'}</li>}
        </ol>
        {novasMensagens && <button className="secondary" onClick={() => { const lista = listaRef.current; if (lista) lista.scrollTop = lista.scrollHeight; noFim.current = true; setNovasMensagens(false); }}>Ver novas mensagens</button>}
        {errosEnvio[selecionada.id] && <p className="chats-error" role="alert">{errosEnvio[selecionada.id]}</p>}
        {enviandoId === selecionada.id && <output className="chats-sync">Enviando mensagem…</output>}
        {citacao && <div className="chats-reply" aria-label="Mensagem citada"><div className="chats-quote"><strong>Respondendo a {citacao.autor_nome}</strong><span>{citacao.trecho}</span></div><button type="button" className="secondary" disabled={enviandoId === selecionada.id} onClick={() => setCitacoes(items => ({ ...items, [selecionada.id]: null }))}>Cancelar resposta</button></div>}
        <form className="chats-composer" onSubmit={enviar}><label htmlFor="mensagem-conversa">Mensagem</label><div><CompositorMencoes key={selecionada.id} texto={rascunho} mencoes={mencoes}
          participantes={selecionada.mencionaveis ?? []} desabilitado={enviandoId === selecionada.id}
          onChange={(texto, novasMencoes) => {
            setRascunhos(items => ({ ...items, [selecionada.id]: texto }));
            setMencoesRascunho(items => ({ ...items, [selecionada.id]: novasMencoes }));
          }} /><button className="primary" disabled={enviandoId !== null || (!rascunho.trim() && !arquivo)} aria-label={errosEnvio[selecionada.id] ? "Tentar enviar novamente" : "Enviar mensagem"}><Send size={18} /><span>{enviandoId === selecionada.id ? "Enviando…" : errosEnvio[selecionada.id] ? "Tentar novamente" : "Enviar"}</span></button></div>
          <div className="chats-attachment">
            <label htmlFor="arquivo-conversa">Anexar arquivo (PDF, JPEG ou PNG, até 10 MB)</label>
            <input id="arquivo-conversa" type="file" accept=".pdf,.jpg,.jpeg,.png" disabled={enviandoId === selecionada.id}
              onChange={event => {
                const escolhido = event.currentTarget.files?.[0];
                event.currentTarget.value = '';
                if (escolhido) setArquivos(items => ({ ...items, [selecionada.id]: escolhido }));
              }} />
            {arquivo && <button type="button" className="secondary" disabled={enviandoId === selecionada.id}
              onClick={() => setArquivos(items => ({ ...items, [selecionada.id]: undefined }))}>
              Retirar {arquivo.name}
            </button>}
          </div>
        </form>
      </> : <div className="chats-blank"><MessageSquare size={34} /><h2>{conversas.length ? 'Escolha uma conversa' : 'Nenhuma conversa ainda'}</h2><p>{conversas.length ? 'Selecione uma conversa da lista para ler e responder.' : 'Crie uma conversa para trocar mensagens com integrantes da equipe.'}</p></div>}
      {erro && <p className="chats-error" role="alert">{erro}</p>}
    </div>
  </section>;
}
