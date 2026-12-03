from django.db.models import Q
from rest_framework import serializers

from chats.models import MencaoMensagem
from usuarios.models import Usuario


def membros_ativos(equipe_id):
    return Usuario.objects.filter(is_active=True).filter(
        Q(vinculos_equipe__equipe_id=equipe_id, vinculos_equipe__ativo=True)
        | Q(equipe_id=equipe_id, vinculos_equipe__isnull=True)
    ).distinct()


def mencionaveis(conversa, autor_id):
    return membros_ativos(conversa.equipe_id).filter(conversas=conversa).exclude(id=autor_id)


def criar_mencoes(mensagem, mencoes):
    if not mencoes:
        return
    ids = {m["usuario_id"] for m in mencoes}
    elegiveis = {u.id: u.nome for u in mencionaveis(mensagem.conversa, mensagem.autor_id).filter(pk__in=ids)}
    if ids != elegiveis.keys():
        raise serializers.ValidationError({"mencoes": "Selecione apenas participantes elegíveis desta conversa."})
    for mencao in mencoes:
        if mensagem.texto[mencao["inicio"]:mencao["fim"]] != "@" + elegiveis[mencao["usuario_id"]]:
            raise serializers.ValidationError({"mencoes": "Selecione novamente as menções no texto."})
    MencaoMensagem.objects.bulk_create([
        MencaoMensagem(mensagem=mensagem, usuario_id=m["usuario_id"], inicio_original=m["inicio"],
                      fim_original=m["fim"], inicio=m["inicio"])
        for m in mencoes
    ])


def mencoes_originais(mensagem):
    return [
        {"usuario_id": usuario, "inicio": inicio, "fim": fim}
        for usuario, inicio, fim in mensagem.mencoes.values_list("usuario_id", "inicio_original", "fim_original")
    ]


def atualizar_mencoes(mensagem, texto):
    mencoes = list(mensagem.mencoes.filter(inicio__isnull=False))
    if not mencoes:
        return

    anterior = mensagem.texto
    prefixo = 0
    for a, b in zip(anterior, texto):
        if a != b:
            break
        prefixo += 1
    fim_anterior, fim_novo = len(anterior), len(texto)
    while fim_anterior > prefixo and fim_novo > prefixo and anterior[fim_anterior - 1] == texto[fim_novo - 1]:
        fim_anterior -= 1
        fim_novo -= 1

    alteradas = []
    for mencao in mencoes:
        fim = mencao.inicio + mencao.fim_original - mencao.inicio_original
        if fim <= prefixo:
            continue
        if mencao.inicio >= fim_anterior:
            mencao.inicio += fim_novo - fim_anterior
        else:
            mencao.inicio = None
        alteradas.append(mencao)
    MencaoMensagem.objects.bulk_update(alteradas, ["inicio"])
