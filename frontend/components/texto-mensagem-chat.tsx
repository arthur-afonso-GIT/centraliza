import type { MencaoMensagem } from '../lib/conversas-filtros';

export default function TextoMensagemChat({ texto, mencoes, usuarioId }: {
  texto: string;
  mencoes?: MencaoMensagem[];
  usuarioId: number;
}) {
  if (!mencoes?.length) return <p>{texto}</p>;
  const caracteres = [...texto];
  let cursor = 0;
  return <p>
    {mencoes.map(m => {
      const antes = caracteres.slice(cursor, m.inicio).join('');
      cursor = m.fim;
      return <span key={m.inicio}>{antes}<mark className={m.usuario_id === usuarioId ? 'chats-mention mine' : 'chats-mention'}>
        {caracteres.slice(m.inicio, m.fim).join('')}
      </mark></span>;
    })}
    {caracteres.slice(cursor).join('')}
  </p>;
}
