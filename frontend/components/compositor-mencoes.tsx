'use client';
import { useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { MencaoMensagem, ParticipanteMencionavel } from '../lib/conversas-filtros';
import { preservarMencoes } from '../lib/mencoes-chat';

const normalizar = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');

export default function CompositorMencoes({ texto, mencoes, participantes, desabilitado, onChange }: {
  texto: string;
  mencoes: MencaoMensagem[];
  participantes: ParticipanteMencionavel[];
  desabilitado: boolean;
  onChange: (texto: string, mencoes: MencaoMensagem[]) => void;
}) {
  const textarea = useRef<HTMLTextAreaElement>(null);
  const proximoCursor = useRef<number | null>(null);
  const [cursor, setCursor] = useState(0);
  const [focado, setFocado] = useState(false);
  const [fechado, setFechado] = useState(false);
  const [ativo, setAtivo] = useState(0);
  const token = focado && !fechado && !desabilitado && mencoes.length < 50
    ? /(?:^|[\s([{])@([^@\n\r]{0,80})$/u.exec(texto.slice(0, cursor))
    : null;
  const inicio = token ? cursor - token[1].length - 1 : -1;
  const busca = normalizar(token?.[1].trim() ?? '');
  const opcoes = token && !mencoes.some(m => m.inicio === inicio)
    ? participantes.filter(p => normalizar(p.nome).includes(busca) || normalizar(p.identificador).includes(busca))
    : [];
  const indice = Math.min(ativo, opcoes.length - 1);

  useLayoutEffect(() => {
    if (proximoCursor.current === null) return;
    textarea.current?.focus();
    textarea.current?.setSelectionRange(proximoCursor.current, proximoCursor.current);
    proximoCursor.current = null;
    setFechado(true);
  }, [texto, mencoes]);

  useLayoutEffect(() => {
    if (indice < 0) return;
    const opcao = document.getElementById(`mencao-opcao-${opcoes[indice].id}`);
    const lista = opcao?.parentElement;
    if (!opcao || !lista) return;
    if (opcao.offsetTop < lista.scrollTop) lista.scrollTop = opcao.offsetTop;
    else if (opcao.offsetTop + opcao.offsetHeight > lista.scrollTop + lista.clientHeight) {
      lista.scrollTop = opcao.offsetTop + opcao.offsetHeight - lista.clientHeight;
    }
  }, [indice, opcoes]);

  function selecionar(pessoa: ParticipanteMencionavel) {
    if (inicio < 0) return;
    const rotulo = '@' + pessoa.nome;
    const fim = inicio + rotulo.length;
    const sufixo = texto.slice(cursor);
    const separador = !sufixo || !/^\s/u.test(sufixo) ? ' ' : '';
    const novo = texto.slice(0, inicio) + rotulo + separador + sufixo;
    if (novo.length > 4000) return;
    const deslocamento = novo.length - texto.length;
    const preservadas = mencoes.flatMap(m => {
      if (m.fim <= inicio) return [m];
      if (m.inicio < cursor) return [];
      return [{ ...m, inicio: m.inicio + deslocamento, fim: m.fim + deslocamento }];
    });
    proximoCursor.current = fim + separador.length;
    setCursor(proximoCursor.current);
    onChange(novo, [...preservadas, { usuario_id: pessoa.id, inicio, fim }]);
  }

  function navegar(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing || !opcoes.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const passo = event.key === 'ArrowDown' ? 1 : -1;
      setAtivo((indice + passo + opcoes.length) % opcoes.length);
    } else if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      selecionar(opcoes[indice]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setFechado(true);
    }
  }

  return <div className="chats-mentions-editor" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setFocado(false);
  }}>
    <textarea ref={textarea} id="mensagem-conversa" maxLength={4000} rows={2} value={texto} disabled={desabilitado}
      placeholder="Escreva uma mensagem para a equipe" onKeyDown={navegar}
      aria-autocomplete="list" aria-controls={opcoes.length ? 'sugestoes-mencao' : undefined}
      aria-activedescendant={indice >= 0 ? `mencao-opcao-${opcoes[indice].id}` : undefined}
      onFocus={event => { setFocado(true); setCursor(event.currentTarget.selectionStart); }}
      onSelect={event => {
        if (cursor !== event.currentTarget.selectionStart) {
          setCursor(event.currentTarget.selectionStart); setAtivo(0); setFechado(false);
        }
      }}
      onChange={event => {
        const novo = event.currentTarget.value;
        setCursor(event.currentTarget.selectionStart); setAtivo(0); setFechado(false);
        onChange(novo, preservarMencoes(texto, novo, mencoes));
      }} />
    {opcoes.length > 0 && <div id="sugestoes-mencao" className="chats-mentions-list" role="listbox" aria-label="Participantes para mencionar">
      {opcoes.map((p, i) => <button type="button" tabIndex={-1} id={`mencao-opcao-${p.id}`} role="option" key={p.id}
        aria-selected={i === indice} onPointerDown={event => event.preventDefault()} onClick={() => selecionar(p)}>
        <strong>{p.nome}</strong><span>@{p.identificador}</span>
      </button>)}
    </div>}
  </div>;
}
