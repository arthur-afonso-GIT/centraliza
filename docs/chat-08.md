# CHAT-08 — Corrigir ou remover mensagem própria

O autor pode editar o texto ou remover uma mensagem até 15 minutos após o envio. É preciso manter acesso à conversa pela equipe ativa e pela condição de participante. Gestores seguem a mesma regra. O recurso não dá permissão para moderar mensagens de outras pessoas.

Uma edição preserva a mensagem e seus anexos e mostra a indicação “Editada”. A remoção exibe “Mensagem removida” no histórico, retira o texto da busca e revoga o download de eventual anexo. A retenção do arquivo segue a política do [CHAT-07](chat-07.md).

Cada alteração grava autor, horário, tipo, versão e texto anterior no registro de auditoria `chats_alteracaomensagem`. Administre o acesso à auditoria pelas permissões do banco. A API do chat só entrega o estado atual. Uma tentativa feita sobre uma versão desatualizada recebe HTTP 409 com a versão atual e não sobrescreve a alteração confirmada. A ordenação das mensagens continua pela data de envio.

Execute `uv run python manage.py migrate` para preparar o banco. Para validar as regras e a disputa entre edição e remoção em PostgreSQL, execute `uv run python manage.py test chats.test_alteracoes`.
