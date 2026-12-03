# Issue 32 — Menções no chat

Ao digitar `@` no campo de mensagem, o chat sugere os participantes elegíveis. O identificador ao lado do nome distingue homônimos. Use as setas e Enter, ou toque em uma opção. Um `@` digitado sem seleção continua sendo texto. Se o envio falhar, o rascunho conserva as seleções e o identificador de reenvio.

A API valida o ID selecionado e o trecho do texto. Repetir a menção na mesma mensagem apenas destaca as ocorrências. O aviso existente agrupa as mensagens por conversa e indica a menção não lida mais recente, com link para essa mensagem. O aviso exibe o nome do autor e o título da conversa, sem o texto da mensagem.

O envio e as notificações usam a mesma autorização do chat. Em mensagens corrigidas, menções que permanecem fora do trecho alterado continuam válidas. Uma edição pode desativar uma menção, mas não cria um novo aviso.

A branch inclui a dependência da [issue 28](https://github.com/arthur-afonso-GIT/centraliza/issues/28). Execute `uv run python manage.py migrate` antes de liberar o recurso.
