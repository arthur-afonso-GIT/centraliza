'use client';

import type { RefObject } from 'react';

export type OrigemFormularioChat = {
  trecho: string;
  retornarFoco: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
};

export function limitarTrechoMensagem(texto: string) {
  const caracteres = [...texto.trim()];
  return caracteres.length > 500 ? caracteres.slice(0, 499).join('') + '…' : caracteres.join('');
}

export function incluirTrechoMensagem(descricao: string, trecho?: string) {
  if (!trecho) return descricao;
  return [descricao.trim(), trecho].filter(Boolean).join('\n\n');
}

export default function TrechoMensagemForm({ trecho, incluir, onChange }: {
  trecho: string;
  incluir: boolean;
  onChange: (incluir: boolean) => void;
}) {
  if (!trecho) return null;
  return <fieldset className="chat-form-excerpt">
    <label className="check-field"><input type="checkbox" checked={incluir} onChange={event => onChange(event.target.checked)} />
      Incluir trecho da mensagem na descrição
    </label>
    <blockquote>{trecho}</blockquote>
  </fieldset>;
}
