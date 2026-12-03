'use client';
import { useRef, useState } from 'react';
import { Ellipsis } from 'lucide-react';
import DemandaForm from './demanda-form';
import CompromissoForm from './compromisso-form';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu';
import { limitarTrechoMensagem } from './trecho-mensagem-form';

export type RegistroCriadoNoChat = { titulo: string; href: string; rotulo: string };

export default function ChatCriarRegistro({ texto, onCriado }: {
  texto: string;
  onCriado: (registro: RegistroCriadoNoChat) => void;
}) {
  const gatilho = useRef<HTMLButtonElement>(null);
  const [aberto, setAberto] = useState<{ tipo: 'demanda' | 'compromisso'; trecho: string } | null>(null);
  const origemChat = aberto && { trecho: aberto.trecho, retornarFoco: gatilho, onClose: () => setAberto(null) };

  function abrir(tipo: 'demanda' | 'compromisso') {
    setAberto({ tipo, trecho: limitarTrechoMensagem(texto) });
  }
  return <>
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger ref={gatilho} className="chat-record-trigger" aria-label="Ações da mensagem">
        <Ellipsis size={18} aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" finalFocus={aberto ? false : gatilho}>
        <DropdownMenuItem onClick={() => abrir('demanda')}>Criar demanda</DropdownMenuItem>
        <DropdownMenuItem onClick={() => abrir('compromisso')}>Criar compromisso</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    {origemChat && aberto.tipo === 'demanda' && <DemandaForm origemChat={origemChat}
      onSaved={item => onCriado({ titulo: item.titulo, href: `/demandas/${item.id}`, rotulo: 'Abrir demanda' })}
    />}
    {origemChat && aberto.tipo === 'compromisso' && <CompromissoForm origemChat={origemChat}
      onSaved={item => onCriado({
        titulo: item.titulo,
        href: `/agenda?data=${item.inicio.slice(0, 10)}&compromisso=${item.id}`,
        rotulo: 'Abrir compromisso na agenda',
      })}
    />}
  </>;
}
