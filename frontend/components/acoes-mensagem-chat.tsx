'use client';
import { useState, type FormEvent } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { ApiError } from '../lib/auth';
import { alterarMensagem } from '../lib/conversas';
import type { MensagemConversa } from '../lib/conversas-filtros';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from './ui/alert-dialog';

export default function AcoesMensagemChat({ conversaId, mensagem, onAlterada }: {
  conversaId: number;
  mensagem: MensagemConversa;
  onAlterada: (conversaId: number, atualizada: MensagemConversa) => void;
}) {
  const [edicao, setEdicao] = useState<{ texto: string; versao: number } | null>(null);
  const [versaoRemocao, setVersaoRemocao] = useState(mensagem.versao ?? 0);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const versao = mensagem.versao ?? 0;
  const noPrazo = mensagem.alteravel_ate && Date.parse(mensagem.alteravel_ate) > Date.now();
  const editarId = `editar-mensagem-${mensagem.id}`;

  async function salvar(versaoEsperada: number, texto?: string) {
    setOcupado(true);
    setErro('');
    try {
      const resultado = await alterarMensagem(conversaId, mensagem.id, versaoEsperada, texto);
      onAlterada(conversaId, resultado.mensagem);
      setEdicao(null);
      setErro(resultado.erro);
    } catch (reason) {
      setErro(reason instanceof ApiError ? reason.message : 'Não foi possível confirmar a alteração. Tente novamente.');
    } finally {
      setOcupado(false);
    }
  }

  function enviarEdicao(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (edicao && !ocupado && edicao.texto.trim()) void salvar(edicao.versao, edicao.texto);
  }

  if (mensagem.removida_em || (!noPrazo && !edicao && !erro)) return null;
  return <div className="chats-message-actions">
    {edicao ? <form onSubmit={enviarEdicao}>
      <label htmlFor={editarId}>Editar mensagem</label>
      <textarea id={editarId} rows={2} maxLength={4000} value={edicao.texto} disabled={ocupado}
        onChange={event => setEdicao({ ...edicao, texto: event.target.value })} />
      <div>
        <button className="primary" disabled={ocupado || !edicao.texto.trim()}>Salvar edição</button>
        <button className="secondary" type="button" disabled={ocupado} onClick={() => { setEdicao(null); setErro(''); }}>Cancelar</button>
      </div>
    </form> : noPrazo && <div>
      <button className="icon-action" type="button" aria-label="Editar mensagem" disabled={ocupado}
        onClick={() => { setErro(''); setEdicao({ texto: mensagem.texto, versao }); }}>
        <Pencil size={16} aria-hidden="true" />
      </button>
      <AlertDialog onOpenChange={aberto => { if (aberto) setVersaoRemocao(versao); }}>
        <AlertDialogTrigger className="icon-action danger" aria-label="Remover mensagem" disabled={ocupado}>
          <Trash2 size={16} aria-hidden="true" />
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover esta mensagem?</AlertDialogTitle>
            <AlertDialogDescription>O texto e o anexo ficarão indisponíveis na conversa.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction className="danger-action" onClick={() => salvar(versaoRemocao)}>Remover mensagem</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>}
    {erro && <p role="alert">{erro}</p>}
  </div>;
}
