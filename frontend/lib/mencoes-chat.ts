import type { MencaoMensagem } from './conversas-filtros';

// O editor usa posições UTF-16 do navegador, enquanto a API conta pontos de código.
export function serializarMencoes(texto: string, mencoes: MencaoMensagem[]): MencaoMensagem[] {
  const inicioTexto = texto.length - texto.trimStart().length;
  return mencoes.map(m => ({
    usuario_id: m.usuario_id,
    inicio: [...texto.slice(inicioTexto, m.inicio)].length,
    fim: [...texto.slice(inicioTexto, m.fim)].length,
  })).sort((a, b) => a.inicio - b.inicio);
}

export function preservarMencoes(anterior: string, novo: string, mencoes: MencaoMensagem[]): MencaoMensagem[] {
  let prefixo = 0;
  while (prefixo < anterior.length && prefixo < novo.length && anterior[prefixo] === novo[prefixo]) prefixo++;
  let fimAnterior = anterior.length;
  let fimNovo = novo.length;
  while (fimAnterior > prefixo && fimNovo > prefixo && anterior[fimAnterior - 1] === novo[fimNovo - 1]) {
    fimAnterior--;
    fimNovo--;
  }
  const deslocamento = fimNovo - fimAnterior;
  return mencoes.flatMap(m => {
    if (m.fim <= prefixo) return [m];
    if (m.inicio < fimAnterior) return [];
    return [{ ...m, inicio: m.inicio + deslocamento, fim: m.fim + deslocamento }];
  });
}
