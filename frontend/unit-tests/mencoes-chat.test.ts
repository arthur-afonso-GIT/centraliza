import assert from 'node:assert/strict';
import test from 'node:test';
import { preservarMencoes, serializarMencoes } from '../lib/mencoes-chat.ts';

test('envia posições em pontos de código depois de aparar espaços', () => {
  assert.deepEqual(serializarMencoes('  📎 @Bia  ', [{ usuario_id: 2, inicio: 5, fim: 9 }]),
    [{ usuario_id: 2, inicio: 2, fim: 6 }]);
});

test('move a menção ao digitar antes dela e perde o vínculo ao editar seu nome', () => {
  const selecionada = [{ usuario_id: 9, inicio: 0, fim: 4 }];
  const movidas = preservarMencoes('@Bia', 'Olá @Bia', selecionada);
  assert.deepEqual(movidas, [{ usuario_id: 9, inicio: 4, fim: 8 }]);
  assert.deepEqual(preservarMencoes('Olá @Bia', 'Olá @Lia', movidas), []);
});
