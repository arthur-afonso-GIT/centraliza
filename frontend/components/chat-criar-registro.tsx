'use client';
import { useRef, useState } from 'react';
import { Ellipsis } from 'lucide-react';
import DemandaForm from './demanda-form';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu';
import { limitarTrechoMensagem } from './trecho-mensagem-form';

export type RegistroCriadoNoChat = { titulo: string; href: string; rotulo: string };

export default function ChatCriarRegistro({ texto, onCriado }: {
  texto: string;
  onCriado: (registro: RegistroCriadoNoChat) => void;
}) {
  const gatilho = useRef<HTMLButtonElement>(null);
  const [trecho, setTrecho] = useState<string | null>(null);
  return <>
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger ref={gatilho} className="chat-record-trigger" aria-label="Ações da mensagem">
        <Ellipsis size={18} aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" finalFocus={trecho === null ? gatilho : false}>
        <DropdownMenuItem onClick={() => setTrecho(limitarTrechoMensagem(texto))}>Criar demanda</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    {trecho !== null && <DemandaForm
      origemChat={{ trecho, retornarFoco: gatilho, onClose: () => setTrecho(null) }}
      onSaved={item => onCriado({ titulo: item.titulo, href: `/demandas/${item.id}`, rotulo: 'Abrir demanda' })}
    />}
  </>;
}
