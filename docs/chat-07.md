# CHAT-07 — Compartilhar arquivos na conversa

Cada mensagem pode ter um arquivo PDF, JPEG ou PNG de até 10 MB, com texto opcional. O download consulta a participação na conversa e o vínculo ativo com a equipe a cada requisição. O arquivo fica no mesmo armazenamento protegido dos anexos de demandas, sob o prefixo `conversas/`.

Quem enviou pode remover o anexo enquanto ainda participa da conversa. A remoção encerra o acesso imediatamente e preserva a mensagem. A trilha registra o envio, o autor da mensagem, o nome original, o tipo, o tamanho, o hash, quem removeu e quando, e a data de expurgo. Participantes veem apenas a indicação de remoção após essa ação.

Os arquivos ativos ficam disponíveis enquanto vinculados à mensagem. Após a remoção, o conteúdo fica retido por 30 dias e torna-se elegível para expurgo. O expurgo apaga o conteúdo físico e mantém o registro no banco.

Na implantação, execute `uv run python manage.py migrate` e agende a execução diária de `uv run python manage.py expurgar_anexos_chat` no backend. O processo de expurgo deve usar o mesmo volume privado persistente das requisições da API, definido por `CENTRALIZA_UPLOAD_ROOT`, e o mesmo banco. Se o ambiente usa um disco efêmero, configure um volume persistente antes de disponibilizar anexos.

Verifique o envio e o download de um arquivo de 10 MB pelo endereço público na homologação. O proxy atual passa pela função Nitro na Vercel. O limite padrão de corpo das funções é 4,5 MB, portanto o ambiente precisa encaminhar arquivos por uma rota que suporte o tamanho aceito pela API e preserve a sessão e a verificação de CSRF. Consulte os [limites das funções da Vercel](https://vercel.com/docs/functions/limitations).
