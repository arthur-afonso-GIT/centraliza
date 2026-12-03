from datetime import timedelta
from hashlib import sha256
from pathlib import Path

from django.core.exceptions import ValidationError
from django.urls import reverse
from rest_framework import serializers

from chats.models import Conversa, MensagemConversa
from demandas.anexos import validar_arquivo
from usuarios.models import Usuario
from django.db.models import Q


JANELA_ALTERACAO = timedelta(minutes=15)


def membros_ativos(equipe_id):
    return Usuario.objects.filter(is_active=True).filter(
        Q(vinculos_equipe__equipe_id=equipe_id, vinculos_equipe__ativo=True)
        | Q(equipe_id=equipe_id, vinculos_equipe__isnull=True)
    ).distinct()


class MembroChatSerializer(serializers.ModelSerializer):
    nome = serializers.CharField(read_only=True)

    class Meta:
        model = Usuario
        fields = ("id", "nome")


class MensagemSerializer(serializers.ModelSerializer):
    anexo = serializers.SerializerMethodField()
    alteravel_ate = serializers.SerializerMethodField()
    autor_id = serializers.IntegerField(read_only=True)
    autor_nome = serializers.CharField(source="autor.nome", read_only=True)
    resposta_a = serializers.SerializerMethodField()

    class Meta:
        model = MensagemConversa
        fields = (
            "id", "texto", "criada_em", "autor_id", "autor_nome", "resposta_a", "anexo",
            "versao", "editada_em", "removida_em", "alteravel_ate",
        )

    def get_alteravel_ate(self, obj):
        return obj.criada_em + JANELA_ALTERACAO

    def get_resposta_a(self, obj):
        if obj.removida_em:
            return None
        original = obj.resposta_a
        if original is None or original.conversa_id != obj.conversa_id:
            return None
        trecho = original.texto[:160] or "Anexo"
        if original.removida_em:
            trecho = "Mensagem removida"
        elif len(original.texto) > len(trecho):
            trecho += "…"
        return {"id": original.pk, "autor_nome": original.autor.nome, "trecho": trecho}

    def get_anexo(self, obj):
        if obj.removida_em:
            return None
        anexo = getattr(obj, "anexo", None)
        if not anexo:
            return None
        if anexo.removido_em:
            return {"id": anexo.pk, "removido": True}
        return {
            "id": anexo.pk, "nome_original": anexo.nome_original, "tamanho": anexo.tamanho,
            "download_url": reverse("conversas-anexo", kwargs={"pk": obj.conversa_id, "anexo_id": anexo.pk}),
        }


class ConversaSerializer(serializers.ModelSerializer):
    participantes = MembroChatSerializer(many=True, read_only=True)
    mensagens = MensagemSerializer(many=True, read_only=True)
    ultima_mensagem_lida_id = serializers.SerializerMethodField()
    nao_lidas = serializers.SerializerMethodField()

    class Meta:
        model = Conversa
        fields = ("id", "titulo", "criada_em", "atualizada_em", "participantes", "mensagens", "ultima_mensagem_lida_id", "nao_lidas")

    def get_ultima_mensagem_lida_id(self, obj):
        leituras = obj.leituras_usuario
        return leituras[0].ultima_mensagem_lida_id if leituras else 0

    def get_nao_lidas(self, obj):
        cursor = self.get_ultima_mensagem_lida_id(obj)
        usuario_id = self.context["request"].user.id
        return sum(m.id > cursor and m.autor_id != usuario_id for m in obj.mensagens.all())


class MarcarLeituraSerializer(serializers.Serializer):
    mensagem_id = serializers.IntegerField(min_value=1, max_value=9223372036854775807)


class ResumoConversaSerializer(serializers.ModelSerializer):
    ultima_mensagem_lida_id = serializers.IntegerField(read_only=True)
    nao_lidas = serializers.IntegerField(read_only=True)
    participantes = MembroChatSerializer(many=True, read_only=True)
    ultima_mensagem = serializers.CharField(read_only=True, allow_null=True)

    class Meta:
        model = Conversa
        fields = ("id", "titulo", "criada_em", "atualizada_em", "participantes", "ultima_mensagem", "ultima_mensagem_lida_id", "nao_lidas")


class CriarConversaSerializer(serializers.Serializer):
    titulo = serializers.CharField(max_length=160, trim_whitespace=True)
    participante_ids = serializers.ListField(child=serializers.IntegerField(min_value=1), allow_empty=False)

    def validate_participante_ids(self, ids):
        user = self.context["request"].user
        ids = set(ids) - {user.id}
        if not ids:
            raise serializers.ValidationError("Selecione ao menos outra pessoa da equipe.")
        if membros_ativos(user.equipe_id).filter(pk__in=ids).count() != len(ids):
            raise serializers.ValidationError("Selecione somente integrantes ativos da equipe.")
        return sorted(ids)


class VersaoMensagemSerializer(serializers.Serializer):
    versao = serializers.IntegerField(min_value=0, max_value=2147483647)


class EditarMensagemSerializer(VersaoMensagemSerializer):
    texto = serializers.CharField(max_length=4000, trim_whitespace=True)


class CriarMensagemSerializer(serializers.Serializer):
    client_id = serializers.UUIDField(required=False)
    texto = serializers.CharField(max_length=4000, trim_whitespace=True, required=False, allow_blank=True)
    arquivo = serializers.FileField(required=False, max_length=255)
    resposta_a_id = serializers.IntegerField(required=False, allow_null=True, min_value=1, max_value=9223372036854775807)

    def validate_resposta_a_id(self, valor):
        if valor is not None and not self.context["conversa"].mensagens.filter(pk=valor).exists():
            raise serializers.ValidationError("Selecione uma mensagem desta conversa.")
        return valor

    def validate(self, attrs):
        attrs.setdefault("texto", "")
        arquivo = attrs.get("arquivo")
        if not arquivo:
            if not attrs["texto"]:
                raise serializers.ValidationError({"texto": "Escreva uma mensagem ou anexe um arquivo."})
            return attrs

        try:
            mime = validar_arquivo(arquivo)
        except ValidationError as exc:
            raise serializers.ValidationError(exc.message_dict) from exc
        digest = sha256()
        for chunk in arquivo.chunks():
            digest.update(chunk)
        arquivo.seek(0)
        attrs["metadados_anexo"] = {
            "nome_original": Path(arquivo.name).name,
            "mime_type": mime,
            "tamanho": arquivo.size,
            "sha256": digest.hexdigest(),
        }
        return attrs
