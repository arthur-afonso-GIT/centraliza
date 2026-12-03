from pathlib import Path
from uuid import uuid4

from django.conf import settings
from django.db import models


class Conversa(models.Model):
    titulo = models.CharField(max_length=160)
    equipe = models.ForeignKey("usuarios.Equipe", on_delete=models.PROTECT, related_name="conversas")
    criador = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="conversas_criadas")
    participantes = models.ManyToManyField(settings.AUTH_USER_MODEL, related_name="conversas")
    criada_em = models.DateTimeField(auto_now_add=True)
    atualizada_em = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("-atualizada_em", "-id")
        indexes = [
            models.Index(fields=("equipe", "-atualizada_em", "-id"), name="conversa_equipe_recente"),
            models.Index(fields=("equipe", "-criada_em", "-id"), name="conversa_equipe_criada"),
        ]


class MensagemConversa(models.Model):
    conversa = models.ForeignKey(Conversa, on_delete=models.CASCADE, related_name="mensagens")
    autor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="mensagens_conversa")
    texto = models.CharField(max_length=4000)
    client_id = models.UUIDField(null=True, blank=True)
    resposta_a = models.ForeignKey("self", null=True, blank=True, on_delete=models.SET_NULL, related_name="respostas")
    criada_em = models.DateTimeField(auto_now_add=True)
    versao = models.PositiveIntegerField(default=0)
    editada_em = models.DateTimeField(null=True, blank=True)
    removida_em = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ("criada_em", "id")
        constraints = [models.UniqueConstraint(fields=("conversa", "autor", "client_id"), name="mensagem_envio_unico")]
        indexes = [models.Index(fields=("conversa", "criada_em", "id"), name="mensagem_conversa_data")]


class MencaoMensagem(models.Model):
    mensagem = models.ForeignKey(MensagemConversa, on_delete=models.CASCADE, related_name="mencoes")
    usuario = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    inicio_original = models.PositiveSmallIntegerField()
    fim_original = models.PositiveSmallIntegerField()
    inicio = models.PositiveSmallIntegerField(null=True)

    class Meta:
        ordering = ("inicio_original",)
        constraints = [
            models.UniqueConstraint(fields=["mensagem", "inicio_original"], name="mencao_inicio_unico"),
        ]
        indexes = [models.Index(fields=["usuario", "mensagem"], name="mencao_usuario_mensagem")]


class AlteracaoMensagem(models.Model):
    class Tipo(models.TextChoices):
        EDICAO = "edicao", "Edição"
        REMOCAO = "remocao", "Remoção"

    conversa = models.ForeignKey(Conversa, on_delete=models.PROTECT, related_name="alteracoes_mensagens")
    mensagem = models.ForeignKey(MensagemConversa, on_delete=models.PROTECT, related_name="alteracoes")
    autor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    tipo = models.CharField(max_length=7, choices=Tipo.choices)
    versao = models.PositiveIntegerField()
    texto_anterior = models.CharField(max_length=4000)
    criada_em = models.DateTimeField()

    class Meta:
        indexes = [models.Index(fields=["conversa", "id"], name="alteracao_conversa_cursor")]
        constraints = [
            models.UniqueConstraint(fields=["mensagem", "versao"], name="alteracao_mensagem_versao_unica"),
        ]


def caminho_anexo_conversa(instance, filename):
    extensao = Path(filename).suffix.lower()
    return f"conversas/{instance.mensagem.conversa_id}/{uuid4().hex}{extensao}"


class AnexoConversa(models.Model):
    mensagem = models.OneToOneField(MensagemConversa, on_delete=models.PROTECT, related_name="anexo")
    arquivo = models.FileField(upload_to=caminho_anexo_conversa, max_length=500, blank=True)
    nome_original = models.CharField(max_length=255)
    mime_type = models.CharField(max_length=100)
    tamanho = models.PositiveBigIntegerField()
    sha256 = models.CharField(max_length=64)
    criado_em = models.DateTimeField(auto_now_add=True)
    removido_em = models.DateTimeField(null=True, blank=True, db_index=True)
    removido_por = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="anexos_conversa_removidos",
        null=True, blank=True,
    )
    expurgado_em = models.DateTimeField(null=True, blank=True)


class LeituraConversa(models.Model):
    conversa = models.ForeignKey(Conversa, on_delete=models.CASCADE, related_name="leituras")
    usuario = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="leituras_conversa")
    # Cursor monotônico: não depende da existência futura da mensagem.
    ultima_mensagem_lida_id = models.PositiveBigIntegerField(default=0)

    class Meta:
        constraints = [models.UniqueConstraint(fields=("conversa", "usuario"), name="leitura_conversa_usuario_unica")]
